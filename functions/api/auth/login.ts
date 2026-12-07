import { json, normalizeEmail, safeEqual, sameOrigin, sessionCookie, signToken } from '../../lib/session';
import {
	accountsConfigured,
	createSession,
	findAccount,
	publicAccount,
	rateLimit,
	validateEmail,
	verifyPassword
} from '../../lib/accounts';

export const onRequestPost = async (context: any) => {
	const env = context.env ?? {};
	const secure = new URL(context.request.url).protocol === 'https:';

	if (!sameOrigin(context.request)) return json({ ok: false, error: 'Cross-site request rejected.' }, 403);
	if (!env.ADMIN_SESSION_SECRET) return json({ ok: false, error: 'Sign-in is not configured on this deployment.' }, 503);

	const body = await context.request.json().catch(() => null);
	const email = normalizeEmail(String(body?.email ?? ''));
	const password = String(body?.password ?? '');
	if (!validateEmail(email) || !password) return json({ ok: false, error: 'Enter your email and password.' }, 400);

	const ip = context.request.headers.get('CF-Connecting-IP') ?? 'unknown';
	const limited = await rateLimit(env, `login:${ip}:${email}`, 10, 900);
	if (!limited.allowed) return json({ ok: false, error: 'Too many attempts. Wait a few minutes and try again.' }, 429);

	// Operations console: credentials come from the deployment environment only.
	if (env.SUPER_ADMIN_EMAIL && env.SUPER_ADMIN_PASSWORD && safeEqual(email, normalizeEmail(env.SUPER_ADMIN_EMAIL))) {
		if (!safeEqual(password, env.SUPER_ADMIN_PASSWORD)) return json({ ok: false, error: 'Incorrect email or password.' }, 401);
		const now = Math.floor(Date.now() / 1000);
		const token = await signToken(
			{ sub: 'superadmin', email, name: 'Sabify Operations', role: 'superadmin', provider: 'password', iat: now, exp: now + 60 * 60 * 8 },
			env.ADMIN_SESSION_SECRET
		);
		return json(
			{ ok: true, user: { id: 'superadmin', name: 'Sabify Operations', email, role: 'admin', avatar: '🛡️', provider: 'password' } },
			200,
			{ 'Set-Cookie': sessionCookie(token, secure) }
		);
	}

	if (!accountsConfigured(env)) return json({ ok: false, error: 'Account storage is not configured on this deployment.' }, 503);

	const account = await findAccount(env, email);
	if (!account) return json({ ok: false, error: 'Incorrect email or password.' }, 401);
	const valid = await verifyPassword(account, password);
	if (!valid) return json({ ok: false, error: 'Incorrect email or password.' }, 401);

	const sid = await createSession(env, account);
	const now = Math.floor(Date.now() / 1000);
	const token = await signToken(
		{ sub: account.id, email: account.email, name: account.name, role: account.role, provider: account.provider, iat: now, exp: now + 60 * 60 * 24 * 7, sid },
		env.ADMIN_SESSION_SECRET
	);

	return json({ ok: true, user: publicAccount(account) }, 200, { 'Set-Cookie': sessionCookie(token, secure, 60 * 60 * 24 * 7) });
};
