<script lang="ts">
	import { Swords, Users } from '@lucide/svelte';
	import { games } from '$lib/data/games';
	import { onlineCount } from '$lib/stores/presence';

	const arenaGames = games.filter((g) => g.featured);
</script>

<svelte:head><title>Arena · Sabify</title></svelte:head>

<div class="space-y-5">
	<div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
		<div>
			<p class="eyebrow">Pair & play</p>
			<h1 class="mt-1 display text-2xl font-semibold sm:text-3xl">The Arena</h1>
			<p class="mt-1 text-sm text-slate">Head-to-head duels open when realtime matchmaking goes live.</p>
		</div>
		<span class="pill text-[0.7rem]"><Users size={12} /> {$onlineCount} online</span>
	</div>

	<div class="card flex flex-col items-center px-5 py-12 text-center">
		<span class="grid h-16 w-16 place-items-center rounded-full bg-[#f0edff] text-3xl">⚔️</span>
		<h2 class="mt-3 display text-xl font-semibold">Matchmaking isn't live yet</h2>
		<p class="mt-1 max-w-md text-sm leading-relaxed text-slate">Duels need a realtime backend so two real players share one round. Until then there is no simulated opponent and no invented bot score — play any game solo from the arcade.</p>
		<a href="/app/games" class="btn btn-primary btn-sm mt-4">Open the arcade</a>
	</div>

	<div class="card p-5">
		<div class="flex items-center gap-2"><Swords size={17} class="text-forest" /><h2 class="display text-base font-semibold">Games ready for duels</h2></div>
		<div class="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
			{#each arenaGames as g}
				<a href={`/app/games/${g.slug}`} class="flex items-center gap-2 rounded-xl border border-[#eee9dc] px-3 py-2 text-[0.82rem] transition hover:bg-[#fafcf5]">
					<span class="text-lg">{g.emoji}</span>
					<span class="font-extrabold">{g.name}</span>
				</a>
			{/each}
		</div>
	</div>
</div>
