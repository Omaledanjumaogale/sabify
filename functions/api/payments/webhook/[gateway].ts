/**
 * Sabify gateway webhooks (Cloudflare Pages Function).
 *
 * POST /api/payments/webhook/:gateway  (flutterwave | korapay | opay)
 *
 * Point each gateway dashboard webhook at:
 *   https://sabify.ewinproject.org/api/payments/webhook/<gateway>
 *
 * Verification is two-layer, mirroring the E-WIN Hub gateway code:
 *  1. Signature check via functions/lib/payments.ts verifyGatewayWebhook
 *     (Flutterwave verif-hash, Korapay HMAC-SHA256 over the data object,
 *     OPay HMAC-SHA512 in body.sha512) — hub-proven schemes.
 *  2. Authoritative re-query of the transaction with the gateway API and an
 *     exact reference + amount + currency match against the pending Convex
 *     payment record (subscriptions:paymentByReference).
 * Only then is the payment settled (subscriptions:confirmPayment, idempotent
 * in Convex). Unconfigured gateways answer 503 and settle nothing.
 */
import { convexAdminCall, settleConvexPayment, verifyGatewayWebhook, type Gateway } from '../../../lib/payments';

interface Env {
	PUBLIC_CONVEX_URL?: string;
	CONVEX_DEPLOY_KEY?: string;
	FLUTTERWAVE_SECRET_KEY?: string;
	FLUTTERWAVE_WEBHOOK_SECRET?: string;
	KORAPAY_SECRET_KEY?: string;
	OPAY_MERCHANT_ID?: string;
	OPAY_PUBLIC_KEY?: string;
	OPAY_SECRET_KEY?: string;
	OPAY_API_BASE_URL?: string;
}

type Ctx<E> = { request: Request; env: E; params: Record<string, string> };

const json = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

async function hexHmacSha512(secret: string, message: string): Promise<string> {
	const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-512' }, false, ['sign']);
	const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message));
	return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

type Pending = { amountNaira: number; status: string; provider: string } | null;
const SUCCESS = new Set(['success', 'successful', 'succeeded']);

async function settle(env: Env, reference: string): Promise<Response> {
	if (!(await settleConvexPayment(env, reference))) return json({ error: 'settlement_unavailable' }, 503);
	return json({ ok: true });
}

