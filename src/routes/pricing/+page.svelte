<script lang="ts">
	import { ArrowRight, Check, Clock, KeyRound, Minus, School, ShieldCheck, Sparkles, Star, Users, Zap } from '@lucide/svelte';
	import LandingNav from '$lib/components/LandingNav.svelte';
	import Footer from '$lib/components/Footer.svelte';
	import Mascot from '$lib/components/Mascot.svelte';
	import { pricingPlans, faqs, testimonials } from '$lib/data/seed';
	import { formatNaira } from '$lib/utils';
	import { get } from 'svelte/store';
	import { session } from '$lib/stores/session';
	import { startSabifyCheckout, type PaymentProvider, type SabifyPlan } from '$lib/payments/checkout';

	let sessionState = $state(get(session));
	$effect(() => session.subscribe((v) => (sessionState = v)));
	let paying = $state('');
	let payError = $state('');
	let payNotice = $state('');

	async function pay(planId: SabifyPlan, provider: PaymentProvider) {
		paying = `${planId}:${provider}`;
		payError = '';
		payNotice = '';
		try {
			const outcome = await startSabifyCheckout(planId, provider);
			if (outcome.activated) payNotice = 'E-WIN wallet checkout complete — your plan is active now.';
		} catch (error) {
			payError = error instanceof Error ? error.message : 'Payment could not be completed. Please try again.';
		} finally {
			paying = '';
		}
	}

	let activeFaq = $state(0);

	const comparison = [
		{ feature: 'Access window', day: '24 hours', plus: 'Full month', school: 'Full month', xl: 'Full month' },
		{ feature: 'Lessons per week', day: 'Unlimited', plus: 'Unlimited', school: 'Unlimited', xl: 'Unlimited' },
		{ feature: 'Learning games', day: 'All 15', plus: 'All 15', school: 'All 15', xl: 'All 15' },
		{ feature: 'Daily puzzles (Sudoku, Tango, Queens…)', day: 'Unlimited', plus: 'Unlimited', school: 'Unlimited', xl: 'Unlimited' },
		{ feature: '3D games (Chess, Ludo, Juju Cards)', day: true, plus: true, school: true, xl: true },
		{ feature: 'AI study buddy (Agnes AI)', day: 'Included', plus: 'Included', school: 'Included', xl: 'Included' },
		{ feature: 'Weekly progress report', day: true, plus: true, school: true, xl: true },
		{ feature: 'Shareable Sabi Key', day: false, plus: '1 key · up to 4 members', school: 'Up to 150 students', xl: 'Up to 500 students' },
		{ feature: 'Parent screen-time controls', day: false, plus: true, school: true, xl: true },
		{ feature: 'Teacher dashboard & class analytics', day: false, plus: false, school: true, xl: true },
		{ feature: 'Multi-class analytics & exports', day: false, plus: false, school: false, xl: true },
		{ feature: 'Auto-lock when plan expires', day: 'After 24 hours', plus: true, school: true, xl: true }
	];
</script>

<svelte:head>
	<title>Pricing · Sabify</title>
	<meta name="description" content="Sabify pricing in Naira. Pay ₦100 for a 24-hour all-access Day Pass, ₦5,000/month Family Plus with a shareable Sabi Key, or school plans for 150–500 students." />
</svelte:head>

<LandingNav />

