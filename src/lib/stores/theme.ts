import { browser } from '$app/environment';
import { writable } from 'svelte/store';

/**
 * Dark/light theme across the whole application.
 *
 * - The initial class is applied by an inline script in app.html BEFORE
 *   hydration, so there is never a light-flash on dark users.
 * - First visit follows the OS preference; after the user toggles, their
 *   explicit choice wins and is remembered.
 */

export type ThemeChoice = 'light' | 'dark';

const KEY = 'sabify.theme';

function initial(): ThemeChoice {
	if (!browser) return 'light';
	try {
		const saved = localStorage.getItem(KEY);
		if (saved === 'light' || saved === 'dark') return saved;
	} catch {
		/* ignore */
	}
	return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export const theme = writable<ThemeChoice>(initial());

if (browser) {
	theme.subscribe((value) => {
		const root = document.documentElement;
		root.classList.toggle('dark', value === 'dark');
		root.style.colorScheme = value;
		try {
			localStorage.setItem(KEY, value);
		} catch {
			/* ignore */
		}
		const meta = document.querySelector('meta[name="theme-color"]');
		if (meta) meta.setAttribute('content', value === 'dark' ? '#0c1712' : '#0b2b1f');
	});
}

export function toggleTheme() {
	theme.update((t) => (t === 'dark' ? 'light' : 'dark'));
}
