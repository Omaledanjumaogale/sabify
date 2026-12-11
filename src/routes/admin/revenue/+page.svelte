<script lang="ts">
	import { onMount } from 'svelte';
	import { CreditCard, Landmark, ReceiptText, ShieldCheck } from '@lucide/svelte';
	import { pricingPlans } from '$lib/data/seed';
	import { formatNaira } from '$lib/utils';
	import StatCard from '$lib/components/StatCard.svelte';

	let payments = $state<boolean | null>(null);
	let checked = $state(false);

	onMount(async () => {
		try {
			const response = await fetch('/api/health');
			if (response.ok) payments = Boolean((await response.json()).services?.payments);
		} catch {
			payments = null;
		} finally {
			checked = true;
		}
	});
</script>

<svelte:head><title>Revenue · Sabify admin</title></svelte:head>

<div class="space-y-5">
	<div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
		<div>
			<p class="eyebrow">Finance</p>
			<h1 class="mt-1 display text-2xl font-semibold sm:text-3xl">Revenue & payments</h1>
			<p class="mt-1 text-sm text-slate">The payment provider is the source of truth. This page never invents transactions.</p>
		</div>
		<a href="/app/subscription" class="btn btn-ghost btn-sm">View plans</a>
	</div>

	<div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
		<StatCard label="MRR" value={formatNaira(0, true)} emoji="💳" tone="bg-[#e9fbf1]" sub={payments ? 'No successful charges yet' : 'Provider not connected'} />
		<StatCard label="ARR" value={formatNaira(0, true)} emoji="📈" tone="bg-[#eaf8ff]" sub="Annualised from MRR" />
		<StatCard label="Transactions" value="0" emoji="🧾" tone="bg-[#fff4d2]" sub="No payments recorded" />
		<StatCard label="School invoices" value="0" emoji="🏫" tone="bg-[#f0edff]" sub="No invoices issued" />
	</div>

	<div class="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
		<div class="card p-5">
			<div class="flex items-center gap-2"><CreditCard size={17} class="text-forest" /><h2 class="display text-base font-semibold">Payment provider</h2></div>
			{#if !checked}
				<p class="mt-3 text-sm text-slate">Checking the deployed API…</p>
			{:else if payments}
				<p class="mt-3 text-sm leading-relaxed text-slate">A payment gateway is configured. Successful charges, invoices and refunds will appear here once the first checkout completes. Nothing is simulated on this screen.</p>
			{:else}
				<div class="mt-3 rounded-xl border border-[#f0d9a8] bg-[#fff8e6] p-4">
					<p class="text-sm font-extrabold text-[#7a4f00]">No payment provider connected</p>
					<p class="mt-1 text-sm leading-relaxed text-[#7a4f00]/80">The deployment has no gateway keys (<code class="rounded bg-white/60 px-1 py-0.5 text-[0.8rem]">FLUTTERWAVE_SECRET_KEY</code>, <code class="rounded bg-white/60 px-1 py-0.5 text-[0.8rem]">KORAPAY_SECRET_KEY</code> or <code class="rounded bg-white/60 px-1 py-0.5 text-[0.8rem]">OPAY_SECRET_KEY</code>) and no E-WIN wallet bridge credentials. Wallet checkout stays unavailable and every account remains on the Free plan. Add the keys in Cloudflare Pages → Settings → Environment variables, then redeploy.</p>
				</div>
			{/if}
			<div class="mt-4 rounded-xl bg-[#faf8f0] p-4">
				<div class="flex items-center gap-2"><ShieldCheck size={15} class="text-forest" /><p class="text-sm font-extrabold">No demo checkout</p></div>
				<p class="mt-1 text-sm leading-relaxed text-slate">Card forms and prefilled card numbers were removed. A plan change only happens after a verified provider webhook or a real Sabi Key redemption.</p>
			</div>
		</div>

		<div class="card p-5">
			<div class="flex items-center gap-2"><ReceiptText size={17} class="text-forest" /><h2 class="display text-base font-semibold">Transactions</h2></div>
			<div class="mt-6 rounded-xl border border-dashed border-[#dcd6c4] p-6 text-center">
				<p class="text-sm font-extrabold">No transactions yet</p>
				<p class="mt-1 text-sm leading-relaxed text-slate">Payments appear here after a gateway webhook (Flutterwave / Korapay / OPay) or a hub wallet debit confirms them. Exporting an empty report is disabled.</p>
			</div>
		</div>
	</div>

	<div class="card p-5">
		<div class="flex items-center gap-2"><Landmark size={17} class="text-forest" /><h2 class="display text-base font-semibold">Plan catalogue</h2></div>
		<div class="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
			{#each pricingPlans as plan}
				<div class="rounded-xl border border-[#eee9dc] p-3">
					<p class="text-sm font-extrabold">{plan.name}</p>
					<p class="mt-1 display text-lg font-semibold">{formatNaira(plan.price)}</p>
					<p class="text-[0.72rem] font-bold text-slate">{plan.cadence}</p>
					<p class="mt-2 text-[0.78rem] leading-relaxed text-slate">{plan.description}</p>
				</div>
			{/each}
		</div>
	</div>
</div>