<main>
	<section class="mesh-hero relative overflow-hidden">
		<div class="container-page py-14 text-center sm:py-20">
			<p class="eyebrow justify-center">Pricing</p>
			<h1 class="mx-auto mt-3 max-w-3xl display text-4xl font-semibold leading-[1.02] sm:text-6xl">₦100 today.<br />A whole learning universe.</h1>
			<p class="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-slate sm:text-base">No card needed to look around. Pay <strong>₦100</strong> for a full 24-hour Day Pass, or go monthly with a <strong>Sabi Key</strong> your family or school can share. Everything locks itself when the plan ends — nothing to chase.</p>
		</div>
	</section>

	<section class="pb-16">
		<div class="container-page">
			<div class="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
				{#each pricingPlans as plan}
					<div class={`relative flex flex-col rounded-[1.9rem] border p-5 ${plan.highlight ? 'border-forest bg-[#0b2b1f] text-white shadow-lift xl:-translate-y-2' : 'border-[#e3ddca] bg-white'}`}>
						{#if plan.highlight}
							<span class="absolute -top-3 left-5 rounded-full bg-lime px-3 py-1 text-[0.75rem] font-extrabold uppercase tracking-wider text-ink">Most popular</span>
						{/if}
						<div class="flex items-center justify-between">
							<p class="text-[0.8rem] font-extrabold uppercase tracking-wider opacity-60">{plan.name}</p>
							{#if plan.id === 'sabi-day'}<Star size={15} class="text-[#ffc53d]" fill="currentColor" />{/if}
							{#if plan.id === 'family-plus'}<KeyRound size={15} class="text-[#0b6b45]" />{/if}
							{#if plan.id === 'school' || plan.id === 'school-xl'}<School size={15} class={plan.highlight ? 'text-lime' : 'text-[#0b6b45]'} />{/if}
						</div>
						<div class="mt-2 flex items-end gap-1">
							<span class="display text-3xl font-semibold">{formatNaira(plan.price)}</span>
							{#if plan.price > 0}<span class={`pb-1 text-[0.8rem] font-bold ${plan.highlight ? 'text-white/45' : 'text-slate'}`}>{plan.cadence}</span>{/if}
						</div>
						<p class={`mt-1 text-[0.72rem] leading-snug ${plan.highlight ? 'text-white/55' : 'text-slate'}`}>{plan.description}</p>
						<ul class="mt-4 flex-1 space-y-2">
							{#each plan.features as f}
								<li class="flex items-start gap-1.5 text-[0.72rem] font-semibold"><Check size={13} class={`mt-0.5 shrink-0 ${plan.highlight ? 'text-lime' : 'text-emerald'}`} /><span class={plan.highlight ? 'text-white/75' : 'text-[#3f564b]'}>{f}</span></li>
							{/each}
						</ul>
						{#if sessionState.user && plan.price > 0}
							<div class="mt-5 grid grid-cols-2 gap-2">
								{#each [['flutterwave', 'Flutterwave'], ['korapay', 'Korapay'], ['opay', 'OPay'], ['ewin-wallet', 'E-WIN wallet']] as [provider, label]}
									<button type="button" class="btn btn-sm {plan.highlight ? 'btn-lime' : 'btn-ghost'}" disabled={paying !== ''} onclick={() => pay(plan.id as SabifyPlan, provider as PaymentProvider)}>{paying === `${plan.id}:${provider}` ? 'Opening…' : label}</button>
								{/each}
							</div>
						{:else}
							<a href="/signup" class={`btn mt-5 ${plan.highlight ? 'btn-lime' : 'btn-ghost'} btn-sm`}>{plan.cta}</a>
						{/if}
					</div>
				{/each}
			</div>
			{#if payError}<p class="mt-4 text-center text-sm font-bold text-red-700" role="alert">{payError}</p>{/if}
			{#if payNotice}<p class="mt-4 text-center text-sm font-bold text-emerald-700" role="status">{payNotice}</p>{/if}
			<div class="mt-4 flex flex-wrap items-center justify-center gap-4 text-[0.8rem] font-bold text-slate">
				<span class="flex items-center gap-1"><Clock size={13} /> Day Pass locks itself after 24 hours</span>
				<span class="flex items-center gap-1"><ShieldCheck size={13} /> Flutterwave · Korapay · OPay via the E-WIN wallet</span>
				<span class="flex items-center gap-1"><Zap size={13} /> No hidden fees</span>
				<span class="flex items-center gap-1"><Users size={13} /> School invoices available</span>
			</div>
		</div>
	</section>

	<section class="section bg-[#f4f1e4]">
		<div class="container-page">
			<div class="mx-auto max-w-2xl text-center">
				<p class="eyebrow justify-center">Compare</p>
				<h2 class="mt-3 display text-3xl font-semibold sm:text-4xl">Exactly what you get.</h2>
			</div>
			<div class="mt-8 overflow-x-auto">
				<table class="w-full min-w-[780px] border-separate border-spacing-0 text-left">
					<thead>
						<tr>
							<th class="rounded-tl-2xl bg-white px-4 py-3 text-[0.8rem] font-extrabold uppercase tracking-wider text-slate">Feature</th>
							{#each ['Day Pass', 'Family Plus', 'School', 'School XL'] as h, hi}
								<th class={`bg-white px-4 py-3 text-center text-[0.8rem] font-extrabold uppercase tracking-wider ${h === 'Day Pass' ? 'text-forest' : 'text-slate'} ${hi === 3 ? 'rounded-tr-2xl' : ''}`}>{h}</th>
							{/each}
						</tr>
					</thead>
					<tbody>
						{#each comparison as row, i}
							<tr class={i % 2 === 0 ? 'bg-white/70' : 'bg-white'}>
								<td class="border-t border-[#eee9dc] px-4 py-3 text-[0.74rem] font-bold">{row.feature}</td>
								{#each [row.day, row.plus, row.school, row.xl] as value}
									<td class="border-t border-[#eee9dc] px-4 py-3 text-center">
										{#if value === true}
											<span class="inline-grid h-5 w-5 place-items-center rounded-full bg-[#e9fbf1] text-[#0b6b45]"><Check size={12} /></span>
										{:else if value === false}
											<span class="text-slate/40"><Minus size={14} /></span>
										{:else}
											<span class="text-[0.72rem] font-extrabold">{value}</span>
										{/if}
									</td>
								{/each}
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</div>
	</section>

	<section class="section">
		<div class="container-page grid gap-10 lg:grid-cols-2">
			<div>
				<p class="eyebrow">Sabi Keys</p>
				<h2 class="mt-3 display text-3xl font-semibold sm:text-4xl">One plan. One code. Everyone in.</h2>
				<p class="mt-3 text-sm leading-relaxed text-slate">Family Plus and School owners get a <strong>Sabi Key</strong> — a short code like <span class="rounded-md bg-[#f2fbdf] px-1.5 py-0.5 font-mono text-[0.7rem] font-extrabold text-[#256b16]">SABI-FAM-9K2M-Q4TX</span>. Anyone who pastes it joins the plan instantly and rides on the same expiry date. When the plan expires, every key locks itself automatically — no chasing anyone.</p>
				<div class="mt-5 space-y-2.5">
					{#each [
						{ e: '👨‍👩‍👧‍👦', t: 'Family Plus — ₦5,000/month', d: 'Up to 4 family members join with one key.' },
						{ e: '🏫', t: 'School — ₦10,000/month', d: 'Up to 150 students join with student keys.' },
						{ e: '🎒', t: 'School XL — ₦20,000/month', d: 'Between 1 and 500 students, unlimited keys within seats.' }
					] as k}
						<div class="flex items-start gap-3 rounded-2xl border border-[#e5e0d1] bg-white p-3.5">
							<span class="text-xl">{k.e}</span>
							<div><p class="text-[0.76rem] font-extrabold">{k.t}</p><p class="text-[0.8rem] text-slate">{k.d}</p></div>
						</div>
					{/each}
				</div>
				<a href="mailto:schools@sabify.ewinproject.org" class="btn btn-primary mt-5">Book a school tour <ArrowRight size={16} /></a>
			</div>
			<div class="card p-5">
				<div class="flex items-center gap-2"><Sparkles size={17} class="text-[#7a4f00]" /><p class="text-sm font-extrabold">What school leaders ask us</p></div>
				<div class="mt-3 space-y-3">
					{#each [
						{ q: 'Can we use our own curriculum?', a: 'Yes. We map your scheme of work to Sabify skills or build custom pathways with your academic team.' },
						{ q: 'What happens when our plan expires?', a: 'Every student Sabi Key locks at the same moment. Renew with one payment and the same keys come alive again.' },
						{ q: 'Can we start with 150 and grow?', a: 'Yes — upgrade to School XL (₦20,000/month) any time for 1–500 students. Your keys and data carry over.' },
						{ q: 'Is learner data safe?', a: 'Data is encrypted, access is role-based, and we sign a data processing agreement. No advertising, ever.' }
					] as item}
						<div class="rounded-2xl bg-[#f7f5ec] p-3">
							<p class="text-[0.74rem] font-extrabold">{item.q}</p>
							<p class="mt-1 text-[0.8rem] leading-relaxed text-slate">{item.a}</p>
						</div>
					{/each}
				</div>
			</div>
		</div>
	</section>

	<section class="section bg-[#f4f1e4]">
		<div class="container-page grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
			<div>
				<p class="eyebrow">Questions</p>
				<h2 class="mt-3 display text-3xl font-semibold">Before you commit.</h2>
				<div class="mt-5 flex items-center gap-3 rounded-2xl bg-white p-3.5">
					<Mascot size={54} expression="think" />
					<p class="text-xs font-semibold leading-snug text-[#3f564b]">“Still unsure? Start on the free plan. No card, no pressure — upgrade only when you need more.”</p>
				</div>
			</div>
			<div class="space-y-2.5">
				{#each faqs as faq, i}
					<div class="card overflow-hidden">
						<button class="flex w-full items-center justify-between gap-4 px-4 py-4 text-left" onclick={() => (activeFaq = activeFaq === i ? -1 : i)} aria-expanded={activeFaq === i}>
							<span class="text-sm font-extrabold leading-snug">{faq.q}</span>
							<span class={`text-lg text-slate transition ${activeFaq === i ? 'rotate-45' : ''}`}>+</span>
						</button>
						{#if activeFaq === i}<p class="px-4 pb-4 text-xs leading-relaxed text-slate">{faq.a}</p>{/if}
					</div>
				{/each}
			</div>
		</div>
	</section>

	<section class="pb-16">
		<div class="container-page">
			<div class="relative overflow-hidden rounded-[2.5rem] bg-[#0b2b1f] px-6 py-12 text-center text-white sm:px-10">
				<div class="pointer-events-none absolute -left-20 -top-20 h-72 w-72 rounded-full bg-lime/15 blur-3xl"></div>
				<Mascot size={110} expression="cheer" float />
				<h2 class="mt-3 display text-3xl font-semibold sm:text-4xl">Pay ₦100. Play all day.</h2>
				<p class="mx-auto mt-2 max-w-xl text-sm text-white/55">The Day Pass unlocks everything for 24 hours. Monthly plans add Sabi Keys for the whole family or school.</p>
				<div class="mt-5 flex flex-col justify-center gap-2 sm:flex-row">
					<a href="/signup" class="btn btn-lime btn-lg">Start with a Day Pass <ArrowRight size={18} /></a>
					<a href="/app" class="btn btn-white btn-lg">Start free</a>
				</div>
			</div>
		</div>
	</section>
</main>

<Footer />
