import { browser } from '$app/environment';
import { derived, get, writable } from 'svelte/store';
import { session } from '$lib/stores/session';
import { toast } from '$lib/stores/toast';
import { formatNaira } from '$lib/utils';
import { convexConfigured, convexMutation } from '$lib/backend/convex';
import { cachedBackendId } from '$lib/backend/identity';

/** Fire-and-forget push to the Convex backend when it is configured. */
function pushBackend(path: string, args: Record<string, unknown>) {
	if (!browser || !convexConfigured) return;
	const id = cachedBackendId(get(session).user?.email);
	if (!id) return;
	void convexMutation(`wallet.${path}`, { userId: id, ...args });
}

/* ================================================================== */
/* E-WIN referral & wallet                                             */
/*                                                                     */
/* Every Sabify account carries a unique E-WIN ID that links it to the */
/* central E-WIN Project platform. Share your ID (or link) and anyone  */
/* who joins through you becomes your downline. When a downline makes  */
/* a successful payment — a plan here, or an e-book generation on the  */
/* wider E-WIN platform — 25% of the naira paid is automatically       */
/* credited to your wallet, continuously, for as long as they keep     */
/* paying.                                                             */
/*                                                                     */
/* This file runs the full flow on a local demo ledger (same pattern   */
/* as stores/subscription.ts). Table/function shapes below match the   */
/* Convex backend in convex/wallet.ts, so the swap is data-only.        */
/* ================================================================== */

/** Share of every downline payment that flows to the referrer's wallet. */
export const COMMISSION_RATE = 0.25;

export const COMMISSION_PERCENT = 25;

export type WalletTxType = 'commission' | 'withdrawal' | 'bonus';

export interface WalletTx {
	id: string;
	type: WalletTxType;
	/** Naira amount. Commission positive, withdrawal negative. */
	amount: number;
	/** What was paid (e.g. 'Sabi Day Pass', 'Family Plus', 'E-book: Study Smart'). */
	product: string;
	/** Downline (payer) name for commissions. */
	from?: string;
	/** Payment ref on the platform. */
	paymentRef?: string;
	date: string;
	status: 'credited' | 'pending' | 'paid';
}

export interface Downline {
	id: string;
	name: string;
	avatar: string;
	/** Epoch ms they joined through your link. */
	joinedAt: number;
	/** Total naira they have paid on the platform. */
	paidTotal: number;
	/** 25% you have earned from them so far. */
	earned: number;
	/** Payments they have made (count). */
	payments: number;
	simulated: boolean;
}

export interface WalletState {
	/** Unique E-WIN platform ID, e.g. EWIN-7K2M-Q9XD. */
	ewinId: string | null;
	/** Code another user used to join (our upline), if any. */
	referredBy: string | null;
	referredByName: string | null;
	balance: number;
	totalEarned: number;
	withdrawn: number;
	transactions: WalletTx[];
	downlines: Downline[];
	/** Epoch ms of the last simulated downline payment (demo engine). */
	lastPulse: number;
}

const STORAGE_KEY = 'sabify.wallet.v1';
const REF_KEY = 'sabify.ref.v1';
/** Downline -> referrer registry, shared across profiles in this browser (demo). */
const REGISTRY_KEY = 'sabify.referrals.v1';
/** referrerCode -> earnings ledger (demo stand-in for the central platform). */
const LEDGER_KEY = 'sabify.refledger.v1';

const NAMES = ['Chidi', 'Amina', 'Tunde', 'Ngozi', 'Emeka', 'Fatima', 'Kelechi', 'Bola', 'Yusuf', 'Adaeze', 'Segun', 'Hauwa', 'Ifeanyi', 'Ronke', 'Musa', 'Chiamaka'];
const SURNAMES = ['Okafor', 'Balogun', 'Eze', 'Danjuma', 'Adeyemi', 'Nwosu', 'Bello', 'Ogun', 'Ibrahim', 'Chukwu'];
const AVATARS = ['🧑🏾', '👩🏾', '🧒🏾', '👨🏾', '👧🏾', '🧕🏾', '👦🏾', '👩🏾‍🦱', '🧑🏾‍🦱'];
const EBOOKS = [
	'Study Smart: JSS Maths Companion',
	'Common Entrance Practice Pack',
	'WAEC Biology Revision Guide',
	'Science is Sweet: Primary 4–6',
	'English Composition Handbook',
	'Naija History for Young Minds',
	'Fractions Made Easy Workbook',
	'Coding Club Starter Book'
];
const PRODUCTS = ['Sabi Day Pass', 'Family Plus', 'School plan', ...EBOOKS];

