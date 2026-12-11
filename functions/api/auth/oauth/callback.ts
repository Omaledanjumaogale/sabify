import {
	clearStateCookie,
	getCookie,
	normalizeEmail,
	roleForEmail,
	safeEqual,
	sessionCookie,
	signToken
} from '../../../lib/session';
import { accountsConfigured, createSession, upsertOAuthAccount } from '../../../lib/accounts';

interface Identity {
	email: string;
	name: string;
	avatar?: string;
}

async function googleIdentity(code: string, env: any, redirectUri: string): Promise<Identity> {
	const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
		method: 'POST',
		headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
		body: new URLSearchParams({
			code,
			client_id: env.GOOGLE_CLIENT_ID,
			client_secret: env.GOOGLE_CLIENT_SECRET,
			redirect_uri: redirectUri,
			grant_type: 'authorization_code'
		})
	});
	if (!tokenResponse.ok) throw new Error('Google token exchange failed');
	const tokens = (await tokenResponse.json()) as { access_token?: string };
	if (!tokens.access_token) throw new Error('Google did not return an access token');

	const infoResponse = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
		headers: { Authorization: `Bearer ${tokens.access_token}` }
	});
	if (!infoResponse.ok) throw new Error('Google profile request failed');
	const info = (await infoResponse.json()) as { email?: string; email_verified?: boolean; name?: string; picture?: string };
	if (!info.email) throw new Error('Google account has no email');
	if (info.email_verified !== true) throw new Error('Google email is not verified');
	return { email: info.email, name: info.name || info.email.split('@')[0], avatar: info.picture };
}

async function githubIdentity(code: string, env: any, redirectUri: string): Promise<Identity> {
	const tokenResponse = await fetch('https://github.com/login/oauth/access_token', {
		method: 'POST',
		headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
		body: new URLSearchParams({
			code,
			client_id: env.GITHUB_CLIENT_ID,
			client_secret: env.GITHUB_CLIENT_SECRET,
			redirect_uri: redirectUri
		})
	});
	if (!tokenResponse.ok) throw new Error('GitHub token exchange failed');
	const tokens = (await tokenResponse.json()) as { access_token?: string };
	if (!tokens.access_token) throw new Error('GitHub did not return an access token');

	const headers = {
		Authorization: `Bearer ${tokens.access_token}`,
		Accept: 'application/vnd.github+json',
		'User-Agent': 'Sabify'
	};
	const userResponse = await fetch('https://api.github.com/user', { headers });
	if (!userResponse.ok) throw new Error('GitHub profile request failed');
	const user = (await userResponse.json()) as { login?: string; name?: string; email?: string; avatar_url?: string };

	let email = user.email ?? '';
	if (!email) {
		const emailsResponse = await fetch('https://api.github.com/user/emails', { headers });
		if (emailsResponse.ok) {
			const emails = (await emailsResponse.json()) as { email: string; primary: boolean; verified: boolean }[];
			email = emails.find((entry) => entry.primary && entry.verified)?.email ?? emails.find((entry) => entry.verified)?.email ?? '';
		}
	}
	if (!email) throw new Error('GitHub account has no verified email');
	return { email, name: user.name || user.login || email.split('@')[0], avatar: user.avatar_url };
}

export const onRequestGet = async (context: any) => {
	const url = new URL(context.request.url);
	const env = context.env ?? {};
	const secure = url.protocol === 'https:';
	const provider = String(url.searchParams.get('provider') ?? '');
	const code = url.searchParams.get('code');
	const state = url.searchParams.get('state');
	const expected = getCookie(context.request, 'sabify_oauth_state') ?? '';
	const [stateProvider] = expected.split(':');
	// The provider echoes the full "provider:nonce" state we sent; compare the
	// whole value in constant time. Comparing against the nonce alone made
	// every OAuth sign-in fail with state_error.
	const stateMatches = Boolean(state && expected && safeEqual(state, expected));

	if (url.searchParams.get('error')) {
		return Response.redirect(`${url.origin}/login?oauth=cancelled`, 302);
	}
	if (!code || !stateMatches || stateProvider !== provider) {
		return Response.redirect(`${url.origin}/login?oauth=state_error`, 302);
	}

	const redirectUri = `${url.origin}/api/auth/oauth/callback`;
	try {
		const identity =
			provider === 'google'
				? await googleIdentity(code, env, redirectUri)
				: provider === 'github'
					? await githubIdentity(code, env, redirectUri)
					: null;
		if (!identity) throw new Error('Unsupported provider');

		const email = normalizeEmail(identity.email);
		const role = roleForEmail(email, env.SUPER_ADMIN_EMAIL);
		if (!env.ADMIN_SESSION_SECRET) throw new Error('Sign-in is not configured on this deployment.');
		if (!accountsConfigured(env)) throw new Error('Account storage is not configured on this deployment.');

		// Social identities get a durable account so plans, progress and the
		// wallet survive across devices — never a throwaway browser session.
		const name = role === 'superadmin' ? 'Sabify Operations' : identity.name;
		const account =
			role === 'superadmin'
				? null
				: await upsertOAuthAccount(env, { name, email, role: 'learner', provider: provider as 'google' | 'github', avatar: identity.avatar });
		if (role !== 'superadmin' && !account) throw new Error('Could not create the account.');

		const now = Math.floor(Date.now() / 1000);
		const sid = account ? await createSession(env, account) : undefined;
		const token = await signToken(
			{
				sub: account?.id ?? 'superadmin',
				email,
				name,
				role,
				provider,
				iat: now,
				exp: now + 60 * 60 * 24 * 7,
				sid
			},
			env.ADMIN_SESSION_SECRET
		);

		return new Response(null, {
			status: 302,
			headers: {
				Location: `${url.origin}/auth/callback`,
				'Set-Cookie': [sessionCookie(token, secure, 60 * 60 * 24 * 7), clearStateCookie(secure)]
			}
		});
	} catch (error) {
		const message = error instanceof Error ? error.message : 'Sign-in failed';
		const response = new Response(null, {
			status: 302,
			headers: {
				Location: `${url.origin}/login?oauth=error&reason=${encodeURIComponent(message)}`,
				'Set-Cookie': clearStateCookie(secure)
			}
		});
		return response;
	}
};
