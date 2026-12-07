<script lang="ts">
	import { Play, RotateCcw, Timer } from '@lucide/svelte';
	import { getGame } from '$lib/data/games';
	import { dailyNumber, generateQueens } from '$lib/data/daily';
	import { progress, recordGame } from '$lib/stores/progress';
	import { celebrate } from '$lib/utils';
	import { playTone } from '$lib/engine/sound';
	import GameTopBar from '$lib/components/games/GameTopBar.svelte';
	import GameResult from '$lib/components/games/GameResult.svelte';

	const game = getGame('queens')!;
	const number = dailyNumber();
	const daily = generateQueens(number);
	const REGION_COLORS = ['#7c6cf6', '#59c8f5', '#a7ed9a', '#ffc53d', '#ff8f7a'];

	type Mark = 'empty' | 'queen' | 'x';

	let started = $state(false);
	let over = $state(false);
	let marks = $state<Mark[]>([]);
	let elapsed = $state(0);
	let score = $state(0);
	let xp = $state(0);
	let best = $derived($progress.gameBests['queens'] ?? 0);

	function threatening(a: number, b: number): boolean {
		const r1 = Math.floor(a / 5), c1 = a % 5;
		const r2 = Math.floor(b / 5), c2 = b % 5;
		return Math.abs(r1 - r2) <= 1 && Math.abs(c1 - c2) <= 1;
	}

	function conflicts(index: number): boolean {
		if (marks[index] !== 'queen') return false;
		const r = Math.floor(index / 5), c = index % 5;
		let inRow = 0, inCol = 0, inRegion = 0;
		for (let i = 0; i < 25; i++) {
			if (marks[i] !== 'queen') continue;
			if (Math.floor(i / 5) === r) inRow++;
			if (i % 5 === c) inCol++;
			if (daily.regions[i] === daily.regions[index]) inRegion++;
			if (i !== index && threatening(i, index)) return true;
		}
		return inRow > 1 || inCol > 1 || inRegion > 1;
	}

	function won(): boolean {
		const queens = marks.map((m, i) => (m === 'queen' ? i : -1)).filter((i) => i >= 0);
		if (queens.length !== 5) return false;
		const rows = new Set(queens.map((q) => Math.floor(q / 5)));
		const cols = new Set(queens.map((q) => q % 5));
		const regions = new Set(queens.map((q) => daily.regions[q]));
		return rows.size === 5 && cols.size === 5 && regions.size === 5 && queens.every((q) => !queens.some((o) => o !== q && threatening(o, q)));
	}

	function start() {
		started = true;
		over = false;
		elapsed = 0;
		score = 0;
		xp = 0;
		marks = new Array(25).fill('empty');
	}

	function tap(index: number) {
		if (!started || over) return;
		const next = marks.slice();
		next[index] = next[index] === 'empty' ? 'queen' : next[index] === 'queen' ? 'x' : 'empty';
		marks = next;
		playTone(next[index] === 'queen' ? 'correct' : 'click');
		if (won()) finish();
	}

	function finish() {
		over = true;
		started = false;
		score = Math.max(100, 1400 - elapsed * 5);
		xp = 120;
		recordGame('queens', score, xp, true);
		celebrate();
	}

	$effect(() => {
		if (!started || over) return;
		const t = setInterval(() => (elapsed += 1), 1000);
		return () => clearInterval(t);
	});
</script>

<svelte:head><title>Queens · Sabify Arcade</title></svelte:head>

<div class="space-y-3">
	<GameTopBar {game} {score} {best} status={started ? `${marks.filter((m) => m === 'queen').length}/5 queens · ${elapsed}s` : `Puzzle #${number}`} />

	<div class="overflow-hidden rounded-[2rem] border border-[#e3ddca] bg-gradient-to-br from-[#7c6cf6] via-[#59c8f5] to-[#a7ed9a] p-4 shadow-soft sm:p-7">
		<div class="mx-auto max-w-md">
			{#if !started && !over}
				<div class="rounded-[1.75rem] border border-white/50 bg-white/90 p-6 text-center backdrop-blur">
					<span class="text-4xl">👑</span>
					<h1 class="mt-2 display text-2xl font-semibold">Queens #{number}</h1>
					<p class="mt-1 text-xs text-slate">One queen per row, column and colour. They may never touch.</p>
					<button class="btn btn-primary mt-4 w-full" onclick={start}><Play size={16} fill="currentColor" /> Take the throne</button>
				</div>
			{:else if over}
				<GameResult title="All hail the solver!" subtitle={`You crowned 5 queens in ${elapsed}s.`} {score} {xp} {best} stats={[{ label: 'Time', value: `${elapsed}s` }, { label: 'Regions', value: '5' }]} onreplay={start} nextHref="/app/games/crossclimb" />
			{:else}
				<div class="rounded-[1.75rem] border border-white/50 bg-white/90 p-4 backdrop-blur">
					<div class="flex items-center justify-between">
						<span class="pill bg-white/80 text-[0.8rem]">#{number} · today</span>
						<div class="flex items-center gap-1.5">
							<span class="pill text-[0.8rem]"><Timer size={11} /> {elapsed}s</span>
							<button class="btn btn-ghost btn-icon h-7 w-7" onclick={start} aria-label="Restart"><RotateCcw size={14} /></button>
						</div>
					</div>
					<div class="mx-auto mt-3 grid max-w-80 grid-cols-5 overflow-hidden rounded-xl border-2 border-[#3a3630] bg-white">
						{#each marks as mark, i}
							{@const r = Math.floor(i / 5)}
							{@const c = i % 5}
							<button
								class={`grid aspect-square place-items-center border-[0.5px] border-white/60 text-lg transition ${mark === 'x' ? 'opacity-90' : ''} ${conflicts(i) ? 'ring-2 ring-inset ring-[#b42318]' : ''}`}
								class:border-r-2={c === 4}
								class:border-b-2={r === 4}
								style={`background:${REGION_COLORS[daily.regions[i]]}`}
								onclick={() => tap(i)}
								aria-label={`Cell ${i + 1}${mark === 'queen' ? ', queen' : mark === 'x' ? ', marked' : ''}`}
							>
								{#if mark === 'queen'}<span class="drop-shadow">👑</span>{:else if mark === 'x'}<span class="font-extrabold text-[#3a3630]/70">×</span>{/if}
							</button>
						{/each}
					</div>
					<div class="mt-3 flex flex-wrap items-center justify-center gap-2">
						{#each REGION_COLORS as color, id}
							<span class="flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[0.75rem] font-bold text-slate"><span class="h-2.5 w-2.5 rounded-sm" style={`background:${color}`}></span> region {id + 1}</span>
						{/each}
					</div>
					<p class="mt-2 text-center text-[0.8rem] text-slate">Tap once = 👑 queen · twice = ✕ blocked · third tap clears.</p>
				</div>
			{/if}
		</div>
	</div>
</div>
