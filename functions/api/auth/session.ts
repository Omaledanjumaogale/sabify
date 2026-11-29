import { getCookie, json, verifyToken } from '../../lib/session';

export const onRequestGet = async (context: any) => {
	const token = getCookie(context.request, 'sabify_session');
	const secret = context.env?.ADMIN_SESSION_SECRET;
	if (!token || !secret) return json({ authenticated: false });
	const payload = await verifyToken(token, secret);
	if (!payload) return json({ authenticated: false });
	return json({
		authenticated: true,
		email: payload.email,
		name: payload.name,
		role: payload.role,
		provider: payload.provider,
		expiresAt: payload.exp
	});
};
