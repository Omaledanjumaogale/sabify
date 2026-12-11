import { json } from '../../../lib/session';
import { settleConvexPayment, verifyGatewayWebhook, type Gateway } from '../../../lib/payments';

const GATEWAYS: Gateway[] = ['flutterwave', 'korapay', 'opay'];

/**
 * POST /api/payments/webhook/:gateway — verified settlement events from
 * Flutterwave, Korapay and OPay.
 *
 * Flow: verify the gateway signature (fail closed) → extract the Sabify
 * checkout reference (SAB-…) → settle via Convex confirmPayment with the
 * admin key. Wallet top-up events belong to the E-WIN Hub (its wallet is
 * the money authority); non-Sabify references are acknowledged and ignored.
 *
 * Point each gateway dashboard webhook at:
 *   https://sabify.ewinproject.org/api/payments/webhook/flutterwave
 *   https://sabify.ewinproject.org/api/payments/webhook/korapay
 *   https://sabify.ewinproject.org/api/payments/webhook/opay
 */
export const onRequestPost = async (context: any) => {
	const gateway = String(context.params.gateway ?? '').toLowerCase() as Gateway;
	if (!GATEWAYS.includes(gateway)) return json({ ok: false, error: 'Unknown payment gateway.' }, 404);

	const env = context.env ?? {};
	const rawBody = await context.request.text().catch(() => '');
	const { verified, configured } = await verifyGatewayWebhook(gateway, context.request, rawBody, env);
	if (!configured) return json({ ok: false, error: `${gateway} webhooks are not configured on this deployment.` }, 503);
	if (!verified) return json({ ok: false, error: 'Webhook signature verification failed.' }, 401);

	let body: any = null;
	try {
		body = JSON.parse(rawBody);
	} catch {
		return json({ ok: false, error: 'Malformed webhook payload.' }, 400);
	}

	const data = body?.data ?? body;
	const reference = String(data?.tx_ref ?? data?.reference ?? data?.txRef ?? '');
	const status = String(data?.status ?? '').toLowerCase();
	const successful = status === 'successful' || status === 'success' || status === 'completed' || status === 'paid';

	if (!reference.startsWith('SAB-')) {
		// Hub wallet top-up or another platform's event — not Sabify's to settle.
		return json({ ok: true, ignored: true, reason: 'Not a Sabify checkout reference.' });
	}
	if (!successful) {
		return json({ ok: true, ignored: true, reason: `Event status "${status || 'unknown'}" is not a successful charge.` });
	}

	const settled = await settleConvexPayment(env, reference);
	if (!settled) {
		return json({ ok: false, error: 'Verified payment received, but settlement is not configured (CONVEX_DEPLOY_KEY / PUBLIC_CONVEX_URL).' }, 503);
	}
	return json({ ok: true, settled: true, reference, gateway });
};
