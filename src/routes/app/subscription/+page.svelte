<script lang="ts">
	import { ArrowRight, BadgeCheck, BadgePercent, Check, Clock, Copy, ExternalLink, KeyRound, Lock, LogOut, RefreshCw, ShieldCheck, Timer, Users, Wallet as WalletIcon, Zap } from '@lucide/svelte';
	import { session } from '$lib/stores/session';
	import { pricingPlans } from '$lib/data/seed';
	import { formatNaira } from '$lib/utils';
	import { toast } from '$lib/stores/toast';
	import Modal from '$lib/components/Modal.svelte';
	import Mascot from '$lib/components/Mascot.svelte';
	import {
		subscription,
		planActive,
		activateDayPass,
		activatePaidPlan,
		upgradeSchoolSeats,
		redeemPlanKey,
		simulateExpiry,
		leaveJoinedPlan,
		type PlanId
	} from '$lib/stores/subscription';

	let user = $derived($session.user);
	let sub = $derived($subscription);
	let active = $derived(planActive(sub));
	let now = $state(Date.now());
	let checkout = $state<{ plan: 'sabi-day' | 'family-plus' | 'school' | 'school-xl' } | null>(null);
	let method = $state('paystack');
	let paying = $state(false);
	let cancelOpen = $state(false);
	let keyInput = $state('');
	let copied = $state(false);

	const NAME: Record<string, string> = { 'sabi-day': 'Sabi Day Pass', 'family-plus': 'Family Plus', school: 'School', 'school-xl': 'School XL', free: 'Explorer (free)' };

	$effect(() => {
		const t = setInterval(() => (now = Date.now()), 30_000);
		return () => clearInterval(t);
	});

	function countdown(): string {
		if (!sub.expiresAt) return active ? 'Active' : 'Not active';
		const left = sub.expiresAt - now;
		if (left <= 0) return 'Expired';
		const totalMinutes = Math.floor(left / 60_000);
		const d = Math.floor(totalMinutes / 1_440);
		const h = Math.floor((totalMinutes % 1_440) / 60);
		const m = totalMinutes % 60;
		if (left < 3_600_000 * 24) return `${h}h ${m}m left`;
		return `${d} day${d === 1 ? '' : 's'} ${h}h left`;
	}

	function expiryDate(): string {
		if (!sub.expiresAt) return '—';
		return new Date(sub.expiresAt).toLocaleDateString('en-NG', { day: 'numeric', month: 'long', year: 'numeric' });
	}

	function pay() {
		if (!checkout) return;
		const chosen = checkout;
		paying = true;
		setTimeout(() => {
			paying = false;
			if (chosen.plan === 'sabi-day') {
				activateDayPass();
				toast('Day Pass active — everything unlocked for 24 hours!', 'success', '⚡');
			} else {
				activatePaidPlan(chosen.plan);
				toast(`${NAME[chosen.plan]} active — your Sabi Key is ready to share`, 'success', '🔑');
			}
			checkout = null;
		}, 1600);
	}

	function priceOf(plan: 'sabi-day' | 'family-plus' | 'school' | 'school-xl'): number {
		return plan === 'sabi-day' ? 100 : plan === 'family-plus' ? 5000 : plan === 'school' ? 10000 : 20000;
	}

	function cadenceOf(plan: 'sabi-day' | 'family-plus' | 'school' | 'school-xl'): string {
		return plan === 'sabi-day' ? 'one 24-hour pass' : 'per month';
	}

	function cancelPlan() {
		if (sub.joinedVia) leaveJoinedPlan();
		else sub.expiresAt = null, (sub.plan = 'free');
		cancelOpen = false;
		toast('Plan locked. Your progress stays saved.', 'info', '🔒');
	}

	async function copyKey() {
		if (!sub.key) return;
		try {
			await navigator.clipboard.writeText(sub.key);
			copied = true;
			toast('Sabi Key copied — share it with your family or class', 'success', '🔑');
			setTimeout(() => (copied = false), 2200);
		} catch {
			toast('Copy failed — select the key and copy manually', 'error', '⚠️');
		}
	}

	function redeem() {
		const result = redeemPlanKey(keyInput);
		toast(result.message, result.ok ? 'success' : 'error', result.ok ? '🎉' : '⚠️');
		if (result.ok) keyInput = '';
	}