export const onRequestPost: (ctx: Ctx<Env>) => Promise<Response> = async ({ request, env, params }) => {
	const gateway = params.gateway as Gateway;
	if (!['flutterwave', 'korapay', 'opay'].includes(gateway)) return json({ error: 'unknown_gateway' }, 404);
	if (!env.CONVEX_DEPLOY_KEY || !env.PUBLIC_CONVEX_URL) return json({ configured: false }, 503);

	const raw = await request.text();
	if (new TextEncoder().encode(raw).byteLength > 32768) return json({ error: 'too_large' }, 413);

	let body: Record<string, any>;
	try {
		body = JSON.parse(raw) as Record<string, any>;
	} catch {
		return json({ error: 'invalid_json' }, 400);
	}

	const verdict = await verifyGatewayWebhook(gateway, request, raw, env);
	if (!verdict.configured) return json({ configured: false }, 503);
	if (!verdict.verified) return json({ error: 'invalid_signature' }, 401);

	try {
		if (gateway === 'flutterwave') {
			const secret = env.FLUTTERWAVE_SECRET_KEY;
			if (!secret) return json({ configured: false }, 503);
			const data = body.data ?? {};
			const reference = typeof data.tx_ref === 'string' ? data.tx_ref : '';
			const txId = data.id;
			if (!reference || reference.length > 200 || txId === undefined) return json({ error: 'invalid_reference' }, 400);
			const res = await fetch(`https://api.flutterwave.com/v3/transactions/${encodeURIComponent(String(txId))}/verify`, {
				headers: { Authorization: `Bearer ${secret}` },
				signal: AbortSignal.timeout(20000)
			});
			const verified = (await res.json().catch(() => null)) as { data?: Record<string, any> } | null;
			const tx = verified?.data ?? {};
			const pending = await convexAdminCall<Pending>(env, 'query', 'subscriptions:paymentByReference', { reference });
			if (!pending) return json({ error: 'unknown_reference' }, 404);
			const amountKobo = Math.round(Number(tx.amount_charged ?? tx.amount ?? 0) * 100);
			if (tx.tx_ref !== reference || String(tx.status ?? '').toLowerCase() !== 'successful' || tx.currency !== 'NGN' || amountKobo !== pending.amountNaira * 100) {
				return json({ error: 'verification_mismatch' }, 409);
			}
			return settle(env, reference);
		}

		if (gateway === 'korapay') {
			const secret = env.KORAPAY_SECRET_KEY;
			if (!secret) return json({ configured: false }, 503);
			if (body.event !== 'charge.success') return json({ ignored: true });
			const reference = typeof body.data?.reference === 'string' ? body.data.reference : '';
			if (!reference || reference.length > 200) return json({ error: 'invalid_reference' }, 400);
			const res = await fetch(`https://api.korapay.com/merchant/api/v1/charges/${encodeURIComponent(reference)}`, {
				headers: { Authorization: `Bearer ${secret}` },
				signal: AbortSignal.timeout(20000)
			});
			const verified = (await res.json().catch(() => null)) as { status?: boolean; data?: Record<string, any> } | null;
			const tx = verified?.data ?? {};
			const pending = await convexAdminCall<Pending>(env, 'query', 'subscriptions:paymentByReference', { reference });
			if (!pending) return json({ error: 'unknown_reference' }, 404);
			const status = String(tx.status ?? '').toLowerCase();
			const amountKobo = Math.round(Number(tx.amount ?? 0) * 100);
			if (verified?.status !== true || tx.reference !== reference || !SUCCESS.has(status) || tx.currency !== 'NGN' || amountKobo !== pending.amountNaira * 100) {
				return json({ error: 'verification_mismatch' }, 409);
			}
			return settle(env, reference);
		}

		// OPay: re-query the cashier order with the signed status API.
		const secret = env.OPAY_SECRET_KEY;
		if (!secret || !env.OPAY_MERCHANT_ID) return json({ configured: false }, 503);
		const data = (body.payload ?? body.data ?? body) as Record<string, any>;
		const reference = typeof (data.reference ?? data.merchantReference) === 'string' ? (data.reference ?? data.merchantReference) : '';
		const orderNo = data.orderNo ?? data.order_no ?? data.transactionId ?? data.token;
		if (!reference || reference.length > 200) return json({ error: 'invalid_reference' }, 400);
		const pending = await convexAdminCall<Pending>(env, 'query', 'subscriptions:paymentByReference', { reference });
		if (!pending) return json({ error: 'unknown_reference' }, 404);
		const statusBody = { country: 'NG', reference, ...(typeof orderNo === 'string' && orderNo ? { orderNo } : {}) };
		const statusRaw = JSON.stringify(statusBody);
		const statusSig = await hexHmacSha512(secret, statusRaw);
		const base = (env.OPAY_API_BASE_URL ?? 'https://liveapi.opaycheckout.com').replace(/\/$/, '');
		const res = await fetch(`${base}/api/v1/international/cashier/status`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json', MerchantId: env.OPAY_MERCHANT_ID, Authorization: `Bearer ${statusSig}` },
			body: statusRaw,
			signal: AbortSignal.timeout(25000)
		});
		const verified = (await res.json().catch(() => null)) as { code?: string; data?: Record<string, any> } | null;
		const tx = verified?.data ?? {};
		const status = String(tx.status ?? '').toLowerCase();
		const amountKobo = Number(tx.amount?.total ?? 0);
		if (verified?.code !== '00000' || tx.reference !== reference || !SUCCESS.has(status) || tx.amount?.currency !== 'NGN' || amountKobo !== pending.amountNaira * 100) {
			return json({ error: 'verification_mismatch' }, 409);
		}
		return settle(env, reference);
	} catch {
		return json({ error: 'verification_unavailable' }, 503);
	}
};
