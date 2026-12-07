<script lang="ts">
	import { BarChart3, Target, TrendingUp } from '@lucide/svelte';
	import StatCard from '$lib/components/StatCard.svelte';
</script>

<svelte:head><title>Class analytics · Sabify for teachers</title></svelte:head>

<div class="space-y-5">
	<div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
		<div>
			<p class="eyebrow">Teacher workspace</p>
			<h1 class="mt-1 display text-2xl font-semibold sm:text-3xl">Class analytics</h1>
			<p class="mt-1 text-sm text-slate">Mastery, accuracy and engagement from real submissions.</p>
		</div>
		<a href="/teacher/students" class="btn btn-ghost btn-sm">Classes</a>
	</div>

	<div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
		<StatCard label="Average accuracy" value="—" emoji="🎯" tone="bg-[#e9fbf1]" sub="No submissions" />
		<StatCard label="Assignment completion" value="—" emoji="📋" tone="bg-[#eaf8ff]" sub="No assignments" />
		<StatCard label="Weekly active" value="0" emoji="🔥" tone="bg-[#fff1e6]" sub="No learners" />
		<StatCard label="Skill gaps" value="0" emoji="⚠️" tone="bg-[#fff0ee]" sub="Nothing flagged" />
	</div>

	<div class="card flex flex-col items-center px-5 py-12 text-center">
		<span class="grid h-16 w-16 place-items-center rounded-full bg-[#f2fbdf] text-3xl">📊</span>
		<h2 class="mt-3 display text-xl font-semibold">Analytics begin with a class</h2>
		<p class="mt-1 max-w-md text-sm leading-relaxed text-slate">Once learners join and submit work, this page shows mastery by skill, weekly engagement and the learners who need support. No sample cohort is shown.</p>
		<a href="/teacher/students" class="btn btn-primary btn-sm mt-4">Create a class</a>
	</div>

	<div class="grid gap-3 sm:grid-cols-3">
		{#each [{ icon: Target, t: 'Mastery by skill', b: 'See which skills the class has secured and which need re-teaching.' }, { icon: TrendingUp, t: 'Engagement trends', b: 'Weekly active learners, session length and completion.' }, { icon: BarChart3, t: 'Support list', b: 'Learners below the accuracy threshold, ranked by urgency.' }] as c}
			<div class="card p-4"><span class="grid h-9 w-9 place-items-center rounded-xl bg-[#f4f8ec] text-forest"><c.icon size={16} /></span><p class="mt-2 text-sm font-extrabold">{c.t}</p><p class="mt-1 text-[0.8rem] leading-relaxed text-slate">{c.b}</p></div>
		{/each}
	</div>
</div>