</script>

<svelte:head><title>Subscription · Sabify</title></svelte:head>

<div class="space-y-5">
	<div>
		<h1 class="display text-2xl font-semibold sm:text-3xl">Subscription</h1>
		<p class="mt-1 text-sm text-slate">Pay ₦100 for a day, or share a Sabi Key with your people. Everything locks itself when time runs out.</p>
	</div>

	<!-- E-WIN referral earn banner -->
	<div class="card flex flex-wrap items-center justify-between gap-3 tint-lime p-4">
		<div class="flex items-center gap-3">
			<span class="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#e9fbf1] dark:bg-white/10"><BadgePercent size={18} class="text-forest" /></span>
			<div>
				<p class="text-sm font-extrabold text-ink">Earn 25% — forever</p>
				<p class="text-[0.72rem] leading-snug text-slate">Share your E-WIN link. Every downline payment — plans here, e-books on the E-WIN platform — credits 25% into your wallet automatically.</p>
			</div>
		</div>
		<a href="/app/wallet" class="btn btn-lime btn-sm shrink-0"><WalletIcon size={14} /> Open my wallet</a>
	</div>

	<div class="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
		<div class="space-y-4">
			<!-- Current plan -->
			<div class={`relative overflow-hidden rounded-[2rem] p-5 text-white sm:p-7 ${active ? 'bg-[#0b2b1f]' : 'bg-[#3a3630]'}`}>
				<div class="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-lime/15 blur-3xl"></div>
				<div class="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
					<div>
						<div class="flex flex-wrap items-center gap-2">
							<span class="pill pill-dark text-[0.58rem]">Current plan</span>
							<span class={`pill text-[0.58rem] ${active ? 'bg-lime text-ink' : 'bg-[#ffc53d] text-[#3a2a00]'}`}>{active ? '● Active' : '● Locked'}</span>
						</div>
						<h2 class="mt-2 display text-3xl font-semibold">{NAME[sub.plan] ?? 'Explorer'}</h2>
						<p class="mt-1 flex items-center gap-1.5 text-sm text-white/55"><Timer size={14} /> {countdown()} {sub.expiresAt ? `· renews ${expiryDate()}` : ''}</p>
						{#if sub.joinedVia}
							<p class="mt-1 text-[0.66rem] font-bold text-lime">Joined via Sabi Key {sub.joinedVia}</p>
						{/if}
					</div>
					<div class="flex flex-col gap-2">
						{#if active}
							<button class="btn btn-lime btn-sm" onclick={() => { checkout = { plan: sub.plan === 'free' ? 'sabi-day' : sub.plan as 'sabi-day' | 'family-plus' | 'school' | 'school-xl' }; }}><RefreshCw size={14} /> Renew or change plan</button>
							<button class="btn btn-white btn-sm" onclick={() => (cancelOpen = true)}>Lock my plan</button>
						{:else}
							<button class="btn btn-lime btn-sm" onclick={() => { checkout = { plan: 'sabi-day' }; }}><Zap size={14} /> Pay ₦100 · 24-hour Day Pass</button>
							<a href="/pricing" class="btn btn-white btn-sm">Compare plans</a>
						{/if}
					</div>
				</div>
				<div class="relative mt-4 grid grid-cols-2 gap-2 border-t border-white/10 pt-3 sm:grid-cols-4">
					{#each [{ l: 'Lessons', v: active ? 'Unlimited' : 'Locked' }, { l: 'Games', v: active ? 'All 15' : 'Locked' }, { l: 'AI tutor', v: active ? 'Agnes AI' : 'Locked' }, { l: 'Daily puzzles', v: active ? 'Unlimited' : 'Locked' }] as f}
						<div><p class="text-[0.56rem] font-bold uppercase tracking-wider text-white/35">{f.l}</p><p class="text-[0.7rem] font-extrabold text-white/75">{f.v}</p></div>
					{/each}
				</div>
				{#if sub.plan === 'school' || sub.plan === 'school-xl'}
					<button class="btn btn-gold btn-sm relative mt-3" onclick={() => { if (upgradeSchoolSeats()) toast('Upgraded to School XL — 500 student seats unlocked', 'success', '🎒'); }}>
						<Users size={14} /> Upgrade to School XL · ₦20,000 (1–500 students)
					</button>
				{/if}
			</div>

			<!-- Sabi Key manager -->
			<div class="card p-4 sm:p-5">
				<div class="flex items-center justify-between">
					<div class="flex items-center gap-2"><KeyRound size={17} class="text-[#0b6b45]" /><p class="text-sm font-extrabold">Sabi Key</p></div>
					{#if active && (sub.plan === 'family-plus' || sub.plan === 'school' || sub.plan === 'school-xl')}
						<span class="pill text-[0.54rem]">{sub.keyUses}/{sub.keyMax} seats used</span>
					{/if}
				</div>

				{#if active && sub.key}
					<p class="mt-1 text-[0.68rem] text-slate">Share this key. Anyone who pastes it joins {NAME[sub.plan]} and rides on your expiry date — {expiryDate()}.</p>
					<div class="mt-3 flex flex-wrap items-center gap-2">
						<code class="flex-1 rounded-xl border-2 border-dashed border-[#0b6b45] bg-[#f2fbdf] px-3 py-2.5 font-mono text-sm font-extrabold tracking-wider text-[#256b16]">{sub.key}</code>
						<button class="btn btn-primary btn-sm" onclick={copyKey}>{copied ? 'Copied!' : 'Copy key'}</button>
					</div>
					<div class="mt-3 grid grid-cols-3 gap-2 text-center">
						<div class="rounded-xl bg-[#f7f5ec] p-2"><p class="display text-lg font-semibold">{sub.keyUses}</p><p class="text-[0.54rem] font-bold uppercase tracking-wider text-slate">Joined</p></div>
						<div class="rounded-xl bg-[#f7f5ec] p-2"><p class="display text-lg font-semibold">{Math.max(0, sub.keyMax - sub.keyUses)}</p><p class="text-[0.54rem] font-bold uppercase tracking-wider text-slate">Seats free</p></div>
						<div class="rounded-xl bg-[#f7f5ec] p-2"><p class="display text-lg font-semibold">{sub.keyMax}</p><p class="text-[0.54rem] font-bold uppercase tracking-wider text-slate">Seat cap</p></div>
					</div>
				{:else if active && sub.joinedVia}
					<p class="mt-1 text-[0.68rem] text-slate">You are a member through key <span class="font-mono font-extrabold">{sub.joinedVia}</span>. Your access ends {expiryDate()} together with the plan owner.</p>
					<button class="btn btn-ghost btn-sm mt-3" onclick={() => { leaveJoinedPlan(); toast('You left the shared plan', 'info', '👋'); }}><LogOut size={14} /> Leave shared plan</button>
				{:else}
					<p class="mt-1 text-[0.68rem] text-slate">Have a Sabi Key from a family member or your school? Paste it below to join their plan instantly.</p>
					<div class="mt-3 flex gap-2">
						<input class="input flex-1 font-mono uppercase" placeholder="SABI-FAM-XXXX-XXXX" bind:value={keyInput} aria-label="Sabi Key" onkeydown={(e) => e.key === 'Enter' && redeem()} />
						<button class="btn btn-primary btn-sm" onclick={redeem}><KeyRound size={14} /> Join plan</button>
					</div>
					<p class="mt-2 text-[0.6rem] text-slate">Demo keys to try: <button class="font-mono font-extrabold text-[#0b6b45] underline" onclick={() => (keyInput = 'SABI-FAM-2026')}>SABI-FAM-2026</button> · <button class="font-mono font-extrabold text-[#0b6b45] underline" onclick={() => (keyInput = 'SABI-SCH-150')}>SABI-SCH-150</button></p>
				{/if}
			</div>

			<!-- Plans -->
			<div class="card p-4 sm:p-5">
				<div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
					<div>
						<h2 class="display text-lg font-semibold">Choose your plan</h2>
						<p class="text-[0.68rem] text-slate">All prices in Nigerian Naira. No hidden fees.</p>
					</div>
				</div>
				<div class="mt-4 grid gap-3 sm:grid-cols-2">
					{#each pricingPlans as plan}
						<div class={`relative rounded-2xl border p-4 ${plan.highlight ? 'border-forest bg-[#f2fbdf]' : 'border-[#e5e0d1] bg-white'}`}>
							{#if plan.highlight}<span class="absolute -top-2.5 left-4 rounded-full bg-lime px-2 py-0.5 text-[0.54rem] font-extrabold uppercase tracking-wider text-ink">Most popular</span>{/if}
							<div class="flex items-center justify-between">
								<p class="text-sm font-extrabold">{plan.name}</p>
								{#if sub.plan === plan.id && active}<span class="pill text-[0.52rem]">Current</span>{/if}
							</div>
							<div class="mt-1 flex items-end gap-1">
								<span class="display text-2xl font-semibold">{formatNaira(plan.price)}</span>
								<span class="pb-1 text-[0.6rem] font-bold text-slate">{plan.cadence}</span>
							</div>
							<ul class="mt-2 space-y-1">
								{#each plan.features.slice(0, 4) as f}<li class="flex items-start gap-1 text-[0.66rem] font-semibold text-[#3f564b]"><Check size={11} class="mt-0.5 shrink-0 text-emerald" /> {f}</li>{/each}
							</ul>
							<button class={`btn btn-sm mt-3 w-full ${plan.highlight ? 'btn-primary' : 'btn-ghost'}`} onclick={() => { checkout = { plan: plan.id as 'sabi-day' | 'family-plus' | 'school' | 'school-xl' }; }}>
								{plan.cta}
							</button>
						</div>
					{/each}
				</div>
			</div>

			<!-- Billing history -->
			<div class="card overflow-hidden">
				<div class="flex items-center justify-between border-b border-[#eee9dc] px-4 py-3">
					<h2 class="display text-base font-semibold">Billing history</h2>
					<span class="pill text-[0.56rem]">{sub.history.length} records</span>
				</div>
				{#if sub.history.length}
					<div class="divide-y divide-[#f4f1e6]">
						{#each sub.history as h}
							<div class="flex flex-wrap items-center gap-2 px-4 py-3">
								<div class="min-w-0 flex-1">
									<p class="text-[0.74rem] font-extrabold">{h.date}</p>
									<p class="text-[0.6rem] text-slate">{h.ref} · {h.method}</p>
								</div>
								<span class={`pill text-[0.54rem] ${h.status === 'Paid' ? '' : 'pill-gold'}`}>{h.status}</span>
								<span class="w-20 text-right text-[0.72rem] font-extrabold">{h.amount ? formatNaira(h.amount) : 'Free'}</span>
								<button class="text-slate" aria-label="Download receipt" onclick={() => toast('Receipt downloaded', 'success', '🧾')}><ExternalLink size={14} /></button>
							</div>
						{/each}
					</div>
				{:else}
					<p class="px-4 py-5 text-center text-[0.7rem] text-slate">No payments yet. Your ₦100 Day Pass receipts will appear here.</p>
				{/if}
			</div>

			<!-- Demo controls -->
			<div class="rounded-2xl border border-dashed border-[#d9d2bd] bg-[#fbf9f1] p-3.5">
				<div class="flex flex-wrap items-center justify-between gap-2">
					<div>
						<p class="text-[0.7rem] font-extrabold">Demo controls</p>
						<p class="text-[0.6rem] text-slate">See what happens when a plan expires — every key locks.</p>
					</div>
					<button class="btn btn-ghost btn-sm" onclick={() => { simulateExpiry(); toast('Plan expired — the lock is now active everywhere', 'info', '🔒'); }}><Clock size={13} /> Simulate expiry</button>
				</div>
			</div>
		</div>

		<div class="space-y-4">
			<div class="card p-4 sm:p-5">
				<div class="flex items-center gap-2"><ShieldCheck size={17} class="text-[#0b6b45]" /><p class="text-sm font-extrabold">Secure payments</p></div>
				<p class="mt-1 text-[0.68rem] leading-relaxed text-slate">Payments are processed in Naira by Paystack and Flutterwave. Sabify never stores your full card details.</p>
				<div class="mt-3 flex flex-wrap gap-1.5">
					{#each ['Paystack', 'Flutterwave', 'Visa', 'Mastercard', 'Bank transfer', 'USSD'] as c}<span class="chip text-[0.62rem]">{c}</span>{/each}
				</div>
			</div>

			<div class="card p-4 sm:p-5">
				<p class="text-sm font-extrabold">What ₦100 unlocks today</p>
				<ul class="mt-2 space-y-2">
					{#each ['Unlimited lessons across 8 subjects', 'All 15 games — including 3D Chess & Ludo', 'Daily puzzles: Sudoku, Tango, Queens, Crossclimb, Pinpoint', 'AI study buddy with hints', 'Weekly parent report', 'Everything locks cleanly after 24 hours'] as f}
						<li class="flex items-start gap-1.5 text-[0.7rem] font-semibold text-[#3f564b]"><Check size={12} class="mt-0.5 shrink-0 text-emerald" /> {f}</li>
					{/each}
				</ul>
				<div class="mt-3 rounded-xl bg-[#f2fbdf] p-2.5 text-[0.64rem] font-bold text-[#256b16]">₦100 is one bottle of minerals — and a full day of learning.</div>
			</div>

			<div class="relative overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-[#e9ffc0] to-[#c9f26b] p-4">
				<div class="flex items-center justify-between">
					<div>
						<p class="text-sm font-extrabold text-[#3f564b]">Family Plus</p>
						<p class="display mt-1 text-2xl font-semibold text-ink">₦5,000<span class="text-xs">/mo</span></p>
						<p class="text-[0.66rem] text-[#3f564b]/80">One Sabi Key for up to 4 members. Same expiry for everyone.</p>
					</div>
					<Mascot size={70} expression="wink" />
				</div>
				<button class="btn btn-primary btn-sm mt-3" onclick={() => { checkout = { plan: 'family-plus' }; }}>Upgrade to Family Plus</button>
			</div>

			<div class="card p-4">
				<p class="text-sm font-extrabold">Need help?</p>
				<p class="mt-1 text-[0.68rem] text-slate">Questions about billing, school invoices or refunds? Our team replies within one working day.</p>
				<a href="mailto:billing@sabify.ng" class="btn btn-ghost btn-sm mt-2 w-full">Email billing@sabify.ng</a>
			</div>

			<div class="card p-4">
				<p class="text-sm font-extrabold">Auto-lock, always</p>
				<p class="mt-1 text-[0.68rem] leading-relaxed text-slate">Day Passes lock after 24 hours. Monthly plans lock at their expiry date — and every Sabi Key under the plan locks with it. Your progress stays saved on the free plan.</p>
			</div>
		</div>
	</div>
</div>

<!-- Checkout -->
<Modal open={checkout !== null} title="Complete your payment" subtitle="Secure checkout · prices in Naira" onclose={() => (checkout = null)}>
	{#if checkout}
		<div class="space-y-4">
			<div class="rounded-2xl bg-[#f2fbdf] p-3">
				<div class="flex items-center justify-between"><span class="text-sm font-extrabold">{NAME[checkout.plan]}</span><span class="display text-lg font-semibold">{formatNaira(priceOf(checkout.plan))}</span></div>
				<p class="text-[0.64rem] text-slate">{cadenceOf(checkout.plan)} · locks automatically afterwards</p>
			</div>
			<div>
				<span class="label">Payment method</span>
				<div class="grid grid-cols-3 gap-2">
					{#each [{ id: 'paystack', l: 'Paystack', e: '💳' }, { id: 'transfer', l: 'Transfer', e: '🏦' }, { id: 'ussd', l: 'USSD', e: '📱' }] as m}
						<button class={`rounded-xl border-2 p-2.5 text-center text-[0.66rem] font-extrabold ${method === m.id ? 'border-forest bg-[#f2fbdf]' : 'border-[#e9e4d6] bg-white'}`} onclick={() => (method = m.id)}>
							<span class="block text-lg">{m.e}</span>{m.l}
						</button>
					{/each}
				</div>
			</div>
			{#if method === 'paystack'}
				<div class="grid gap-2">
					<div><label class="label" for="card">Card number</label><input id="card" class="input" placeholder="4242 4242 4242 4242" value="4242 4242 4242 4242" /></div>
					<div class="grid grid-cols-2 gap-2">
						<div><label class="label" for="exp">Expiry</label><input id="exp" class="input" placeholder="MM / YY" value="12 / 28" /></div>
						<div><label class="label" for="cvv">CVV</label><input id="cvv" class="input" placeholder="123" value="123" /></div>
					</div>
				</div>
			{:else if method === 'transfer'}
				<div class="rounded-2xl bg-[#f7f5ec] p-3 text-xs">
					<p class="font-extrabold">Transfer to your virtual account</p>
					<p class="mt-1 text-slate">Bank: Providus Bank</p>
					<p class="text-slate">Account: 9901 2345 67</p>
					<p class="text-slate">Name: Sabify Technologies</p>
				</div>
			{:else}
				<div class="rounded-2xl bg-[#f7f5ec] p-3 text-xs">
					<p class="font-extrabold">Dial on your phone</p>
					<p class="mt-1 display text-lg font-semibold">*737*000*{priceOf(checkout.plan)}#</p>
					<p class="text-slate">Follow the prompts to approve the payment.</p>
				</div>
			{/if}
			<button class="btn btn-primary w-full" onclick={pay} disabled={paying}>
				{#if paying}Processing…{:else}<Lock size={15} /> Pay {formatNaira(priceOf(checkout.plan))}{/if}
			</button>
			<p class="text-center text-[0.6rem] text-slate">By paying you agree to the Terms and Privacy Policy. This is a demo checkout — no real charge is made.</p>
		</div>
	{/if}
</Modal>

<Modal open={cancelOpen} title="Lock your plan?" subtitle="Access ends immediately." onclose={() => (cancelOpen = false)}>
	<div class="space-y-3">
		<p class="text-sm leading-relaxed text-[#3f564b]">Your access — and every Sabi Key under this plan — locks right away. All lesson progress and badges stay saved.</p>
		<div class="rounded-2xl bg-[#fff8e8] p-3 text-[0.7rem] text-[#7a4f00]">Tip: the ₦100 Day Pass brings everything back any day you want.</div>
		<div class="flex gap-2">
			<button class="btn btn-ghost flex-1" onclick={() => (cancelOpen = false)}>Keep my plan</button>
			<button class="btn btn-danger flex-1" onclick={cancelPlan}>Yes, lock it</button>
		</div>
	</div>
</Modal>
