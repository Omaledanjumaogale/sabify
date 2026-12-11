/**
 * Sabify checkout initiation (Cloudflare Pages Function).
 *
 * POST /api/payments/checkout  { provider, plan, interval, userId, email, name }
 *   provider: 'flutterwave' | 'korapay' | 'opay' | 'ewin-wallet'
 *
 * Gateway keys live ONLY in Pages environment variables (never in the client
 * bundle). The pending payment is created in Convex via the admin HTTP API
 * (CONVEX_DEPLOY_KEY), then a hosted checkout URL is returned for redirect.
 * Until a provider's keys are configured this endpoint answers 503
 * { configured:false } and no charge is attempted — the UI says so truthfully.
 *
 * E-WIN wallet checkouts settle through the hub PAYG bridge
 * (POST <hub-convex-site>/wallet/v1, HMAC-signed with EWIN_WALLET_SECRET):
 * quote -> hold -> activate locally -> release. The hub secret is issued
 * per-platform as EWIN_WALLET_KEY_SABIFY in the hub Convex env; the same
 * value is stored here as EWIN_WALLET_SECRET.
 */

import { convexAdminCall, hubWalletRequest } from '../../lib/payments';

interface Env {
	PUBLIC_CONVEX_URL?: string;
	CONVEX_DEPLOY_KEY?: string;
	FLUTTERWAVE_SECRET_KEY?: string;
	KORAPAY_SECRET_KEY?: string;
	OPAY_MERCHANT_ID?: string;
	OPAY_PUBLIC_KEY?: string;
	OPAY_SECRET_KEY?: string;
	OPAY_API_BASE_URL?: string;
	EWIN_WALLET_SECRET?: string;
	EWIN_HUB_SITE_URL?: string;
}

const PLANS = ['sabi-day', 'family-plus', 'school', 'school-xl'] as const;
const PROVIDERS = ['flutterwave', 'korapay', 'opay', 'ewin-wallet'] as const;
type Provider = (typeof PROVIDERS)[number];

const json = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

const convexAdmin = convexAdminCall;


function gatewayConfigured(env: Env, provider: Provider): boolean {
	if (provider === 'flutterwave') return Boolean(env.FLUTTERWAVE_SECRET_KEY);
	if (provider === 'korapay') return Boolean(env.KORAPAY_SECRET_KEY);
	if (provider === 'opay') return Boolean(env.OPAY_MERCHANT_ID && env.OPAY_PUBLIC_KEY && env.OPAY_SECRET_KEY);
	return Boolean(env.EWIN_WALLET_SECRET && env.CONVEX_DEPLOY_KEY);
}


function opayBase(env: Env): string {
	return (env.OPAY_API_BASE_URL ?? 'https://liveapi.opaycheckout.com').replace(/\/$/, '');
}

type Ctx<E> = { request: Request; env: E; params: Record<string, string> };

