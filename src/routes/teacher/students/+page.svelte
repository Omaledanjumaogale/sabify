<script lang="ts">
	import { BookOpen, ChevronRight, KeyRound, Plus, Users } from '@lucide/svelte';
	import StatCard from '$lib/components/StatCard.svelte';

	const steps = [
		{ icon: Plus, title: 'Create a class', body: 'Name the class and year group. Sabify generates a short join code that you can share with learners.' },
		{ icon: KeyRound, title: 'Learners join with the code', body: 'A learner enters the code from Profile → Class. You approve the request before any work is visible.' },
		{ icon: BookOpen, title: 'Assign and track', body: 'Assignments, submissions and mastery appear here as soon as the class is active.' }
	];
</script>

<svelte:head><title>Classes & learners · Sabify for teachers</title></svelte:head>

<div class="space-y-5">
	<div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
		<div>
			<p class="eyebrow">Teacher workspace</p>
			<h1 class="mt-1 display text-2xl font-semibold sm:text-3xl">Classes & learners</h1>
			<p class="mt-1 text-sm text-slate">No classes yet. Create your first class to start enrolling learners.</p>
		</div>
		<a href="/teacher/assignments" class="btn btn-ghost btn-sm"><BookOpen size={14} /> Assignments</a>
	</div>

	<div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
		<StatCard label="Classes" value="0" emoji="🏫" tone="bg-[#e9fbf1]" sub="None created" />
		<StatCard label="Learners" value="0" emoji="👩🏾‍🎓" tone="bg-[#eaf8ff]" sub="No enrolments" />
		<StatCard label="Active this week" value="0" emoji="🔥" tone="bg-[#fff1e6]" sub="No activity" />
		<StatCard label="Need support" value="0" emoji="⚠️" tone="bg-[#fff0ee]" sub="No one flagged" />
	</div>

	<div class="card flex flex-col items-center px-5 py-12 text-center">
		<span class="grid h-16 w-16 place-items-center rounded-full bg-[#f2fbdf] text-3xl">🏫</span>
		<h2 class="mt-3 display text-xl font-semibold">Create your first class</h2>
		<p class="mt-1 max-w-md text-sm leading-relaxed text-slate">When you create a class, Sabify gives you a join code. Learners enter it from their profile, and you approve them before their work appears.</p>
		<div class="mt-4 flex flex-wrap justify-center gap-2">
			<a href="/teacher/settings" class="btn btn-primary btn-sm"><Plus size={15} /> Class settings</a>
			<a href="/teacher/assignments" class="btn btn-ghost btn-sm">Plan an assignment</a>
		</div>
	</div>

	<div class="card p-5">
		<div class="flex items-center gap-2"><Users size={17} class="text-forest" /><h2 class="display text-base font-semibold">How classes work</h2></div>
		<div class="mt-3 grid gap-3 sm:grid-cols-3">
			{#each steps as step, i}
				<div class="rounded-xl bg-[#faf8f0] p-3">
					<div class="flex items-center gap-2"><span class="grid h-8 w-8 place-items-center rounded-full bg-white text-forest"><step.icon size={15} /></span><span class="text-[0.7rem] font-extrabold uppercase tracking-wider text-slate">Step {i + 1}</span></div>
					<p class="mt-2 text-sm font-extrabold">{step.title}</p>
					<p class="mt-1 text-[0.8rem] leading-relaxed text-slate">{step.body}</p>
				</div>
			{/each}
		</div>
		<a href="/teacher/analytics" class="mt-3 inline-flex items-center gap-1 text-[0.78rem] font-extrabold text-forest">See what analytics will show <ChevronRight size={13} /></a>
	</div>
</div>
