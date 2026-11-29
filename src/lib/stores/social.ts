import { browser } from '$app/environment';
import { derived, writable } from 'svelte/store';

/**
 * Daily social stats powering the period leaderboards:
 * scores, play time, paired duels, opponents faced and awards earned —
 * tracked per day so the board can filter Today / This week / This month /
 * All-time. On the demo layer this lives in localStorage; the Convex
 * `socialStats` table takes over the same shape when connected.
 */

export interface DayStat {
	score: number;
	playSeconds: number;
	duels: number;
	duelWins: number;
	opponents: string[];
	awards: number;
}

interface SocialState {
	days: Record<string, DayStat>;
}

const KEY = 'sabify.social.v1';

const emptyDay = (): DayStat => ({ score: 0, playSeconds: 0, duels: 0, duelWins: 0, opponents: [], awards: 0 });

function todayKey(): string {
	return new Date().toISOString().slice(0, 10);
}

function load(): SocialState {
	if (!browser) return { days: {} };
	try {
		const raw = localStorage.getItem(KEY);
		if (raw) return JSON.parse(raw) as SocialState;
	} catch {
		/* ignore */
	}
	return { days: {} };
}

const state = writable<SocialState>(load());

if (browser) {
	state.subscribe((value) => {
		try {
			localStorage.setItem(KEY, JSON.stringify(value));
		} catch {
			/* ignore */
		}
	});
}

function mutateDay(key: string, fn: (day: DayStat) => DayStat) {
	state.update((s) => {
		const day = fn({ ...emptyDay(), ...(s.days[key] ?? {}) });
		return { ...s, days: { ...s.days, [key]: day } };
	});
}

export function addGameScore(score: number) {
	mutateDay(todayKey(), (d) => ({ ...d, score: d.score + score }));
}

export function addPlaySeconds(seconds: number) {
	mutateDay(todayKey(), (d) => ({ ...d, playSeconds: d.playSeconds + seconds }));
}

export function addAwardToSocial() {
	mutateDay(todayKey(), (d) => ({ ...d, awards: d.awards + 1 }));
}

export function addDuelResult(won: boolean, opponentId: string) {
	mutateDay(todayKey(), (d) => ({
		...d,
		duels: d.duels + 1,
		duelWins: d.duelWins + (won ? 1 : 0),
		opponents: d.opponents.includes(opponentId) ? d.opponents : [...d.opponents, opponentId]
	}));
}

export function playSecondsToday(): number {
	return (load().days[todayKey()] ?? emptyDay()).playSeconds;
}

function withinWindow(key: string, period: 'today' | 'week' | 'month' | 'all'): boolean {
	if (period === 'all') return true;
	const now = Date.now();
	const then = new Date(`${key}T00:00:00`).getTime();
	const ageDays = (now - then) / 86_400_000;
	if (period === 'today') return ageDays < 1;
	if (period === 'week') return ageDays < 7;
	return ageDays < 31;
}

/** My aggregated stats for a leaderboard period. */
export interface MyPeriodStats {
	score: number;
	playSeconds: number;
	duels: number;
	duelWins: number;
	opponents: number;
	awards: number;
}

export function myStatsFor(period: 'today' | 'week' | 'month' | 'all'): MyPeriodStats {
	const s = load();
	const totals: MyPeriodStats = { score: 0, playSeconds: 0, duels: 0, duelWins: 0, opponents: 0, awards: 0 };
	const seen = new Set<string>();
	for (const [key, day] of Object.entries(s.days)) {
		if (!withinWindow(key, period)) continue;
		totals.score += day.score;
		totals.playSeconds += day.playSeconds;
		totals.duels += day.duels;
		totals.duelWins += day.duelWins;
		totals.awards += day.awards;
		for (const o of day.opponents) seen.add(o);
	}
	totals.opponents = seen.size;
	return totals;
}

/** Days on which the learner was active (for the little activity chart). */
export const activeDays = derived(state, ($s) => Object.keys($s.days).sort().reverse());
