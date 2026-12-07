<script lang="ts">
	import { ArrowRight, Bell, BookOpen, ChevronRight, Clock, Plus, ShieldCheck, Sparkles, Target, Users } from '@lucide/svelte';
	import { session } from '$lib/stores/session';
	import { firstNameOf } from '$lib/data/account';

	let user = $derived($session.user);
	let firstName = $derived(user ? firstNameOf(user) : 'there');
	let dateLabel = new Date().toLocaleDateString('en-NG', { weekday: 'long', day: 'numeric', month: 'long' });

	const setupSteps = [
		{ icon: Users, title: 'Link your learner', body: 'Open Children and add your child with the E-WIN ID on their profile. One family account can hold up to four learners.', href: '/parent/children', cta: 'Add a child' },
		{ icon: BookOpen, title: 'See real progress', body: 'Once linked, lessons completed, accuracy, streaks and weekly minutes appear here — pulled from your child’s account, never estimated.', href: '/parent/reports', cta: 'Open reports' },
		{ icon: ShieldCheck, title: 'Set healthy limits', body: 'Choose daily screen-time limits and quiet hours. Changes apply the next time your child signs in.', href: '/parent/children', cta: 'Manage limits' }
	];
</script>

<svelte:head><title>Parent overview · Sabify</title></svelte:head>

