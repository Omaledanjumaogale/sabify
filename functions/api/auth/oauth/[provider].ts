import { stateCookie } from '../../../lib/session';

const providers: Record<string, (env: any, redirectUri: string, state: string) => string | null> = {
	google: (env, redirectUri, state) => {
		if (!env.GOOGLE_CLIENT_ID) return null;
		const params = new URLSearchParams({
			client_id: env.GOOGLE_CLIENT_ID,
			redirect_uri: redirectUri,
			response_type: 'code',
			scope: 'openid email profile',
			state,
			access_type: 'online',
			prompt: 'select_account'
		});
		return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
	},
	github: (env, redirectUri, state) => {
		if (!env.GITHUB_CLIENT_ID) return null;
		const params = new URLSearchParams({
			client_id: env.GITHUB_CLIENT_ID,
			redirect_uri: redirectUri,
			scope: 'read:user user:email',
			state,
			allow_signup: 'true'
		});
		return `https://github.com/login/oauth/authorize?${params}`;
	}
};

export const onRequestGet = async (context: any) => {
	const provider = String(context.params.provider ?? '').toLowerCase();
	const env = context.env ?? {};
	const url = new URL(context.request.url);
	const secure = url.protocol === 'https:';
	const begin = providers[provider];
	if (!begin) return new Response('Unknown sign-in provider.', { status: 404 });

	const redirectUri = `${url.origin}/api/auth/oauth/callback`;
	const nonce = crypto.randomUUID().replace(/-/g, '');
	const location = begin(env, redirectUri, `${provider}:${nonce}`);
	if (!location) {
		return new Response('This sign-in provider is not configured yet.', { status: 503 });
	}

	return new Response(null, {
		status: 302,
		headers: {
			Location: location,
			'Set-Cookie': stateCookie(`${provider}:${nonce}`, secure),
			'Cache-Control': 'no-store'
		}
	});
};
