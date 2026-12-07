<script lang="ts">
	import Shell from '$lib/components/Shell.svelte';
	import type { Snippet } from 'svelte';
	import { addPlaySeconds, playSecondsToday } from '$lib/stores/social';
	import { checkPlaytimeAward } from '$lib/stores/awards';
	import { onMount } from 'svelte';
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import { session } from '$lib/stores/session';
	import { stashNext } from '$lib/access';

	let { children }: { children: Snippet } = $props();

	// Play-time tracking feeds the leaderboard and the Marathoner award.
	onMount(() => {
		const timer = setInterval(() => {
			if (document.visibilityState !== 'visible') return;
			addPlaySeconds(30);
			checkPlaytimeAward(playSecondsToday());
		}, 30_000);
		return () => clearInterval(timer);
	});

	let path = $derived($page.url.pathname);
	let loading = $derived($session.status === 'loading');
	let authed = $derived(Boolean($session.user));

	// RBAC gate — no account: any deep link is preserved through credentials.
	$effect(() => {
		if (!loading && !authed) {
			const next = path + $page.url.search;
			stashNext(next);
			goto('/login?next=' + encodeURIComponent(next), { replaceState: true });
		}
	});
</script>

<Shell role="learner">
	{#if !authed}
		<div class="flex min-h-[60vh] items-center justify-center p-6 text-sm font-bold text-slate">Redirecting to sign in…</div>
	{:else}
		{@render children()}
	{/if}
</Shell>
