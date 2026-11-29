import { json, normalizeEmail, safeEqual, sessionCookie, signToken } from '../../lib/session';

export const onRequestPost = async (context: any) => {
	const env = context.env ?? {};
	const body = await context.request.json().catch(() => null);
	const email = normalizeEmail(String(body?.email ?? ''));
	const password = String(body?.password ?? '');
	const secure = new URL(context.request.url).protocol === 'https:';

	if (!env.SUPER_ADMIN_EMAIL || !env.SUPER_ADMIN_PASSWORD || !env.ADMIN_SESSION_SECRET) {
		return json({ ok: false, error: 'Admin authentication is not configured on this deployment.' }, 503);
	}
	if (!safeEqual(email, normalizeEmail(env.SUPER_ADMIN_EMAIL)) || !safeEqual(password, env.SUPER_ADMIN_PASSWORD)) {
		return json({ ok: false, error: 'Incorrect email or password.' }, 401);
	}

	const now = Math.floor(Date.now() / 1000);
	const token = await signToken(
		{
			sub: 'superadmin',
			email,
			name: 'Sabify Operations',
			role: 'superadmin',
			provider: 'password',
			iat: now,
			exp: now + 60 * 60 * 8
		},
		env.ADMIN_SESSION_SECRET
	);

	return json(
		{ ok: true, email, name: 'Sabify Operations', role: 'superadmin' },
		200,
		{ 'Set-Cookie': sessionCookie(token, secure) }
	);
};
