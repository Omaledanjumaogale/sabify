<script lang="ts">
	import Shell from '$lib/components/Shell.svelte';
	import type { Snippet } from 'svelte';
	import { addPlaySeconds, playSecondsToday } from '$lib/stores/social';
	import { checkPlaytimeAward } from '$lib/stores/awards';
	import { onMount } from 'svelte';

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
</script>

<Shell role="learner">
	{@render children()}
</Shell>
