import { json, normalizeEmail, sameOrigin } from '../../lib/session';
import {
	findAccount,
	hashPassword,
	hashResetCode,
	passwordIssues,
	rateLimit,
	revokeAccountSessions,
	saveAccount,
	sendResetEmail,
	validateEmail
} from '../../lib/accounts';

const RESET_TTL_SECONDS = 900;

export const onRequestPost = async (context: any) => {
	if (!sameOrigin(context.request)) return json({ ok: false, error: 'Cross-site request rejected.' }, 403);
	const env = context.env ?? {};
	const body = await context.request.json().catch(() => null);
	const action = String(body?.action ?? 'request');
	const ip = context.request.headers.get('CF-Connecting-IP') ?? 'unknown';

	if (action === 'complete') {
		const email = validateEmail(body?.email);
		const code = String(body?.code ?? '').replace(/\D/g, '');
		const password = String(body?.password ?? '');
		if (!email || code.length !== 6) return json({ ok: false, error: 'Enter the six-digit code from your email.' }, 400);
		const issues = passwordIssues(password);
		if (issues) return json({ ok: false, error: issues }, 400);
		const store = env.SABIFY_AUTH;
		const record = store ? ((await store.get(`reset:${email}`, 'json')) as any) : null;
		if (!record || record.expiresAt < Date.now()) return json({ ok: false, error: 'That code has expired. Request a new one.' }, 400);
		if (record.attempts >= 5) return json({ ok: false, error: 'Too many incorrect codes. Request a new one.' }, 429);
		const matches = (await hashResetCode(code)) === record.codeHash;
		if (!matches) {
			await store.put(`reset:${email}`, JSON.stringify({ ...record, attempts: record.attempts + 1 }), { expirationTtl: RESET_TTL_SECONDS });
			return json({ ok: false, error: 'That code is not correct.' }, 400);
		}
		const account = await findAccount(env, email);
		if (!account) return json({ ok: false, error: 'Account not found.' }, 404);
		const hashed = await hashPassword(password);
		await saveAccount(env, { ...account, passwordHash: hashed.hash, passwordSalt: hashed.salt, iterations: hashed.iterations, updatedAt: Date.now() });
		await revokeAccountSessions(env, account.id);
		await store.delete(`reset:${email}`);
		return json({ ok: true, message: 'Password updated. Log in with your new password.' });
	}

	const limited = await rateLimit(env, `reset:${ip}`, 5, 3600);
	if (!limited.allowed) return json({ ok: false, error: 'Too many reset requests. Try again later.' }, 429);
	const email = validateEmail(body?.email);
	if (!email) return json({ ok: false, error: 'Enter the email on your account.' }, 400);

	const account = await findAccount(env, email);
	// Always answer the same way so the form cannot be used to enumerate accounts.
	const generic = { ok: true, message: 'If that email has an account, a reset code is on its way.' };
	if (!account || !account.passwordHash) return json(generic);

	// Cryptographically random 6-digit code (never Math.random for credentials).
	const span = new Uint32Array(1);
	crypto.getRandomValues(span);
	const code = String(100000 + (span[0] % 900000));
	const store = env.SABIFY_AUTH;
	if (!store) return json({ ok: false, error: 'Account storage is not configured.' }, 503);
	await store.put(
		`reset:${email}`,
		JSON.stringify({ codeHash: await hashResetCode(code), attempts: 0, expiresAt: Date.now() + RESET_TTL_SECONDS * 1000 }),
		{ expirationTtl: RESET_TTL_SECONDS }
	);
	const delivery = await sendResetEmail(env, email, code, account.name);
	if (!delivery.sent) {
		await store.delete(`reset:${email}`);
		return json({ ok: false, error: delivery.error ?? 'Could not send the reset email.', support: 'hello@sabify.ng' }, 503);
	}
	return json(generic);
};
