<script lang="ts">
	import Shell from '$lib/components/Shell.svelte';
	import PlanGate from '$lib/components/PlanGate.svelte';
	import type { Snippet } from 'svelte';
	import { addPlaySeconds, playSecondsToday } from '$lib/stores/social';
	import { checkPlaytimeAward } from '$lib/stores/awards';
	import { onMount } from 'svelte';
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import { session } from '$lib/stores/session';
	import { subscription } from '$lib/stores/subscription';
	import { planLocked, featureLabel, stashNext } from '$lib/access';

	let { children }: { children: Snippet } = $props();

	// Play-time tracking: every minute spent inside the learner app counts
	// towards the "most play time" leaderboard and the Marathoner award.
	onMount(() => {
		const timer = setInterval(() => {
			if (document.visibilityState !== 'visible') return;
			addPlaySeconds(30);
			checkPlaytimeAward(playSecondsToday());
		}, 30_000);
		return () => clearInterval(timer);
	});

	let path = $derived($page.url.pathname);
	let authed = $derived(Boolean($session.user));
	let locked = $derived(authed && planLocked(path, $subscription));
	let gateOpen = $state(false);

	// RBAC gate 1 — no account: any feature click from the landing page lands
	// here first and is redirected to credentials, keeping the deep link.
	$effect(() => {
		if (!authed) {
			const next = path + $page.url.search;
			stashNext(next);
			goto('/login?next=' + encodeURIComponent(next), { replaceState: true });
			return;
		}
	});

	// RBAC gate 2 — signed up but no active plan: fire the top-up popup when the
	// route is entered. Dismissing it reveals the locked panel instead of a fight.
	let seenPath = $state('');
	$effect(() => {
		if (locked) {
			if (seenPath !== path) {
				seenPath = path;
				gateOpen = true;
			}
		} else {
			seenPath = '';
			gateOpen = false;
		}
	});
</script>

<Shell role="learner">
	{#if !authed}
		<div class="flex min-h-[60vh] items-center justify-center p-6 text-sm font-bold text-slate">Redirecting to sign in…</div>
	{:else if locked}
		<PlanGate bind:open={gateOpen} feature={featureLabel(path)} />
	{:else}
		{@render children()}
	{/if}
</Shell>