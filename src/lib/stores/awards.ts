import { browser } from '$app/environment';
import { derived, writable } from 'svelte/store';
import { getAward, medalTiersForScore, type AwardDef } from '$lib/data/awards';
import { toast } from '$lib/stores/toast';
import { addCoins } from '$lib/stores/progress';
import { addAwardToSocial } from '$lib/stores/social';
import { pushNotification } from '$lib/stores/notifications';

export interface EarnedAward {
	at: string;
}

interface AwardsState {
	earned: Record<string, EarnedAward>;
	duelWins: number;
	duelWinStreak: number;
	/** Unique opponent ids ever paired with. */
	opponents: string[];
}

const KEY = 'sabify.awards.v1';

const initial: AwardsState = {
	earned: {},
	duelWins: 0,
	duelWinStreak: 0,
	opponents: []
};

function load(): AwardsState {
	if (!browser) return initial;
	try {
		const raw = localStorage.getItem(KEY);
		if (raw) return { ...initial, ...(JSON.parse(raw) as Partial<AwardsState>) };
	} catch {
		/* ignore */
	}
	return initial;
}

const state = writable<AwardsState>(load());

if (browser) {
	state.subscribe((value) => {
		try {
			localStorage.setItem(KEY, JSON.stringify(value));
		} catch {
			/* ignore */
		}
	});
}

/** Returns the newly-earned award definitions (empty if nothing new). */
function grant(def: AwardDef): AwardDef[] {
	let granted: AwardDef[] = [];
	state.update((s) => {
		if (s.earned[def.id]) return s;
		granted = [def];
		return { ...s, earned: { ...s.earned, [def.id]: { at: new Date().toISOString() } } };
	});
	if (granted.length) {
		toast(`${def.name} — ${def.prize}`, 'success', def.icon);
		pushNotification({ emoji: def.icon, title: `${def.name} unlocked`, body: def.prize, href: '/app/achievements' });
		addCoins(20);
		addAwardToSocial();
	}
	return granted;
}

/** Medal check after a game score is recorded. */
export function maybeGameMedals(slug: string, score: number): AwardDef[] {
	const tiers = medalTiersForScore(slug, score);
	const won: AwardDef[] = [];
	for (const tier of tiers) {
		const def = getAward(`${slug}-${tier}`);
		if (def) won.push(...grant(def));
	}
	// Medal-hunter specials
	const totalMedals = Object.keys(load().earned).filter((id) => id.endsWith('-gold') || id.endsWith('-silver') || id.endsWith('-bronze')).length;
	if (totalMedals >= 5) {
		const def = getAward('medal-hunter-5');
		if (def) won.push(...grant(def));
	}
	if (totalMedals >= 12) {
		const def = getAward('medal-hunter-12');
		if (def) won.push(...grant(def));
	}
	return won;
}

/** Called by the multiplayer store after a paired duel resolves. */
export function recordDuelOutcome(won: boolean, opponentId: string): AwardDef[] {
	const wonAwards: AwardDef[] = [];
	state.update((s) => ({
		...s,
		duelWins: s.duelWins + (won ? 1 : 0),
		duelWinStreak: won ? s.duelWinStreak + 1 : 0,
		opponents: s.opponents.includes(opponentId) ? s.opponents : [...s.opponents, opponentId]
	}));
	if (won) {
		const s = load();
		if (s.duelWins === 1) {
			const def = getAward('duel-first-win');
			if (def) wonAwards.push(...grant(def));
		}
		if (s.duelWins === 5) {
			const def = getAward('duel-five-wins');
			if (def) wonAwards.push(...grant(def));
		}
		if (s.duelWins === 10) {
			const def = getAward('duel-ten-wins');
			if (def) wonAwards.push(...grant(def));
		}
		if (s.duelWinStreak >= 3) {
			const def = getAward('duel-streak-3');
			if (def) wonAwards.push(...grant(def));
		}
	}
	if (load().opponents.length >= 10) {
		const def = getAward('socialite-10');
		if (def) wonAwards.push(...grant(def));
	}
	return wonAwards;
}

/** Called when daily play time crosses milestones. */
export function checkPlaytimeAward(secondsToday: number): AwardDef[] {
	if (secondsToday >= 60 * 60) {
		const def = getAward('marathon-60');
		return def ? grant(def) : [];
	}
	return [];
}

export const awardsState = state;

export const earnedAwards = derived(state, ($s) =>
	Object.entries($s.earned)
		.map(([id, meta]) => ({ def: getAward(id)!, ...meta }))
		.filter((a) => Boolean(a.def))
		.sort((a, b) => b.at.localeCompare(a.at))
);

export const earnedAwardCount = derived(state, ($s) => Object.keys($s.earned).length);
export const duelStats = derived(state, ($s) => ({
	wins: $s.duelWins,
	streak: $s.duelWinStreak,
	opponents: $s.opponents.length
}));
