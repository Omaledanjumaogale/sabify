<script lang="ts">
	import { onMount } from 'svelte';
	import { get } from 'svelte/store';
	import { celebration } from '$lib/stores/celebration';

	let active = $derived(Boolean($celebration));
	let data = $derived($celebration);

	const COLORS = ['#c9f26b', '#ffc53d', '#59c8f5', '#ff6b5e', '#ffffff', '#83e0b0', '#7c3aed'];

	onMount(() => {
		let burstTimers: ReturnType<typeof setInterval>[] = [];
		let cancelled = false;
		let confetti: ((opts: Record<string, unknown>) => void) | null = null;
		let loading = import('canvas-confetti').then((m) => (confetti = m.default));

		const fire = (opts: Record<string, unknown>) => {
			if (cancelled || !confetti) return;
			confetti({ zIndex: 9999, colors: COLORS, useWorker: false, ...opts });
		};

		const runShow = () => {
			// Big opening volley from both bottom corners + centre.
			fire({ particleCount: 130, spread: 100, startVelocity: 55, origin: { x: 0, y: 0.9 }, angle: 60 });
			fire({ particleCount: 130, spread: 100, startVelocity: 55, origin: { x: 1, y: 0.9 }, angle: 120 });
			fire({ particleCount: 90, spread: 360, startVelocity: 38, origin: { x: 0.5, y: 0.35 }, shapes: ['circle'], scalar: 0.9 });
			// Continuous rain across the whole screen for the full 3 seconds.
			const left = setInterval(() => fire({ particleCount: 35, spread: 70, startVelocity: 34, origin: { x: Math.random() * 0.4, y: -0.1 }, angle: 270, gravity: 0.9, scalar: 1.05 }), 330);
			const right = setInterval(() => fire({ particleCount: 35, spread: 70, startVelocity: 34, origin: { x: 0.6 + Math.random() * 0.4, y: -0.1 }, angle: 270, gravity: 0.9, scalar: 1.05 }), 370);
			const mid = setInterval(() => fire({ particleCount: 25, spread: 360, startVelocity: 30, origin: { x: 0.2 + Math.random() * 0.6, y: 0.2 + Math.random() * 0.4 }, scalar: 0.8, decay: 0.92 }), 480);
			burstTimers = [left, right, mid];
			// Hard stop exactly at 3s so nothing lingers.
			const stopAt = setTimeout(() => {
				for (const t of burstTimers) clearInterval(t);
				burstTimers = [];
			}, 3000);
			burstTimers.push(stopAt as unknown as ReturnType<typeof setInterval>);
		};

		loading.then(() => {
			if (get(celebration)) runShow();
		});

		const unsub = celebration.subscribe((value) => {
			for (const t of burstTimers) clearInterval(t);
			burstTimers = [];
			if (!value) return;
			runShow();
		});

		return () => {
			cancelled = true;
			unsub();
			for (const t of burstTimers) clearInterval(t);
		};
	});
</script>

{#if active && data}
	<div class="pointer-events-none fixed inset-0 z-[9999]" aria-hidden="true">
		<div class="absolute inset-x-0 top-[16%] flex justify-center px-4">
			<div class="celebrate-pop rounded-[1.75rem] border-2 border-[#ffc53d] bg-white/95 px-6 py-4 text-center shadow-[0_20px_60px_rgba(11,43,31,0.35)] backdrop-blur">
				<p class="eyebrow justify-center !text-[#a27000]">Winner winner!</p>
				<p class="display mt-0.5 text-xl font-semibold sm:text-2xl">{data.label}</p>
				<p class="display mt-1 text-4xl font-bold text-[#0b6b45] sm:text-5xl">{data.score.toLocaleString()}</p>
				{#if data.awards.length}
					<div class="mt-2 flex flex-wrap items-center justify-center gap-1.5">
						{#each data.awards as award}
							<span class="pill bg-[#fff4d2] text-[0.62rem] text-[#7a4f00]">🏆 {award}</span>
						{/each}
					</div>
				{/if}
				{#if data.prize}
					<p class="mt-1.5 text-[0.68rem] font-extrabold text-[#a23c17]">🎁 {data.prize}</p>
				{/if}
			</div>
		</div>
	</div>
{/if}

<style>
	.celebrate-pop {
		animation: celebrate-in 0.45s cubic-bezier(0.2, 1.4, 0.4, 1) both;
	}
	@keyframes celebrate-in {
		from {
			opacity: 0;
			transform: translateY(-14px) scale(0.9);
		}
		to {
			opacity: 1;
			transform: translateY(0) scale(1);
		}
	}
</style>
