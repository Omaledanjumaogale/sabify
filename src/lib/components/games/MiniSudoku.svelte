<script lang="ts">
	import { Eraser, Lightbulb, Play, RotateCcw, Timer } from '@lucide/svelte';
	import { getGame } from '$lib/data/games';
	import { dailyNumber, generateSudoku } from '$lib/data/daily';
	import { progress, recordGame } from '$lib/stores/progress';
	import { celebrate } from '$lib/utils';
	import { playTone } from '$lib/engine/sound';
	import GameTopBar from '$lib/components/games/GameTopBar.svelte';
	import GameResult from '$lib/components/games/GameResult.svelte';

	const game = getGame('mini-sudoku')!;
	const number = dailyNumber();
	const seedPuzzle = generateSudoku(number);

	type Cell = { value: 0 | 1 | 2 | 3 | 4; given: boolean };

	let started = $state(false);
	let over = $state(false);
	let cells = $state<Cell[]>([]);
	let selected = $state(-1);
	let elapsed = $state(0);
	let mistakes = $state(0);
	let hints = $state(0);
	let score = $state(0);
	let xp = $state(0);
	let best = $derived($progress.gameBests['mini-sudoku'] ?? 0);

	function conflicts(index: number): boolean {
		const value = cells[index].value;
		if (!value) return false;
		const r = Math.floor(index / 4), c = index % 4;
		for (let i = 0; i < 16; i++) {
			if (i === index) continue;
			const rr = Math.floor(i / 4), cc = i % 4;
			const sameRow = rr === r, sameCol = cc === c;
			const sameBox = Math.floor(rr / 2) === Math.floor(r / 2) && Math.floor(cc / 2) === Math.floor(c / 2);
			if ((sameRow || sameCol || sameBox) && cells[i].value === value) return true;
		}
		return false;
	}

	function start() {
		started = true;
		over = false;
		selected = -1;
		elapsed = 0;
		mistakes = 0;
		hints = 0;
		score = 0;
		xp = 0;
		cells = seedPuzzle.puzzle.map((value) => ({ value, given: value !== 0 }));
	}

	function place(value: 0 | 1 | 2 | 3 | 4) {
		if (!started || over || selected < 0) return;
		if (cells[selected].given) return;
		const next = cells.slice();
		next[selected] = { ...next[selected], value };
		cells = next;
		playTone(value ? 'click' : 'pop');
		if (value && conflicts(selected)) {
			mistakes++;
			playTone('wrong');
		}
		if (next.every((cell, i) => cell.value !== 0 && !conflicts(i))) finish();
	}

	function hint() {
		if (!started || over) return;
		const emptyIdx = cells.map((c, i) => (c.given || c.value ? -1 : i)).filter((i) => i >= 0);
		const wrongIdx = cells.map((c, i) => (c.given || !c.value || c.value === seedPuzzle.solution[i] ? -1 : i)).filter((i) => i >= 0);
		const target = (emptyIdx.length ? emptyIdx : wrongIdx)[0];
		if (target === undefined) return;
		const next = cells.slice();
		next[target] = { value: seedPuzzle.solution[target], given: false };
		cells = next;
		hints++;
		selected = target;
		playTone('correct');
		if (next.every((cell, i) => cell.value !== 0 && !conflicts(i))) finish();
	}

	function finish() {
		over = true;
		started = false;
		score = Math.max(80, 1200 - elapsed * 6 - mistakes * 40 - hints * 25);
		xp = 90;
		recordGame('mini-sudoku', score, xp, true);
		celebrate();
	}

	$effect(() => {
		if (!started || over) return;
		const t = setInterval(() => (elapsed += 1), 1000);
		return () => clearInterval(t);
	});
</script>

<svelte:head><title>Mini Sudoku · Sabify Arcade</title></svelte:head>

<div class="space-y-3">
	<GameTopBar {game} {score} {best} status={started ? `${elapsed}s · ${mistakes} slips` : `Puzzle #${number}`} />

	<div class="overflow-hidden rounded-[2rem] border border-[#e3ddca] bg-gradient-to-br from-[#59c8f5] via-[#a7ed9a] to-[#c9f26b] p-4 shadow-soft sm:p-7">
		<div class="mx-auto max-w-md">
			{#if !started && !over}
				<div class="rounded-[1.75rem] border border-white/50 bg-white/90 p-6 text-center backdrop-blur">
					<span class="text-4xl">🟩</span>
					<h1 class="mt-2 display text-2xl font-semibold">Mini Sudoku #{number}</h1>
					<p class="mt-1 text-xs text-slate">Every row, column and 2×2 box needs 1–4 exactly once.</p>
					<button class="btn btn-primary mt-4 w-full" onclick={start}><Play size={16} fill="currentColor" /> Start puzzle</button>
					<p class="mt-2 text-[0.8rem] text-slate">A fresh grid is served every day.</p>
				</div>
			{:else if over}
				<GameResult
					title="Grid complete!"
					subtitle={`Solved #${number} in ${elapsed}s with ${mistakes} slips.`}
					{score}
					{xp}
					{best}
					stats={[
						{ label: 'Time', value: `${elapsed}s` },
						{ label: 'Slips', value: `${mistakes}` },
						{ label: 'Hints', value: `${hints}` }
					]}
					onreplay={start}
					nextHref="/app/games/tango"
				/>
			{:else}
				<div class="rounded-[1.75rem] border border-white/50 bg-white/90 p-4 backdrop-blur">
					<div class="flex items-center justify-between">
						<span class="pill bg-white/80 text-[0.8rem]">#{number} · today</span>
						<div class="flex items-center gap-1.5">
							<span class="pill text-[0.8rem]"><Timer size={11} /> {elapsed}s</span>
							<button class="btn btn-ghost btn-icon h-7 w-7" onclick={hint} aria-label="Hint"><Lightbulb size={14} /></button>
							<button class="btn btn-ghost btn-icon h-7 w-7" onclick={() => place(0)} aria-label="Erase cell"><Eraser size={14} /></button>
							<button class="btn btn-ghost btn-icon h-7 w-7" onclick={start} aria-label="Restart"><RotateCcw size={14} /></button>
						</div>
					</div>
					<div class="mx-auto mt-3 grid max-w-72 grid-cols-4 overflow-hidden rounded-xl border-2 border-[#3a3630] bg-white">
						{#each cells as cell, i}
							<button
								class={`grid aspect-square place-items-center border-[0.5px] border-[#e5e0d1] text-lg font-extrabold transition ${selected === i ? 'bg-[#eaf8ff]' : cell.given ? 'bg-[#f7f5ec]' : 'bg-white'} ${conflicts(i) ? 'text-[#b42318] bg-[#fff0ee]' : cell.given ? 'text-[#3a3630]' : 'text-[#0b6b45]'}`}
								class:border-r-2={i % 4 === 1}
								class:border-b-2={Math.floor(i / 4) === 1}
								onclick={() => (selected = i)}
								aria-label={`Cell ${i + 1}${cell.value ? `, ${cell.value}` : ', empty'}`}
							>{cell.value || ''}</button>
						{/each}
					</div>
					<div class="mt-3 grid grid-cols-4 gap-2">
						{#each [1, 2, 3, 4] as n}
							<button class="rounded-xl border border-[#e5e0d1] bg-white py-2.5 text-lg font-extrabold text-[#0b6b45] shadow-sm transition hover:bg-[#f2fbdf]" onclick={() => place(n as 1 | 2 | 3 | 4)} aria-label={`Place ${n}`}>{n}</button>
						{/each}
					</div>
				</div>
			{/if}
		</div>
	</div>
</div>
