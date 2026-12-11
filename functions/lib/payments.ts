import { safeEqual } from './session';

/**
 * Payment architecture (E-WIN ecosystem):
 *
 * - The central E-WIN Hub wallet is the money authority. Sabify never holds
 *   balances; wallets are topped up and debited through the hub bridge.
 * - Cash enters the hub wallet through three gateways: Flutterwave, Korapay
 *   and OPay. Sabify's own checkout references (SAB-…) settle plan purchases
 *   that are deducted from the wallet or paid via a gateway webhook.
 * - Nothing here simulates money: without gateway secrets or a reachable
 *   hub bridge, every surface reports "not connected" and charges nothing.
 */

export const HUB_WALLET_URL = 'https://ewinproject.org/wallet';
export const DEFAULT_HUB_WALLET_BRIDGE = 'https://affable-dragon-883.eu-west-1.convex.site/wallet/v1';

export type Gateway = 'flutterwave' | 'korapay' | 'opay';

export interface GatewayStatus {
	flutterwave: boolean;
	korapay: boolean;
	opay: boolean;
	/** True when at least one cash-in gateway is configured. */
	payments: boolean;
	/** True when Sabify holds hub wallet credentials. */
	hubWallet: boolean;
}

export function gatewayStatus(env: any): GatewayStatus {
	const flutterwave = Boolean(env?.FLUTTERWAVE_SECRET_KEY);
	const korapay = Boolean(env?.KORAPAY_SECRET_KEY);
	const opay = Boolean(env?.OPAY_PUBLIC_KEY || env?.OPAY_SECRET_KEY);
	return {
		flutterwave,
		korapay,
		opay,
		payments: flutterwave || korapay || opay,
		hubWallet: Boolean(env?.EWIN_WALLET_SECRET)
	};
}

function webhookSecret(env: any, gateway: Gateway): string {
	if (gateway === 'flutterwave') return String(env?.FLUTTERWAVE_WEBHOOK_SECRET ?? '');
	if (gateway === 'korapay') return String(env?.KORAPAY_WEBHOOK_SECRET ?? env?.KORAPAY_SECRET_KEY ?? '');
	return String(env?.OPAY_WEBHOOK_SECRET ?? env?.OPAY_SECRET_KEY ?? '');
}

async function hmacHex(secret: string, body: string): Promise<string> {
	const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
	const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body));
	return Array.from(new Uint8Array(signature), (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Verify a gateway webhook signature. Fails closed in both directions:
 * no secret configured → not verified (caller answers 503); bad signature
 * → not verified (caller answers 401).
 *
 * - Flutterwave signs with the `verif-hash` header equal to the webhook
 *   secret configured in the dashboard.
 * - Korapay and OPay sign the raw body with HMAC-SHA256 (hex) using the
 *   secret key; the hex digest arrives in the signature header. Confirm the
 *   exact header name against each dashboard when keys are provisioned —
 *   a mismatch rejects safely rather than accepting forged events.
 */
export async function verifyGatewayWebhook(
	gateway: Gateway,
	request: Request,
	rawBody: string,
	env: any
): Promise<{ verified: boolean; configured: boolean }> {
	const secret = webhookSecret(env, gateway);
	if (!secret) return { verified: false, configured: false };
	if (gateway === 'flutterwave') {
		const header = request.headers.get('verif-hash') ?? '';
		return { verified: header.length > 0 && safeEqual(header, secret), configured: true };
	}
	const signature = (
		request.headers.get('x-signature') ||
		request.headers.get('X-Signature') ||
		request.headers.get('korapay-signature') ||
		request.headers.get('opay-signature') ||
		''
	).toLowerCase();
	if (!signature) return { verified: false, configured: true };
	const expected = await hmacHex(secret, rawBody);
	return { verified: safeEqual(signature, expected), configured: true };
}

export interface HubWalletResult {
	ok: boolean;
	status: number;
	data: unknown;
}

/**
 * Call the E-WIN Hub wallet bridge. The bridge is RPC-style: POST JSON with
 * an `operation` field to /wallet/v1. When no hub secret is configured the
 * call is anonymous and the hub may reject it — the result surfaces that
 * honestly instead of pretending a balance exists.
 */
export async function hubWalletRequest(env: any, operation: string, payload: Record<string, unknown>): Promise<HubWalletResult> {
	const url = String(env?.EWIN_WALLET_BRIDGE_URL ?? DEFAULT_HUB_WALLET_BRIDGE).replace(/\/+$/, '');
	const headers: Record<string, string> = { 'Content-Type': 'application/json' };
	if (env?.EWIN_WALLET_SECRET) headers.Authorization = `Bearer ${env.EWIN_WALLET_SECRET}`;
	try {
		const response = await fetch(url, { method: 'POST', headers, body: JSON.stringify({ operation, ...payload }) });
		const text = await response.text();
		let data: unknown = text;
		try {
			data = JSON.parse(text);
		} catch {
			/* plain-text bridge errors pass through as-is */
		}
		return { ok: response.ok, status: response.status, data };
	} catch {
		return { ok: false, status: 0, data: 'Hub wallet bridge unreachable.' };
	}
}

/**
 * Settle a verified Sabify checkout reference through Convex
 * (subscriptions:confirmPayment, an internal mutation callable only with
 * the deployment admin key). Returns false — never a fake success — when
 * the admin key or Convex URL is not configured.
 */
export async function settleConvexPayment(env: any, reference: string): Promise<boolean> {
	const convexUrl = String(env?.PUBLIC_CONVEX_URL ?? '').replace(/\/+$/, '');
	const deployKey = String(env?.CONVEX_DEPLOY_KEY ?? '');
	if (!convexUrl || !deployKey) return false;
	try {
		const response = await fetch(`${convexUrl}/api/mutation`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json', Authorization: `Convex ${deployKey}` },
			body: JSON.stringify({ path: 'subscriptions:confirmPayment', args: { reference }, format: 'json' })
		});
		return response.ok;
	} catch {
		return false;
	}
}
