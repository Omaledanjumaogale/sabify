import { clearSessionCookie } from '../../lib/session';

export const onRequestPost = async (context: any) => {
	const secure = new URL(context.request.url).protocol === 'https:';
	return new Response(JSON.stringify({ ok: true }), {
		status: 200,
		headers: {
			'Content-Type': 'application/json; charset=utf-8',
			'Cache-Control': 'no-store',
			'Set-Cookie': clearSessionCookie(secure)
		}
	});
};
