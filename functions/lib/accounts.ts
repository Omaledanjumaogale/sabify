import { getCookie, normalizeEmail, verifyToken, type SessionPayload } from './session';

export type AccountRole = 'learner' | 'teacher' | 'parent' | 'admin';
export type AuthProvider = 'password' | 'google' | 'github';

export interface Account {
	id: string;
	name: string;
	email: string;
	role: AccountRole;
	grade?: string;
	avatar: string;
	provider: AuthProvider;
	passwordHash: string | null;
	passwordSalt: string | null;
	iterations: number;
	createdAt: number;
	updatedAt: number;
	/** Learner choices captured during onboarding. */
	profile?: AccountProfile;
	onboardedAt?: number;
}

export interface AccountProfile {
	age?: number;
	curriculum?: string;
	city?: string;
	interests?: string[];
	learningStyle?: string;
}

export interface PublicAccount {
	id: string;
	name: string;
	email: string;
	role: AccountRole;
	grade?: string;
	avatar: string;
	provider: AuthProvider;
	createdAt: number;
	profile?: AccountProfile;
	onboardedAt?: number;
}

const encoder = new TextEncoder();
// Cloudflare Workers' WebCrypto PBKDF2 implementation rejects iteration
// counts above 100,000 with a NotSupportedError. Using a higher value here
// made production sign-up throw before an account could be created (500 /
// error 1101), even though local Miniflare accepted it. Keep the cost at
// the platform maximum and clamp any legacy/explicit higher values.
const PASSWORD_ITERATIONS = 100_000;
const MAX_SUPPORTED_PBKDF2_ITERATIONS = 100_000;
const SESSION_SECONDS = 60 * 60 * 24 * 7;

export function authStore(env: any): KVNamespace | null {
	return env?.SABIFY_AUTH ?? env?.AUTH_KV ?? null;
}

export function accountsConfigured(env: any): boolean {
	return Boolean(authStore(env));
}

export function publicAccount(account: Account): PublicAccount {
	return {
		id: account.id,
		name: account.name,
		email: account.email,
		role: account.role,
		grade: account.grade,
		avatar: account.avatar,
		provider: account.provider,
		createdAt: account.createdAt,
		profile: account.profile,
		onboardedAt: account.onboardedAt
	};
}

export function validateName(value: unknown): string | null {
	const name = String(value ?? '').trim().replace(/\s+/g, ' ');
	if (name.length < 2 || name.length > 60) return null;
	if (!/[\p{L}]/u.test(name)) return null;
	return name;
}

export function validateEmail(value: unknown): string | null {
	const email = normalizeEmail(String(value ?? ''));
	if (email.length > 254) return null;
	if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) return null;
	return email;
}

export function validatePassword(value: unknown): string | null {
	const password = String(value ?? '');
	if (password.length < 8 || password.length > 128) return null;
	if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return null;
	return password;
}

export function validateRole(value: unknown): Exclude<AccountRole, 'admin'> | null {
	return value === 'teacher' || value === 'parent' || value === 'learner' ? value : null;
}

export function passwordIssues(password: string): string | null {
	if (password.length < 8) return 'Use at least 8 characters.';
	if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return 'Include at least one letter and one number.';
	if (password.length > 128) return 'Use 128 characters or fewer.';
	return null;
}

function toBase64(bytes: Uint8Array): string {
	let binary = '';
	for (const byte of bytes) binary += String.fromCharCode(byte);
	return btoa(binary);
}

function fromBase64(value: string): Uint8Array {
	const binary = atob(value);
	const bytes = new Uint8Array(binary.length);
	for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
	return bytes;
}

export async function hashPassword(
	password: string,
	saltBase64?: string,
	iterations = PASSWORD_ITERATIONS
): Promise<{ hash: string; salt: string; iterations: number }> {
	const safeIterations = Math.min(
		Math.max(1, Math.floor(iterations) || PASSWORD_ITERATIONS),
		MAX_SUPPORTED_PBKDF2_ITERATIONS
	);
	const salt = saltBase64 ? fromBase64(saltBase64) : crypto.getRandomValues(new Uint8Array(16));
	const baseKey = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
	const bits = await crypto.subtle.deriveBits(
		{ name: 'PBKDF2', salt, iterations: safeIterations, hash: 'SHA-256' },
		baseKey,
		256
	);
	return { hash: toBase64(new Uint8Array(bits)), salt: toBase64(salt), iterations: safeIterations };
}

