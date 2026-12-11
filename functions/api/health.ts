import { json } from '../lib/session';
import { gatewayStatus } from '../lib/payments';

export const onRequestGet = async (context: any) => {
	const env = context.env ?? {};
	const has = (key: string) => Boolean(env[key]);
	const gateways = gatewayStatus(env);
	return json({
		ok: true,
		service: 'sabify-pages-api',
		version: '1.0.0',
		services: {
			google: has('GOOGLE_CLIENT_ID') && has('GOOGLE_CLIENT_SECRET'),
			github: has('GITHUB_CLIENT_ID') && has('GITHUB_CLIENT_SECRET'),
			admin: has('SUPER_ADMIN_EMAIL') && has('ADMIN_SESSION_SECRET'),
			llm: has('AGNES_AI_KEY') || has('CLOUDFLARE_AI_TOKEN'),
			llmPrimary: has('AGNES_AI_KEY'),
			llmFallback: has('CLOUDFLARE_AI_TOKEN'),
			convex: has('PUBLIC_CONVEX_URL'),
			accounts: has('SABIFY_AUTH') || has('AUTH_KV'),
			payments: gateways.payments,
			flutterwave: has('FLUTTERWAVE_SECRET_KEY'),
			korapay: has('KORAPAY_SECRET_KEY'),
			opay: has('OPAY_PUBLIC_KEY') || has('OPAY_SECRET_KEY'),
			hubWallet: has('EWIN_WALLET_SECRET'),
			email: has('RESEND_API_KEY'),
			r2: has('R2_ACCESS_KEY_ID') && has('R2_SECRET_ACCESS_KEY')
		}
	});
};