const DAY = 24 * 60 * 60 * 1000;

function empty(): WalletState {
	return { ewinId: null, referredBy: null, referredByName: null, balance: 0, totalEarned: 0, withdrawn: 0, transactions: [], downlines: [], lastPulse: 0 };
}

function load(): WalletState {
	if (!browser) return empty();
	try {
		const raw = localStorage.getItem(STORAGE_KEY);
		if (raw) return { ...empty(), ...JSON.parse(raw) };
	} catch {
		/* corrupt state -> fresh */
	}
	return empty();
}

function persist(state: WalletState) {
	if (!browser) return;
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
	} catch {
		/* storage may be unavailable */
	}
}

export const wallet = writable<WalletState>(load());
wallet.subscribe(persist);

/* ------------------------------------------------------------------ */
/* E-WIN ID                                                            */
/* ------------------------------------------------------------------ */

function chunk(n = 4): string {
	const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
	let out = '';
	for (let i = 0; i < n; i++) out += chars[Math.floor(Math.random() * chars.length)];
	return out;
}

export function makeEwinId(): string {
	return `EWIN-${chunk()}-${chunk()}`;
}

/** Stable E-WIN ID for the current account; created on first call. */
export function ensureEwinId(): string {
	const state = get(wallet);
	if (state.ewinId) return state.ewinId;
	const id = makeEwinId();
	wallet.update((s) => ({ ...s, ewinId: id }));
	pushBackend('ensureEwinId', {});
	// Register this account in the shared demo registry so a downline who
	// signs up in another profile of this browser can attribute to us.
	const registry = loadRegistry();
	registry[id] = { owner: get(session).user?.name ?? 'Sabify learner', createdAt: Date.now() };
	saveRegistry(registry);
	return id;
}

export function referralLink(ewinId?: string | null): string {
	const id = ewinId ?? get(wallet).ewinId ?? ensureEwinId();
	return `https://sabify.ewinproject.org/signup?ref=${id}`;
}

/* ------------------------------------------------------------------ */
/* Referral capture (visit -> signup)                                  */
/* ------------------------------------------------------------------ */

export function loadRegistry(): Record<string, { owner: string; createdAt: number }> {
	if (!browser) return {};
	try {
		return JSON.parse(localStorage.getItem(REGISTRY_KEY) ?? '{}');
	} catch {
		return {};
	}
}

function saveRegistry(registry: Record<string, { owner: string; createdAt: number }>) {
	if (!browser) return;
	try {
		localStorage.setItem(REGISTRY_KEY, JSON.stringify(registry));
	} catch {
		/* storage may be unavailable */
	}
}

/** Remember `?ref=` from any landing URL; returns the captured code. */
export function captureReferralFromUrl(search: string): string | null {
	if (!browser) return null;
	const code = new URLSearchParams(search).get('ref');
	if (!code || !/^EWIN-[A-Z0-9]{4}-[A-Z0-9]{4}$/i.test(code.trim())) return null;
	const normalized = code.trim().toUpperCase();
	localStorage.setItem(REF_KEY, JSON.stringify({ code: normalized, capturedAt: Date.now() }));
	return normalized;
}

/** Attach the remembered referrer to the freshly created account. */
export function attachPendingReferral() {
	if (!browser) return null;
	const state = get(wallet);
	if (state.referredBy) return state.referredBy;
	try {
		const raw = JSON.parse(localStorage.getItem(REF_KEY) ?? 'null') as { code: string; capturedAt: number } | null;
		if (!raw) return null;
		const registry = loadRegistry();
		const owner = registry[raw.code]?.owner ?? null;
		wallet.update((s) => ({ ...s, referredBy: raw.code, referredByName: owner }));
		pushBackend('attachReferral', { sponsorEwinId: raw.code });
		return raw.code;
	} catch {
		return null;
	}
}

