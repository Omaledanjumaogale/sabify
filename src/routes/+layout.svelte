<script lang="ts">
	import '../app.css';
	import ToastHost from '$lib/components/ToastHost.svelte';
	import Confetti from '$lib/components/Confetti.svelte';
	import { onMount, type Snippet } from 'svelte';
	import { page } from '$app/stores';
	import { initBackendSync } from '$lib/backend/sync';
import { safeGet, safeSet } from '$lib/engine/safeStorage';
	import { captureReferralFromUrl, attachPendingReferral, startDownlineEngine, ensureEwinId, startTeacherEarningsEngine } from '$lib/stores/wallet';
	import { refreshSession, session } from '$lib/stores/session';

	let { children }: { children: Snippet } = $props();

	onMount(() => {
		// The signed cookie is the source of truth; cached identity only paints fast.
		void refreshSession();
		initBackendSync();
		// E-WIN referral tracking: capture ?ref= from any entry link, attach it
		// to the account once one exists, and keep the wallet engine ticking.
		captureReferralFromUrl(window.location.search);
		attachPendingReferral();
		startDownlineEngine();
		// Offline PWA: cache the app shell + immutable assets so lessons, games
		// and the wallet still open with no data (see static/sw.js).
		if ('serviceWorker' in navigator && location.protocol === 'https:') {
			navigator.serviceWorker.register('/sw.js').catch(() => {
				/* offline support is best-effort */
			});
		}
		// Survive a mid-session deploy: a tab opened on an older build lazy-loads
		// route chunks whose hashes no longer exist. One automatic reload picks up
		// the current build instead of dropping the user on a 500 error page.
		window.addEventListener('error', (event) => {
			const message = String((event as ErrorEvent).message ?? '');
			const failedChunk = message.includes('error loading dynamically imported module') || message.includes('Importing a module script failed');
			if (!failedChunk) return;
			if (safeGet('session', 'sabify.chunk-reload')) return;
			safeSet('session', 'sabify.chunk-reload', String(Date.now()));
			location.reload();
		});
	});

	// A fresh ?ref= can arrive while navigating (shared WhatsApp links etc.).
	$effect(() => {
		const url = $page.url;
		captureReferralFromUrl(url.search);
	});

	// As soon as an account exists, stamp its unique E-WIN ID and attach any
	// remembered referrer so the 25% chain starts from the first payment.
	// Teachers also get their class code + the teaching-earnings engine
	// (25% of every subscription their learners pay).
	$effect(() => {
		if ($session.user) {
			ensureEwinId();
			attachPendingReferral();
			startTeacherEarningsEngine();
		}
	});
</script>

<svelte:head>
	<title>Sabify — Learn it. Play it. Own it.</title>
</svelte:head>

<ToastHost />
<Confetti />
{@render children()}