export const onRequestPost: (ctx: Ctx<Env>) => Promise<Response> = async ({ request, env }) => {
	let input: Record<string, unknown>;
	try {
		input = (await request.json()) as Record<string, unknown>;
	} catch {
		return json({ error: 'invalid_json' }, 400);
	}
	const provider = input.provider as Provider;
	const plan = input.plan as (typeof PLANS)[number];
	const interval = input.interval === 'annual' ? 'annual' : 'monthly';
	const userId = typeof input.userId === 'string' ? input.userId : '';
	const email = typeof input.email === 'string' ? input.email : '';
	const name = typeof input.name === 'string' && input.name ? input.name : 'Sabify customer';
	if (!(PROVIDERS as readonly string[]).includes(provider) || !(PLANS as readonly string[]).includes(plan) || !userId || !email.includes('@')) {
		return json({ error: 'invalid_checkout_request' }, 400);
	}
	if (!env.CONVEX_DEPLOY_KEY || !env.PUBLIC_CONVEX_URL) return json({ configured: false, error: 'not_connected' }, 503);
	if (!gatewayConfigured(env, provider)) return json({ configured: false, error: 'provider_not_connected' }, 503);

	const origin = new URL(request.url).origin;
	const returnUrl = `${origin}/pricing?payment=return`;
	const callbackUrl = `${origin}/api/payments/webhook/${provider === 'ewin-wallet' ? 'flutterwave' : provider}`;

	try {
		if (provider === 'ewin-wallet') {
			// Hub PAYG: quote + hold, activate the Sabify plan, then release to settle.
			const quote = await hubWalletRequest(env, 'quote', {
				platformId: 'sabify',
				subject: userId,
				key: `sabify:${userId}:${plan}:${Date.now()}`,
				actionKey: `sabify.plan.${plan}`,
				target: plan
			});
			const quoteId = quote.ok ? ((quote.data as { quoteId?: string; _id?: string })?.quoteId ?? (quote.data as { _id?: string })?._id) : undefined;
			if (!quoteId) throw new Error('wallet_bridge_failed');
			const started = await convexAdmin<{ reference: string }>(env, 'mutation', 'subscriptions:startCheckout', {
				userId,
				plan,
				interval,
				provider: 'ewin-wallet'
			});
			const held = await hubWalletRequest(env, 'hold', {
				platformId: 'sabify',
				subject: userId,
				key: `sabify:${started.reference}:hold`,
				quoteId
			});
			if (!held.ok) throw new Error('wallet_bridge_failed');
			await convexAdmin(env, 'mutation', 'subscriptions:confirmPayment', { reference: started.reference });
			await hubWalletRequest(env, 'release', {
				platformId: 'sabify',
				subject: userId,
				key: `sabify:${started.reference}:release`,
				quoteId: held.ok ? ((held.data as { receipt?: string })?.receipt ?? quoteId) : quoteId,
				resultId: started.reference
			});
			return json({ ok: true, activated: true, reference: started.reference });
		}

		const started = await convexAdmin<{ reference: string; amountNaira: number }>(env, 'mutation', 'subscriptions:startCheckout', {
			userId,
			plan,
			interval,
			provider
		});
		const { reference, amountNaira } = started;
		let checkoutUrl = '';

		if (provider === 'flutterwave') {
			const res = await fetch('https://api.flutterwave.com/v3/payments', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.FLUTTERWAVE_SECRET_KEY}` },
				body: JSON.stringify({
					tx_ref: reference,
					amount: amountNaira,
					currency: 'NGN',
					redirect_url: returnUrl,
					payment_options: 'card,banktransfer,ussd',
					customer: { email, name },
					meta: { consumer_id: userId },
					customizations: { title: 'Sabify', description: `Sabify ${plan} plan` }
				}),
				signal: AbortSignal.timeout(20000)
			});
			const data = (await res.json().catch(() => null)) as { status?: string; data?: { link?: string } } | null;
			checkoutUrl = data?.status === 'success' ? data.data?.link ?? '' : '';
			if (checkoutUrl && new URL(checkoutUrl).hostname !== 'checkout.flutterwave.com') checkoutUrl = '';
		} else if (provider === 'korapay') {
			const res = await fetch('https://api.korapay.com/merchant/api/v1/charges/initialize', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.KORAPAY_SECRET_KEY}` },
				body: JSON.stringify({
					reference,
					amount: amountNaira,
					currency: 'NGN',
					customer: { email, name },
					redirect_url: returnUrl,
					merchant_bears_cost: false,
					channels: ['bank_transfer', 'card'],
					notification_url: callbackUrl
				}),
				signal: AbortSignal.timeout(20000)
			});
			const data = (await res.json().catch(() => null)) as { status?: boolean; data?: { checkout_url?: string } } | null;
			checkoutUrl = data?.status === true ? data.data?.checkout_url ?? '' : '';
			if (checkoutUrl && new URL(checkoutUrl).hostname !== 'checkout.korapay.com') checkoutUrl = '';
		} else {
			const body = {
				country: 'NG',
				reference,
				amount: { total: amountNaira * 100, currency: 'NGN' },
				returnUrl,
				cancelUrl: returnUrl,
				callbackUrl,
				expireAt: 30,
				customerName: name,
				customerEmail: email,
				productList: [{ name: `Sabify ${plan}`, description: `Sabify ${plan} plan`, price: amountNaira * 100, quantity: 1 }]
			};
			const res = await fetch(`${opayBase(env)}/api/v1/international/cashier/create`, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					MerchantId: env.OPAY_MERCHANT_ID as string,
					Authorization: `Bearer ${env.OPAY_PUBLIC_KEY}`
				},
				body: JSON.stringify(body),
				signal: AbortSignal.timeout(25000)
			});
			const data = (await res.json().catch(() => null)) as { code?: string; data?: { cashierUrl?: string } } | null;
			checkoutUrl = data?.code === '00000' ? data.data?.cashierUrl ?? '' : '';
			if (checkoutUrl) {
				const host = new URL(checkoutUrl).hostname;
				if (host !== 'checkout.opaycheckout.com' && !host.endsWith('.opaycheckout.com')) checkoutUrl = '';
			}
		}

		if (!checkoutUrl) return json({ error: 'gateway_unavailable' }, 502);
		return json({ ok: true, reference, checkoutUrl });
	} catch (error) {
		const message = error instanceof Error ? error.message : 'checkout_failed';
		if (message === 'not_configured') return json({ configured: false, error: 'not_connected' }, 503);
		return json({ error: 'checkout_failed' }, 502);
	}
};
