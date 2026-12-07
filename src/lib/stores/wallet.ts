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
/* Until the E-WIN hub exposes its referral ledger, this file keeps a  */
/* local ledger with the same shape as convex/wallet.ts. No invented    */
/* downlines or payments are seeded.                                    */
/* ================================================================== */

/** Share of every downline payment that flows to the referrer's wallet. */
export const COMMISSION_RATE = 0.25;

export const COMMISSION_PERCENT = 25;

export type WalletTxType = 'commission' | 'teaching' | 'withdrawal' | 'bonus';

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

/** A learner assigned to THIS teacher's class (teacher earnings engine). */
export interface TeacherStudent {
	id: string;
	name: string;
	avatar: string;
	grade: string;
	/** Epoch ms they joined the class. */
	joinedAt: number;
	/** Total subscription naira they have paid. */
	paidTotal: number;
	/** 25% the teacher has earned from them so far. */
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
	/** Class code this account shares with its learners (teachers only). */
	teacherCode: string | null;
	/** Class/teacher this learner is taught by, if assigned. */
	myTeacher: { code: string; name: string } | null;
	/** Learners assigned to this teacher (teachers only). */
	teacherLearners: TeacherStudent[];
	/** Epoch ms of the last simulated student payment (demo engine). */
	lastStudentPulse: number;
}

const STORAGE_KEY = 'sabify.wallet.v1';
const REF_KEY = 'sabify.ref.v1';
/** Downline -> referrer registry, shared across profiles in this browser (demo). */
const REGISTRY_KEY = 'sabify.referrals.v1';
/** referrerCode -> earnings ledger (demo stand-in for the central platform). */
const LEDGER_KEY = 'sabify.refledger.v1';
/** classCode -> { teacherName } registry, shared across profiles (demo). */
const TEACHER_CLASSES_KEY = 'sabify.teacher-classes.v1';
/** teacherCode -> teaching-earnings ledger (demo stand-in for the central platform). */
const TEACHER_LEDGER_KEY = 'sabify.teacherledger.v1';
/** Payout queue: learner payments attributed to a teacher code, drained by
 *  that teacher's wallet on the same device/school computer. */
const TEACHER_QUEUE_KEY = 'sabify.teacher-payouts.v1';


