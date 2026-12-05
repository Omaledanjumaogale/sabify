/**
 * Safe localStorage/sessionStorage access.
 *
 * Some browsers block site data entirely (strict cookie settings, managed or
 * locked-down profiles, private-mode edge cases). In those browsers a bare
 * `localStorage.getItem()` throws SecurityError — and because stores call it
 * while their module is first evaluated, the throw happens during route-module
 * import, which SvelteKit reports as a 500 error page right after sign-in.
 * Every storage touch in the app goes through these helpers so a blocked
 * storage degrades to "no saved state" instead of crashing the page.
 */
import { browser } from '$app/environment';

export function safeGet(storage: 'local' | 'session', key: string): string | null {
	if (!browser) return null;
	try {
		return (storage === 'local' ? localStorage : sessionStorage).getItem(key);
	} catch {
		return null;
	}
}

export function safeSet(storage: 'local' | 'session', key: string, value: string): void {
	if (!browser) return;
	try {
		(storage === 'local' ? localStorage : sessionStorage).setItem(key, value);
	} catch {
		/* storage blocked or full — state simply is not persisted */
	}
}

export function safeRemove(storage: 'local' | 'session', key: string): void {
	if (!browser) return;
	try {
		(storage === 'local' ? localStorage : sessionStorage).removeItem(key);
	} catch {
		/* ignore */
	}
}
