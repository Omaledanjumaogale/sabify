import { browser } from '$app/environment';
import { get } from 'svelte/store';
import { progress } from '$lib/stores/progress';
import { session } from '$lib/stores/session';
import { convexConfigured, convexMutation, convexQuery } from './convex';
import { ensureBackendUser } from './identity';

let ready = false;
let timer: ReturnType<typeof setTimeout> | null = null;
let unsubProgress: (() => void) | null = null;
let lastEmail = '';

function resetToEmptyLearner() {
	const current = get(progress);
	progress.set({
		...current,
		xp: 0,
		coins: 0,
		streak: 1,
		completedLessons: [],
		lessonScores: {},
		gameBests: {},
		gamesPlayed: 0,
		quizzesPlayed: 0,
		questionsAnswered: 0,
		correctAnswers: 0,
		minutesLearned: 0,
		earnedBadges: [],
		skillMastery: {},
		quizHistory: [],
		dailyXp: 0,
		questProgress: {},
		freezes: 0,
		lastActive: new Date().toISOString()
	});
}

export async function hydrateBackendProgress() {
	if (!convexConfigured) return false;
	const state = get(session);
	if (!state.user) return false;
	if (state.user.email === lastEmail && ready) return true;

	const userId = await ensureBackendUser({
		name: state.user.name,
		email: state.user.email,
		role: state.user.role,
		avatar: state.user.avatar,
		grade: state.user.grade
	});
	if (!userId) return false;

	const remote = await convexQuery<{
		xp: number;
		coins: number;
		streak: number;
		completedLessonIds: string[];
		skillMastery: Record<string, number>;
		gameBests: Record<string, number>;
		questProgress: Record<string, number>;
		badgeCodes: string[];
	}>('progress.get', { userId });

	if (remote) {
		const hasRealData = remote.xp > 0 || remote.completedLessonIds.length > 0;
		if (hasRealData) {
			const local = get(progress);
			progress.set({
				...local,
				xp: remote.xp,
				coins: remote.coins,
				streak: remote.streak,
				completedLessons: remote.completedLessonIds,
				skillMastery: { ...local.skillMastery, ...remote.skillMastery },
				gameBests: { ...local.gameBests, ...remote.gameBests },
				questProgress: { ...local.questProgress, ...remote.questProgress },
				earnedBadges: remote.badgeCodes.length ? remote.badgeCodes : local.earnedBadges,
				lastActive: new Date().toISOString()
			});
		} else if (!state.isDemo) {
			resetToEmptyLearner();
		}
	}

	lastEmail = state.user.email;
	ready = true;
	attachAutosync();
	return true;
}

async function pushProgress() {
	const state = get(session);
	if (!state.user) return;
	const userId = await ensureBackendUser({
		name: state.user.name,
		email: state.user.email,
		role: state.user.role,
		avatar: state.user.avatar,
		grade: state.user.grade
	});
	if (!userId) return;
	const p = get(progress);
	await convexMutation('progress.sync', {
		userId,
		xp: p.xp,
		coins: p.coins,
		streak: p.streak,
		completedLessonIds: p.completedLessons,
		skillMastery: p.skillMastery,
		gameBests: p.gameBests,
		questProgress: p.questProgress,
		badgeCodes: p.earnedBadges
	});
}

function schedulePush() {
	if (!ready || !convexConfigured) return;
	if (timer) clearTimeout(timer);
	timer = setTimeout(() => {
		timer = null;
		void pushProgress();
	}, 1400);
}

function attachAutosync() {
	if (unsubProgress || !browser) return;
	unsubProgress = progress.subscribe(() => schedulePush());
}

export function initBackendSync() {
	if (!browser || !convexConfigured) return;
	void hydrateBackendProgress();
	session.subscribe((state) => {
		if (state.user?.email && state.user.email !== lastEmail) {
			ready = false;
			void hydrateBackendProgress();
		}
	});
}