/* ------------------------------------------------------------------ */
/* Commission engine                                                    */
/* ------------------------------------------------------------------ */

function now(): string {
	return new Date().toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function txId(): string {
	return `TX-${Date.now().toString(36).toUpperCase().slice(-6)}${Math.random().toString(36).slice(2, 4).toUpperCase()}`;
}

/**
 * A payment of `amount` naira just succeeded on the platform.
 * - If the payer was referred by someone, 25% flows to that upline's ledger.
 * - Commissions owed to THIS wallet (from our downlines) are credited here.
 * Called from stores/subscription.ts after every successful checkout and
 * by the e-book payment hook on the wider E-WIN platform.
 */
export function notePlatformPayment(amount: number, product: string, payerName?: string) {
	if (!browser || amount <= 0) return;
	const commission = Math.round(amount * COMMISSION_RATE);
	const payer = payerName ?? get(session).user?.name ?? 'A downline';
	const uplineCode = get(wallet).referredBy;
	if (uplineCode) {
		// Our upline earns — record it on the platform ledger for their ID.
		const ledger = loadLedger();
		const entry = ledger[uplineCode] ?? { total: 0, items: [] };
		entry.total += commission;
		entry.items.unshift({ amount: commission, product, payer, date: now() });
		ledger[uplineCode] = entry;
		saveLedger(ledger);
	}
}

/** Credit a commission earned from a downline payment into THIS wallet. */
export function creditCommission(input: { from: string; product: string; paid: number; paymentRef?: string; simulated?: boolean }) {
	const commission = Math.max(1, Math.round(input.paid * COMMISSION_RATE));
	const tx: WalletTx = {
		id: txId(),
		type: 'commission',
		amount: commission,
		product: input.product,
		from: input.from,
		paymentRef: input.paymentRef ?? `EWIN-${Date.now().toString(36).toUpperCase().slice(-8)}`,
		date: now(),
		status: 'credited'
	};
	wallet.update((s) => {
		const downlines = s.downlines.map((d) =>
			d.name === input.from ? { ...d, paidTotal: d.paidTotal + input.paid, earned: d.earned + commission, payments: d.payments + 1 } : d
		);
		return {
			...s,
			balance: s.balance + commission,
			totalEarned: s.totalEarned + commission,
			transactions: [tx, ...s.transactions].slice(0, 40),
			downlines,
			lastPulse: Date.now()
		};
	});
	toast(`${input.from.split(' ')[0]} paid ${formatNaira(input.paid)} — you earned ${formatNaira(commission)} (25%)`, 'success', '💰');
}

/** Demo: make sure the wallet has an ID and a small starter network. */
export function bootstrapWallet() {
	if (!browser) return;
	ensureEwinId();
	const state = get(wallet);
	if (state.downlines.length === 0) {
		const seedCount = 2 + Math.floor(Math.random() * 2);
		const downlines: Downline[] = [];
		for (let i = 0; i < seedCount; i++) {
			const name = `${NAMES[Math.floor(Math.random() * NAMES.length)]} ${SURNAMES[Math.floor(Math.random() * SURNAMES.length)]}`;
			const history = seedHistory();
			const earned = Math.round(history.reduce((sum, p) => sum + p.amount * COMMISSION_RATE, 0));
			downlines.push({
				id: 'dwn_' + Math.random().toString(36).slice(2, 8),
				name,
				avatar: AVATARS[i % AVATARS.length],
				joinedAt: Date.now() - (3 + Math.floor(Math.random() * 40)) * DAY,
				paidTotal: history.reduce((sum, p) => sum + p.amount, 0),
				earned,
				payments: history.length,
				simulated: true
			});
			for (const p of history) {
				state.transactions.push({
					id: txId(),
					type: 'commission',
					amount: Math.round(p.amount * COMMISSION_RATE),
					product: p.product,
					from: name,
					paymentRef: `EWIN-${Date.now().toString(36).toUpperCase().slice(-8)}`,
					date: new Date(Date.now() - p.daysAgo * DAY).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
					status: 'credited'
				});
			}
		}
		const totalEarned = state.transactions.filter((t) => t.type === 'commission').reduce((sum, t) => sum + t.amount, 0);
		wallet.update((s) => ({ ...s, downlines, transactions: state.transactions, totalEarned, balance: totalEarned }));
	}
}

function seedHistory(): { amount: number; product: string; daysAgo: number }[] {
	const count = 1 + Math.floor(Math.random() * 3);
	const out: { amount: number; product: string; daysAgo: number }[] = [];
	for (let i = 0; i < count; i++) {
		const product = PRODUCTS[Math.floor(Math.random() * PRODUCTS.length)];
		const amount = product === 'Sabi Day Pass' ? 100 : product === 'Family Plus' ? 5000 : product === 'School plan' ? 10000 : [500, 800, 1200, 1500, 2500, 3500][Math.floor(Math.random() * 6)];
		out.push({ amount, product, daysAgo: 1 + Math.floor(Math.random() * 30) });
	}
	return out.sort((a, b) => b.daysAgo - a.daysAgo);
}

/* ------------------------------------------------------------------ */
/* Demo downline engine                                                */
/*                                                                     */
/* While the app is open, downlines occasionally generate e-books or    */
/* renew plans and pay — each payment auto-credits 25% here, exactly    */
/* how the central E-WIN platform will fire the Convex mutation.        */
/* ------------------------------------------------------------------ */

let engineRunning = false;

export function startDownlineEngine() {
	if (!browser || engineRunning) return;
	engineRunning = true;
	bootstrapWallet();
	setInterval(() => {
		const state = get(wallet);
		if (state.downlines.length === 0) return;
		if (Date.now() - state.lastPulse < 100_000 && state.lastPulse !== 0) return;
		const payer = state.downlines[Math.floor(Math.random() * state.downlines.length)];
		const product = PRODUCTS[Math.floor(Math.random() * PRODUCTS.length)];
		const amount = product === 'Sabi Day Pass' ? 100 : product === 'Family Plus' ? 5000 : product === 'School plan' ? 10000 : [500, 800, 1200, 1500, 2500, 3500][Math.floor(Math.random() * 6)];
		creditCommission({ from: payer.name, product, paid: amount });
	}, 60_000);
}

/* ------------------------------------------------------------------ */
/* Withdrawals                                                         */
/* ------------------------------------------------------------------ */

export function requestWithdrawal(amount: number, destination: string): { ok: boolean; message: string } {
	const state = get(wallet);
	if (amount < 1000) return { ok: false, message: 'Minimum withdrawal is ₦1,000.' };
	if (amount > state.balance) return { ok: false, message: 'You cannot withdraw more than your balance.' };
	const tx: WalletTx = {
		id: txId(),
		type: 'withdrawal',
		amount: -amount,
		product: `To ${destination}`,
		date: now(),
		status: 'pending'
	};
	wallet.update((s) => ({
		...s,
		balance: s.balance - amount,
		withdrawn: s.withdrawn + amount,
		transactions: [tx, ...s.transactions].slice(0, 40)
	}));
	pushBackend('requestWithdrawal', { amount, destination });
	return { ok: true, message: `Withdrawal of ${formatNaira(amount)} to ${destination} is queued. Payouts run every Friday.` };
}

/* ------------------------------------------------------------------ */
/* Ledger (demo stand-in for the central platform)                     */
/* ------------------------------------------------------------------ */

interface LedgerEntry {
	total: number;
	items: { amount: number; product: string; payer: string; date: string }[];
}

function loadLedger(): Record<string, LedgerEntry> {
	if (!browser) return {};
	try {
		return JSON.parse(localStorage.getItem(LEDGER_KEY) ?? '{}');
	} catch {
		return {};
	}
}

function saveLedger(ledger: Record<string, LedgerEntry>) {
	if (!browser) return;
	try {
		localStorage.setItem(LEDGER_KEY, JSON.stringify(ledger));
	} catch {
		/* storage may be unavailable */
	}
}

/** Total commissions the platform owes this E-WIN ID (all surfaces). */
export const platformEarnings = derived(wallet, (s) => (s.ewinId ? loadLedger()[s.ewinId]?.total ?? 0 : 0));

/** Reset the whole demo wallet. */
export function resetWallet() {
	wallet.set(empty());
	ensureEwinId();
	bootstrapWallet();
}
