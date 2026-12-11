<script lang="ts">
	import { onMount } from 'svelte';
	import { GraduationCap, Mail, MapPin, Users } from '@lucide/svelte';
	import { convexConfigured, convexQuery } from '$lib/backend/convex';
	import EmptyState from '$lib/components/EmptyState.svelte';

	type School = {
		name: string;
		city: string;
		state: string;
		contactEmail: string;
		seats: number;
		status: 'trial' | 'active' | 'paused';
		createdAt: number;
		classes: number;
	};
	type Overview = { total: number; active: number; trial: number; totalSeats: number; schools: School[] };

	let data = $state<Overview | null>(null);
	let loading = $state(true);
	let unavailable = $state(false);

	onMount(async () => {
		if (!convexConfigured) {
			unavailable = true;
			loading = false;
			return;
		}
		const result = await convexQuery<Overview>('analytics.schoolsOverview', {});
		if (result) data = result;
		else unavailable = true;
		loading = false;
	});

	const statusPill: Record<School['status'], string> = {
		active: 'pill pill-green',
		trial: 'pill pill-gold',
		paused: 'pill pill-coral'
	};
</script>

<svelte:head><title>Schools · Admin · Sabify</title></svelte:head>

<div class="space-y-5">
	<div>
		<h1 class="display text-2xl font-semibold sm:text-3xl">School workspaces</h1>
		<p class="mt-1 text-sm text-slate">Every school on the platform — workspace status, seats and classes. Records live in the school data contract shared with the E-WIN Hub.</p>
	</div>

	{#if loading}
		<div class="card p-6 text-sm font-bold text-slate">Loading schools…</div>
	{:else if unavailable}
		<EmptyState
			emoji="🏫"
			title="School data is unavailable right now"
			body="The Convex school workspace service could not be reached from this deployment, so no school records can be listed. Learner accounts and authentication are unaffected — they run on the primary account store."
		/>
	{:else if data && data.schools.length === 0}
		<EmptyState
			emoji="🏫"
			title="No schools yet"
			body="No school workspace has been created. When a school account is provisioned, it will appear here with its seats, status and classes."
		/>
	{:else if data}
		<div class="grid gap-3 sm:grid-cols-3">
			<div class="card p-4">
				<p class="text-[0.72rem] font-extrabold uppercase tracking-wider text-slate">Schools</p>
				<p class="display mt-1 text-2xl font-semibold">{data.total}</p>
				<p class="text-sm text-slate">{data.active} active · {data.trial} on trial</p>
			</div>
			<div class="card p-4">
				<p class="flex items-center gap-1.5 text-[0.72rem] font-extrabold uppercase tracking-wider text-slate"><Users size={13} /> Licensed seats</p>
				<p class="display mt-1 text-2xl font-semibold">{data.totalSeats.toLocaleString('en-NG')}</p>
				<p class="text-sm text-slate">Across every workspace</p>
			</div>
			<div class="card p-4">
				<p class="flex items-center gap-1.5 text-[0.72rem] font-extrabold uppercase tracking-wider text-slate"><GraduationCap size={13} /> Classes</p>
				<p class="display mt-1 text-2xl font-semibold">{data.schools.reduce((sum, s) => sum + s.classes, 0)}</p>
				<p class="text-sm text-slate">Teacher-led classes</p>
			</div>
		</div>

		<div class="card overflow-hidden">
			<div class="overflow-x-auto">
				<table class="w-full min-w-[640px] text-left text-sm">
					<thead>
						<tr class="border-b border-[#ece7d8] text-[0.72rem] font-extrabold uppercase tracking-wider text-slate">
							<th class="px-4 py-3">School</th>
							<th class="px-4 py-3">Location</th>
							<th class="px-4 py-3">Contact</th>
							<th class="px-4 py-3">Seats</th>
							<th class="px-4 py-3">Classes</th>
							<th class="px-4 py-3">Status</th>
						</tr>
					</thead>
					<tbody>
						{#each data.schools as school}
							<tr class="border-b border-[#f3efe2] last:border-0">
								<td class="px-4 py-3 font-bold text-ink">{school.name}</td>
								<td class="px-4 py-3 text-slate"><span class="inline-flex items-center gap-1"><MapPin size={13} />{school.city}, {school.state}</span></td>
								<td class="px-4 py-3 text-slate"><span class="inline-flex items-center gap-1"><Mail size={13} />{school.contactEmail}</span></td>
								<td class="px-4 py-3 text-slate">{school.seats.toLocaleString('en-NG')}</td>
								<td class="px-4 py-3 text-slate">{school.classes}</td>
								<td class="px-4 py-3"><span class={statusPill[school.status]}>{school.status}</span></td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</div>
	{/if}
</div>
