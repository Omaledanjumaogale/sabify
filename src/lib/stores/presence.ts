import { browser } from '$app/environment';
import { derived, writable } from 'svelte/store';
import { safeGet } from '$lib/engine/safeStorage';

/**
 * Real-time style presence for the whole app.
 *
 * - Green  = online and inside the app right now
 * - Amber  = app is minimised / tab in the background
 * - Red    = not online
 *
 * While Sabify runs on its local demo layer, the roster below simulates the
 * live community. When Convex is connected, `me` and each roster entry map to
 * real presence rows and this store becomes a thin cache.
 */

export type PresenceState = 'online' | 'away' | 'offline';

export interface PresenceUser {
	id: string;
	name: string;
	avatar: string;
	grade: string;
	status: PresenceState;
	/** True for the signed-in learner viewing the app. */
	isMe?: boolean;
}

const ROSTER: Omit<PresenceUser, 'status'>[] = [
	{ id: 'u1', name: 'Zainab Bello', avatar: '🐼', grade: 'Primary 6' },
	{ id: 'u2', name: 'Chidi Okafor', avatar: '🦁', grade: 'JSS 1' },
	{ id: 'u4', name: 'Tunde Adeyemi', avatar: '🐯', grade: 'Primary 5' },
	{ id: 'u5', name: 'Amara Eze', avatar: '🦋', grade: 'JSS 2' },
	{ id: 'u6', name: 'Ibrahim Musa', avatar: '🐨', grade: 'Primary 4' },
	{ id: 'u7', name: 'Halima Sani', avatar: '🦉', grade: 'JSS 1' },
	{ id: 'u8', name: 'Emeka Nwosu', avatar: '🐢', grade: 'Primary 6' },
	{ id: 'u9', name: 'Fatima Yusuf', avatar: '🐝', grade: 'Primary 5' },
	{ id: 'u10', name: 'David Danjuma', avatar: '🦅', grade: 'JSS 3' },
	{ id: 'u11', name: 'Ngozi Ade', avatar: '🐬', grade: 'Primary 6' },
	{ id: 'u12', name: 'Kelechi Amadi', avatar: '🦜', grade: 'JSS 2' },
	{ id: 'u13', name: 'Aisha Bala', avatar: '🐱', grade: 'Primary 4' },
	{ id: 'u14', name: 'Segun Cole', avatar: '🐺', grade: 'JSS 3' },
	{ id: 'u15', name: 'Blessing Ene', avatar: '🕊️', grade: 'Primary 5' },
	{ id: 'u16', name: 'Musa Idris', avatar: '🐘', grade: 'JSS 1' },
	{ id: 'u17', name: 'Tobi Fade', avatar: '🦈', grade: 'Primary 6' },
	{ id: 'u18', name: 'Rita Peters', avatar: '🦚', grade: 'JSS 2' },
	{ id: 'u19', name: 'Yakubu Danladi', avatar: '🐐', grade: 'Primary 5' },
	{ id: 'u20', name: 'Efe Oghene', avatar: '🦓', grade: 'JSS 3' }
];

const roster = writable<PresenceUser[]>(ROSTER.map((u, i) => ({ ...u, status: i % 3 === 0 ? 'online' : i % 5 === 0 ? 'away' : 'offline' })));

/** My own presence, derived from whether the app is open and visible. */
const myStatus = writable<PresenceState>('online');

if (browser) {
	const update = () => {
		// safeGet: browsers that block site data throw on bare localStorage —
		// this module evaluates while the Shell first renders, so an unguarded
		// call here crashed the whole route as a 500 right after sign-in.
		const signedIn = Boolean(safeGet('local', 'sabify.session.v1') || document.body.dataset.sabifySession !== 'out');
		if (!signedIn) {
			myStatus.set('offline');
			return;
		}
		myStatus.set(document.visibilityState === 'visible' ? 'online' : 'away');
	};
	update();
	document.addEventListener('visibilitychange', update);
	window.addEventListener('focus', update);
	window.addEventListener('blur', update);
	// Community feel: a few players flip status every few seconds.
	setInterval(() => {
		roster.update((list) => {
			const next = [...list];
			const flips = 1 + Math.floor(Math.random() * 3);
			for (let i = 0; i < flips; i++) {
				const idx = Math.floor(Math.random() * next.length);
				const roll = Math.random();
				next[idx] = {
					...next[idx],
					status: roll < 0.45 ? 'online' : roll < 0.7 ? 'away' : 'offline'
				};
			}
			return next;
		});
	}, 7000);
}

export const myPresence = myStatus;

export const presenceList = derived([roster, myStatus], ([$roster, $mine]) => [
	{ id: 'me', name: 'You', avatar: '🦊', grade: 'Primary 5', status: $mine, isMe: true } as PresenceUser,
	...$roster
]);

export const onlineCount = derived(roster, ($r) => $r.filter((u) => u.status === 'online').length + 1);
export const awayCount = derived(roster, ($r) => $r.filter((u) => u.status === 'away').length);

/** Players currently online (green or amber) — the matchmaking pool. */
export const availablePlayers = derived(roster, ($r) => $r.filter((u) => u.status !== 'offline'));
