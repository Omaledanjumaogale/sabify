<script lang="ts">
	import { ArrowRight, KeyRound, ShieldCheck, Users } from '@lucide/svelte';

	const steps = [
		{ icon: KeyRound, title: 'Copy your child’s E-WIN ID', body: 'On your child’s profile, the E-WIN ID is shown under Account. It looks like EWIN-XXXX-XXXX.' },
		{ icon: Users, title: 'Send a link request', body: 'Add the ID here. Your child approves the request from their notifications — no password sharing, ever.' },
		{ icon: ShieldCheck, title: 'Set limits together', body: 'Daily minutes, quiet hours and report emails apply only to linked learners.' }
	];
</script>

<svelte:head><title>Children · Sabify for parents</title></svelte:head>

<div class="space-y-5">
	<div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
		<div>
			<p class="eyebrow">Family</p>
			<h1 class="mt-1 display text-2xl font-semibold sm:text-3xl">Your children</h1>
			<p class="mt-1 text-sm text-slate">No learners linked yet. Link a child to see progress and set healthy limits.</p>
		</div>
	</div>

	<div class="card flex flex-col items-center px-5 py-12 text-center">
		<span class="grid h-16 w-16 place-items-center rounded-full bg-[#f2fbdf] text-3xl">👧</span>
		<h2 class="mt-3 display text-xl font-semibold">Link your first learner</h2>
		<p class="mt-1 max-w-md text-sm leading-relaxed text-slate">Ask your child for the E-WIN ID on their profile. Linking is consent-based: your child approves before you can see any learning data.</p>
		<a href="/parent" class="btn btn-primary btn-sm mt-4">Back to family overview</a>
	</div>

	<div class="card p-5">
		<div class="flex items-center gap-2"><Users size={17} class="text-forest" /><h2 class="display text-base font-semibold">How linking works</h2></div>
		<div class="mt-3 grid gap-3 sm:grid-cols-3">
			{#each steps as step, i}
				<div class="rounded-xl bg-[#faf8f0] p-3">
					<div class="flex items-center gap-2"><span class="grid h-8 w-8 place-items-center rounded-full bg-white text-forest"><step.icon size={15} /></span><span class="text-[0.7rem] font-extrabold uppercase tracking-wider text-slate">Step {i + 1}</span></div>
					<p class="mt-2 text-sm font-extrabold">{step.title}</p>
					<p class="mt-1 text-[0.8rem] leading-relaxed text-slate">{step.body}</p>
				</div>
			{/each}
		</div>
		<p class="mt-3 text-[0.78rem] leading-relaxed text-slate">Screen-time controls and weekly report emails become available after the first learner approves your request.</p>
		<a href="/parent/reports" class="mt-2 inline-flex items-center gap-1 text-[0.78rem] font-extrabold text-forest">What reports include <ArrowRight size={13} /></a>
	</div>
</div>