function empty(): WalletState {
	return { ewinId: null, referredBy: null, referredByName: null, balance: 0, totalEarned: 0, withdrawn: 0, transactions: [], downlines: [], lastPulse: 0, teacherCode: null, myTeacher: null, teacherLearners: [], lastStudentPulse: 0 };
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
	// Teaching earnings: 25% of the subscription flows to the learner's
	// assigned teacher as well. Recorded on the teacher's ledger and queued
	// so their wallet credits it on the next teacher sign-in (demo layer).
	const teacher = get(wallet).myTeacher;
	if (teacher) {
		const tLedger = loadTeacherLedger();
		const entry = tLedger[teacher.code] ?? { total: 0, items: [] };
		entry.total += commission;
		entry.items.unshift({ amount: commission, product, payer, date: now() });
		tLedger[teacher.code] = entry;
		saveTeacherLedger(tLedger);
		queueTeacherPayout({ teacherCode: teacher.code, paid: amount, product, payer });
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

/** Make sure the signed-in account has an E-WIN ID. Never invents earnings. */
export function bootstrapWallet() {
	if (!browser) return;
	ensureEwinId();
}

/* ------------------------------------------------------------------ */
/* Referral engine                                                     */
/*                                                                     */
/* Credits arrive from real downline payments through the E-WIN hub.    */
/* Nothing is generated on a timer.                                     */
/* ------------------------------------------------------------------ */

export function startDownlineEngine() {
	if (!browser) return;
	bootstrapWallet();
}

/* ------------------------------------------------------------------ */
/* Teaching earnings — assigned teachers earn 25% of every            */
/* subscription their learners pay                                     */
/* ------------------------------------------------------------------ */

interface TeacherLedgerEntry { total: number; items: { amount: number; product: string; payer: string; date: string }[] }
interface TeacherPayout { id: string; teacherCode: string; paid: number; product: string; payer: string; date: string }

function loadTeacherClasses(): Record<string, { teacherName: string; createdAt: number }> {
	if (!browser) return {};
	try {
		return JSON.parse(localStorage.getItem(TEACHER_CLASSES_KEY) ?? '{}');
	} catch {
		return {};
	}
}

function saveTeacherClasses(registry: Record<string, { teacherName: string; createdAt: number }>) {
	if (!browser) return;
	try {
		localStorage.setItem(TEACHER_CLASSES_KEY, JSON.stringify(registry));
	} catch {
		/* ignore */
	}
}

function loadTeacherLedger(): Record<string, TeacherLedgerEntry> {
	if (!browser) return {};
	try {
		return JSON.parse(localStorage.getItem(TEACHER_LEDGER_KEY) ?? '{}');
	} catch {
		return {};
	}
}

function saveTeacherLedger(ledger: Record<string, TeacherLedgerEntry>) {
	if (!browser) return;
	try {
		localStorage.setItem(TEACHER_LEDGER_KEY, JSON.stringify(ledger));
	} catch {
		/* ignore */
	}
}

function loadTeacherQueue(): TeacherPayout[] {
	if (!browser) return [];
	try {
		return JSON.parse(localStorage.getItem(TEACHER_QUEUE_KEY) ?? '[]');
	} catch {
		return [];
	}
}

function saveTeacherQueue(queue: TeacherPayout[]) {
	if (!browser) return;
	try {
		localStorage.setItem(TEACHER_QUEUE_KEY, JSON.stringify(queue.slice(-100)));
	} catch {
		/* ignore */
	}
}

function queueTeacherPayout(input: { teacherCode: string; paid: number; product: string; payer: string }) {
	const queue = loadTeacherQueue();
	queue.push({
		id: txId(),
		teacherCode: input.teacherCode,
		paid: input.paid,
		product: input.product,
		payer: input.payer,
		date: now()
	});
	saveTeacherQueue(queue);
}

/** Stable class code for the signed-in teacher; created on first call. */
export function ensureTeacherCode(): string | null {
	if (!browser) return null;
	const user = get(session).user;
	if (!user || user.role !== 'teacher') return null;
	const state = get(wallet);
	if (state.teacherCode) return state.teacherCode;
	const code = `TEACH-${chunk()}-${chunk(2)}`;
	wallet.update((s) => ({ ...s, teacherCode: code }));
	const registry = loadTeacherClasses();
	registry[code] = { teacherName: user.name || 'Sabify teacher', createdAt: Date.now() };
	saveTeacherClasses(registry);
	return code;
}

/** Assign the current learner/parent account to the teacher who owns a class code. */
export function assignTeacher(rawCode: string): { ok: boolean; message: string } {
	if (!browser) return { ok: false, message: '' };
	const code = rawCode.trim().toUpperCase();
	if (!/^TEACH-[A-Z0-9]{2,4}-[A-Z0-9]{2,4}$/.test(code)) return { ok: false, message: 'Class codes look like TEACH-XXXX-XX.' };
	const registry = loadTeacherClasses();
	const teacherName = registry[code]?.teacherName;
	if (!teacherName) {
		return { ok: false, message: 'We could not find that class code. Ask your teacher to share the code from their dashboard.' };
	}
	wallet.update((s) => ({ ...s, myTeacher: { code, name: teacherName } }));
	return { ok: true, message: `${teacherName} is now your assigned teacher.` };
}

/** Credit a teaching commission into THIS teacher's wallet. */
export function creditTeacherCommission(input: { from: string; product: string; paid: number; grade?: string; simulated?: boolean; paymentRef?: string; quiet?: boolean }) {
	const commission = Math.max(1, Math.round(input.paid * COMMISSION_RATE));
	const tx: WalletTx = {
		id: txId(),
		type: 'teaching',
		amount: commission,
		product: input.product,
		from: input.from,
		paymentRef: input.paymentRef ?? `SBT-${Date.now().toString(36).toUpperCase().slice(-8)}`,
		date: now(),
		status: 'credited'
	};
	wallet.update((s) => {
		const learners = s.teacherLearners.some((l) => l.name === input.from)
			? s.teacherLearners.map((l) => (l.name === input.from ? { ...l, paidTotal: l.paidTotal + input.paid, earned: l.earned + commission, payments: l.payments + 1 } : l))
			: s.teacherLearners;
		return { ...s, balance: s.balance + commission, totalEarned: s.totalEarned + commission, transactions: [tx, ...s.transactions].slice(0, 40), teacherLearners: learners, lastStudentPulse: Date.now() };
	});
	if (!input.quiet) toast(`${input.from.split(' ')[0]} paid ${formatNaira(input.paid)} — you earned ${formatNaira(commission)} teaching commission`, 'success', '🍎');
}

/** Total teaching commissions the central platform owes this E-WIN ID. */
export const teacherPlatformEarnings = derived(wallet, (s) => (s.teacherCode ? loadTeacherLedger()[s.teacherCode]?.total ?? 0 : 0));

let teacherEngineRunning = false;

/** Teacher-side earnings: settle real learner payments queued on this device.
 *  The class roster itself comes from the backend, never from sample data. */
export function startTeacherEarningsEngine() {
	if (!browser || teacherEngineRunning) return;
	const user = get(session).user;
	if (!user || user.role !== 'teacher') return;
	teacherEngineRunning = true;
	const code = ensureTeacherCode();
	if (!code) return;

	const queue = loadTeacherQueue().filter((p) => p.teacherCode === code);
	if (!queue.length) return;
	for (const p of queue) {
		creditTeacherCommission({ from: p.payer, product: p.product, paid: p.paid, paymentRef: p.id, quiet: true });
	}
	toast(`${queue.length} student payment${queue.length > 1 ? 's' : ''} settled — ${formatNaira(queue.reduce((sum, p) => sum + Math.round(p.paid * COMMISSION_RATE), 0))} added to your wallet (25%)`, 'success', '🍎');
	saveTeacherQueue(loadTeacherQueue().filter((p) => p.teacherCode !== code));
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
