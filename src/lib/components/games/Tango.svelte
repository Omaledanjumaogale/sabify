<script lang="ts">
	import { Lightbulb, Play, RotateCcw, Timer } from '@lucide/svelte';
	import { getGame } from '$lib/data/games';
	import { dailyNumber, generateTango } from '$lib/data/daily';
	import { progress, recordGame } from '$lib/stores/progress';
	import { celebrate } from '$lib/utils';
	import { playTone } from '$lib/engine/sound';
	import GameTopBar from '$lib/components/games/GameTopBar.svelte';
	import GameResult from '$lib/components/games/GameResult.svelte';

	const game = getGame('tango')!;
	const number = dailyNumber();
	const daily = generateTango(number);

	/** 0 = empty, 1 = sun, 2 = moon */
	type Cell = { value: 0 | 1 | 2; given: boolean };

	let started = $state(false);
	let over = $state(false);
	let cells = $state<Cell[]>([]);
	let elapsed = $state(0);
	let score = $state(0);
	let xp = $state(0);
	let best = $derived($progress.gameBests['tango'] ?? 0);

	function violations(index: number): boolean {
		const value = cells[index].value;
		if (!value) return false;
		const r = Math.floor(index / 5), c = index % 5;
		// No three alike in a line.
		const line = (a: number, b: number, c2: number) => cells[a].value !== 0 && cells[a].value === cells[b].value && cells[b].value === cells[c2].value;
		if (c <= 2 && line(index, index + 1, index + 2)) return true;
		if (c >= 2 && line(index - 2, index - 1, index)) return true;
		if (r <= 2 && line(index, index + 5, index + 10)) return true;
		if (r >= 2 && line(index - 10, index - 5, index)) return true;
		// Constraint check against the daily clue set.
		for (const eq of daily.equals) {
			const right = eq % 5 < 4;
			const pair = right ? [eq, eq + 1] : [eq, eq + 5];
			const [a, b] = pair;
			const isPair = index === a || index === b;
			if (!isPair) continue;
			if (cells[a].value && cells[b].value && cells[a].value !== cells[b].value) return true;
		}
		for (const ne of daily.nequals) {
			const right = ne % 5 < 4;
			const pair = right ? [ne, ne + 1] : [ne, ne + 5];
			const [a, b] = pair;
			if (index !== a && index !== b) continue;
			if (cells[a].value && cells[b].value && cells[a].value === cells[b].value) return true;
		}
		return false;
	}

	function start() {
		started = true;
		over = false;
		elapsed = 0;
		score = 0;
		xp = 0;
		cells = new Array(25).fill(null).map((_, i) => {
			const sun = daily.solution[i];
			return { value: daily.givens.includes(i) ? (sun ? 1 : 2) : 0, given: daily.givens.includes(i) } as Cell;
		});
	}

	function tap(index: number) {
		if (!started || over || cells[index].given) return;
		const next = cells.slice();
		const cycle: Record<number, 0 | 1 | 2> = { 0: 1, 1: 2, 2: 0 };
		next[index] = { ...next[index], value: cycle[next[index].value] };
		cells = next;
		playTone('click');
		if (next.every((cell, i) => cell.value !== 0 && !violations(i)) && consistent()) finish();
	}

	/** Full consistency: every = / × pair in the clue set holds. */
	function consistent(): boolean {
		const ok = (pairs: number[], same: boolean) =>
			pairs.every((idx) => {
				const right = idx % 5 < 4;
				const [a, b] = right ? [idx, idx + 1] : [idx, idx + 5];
				return cells[a].value === 0 || cells[b].value === 0 || (same ? cells[a].value === cells[b].value : cells[a].value !== cells[b].value);
			});
		return ok(daily.equals, true) && ok(daily.nequals, false);
	}

	function finish() {
		over = true;
		started = false;
		score = Math.max(80, 1100 - elapsed * 5);
		xp = 100;
		recordGame('tango', score, xp, true);
		celebrate();
	}

	$effect(() => {
		if (!started || over) return;
		const t = setInterval(() => (elapsed += 1), 1000);
		return () => clearInterval(t);
	});
</script>

<svelte:head><title>Tango · Sabify Arcade</title></svelte:head>

