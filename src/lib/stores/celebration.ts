import { writable } from 'svelte/store';

export interface Celebration {
	score: number;
	label: string;
	/** Award names to show under the score, e.g. "Gold medal · Chess 3D". */
	awards: string[];
	prize?: string;
	/** When the celebration started (ms). */
	at: number;
}

export const celebration = writable<Celebration | null>(null);

let clearTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * Full-screen winner moment: confetti falls across the whole screen for
 * 3 seconds with the winning score, awards and prizes on show.
 */
export function celebrateWin(score: number, label: string, awards: string[] = [], prize?: string) {
	if (typeof window === 'undefined') return;
	celebration.set({ score, label, awards, prize, at: Date.now() });
	if (clearTimer) clearTimeout(clearTimer);
	clearTimer = setTimeout(() => celebration.set(null), 3000);
}
