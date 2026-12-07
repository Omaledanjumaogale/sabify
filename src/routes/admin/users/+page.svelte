<script lang="ts">
	import { onMount } from 'svelte';
	import { Download, Mail, Search } from '@lucide/svelte';
	import { toast } from '$lib/stores/toast';
	import Avatar from '$lib/components/Avatar.svelte';
	import Modal from '$lib/components/Modal.svelte';

	type Account = {
		id: string;
		name: string;
		email: string;
		role: 'learner' | 'teacher' | 'parent' | 'admin';
		grade?: string;
		avatar: string;
		provider: 'password' | 'google' | 'github';
		createdAt: number;
		onboardedAt?: number;
	};
	type Stats = {
		total: number;
		byRole: { learner: number; teacher: number; parent: number; admin: number };
		newThisWeek: number;
		users?: Account[];
	};

	let q = $state('');
	let role = $state('All roles');
	let users = $state<Account[]>([]);
	let stats = $state<Stats | null>(null);
	let detail = $state<Account | null>(null);
	let loading = $state(true);
	let error = $state('');

	let filtered = $derived(users.filter((p) => (role === 'All roles' || p.role === role.toLowerCase()) && (p.name.toLowerCase().includes(q.toLowerCase()) || p.email.toLowerCase().includes(q.toLowerCase()))));
	let counts = $derived({ learners: stats?.byRole.learner ?? 0, teachers: stats?.byRole.teacher ?? 0, parents: stats?.byRole.parent ?? 0, admins: stats?.byRole.admin ?? 0 });

	onMount(async () => {
		try {
			const response = await fetch('/api/admin/stats?full=1');
			if (!response.ok) {
				error = response.status === 401 || response.status === 403 ? 'Sign in as an administrator to view accounts.' : 'Could not load accounts.';
				return;
			}
			const data: Stats = await response.json();
			stats = data;
			users = data.users ?? [];
		} catch {
			error = 'Could not reach the Pages API from this device.';
		} finally {
			loading = false;
		}
	});

	function joined(account: Account): string {
		return new Date(account.createdAt).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' });
	}

	function exportCsv() {
		const header = ['Name', 'Email', 'Role', 'Grade', 'Provider', 'Joined', 'Onboarded'];
		const rows = filtered.map((p) => [p.name, p.email, p.role, p.grade ?? '', p.provider, joined(p), p.onboardedAt ? 'Yes' : 'No']);
		const csv = [header, ...rows].map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');
		const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
		const link = document.createElement('a');
		link.href = url;
		link.download = `sabify-accounts-${new Date().toISOString().slice(0, 10)}.csv`;
		link.click();
		URL.revokeObjectURL(url);
		toast(`Exported ${filtered.length} accounts`, 'success', '⬇️');
	}

	async function sendReset(account: Account) {
		const response = await fetch('/api/auth/reset', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: account.email }) }).catch(() => null);
		const data = await response?.json().catch(() => null);
		if (response?.ok) toast('Reset code requested. Delivery depends on the email provider.', 'success', '✉️');
		else toast(data?.error ?? 'Could not send a reset code.', 'error', '⚠️');
	}
</script>

<svelte:head><title>Users · Sabify admin</title></svelte:head>

