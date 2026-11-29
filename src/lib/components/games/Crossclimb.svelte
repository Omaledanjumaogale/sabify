<script lang="ts">
	import { Check, KeyRound, Play, RotateCcw, Timer } from '@lucide/svelte';
	import { getGame } from '$lib/data/games';
	import { dailyLadder, dailyNumber } from '$lib/data/daily';
	import { progress, recordGame } from '$lib/stores/progress';
	import { celebrate } from '$lib/utils';
	import { playTone } from '$lib/engine/sound';
	import GameTopBar from '$lib/components/games/GameTopBar.svelte';
	import GameResult from '$lib/components/games/GameResult.svelte';

	const game = getGame('crossclimb')!;
	const number = dailyNumber();
	const daily = dailyLadder(number);

	let started = $state(false);
	let over = $state(false);
	/** Player's answers between the given first and last rungs. */
	let entries = $state<string[]>([]);
	let current = $state(0);
	let input = $state('');
	let elapsed = $state(0);
	let score = $state(0);
	let xp = $state(0);
	let best = $derived($progress.gameBests['crossclimb'] ?? 0);

	let rungs = $derived(daily.reversed ? [...daily.ladder].reverse() : daily.ladder);

	function differsByOne(a: string, b: string): boolean {
		if (a.length !== b.length) return false;
		let diff = 0;
		for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) diff++;
		return diff === 1;
	}

	function start() {
		started = true;
		over = false;
		entries = new Array(rungs.length).fill('');
		entries[0] = rungs[0];
		entries[rungs.length - 1] = rungs[rungs.length - 1];
		current = 1;
		input = '';
		elapsed = 0;
		score = 0;
		xp = 0;
	}

	function submit() {
		if (!started || over) return;
		const guess = input.trim().toUpperCase();
		const previous = current > 0 ? (entries[current - 1] || rungs[current - 1]) : rungs[0];
		if (guess.length !== previous.length) {
			playTone('wrong');
			return;
		}
		if (!differsByOne(guess, previous)) {
			playTone('wrong');
			return;
		}
		entries = entries.map((entry, i) => (i === current ? guess : entry));
		input = '';
		playTone('correct');
		if (current === rungs.length - 2) {
			// Last free rung must also connect to the fixed final word.
			if (differsByOne(guess, rungs[rungs.length - 1])) {
				finish();
			} else {
				playTone('wrong');
			}
		} else {
			current++;
		}
	}

	function finish() {
		over = true;
		started = false;
		score = Math.max(80, 1000 - elapsed * 5);
		xp = 110;
		recordGame('crossclimb', score, xp, true);
		celebrate();
	}

	$effect(() => {
		if (!started || over) return;
		const t = setInterval(() => (elapsed += 1), 1000);
		return () => clearInterval(t);
	});
</script>

<svelte:head><title>Crossclimb · Sabify Arcade</title></svelte:head>

<div class="space-y-3">
	<GameTopBar {game} {score} {best} status={started ? `Rung ${current + 1} of ${rungs.length} · ${elapsed}s` : `Ladder #${number}`} />

	<div class="overflow-hidden rounded-[2rem] border border-[#e3ddca] bg-gradient-to-br from-[#0b6b45] via-[#2f9e63] to-[#c9f26b] p-4 shadow-soft sm:p-7">
		<div class="mx-auto max-w-md">
			{#if !started && !over}
				<div class="rounded-[1.75rem] border border-white/50 bg-white/90 p-6 text-center backdrop-blur">
					<span class="text-4xl">🪜</span>
					<h1 class="mt-2 display text-2xl font-semibold">Crossclimb #{number}</h1>
					<p class="mt-1 text-xs text-slate">Climb from <strong>{rungs[0]}</strong> to <strong>{rungs[rungs.length - 1]}</strong>, one letter at a time.</p>
					<button class="btn btn-primary mt-4 w-full" onclick={start}><Play size={16} fill="currentColor" /> Start climbing</button>
				</div>
			{:else if over}
				<GameResult title="Top of the ladder!" subtitle={`You climbed from ${rungs[0]} to ${rungs[rungs.length - 1]} in ${elapsed}s.`} {score} {xp} {best} stats={[{ label: 'Rungs', value: `${rungs.length}` }, { label: 'Time', value: `${elapsed}s` }]} onreplay={start} nextHref="/app/games/pinpoint" />
			{:else}
				<div class="rounded-[1.75rem] border border-white/50 bg-white/90 p-4 backdrop-blur">
					<div class="flex items-center justify-between">
						<span class="pill bg-white/80 text-[0.6rem]">#{number} · today</span>
						<div class="flex items-center gap-1.5">
							<span class="pill text-[0.6rem]"><Timer size={11} /> {elapsed}s</span>
							<button class="btn btn-ghost btn-icon h-7 w-7" onclick={start} aria-label="Restart"><RotateCcw size={14} /></button>
						</div>
					</div>
					<div class="mt-3 space-y-1.5">
						{#each rungs as rung, i}
							{@const filled = entries[i]}
							{@const isActive = i === current}
							<div class={`flex items-center gap-2 rounded-xl border-2 px-3 py-2 ${isActive ? 'border-forest bg-[#f2fbdf]' : filled ? 'border-[#0b6b45]/30 bg-[#e9fbf1]' : 'border-[#eee9dc] bg-white'}`}>
								<span class="grid h-6 w-6 place-items-center rounded-lg bg-[#f7f5ec] text-[0.6rem] font-extrabold text-slate">{i + 1}</span>
								{#if i === 0 || i === rungs.length - 1}
									<span class="flex flex-1 items-center gap-1.5 font-mono text-lg font-extrabold tracking-widest text-[#3a3630]">
										<KeyRound size={12} class="text-[#0b6b45]" />
										{rung}
									</span>
								{:else if filled}
									<span class="flex-1 font-mono text-lg font-extrabold tracking-widest text-[#0b6b45]">{filled}</span>
									<Check size={14} class="text-[#0b6b45]" />
								{:else if isActive}
									<form class="flex flex-1 items-center gap-2" onsubmit={submit}>
										<input
											class="w-full flex-1 bg-transparent font-mono text-lg font-extrabold uppercase tracking-widest outline-none placeholder:text-slate/30"
											placeholder="TYPE THE WORD"
											maxlength={rung.length}
											bind:value={input}
											aria-label="Next rung word"
										/>
										<button class="btn btn-primary btn-sm" type="submit">Climb</button>
									</form>
								{:else}
									<span class="flex-1 text-[0.7rem] font-bold text-slate/50">Locked — solve the rung below first</span>
								{/if}
							</div>
						{/each}
					</div>
					<p class="mt-3 text-center text-[0.62rem] font-bold text-slate">Each rung changes exactly ONE letter from the word before it.</p>
				</div>
			{/if}
		</div>
	</div>
</div>