<div class="space-y-5">
	<div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
		<div>
			<p class="text-[0.72rem] font-extrabold uppercase tracking-[0.14em] text-slate">Family dashboard · {dateLabel}</p>
			<h1 class="mt-1 display text-2xl font-semibold sm:text-3xl">Good morning, {firstName}</h1>
			<p class="mt-1 max-w-2xl text-sm leading-relaxed text-slate">Your family hub for progress, reports and healthy screen time. Nothing here is pre-filled — it updates as soon as a learner is linked.</p>
		</div>
		<div class="flex flex-wrap gap-2">
			<a href="/parent/reports" class="btn btn-ghost btn-sm"><BookOpen size={15} /> Weekly reports</a>
			<a href="/parent/children" class="btn btn-primary btn-sm"><Plus size={15} /> Add child</a>
		</div>
	</div>

	<div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
		{#each [{ l: 'Linked learners', v: '0', e: '👧' }, { l: 'Weekly minutes', v: '0', e: '⏱️' }, { l: 'Reports ready', v: '0', e: '📊' }, { l: 'Screen-time rules', v: '0', e: '🛡️' }] as s}
			<div class="card p-4">
				<p class="text-[0.72rem] font-extrabold uppercase tracking-wider text-slate">{s.e} {s.l}</p>
				<p class="mt-1 display text-2xl font-semibold">{s.v}</p>
			</div>
		{/each}
	</div>

	<div class="grid gap-4 xl:grid-cols-[1.45fr_1fr]">
		<div class="space-y-4">
			<div class="card overflow-hidden">
				<div class="relative overflow-hidden bg-gradient-to-br from-[#0b2b1f] via-[#15452f] to-[#255f43] p-5 text-white sm:p-7">
					<div class="pointer-events-none absolute -right-16 -top-20 h-60 w-60 rounded-full bg-lime/15 blur-3xl"></div>
					<div class="relative flex items-start gap-3">
						<span class="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white/10"><Users size={21} class="text-lime" /></span>
						<div>
							<p class="eyebrow !text-lime">Get started</p>
							<h2 class="mt-1 display text-xl font-semibold sm:text-2xl">Link your first learner</h2>
							<p class="mt-2 max-w-xl text-sm leading-relaxed text-white/65">Ask your child to open <strong class="text-white">Profile → E-WIN ID</strong>, then add that ID from the Children page. You will only ever see progress for learners who approve the link.</p>
						</div>
					</div>
					<a href="/parent/children" class="btn btn-lime btn-sm relative mt-4">Add a child <ArrowRight size={14} /></a>
				</div>
				<div class="divide-y divide-[#f4f1e6]">
					{#each setupSteps as step}
						<a href={step.href} class="flex items-start gap-3 px-4 py-4 transition hover:bg-[#fafcf5] sm:px-5">
							<span class="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#f4f8ec] text-forest"><step.icon size={17} /></span>
							<div class="min-w-0 flex-1">
								<p class="text-sm font-extrabold">{step.title}</p>
								<p class="mt-0.5 text-[0.8rem] leading-relaxed text-slate">{step.body}</p>
							</div>
							<span class="mt-1 hidden items-center gap-1 text-[0.74rem] font-extrabold text-forest sm:flex">{step.cta} <ChevronRight size={13} /></span>
						</a>
					{/each}
				</div>
			</div>

			<div class="grid gap-3 sm:grid-cols-2">
				<div class="card p-4">
					<div class="flex items-center gap-2"><Target size={16} class="text-[#7a4f00]" /><p class="text-sm font-extrabold">Teacher notes</p></div>
					<p class="mt-1.5 text-sm leading-relaxed text-slate">Notes shared by your child’s teacher will appear here. Teachers choose what to share; private class data stays in school.</p>
					<a href="/parent/reports" class="btn btn-ghost btn-sm mt-3"><Clock size={13} /> View reports</a>
				</div>
				<div class="card p-4">
					<div class="flex items-center gap-2"><ShieldCheck size={16} class="text-[#0b6b45]" /><p class="text-sm font-extrabold">Screen time</p></div>
					<p class="mt-1.5 text-sm leading-relaxed text-slate">No limits set yet. Choose a daily cap and quiet hours so learning stays healthy and predictable.</p>
					<a href="/parent/children" class="btn btn-ghost btn-sm mt-3"><ShieldCheck size={13} /> Set a limit</a>
				</div>
			</div>
		</div>

		<div class="space-y-4">
			<div class="relative overflow-hidden rounded-[1.75rem] bg-[#0b2b1f] p-4 text-white">
				<div class="pointer-events-none absolute -right-12 -top-16 h-44 w-44 rounded-full bg-lime/15 blur-2xl"></div>
				<div class="relative flex items-center gap-2"><Sparkles size={16} class="text-lime" /><p class="text-sm font-extrabold">Weekly insight</p></div>
				<p class="relative mt-2 text-sm leading-relaxed text-white/65">Once a learner is linked, this card summarises the week in plain language: strongest subject, accuracy trend and one skill worth practising at home.</p>
				<p class="relative mt-3 text-[0.76rem] font-bold text-white/40">No learner data yet</p>
			</div>

			<div class="card p-4 sm:p-5">
				<div class="flex items-center gap-2"><Bell size={16} class="text-forest" /><p class="text-sm font-extrabold">Family reminders</p></div>
				<div class="mt-2 rounded-xl bg-[#faf8f0] p-3 text-sm leading-relaxed text-slate">Assignments, reports and renewal dates will show up here. <a href="/parent/children" class="font-extrabold text-forest">Link a learner</a> to switch reminders on.</div>
			</div>

			<div class="card p-4 sm:p-5">
				<p class="text-sm font-extrabold">Quick controls</p>
				<div class="mt-2 grid gap-1.5">
					{#each [{ l: 'Children & limits', href: '/parent/children', e: '👧' }, { l: 'Progress reports', href: '/parent/reports', e: '📊' }, { l: 'Billing & plan', href: '/parent/billing', e: '💳' }, { l: 'Account settings', href: '/app/profile', e: '⚙️' }] as a}
						<a href={a.href} class="flex items-center gap-2.5 rounded-xl border border-[#eee9dc] px-3 py-2.5 text-[0.8rem] font-bold transition hover:border-[#c9d7b8] hover:bg-[#fafcf5]"><span>{a.e}</span>{a.l}<ChevronRight size={13} class="ml-auto text-slate" /></a>
					{/each}
				</div>
			</div>

			<div class="relative overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-[#e9ffc0] to-[#c9f26b] p-4">
				<p class="text-sm font-extrabold text-[#3f564b]">Plan: {user?.plan ?? 'Free'}</p>
				<p class="mt-1 text-[0.8rem] leading-snug text-[#3f564b]/80">Family plans cover up to four learners with sibling leaderboards and advanced controls. Upgrade only when you need it.</p>
				<a href="/app/subscription" class="btn btn-primary btn-sm mt-3">View plans</a>
			</div>
		</div>
	</div>
</div>