<div class="space-y-5">
	<div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
		<div>
			<p class="eyebrow">People</p>
			<h1 class="mt-1 display text-2xl font-semibold sm:text-3xl">Accounts</h1>
			<p class="mt-1 text-sm text-slate">Every real account stored in Cloudflare KV. No seeded or demo users.</p>
		</div>
		<div class="flex gap-2">
			<button class="btn btn-ghost btn-sm" onclick={exportCsv} disabled={!filtered.length}><Download size={14} /> Export</button>
			<a href="/signup" class="btn btn-primary btn-sm">Open signup</a>
		</div>
	</div>

	<div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
		{#each [{ l: 'Learners', v: counts.learners, d: 'Learner accounts', e: '👩🏾‍🎓' }, { l: 'Teachers', v: counts.teachers, d: 'Teacher accounts', e: '👨🏾‍🏫' }, { l: 'Parents', v: counts.parents, d: 'Family accounts', e: '🏫' }, { l: 'Admins', v: counts.admins, d: 'Operations access', e: '🛡️' }] as s}
			<div class="card p-4"><div class="flex items-center justify-between"><span class="text-xl">{s.e}</span><span class="pill text-[0.8rem]">{s.d}</span></div><p class="mt-1 display text-2xl font-semibold">{stats ? s.v.toLocaleString() : '—'}</p><p class="text-[0.7rem] font-extrabold uppercase tracking-wider text-slate">{s.l}</p></div>
		{/each}
	</div>

	<div class="card overflow-hidden">
		<div class="flex flex-wrap items-center gap-2 border-b border-[#eee9dc] p-3">
			<div class="relative min-w-[180px] flex-1">
				<Search size={14} class="absolute left-3 top-1/2 -translate-y-1/2 text-slate" />
				<input class="input !min-h-9 !rounded-full !py-1.5 !pl-9 text-sm" placeholder="Search name or email…" bind:value={q} aria-label="Search users" />
			</div>
			<select class="input !min-h-9 !w-auto !rounded-full !py-1.5 text-sm font-bold" bind:value={role} aria-label="Filter role">
				{#each ['All roles', 'Learner', 'Teacher', 'Parent', 'Admin'] as r}<option>{r}</option>{/each}
			</select>
			<span class="ml-auto text-[0.72rem] font-bold text-slate">{filtered.length} shown</span>
		</div>
		<div class="overflow-x-auto">
			<table class="w-full min-w-[720px] text-left">
				<thead><tr class="bg-[#faf8f0] text-[0.8rem] uppercase tracking-wider text-slate">
					<th class="px-4 py-2.5 font-extrabold">User</th><th class="px-3 py-2.5 font-extrabold">Role</th><th class="px-3 py-2.5 font-extrabold">Grade</th><th class="px-3 py-2.5 font-extrabold">Provider</th><th class="px-3 py-2.5 font-extrabold">Joined</th><th class="px-3 py-2.5 font-extrabold">Onboarded</th><th class="px-3 py-2.5 text-right font-extrabold">Actions</th>
				</tr></thead>
				<tbody>
					{#each filtered as p (p.id)}
						<tr class="border-t border-[#f4f1e6] transition hover:bg-[#fbfdf7]">
							<td class="px-4 py-2.5">
								<div class="flex items-center gap-2.5">
									<Avatar emoji={p.avatar} size={30} ring={false} />
									<div><p class="text-[0.8rem] font-extrabold">{p.name}</p><p class="text-[0.7rem] text-slate">{p.email}</p></div>
								</div>
							</td>
							<td class="px-3 py-2.5"><span class="pill text-[0.8rem] capitalize">{p.role}</span></td>
							<td class="px-3 py-2.5 text-[0.76rem] font-bold">{p.grade ?? '—'}</td>
							<td class="px-3 py-2.5 text-[0.74rem] capitalize text-slate">{p.provider}</td>
							<td class="px-3 py-2.5 text-[0.74rem] text-slate">{joined(p)}</td>
							<td class="px-3 py-2.5"><span class={`pill text-[0.8rem] ${p.onboardedAt ? '' : 'pill-gold'}`}>{p.onboardedAt ? 'Yes' : 'Pending'}</span></td>
							<td class="px-3 py-2.5 text-right">
								<button class="rounded-lg px-2 py-1 text-[0.72rem] font-extrabold text-forest hover:bg-[#f2fbdf]" onclick={() => (detail = p)}>View</button>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		{#if !loading && filtered.length === 0}
			<div class="p-8 text-center"><p class="text-sm font-extrabold">{error || 'No accounts match those filters'}</p><button class="btn btn-ghost btn-sm mt-2" onclick={() => { q = ''; role = 'All roles'; }}>Clear filters</button></div>
		{/if}
		{#if loading}
			<div class="p-8 text-center text-sm text-slate">Loading accounts…</div>
		{/if}
	</div>
</div>

<Modal open={detail !== null} title={detail?.name ?? ''} subtitle={detail ? `${detail.role} · joined ${joined(detail)}` : ''} onclose={() => (detail = null)}>
	{#if detail}
		<div class="space-y-3">
			<div class="flex items-center gap-3">
				<Avatar emoji={detail.avatar} size={52} ring />
				<div class="min-w-0"><p class="text-sm font-extrabold">{detail.email}</p><p class="text-[0.76rem] text-slate">{detail.provider} sign-in</p></div>
			</div>
			<div class="grid grid-cols-3 gap-2">
				{#each [{ l: 'Role', v: detail.role }, { l: 'Grade', v: detail.grade ?? '—' }, { l: 'Onboarded', v: detail.onboardedAt ? 'Yes' : 'No' }] as s}
					<div class="rounded-xl bg-[#f7f5ec] p-2.5"><p class="text-[0.8rem] font-bold uppercase tracking-wider text-slate">{s.l}</p><p class="text-[0.8rem] font-extrabold capitalize">{s.v}</p></div>
				{/each}
			</div>
			<div class="rounded-xl border border-[#eee9dc] p-3 text-[0.8rem] text-slate">
				Account ID: <span class="font-mono text-[0.72rem]">{detail.id}</span>
			</div>
			<div class="flex gap-2">
				<button class="btn btn-ghost flex-1" onclick={() => sendReset(detail!)}><Mail size={13} /> Send reset code</button>
			</div>
			<p class="text-[0.72rem] leading-relaxed text-slate">Suspension is not exposed because accounts are only deactivated through the identity provider. Password resets require the email provider to be configured.</p>
		</div>
	{/if}
</Modal>
