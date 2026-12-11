import { v } from 'convex/values';
import { internalMutation, internalQuery, query } from './_generated/server';

const plan = v.union(
	v.literal('sabi-day'),
	v.literal('family-plus'),
	v.literal('school'),
	v.literal('school-xl')
);
const interval = v.union(v.literal('monthly'), v.literal('annual'));
// Cash enters the E-WIN Hub wallet via Flutterwave, Korapay or OPay; plan
// purchases are deducted from that wallet ('ewin-wallet') or settled by a
// verified gateway webhook for a Sabify checkout reference.
const provider = v.union(
	v.literal('flutterwave'),
	v.literal('korapay'),
	v.literal('opay'),
	v.literal('ewin-wallet'),
	v.literal('transfer'),
	v.literal('ussd')
);
type PaymentProvider = 'flutterwave' | 'korapay' | 'opay' | 'ewin-wallet' | 'transfer' | 'ussd';
function normalizeProvider(value: string): PaymentProvider {
	return (['flutterwave', 'korapay', 'opay', 'ewin-wallet', 'transfer', 'ussd'] as PaymentProvider[]).includes(value as PaymentProvider)
		? (value as PaymentProvider)
		: 'ewin-wallet';
}

const PRICES = {
	'sabi-day': 100,
	'family-plus': 5000,
	'school': 10000,
	'school-xl': 20000
} as const;

const SEATS = { 'family-plus': 4, 'school': 150, 'school-xl': 500 } as const;

/** Monthly catalogue price in Naira; annual billing is ten monthly payments. */
function priceFor(p: keyof typeof PRICES, iv: 'monthly' | 'annual'): number {
	if (p === 'sabi-day') return PRICES[p];
	return iv === 'annual' ? PRICES[p] * 10 : PRICES[p];
}

function periodMsFor(p: string, iv: string): number {
	if (p === 'sabi-day') return DAY;
	return iv === 'annual' ? 365 * DAY : MONTH;
}
const DAY = 24 * 60 * 60 * 1000;
const MONTH = 30 * DAY;

function makeCode(kind: 'FAM' | 'SCH'): string {
	const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
	const chunk = () => {
		const bytes = new Uint8Array(4);
		crypto.getRandomValues(bytes);
		return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
	};
	return `SABI-${kind}-${chunk()}-${chunk()}`;
}

/** True when the user has live access: own plan not expired, or joined a
 *  still-active plan through a Sabi Key. Locked plans return false. */
export const accessState = query({
	args: { userId: v.id('users') },
	handler: async (ctx, { userId }) => {
		const now = Date.now();
		const sub = await ctx.db
			.query('subscriptions')
			.withIndex('by_user', (q) => q.eq('userId', userId))
			.collect();
		const own = sub.sort((a, b) => b.createdAt - a.createdAt)[0] ?? null;
		const ownActive = Boolean(own && own.status === 'active' && own.currentPeriodEnd > now);
		const member = await ctx.db
			.query('users')
			.withIndex('by_id', (q) => q.eq('_id', userId))
			.first();
		return { active: ownActive, plan: own?.plan ?? member?.plan ?? 'free', expiresAt: own?.currentPeriodEnd ?? null };
	}
});

/** ₦100 buys 24 hours of everything. Confirmed by the payment webhook.
 *  Internal only — every money movement in this module is webhook/admin-driven;
 *  the E-WIN Hub is the money authority and clients never call these. */
export const activateDayPass = internalMutation({
	args: { userId: v.id('users'), reference: v.string() },
	handler: async (ctx, { userId, reference }) => {
		const now = Date.now();
		const sub = await ctx.db
			.query('subscriptions')
			.withIndex('by_user', (q) => q.eq('userId', userId))
			.collect();
		const existing = sub.find((s) => s.plan === 'sabi-day' && s.status === 'active');
		const periodEnd = Math.max(now, existing?.currentPeriodEnd ?? now) + DAY;
		if (existing) {
			await ctx.db.patch(existing._id, { currentPeriodEnd: periodEnd, reference, amountNaira: 100 });
		} else {
			await ctx.db.insert('subscriptions', {
				userId,
				plan: 'sabi-day',
				amountNaira: 100,
				interval: 'monthly',
				status: 'active',
				provider: 'ewin-wallet',
				reference,
				currentPeriodEnd: periodEnd,
				createdAt: now
			});
		}
		return { expiresAt: periodEnd };
	}
});

