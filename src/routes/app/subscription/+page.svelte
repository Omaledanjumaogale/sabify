<script lang="ts">
	import { Check, CreditCard, KeyRound, ShieldCheck, Sparkles } from '@lucide/svelte';
	import { session } from '$lib/stores/session';
	import { pricingPlans } from '$lib/data/seed';
	import { formatNaira } from '$lib/utils';
	import Modal from '$lib/components/Modal.svelte';

	let user = $derived($session.user);
	let plan = $derived(user?.plan ?? 'free');
	let planName = $derived(pricingPlans.find((p) => p.id === plan)?.name ?? 'Explorer (free)');
	let checkout = $state<{ id: string; name: string; price: number } | null>(null);
</script>

<svelte:head><title>Subscription · Sabify</title></svelte:head>

<div class="space-y-5">
	<div>
		<h1 class="display text-2xl font-semibold sm:text-3xl">Subscription</h1>
		<p class="mt-1 text-sm text-slate">Plans are in Naira. The Free plan works forever; paid plans need a payment provider.</p>
	</div>

	<div class="card p-5">
		<div class="flex flex-wrap items-start justify-between gap-3">
			<div>
				<p class="text-[0.72rem] font-extrabold uppercase tracking-wider text-slate">Current plan</p>
				<p class="mt-1 display text-2xl font-semibold">{planName}</p>
				<p class="mt-1 text-sm text-slate">{plan === 'free' ? 'All core lessons stay available. Upgrade only when you need more.' : 'Managed by the payment provider.'}</p>
			</div>
			<span class="pill pill-green text-[0.7rem]">{plan === 'free' ? '● Free' : '● Active'}</span>
		</div>
		<div class="mt-4 rounded-xl border border-[#f0d9a8] bg-[#fff8e6] p-4">
			<div class="flex items-center gap-2"><CreditCard size={16} class="text-[#7a4f00]" /><p class="text-sm font-extrabold text-[#7a4f00]">Paid from your E-WIN wallet</p></div>
			<p class="mt-1 text-sm leading-relaxed text-[#7a4f00]/80">Plans are deducted from your central E-WIN wallet balance — top the wallet up with <strong>Flutterwave</strong>, <strong>Korapay</strong> or <strong>OPay</strong> on the hub, then pay here. This deployment cannot verify wallet debits yet, so no plan can be activated and nothing is charged here. Plans and prices below are the real catalogue.</p>
			<a href="https://ewinproject.org/wallet" target="_blank" rel="noreferrer" class="btn btn-ghost btn-sm mt-3">Top up on the E-WIN Hub ↗</a>
		</div>
	</div>

	<div class="grid gap-3 sm:grid-cols-2">
		{#each pricingPlans as p}
			<div class={`relative flex flex-col rounded-2xl border p-4 ${p.highlight ? 'border-forest bg-[#f2fbdf]' : 'border-[#e5e0d1] bg-white'}`}>
				{#if p.highlight}<span class="absolute -top-2.5 left-4 rounded-full bg-lime px-2 py-0.5 text-[0.8rem] font-extrabold uppercase tracking-wider text-ink">Most popular</span>{/if}
				<div class="flex items-center justify-between gap-2">
					<p class="text-sm font-extrabold">{p.name}</p>
					{#if plan === p.id}<span class="pill text-[0.8rem]">Current</span>{/if}
				</div>
				<div class="mt-1 flex items-end gap-1">
					<span class="display text-2xl font-semibold">{formatNaira(p.price)}</span>
					<span class="pb-1 text-[0.7rem] font-bold text-slate">{p.cadence}</span>
				</div>
				<p class="mt-1 text-[0.8rem] leading-relaxed text-slate">{p.description}</p>
				<ul class="mt-3 flex-1 space-y-1.5">
					{#each p.features.slice(0, 4) as f}
						<li class="flex items-start gap-1.5 text-[0.78rem] font-semibold text-[#3f564b]"><Check size={12} class="mt-0.5 shrink-0 text-emerald" /> {f}</li>
					{/each}
				</ul>
				<button class={`btn btn-sm mt-4 w-full ${p.highlight ? 'btn-primary' : 'btn-ghost'}`} onclick={() => (checkout = { id: p.id, name: p.name, price: p.price })} disabled={plan === p.id}>
					{plan === p.id ? 'Current plan' : p.id.startsWith('school') ? 'Talk to schools' : 'Choose plan'}
				</button>
			</div>
		{/each}
	</div>

	<div class="grid gap-4 lg:grid-cols-2">
		<div class="card p-5">
			<div class="flex items-center gap-2"><KeyRound size={17} class="text-forest" /><p class="text-sm font-extrabold">Sabi Keys</p></div>
			<p class="mt-1 text-sm leading-relaxed text-slate">A Sabi Key lets a family or class share one plan. Keys are issued only after a verified purchase, so there is nothing to redeem on this deployment yet.</p>
			<div class="mt-3 rounded-xl bg-[#faf8f0] p-3 text-[0.8rem] text-slate">No active keys on your account.</div>
		</div>
		<div class="card p-5">
			<div class="flex items-center gap-2"><ShieldCheck size={17} class="text-forest" /><p class="text-sm font-extrabold">Billing history</p></div>
			<div class="mt-4 rounded-xl border border-dashed border-[#dcd6c4] p-6 text-center text-sm text-slate">No invoices yet. Receipts appear after the first real payment.</div>
		</div>
	</div>

	<div class="card p-5">
		<div class="flex items-center gap-2"><Sparkles size={17} class="text-forest" /><p class="text-sm font-extrabold">What every plan includes</p></div>
		<ul class="mt-3 grid gap-2 sm:grid-cols-2">
			{#each ['Unlimited lessons across 8 subjects', 'All 15 learning games and daily puzzles', 'AI study buddy with hints, not answers', 'Weekly parent and teacher reports', 'Works on phone, tablet and laptop', 'Progress saved even if a plan expires'] as f}
				<li class="flex items-start gap-1.5 text-[0.8rem] font-semibold text-[#3f564b]"><Check size={13} class="mt-0.5 shrink-0 text-emerald" /> {f}</li>
			{/each}
		</ul>
		<p class="mt-4 text-sm text-slate">Billing questions: <a class="font-bold text-forest underline" href="mailto:billing@sabify.ewinproject.org">billing@sabify.ewinproject.org</a></p>
	</div>
</div>

<Modal open={checkout !== null} title="Wallet checkout unavailable" subtitle="E-WIN wallet bridge not configured" onclose={() => (checkout = null)}>
	{#if checkout}
		<div class="space-y-3">
			<div class="rounded-2xl bg-[#f2fbdf] p-3">
				<div class="flex items-center justify-between"><span class="text-sm font-extrabold">{checkout.name}</span><span class="display text-lg font-semibold">{formatNaira(checkout.price)}</span></div>
				<p class="text-[0.72rem] text-slate">Nothing has been charged.</p>
			</div>
			<p class="text-sm leading-relaxed text-[#3f564b]">Sabify plans are paid from your E-WIN wallet, which you top up with Flutterwave, Korapay or OPay on the hub. This deployment has no wallet-bridge credentials yet, so no debit can be verified here. There is no demo checkout and no card form on this page.</p>
			<a href="https://ewinproject.org/wallet" target="_blank" rel="noreferrer" class="btn btn-ghost w-full">Open the E-WIN wallet ↗</a>
			{#if checkout.id.startsWith('school')}
				<a href="mailto:schools@sabify.ewinproject.org" class="btn btn-primary w-full">Email the schools team</a>
			{:else}
				<a href="/pricing" class="btn btn-ghost w-full">Compare plans</a>
			{/if}
		</div>
	{/if}
</Modal>
