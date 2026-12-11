<script lang="ts">
	import { onMount } from 'svelte';
	import { BadgePercent, Banknote, Check, Copy, ExternalLink, Info, Share2, Users, Wallet as WalletIcon } from '@lucide/svelte';
	import { wallet, COMMISSION_PERCENT, referralLink } from '$lib/stores/wallet';
	import { formatNaira } from '$lib/utils';
	import { toast } from '$lib/stores/toast';

	let w = $derived($wallet);
	let link = $derived(referralLink(w.ewinId));
	let copied = $state<'link' | 'id' | null>(null);
	let hubAvailable = $state<boolean | null>(null);

	onMount(async () => {
		try {
			const response = await fetch('/api/payments/wallet');
			if (response.ok) {
				const data = await response.json();
				hubAvailable = Boolean(data.available);
			}
		} catch {
			hubAvailable = false;
		}
	});

	async function copy(text: string, which: 'link' | 'id') {
		try {
			await navigator.clipboard.writeText(text);
			copied = which;
			toast(which === 'link' ? 'Referral link copied' : 'E-WIN ID copied', 'success', '📋');
			setTimeout(() => (copied = null), 2200);
		} catch {
			toast('Copy failed — select the text manually', 'error', '⚠️');
		}
	}

	async function share() {
		const text = `Join me on Sabify: ${link}`;
		if (navigator.share) {
			try {
				await navigator.share({ title: 'Sabify', text, url: link });
				return;
			} catch {
				/* dismissed */
			}
		}
		void copy(link, 'link');
	}
</script>

<svelte:head><title>My wallet · Sabify</title></svelte:head>

