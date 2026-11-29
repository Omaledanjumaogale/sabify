import { AwsClient } from 'aws4fetch';
import { getCookie, json, verifyToken } from '../../lib/session';

const ALLOWED = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml', 'application/pdf']);

function safeName(input: string): string {
	return input
		.toLowerCase()
		.replace(/[^a-z0-9._-]+/g, '-')
		.replace(/-+/g, '-')
		.replace(/^[-.]+|[-.]+$/g, '')
		.slice(0, 90) || 'upload';
}

export const onRequestPost = async (context: any) => {
	const env = context.env ?? {};
	const token = getCookie(context.request, 'sabify_session');
	const session = token && env.ADMIN_SESSION_SECRET ? await verifyToken(token, env.ADMIN_SESSION_SECRET) : null;
	if (!session || (session.role !== 'superadmin' && session.role !== 'admin' && session.role !== 'teacher')) {
		return json({ ok: false, error: 'Sign in as a teacher or administrator to upload.' }, 401);
	}
	if (!env.R2_ACCESS_KEY_ID || !env.R2_SECRET_ACCESS_KEY || !env.R2_ENDPOINT) {
		return json({ ok: false, error: 'R2 storage is not configured.' }, 503);
	}

	const body = await context.request.json().catch(() => null);
	const filename = safeName(String(body?.filename ?? 'upload'));
	const contentType = String(body?.contentType ?? 'application/octet-stream');
	if (!ALLOWED.has(contentType)) return json({ ok: false, error: 'Unsupported file type.' }, 415);

	const bucket = String(env.R2_BUCKET ?? 'sabify-media');
	const key = `uploads/${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}-${filename}`;
	const endpoint = String(env.R2_ENDPOINT).replace(/\/+$/, '');
	const client = new AwsClient({
		accessKeyId: env.R2_ACCESS_KEY_ID,
		secretAccessKey: env.R2_SECRET_ACCESS_KEY,
		service: 's3',
		region: 'auto'
	});
	const target = new URL(`${endpoint}/${bucket}/${key}`);
	target.searchParams.set('X-Amz-Expires', '900');
	const signed = await client.sign(new Request(target, { method: 'PUT', headers: { 'Content-Type': contentType } }), {
		aws: { signQuery: true }
	});

	return json({
		ok: true,
		key,
		uploadUrl: signed.url,
		contentType,
		publicUrl: env.R2_PUBLIC_BASE ? `${String(env.R2_PUBLIC_BASE).replace(/\/+$/, '')}/${key}` : null,
		expiresIn: 900
	});
};
