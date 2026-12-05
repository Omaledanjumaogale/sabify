<script lang="ts">
	import { Wallet, Sparkles, Lock, ArrowRight, Flame } from '@lucide/svelte';
	import Modal from './Modal.svelte';

	let { open = $bindable(false), feature = 'this feature' } = $props();
</script>

<Modal bind:open onclose={() => (open = false)} title="Unlock {feature}" subtitle="Your plan is not active yet. Top up your wallet or activate any plan to keep learning and playing.">
	<div class="space-y-3">
		<button
			class="flex w-full items-center gap-3 rounded-2xl border border-[#b7e7cd] bg-[#eafaf1] p-4 text-left transition hover:border-forest/40"
			onclick={() => window.location.assign('/app/wallet')}
		>
			<span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-forest text-white"><Wallet size={20} /></span>
			<span class="min-w-0 flex-1">
				<span class="block text-sm font-extrabold">Top up your wallet</span>
				<span class="block text-xs text-slate">Fund instantly with Paystack, transfer or USSD — then spend on any plan.</span>
			</span>
			<ArrowRight size={16} class="shrink-0 text-forest" />
		</button>
		<button
			class="flex w-full items-center gap-3 rounded-2xl border border-[#f2e3ab] bg-[#fffaea] p-4 text-left transition hover:border-gold/50"
			onclick={() => window.location.assign('/app/subscription')}
		>
			<span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gold text-ink"><Sparkles size={20} /></span>
			<span class="min-w-0 flex-1">
				<span class="block text-sm font-extrabold">Access any plan</span>
				<span class="block text-xs text-slate">Sabi Day Pass ₦100 · Family Plus · School — or join with a Sabi Key.</span>
			</span>
			<ArrowRight size={16} class="shrink-0 text-gold" />
		</button>
		<p class="flex items-center gap-1.5 px-1 text-[0.66rem] font-bold text-slate"><Flame size={12} class="text-coral" /> Your streak and progress are saved while you decide.</p>
	</div>
</Modal>

{#if !open}
	<!-- Gated state: shown in place of the feature content once the popup is dismissed. -->
	<div class="flex min-h-[60vh] items-center justify-center p-6">
		<div class="w-full max-w-md rounded-3xl border border-[#e8e2d2] bg-white p-8 text-center shadow-lift">
			<span class="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-forest/10 text-forest"><Lock size={26} /></span>
			<h2 class="mt-4 display text-xl font-semibold">{feature.charAt(0).toUpperCase() + feature.slice(1)} is locked</h2>
			<p class="mt-2 text-sm leading-relaxed text-slate">Top up your wallet or activate any plan to unlock games, lessons and every other feature.</p>
			<div class="mt-5 flex flex-col gap-2.5">
				<a href="/app/wallet" class="btn btn-primary w-full"><Wallet size={16} /> Top up wallet</a>
				<a href="/app/subscription" class="btn btn-lime w-full"><Sparkles size={16} /> Access any plan</a>
				<button class="btn btn-ghost w-full" onclick={() => (open = true)}>Reopen details</button>
			</div>
		</div>
	</div>
{/if}