<div class="space-y-5">
	<div class="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#0b2b1f] via-[#0d3b2a] to-[#155c3e] p-5 text-white shadow-soft sm:p-7">
		<div class="relative">
			<div class="flex flex-wrap items-center justify-between gap-3">
				<div>
					<p class="text-[0.8rem] font-extrabold uppercase tracking-[0.18em] text-[#c9f26b]">E-WIN Project · My wallet</p>
					<h1 class="display mt-1 text-2xl font-semibold sm:text-3xl">{formatNaira(w.balance)}</h1>
					<p class="mt-1 text-sm text-white/70">Available now · {formatNaira(w.totalEarned)} earned all-time</p>
				</div>
				<button class="btn btn-white btn-sm" onclick={share}><Share2 size={15} /> Share link</button>
			</div>

			<div class="mt-5 grid gap-3 sm:grid-cols-2">
				<div class="rounded-2xl border border-white/10 bg-white/[0.06] p-3.5">
					<p class="text-[0.8rem] font-extrabold uppercase tracking-wider text-white/50">Your E-WIN ID</p>
					<div class="mt-1.5 flex items-center gap-2">
						<p class="display text-lg font-semibold tracking-wide">{w.ewinId ?? '—'}</p>
						<button class="grid h-7 w-7 place-items-center rounded-lg bg-white/10 transition hover:bg-white/20" onclick={() => w.ewinId && copy(w.ewinId, 'id')} aria-label="Copy E-WIN ID">
							{#if copied === 'id'}<Check size={13} />{:else}<Copy size={13} />{/if}
						</button>
					</div>
					<p class="mt-1 text-[0.8rem] text-white/55">Links this account to the central E-WIN hub.</p>
				</div>
				<div class="rounded-2xl border border-white/10 bg-white/[0.06] p-3.5">
					<p class="text-[0.8rem] font-extrabold uppercase tracking-wider text-white/50">Your referral link</p>
					<div class="mt-1.5 flex items-center gap-2">
						<p class="flex-1 truncate text-[0.78rem] text-white/80">{link.replace('https://', '')}</p>
						<button class="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-white/10 transition hover:bg-white/20" onclick={() => copy(link, 'link')} aria-label="Copy referral link">
							{#if copied === 'link'}<Check size={13} />{:else}<Copy size={13} />{/if}
						</button>
					</div>
					<p class="mt-1 text-[0.8rem] text-white/55">Attribution is recorded at signup on the E-WIN hub.</p>
				</div>
			</div>

			<div class="mt-3 flex items-start gap-2 rounded-2xl border border-[#c9f26b]/30 bg-[#c9f26b]/10 px-3.5 py-2.5">
				<BadgePercent size={17} class="mt-0.5 shrink-0 text-[#c9f26b]" />
				<p class="text-[0.8rem] leading-snug text-[#d7f5a0]">
					Referral commission is <strong>{COMMISSION_PERCENT}%</strong> of a verified payment. It is credited by the server ledger — this page never adds money on its own.
				</p>
			</div>
		</div>
	</div>

	<div class="card p-4 sm:p-5">
		<div class="flex flex-wrap items-center justify-between gap-3">
			<div>
				<h2 class="display text-lg font-semibold">Top up your wallet</h2>
				<p class="mt-1 max-w-xl text-sm leading-relaxed text-slate">
					Your balance lives in the central E-WIN wallet. Top it up with <strong>Flutterwave</strong>, <strong>Korapay</strong> or <strong>OPay</strong> on the hub — Sabify plans are then deducted from your wallet balance.
				</p>
			</div>
			<a href="https://ewinproject.org/wallet" target="_blank" rel="noreferrer" class="btn btn-primary btn-sm shrink-0">Open E-WIN wallet top-up <ExternalLink size={14} /></a>
		</div>
		<div class="mt-3 flex flex-wrap items-center gap-2">
			<span class="pill">Flutterwave</span>
			<span class="pill">Korapay</span>
			<span class="pill">OPay</span>
			{#if hubAvailable === true}
				<span class="pill pill-green text-[0.72rem]">Hub wallet connected</span>
			{:else if hubAvailable === false}
				<span class="pill pill-gold text-[0.72rem]">Hub balance unavailable here — manage on the hub</span>
			{/if}
		</div>
	</div>

	<div class="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
		<div class="card p-4 sm:p-5">
			<div class="flex items-center justify-between">
				<h2 class="display text-lg font-semibold">Wallet activity</h2>
				<span class="pill">{w.transactions.length} record{w.transactions.length === 1 ? '' : 's'}</span>
			</div>
			{#if w.transactions.length === 0}
				<div class="mt-4 grid place-items-center rounded-2xl border border-dashed border-[#e3ddca] p-8 text-center dark:border-white/10">
					<WalletIcon size={26} class="text-slate/60" />
					<p class="mt-2 text-sm font-extrabold text-ink">No activity yet</p>
					<p class="mt-1 text-[0.75rem] text-slate">Commission appears here after a verified payment from someone you referred.</p>
				</div>
			{:else}
				<div class="mt-2 divide-y divide-[#f0ece0] dark:divide-white/[0.08]">
					{#each w.transactions.slice(0, 14) as tx (tx.id)}
						<div class="flex items-center gap-3 py-3">
							<span class="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#e9fbf1] dark:bg-[#10b981]/15">
								<BadgePercent size={15} class="text-[#0b6b45] dark:text-[#7ee0a8]" />
							</span>
							<div class="min-w-0 flex-1">
								<p class="truncate text-[0.78rem] font-extrabold">{tx.type === 'withdrawal' ? 'Withdrawal' : tx.from ? `From ${tx.from}` : 'Credit'}</p>
								<p class="truncate text-[0.8rem] text-slate">{tx.product ?? 'Wallet'} · {tx.date}</p>
							</div>
							<p class={`text-[0.8rem] font-extrabold ${tx.amount >= 0 ? 'text-[#0b6b45] dark:text-[#7ee0a8]' : 'text-[#a23c17] dark:text-[#ffa49a]'}`}>
								{tx.amount >= 0 ? '+' : '−'}{formatNaira(Math.abs(tx.amount))}
							</p>
						</div>
					{/each}
				</div>
			{/if}
		</div>

		<div class="card p-4 sm:p-5">
			<div class="flex items-center justify-between">
				<h2 class="display text-lg font-semibold">My referrals</h2>
				<span class="pill pill-sky flex items-center gap-1"><Users size={11} /> {w.downlines.length}</span>
			</div>
			<p class="mt-1 text-[0.75rem] text-slate">People who joined with your E-WIN link.</p>
			<div class="mt-3 space-y-2.5">
				{#each w.downlines as d (d.id)}
					<div class="flex items-center gap-3 rounded-2xl border border-[#eee9dc] p-2.5 dark:border-white/10">
						<span class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#f2f7e8] text-lg dark:bg-white/10">👤</span>
						<div class="min-w-0 flex-1">
							<p class="truncate text-[0.78rem] font-extrabold">{d.name}</p>
							<p class="text-[0.8rem] text-slate">Joined {new Date(d.joined).toLocaleDateString('en-NG')} · paid {formatNaira(d.paidTotal)}</p>
						</div>
						<p class="text-[0.8rem] font-extrabold text-[#0b6b45] dark:text-[#7ee0a8]">+{formatNaira(d.earned)}</p>
					</div>
				{:else}
					<div class="grid place-items-center rounded-2xl border border-dashed border-[#e3ddca] p-6 text-center dark:border-white/10">
						<Users size={22} class="text-slate/60" />
						<p class="mt-2 text-[0.75rem] text-slate">No referrals yet.</p>
					</div>
				{/each}
			</div>
		</div>
	</div>

	<div class="card flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
		<div class="flex items-center gap-3">
			<span class="grid h-10 w-10 place-items-center rounded-xl bg-[#fff8e8] dark:bg-[#ffc53d]/15"><Banknote size={17} class="text-[#a27000] dark:text-[#ffd27a]" /></span>
			<div>
				<p class="text-sm font-extrabold text-ink">Payouts</p>
				<p class="text-[0.75rem] text-slate">Withdrawals open when the E-WIN payout API can verify balances.</p>
			</div>
		</div>
		<span class="pill pill-gold">Not connected yet</span>
	</div>

	<div class="flex items-start justify-center gap-2 pt-1 text-center">
		<Info size={14} class="mt-0.5 shrink-0 text-slate" />
		<p class="text-[0.75rem] text-slate">Balances are reconciled from verified payment events only. No simulated credits are added in this browser.</p>
	</div>
</div>