export function constantTimeEqual(a: string, b: string): boolean {
	const left = encoder.encode(a);
	const right = encoder.encode(b);
	if (left.length !== right.length) return false;
	let diff = 0;
	for (let i = 0; i < left.length; i += 1) diff |= left[i] ^ right[i];
	return diff === 0;
}

export async function verifyPassword(account: Account, password: string): Promise<boolean> {
	if (!account.passwordHash || !account.passwordSalt) return false;
	try {
		const result = await hashPassword(password, account.passwordSalt, account.iterations || PASSWORD_ITERATIONS);
		return constantTimeEqual(result.hash, account.passwordHash);
	} catch {
		// Never let a malformed/legacy stored hash (for example an iteration
		// count this runtime cannot derive) bubble up as a Worker exception.
		return false;
	}
}

export async function findAccount(env: any, email: string): Promise<Account | null> {
	const store = authStore(env);
	if (!store) return null;
	return (await store.get(`account:${normalizeEmail(email)}`, 'json')) as Account | null;
}

/** List every stored account. Used by the operations console; paginates KV. */
export async function listAccounts(env: any): Promise<Account[]> {
	const store = authStore(env);
	if (!store) return [];
	const keys: string[] = [];
	let cursor: string | undefined;
	do {
		const page = await store.list({ prefix: 'account:', cursor });
		keys.push(...page.keys.map((key: { name: string }) => key.name));
		cursor = page.list_complete ? undefined : page.cursor;
	} while (cursor);
	const rows = await Promise.all(keys.map((key) => store.get(key, 'json') as Promise<Account | null>));
	return rows.filter((row): row is Account => Boolean(row && row.email));
}

export async function saveAccount(env: any, account: Account): Promise<void> {
	const store = authStore(env);
	if (!store) throw new Error('Account storage is not configured.');
	await store.put(`account:${account.email}`, JSON.stringify(account));
}

export interface CreateAccountInput {
	name: string;
	email: string;
	role: Exclude<AccountRole, 'admin'>;
	grade?: string;
	password?: string;
	provider?: AuthProvider;
	avatar?: string;
}

export async function createAccount(env: any, input: CreateAccountInput): Promise<{ account?: Account; error?: string }> {
	const store = authStore(env);
	if (!store) return { error: 'Account storage is not configured on this deployment.' };
	const email = normalizeEmail(input.email);
	const existing = await findAccount(env, email);
	if (existing) return { error: 'An account with this email already exists. Log in instead.' };

	const now = Date.now();
	const account: Account = {
		id: 'usr_' + crypto.randomUUID().replace(/-/g, '').slice(0, 16),
		name: input.name,
		email,
		role: input.role,
		grade: input.grade,
		avatar: input.avatar ?? '🦊',
		provider: input.provider ?? 'password',
		passwordHash: null,
		passwordSalt: null,
		iterations: PASSWORD_ITERATIONS,
		createdAt: now,
		updatedAt: now
	};
	if (input.password) {
		const hashed = await hashPassword(input.password);
		account.passwordHash = hashed.hash;
		account.passwordSalt = hashed.salt;
		account.iterations = hashed.iterations;
	}
	await saveAccount(env, account);
	return { account };
}

export async function upsertOAuthAccount(
	env: any,
	input: { name: string; email: string; role: Exclude<AccountRole, 'admin'>; provider: AuthProvider; avatar?: string }
): Promise<Account | null> {
	const existing = await findAccount(env, input.email);
	if (existing) {
		if (existing.provider === 'password') return existing;
		const updated: Account = { ...existing, name: input.name || existing.name, avatar: input.avatar ?? existing.avatar, updatedAt: Date.now() };
		await saveAccount(env, updated);
		return updated;
	}
	const created = await createAccount(env, { ...input, provider: input.provider });
	return created.account ?? null;
}

export interface SessionRecord {
	accountId: string;
	email: string;
	createdAt: number;
	expiresAt: number;
}

