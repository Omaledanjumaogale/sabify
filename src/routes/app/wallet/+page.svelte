<script lang="ts">
	import { ArrowDownLeft, ArrowUpRight, BadgePercent, Banknote, Check, Copy, ExternalLink, Gift, Info, Share2, Users, Wallet as WalletIcon } from '@lucide/svelte';
	import { session } from '$lib/stores/session';
	import { formatNaira } from '$lib/utils';
	import { toast } from '$lib/stores/toast';
	import Mascot from '$lib/components/Mascot.svelte';
	import {
		wallet,
		COMMISSION_PERCENT,
		referralLink,
		requestWithdrawal,
		platformEarnings,
		type WalletTx
	} from '$lib/stores/wallet';

	let user = $derived($session.user);
	let w = $derived($wallet);
	let link = $derived(referralLink(w.ewinId));
	let platformEarned = $derived($platformEarnings);

	let copied = $state<'link' | 'id' | null>(null);
	let withdrawOpen = $state(false);
	let withdrawAmount = $state<number | null>(null);
	let destination = $state('GTBank · ••42');

	const STEPS = [
		{ icon: Share2, title: 'Share your E-WIN link', body: 'Every account gets a unique E-WIN ID. Send your link to friends, classmates, parents or your school WhatsApp group.' },
		{ icon: Gift, title: 'They learn & generate e-books', body: 'Anyone who joins through your link is locked to you as your downline — on Sabify and across the E-WIN Project platform.' },
		{ icon: BadgePercent, title: 'You earn 25% automatically', body: 'Every time a downline pays — plan, e-book or course — 25% of the naira lands in your wallet. Continuously. No chasing.' }
	];

	async function copy(text: string, which: 'link' | 'id') {
		try {
			await navigator.clipboard.writeText(text);
			copied = which;
			toast(which === 'link' ? 'Referral link copied — go and share it!' : 'E-WIN ID copied', 'success', '📋');
			setTimeout(() => (copied = null), 2200);
		} catch {
			toast('Copy failed — long-press to copy manually', 'error', '⚠️');
		}
	}

	async function share() {
		const text = `Learn it. Play it. Own it. Join me on Sabify with my E-WIN link: ${link}`;
		if (navigator.share) {
			try {
				await navigator.share({ title: 'Sabify — learn it. play it.', text, url: link });
				return;
			} catch {
				/* user dismissed */
			}
		}
		void copy(text, 'link');
	}

	function askWithdraw() {
		withdrawAmount = w.balance >= 1000 ? w.balance : null;
		withdrawOpen = true;
	}

	function confirmWithdraw() {
		if (!withdrawAmount || withdrawAmount < 1000) {
			toast('Minimum withdrawal is ₦1,000', 'error', '⚠️');
			return;
		}
		const result = requestWithdrawal(withdrawAmount, destination);
		toast(result.message, result.ok ? 'success' : 'error', result.ok ? '🏦' : '⚠️');
		if (result.ok) withdrawOpen = false;
	}

	function txMeta(tx: WalletTx) {
		if (tx.type === 'commission') return { label: `From ${tx.from}`, sign: '+', cls: 'text-[#0b6b45] dark:text-[#7ee0a8]' };
		if (tx.type === 'withdrawal') return { label: 'Withdrawal', sign: '-', cls: 'text-[#a23c17] dark:text-[#ffa49a]' };
		return { label: 'Bonus', sign: '+', cls: 'text-[#0b6b45] dark:text-[#7ee0a8]' };
	}
</script>

<svelte:head><title>My wallet · Sabify</title></svelte:head>

