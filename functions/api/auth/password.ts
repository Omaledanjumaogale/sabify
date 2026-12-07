import { getCookie, json, sameOrigin, verifyToken } from '../../lib/session';
import {
	findAccount,
	hashPassword,
	passwordIssues,
	rateLimit,
	revokeAccountSessions,
	saveAccount,
	validateEmail,
	verifyPassword
} from '../../lib/accounts';

export const onRequestPost = async (context: any) => {
	if (!sameOrigin(context.request)) return json({ ok: false, error: 'Cross-site request rejected.' }, 403);
	const env = context.env ?? {};
	const token = getCookie(context.request, 'sabify_session');
	const secret = env.ADMIN_SESSION_SECRET;
	if (!token || !secret) return json({ ok: false, error: 'Sign in to change your password.' }, 401);
	const payload = await verifyToken(token, secret);
	if (!payload) return json({ ok: false, error: 'Your session expired. Sign in again.' }, 401);

	const account = await findAccount(env, payload.email);
	if (!account || !account.passwordHash) return json({ ok: false, error: 'Password changes are not available for this account.' }, 400);

	const body = await context.request.json().catch(() => null);
	const current = String(body?.currentPassword ?? '');
	const next = String(body?.newPassword ?? '');
	const issues = passwordIssues(next);
	if (issues) return json({ ok: false, error: issues }, 400);

	const ip = context.request.headers.get('CF-Connecting-IP') ?? 'unknown';
	const limited = await rateLimit(env, `password:${ip}:${account.email}`, 6, 900);
	if (!limited.allowed) return json({ ok: false, error: 'Too many attempts. Wait a few minutes.' }, 429);

	if (!(await verifyPassword(account, current))) return json({ ok: false, error: 'Your current password is incorrect.' }, 401);
	if (current === next) return json({ ok: false, error: 'Choose a password you have not used before.' }, 400);

	const hashed = await hashPassword(next);
	await saveAccount(env, { ...account, passwordHash: hashed.hash, passwordSalt: hashed.salt, iterations: hashed.iterations, updatedAt: Date.now() });
	await revokeAccountSessions(env, account.id, payload.sid);
	return json({ ok: true });
};
