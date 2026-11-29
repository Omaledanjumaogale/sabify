<script lang="ts">
	import { onMount } from 'svelte';
	import { celebration } from '$lib/stores/celebration';

	let active = $derived(Boolean($celebration));
	let data = $derived($celebration);

	const COLORS = ['#c9f26b', '#ffc53d', '#59c8f5', '#ff6b5e', '#ffffff', '#83e0b0'];

	onMount(() => {
		let burstTimer: ReturnType<typeof setInterval> | null = null;
		let stop = () => {};
		const unsub = celebration.subscribe((value) => {
			if (burstTimer) {
				clearInterval(burstTimer);
				burstTimer = null;
			}
			stop();
			if (!value) return;
			// Confetti rain across the ENTIRE screen for the full 3 seconds.
			const confettiPromise = import('canvas-confetti');
			let cancelled = false;
			stop = () => (cancelled = true);
			const fire = async () => {
				const confetti = (await confettiPromise).default;
				if (cancelled) return;
				const burst = () =>
					confetti({
						particleCount: 55,
						spread: 100,
						startVelocity: 42,
						origin: { x: 0.15 + Math.random() * 0.7, y: -0.05 },
						angle: 270,
						colors: COLORS,
						gravity: 0.9,
						scalar: 1.05,
						zIndex: 9999,
						disableForReducedMotion: true
					});
				burst();
				let ticks = 0;
				burstTimer = setInterval(() => {
					if (cancelled || ticks++ > 6) {
						if (burstTimer) clearInterval(burstTimer);
						burstTimer = null;
						return;
					}
					burst();
				}, 380);
			};
			fire();
		});
		return () => {
			unsub();
			if (burstTimer) clearInterval(burstTimer);
			stop();
		};
	});
</script>

{#if active && data}
	<div class="pointer-events-none fixed inset-0 z-[9999]" aria-hidden="true">
		<div class="absolute inset-x-0 top-[18%] flex justify-center px-4">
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
