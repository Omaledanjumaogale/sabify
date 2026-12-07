import { getCookie, json, verifyToken } from '../../lib/session';
import { findAccount, publicAccount, readSession } from '../../lib/accounts';

export const onRequestGet = async (context: any) => {
	const token = getCookie(context.request, 'sabify_session');
	const secret = context.env?.ADMIN_SESSION_SECRET;
	if (!token || !secret) return json({ authenticated: false }, 401);
	const payload = await verifyToken(token, secret);
	if (!payload) return json({ authenticated: false }, 401);

	// Revocable sessions: a signed token alone is not enough once the session is gone.
	if (payload.sid) {
		const record = await readSession(context.env, payload.sid);
		if (!record) return json({ authenticated: false }, 401);
	}

	if (payload.role === 'superadmin' || payload.sub === 'superadmin') {
		return json({
			authenticated: true,
			email: payload.email,
			name: payload.name,
			role: 'admin',
			provider: payload.provider,
			expiresAt: payload.exp,
			user: { id: 'superadmin', name: payload.name, email: payload.email, role: 'admin', avatar: '🛡️', provider: payload.provider }
		});
	}

	const account = await findAccount(context.env, payload.email);
	if (!account) return json({ authenticated: false }, 401);

	return json({
		authenticated: true,
		email: account.email,
		name: account.name,
		role: account.role,
		provider: account.provider,
		expiresAt: payload.exp,
		user: publicAccount(account)
	});
};
