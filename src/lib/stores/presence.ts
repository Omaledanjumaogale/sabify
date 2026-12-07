import { browser } from '$app/environment';
import { derived, writable } from 'svelte/store';
import { session } from '$lib/stores/session';

/**
 * Presence for the signed-in learner. The roster is intentionally empty
 * until a realtime backend (Convex) is connected — no invented classmates.
 */

export type PresenceState = 'online' | 'away' | 'offline';

export interface PresenceUser {
	id: string;
	name: string;
	avatar: string;
	grade: string;
	status: PresenceState;
	isMe?: boolean;
}

const myStatus = writable<PresenceState>('online');

if (browser) {
	const update = () => myStatus.set(document.visibilityState === 'visible' ? 'online' : 'away');
	update();
	document.addEventListener('visibilitychange', update);
	window.addEventListener('focus', update);
	window.addEventListener('blur', update);
}

export const myPresence = myStatus;

export const presenceList = derived([session, myStatus], ([$session, $mine]) => {
	const user = $session.user;
	if (!user) return [] as PresenceUser[];
	return [{ id: user.id, name: user.name, avatar: user.avatar, grade: user.grade, status: $mine, isMe: true }];
});

export const onlineCount = derived(myStatus, ($mine) => ($mine === 'online' ? 1 : 0));
export const awayCount = derived(myStatus, ($mine) => ($mine === 'away' ? 1 : 0));

/** Matchmaking pool. Real opponents arrive with the realtime backend. */
export const availablePlayers = writable<PresenceUser[]>([]);
