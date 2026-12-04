<script lang="ts">
	import '../app.css';
	import ToastHost from '$lib/components/ToastHost.svelte';
	import Confetti from '$lib/components/Confetti.svelte';
	import { onMount, type Snippet } from 'svelte';
	import { page } from '$app/stores';
	import { initBackendSync } from '$lib/backend/sync';
	import { captureReferralFromUrl, attachPendingReferral, startDownlineEngine, ensureEwinId } from '$lib/stores/wallet';
	import { session } from '$lib/stores/session';

	let { children }: { children: Snippet } = $props();

	onMount(() => {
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
	});

	// A fresh ?ref= can arrive while navigating (shared WhatsApp links etc.).
	$effect(() => {
		const url = $page.url;
		captureReferralFromUrl(url.search);
	});

	// As soon as an account exists, stamp its unique E-WIN ID and attach any
	// remembered referrer so the 25% chain starts from the first payment.
	$effect(() => {
		if ($session.user) {
			ensureEwinId();
			attachPendingReferral();
		}
	});
</script>

<svelte:head>
	<title>Sabify — Learn it. Play it. Own it.</title>
</svelte:head>

<ToastHost />
<Confetti />
{@render children()}
