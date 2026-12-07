<script lang="ts">
	import { Eye, Play, RotateCcw, Trophy } from '@lucide/svelte';
	import { getGame } from '$lib/data/games';
	import { dailyNumber, pinpointBank } from '$lib/data/daily';
	import { progress, recordGame } from '$lib/stores/progress';
	import { celebrate } from '$lib/utils';
	import { playTone } from '$lib/engine/sound';
	import GameTopBar from '$lib/components/games/GameTopBar.svelte';
	import GameResult from '$lib/components/games/GameResult.svelte';

	const game = getGame('pinpoint')!;
	const number = dailyNumber();
	const entry = pinpointBank[number % pinpointBank.length];

	let started = $state(false);
	let over = $state(false);
	let revealed = $state(1);
	let guesses = $state<string[]>([]);
	let input = $state('');
	let won = $state(false);
	let score = $state(0);
	let xp = $state(0);
	let best = $derived($progress.gameBests['pinpoint'] ?? 0);

	function start() {
		started = true;
		over = false;
		revealed = 1;
		guesses = [];
		input = '';
		won = false;
		score = 0;
		xp = 0;
	}

	function submit() {
		if (!started || over) return;
		const guess = input.trim().toLowerCase();
		if (!guess) return;
		guesses = [...guesses, guess];
		input = '';
		if (guess === entry.answer.toLowerCase()) {
			won = true;
			finish();
		} else if (guesses.length >= 4) {
			finish();
		} else {
			playTone('wrong');
			if (revealed < entry.clues.length) revealed++;
		}
	}

	function reveal() {
		if (revealed < entry.clues.length) {
			revealed++;
			playTone('click');
		}
	}

	function finish() {
		over = true;
		started = false;
		if (won) {
			score = Math.max(60, 960 - (revealed - 1) * 150 - guesses.filter((g) => g !== entry.answer.toLowerCase()).length * 60);
			xp = 100;
		} else {
			score = 30;
			xp = 30;
		}
		recordGame('pinpoint', score, xp, won);
		if (won) celebrate();
	}
</script>

<svelte:head><title>Pinpoint · Sabify Arcade</title></svelte:head>

<div class="space-y-3">
	<GameTopBar {game} {score} {best} status={started ? `Clue ${revealed}/6 · ${guesses.length} guesses` : `Riddle #${number}`} />

	<div class="overflow-hidden rounded-[2rem] border border-[#e3ddca] bg-gradient-to-br from-[#3b82f6] via-[#22d3ee] to-[#a7ed9a] p-4 shadow-soft sm:p-7">
		<div class="mx-auto max-w-md">
			{#if !started && !over}
				<div class="rounded-[1.75rem] border border-white/50 bg-white/90 p-6 text-center backdrop-blur">
					<span class="text-4xl">🎯</span>
					<h1 class="mt-2 display text-2xl font-semibold">Pinpoint #{number}</h1>
					<p class="mt-1 text-xs text-slate">Six clues, hardest first. Guess the hidden category.</p>
					<button class="btn btn-primary mt-4 w-full" onclick={start}><Play size={16} fill="currentColor" /> Show the first clue</button>
				</div>
			{:else if over}
				<GameResult
					title={won ? 'Bullseye!' : 'So close!'}
					subtitle={won ? `You found “${entry.answer}” with ${revealed} clue${revealed === 1 ? '' : 's'}.` : `The answer was “${entry.answer}”.`}
					{score}
					{xp}
					{best}
					stats={[
						{ label: 'Clues used', value: `${revealed}` },
						{ label: 'Guesses', value: `${guesses.length}` },
						{ label: 'Category', value: entry.emoji }
					]}
					onreplay={start}
					nextHref="/app/games/chess-3d"
				/>
			{:else}
				<div class="rounded-[1.75rem] border border-white/50 bg-white/90 p-4 backdrop-blur">
					<div class="flex items-center justify-between">
						<span class="pill bg-white/80 text-[0.8rem]">#{number} · today</span>
						<button class="btn btn-ghost btn-icon h-7 w-7" onclick={start} aria-label="Restart"><RotateCcw size={14} /></button>
					</div>
					<div class="mt-3 space-y-1.5">
						{#each entry.clues.slice(0, revealed) as clue, i}
							<div class={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-[0.74rem] font-bold ${i === revealed - 1 ? 'border-forest bg-[#eaf8ff] text-[#062a3a]' : 'border-[#eee9dc] bg-[#f7f5ec] text-slate'}`}>
								<span class="grid h-5 w-5 shrink-0 place-items-center rounded-md bg-white text-[0.75rem] font-extrabold text-slate">{i + 1}</span>
								{clue}
							</div>
						{/each}
					</div>
					{#if revealed < entry.clues.length}
						<button class="btn btn-ghost btn-sm mt-2 w-full" onclick={reveal}><Eye size={13} /> Reveal an easier clue (−150 pts)</button>
					{/if}
					<form class="mt-3 flex gap-2" onsubmit={submit}>
						<input class="input flex-1" placeholder="Type your guess…" bind:value={input} aria-label="Your guess" />
						<button class="btn btn-primary btn-sm" type="submit">Guess</button>
					</form>
					{#if guesses.length}
						<div class="mt-2 flex flex-wrap gap-1.5">
							{#each guesses as g}
								<span class="chip text-[0.8rem] line-through opacity-70">{g}</span>
							{/each}
						</div>
					{/if}
					<p class="mt-2 flex items-center justify-center gap-1 text-center text-[0.8rem] font-bold text-slate"><Trophy size={11} /> 960 points for a first-clue solve — 60 for a last-clue guess.</p>
				</div>
			{/if}
		</div>
	</div>
</div>
