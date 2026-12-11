<script lang="ts">
	import { CreditCard, ShieldCheck } from '@lucide/svelte';
	import { session } from '$lib/stores/session';
	import { formatNaira } from '$lib/utils';
	import { pricingPlans } from '$lib/data/seed';

	let user = $derived($session.user);
	let plan = $derived(user?.plan ?? 'free');
	let planName = $derived(pricingPlans.find((p) => p.id === plan)?.name ?? 'Free');
</script>

<svelte:head><title>Billing · Sabify for parents</title></svelte:head>

<div class="space-y-5">
	<div>
		<p class="eyebrow">Family billing</p>
		<h1 class="mt-1 display text-2xl font-semibold sm:text-3xl">Billing & plan</h1>
		<p class="mt-1 text-sm text-slate">Everything in Naira. No surprise charges.</p>
	</div>

	<div class="card p-5">
		<div class="flex flex-wrap items-start justify-between gap-3">
			<div>
				<p class="text-[0.72rem] font-extrabold uppercase tracking-wider text-slate">Current plan</p>
				<p class="mt-1 display text-2xl font-semibold">{planName}</p>
				<p class="mt-1 text-sm text-slate">{plan === 'free' ? 'Free forever. Upgrade only when your family needs more.' : 'Renews from your payment provider.'}</p>
			</div>
			<span class="pill pill-green text-[0.7rem]">● {plan === 'free' ? 'Free plan' : 'Active'}</span>
		</div>
		<div class="mt-4 rounded-xl border border-[#f0d9a8] bg-[#fff8e6] p-4">
			<div class="flex items-center gap-2"><CreditCard size={16} class="text-[#7a4f00]" /><p class="text-sm font-extrabold text-[#7a4f00]">No payment provider connected</p></div>
			<p class="mt-1 text-sm leading-relaxed text-[#7a4f00]/80">Plans are paid from the family E-WIN wallet (topped up via Flutterwave, Korapay or OPay on the hub). This deployment cannot verify wallet debits yet, so nothing can be purchased or charged here.</p>
		</div>
		<a href="/pricing" class="btn btn-ghost btn-sm mt-3">Compare plans</a>
	</div>

	<div class="grid gap-3 sm:grid-cols-2">
		<div class="card p-5">
			<div class="flex items-center gap-2"><ShieldCheck size={16} class="text-forest" /><p class="text-sm font-extrabold">Invoices</p></div>
			<div class="mt-4 rounded-xl border border-dashed border-[#dcd6c4] p-6 text-center text-sm text-slate">No invoices yet. Receipts appear here after the first real payment.</div>
		</div>
		<div class="card p-5">
			<p class="text-sm font-extrabold">Available plans</p>
			<div class="mt-2 space-y-1.5">
				{#each pricingPlans as p}
					<a href="/pricing" class="flex items-center justify-between rounded-xl border border-[#eee9dc] px-3 py-2 text-[0.8rem] transition hover:bg-[#fafcf5]"><span class="font-bold">{p.name}</span><span class="font-extrabold text-forest">{formatNaira(p.price)}</span></a>
				{/each}
			</div>
		</div>
	</div>
</div>
