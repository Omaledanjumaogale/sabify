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

async function hmacSha512Hex(secret: string, body: string): Promise<string> {
	const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-512' }, false, ['sign']);
	const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body));
	return Array.from(new Uint8Array(signature), (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Verify a gateway webhook signature. Fails closed in both directions:
 * no secret configured → not verified (caller answers 503); bad signature
 * → not verified (caller answers 401). Schemes mirror the E-WIN Hub gateway
 * code (convex/lib/gateways.ts), proven against the same merchant accounts:
 *
 * - Flutterwave: `verif-hash` header equals the dashboard webhook secret.
 * - Korapay: hex HMAC-SHA256(secret, JSON.stringify(body.data)) in the
 *   `x-korapay-signature` header.
 * - OPay: hex HMAC-SHA512(secret, rawBody) carried in body.sha512.
 *
 * Callers must still re-query the gateway for the final amount/status.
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
	if (gateway === 'korapay') {
		const signature = (request.headers.get('x-korapay-signature') ?? '').toLowerCase();
		if (!signature || !body_data_present(rawBody)) return { verified: false, configured: true };
		let dataObject = '';
		try {
			dataObject = JSON.stringify((JSON.parse(rawBody) as { data?: unknown }).data);
		} catch {
			return { verified: false, configured: true };
		}
		const expected = await hmacHex(secret, dataObject);
		return { verified: safeEqual(signature, expected), configured: true };
	}
	// OPay
	let sha512 = '';
	try {
		sha512 = String((JSON.parse(rawBody) as { sha512?: unknown }).sha512 ?? '');
	} catch {
		return { verified: false, configured: true };
	}
	if (!sha512 || !/^[a-f0-9]{128}$/i.test(sha512)) return { verified: false, configured: true };
	const expected = await hmacSha512Hex(secret, rawBody);
	return { verified: safeEqual(sha512.toLowerCase(), expected), configured: true };
}

function body_data_present(rawBody: string): boolean {
	try {
		return (JSON.parse(rawBody) as { data?: unknown }).data !== undefined;
	} catch {
		return false;
	}
}

export interface HubWalletResult {
	ok: boolean;
	status: number;
	data: unknown;
}

/**
 * Call the E-WIN Hub wallet bridge (hub convex/http.ts POST /wallet/v1).
 * The hub authenticates per-platform HMAC-SHA256 signatures over
 * `${timestampMs}.${rawBody}` with headers X-Ewin-Timestamp /
 * X-Ewin-Signature, using the per-platform secret stored hub-side as
 * EWIN_WALLET_KEY_SABIFY and here as EWIN_WALLET_SECRET. Body shape:
 * { version: 1, platformId, subject, operation, key, ... } where `key` is a
 * caller-supplied idempotency key and `subject` is the linked Sabify user
 * id. When no hub secret is configured the call goes unsigned and the hub
 * rejects it — the result surfaces that honestly (ok:false) instead of
 * pretending a balance exists.
 */
export async function hubWalletRequest(env: any, operation: string, payload: Record<string, unknown>): Promise<HubWalletResult> {
	const url = String(env?.EWIN_WALLET_BRIDGE_URL ?? DEFAULT_HUB_WALLET_BRIDGE).replace(/\/+$/, '');
	const { platformId: payloadPlatform, ...rest } = payload;
	const body: Record<string, unknown> = {
		...rest,
		version: 1,
		platformId: typeof payloadPlatform === 'string' ? payloadPlatform : 'sabify',
		operation
	};
	const raw = JSON.stringify(body);
	const headers: Record<string, string> = { 'Content-Type': 'application/json' };
	const secret = String(env?.EWIN_WALLET_SECRET ?? '');
	if (secret.length >= 32) {
		const timestamp = String(Date.now());
		const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
		const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${timestamp}.${raw}`));
		headers['X-Ewin-Timestamp'] = timestamp;
		headers['X-Ewin-Signature'] = Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, '0')).join('');
	}
	try {
		const response = await fetch(url, { method: 'POST', headers, body: raw });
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

/** Authenticated Convex HTTP API call with the deployment admin (deploy) key. */
export async function convexAdminCall<T>(env: any, kind: 'mutation' | 'query', path: string, args: Record<string, unknown>): Promise<T> {
	const convexUrl = String(env?.PUBLIC_CONVEX_URL ?? '').replace(/\/+$/, '');
	const deployKey = String(env?.CONVEX_DEPLOY_KEY ?? '');
	if (!convexUrl || !deployKey) throw new Error('not_configured');
	const response = await fetch(`${convexUrl}/api/${kind}`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json', Authorization: `ConvexAuth ${deployKey}` },
		body: JSON.stringify({ path, args, format: 'json' }),
		signal: AbortSignal.timeout(20000)
	});
	const data = (await response.json().catch(() => null)) as { status?: string; value?: T; errorMessage?: string } | null;
	if (!response.ok || data?.status !== 'success') throw new Error(data?.errorMessage ?? 'convex_unavailable');
	return data.value as T;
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
			headers: { 'Content-Type': 'application/json', Authorization: `ConvexAuth ${deployKey}` },
			body: JSON.stringify({ path: 'subscriptions:confirmPayment', args: { reference }, format: 'json' })
		});
		return response.ok;
	} catch {
		return false;
	}
}