export async function createSession(env: any, account: Account, seconds = SESSION_SECONDS): Promise<string> {
	const store = authStore(env);
	const sid = crypto.randomUUID().replace(/-/g, '');
	const now = Date.now();
	if (store) {
		const record: SessionRecord = { accountId: account.id, email: account.email, createdAt: now, expiresAt: now + seconds * 1000 };
		await store.put(`session:${sid}`, JSON.stringify(record), { expirationTtl: Math.max(60, seconds) });
	}
	return sid;
}

export async function readSession(env: any, sid: string): Promise<SessionRecord | null> {
	const store = authStore(env);
	if (!store || !sid) return null;
	const record = (await store.get(`session:${sid}`, 'json')) as SessionRecord | null;
	if (!record || record.expiresAt < Date.now()) return null;
	return record;
}

/**
 * Authenticate a request from the session cookie. A signed token whose
 * server-side session record has been revoked (logout, password change,
 * reset) is rejected even though the signature still verifies.
 */
export async function authenticateRequest(request: Request, env: any): Promise<SessionPayload | null> {
	const secret = env?.ADMIN_SESSION_SECRET;
	if (!secret) return null;
	const token = getCookie(request, 'sabify_session');
	if (!token) return null;
	const payload = await verifyToken(token, secret);
	if (!payload) return null;
	if (payload.sid) {
		const record = await readSession(env, payload.sid);
		if (!record && authStore(env)) return null;
	}
	return payload;
}

export async function revokeSession(env: any, sid: string): Promise<void> {
	const store = authStore(env);
	if (store && sid) await store.delete(`session:${sid}`);
}

export async function revokeAccountSessions(env: any, accountId: string, exceptSid?: string): Promise<void> {
	const store = authStore(env);
	if (!store) return;
	let cursor: string | undefined;
	do {
		const page = await store.list({ prefix: 'session:', cursor });
		for (const key of page.keys) {
			if (exceptSid && key.name === `session:${exceptSid}`) continue;
			const record = (await store.get(key.name, 'json')) as SessionRecord | null;
			if (record?.accountId === accountId) await store.delete(key.name);
		}
		cursor = page.list_complete ? undefined : page.cursor;
	} while (cursor);
}

export async function rateLimit(
	env: any,
	key: string,
	limit: number,
	windowSeconds: number
): Promise<{ allowed: boolean; remaining: number; retryAfter: number }> {
	const store = authStore(env);
	if (!store) return { allowed: true, remaining: limit, retryAfter: 0 };
	const bucket = `rate:${key}:${Math.floor(Date.now() / (windowSeconds * 1000))}`;
	const current = Number((await store.get(bucket)) ?? '0');
	if (current >= limit) return { allowed: false, remaining: 0, retryAfter: windowSeconds };
	await store.put(bucket, String(current + 1), { expirationTtl: Math.max(60, windowSeconds) });
	return { allowed: true, remaining: Math.max(0, limit - current - 1), retryAfter: 0 };
}

export async function sendResetEmail(env: any, to: string, code: string, name: string): Promise<{ sent: boolean; error?: string }> {
	if (!env.RESEND_API_KEY) return { sent: false, error: 'Email delivery is not configured on this deployment.' };
	const from = String(env.AUTH_EMAIL_FROM ?? 'Sabify <no-reply@sabify.ewinproject.org>');
	const response = await fetch('https://api.resend.com/emails', {
		method: 'POST',
		headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
		body: JSON.stringify({
			from,
			to: [to],
			subject: 'Reset your Sabify password',
			html: `<div style="font-family:system-ui,sans-serif;max-width:520px;margin:0 auto;padding:32px"><h1 style="font-family:sans-serif;color:#0d3b2a">Reset your Sabify password</h1><p>Hi ${name},</p><p>Use this code to choose a new password. It expires in 15 minutes.</p><p style="font-size:32px;letter-spacing:8px;font-weight:700;color:#0d3b2a">${code}</p><p>If you did not ask for this, you can ignore this email.</p><p style="color:#61746a;font-size:12px">Sabify · E-WIN Project</p></div>`
		})
	});
	if (!response.ok) return { sent: false, error: 'The email service could not deliver the reset code.' };
	return { sent: true };
}
export async function hashResetCode(code: string): Promise<string> {
	const digest = await crypto.subtle.digest('SHA-256', encoder.encode(code));
	return toBase64(new Uint8Array(digest));
}
