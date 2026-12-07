import { getCookie, json, verifyToken } from '../../lib/session';
import { accountsConfigured, listAccounts, publicAccount } from '../../lib/accounts';

export const onRequestGet = async (context: any) => {
	const token = getCookie(context.request, 'sabify_session');
	const secret = context.env?.ADMIN_SESSION_SECRET;
	if (!token || !secret) return json({ ok: false, error: 'Sign in to view platform metrics.' }, 401);
	const payload = await verifyToken(token, secret);
	if (!payload || (payload.role !== 'admin' && payload.role !== 'superadmin')) {
		return json({ ok: false, error: 'Operations access required.' }, 403);
	}

	if (!accountsConfigured(context.env)) {
		return json({ ok: false, error: 'Account storage is not configured on this deployment.' }, 503);
	}

	const accounts = await listAccounts(context.env);
	const url = new URL(context.request.url);
	const now = Date.now();
	const day = 86_400_000;
	const byRole = { learner: 0, teacher: 0, parent: 0, admin: 0 };
	for (const account of accounts) byRole[account.role] += 1;
	const signupSeries = Array.from({ length: 7 }, (_, index) => {
		const start = new Date(now - (6 - index) * day);
		start.setHours(0, 0, 0, 0);
		const from = start.getTime();
		const to = from + day;
		return {
			label: start.toLocaleDateString('en-NG', { weekday: 'short' }),
			value: accounts.filter((account) => account.createdAt >= from && account.createdAt < to).length
		};
	});
	const recent = accounts
		.filter((account) => now - account.createdAt < 7 * day)
		.sort((a, b) => b.createdAt - a.createdAt)
		.slice(0, 8)
		.map((account) => ({
			id: account.id,
			name: account.name,
			role: account.role,
			avatar: account.avatar,
			createdAt: account.createdAt
		}));

	return json({
		ok: true,
		total: accounts.length,
		users: url.searchParams.get('full') === '1'
			? accounts.sort((a, b) => b.createdAt - a.createdAt).map(publicAccount)
			: undefined,
		byRole,
		newThisWeek: accounts.filter((account) => now - account.createdAt < 7 * day).length,
		newToday: accounts.filter((account) => now - account.createdAt < day).length,
		onboarded: accounts.filter((account) => Boolean(account.onboardedAt)).length,
		signupSeries,
		recent
	});
};
