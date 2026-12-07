export interface SessionPayload {
	sub: string;
	email: string;
	name: string;
	role: 'learner' | 'teacher' | 'parent' | 'admin' | 'superadmin';
	provider: string;
	iat: number;
	exp: number;
	/** Server-side session id; present for revocable account sessions. */
	sid?: string;
}

const encoder = new TextEncoder();

function b64url(input: Uint8Array | string): string {
	const bytes = typeof input === 'string' ? encoder.encode(input) : input;
	let binary = '';
	for (const byte of bytes) binary += String.fromCharCode(byte);
	return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64url(value: string): Uint8Array {
	const padded = value.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (value.length % 4)) % 4);
	const binary = atob(padded);
	const bytes = new Uint8Array(binary.length);
	for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
	return bytes;
}

async function hmac(secret: string): Promise<CryptoKey> {
	return crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

export async function signToken(payload: SessionPayload, secret: string): Promise<string> {
	const body = b64url(JSON.stringify(payload));
	const signature = await crypto.subtle.sign('HMAC', await hmac(secret), encoder.encode(body));
	return `${body}.${b64url(new Uint8Array(signature))}`;
}

export async function verifyToken(token: string, secret: string): Promise<SessionPayload | null> {
	try {
		const [body, signature] = token.split('.');
		if (!body || !signature) return null;
		const valid = await crypto.subtle.verify('HMAC', await hmac(secret), fromB64url(signature), encoder.encode(body));
		if (!valid) return null;
		const payload = JSON.parse(new TextDecoder().decode(fromB64url(body))) as SessionPayload;
		if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return null;
		return payload;
	} catch {
		return null;
	}
}

export function getCookie(request: Request, name: string): string | null {
	const header = request.headers.get('Cookie') ?? '';
	for (const part of header.split(';')) {
		const [key, ...rest] = part.trim().split('=');
		if (key === name) return decodeURIComponent(rest.join('='));
	}
	return null;
}

export function sessionCookie(token: string, secure: boolean, maxAge = 60 * 60 * 8): string {
	return `sabify_session=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
}

export function clearSessionCookie(secure: boolean): string {
	return `sabify_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? '; Secure' : ''}`;
}

export function stateCookie(state: string, secure: boolean): string {
	return `sabify_oauth_state=${encodeURIComponent(state)}; Path=/api/auth/oauth; HttpOnly; SameSite=Lax; Max-Age=600${secure ? '; Secure' : ''}`;
}

export function clearStateCookie(secure: boolean): string {
	return `sabify_oauth_state=; Path=/api/auth/oauth; HttpOnly; SameSite=Lax; Max-Age=0${secure ? '; Secure' : ''}`;
}

export function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
	return new Response(JSON.stringify(data), {
		status,
		headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers }
	});
}

/** Reject cross-site form posts; browsers send Origin on fetch POSTs. */
export function sameOrigin(request: Request): boolean {
	const origin = request.headers.get('Origin');
	if (!origin) return true;
	try {
		return origin === new URL(request.url).origin;
	} catch {
		return false;
	}
}

export function normalizeEmail(email: string): string {
	return email.trim().toLowerCase();
}

export function roleForEmail(email: string, superAdminEmail?: string): SessionPayload['role'] {
	if (superAdminEmail && normalizeEmail(email) === normalizeEmail(superAdminEmail)) return 'superadmin';
	return 'learner';
}

export function safeEqual(a: string, b: string): boolean {
	if (a.length !== b.length) return false;
	let diff = 0;
	for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
	return diff === 0;
}