/** Owner generates a Sabi Key bound to their plan and its expiry. */
export const createPlanKey = internalMutation({
	args: { userId: v.id('users'), plan },
	handler: async (ctx, { userId, plan }) => {
		if (plan === 'sabi-day') throw new Error('Day Passes do not have shareable keys');
		const sub = await ctx.db
			.query('subscriptions')
			.withIndex('by_user', (q) => q.eq('userId', userId))
			.collect();
		const own = sub.sort((a, b) => b.createdAt - a.createdAt)[0];
		if (!own || own.status !== 'active' || own.currentPeriodEnd <= Date.now()) {
			throw new Error('An active plan is required before generating a Sabi Key');
		}
		const existing = await ctx.db
			.query('planKeys')
			.withIndex('by_owner', (q) => q.eq('ownerId', userId))
			.collect();
		const live = existing.find((k) => !k.locked && k.expiresAt > Date.now());
		if (live) return { code: live.code, seats: live.seats, used: live.used, expiresAt: live.expiresAt };

		const code = makeCode(plan === 'family-plus' ? 'FAM' : 'SCH');
		const seats = SEATS[plan];
		await ctx.db.insert('planKeys', {
			code,
			plan,
			ownerId: userId,
			seats,
			used: 0,
			expiresAt: own.currentPeriodEnd,
			locked: false,
			createdAt: Date.now()
		});
		return { code, seats, used: 0, expiresAt: own.currentPeriodEnd };
	}
});

/** Member pastes a key: joins the plan, shares its expiry, consumes a seat. */
export const redeemPlanKey = internalMutation({
	args: { userId: v.id('users'), code: v.string() },
	handler: async (ctx, { userId, code }) => {
		const normalized = code.trim().toUpperCase();
		const key = await ctx.db
			.query('planKeys')
			.withIndex('by_code', (q) => q.eq('code', normalized))
			.first();
		if (!key) throw new Error('This Sabi Key was not found');
		if (key.locked || key.expiresAt <= Date.now()) throw new Error('This key is locked — the plan has expired');
		if (key.used >= key.seats) throw new Error(`All ${key.seats} seats on this key are in use`);

		await ctx.db.patch(key._id, { used: key.used + 1 });
		const sub = await ctx.db
			.query('subscriptions')
			.withIndex('by_user', (q) => q.eq('userId', userId))
			.collect();
		const existing = sub.find((s) => s.reference === normalized);
		if (existing) {
			await ctx.db.patch(existing._id, { currentPeriodEnd: key.expiresAt, status: 'active' });
		} else {
			await ctx.db.insert('subscriptions', {
				userId,
				plan: key.plan,
				amountNaira: 0,
				interval: 'monthly',
				status: 'active',
				provider: 'ewin-wallet',
				reference: normalized,
				currentPeriodEnd: key.expiresAt,
				createdAt: Date.now()
			});
		}
		return { plan: key.plan, expiresAt: key.expiresAt, seatsLeft: key.seats - key.used - 1 };
	}
});

/** Locks every key under a plan when it expires or is cancelled. */
export const lockExpiredKeys = internalMutation({
	args: {},
	handler: async (ctx) => {
		const now = Date.now();
		const keys = await ctx.db.query('planKeys').collect();
		let locked = 0;
		for (const key of keys) {
			if (!key.locked && key.expiresAt <= now) {
				await ctx.db.patch(key._id, { locked: true });
				locked++;
			}
		}
		return { locked };
	}
});

export const current = query({
	args: { userId: v.id('users') },
	handler: async (ctx, { userId }) => {
		const subs = await ctx.db
			.query('subscriptions')
			.withIndex('by_user', (q) => q.eq('userId', userId))
			.collect();
		return subs.sort((a, b) => b.createdAt - a.createdAt)[0] ?? null;
	}
});

export const invoices = query({
	args: { userId: v.id('users') },
	handler: async (ctx, { userId }) => {
		return await ctx.db
			.query('payments')
			.withIndex('by_user', (q) => q.eq('userId', userId))
			.order('desc')
			.take(24);
	}
});

/** Creates a pending payment. The hub wallet is debited, or the returned
 *  reference is paid through Flutterwave/Korapay/OPay and settled by webhook. */