<div class="space-y-5">
	<!-- Hero -->
	<div class="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#0b2b1f] via-[#0d3b2a] to-[#155c3e] p-5 text-white shadow-soft sm:p-7">
		<div class="grid-bg pointer-events-none absolute inset-0 opacity-40"></div>
		<div class="relative">
			<div class="flex flex-wrap items-center justify-between gap-3">
				<div>
					<p class="text-[0.6rem] font-extrabold uppercase tracking-[0.18em] text-[#c9f26b]">E-WIN Project · My wallet</p>
					<h1 class="display mt-1 text-2xl font-semibold sm:text-3xl">{formatNaira(w.balance)}</h1>
					<p class="mt-1 text-sm text-white/70">
						Available now · {formatNaira(w.totalEarned)} earned all-time · {formatNaira(w.withdrawn)} withdrawn
					</p>
				</div>
				<div class="flex items-center gap-2">
					<button class="btn btn-lime btn-sm" onclick={askWithdraw}><Banknote size={15} /> Withdraw</button>
					<button class="btn btn-white btn-sm" onclick={share}><Share2 size={15} /> Share link</button>
				</div>
			</div>

			<div class="mt-5 grid gap-3 sm:grid-cols-2">
				<div class="rounded-2xl border border-white/10 bg-white/[0.06] p-3.5">
					<p class="text-[0.6rem] font-extrabold uppercase tracking-wider text-white/50">Your E-WIN ID</p>
					<div class="mt-1.5 flex items-center gap-2">
						<p class="display text-lg font-semibold tracking-wide">{w.ewinId ?? '—'}</p>
						<button class="grid h-7 w-7 place-items-center rounded-lg bg-white/10 transition hover:bg-white/20" onclick={() => w.ewinId && copy(w.ewinId, 'id')} aria-label="Copy E-WIN ID">
							{#if copied === 'id'}<Check size={13} />{:else}<Copy size={13} />{/if}
						</button>
					</div>
					<p class="mt-1 text-[0.66rem] text-white/55">Links this account to the central E-WIN platform. Your ID never changes.</p>
				</div>
				<div class="rounded-2xl border border-white/10 bg-white/[0.06] p-3.5">
					<p class="text-[0.6rem] font-extrabold uppercase tracking-wider text-white/50">Your referral link</p>
					<div class="mt-1.5 flex items-center gap-2">
						<p class="flex-1 truncate text-[0.78rem] text-white/80">{link.replace('https://', '')}</p>
						<button class="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-white/10 transition hover:bg-white/20" onclick={() => copy(link, 'link')} aria-label="Copy referral link">
							{#if copied === 'link'}<Check size={13} />{:else}<Copy size={13} />{/if}
						</button>
					</div>
					<p class="mt-1 text-[0.66rem] text-white/55">Anyone who joins with this link becomes your downline, forever.</p>
				</div>
			</div>

			<div class="mt-3 flex items-center gap-2 rounded-2xl border border-[#c9f26b]/30 bg-[#c9f26b]/10 px-3.5 py-2.5">
				<BadgePercent size={17} class="shrink-0 text-[#c9f26b]" />
				<p class="text-[0.72rem] leading-snug text-[#c9f26b]">
					You earn <strong>{COMMISSION_PERCENT}% of every naira</strong> your downlines pay — plans, e-books, everything. It credits automatically, continuously.
					{#if w.referredBy}<span class="text-white/70">You joined through {w.referredByName ?? w.referredBy} — they earn yours, you earn theirs!</span>{/if}
				</p>
			</div>
		</div>
	</div>

	<!-- How it works -->
	<div class="grid gap-3 sm:grid-cols-3">
		{#each STEPS as step, i}
			{@const Icon = step.icon}
			<div class="card tint-lime p-4">
				<div class="flex items-center gap-2.5">
					<span class="grid h-9 w-9 place-items-center rounded-xl bg-[#e9fbf1] dark:bg-white/10"><Icon size={17} class="text-forest" /></span>
					<span class="display text-lg font-semibold text-slate/50">{i + 1}</span>
				</div>
				<p class="mt-2 text-sm font-extrabold text-ink">{step.title}</p>
				<p class="mt-1 text-[0.72rem] leading-relaxed text-slate">{step.body}</p>
			</div>
		{/each}
	</div>

	<div class="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
		<!-- Transactions -->
		<div class="card p-4 sm:p-5">
			<div class="flex items-center justify-between">
				<h2 class="display text-lg font-semibold">Wallet activity</h2>
				<span class="pill">{w.transactions.length} record{w.transactions.length === 1 ? '' : 's'}</span>
			</div>
			{#if w.transactions.length === 0}
				<div class="mt-4 grid place-items-center rounded-2xl border border-dashed border-[#e3ddca] dark:border-white/10 p-8 text-center">
					<WalletIcon size={26} class="text-slate/60" />
					<p class="mt-2 text-sm font-extrabold text-ink">No activity yet</p>
					<p class="mt-1 text-[0.72rem] text-slate">Share your link — the first 25% credit lands here automatically.</p>
				</div>
			{:else}
				<div class="mt-2 divide-y divide-[#f0ece0] dark:divide-white/[0.08]">
					{#each w.transactions.slice(0, 14) as tx (tx.id)}
						{@const meta = txMeta(tx)}
						<div class="flex items-center gap-3 py-3">
							<span class={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${tx.type === 'withdrawal' ? 'bg-[#fff1ee] dark:bg-[#ff6b5e]/15' : 'bg-[#e9fbf1] dark:bg-[#10b981]/15'}`}>
								{#if tx.type === 'withdrawal'}<ArrowUpRight size={15} class="text-[#a23c17] dark:text-[#ffa49a]" />{:else}<ArrowDownLeft size={15} class="text-[#0b6b45] dark:text-[#7ee0a8]" />{/if}
							</span>
							<div class="min-w-0 flex-1">
								<p class="truncate text-[0.78rem] font-extrabold">{meta.label}</p>
								<p class="truncate text-[0.68rem] text-slate">{tx.product} · {tx.date}</p>
							</div>
							<div class="text-right">
								<p class={`text-[0.8rem] font-extrabold ${meta.cls}`}>{meta.sign}{formatNaira(Math.abs(tx.amount))}</p>
								<p class={`text-[0.6rem] font-bold ${tx.status === 'credited' ? 'text-[#0b6b45] dark:text-[#7ee0a8]' : 'text-[#a27000] dark:text-[#ffd27a]'}`}>
									{tx.status === 'credited' ? 'Credited' : tx.status === 'pending' ? 'Payout queued' : 'Paid out'}
								</p>
							</div>
						</div>
					{/each}
				</div>
			{/if}
		</div>

		<!-- Downlines -->
		<div class="card p-4 sm:p-5">
			<div class="flex items-center justify-between">
				<h2 class="display text-lg font-semibold">My downlines</h2>
				<span class="pill pill-sky flex items-center gap-1"><Users size={11} /> {w.downlines.length}</span>
			</div>
			<p class="mt-1 text-[0.7rem] text-slate">Learners and families who joined with your E-WIN link.</p>
			<div class="mt-3 space-y-2.5">
				{#each w.downlines as d (d.id)}
					<div class="flex items-center gap-3 rounded-2xl border border-[#eee9dc] dark:border-white/10 p-2.5">
						<span class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#f2f7e8] dark:bg-white/10 text-lg">{d.avatar}</span>
						<div class="min-w-0 flex-1">
							<p class="truncate text-[0.78rem] font-extrabold">{d.name}</p>
							<p class="text-[0.66rem] text-slate">
								Joined {new Date(d.joinedAt).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })} · paid {formatNaira(d.paidTotal)}
							</p>
						</div>
						<div class="text-right">
							<p class="text-[0.8rem] font-extrabold text-[#0b6b45] dark:text-[#7ee0a8]">+{formatNaira(d.earned)}</p>
							<p class="text-[0.6rem] font-bold text-slate">{d.payments} payment{d.payments === 1 ? '' : 's'}</p>
						</div>
					</div>
				{:else}
					<div class="grid place-items-center rounded-2xl border border-dashed border-[#e3ddca] dark:border-white/10 p-6 text-center">
						<Users size={22} class="text-slate/60" />
						<p class="mt-2 text-[0.74rem] text-slate">No downlines yet — share your link above.</p>
					</div>
				{/each}
			</div>
			<div class="mt-4 flex items-center gap-2 rounded-xl bg-[#eaf8ff] dark:bg-[#59c8f5]/10 p-2.5 text-[0.68rem] leading-snug text-[#0a6486] dark:text-[#8fdcff]">
				<Info size={14} class="shrink-0" />
				<p>Downlines also using the wider E-WIN platform (e-book studio, courses) count here too — everything they pay earns you {COMMISSION_PERCENT}%.</p>
			</div>
		</div>
	</div>

	<!-- Platform earnings strip -->
	<div class="card flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
		<div class="flex items-center gap-3">
			<span class="grid h-10 w-10 place-items-center rounded-xl bg-[#fff8e8] dark:bg-[#ffc53d]/15"><ExternalLink size={17} class="text-[#a27000] dark:text-[#ffd27a]" /></span>
			<div>
				<p class="text-sm font-extrabold text-ink">Central E-WIN platform earnings</p>
				<p class="text-[0.7rem] text-slate">Commissions tracked on your E-WIN ID across every E-WIN surface (e-books, courses, marketplace).</p>
			</div>
		</div>
		<p class="display text-xl font-semibold text-ink">{formatNaira(platformEarned)}</p>
	</div>

	<div class="flex items-center justify-center gap-2 pt-1">
		<Mascot expression="happy" size={30} />
		<p class="text-[0.7rem] text-slate">Payouts run every Friday to your Nigerian bank account. Minimum ₦1,000.</p>
	</div>
</div>

{#if withdrawOpen}
	<div class="fixed inset-0 z-[80] grid place-items-center bg-[#06130e]/55 p-4 backdrop-blur-sm">
		<div class="w-full max-w-sm rounded-[1.75rem] border border-[#eee9dc] dark:border-white/10 bg-white dark:bg-[#16261e] p-5 shadow-lift">
			<h3 class="display text-lg font-semibold">Withdraw to bank</h3>
			<p class="mt-1 text-[0.72rem] text-slate">Available balance: <strong class="text-ink">{formatNaira(w.balance)}</strong> · minimum ₦1,000.</p>
			<label class="label mt-3 block" for="w-amount">Amount (₦)</label>
			<input id="w-amount" type="number" min="1000" class="input mt-1 w-full" bind:value={withdrawAmount} placeholder="1000" />
			<label class="label mt-3 block" for="w-bank">Bank account</label>
			<select id="w-bank" class="input mt-1 w-full" bind:value={destination}>
				<option>GTBank · ••42</option>
				<option>Opay · ••17</option>
				<option>Kuda · ••88</option>
			</select>
			<div class="mt-4 flex gap-2">
				<button class="btn btn-ghost flex-1" onclick={() => (withdrawOpen = false)}>Cancel</button>
				<button class="btn btn-primary flex-1" onclick={confirmWithdraw}><Banknote size={15} /> Withdraw</button>
			</div>
		</div>
	</div>
{/if}
