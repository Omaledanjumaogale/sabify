import { v } from 'convex/values';
import { internalMutation, mutation, query } from './_generated/server';

/* ================================================================== */
/* E-WIN referral & wallet backend                                     */
/*                                                                     */
/* Mirrors src/lib/stores/wallet.ts. The central E-WIN platform calls   */
/* `creditCommissionFromPayment` (internal) whenever a downline payment */
/* settles — a Sabify plan, an e-book generation, a course purchase —   */
/* and 25% of the naira lands in the upline's wallet automatically.     */
/* ================================================================== */

/** Share of every downline payment credited to the referrer's wallet. */
export const COMMISSION_RATE = 0.25;

export const MIN_WITHDRAWAL = 1000;

/** Get or create the unique E-WIN ID for a user. Internal: the E-WIN Hub is
 *  the money authority (ewin.platform.json); no client may move money here. */
export const ensureEwinId = internalMutation({
	args: { userId: v.id('users') },
	handler: async (ctx, args) => {
		const user = await ctx.db.get(args.userId);
		if (!user) throw new Error('User not found');
		if (user.ewinId) return user.ewinId;
		const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
		const chunk = (n: number) =>
			Array.from({ length: n }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
		const ewinId = `EWIN-${chunk(4)}-${chunk(4)}`;
		await ctx.db.patch(args.userId, { ewinId, walletBalance: user.walletBalance ?? 0 });
		return ewinId;
	}
});

/** Attach a referrer when a new account signs up with ?ref=EWIN-XXXX-XXXX. */
export const attachReferral = internalMutation({
	args: { userId: v.id('users'), sponsorEwinId: v.string() },
	handler: async (ctx, { userId, sponsorEwinId }) => {
		const user = await ctx.db.get(userId);
		if (!user) throw new Error('User not found');
		if (user.referredByEwinId) return { ok: true, already: true }; // first referrer wins
		const sponsor = (
			await ctx.db.query('users').withIndex('by_ewin_id', (q) => q.eq('ewinId', sponsorEwinId)).unique()
		);
		if (!sponsor) return { ok: false, reason: 'unknown-code' };
		if (sponsor._id === userId) return { ok: false, reason: 'self-referral' };
		await ctx.db.patch(userId, { referredByEwinId: sponsorEwinId });
		await ctx.db.insert('referrals', {
			sponsorId: sponsor._id,
			referralId: userId,
			sponsorEwinId,
			referralEwinId: user.ewinId ?? '',
			createdAt: Date.now()
		});
		return { ok: true, already: false };
	}
});

/**
 * Called by the central E-WIN platform when ANY payment by a user settles.
 * 25% of the amount is credited to that user's upline, automatically.
 * This is the single integration point for plans, e-books and courses.
 */
export const creditCommissionFromPayment = internalMutation({
	args: {
		payerUserId: v.id('users'),
		amount: v.number(),
		product: v.string(),
		paymentRef: v.optional(v.string())
	},
	handler: async (ctx, { payerUserId, amount, product, paymentRef }) => {
		if (amount <= 0) return null;
		const payer = await ctx.db.get(payerUserId);
		if (!payer?.referredByEwinId) return null; // no upline -> no commission
		const sponsor = (
			await ctx.db.query('users').withIndex('by_ewin_id', (q) => q.eq('ewinId', payer.referredByEwinId)).unique()
		);
		if (!sponsor) return null;
		const commission = Math.round(amount * COMMISSION_RATE);
		await ctx.db.insert('walletTransactions', {
			userId: sponsor._id,
			kind: 'commission',
			amount: commission,
			product,
			fromUserId: payerUserId,
			paymentRef,
			status: 'credited',
			createdAt: Date.now()
		});
		await ctx.db.patch(sponsor._id, {
			walletBalance: (sponsor.walletBalance ?? 0) + commission
		});
		return { sponsorId: sponsor._id, commission };
	}
});

/** Wallet snapshot for the wallet page. */
export const walletSummary = query({
	args: { userId: v.id('users') },
	handler: async (ctx, { userId }) => {
		const [user, txs, referrals] = await Promise.all([
			ctx.db.get(userId),
			ctx.db
				.query('walletTransactions')
				.withIndex('by_user_time', (q) => q.eq('userId', userId))
				.order('desc')
				.take(40),
			ctx.db.query('referrals').withIndex('by_sponsor', (q) => q.eq('sponsorId', userId)).collect()
		]);
		const commissions = txs.filter((t) => t.kind === 'commission');
		const totalEarned = commissions.reduce((sum, t) => sum + t.amount, 0);
		const withdrawn = txs
			.filter((t) => t.kind === 'withdrawal' && t.status !== 'pending')
			.reduce((sum, t) => sum + Math.abs(t.amount), 0);
		const perDownline = new Map<string, { paid: number; earned: number; payments: number }>();
		for (const t of commissions) {
			const key = t.fromUserId ?? 'unknown';
			const cur = perDownline.get(key) ?? { paid: 0, earned: 0, payments: 0 };
			perDownline.set(key, { paid: cur.paid + Math.round(t.amount / COMMISSION_RATE), earned: cur.earned + t.amount, payments: cur.payments + 1 });
		}
		const downlines = await Promise.all(
			referrals.map(async (r) => {
				const member = await ctx.db.get(r.referralId);
				const stats = perDownline.get(r.referralId) ?? { paid: 0, earned: 0, payments: 0 };
				return {
					name: member?.name ?? 'E-WIN member',
					avatar: member?.avatar ?? '🧑🏾',
					joinedAt: r.createdAt,
					paidTotal: stats.paid,
					earned: stats.earned,
					payments: stats.payments
				};
			})
		);
		return {
			ewinId: user?.ewinId ?? null,
			referredBy: user?.referredByEwinId ?? null,
			balance: user?.walletBalance ?? 0,
			totalEarned,
			withdrawn,
			transactions: txs,
			downlines
		};
	}
});

/** Queue a payout to a Nigerian bank account. */
export const requestWithdrawal = internalMutation({
	args: { userId: v.id('users'), amount: v.number(), destination: v.string() },
	handler: async (ctx, { userId, amount, destination }) => {
		const user = await ctx.db.get(userId);
		if (!user) throw new Error('User not found');
		const balance = user.walletBalance ?? 0;
		if (amount < MIN_WITHDRAWAL) return { ok: false, message: 'Minimum withdrawal is ₦1,000.' };
		if (amount > balance) return { ok: false, message: 'You cannot withdraw more than your balance.' };
		await ctx.db.insert('walletTransactions', {
			userId,
			kind: 'withdrawal',
			amount: -amount,
			product: `To ${destination}`,
			status: 'pending',
			createdAt: Date.now()
		});
		await ctx.db.patch(userId, { walletBalance: balance - amount });
		return { ok: true, message: 'Withdrawal queued. Payouts run every Friday.' };
	}
});
