<script lang="ts">
	import { ArrowRight, BookOpen, ChevronRight, ClipboardList, Plus, Sparkles, Target, Users, Wand2 } from '@lucide/svelte';
	import { session } from '$lib/stores/session';
	import { firstNameOf } from '$lib/data/account';
	import StatCard from '$lib/components/StatCard.svelte';

	let user = $derived($session.user);
	let firstName = $derived(user ? firstNameOf(user) : 'there');

	const setupSteps = [
		{ icon: Users, title: 'Create a class', body: 'Name the class, pick a subject and year group. Sabify issues a join code your learners can enter from their profile.', href: '/teacher/students', cta: 'Open classes' },
		{ icon: ClipboardList, title: 'Set the first assignment', body: 'Choose a lesson or quiz from the curriculum, set a due date, and every learner in the class is notified instantly.', href: '/teacher/assignments', cta: 'New assignment' },
		{ icon: Target, title: 'Watch mastery build', body: 'Accuracy, streak and mastery move here as learners submit. Students below the support threshold are flagged automatically.', href: '/teacher/analytics', cta: 'Open analytics' }
	];
</script>

<svelte:head><title>Teacher dashboard · Sabify</title></svelte:head>

<div class="space-y-5">
	<div class="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
		<div>
			<p class="text-[0.72rem] font-extrabold uppercase tracking-[0.14em] text-slate">{new Date().toLocaleDateString('en-NG', { weekday: 'long', day: 'numeric', month: 'long' })} · Teacher workspace</p>
			<h1 class="mt-1 display text-2xl font-semibold sm:text-3xl">Good morning, {firstName}</h1>
			<p class="mt-1 max-w-2xl text-sm leading-relaxed text-slate">Set up your classes, assign real work and see how each learner is progressing. Figures start at zero until your first class joins.</p>
		</div>
		<div class="flex flex-wrap gap-2">
			<a href="/teacher/students" class="btn btn-ghost btn-sm"><Users size={14} /> Classes</a>
			<a href="/teacher/assignments" class="btn btn-primary btn-sm"><Plus size={15} /> New assignment</a>
		</div>
	</div>

	<div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
		<StatCard label="Learners" value="0" emoji="👩🏾‍🎓" tone="bg-[#e9fbf1]" sub="No class yet" />
		<StatCard label="Class mastery" value="0%" emoji="🎯" tone="bg-[#eaf8ff]" sub="Builds after submissions" />
		<StatCard label="Active this week" value="0/0" emoji="🔥" tone="bg-[#fff1e6]" sub="No learners enrolled" />
		<StatCard label="Need support" value="0" emoji="⚠️" tone="bg-[#fff0ee]" sub="No one flagged" />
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
							<h2 class="mt-1 display text-xl font-semibold sm:text-2xl">Set up your first class</h2>
							<p class="mt-2 max-w-xl text-sm leading-relaxed text-white/65">Everything on this dashboard is generated from real class activity. Create a class and share its join code — no sample learners, no invented statistics.</p>
						</div>
					</div>
					<a href="/teacher/students" class="btn btn-lime btn-sm relative mt-4">Create a class <ArrowRight size={14} /></a>
				</div>
				<div class="divide-y divide-[#f4f1e6]">
					{#each setupSteps as step}
						<a href={step.href} class="flex items-start gap-3 px-4 py-4 transition hover:bg-[#fafcf5] sm:px-5">
							<span class="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#f4f8ec] text-forest"><step.icon size={17} /></span>
							<div class="min-w-0 flex-1">
								<p class="text-sm font-extrabold">{step.title}</p>
								<p class="mt-0.5 text-sm leading-relaxed text-slate">{step.body}</p>
							</div>
							<span class="mt-1 hidden items-center gap-1 text-[0.74rem] font-extrabold text-forest sm:flex">{step.cta} <ChevronRight size={13} /></span>
						</a>
					{/each}
				</div>
			</div>

			<div class="grid gap-3 sm:grid-cols-2">
				<div class="card p-4">
					<div class="flex items-center justify-between">
						<div><h2 class="display text-base font-semibold">Class engagement</h2><p class="text-[0.8rem] text-slate">Average XP earned per day</p></div>
					</div>
					<div class="mt-8 rounded-xl border border-dashed border-[#dcd6c4] p-5 text-center text-sm text-slate">No activity yet. Daily XP appears here once learners start lessons.</div>
				</div>
				<div class="card p-4">
					<div class="flex items-center justify-between">
						<h2 class="display text-base font-semibold">Subject mastery</h2>
						<Target size={16} class="text-slate" />
					</div>
					<div class="mt-8 rounded-xl border border-dashed border-[#dcd6c4] p-5 text-center text-sm text-slate">Mastery per subject appears after the first graded quiz.</div>
				</div>
			</div>

			<div class="card overflow-hidden">
				<div class="flex flex-wrap items-center justify-between gap-2 border-b border-[#eee9dc] px-4 py-3">
					<div>
						<h2 class="display text-base font-semibold">Learners who need you</h2>
						<p class="text-[0.8rem] text-slate">Ranked by risk: low accuracy, low mastery or inactivity.</p>
					</div>
					<a href="/teacher/students" class="text-[0.74rem] font-extrabold text-forest">All learners</a>
				</div>
				<p class="px-4 py-6 text-sm leading-relaxed text-slate">No learners are flagged. Once your class submits work, anyone below the support threshold will appear here with the skill that needs attention.</p>
			</div>
		</div>

		<div class="space-y-4">
			<div class="relative overflow-hidden rounded-[1.75rem] bg-[#0b2b1f] p-4 text-white">
				<div class="pointer-events-none absolute -right-10 -top-14 h-40 w-40 rounded-full bg-lime/15 blur-2xl"></div>
				<div class="relative flex items-center gap-2"><Sparkles size={16} class="text-lime" /><p class="text-sm font-extrabold">Sabify insight</p></div>
				<p class="relative mt-2 text-sm leading-relaxed text-white/65">Insights are generated from your class's quiz attempts. Create a class and set an assignment to start collecting real evidence.</p>
				<p class="relative mt-3 text-[0.76rem] font-bold text-white/40">No class data yet</p>
			</div>

			<div class="card p-4 sm:p-5">
				<div class="flex items-center justify-between">
					<div class="flex items-center gap-2"><Users size={16} class="text-forest" /><p class="text-sm font-extrabold">Class join code</p></div>
				</div>
				<div class="mt-3 rounded-2xl border-2 border-dashed border-[#c9d7b8] bg-[#f2fbdf] p-4 text-center">
					<p class="display text-lg font-semibold text-forest">No class yet</p>
					<p class="mt-1 text-[0.8rem] text-slate">Create a class to generate a join code.</p>
				</div>
				<a href="/teacher/students" class="btn btn-ghost btn-sm mt-3 w-full">Create class</a>
			</div>

			<div class="card p-4 sm:p-5">
				<p class="text-sm font-extrabold">Quick actions</p>
				<div class="mt-2 grid gap-1.5">
					{#each [
						{ icon: Plus, label: 'Create an assignment', href: '/teacher/assignments' },
						{ icon: Wand2, label: 'Build a quiz with AI', href: '/teacher/studio' },
						{ icon: Target, label: 'Set a class challenge', href: '/teacher/analytics' },
						{ icon: BookOpen, label: 'Browse curriculum', href: '/app/subjects' }
					] as a}
						{@const Icon = a.icon}
						<a href={a.href} class="flex items-center gap-2.5 rounded-xl border border-[#eee9dc] px-3 py-2.5 text-[0.8rem] font-bold transition hover:border-[#c9d7b8] hover:bg-[#fafcf5]"><Icon size={14} class="text-forest" /> {a.label} <ChevronRight size={13} class="ml-auto text-slate" /></a>
					{/each}
				</div>
			</div>

			<div class="card p-4">
				<div class="flex items-center gap-2"><ClipboardList size={16} class="text-forest" /><p class="text-sm font-extrabold">Due this week</p></div>
				<p class="mt-1 text-sm text-slate">0 active assignments · 0 submissions</p>
				<a href="/teacher/assignments" class="btn btn-primary btn-sm mt-3 w-full">Create an assignment</a>
			</div>
		</div>
	</div>
</div>
