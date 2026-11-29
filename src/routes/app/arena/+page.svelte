<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { Crown, Handshake, RefreshCw, Search, Swords, Timer, Trophy, Users, Zap } from '@lucide/svelte';
	import { games } from '$lib/data/games';
	import { allQuestions } from '$lib/data/curriculum';
	import {
		duel,
		duelHistory,
		duelPhase,
		multiplayer,
		pairUp,
		rematchSame,
		reportMyScore,
		cancelSearch
	} from '$lib/stores/multiplayer';
	import { availablePlayers, onlineCount } from '$lib/stores/presence';
	import { level, progress } from '$lib/stores/progress';
	import { duelStats } from '$lib/stores/awards';
	import Avatar from '$lib/components/Avatar.svelte';
	import PresenceDot from '$lib/components/PresenceDot.svelte';
	import SectionHeader from '$lib/components/SectionHeader.svelte';
	import Mascot from '$lib/components/Mascot.svelte';

	/* Sprint question bank ------------------------------------------------ */
	interface SprintQuestion {
		prompt: string;
		options: string[];
		answer: string;
	}

	function buildSprint(): SprintQuestion[] {
		const withOptions = allQuestions.filter((q) => (q.options?.length ?? 0) >= 3);
		const copy = [...withOptions];
		for (let i = copy.length - 1; i > 0; i--) {
			const j = Math.floor(Math.random() * (i + 1));
			[copy[i], copy[j]] = [copy[j], copy[i]];
		}
		return copy.slice(0, 60).map((q) => ({ prompt: q.prompt, options: q.options!, answer: q.answer }));
	}

	let sprintQuestions = $state<SprintQuestion[]>([]);
	let sprintIndex = $state(0);
	let sprintFeedback = $state<'none' | 'right' | 'wrong'>('none');

	function startSprintRound() {
		sprintQuestions = buildSprint();
		sprintIndex = 0;
		sprintFeedback = 'none';
	}

	function answerSprint(option: string) {
		if (!$duel || $duel.slug !== 'sprint' || $duel.status !== 'live') return;
		const question = sprintQuestions[sprintIndex];
		const correct = option === question.answer;
		sprintFeedback = correct ? 'right' : 'wrong';
		reportMyScore(Math.max(0, $duel.myScore + (correct ? 40 : -10)));
		setTimeout(() => {
			sprintFeedback = 'none';
			sprintIndex = (sprintIndex + 1) % sprintQuestions.length;
		}, 320);
	}

	/* Arena duel setup ---------------------------------------------------- */
	const urlGame = $derived((page.url.searchParams.get('game') || 'sprint') as string);
	let picked = $state('sprint');
	$effect(() => {
		picked = urlGame;
	});

	function pair() {
		startSprintRound();
		pairUp(picked);
	}

	// A ticking clock so the countdown and live scores re-render every 500ms.
	let now = $state(Date.now());
	$effect(() => {
		const timer = setInterval(() => (now = Date.now()), 500);
		return () => clearInterval(timer);
	});

	function secondsLeft(endsAt: number) {
		return Math.max(0, Math.ceil((endsAt - now) / 1000));
	}

	/* Solo score compare --------------------------------------------------- */
	const compareGames = $derived(games.slice(0, 6));
	function rivalBest(gameSlug: string, rivalId: string): number {
		// Deterministic simulated rival bests so comparisons feel stable.
		let h = 0;
		for (const c of `${gameSlug}:${rivalId}`) h = (h * 31 + c.charCodeAt(0)) % 100000;
		return 120 + (h % 900);
	}

	onMount(() => {
		startSprintRound();
	});
</script>

<svelte:head><title>Pair &amp; Play · Sabify Arena</title></svelte:head>

