import { json } from '../../lib/session';
import { authenticateRequest } from '../../lib/accounts';
import { gatewayStatus, HUB_WALLET_URL, hubWalletRequest } from '../../lib/payments';

/**
 * GET /api/payments/wallet — the signed-in user's E-WIN Hub wallet view.
 *
 * The hub is the money authority: Sabify asks the bridge for the balance
 * and passes the answer through. If the bridge is unreachable or rejects
 * the call (no hub credentials configured), the response says so plainly
 * and still reports which top-up gateways this deployment has configured.
 */
export const onRequestGet = async (context: any) => {
	const env = context.env ?? {};
	const caller = await authenticateRequest(context.request, env);
	if (!caller) return json({ ok: false, error: 'Sign in to view your wallet.' }, 401);

	const gateways = gatewayStatus(env);
	const bridge = await hubWalletRequest(env, 'balance', {
		subject: caller.sub,
		key: `sabify:balance:${caller.sub}:${crypto.randomUUID()}`,
		platformId: 'sabify'
	});

	return json({
		ok: true,
		available: bridge.ok,
		hubWallet: bridge.ok ? bridge.data : null,
		bridgeStatus: bridge.status,
		gateways,
		topUpUrl: HUB_WALLET_URL,
		note: bridge.ok
			? 'Balance provided by the central E-WIN wallet.'
			: 'The E-WIN wallet bridge did not return a balance for this deployment (no hub credentials or bridge unreachable). Top up and manage your wallet on the hub; plans are deducted from your wallet balance there.'
	});
};
