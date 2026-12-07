import { browser } from '$app/environment';
import { derived, get, writable } from 'svelte/store';
import { formatNaira } from '$lib/utils';

/**
 * E-WIN wallet — local ledger for the signed-in account.
 *
 * Balances, commissions and withdrawals are written only by verified server
 * events. Until the payment provider and the E-WIN payout API are connected
 * there is no simulated money: every balance starts and stays at zero.
 */

export const COMMISSION_RATE = 0.25;
export const COMMISSION_PERCENT = 25;

export type WalletTxType = 'commission' | 'teaching' | 'withdrawal' | 'bonus';

export interface WalletTx {
	id: string;
	type: WalletTxType;
	amount: number;
	product?: string;
	from?: string;
	date: string;
	paymentRef?: string;
}

export interface Downline {
	id: string;
	name: string;
	joined: string;
	paidTotal: number;
	earned: number;
	payments: number;
}

export interface TeacherStudent {
	id: string;
	name: string;
	grade: string;
	avatar: string;
	paidTotal: number;
	earned: number;
	payments: number;
}

export interface WalletState {
	ewinId: string | null;
	referredBy: string | null;
	referredByName: string | null;
	balance: number;
	totalEarned: number;
	withdrawn: number;
	transactions: WalletTx[];
	downlines: Downline[];
	teacherCode: string | null;
	myTeacher: { code: string; name: string } | null;
	teacherLearners: TeacherStudent[];
}

const KEY = 'sabify.wallet.v1';

function empty(): WalletState {
	return {
		ewinId: null,
		referredBy: null,
		referredByName: null,
		balance: 0,
		totalEarned: 0,
		withdrawn: 0,
		transactions: [],
		downlines: [],
		teacherCode: null,
		myTeacher: null,
		teacherLearners: []
	};
}

function load(): WalletState {
	if (!browser) return empty();
	try {
		const raw = localStorage.getItem(KEY);
		if (raw) {
			const parsed = JSON.parse(raw) as Partial<WalletState>;
			// Never hydrate money from an older demo build.
		return { ...empty(), ewinId: parsed.ewinId ?? null, referredBy: parsed.referredBy ?? null, teacherCode: parsed.teacherCode ?? null };
		}
	} catch {
		/* ignore */
	}
	return empty();
}

export const wallet = writable<WalletState>(load());

if (browser) {
	wallet.subscribe((value) => {
		try {
			localStorage.setItem(KEY, JSON.stringify(value));
		} catch {
			/* ignore */
		}
	});
}

function chunk(n = 4): string {
	const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
	const bytes = new Uint8Array(n);
	crypto.getRandomValues(bytes);
	return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

export function makeEwinId(): string {
	return `EWIN-${chunk()}-${chunk()}`;
}

export function ensureEwinId(): string {
	const current = get(wallet);
	if (current.ewinId) return current.ewinId;
	const id = makeEwinId();
	wallet.update((s) => ({ ...s, ewinId: id }));
	return id;
}

export function referralLink(ewinId?: string | null): string {
	const id = ewinId ?? get(wallet).ewinId;
	return id ? `https://sabify.ewinproject.org/signup?ref=${id}` : 'https://sabify.ewinproject.org/signup';
}

export function captureReferralFromUrl(search: string): string | null {
	if (!browser) return null;
	const code = new URLSearchParams(search).get('ref');
	if (!code || !/^EWIN-[A-Z0-9]{4}-[A-Z0-9]{4}$/i.test(code.trim())) return null;
	wallet.update((s) => (s.referredBy ? s : { ...s, referredBy: code.trim().toUpperCase() }));
	return code.trim().toUpperCase();
}

/** Remember the referral so the next signup can attach it server-side. */
export function attachPendingReferral(): void {
	const code = get(wallet).referredBy;
	if (!code) return;
	try {
		localStorage.setItem('sabify.referral.pending', code);
	} catch {
		/* ignore */
	}
}

/** No background payout engine exists yet; stable no-ops for the shell. */
export function startDownlineEngine(): void {}
export function startTeacherEarningsEngine(): void {}
export function bootstrapWallet(): void {
	ensureEwinId();
}

/** Teacher class codes are issued by the server; none exists until a class is created. */
export function ensureTeacherCode(): string | null {
	return get(wallet).teacherCode;
}

/** Link a learner to a teacher class. Class codes are server-issued. */
export function assignTeacher(code: string): { ok: boolean; message: string } {
	if (!code.trim()) return { ok: false, message: 'Enter the class code your teacher gave you.' };
	return { ok: false, message: 'Class linking opens when the school workspace API is connected.' };
}

/** Payouts stay closed until the server can verify the balance. */
export function requestWithdrawal(amount: number, _destination: string): { ok: boolean; message: string } {
	if (!Number.isFinite(amount) || amount < 1000) return { ok: false, message: 'Minimum withdrawal is ₦1,000' };
	return { ok: false, message: `Withdrawals open once the E-WIN payout API is connected — ${formatNaira(amount)} was not sent.` };
}

export const platformEarnings = derived(wallet, (s) => (s.ewinId ? s.totalEarned : 0));
