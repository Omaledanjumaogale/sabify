import { clearSessionCookie, getCookie, json, verifyToken } from '../../lib/session';
import { revokeSession } from '../../lib/accounts';

export const onRequestPost = async (context: any) => {
	const secure = new URL(context.request.url).protocol === 'https:';
	const token = getCookie(context.request, 'sabify_session');
	const secret = context.env?.ADMIN_SESSION_SECRET;
	if (token && secret) {
		const payload = await verifyToken(token, secret);
		if (payload?.sid) await revokeSession(context.env, payload.sid);
	}
	return json({ ok: true }, 200, { 'Set-Cookie': clearSessionCookie(secure) });
};
