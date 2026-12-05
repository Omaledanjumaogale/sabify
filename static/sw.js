/* Sabify service worker — offline-first for the learning universe.
 *
 * Strategy:
 *  - Navigations: network-first; fall back to the cached SPA shell so the
 *    whole app (lessons, games, wallet) still opens with no data.
 *  - Immutable build assets (/​_app/*) and fonts: cache-first, they never
 *    change for a given build hash.
 *  - /api/*: always the network — never cached, so auth, tutor and payment
 *    actions stay live. Offline API calls fail fast with a JSON error the
 *    UI can toast, instead of hanging.
 *  - Old caches are purged on activate; the shell is refreshed in the
 *    background so the next visit is up to date.
 */

const VERSION = 'sabify-v4';
const SHELL_CACHE = `${VERSION}-shell`;
const ASSET_CACHE = `${VERSION}-assets`;

// Only URLs that exist on the origin. /index.html and /offline.html are
// omitted on purpose: Cloudflare Pages answers them with a 308 redirect to
// '/' and '/offline', and addAll() treats non-OK responses as a failed
// install. The SPA shell lives at '/' — that is what we cache and match.
const SHELL_ASSETS = [
	'/',
	'/manifest.webmanifest',
	'/icon.svg',
	'/icons/icon-192.png',
	'/icons/icon-512.png',
	'/og-cover.png'
];

self.addEventListener('install', (event) => {
	event.waitUntil(
		caches
			.open(SHELL_CACHE)
			.then((cache) => cache.addAll(SHELL_ASSETS))
			.then(() => self.skipWaiting())
	);
});

self.addEventListener('activate', (event) => {
	event.waitUntil(
		(async () => {
			const names = await caches.keys();
			await Promise.all(
				names.filter((n) => !n.startsWith(VERSION)).map((n) => caches.delete(n))
			);
			await self.clients.claim();
		})()
	);
});

function isImmutableAsset(url) {
	return (
		url.pathname.startsWith('/_app/') ||
		url.pathname.startsWith('/fonts/') ||
		url.pathname === '/icon.svg' ||
		url.pathname === '/og.svg' ||
		/\.(woff2?|css|js|png|webp|svg|jpg)$/.test(url.pathname)
	);
}

self.addEventListener('fetch', (event) => {
	const request = event.request;
	if (request.method !== 'GET') return;

	const url = new URL(request.url);
	if (url.origin !== location.origin) return;

	// Never cache or intercept the protected backend path.
	if (url.pathname.startsWith('/api/')) return;

	// Page navigations: network first, cached shell when offline.
	if (request.mode === 'navigate') {
		event.respondWith(
			(async () => {
				let fresh = null;
				try {
					fresh = await fetch(request);
				} catch {
					/* offline / flaky network — fall through to the cached shell */
				}
				if (fresh && fresh.ok) {
					// Refresh the cached shell in the background. This must never
					// mask the network response: a cache failure (quota, storage
					// blocked) used to drop the user onto the stale shell.
					caches
						.open(SHELL_CACHE)
						.then((cache) => cache.put('/', fresh.clone()))
						.catch(() => undefined);
					return fresh;
				}
				const cache = await caches.open(SHELL_CACHE);
				return (
					(await cache.match('/')) ??
					(await cache.match('/offline.html')) ??
					(await cache.match('/offline')) ??
					Response.error()
				);
			})()
		);
		return;
	}

	// Immutable build assets: cache-first.
	if (isImmutableAsset(url)) {
		event.respondWith(
			(async () => {
				const cache = await caches.open(ASSET_CACHE);
				const hit = await cache.match(request);
				if (hit) return hit;
				try {
					const fresh = await fetch(request);
					if (fresh.ok) cache.put(request, fresh.clone());
					// A 404/failed asset (e.g. a chunk hash that belongs to a newer
					// build than this tab) falls back to the cached copy so a
					// mid-deploy tab still boots instead of erroring.
					return fresh.ok ? fresh : ((await cache.match(request)) ?? fresh);
				} catch {
					const hit = await cache.match(request);
					return hit ?? Response.error();
				}
			})()
		);
	}
});

// Allows the page to ask the SW to refresh the shell in the background.
self.addEventListener('message', (event) => {
	if (event.data === 'sabify:refresh-shell') {
		event.waitUntil(
			(async () => {
				try {
					const fresh = await fetch('/index.html', { cache: 'no-store' });
					const cache = await caches.open(SHELL_CACHE);
					await cache.put('/index.html', fresh);
				} catch {
					/* offline — keep the current shell */
				}
			})()
		);
	}
});
