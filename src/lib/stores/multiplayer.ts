import { browser } from '$app/environment';
import { derived, get, writable } from 'svelte/store';
import { games } from '$lib/data/games';
import { availablePlayers, type PresenceUser } from '$lib/stores/presence';
import { celebrateWin } from '$lib/stores/celebration';
import { recordDuelOutcome } from '$lib/stores/awards';
import { addDuelResult } from '$lib/stores/social';

/**
 * Pair & Play — real-time duels between players.
 *
 * A duel puts two players head-to-head on the same game for a fixed round
 * (60 seconds for the Arena Sprint, or one full round of any arcade game).
 * Scores tick live for both sides; highest score wins the crown.
 *
 * On the demo layer the opponent is a live-simulated player from the
 * presence roster (their score curve is seeded by their skill). When
 * Convex connects, `pairUp` swaps to the real matchmaking queue and the
 * tick loop becomes websocket frames — the store's shape stays identical.
 */

export type DuelPhase = 'idle' | 'searching' | 'live' | 'done';
export type DuelResult = 'won' | 'lost' | 'draw';

export interface Opponent {
	id: string;
	name: string;
	avatar: string;
	grade: string;
	/** 0.35–0.95 — drives how strong their score curve is. */
	skill: number;
}

export interface Duel {
	id: string;
	/** Game slug, or 'sprint' for the Arena's mixed rapid round. */
	slug: string;
	gameName: string;
	gameEmoji: string;
	opponent: Opponent;
	/** Round length in seconds. */
	duration: number;
	startedAt: number;
	endsAt: number;
	myScore: number;
	oppScore: number;
	/** Where the opponent will land if the duel runs to the end. */
	oppTarget: number;
	status: 'live' | DuelResult;
}

export interface MultiplayerState {
	phase: DuelPhase;
	/** 0–100 while searching. */
	searchProgress: number;
	duel: Duel | null;
	/** Opponent of the last finished/live duel — for instant rematch. */
	lastOpponent: Opponent | null;
	history: { id: string; gameName: string; opponent: Opponent; myScore: number; oppScore: number; result: DuelResult; at: string }[];
}

const KEY = 'sabify.duels.v1';

const initialState: MultiplayerState = { phase: 'idle', searchProgress: 0, duel: null, lastOpponent: null, history: [] };

function loadHistory(): MultiplayerState {
	if (!browser) return initialState;
	try {
		const raw = localStorage.getItem(KEY);
		if (raw) {
			const parsed = JSON.parse(raw) as Partial<MultiplayerState>;
			return { ...initialState, history: parsed.history ?? [] };
		}
	} catch {
		/* ignore */
	}
	return initialState;
}

const state = writable<MultiplayerState>(loadHistory());

if (browser) {
	state.subscribe((value) => {
		try {
			localStorage.setItem(KEY, JSON.stringify({ history: value.history, lastOpponent: value.lastOpponent }));
		} catch {
			/* ignore */
		}
	});
}

let tickTimer: ReturnType<typeof setInterval> | null = null;
let searchTimer: ReturnType<typeof setInterval> | null = null;

function stopTimers() {
	if (tickTimer) clearInterval(tickTimer);
	if (searchTimer) clearInterval(searchTimer);
	tickTimer = null;
	searchTimer = null;
}

function toOpponent(user: PresenceUser): Opponent {
	return {
		id: user.id,
		name: user.name,
		avatar: user.avatar,
		grade: user.grade,
		skill: 0.35 + Math.random() * 0.6
	};
}

function opponentPar(slug: string): number {
	const game = games.find((g) => g.slug === slug);
	// Rough par for the opponent's final score, scaled by skill at finish.
	return slug === 'sprint' ? 520 : Math.max(180, Math.round((game?.xp ?? 120) * 6));
}

function startTicking() {
	stopTimers();
	tickTimer = setInterval(() => {
		const current = get(state);
		const duel = current.duel;
		if (!duel || duel.status !== 'live') return stopTimers();
		const now = Date.now();
		const left = Math.max(0, duel.endsAt - now);
		const progress = 1 - left / duel.duration / 1000;
		// Opponent's score curve: eases toward their target with a little jitter.
		const nextOpp = Math.min(duel.oppTarget, Math.round(duel.oppTarget * (1 - Math.pow(1 - Math.min(1, progress), 2)) + (Math.random() - 0.5) * 8));
		if (left <= 0) {
			finishDuel(nextOpp);
			return;
		}
		state.update((s) => (s.duel ? { ...s, duel: { ...s.duel, oppScore: Math.max(s.duel.oppScore, nextOpp) } } : s));
	}, 480);
}