<div class="space-y-3">
	<GameTopBar {game} {score} {best} status={started ? `${elapsed}s` : `Puzzle #${number}`} />

	<div class="overflow-hidden rounded-[2rem] border border-[#e3ddca] bg-gradient-to-br from-[#ffc53d] via-[#ffd98f] to-[#ff8f7a] p-4 shadow-soft sm:p-7">
		<div class="mx-auto max-w-md">
			{#if !started && !over}
				<div class="rounded-[1.75rem] border border-white/50 bg-white/90 p-6 text-center backdrop-blur">
					<span class="text-4xl">🌞</span>
					<h1 class="mt-2 display text-2xl font-semibold">Tango #{number}</h1>
					<p class="mt-1 text-xs text-slate">Balance suns and moons. <span class="font-mono font-bold">=</span> means match, <span class="font-mono font-bold">×</span> means differ.</p>
					<button class="btn btn-primary mt-4 w-full" onclick={start}><Play size={16} fill="currentColor" /> Start dancing</button>
				</div>
			{:else if over}
				<GameResult title="Perfect balance!" subtitle={`You finished #${number} in ${elapsed}s.`} {score} {xp} {best} stats={[{ label: 'Time', value: `${elapsed}s` }, { label: 'Clues', value: `${daily.equals.length + daily.nequals.length}` }]} onreplay={start} nextHref="/app/games/queens" />
			{:else}
				<div class="rounded-[1.75rem] border border-white/50 bg-white/90 p-4 backdrop-blur">
					<div class="flex items-center justify-between">
						<span class="pill bg-white/80 text-[0.6rem]">#{number} · today</span>
						<div class="flex items-center gap-1.5">
							<span class="pill text-[0.6rem]"><Timer size={11} /> {elapsed}s</span>
							<button class="btn btn-ghost btn-icon h-7 w-7" onclick={start} aria-label="Restart"><RotateCcw size={14} /></button>
						</div>
					</div>
					<div class="mx-auto mt-3 grid max-w-80 grid-cols-5 overflow-hidden rounded-xl border-2 border-[#3a3630] bg-white">
						{#each cells as cell, i}
							{@const r = Math.floor(i / 5)}
							{@const c = i % 5}
							{@const hasEqRight = daily.equals.includes(i) && c < 4}
							{@const hasEqDown = daily.equals.includes(i) && r < 4}
							{@const hasNeRight = daily.nequals.includes(i) && c < 4}
							{@const hasNeDown = daily.nequals.includes(i) && r < 4}
							<button
								class={`relative grid aspect-square place-items-center border-[0.5px] border-[#e5e0d1] text-xl transition ${cell.given ? 'bg-[#f7f5ec]' : 'bg-white'} ${cell.value && violations(i) ? 'bg-[#fff0ee] text-[#b42318]' : ''}`}
								class:border-r-2={c === 4}
								class:border-b-2={r === 4}
								onclick={() => tap(i)}
								aria-label={`Cell ${i + 1}`}
							>
								{#if cell.value === 1}<span>🌞</span>{:else if cell.value === 2}<span>🌙</span>{:else}<span class="text-slate/30">·</span>{/if}
								{#if hasEqRight}<span class="absolute -right-1.5 top-1/2 z-10 -translate-y-1/2 rounded-full bg-[#3a3630] px-1 text-[0.55rem] font-extrabold text-white">=</span>{/if}
								{#if hasNeRight}<span class="absolute -right-1.5 top-1/2 z-10 -translate-y-1/2 rounded-full bg-[#3a3630] px-1 text-[0.55rem] font-extrabold text-white">×</span>{/if}
								{#if hasEqDown}<span class="absolute -bottom-1.5 left-1/2 z-10 -translate-x-1/2 rounded-full bg-[#3a3630] px-1 text-[0.55rem] font-extrabold text-white">=</span>{/if}
								{#if hasNeDown}<span class="absolute -bottom-1.5 left-1/2 z-10 -translate-x-1/2 rounded-full bg-[#3a3630] px-1 text-[0.55rem] font-extrabold text-white">×</span>{/if}
							</button>
						{/each}
					</div>
					<div class="mt-3 flex items-center justify-center gap-3 text-[0.62rem] font-bold text-slate">
						<span><span class="mr-1 rounded-full bg-[#3a3630] px-1 text-white">=</span> neighbours match</span>
						<span><span class="mr-1 rounded-full bg-[#3a3630] px-1 text-white">×</span> neighbours differ</span>
						<span><Lightbulb size={11} /> no three alike</span>
					</div>
				</div>
			{/if}
		</div>
	</div>
</div>
