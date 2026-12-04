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

const VERSION = 'sabify-v3';
const SHELL_CACHE = `${VERSION}-shell`;
const ASSET_CACHE = `${VERSION}-assets`;

const SHELL_ASSETS = [
	'/',
	'/index.html',
	'/manifest.webmanifest',
	'/icon.svg',
	'/icons/icon-192.png',
	'/icons/icon-512.png',
	'/og-cover.png',
	'/offline.html'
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
				try {
					const fresh = await fetch(request);
					const cache = await caches.open(SHELL_CACHE);
					cache.put('/index.html', fresh.clone());
					return fresh;
				} catch {
					const cache = await caches.open(SHELL_CACHE);
					return (
						(await cache.match('/index.html')) ??
						(await cache.match('/offline.html')) ??
						Response.error()
					);
				}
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
					return fresh;
				} catch {
					return Response.error();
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