<div class="space-y-5">
	<div class="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#1d1052] via-[#3b1f7a] to-[#7c3aed] p-5 text-white sm:p-7">
		<div class="pointer-events-none absolute -right-16 -top-20 h-72 w-72 rounded-full bg-[#c9f26b]/20 blur-3xl"></div>
		<div class="relative flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
			<div>
				<p class="eyebrow !text-lime">Pair &amp; Play</p>
				<h1 class="mt-2 display text-3xl font-semibold sm:text-4xl">Two players. One crown.</h1>
				<p class="mt-2 max-w-xl text-sm leading-relaxed text-white/60">Get paired with another Sabify player, play the same game at the same time and watch both scores tick live. Highest score wins the duel.</p>
			</div>
			<div class="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.06] p-3.5 backdrop-blur">
				<Users size={22} class="text-lime" />
				<div>
					<p class="display text-xl font-semibold">{($onlineCount + 240).toLocaleString()}</p>
					<p class="text-[0.6rem] font-bold text-white/50">players online now</p>
				</div>
			</div>
		</div>
		<div class="relative mt-4 flex flex-wrap items-center gap-3 text-[0.65rem] font-bold">
			<span class="flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1"><PresenceDot status="online" size={8} /> Online in app</span>
			<span class="flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1"><PresenceDot status="away" size={8} /> App minimised</span>
			<span class="flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1"><PresenceDot status="offline" size={8} /> Not online</span>
		</div>
	</div>

	{#if $duelPhase === 'searching'}
		<div class="card p-6 text-center sm:p-8">
			<Mascot size={90} expression="happy" float />
			<p class="display mt-2 text-xl font-semibold">Finding your rival…</p>
			<p class="mt-1 text-[0.72rem] text-slate">Scanning the live Arena for a player on {picked === 'sprint' ? 'Arena Sprint' : games.find((g) => g.slug === picked)?.name}.</p>
			<div class="mx-auto mt-4 h-2.5 w-full max-w-sm overflow-hidden rounded-full bg-[#eee9dc]">
				<div class="h-full rounded-full bg-gradient-to-r from-[#59c8f5] to-[#7c3aed] transition-all" style={`width:${$multiplayer.searchProgress}%`}></div>
			</div>
			<div class="mt-5 flex flex-wrap items-center justify-center gap-2">
				{#each $availablePlayers.slice(0, 6) as player}
					<span class="flex items-center gap-1.5 rounded-full border border-[#eee9dc] bg-[#faf8f0] px-2.5 py-1 text-[0.66rem] font-bold">
						<PresenceDot status={player.status} size={8} /> {player.avatar} {player.name.split(' ')[0]}
					</span>
				{/each}
			</div>
			<button class="btn btn-ghost btn-sm mt-5" onclick={cancelSearch}>Cancel</button>
		</div>
	{:else if $duel && ($duelPhase === 'live' || ($duelPhase === 'done' && $duel.status !== 'live'))}
		{@const d = $duel}
		{@const live = d.status === 'live'}
		{@const left = live ? secondsLeft(d.endsAt) : 0}
		<div class="overflow-hidden rounded-[2rem] border border-[#e3ddca] bg-white shadow-soft">
			<div class="flex items-center justify-between border-b border-[#eee9dc] px-4 py-3 sm:px-6">
				<div class="flex items-center gap-2">
					<span class="text-2xl">{d.gameEmoji}</span>
					<div>
						<p class="text-sm font-extrabold">Duel — {d.gameName}</p>
						<p class="text-[0.6rem] font-bold text-slate">{live ? `Round ends in ${left}s` : 'Round finished'}</p>
					</div>
				</div>
				{#if live}
					<span class="flex items-center gap-1.5 pill bg-lime text-[0.6rem] text-ink"><span class="relative flex h-2 w-2"><span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#0b6b45] opacity-60"></span><span class="relative inline-flex h-2 w-2 rounded-full bg-[#0b6b45]"></span></span> LIVE</span>
				{:else}
					<span class="pill text-[0.6rem] {d.status === 'won' ? 'bg-lime text-ink' : d.status === 'draw' ? 'bg-[#fff4d2] text-[#7a4f00]' : 'bg-[#ffe4de] text-[#a23c17]'}">{d.status === 'won' ? '🏆 You win!' : d.status === 'draw' ? '🤝 Draw' : '😤 Lost'}</span>
				{/if}
			</div>

			<div class="grid grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 py-6 sm:px-8">
				<div class="text-center">
					<Avatar emoji={d.opponent.avatar} size={56} ring={false} />
					<p class="mt-1.5 truncate text-[0.78rem] font-extrabold">{d.opponent.name.split(' ')[0]}</p>
					<p class="text-[0.58rem] font-bold text-slate">{d.opponent.grade}</p>
				</div>
				<div class="text-center">
					<p class="text-[0.58rem] font-extrabold uppercase tracking-wider text-slate">vs</p>
					{#if live}
						<Timer size={18} class="mx-auto mt-1 text-slate" />
						<p class="display text-lg font-semibold">{left}s</p>
					{:else}
						<Crown size={18} class={`mx-auto mt-1 ${d.status === 'won' ? 'text-[#a27000]' : 'text-slate'}`} />
					{/if}
				</div>
				<div class="text-center">
					<Avatar emoji="🦊" size={56} ring ringClass="ring-lime" />
					<p class="mt-1.5 text-[0.78rem] font-extrabold">You</p>
					<p class="text-[0.58rem] font-bold text-slate">Lvl {$level}</p>
				</div>
			</div>

			<div class="grid grid-cols-2 gap-3 px-4 pb-5 sm:px-8">
				<div class="rounded-2xl bg-[#f7f5ec] p-4 text-center">
					<p class="text-[0.58rem] font-extrabold uppercase tracking-wider text-slate">{d.opponent.name.split(' ')[0]}'s score</p>
					<p class="display mt-1 text-4xl font-semibold">{d.oppScore.toLocaleString()}</p>
				</div>
				<div class="rounded-2xl bg-[#0b2b1f] p-4 text-center text-white">
					<p class="text-[0.58rem] font-extrabold uppercase tracking-wider text-white/50">Your score</p>
					<p class="display mt-1 text-4xl font-semibold text-lime">{d.myScore.toLocaleString()}</p>
				</div>
			</div>

			{#if live && d.slug === 'sprint'}
				<div class="border-t border-[#eee9dc] bg-[#faf8f0] px-4 py-5 sm:px-8">
					<p class="text-[0.6rem] font-extrabold uppercase tracking-wider text-slate">Sprint question {sprintIndex + 1}</p>
					<p class="mt-1 text-sm font-bold">{sprintQuestions[sprintIndex]?.prompt}</p>
					<div class="mt-3 grid gap-2 sm:grid-cols-2">
						{#each sprintQuestions[sprintIndex]?.options ?? [] as option}
							<button class="btn btn-ghost btn-sm justify-start text-left" onclick={() => answerSprint(option)}>{option}</button>
						{/each}
					</div>
					{#if sprintFeedback !== 'none'}
						<p class={`mt-2 text-[0.7rem] font-extrabold ${sprintFeedback === 'right' ? 'text-[#0b6b45]' : 'text-[#a23c17]'}`}>{sprintFeedback === 'right' ? '+40 — correct!' : '−10 — wrong, keep going!'}</p>
					{/if}
				</div>
			{:else if live}
				<div class="border-t border-[#eee9dc] bg-[#faf8f0] px-4 py-5 sm:px-8">
					<p class="text-[0.72rem] font-bold text-slate">Your round is running in <a class="text-[#0b6b45] underline" href="/app/games/{d.slug}">{d.gameName}</a>. Finish your round — your score is reported here the moment you finish, then both scores settle.</p>
					<a href="/app/games/{d.slug}" class="btn btn-primary btn-sm mt-3"><Swords size={14} /> Open {d.gameName}</a>
				</div>
			{:else}
				<div class="flex flex-wrap justify-center gap-2 border-t border-[#eee9dc] bg-[#faf8f0] px-4 py-5">
					<button class="btn btn-primary btn-sm" onclick={() => { startSprintRound(); rematchSame(); }}><RefreshCw size={14} /> Rematch {d.opponent.name.split(' ')[0]}</button>
					<button class="btn btn-ghost btn-sm" onclick={pair}><Search size={14} /> Pair a new player</button>
					<a href="/app/leaderboard" class="btn btn-ghost btn-sm"><Trophy size={14} /> Leaderboard</a>
				</div>
			{/if}
		</div>
	{:else}
		<div class="card p-6 text-center sm:p-8">
			<Mascot size={100} expression="cheer" float />
			<h2 class="display mt-2 text-2xl font-semibold">Ready to get paired?</h2>
			<p class="mx-auto mt-1 max-w-md text-[0.78rem] text-slate">Pick the Arena Sprint for a rapid-fire mixed round, or duel any arcade game — you and your rival play at the same time and the higher score takes it.</p>
			<div class="mx-auto mt-4 grid max-w-md gap-2 sm:grid-cols-2">
				<button class={`btn ${picked === 'sprint' ? 'btn-primary' : 'btn-ghost'}`} onclick={() => (picked = 'sprint')}><Zap size={15} /> Arena Sprint · 60s</button>
				<button class={`btn ${picked !== 'sprint' ? 'btn-primary' : 'btn-ghost'}`} onclick={() => (picked = 'quiz-arena')}><Swords size={15} /> Duel an arcade game</button>
			</div>
			{#if picked !== 'sprint'}
				<div class="mx-auto mt-3 grid max-w-2xl grid-cols-2 gap-1.5 sm:grid-cols-4">
					{#each games.slice(0, 8) as game}
						<button class={`rounded-xl border px-2 py-2 text-[0.66rem] font-extrabold ${picked === game.slug ? 'border-[#7c3aed] bg-[#f3efff] text-[#4c1d95]' : 'border-[#eee9dc] bg-white'}`} onclick={() => (picked = game.slug)}>
							<span class="mr-1">{game.emoji}</span>{game.name}
						</button>
					{/each}
				</div>
			{/if}
			<button class="btn btn-primary mt-5 w-full max-w-sm" onclick={pair}><Handshake size={16} /> Pair me with a player</button>
			{#if $duelStats.wins > 0}
				<p class="mt-3 text-[0.66rem] font-bold text-slate">🤝 {$duelStats.wins} duel wins · {$duelStats.opponents} rivals faced</p>
			{/if}
		</div>
	{/if}

	{#if $duelHistory.length}
		<SectionHeader title="Your recent duels" subtitle="Rematch anyone from your last rounds." />
		<div class="card divide-y divide-[#f4f1e6]">
			{#each $duelHistory.slice(0, 6) as h}
				<div class="flex items-center gap-3 px-4 py-3">
					<Avatar emoji={h.opponent.avatar} size={36} ring={false} />
					<div class="min-w-0 flex-1">
						<p class="truncate text-[0.78rem] font-extrabold">{h.gameName} vs {h.opponent.name}</p>
						<p class="text-[0.6rem] font-bold text-slate">{h.myScore.toLocaleString()} – {h.oppScore.toLocaleString()} · {new Date(h.at).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })}</p>
					</div>
					<span class="pill text-[0.6rem] {h.result === 'won' ? 'bg-lime text-ink' : h.result === 'draw' ? 'bg-[#fff4d2] text-[#7a4f00]' : 'bg-[#ffe4de] text-[#a23c17]'}">{h.result === 'won' ? 'Win' : h.result === 'draw' ? 'Draw' : 'Loss'}</span>
					<button class="btn btn-ghost btn-sm" onclick={() => { startSprintRound(); rematchSame(); }}>Rematch</button>
				</div>
			{/each}
		</div>
	{/if}

	<SectionHeader title="Solo scoreboard" subtitle="Play any game on your own, then compare scores with the players you've met." />
	<div class="card overflow-x-auto">
		<table class="w-full text-left text-[0.72rem]">
			<thead class="text-[0.58rem] uppercase tracking-wider text-slate">
				<tr class="border-b border-[#eee9dc]">
					<th class="px-4 py-2.5">Game</th>
					<th class="px-4 py-2.5">Your best</th>
					<th class="px-4 py-2.5">Rival to beat</th>
					<th class="px-4 py-2.5"></th>
				</tr>
			</thead>
			<tbody>
				{#each compareGames as game}
					{@const rival = $availablePlayers[0]}
					{@const rivalScore = rival ? rivalBest(game.slug, rival.id) : 0}
					{@const mine = $progress.gameBests[game.slug] ?? 0}
					<tr class="border-b border-[#f4f1e6]">
						<td class="px-4 py-2.5 font-extrabold">{game.emoji} {game.name}</td>
						<td class="px-4 py-2.5 font-bold">{mine.toLocaleString()}</td>
						<td class="px-4 py-2.5 font-bold">{rival.avatar} {rival?.name.split(' ')[0] ?? '—'} · {rivalScore.toLocaleString()}</td>
						<td class="px-4 py-2.5 text-right">
							<a href="/app/games/{game.slug}" class="btn btn-ghost btn-sm">Beat it</a>
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</div>
