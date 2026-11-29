import { getCookie, verifyToken } from './lib/session';

const securityHeaders: Record<string, string> = {
	'X-Content-Type-Options': 'nosniff',
	'X-Frame-Options': 'SAMEORIGIN',
	'Referrer-Policy': 'strict-origin-when-cross-origin',
	'Permissions-Policy': 'camera=(), microphone=(self), geolocation=()',
	'Cross-Origin-Opener-Policy': 'same-origin'
};

export const onRequest = async (context: any) => {
	const url = new URL(context.request.url);
	const env = context.env ?? {};
	const secure = url.protocol === 'https:';
	const isAdminPath = url.pathname === '/admin' || url.pathname.startsWith('/admin/');
	const isLoginPath = url.pathname === '/admin/login' || url.pathname === '/admin/login/';

	if (isAdminPath && !isLoginPath && env.ADMIN_SESSION_SECRET) {
		const token = getCookie(context.request, 'sabify_session');
		const session = token ? await verifyToken(token, env.ADMIN_SESSION_SECRET) : null;
		if (!session || (session.role !== 'superadmin' && session.role !== 'admin')) {
			return new Response(null, {
				status: 302,
				headers: {
					Location: `/admin/login?next=${encodeURIComponent(url.pathname)}`,
					'Cache-Control': 'no-store'
				}
			});
		}
	}

	const response = await context.next();
	const headers = new Headers(response.headers);
	for (const [key, value] of Object.entries(securityHeaders)) headers.set(key, value);
	if (secure) {
		headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
	}
	return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
};
