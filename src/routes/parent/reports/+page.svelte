<script lang="ts">
	import { BookOpen, Mail, ShieldCheck } from '@lucide/svelte';

	let childId = $state('');
	let week = $state('This week');
</script>

<svelte:head><title>Weekly reports · Sabify for parents</title></svelte:head>

<div class="space-y-5">
	<div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
		<div>
			<p class="eyebrow">Weekly report</p>
			<h1 class="mt-1 display text-2xl font-semibold sm:text-3xl">Progress, in plain English.</h1>
			<p class="mt-1 text-sm text-slate">What your child learned, where they struggled and what to do next.</p>
		</div>
		<div class="flex flex-wrap gap-2">
			<select class="input !min-h-10 !w-auto !rounded-full !py-2 text-sm font-bold" bind:value={week} aria-label="Select week">
				<option>This week</option><option>Last week</option><option>2 weeks ago</option>
			</select>
			<a href="/parent/children" class="btn btn-ghost btn-sm">Link a learner</a>
		</div>
	</div>

	<div class="card flex flex-col items-center px-5 py-12 text-center">
		<span class="grid h-16 w-16 place-items-center rounded-full bg-[#eaf8ff] text-3xl">📊</span>
		<h2 class="mt-3 display text-xl font-semibold">No reports yet</h2>
		<p class="mt-1 max-w-md text-sm leading-relaxed text-slate">Reports are generated from real lesson and quiz activity. Link a learner and complete a lesson to receive the first one.</p>
		<a href="/parent/children" class="btn btn-primary btn-sm mt-4">Link a learner</a>
	</div>

	<div class="grid gap-3 sm:grid-cols-3">
		{#each [{ icon: BookOpen, t: 'What was learned', b: 'Lessons completed, skills practised and quiz accuracy for the week.' }, { icon: ShieldCheck, t: 'Where support helps', b: 'The one or two skills worth revisiting together at home.' }, { icon: Mail, t: 'Delivered weekly', b: 'A plain-language summary by email every Sunday, once email is configured.' }] as c}
			<div class="card p-4"><span class="grid h-9 w-9 place-items-center rounded-xl bg-[#f4f8ec] text-forest"><c.icon size={16} /></span><p class="mt-2 text-sm font-extrabold">{c.t}</p><p class="mt-1 text-[0.8rem] leading-relaxed text-slate">{c.b}</p></div>
		{/each}
	</div>
</div>
