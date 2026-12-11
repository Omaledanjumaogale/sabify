import { get } from 'svelte/store';
import { session } from '$lib/stores/session';
import { ensureBackendUser } from '$lib/backend/identity';

export type PaymentProvider = 'flutterwave' | 'korapay' | 'opay' | 'ewin-wallet';
export type SabifyPlan = 'sabi-day' | 'family-plus' | 'school' | 'school-xl';

export interface CheckoutOutcome {
	/** Already settled via the E-WIN wallet bridge. */
	activated?: boolean;
	/** Hosted gateway URL to redirect the browser to. */
	checkoutUrl?: string;
	reference?: string;
}

export class PaymentNotConnectedError extends Error {
	constructor() {
		super('Payments are not connected yet. Add the gateway keys or fund your E-WIN wallet, then try again.');
		this.name = 'PaymentNotConnectedError';
	}
}

/**
 * Starts a Sabify checkout server-side (Pages Function): creates the pending
 * Convex payment, then either redirects to the hosted gateway page or settles
 * immediately through the E-WIN wallet bridge. Throws
 * PaymentNotConnectedError while the chosen provider has no keys configured —
 * nothing is ever charged in that state.
 */
export async function startSabifyCheckout(plan: SabifyPlan, provider: PaymentProvider, interval: 'monthly' | 'annual' = 'monthly'): Promise<CheckoutOutcome> {
	const user = get(session).user;
	if (!user) throw new Error('Sign in first, then complete your payment.');
	const userId = await ensureBackendUser({ name: user.name, email: user.email, role: user.role });
	if (!userId) throw new Error('Your account is not ready for payments yet. Reload and try again.');
	const res = await fetch('/api/payments/checkout', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ provider, plan, interval, userId, email: user.email, name: user.name })
	});
	const data = (await res.json().catch(() => null)) as (CheckoutOutcome & { configured?: boolean; error?: string }) | null;
	if (res.status === 503 || data?.configured === false) throw new PaymentNotConnectedError();
	if (!res.ok || !data) throw new Error('The payment provider could not start this checkout. Please try again.');
	if (data.checkoutUrl) window.location.href = data.checkoutUrl;
	return data;
}