function finishDuel(finalOppScore: number) {
	stopTimers();
	const current = get(state);
	const duel = current.duel;
	if (!duel) return;
	const result: DuelResult = duel.myScore > finalOppScore ? 'won' : duel.myScore === finalOppScore ? 'draw' : 'lost';
	const finished: Duel = { ...duel, oppScore: finalOppScore, status: result };

	const awards = recordDuelOutcome(result === 'won', duel.opponent.id);
	addDuelResult(result === 'won', duel.opponent.id);

	const awardNames = awards.map((a) => a.name);
	if (result === 'won') {
		celebrateWin(
			duel.myScore,
			`You beat ${duel.opponent.name.split(' ')[0]} at ${duel.gameName}!`,
			awardNames,
			awardNames.length ? undefined : '+25 coins · Duel bonus'
		);
	}

	state.update((s) => ({
		...s,
		phase: 'done',
		duel: finished,
		lastOpponent: duel.opponent,
		history: [
			{ id: duel.id, gameName: duel.gameName, opponent: duel.opponent, myScore: duel.myScore, oppScore: finalOppScore, result, at: new Date().toISOString() },
			...s.history
		].slice(0, 12)
	}));
}

/** Enter the matchmaking queue for a game (or the Arena Sprint). */
export function pairUp(slug: string, excludeId?: string) {
	stopTimers();
	const game = games.find((g) => g.slug === slug);
	state.update((s) => ({ ...s, phase: 'searching', searchProgress: 0, duel: null }));
	const started = Date.now();
	searchTimer = setInterval(() => {
		const elapsed = Date.now() - started;
		const progress = Math.min(100, Math.round((elapsed / 3000) * 100));
		state.update((s) => ({ ...s, searchProgress: progress }));
		if (progress >= 100) {
			if (searchTimer) clearInterval(searchTimer);
			searchTimer = null;
			const pool = get(availablePlayers).filter((p) => p.id !== excludeId && p.id !== 'me');
			const picked = pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
			const opponent: Opponent = picked ? toOpponent(picked) : { id: 'sabi-bot', name: 'Sabi Bot', avatar: '🤖', grade: 'Sparring', skill: 0.5 };
			const duration = slug === 'sprint' ? 60 : 90;
			const now = Date.now();
			const duel: Duel = {
				id: `duel-${now}`,
				slug,
				gameName: slug === 'sprint' ? 'Arena Sprint' : game?.name ?? 'Arena Sprint',
				gameEmoji: slug === 'sprint' ? '⚡' : game?.emoji ?? '⚡',
				opponent,
				duration,
				startedAt: now,
				endsAt: now + duration * 1000,
				myScore: 0,
				oppScore: 0,
				oppTarget: Math.round(opponentPar(slug) * (0.55 + opponent.skill * 0.6)),
				status: 'live'
			};
			state.update((s) => ({ ...s, phase: 'live', duel }));
			startTicking();
		}
	}, 120);
}

/** Rematch the player from the last duel. */
export function rematchSame() {
	const last = get(state).lastOpponent;
	if (!last) return;
	const slug = get(state).duel?.slug ?? 'sprint';
	stopTimers();
	const game = games.find((g) => g.slug === slug);
	const duration = slug === 'sprint' ? 60 : 90;
	const now = Date.now();
	const duel: Duel = {
		id: `duel-${now}`,
		slug,
		gameName: slug === 'sprint' ? 'Arena Sprint' : game?.name ?? 'Arena Sprint',
		gameEmoji: slug === 'sprint' ? '⚡' : game?.emoji ?? '⚡',
		opponent: last,
		duration,
		startedAt: now,
		endsAt: now + duration * 1000,
		myScore: 0,
		oppScore: 0,
		oppTarget: Math.round(opponentPar(slug) * (0.55 + last.skill * 0.6)),
		status: 'live'
	};
	state.update((s) => ({ ...s, phase: 'live', searchProgress: 100, duel }));
	startTicking();
}

/** Feed my live score into the running duel (called by the sprint or game). */
export function reportMyScore(score: number) {
	state.update((s) => (s.duel && s.duel.status === 'live' ? { ...s, duel: { ...s.duel, myScore: Math.max(s.duel.myScore, score) } } : s));
}

/** End my round early (game finished before the timer) — duel resolves now. */
export function concludeWithScore(slug: string, score: number) {
	const current = get(state);
	const duel = current.duel;
	if (!duel || duel.status !== 'live' || duel.slug !== slug) return false;
	// Opponent plays out their remaining clock instantly at their pace.
	const remaining = Math.max(0, duel.endsAt - Date.now()) / duel.duration;
	const projected = Math.min(duel.oppTarget, Math.round(duel.oppTarget * (1 - Math.pow(remaining, 1.6))));
	finishDuel(projected);
	return true;
}

export function cancelSearch() {
	stopTimers();
	state.update((s) => ({ ...s, phase: 'idle', searchProgress: 0 }));
}

export const multiplayer = state;

export const duel = derived(state, ($s) => $s.duel);
export const duelPhase = derived(state, ($s) => $s.phase);
export const duelHistory = derived(state, ($s) => $s.history);
export const secondsLeft = derived(state, ($s) =>
	$s.duel && $s.duel.status === 'live' ? Math.max(0, Math.ceil(($s.duel.endsAt - Date.now()) / 1000)) : 0
);
