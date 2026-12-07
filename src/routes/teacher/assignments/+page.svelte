<script lang="ts">
	import { BookOpen, ClipboardList, Plus } from '@lucide/svelte';
	import StatCard from '$lib/components/StatCard.svelte';

	let tab = $state('All');
</script>

<svelte:head><title>Assignments · Sabify for teachers</title></svelte:head>

<div class="space-y-5">
	<div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
		<div>
			<p class="eyebrow">Teacher workspace</p>
			<h1 class="mt-1 display text-2xl font-semibold sm:text-3xl">Assignments</h1>
			<p class="mt-1 text-sm text-slate">Create, publish and grade work for your classes.</p>
		</div>
		<a href="/teacher/students" class="btn btn-primary btn-sm"><Plus size={15} /> Start with a class</a>
	</div>

	<div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
		<StatCard label="Active" value="0" emoji="📋" tone="bg-[#e9fbf1]" sub="Nothing due" />
		<StatCard label="Drafts" value="0" emoji="✏️" tone="bg-[#eaf8ff]" sub="No drafts" />
		<StatCard label="Submissions" value="0" emoji="📥" tone="bg-[#fff1e6]" sub="None received" />
		<StatCard label="Graded" value="0" emoji="✅" tone="bg-[#fff4d2]" sub="Nothing to grade" />
	</div>

	<div class="flex gap-1 rounded-full bg-[#f1eee3] p-1 text-sm font-bold">
		{#each ['All', 'Active', 'Drafts', 'Graded'] as t}
			<button class={`flex-1 rounded-full px-3 py-1.5 ${tab === t ? 'bg-white shadow-soft' : 'text-slate'}`} onclick={() => (tab = t)}>{t}</button>
		{/each}
	</div>

	<div class="card flex flex-col items-center px-5 py-12 text-center">
		<span class="grid h-16 w-16 place-items-center rounded-full bg-[#eaf8ff] text-3xl">📋</span>
		<h2 class="mt-3 display text-xl font-semibold">No assignments yet</h2>
		<p class="mt-1 max-w-md text-sm leading-relaxed text-slate">Assignments can be created once a class exists. Pick a lesson or quiz from the curriculum, set a due date, and every enrolled learner is notified.</p>
		<a href="/teacher/students" class="btn btn-primary btn-sm mt-4">Create a class first</a>
	</div>

	<div class="card p-5">
		<div class="flex items-center gap-2"><BookOpen size={17} class="text-forest" /><h2 class="display text-base font-semibold">From the curriculum</h2></div>
		<p class="mt-1 text-sm leading-relaxed text-slate">Every assignment links to a real lesson or quiz, so submissions update mastery automatically. Browse the catalogue with your class in mind.</p>
		<a href="/app/subjects" class="btn btn-ghost btn-sm mt-3"><ClipboardList size={14} /> Browse subjects</a>
	</div>
</div>