export const startCheckout = internalMutation({
	args: { userId: v.id('users'), plan, interval, provider },
	handler: async (ctx, { userId, plan, interval, provider }) => {
		const amountNaira = priceFor(plan, interval);
		const bytes = new Uint8Array(4);
		crypto.getRandomValues(bytes);
		const suffix = Array.from(bytes, (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 6).toUpperCase();
		const reference = `SAB-${Date.now().toString(36).toUpperCase()}-${suffix}`;
		const paymentId = await ctx.db.insert('payments', {
			userId,
			amountNaira,
			plan,
			interval,
			status: 'pending',
			provider,
			reference,
			createdAt: Date.now()
		});
		return { paymentId, reference, amountNaira };
	}
});

** Read-back for webhook verification: Pages Functions compare the gateway's
 *  re-queried amount/reference against this pending record before settling. */
export const paymentByReference = internalQuery({
	args: { reference: v.string() },
	handler: async (ctx, { reference }) => {
		const payment = await ctx.db
			.query('payments')
			.withIndex('by_reference', (q) => q.eq('reference', reference))
			.first();
		if (!payment) return null;
		return {
			amountNaira: payment.amountNaira,
			status: payment.status,
			provider: payment.provider,
			userId: payment.userId
		};
	}
});

/** Called by the verified gateway webhook (Flutterwave/Korapay/OPay) after
 *  the charge succeeds, or by the hub after a wallet debit. */
export const confirmPayment = internalMutation({
	args: { reference: v.string() },
	handler: async (ctx, { reference }) => {
		const payment = await ctx.db
			.query('payments')
			.withIndex('by_reference', (q) => q.eq('reference', reference))
			.first();
		if (!payment) throw new Error('Unknown payment reference');
		if (payment.status === 'successful') return { alreadyProcessed: true };

		await ctx.db.patch(payment._id, { status: 'successful', paidAt: Date.now() });

		const userId = payment.userId;
		if (!userId) return { alreadyProcessed: false };

		const user = await ctx.db.get(userId);
		// Prefer the plan recorded at checkout; fall back to amount inference
		// only for legacy payments created before plan was stored.
		const paidPlan =
			payment.plan ?? (payment.amountNaira <= 100 ? 'sabi-day' : payment.amountNaira >= 20_000 ? 'school-xl' : payment.amountNaira >= 10_000 ? 'school' : 'family-plus');
		const paidInterval = payment.interval ?? 'monthly';
		await ctx.db.patch(userId, { plan: paidPlan });

		// ₦100 = 24h day pass; monthly plans = 30 days; annual = 365 days.
		const periodMs = periodMsFor(paidPlan, paidInterval);
		const existing = await ctx.db
			.query('subscriptions')
			.withIndex('by_user', (q) => q.eq('userId', userId))
			.collect();
		const active = existing.sort((a, b) => b.createdAt - a.createdAt)[0];

		if (active) {
			await ctx.db.patch(active._id, {
				status: 'active',
				plan: paidPlan,
				interval: paidInterval as 'monthly' | 'annual',
				amountNaira: payment.amountNaira,
				provider: normalizeProvider(payment.provider),
				reference,
				currentPeriodEnd: Date.now() + periodMs
			});
		} else {
			await ctx.db.insert('subscriptions', {
				userId,
				plan: paidPlan,
				amountNaira: payment.amountNaira,
				interval: paidInterval as 'monthly' | 'annual',
				status: 'active',
				provider: normalizeProvider(payment.provider),
				reference,
				currentPeriodEnd: Date.now() + periodMs,
				createdAt: Date.now()
			});
		}

		await ctx.db.insert('notifications', {
			userId,
			title: 'Subscription active',
			body: `Payment of ₦${payment.amountNaira.toLocaleString('en-NG')} confirmed.`,
			kind: 'billing',
			read: false,
			href: '/parent/billing',
			createdAt: Date.now()
		});
		return { alreadyProcessed: false };
	}
});

export const cancel = internalMutation({
	args: { userId: v.id('users') },
	handler: async (ctx, { userId }) => {
		const subs = await ctx.db
			.query('subscriptions')
			.withIndex('by_user', (q) => q.eq('userId', userId))
			.collect();
		const active = subs.find((s) => s.status === 'active');
		if (active) await ctx.db.patch(active._id, { status: 'cancelled' });
		return { cancelled: Boolean(active) };
	}
});
