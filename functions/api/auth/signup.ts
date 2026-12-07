import { json, normalizeEmail, sameOrigin, sessionCookie, signToken } from '../../lib/session';
import {
	accountsConfigured,
	createAccount,
	createSession,
	passwordIssues,
	publicAccount,
	rateLimit,
	validateEmail,
	validateName,
	validatePassword,
	validateRole
} from '../../lib/accounts';

export const onRequestPost = async (context: any) => {
	const env = context.env ?? {};
	const url = new URL(context.request.url);
	const secure = url.protocol === 'https:';

	if (!sameOrigin(context.request)) return json({ ok: false, error: 'Cross-site request rejected.' }, 403);
	if (!env.ADMIN_SESSION_SECRET) return json({ ok: false, error: 'Sign-in is not configured on this deployment.' }, 503);
	if (!accountsConfigured(env)) return json({ ok: false, error: 'Account storage is not configured on this deployment.' }, 503);

	const body = await context.request.json().catch(() => null);
	if (!body || typeof body !== 'object') return json({ ok: false, error: 'Send the sign-up details as JSON.' }, 400);

	const ip = context.request.headers.get('CF-Connecting-IP') ?? 'unknown';
	const limited = await rateLimit(env, `signup:${ip}`, 8, 3600);
	if (!limited.allowed) return json({ ok: false, error: 'Too many sign-up attempts. Please try again in an hour.' }, 429);

	const name = validateName(body.name);
	const email = validateEmail(body.email);
	const role = validateRole(body.role ?? 'learner');
	const password = String(body.password ?? '');
	const issues = passwordIssues(password);
	const consent = body.consent === true;

	if (!name) return json({ ok: false, error: 'Enter your full name (2–60 characters).' }, 400);
	if (!email) return json({ ok: false, error: 'Enter a valid email address.' }, 400);
	if (!role) return json({ ok: false, error: 'Choose whether you are a learner, teacher or parent.' }, 400);
	if (issues) return json({ ok: false, error: issues }, 400);
	if (!consent) return json({ ok: false, error: 'Please confirm the account holder is 13 or older, or that a guardian agrees.' }, 400);
	if (env.SUPER_ADMIN_EMAIL && normalizeEmail(env.SUPER_ADMIN_EMAIL) === email) {
		return json({ ok: false, error: 'This email is reserved for the operations console.' }, 409);
	}

	const grade = typeof body.grade === 'string' ? body.grade.slice(0, 40) : undefined;
	const created = await createAccount(env, { name, email, role, grade, password });
	if (!created.account) return json({ ok: false, error: created.error ?? 'Could not create the account.' }, 409);

	const account = created.account;
	const sid = await createSession(env, account);
	const now = Math.floor(Date.now() / 1000);
	const token = await signToken(
		{ sub: account.id, email: account.email, name: account.name, role: account.role, provider: 'password', iat: now, exp: now + 60 * 60 * 24 * 7, sid },
		env.ADMIN_SESSION_SECRET
	);

	return json({ ok: true, user: publicAccount(account) }, 201, { 'Set-Cookie': sessionCookie(token, secure, 60 * 60 * 24 * 7) });
};
