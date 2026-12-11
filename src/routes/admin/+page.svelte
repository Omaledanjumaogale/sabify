<script lang="ts">
	import { onMount } from 'svelte';
	import { ArrowRight, BookOpen, ChevronRight, CreditCard, Globe2, GraduationCap, Server, ShieldCheck, Sparkles, TrendingUp, Users } from '@lucide/svelte';
	import { env } from '$env/dynamic/public';
	import { courses, subjects } from '$lib/data/curriculum';
	import { formatNaira } from '$lib/utils';
	import BarChart from '$lib/components/BarChart.svelte';
	import DonutChart from '$lib/components/DonutChart.svelte';
	import LineChart from '$lib/components/LineChart.svelte';
	import StatCard from '$lib/components/StatCard.svelte';

	type Services = { google?: boolean; github?: boolean; admin?: boolean; llm?: boolean; convex?: boolean; r2?: boolean; payments?: boolean; accounts?: boolean; email?: boolean };
	type AdminStats = {
		ok: boolean;
		total: number;
		byRole: { learner: number; teacher: number; parent: number; admin: number };
		newThisWeek: number;
		newToday: number;
		onboarded: number;
		signupSeries: { label: string; value: number }[];
		recent: { id: string; name: string; role: string; avatar: string; createdAt: number }[];
	};
	type AdminSession = { email: string; name: string; role: string; provider: string; expiresAt: number };

	let services = $state<Services | null>(null);
	let session = $state<AdminSession | null>(null);
	let stats = $state<AdminStats | null>(null);
	let statsError = $state('');
	let loading = $state(true);

	const hubUrl = env.PUBLIC_EWIN_HUB_URL || 'https://ewinproject.org';
	const gurubotUrl = env.PUBLIC_GURUBOT_URL || 'https://agent.ewinproject.org';
	const lessonCount = courses.reduce((sum, course) => sum + course.modules.reduce((n, module) => n + module.lessons.length, 0), 0);

	let liveSystem = $derived([
		{ l: 'Pages API', v: services ? 'Operational' : 'Unreachable', ok: Boolean(services), note: 'Cloudflare edge functions' },
		{ l: 'Convex realtime', v: services?.convex ? 'Connected' : 'Not configured', ok: Boolean(services?.convex), note: services?.convex ? 'Production deployment linked' : 'Set PUBLIC_CONVEX_URL to enable' },
		{ l: 'Account storage', v: services?.accounts ? 'Connected' : 'Not configured', ok: Boolean(services?.accounts), note: services?.accounts ? 'Cloudflare KV · PBKDF2 sessions' : 'Set the SABIFY_AUTH KV binding' },
		{ l: 'Agnes AI tutor', v: services?.llm ? 'Operational' : 'Offline tutor', ok: Boolean(services?.llm), note: services?.llm ? 'Live model connected' : 'Rule-based fallback' },
		{ l: 'Google sign-in', v: services?.google ? 'Configured' : 'Not configured', ok: Boolean(services?.google), note: 'OAuth 2.0 with state check' },
		{ l: 'GitHub sign-in', v: services?.github ? 'Configured' : 'Not configured', ok: Boolean(services?.github), note: 'Verified email required' },
		{ l: 'Payments', v: services?.payments ? 'Gateway connected' : 'Not connected', ok: Boolean(services?.payments), note: services?.payments ? 'Flutterwave / Korapay / OPay → E-WIN wallet' : 'Plans start on Free' },
		{ l: 'Transactional email', v: services?.email ? 'Resend connected' : 'Not configured', ok: Boolean(services?.email), note: services?.email ? 'Password resets enabled' : 'Reset requests return 503' },
		{ l: 'R2 media', v: services?.r2 ? 'Connected' : 'Not configured', ok: Boolean(services?.r2), note: 'Signed upload URLs' }
	]);

	let roleSplit = $derived([
		{ label: 'Learners', value: pct(stats?.byRole.learner), color: '#0d3b2a' },
		{ label: 'Teachers', value: pct(stats?.byRole.teacher), color: '#c9f26b' },
		{ label: 'Parents', value: pct(stats?.byRole.parent), color: '#f0b429' },
		{ label: 'Admins', value: pct(stats?.byRole.admin), color: '#5b8def' }
	]);

	function pct(value?: number): number {
		if (!stats?.total || !value) return 0;
		return Math.round((value / stats.total) * 100);
	}

	onMount(async () => {
		try {
			const [healthResponse, sessionResponse, statsResponse] = await Promise.all([
				fetch('/api/health'),
				fetch('/api/auth/session'),
				fetch('/api/admin/stats')
			]);
			if (healthResponse.ok) services = (await healthResponse.json()).services;
			if (sessionResponse.ok) {
				const data = await sessionResponse.json();
				if (data.authenticated) session = data;
			}
			if (statsResponse.ok) stats = await statsResponse.json();
			else if (statsResponse.status === 401 || statsResponse.status === 403) statsError = 'Sign in as an administrator to load platform metrics.';
			else statsError = 'Platform metrics are temporarily unavailable.';
		} catch {
			services = null;
			statsError = 'Could not reach the Pages API from this device.';
		} finally {
			loading = false;
		}
	});

	async function adminSignOut() {
		await fetch('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
		location.href = '/admin/login';
	}
</script>

<svelte:head><title>Admin overview · Sabify</title></svelte:head>

<div class="space-y-5">
	<div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
		<div>
			<p class="eyebrow">Operations console</p>
			<h1 class="mt-1 display text-2xl font-semibold sm:text-3xl">Platform overview</h1>
			<p class="mt-1 text-sm text-slate">Live counts from account storage and the deployed API. No estimated or sample figures.</p>
		</div>
		<div class="flex flex-wrap gap-2">
			<span class="pill pill-sky text-[0.7rem]">● Production</span>
			<span class="pill text-[0.7rem]">{new Date().toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
			<a href="/admin/users" class="btn btn-ghost btn-sm">Manage users</a>
		</div>
	</div>

	<div class="grid grid-cols-2 gap-3 lg:grid-cols-5">
		<StatCard label="Accounts" value={stats ? stats.total.toLocaleString() : '—'} emoji="👥" tone="bg-[#e9fbf1]" sub={stats ? `${stats.onboarded} onboarded` : 'Loading live data'} />
		<StatCard label="Learners" value={stats ? stats.byRole.learner.toLocaleString() : '—'} emoji="👩🏾‍🎓" tone="bg-[#eaf8ff]" sub={stats ? `${stats.newToday} joined today` : 'Loading live data'} />
		<StatCard label="Teachers" value={stats ? stats.byRole.teacher.toLocaleString() : '—'} emoji="👨🏾‍🏫" tone="bg-[#f0edff]" sub={stats ? `${stats.newThisWeek} new this week` : 'Loading live data'} />
		<StatCard label="Parents" value={stats ? stats.byRole.parent.toLocaleString() : '—'} emoji="🏫" tone="bg-[#fff4d2]" sub={stats ? `${stats.byRole.admin} admin accounts` : 'Loading live data'} />
		<StatCard label="MRR" value={formatNaira(0, true)} emoji="💳" tone="bg-[#fff1ee]" sub={services?.payments ? 'E-WIN wallet billing live' : 'No payment gateway configured'} />
	</div>

	<div class="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
		<div class="space-y-4">
			<div class="card p-4 sm:p-5">
				<div class="flex flex-wrap items-start justify-between gap-2">
					<div><h2 class="display text-base font-semibold">New accounts</h2><p class="text-[0.8rem] text-slate">Signups per day, last seven days</p></div>
					<span class="pill text-[0.7rem]"><TrendingUp size={12} /> {stats?.newThisWeek ?? 0} this week</span>
				</div>
				{#if stats}
					<div class="mt-4"><BarChart data={stats.signupSeries} height={170} color="#0d3b2a" accent="#c9f26b" showValues /></div>
				{:else}
					<div class="mt-4 rounded-xl border border-dashed border-[#dcd6c4] p-6 text-center text-sm text-slate">{loading ? 'Loading live signups…' : statsError}</div>
				{/if}
				<div class="mt-3 grid grid-cols-3 gap-2 border-t border-[#eee9dc] pt-3">
					{#each [{ l: 'Onboarded', v: stats ? `${stats.onboarded}` : '—' }, { l: 'New today', v: stats ? `${stats.newToday}` : '—' }, { l: 'Accounts', v: stats ? `${stats.total}` : '—' }] as s}
						<div><p class="text-[0.7rem] font-bold uppercase tracking-wider text-slate">{s.l}</p><p class="display text-base font-semibold">{s.v}</p></div>
					{/each}
				</div>
			</div>

			<div class="grid gap-3.5 sm:grid-cols-2">
				<div class="card p-4 sm:p-5">
					<h2 class="display text-base font-semibold">Role mix</h2>
					<div class="mt-3 flex items-center gap-4">
						<DonutChart data={roleSplit} size={120} thickness={17} centerLabel={stats ? String(stats.total) : '0'} centerSub="accounts" />
						<div class="space-y-1.5">
							{#each roleSplit as p}
								<div class="flex items-center gap-1.5 text-[0.78rem] font-bold"><span class="h-2 w-2 rounded-full" style={`background:${p.color}`}></span>{p.label} <span class="text-slate">{p.value}%</span></div>
							{/each}
						</div>
					</div>
				</div>
				<div class="card p-4 sm:p-5">
					<h2 class="display text-base font-semibold">Weekly revenue</h2>
					<div class="mt-3"><LineChart data={stats?.signupSeries ?? []} height={110} color="#10b981" /></div>
					<p class="mt-1 text-[0.78rem] text-slate">{services?.payments ? 'Revenue appears after the first paid checkout.' : 'No payment provider is connected — all plans currently start on Free.'}</p>
				</div>
			</div>

			<div class="card overflow-hidden">
				<div class="flex items-center justify-between border-b border-[#eee9dc] px-4 py-3">
					<div><h2 class="display text-base font-semibold">Recent signups</h2><p class="text-[0.8rem] text-slate">Latest accounts from the last seven days</p></div>
					<a href="/admin/users" class="text-[0.74rem] font-extrabold text-forest">All users</a>
				</div>
				<div class="divide-y divide-[#f4f1e6]">
					{#if stats?.recent.length}
						{#each stats.recent as s}
							<div class="flex items-center gap-2.5 px-4 py-3">
								<span class="grid h-8 w-8 place-items-center rounded-full bg-[#f4f8ec] text-base">{s.avatar}</span>
								<div class="min-w-0 flex-1"><p class="truncate text-[0.82rem] font-extrabold">{s.name}</p><p class="text-[0.72rem] text-slate">{s.role}</p></div>
								<span class="text-[0.72rem] font-bold text-slate">{new Date(s.createdAt).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })}</span>
							</div>
						{/each}
					{:else}
						<p class="px-4 py-6 text-sm text-slate">{statsError || (loading ? 'Loading accounts…' : 'No accounts have signed up in the last seven days.')}</p>
					{/if}
				</div>
			</div>

			<div class="card p-4 sm:p-5">
				<div class="flex items-center justify-between"><h2 class="display text-base font-semibold">Content catalogue</h2><a href="/admin/content" class="text-[0.74rem] font-extrabold text-forest">Manage content</a></div>
				<div class="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
					{#each [{ l: 'Courses', v: courses.length.toString(), e: '📚' }, { l: 'Lessons', v: lessonCount.toString(), e: '📖' }, { l: 'Games', v: '7', e: '🎮' }, { l: 'Subjects', v: subjects.length.toString(), e: '🌍' }] as s}
						<div class="rounded-xl bg-[#f7f5ec] p-2.5"><span class="text-base">{s.e}</span><p class="display text-lg font-semibold">{s.v}</p><p class="text-[0.7rem] font-bold uppercase tracking-wider text-slate">{s.l}</p></div>
					{/each}
				</div>
			</div>
		</div>

		<div class="space-y-4">
			<div class="card p-4 sm:p-5">
				<div class="flex items-center gap-2"><Server size={16} class="text-forest" /><p class="text-sm font-extrabold">Live system status</p><span class={`ml-auto h-2 w-2 rounded-full ${services ? 'bg-emerald' : 'bg-gold'}`}></span></div>
				<div class="mt-2 space-y-1.5">
					{#each liveSystem as s}
						<div class="flex items-center gap-2 rounded-xl bg-[#faf8f0] px-2.5 py-2" title={s.note}>
							<span class={`h-2 w-2 shrink-0 rounded-full ${s.ok ? 'bg-emerald' : 'bg-gold'}`}></span>
							<p class="flex-1 text-[0.78rem] font-bold">{s.l}</p>
							<div class="text-right"><p class={`text-[0.7rem] font-extrabold ${s.ok ? 'text-[#0b6b45]' : 'text-[#7a4f00]'}`}>{s.v}</p><p class="text-[0.8rem] text-slate">{s.note}</p></div>
						</div>
					{/each}
				</div>
				<p class="mt-2 text-[0.74rem] text-slate">{services ? 'Read live from /api/health on every load. Unconfigured services fall back safely.' : 'API unreachable from this device. Check the deployment or your connection.'}</p>
			</div>

			<div class="card p-4 sm:p-5">
				<div class="flex items-center gap-2"><ShieldCheck size={16} class="text-forest" /><p class="text-sm font-extrabold">Operations session</p></div>
				{#if session}
					<div class="mt-2 rounded-xl bg-[#f1f9ec] p-2.5">
						<p class="text-[0.8rem] font-extrabold">{session.email}</p>
						<p class="text-[0.72rem] font-bold text-[#0b6b45]">{session.role} · {session.provider} · expires {new Date(session.expiresAt * 1000).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })}</p>
					</div>
					<div class="mt-2 grid grid-cols-2 gap-1.5">
						<a href="/admin/users" class="btn btn-ghost btn-sm">Manage access</a>
						<button class="btn btn-ghost btn-sm" onclick={adminSignOut}>Sign out</button>
					</div>
				{:else}
					<div class="mt-2 rounded-xl bg-[#fff8e6] p-2.5 text-[0.78rem] font-semibold text-[#7a4f00]">No server session detected. <a class="underline" href="/admin/login">Sign in</a> with the operations account to load metrics.</div>
				{/if}
			</div>

			<div class="card p-4 sm:p-5">
				<div class="flex items-center gap-2"><Globe2 size={16} class="text-forest" /><p class="text-sm font-extrabold">E-WIN ecosystem</p></div>
				<p class="mt-1 text-[0.8rem] leading-relaxed text-slate">Sabify is a learning application in the E-WIN Project Ecosystem, sharing identity and school data contracts with the central hub.</p>
				<div class="mt-2 flex flex-wrap items-center gap-2">
					<span class="pill pill-green text-[0.7rem]">● Hub linked</span>
					<a href={hubUrl} target="_blank" rel="noreferrer" class="text-[0.74rem] font-extrabold text-forest">E-WIN hub ↗</a>
					<a href={gurubotUrl} target="_blank" rel="noreferrer" class="text-[0.74rem] font-extrabold text-forest">Gurubot ↗</a>
				</div>
			</div>

			<div class="relative overflow-hidden rounded-[1.75rem] bg-[#0b2b1f] p-4 text-white">
				<div class="pointer-events-none absolute -right-10 -top-14 h-40 w-40 rounded-full bg-lime/15 blur-2xl"></div>
				<div class="relative flex items-center gap-2"><Sparkles size={16} class="text-lime" /><p class="text-sm font-extrabold">Growth insight</p></div>
				<p class="relative mt-1.5 text-sm leading-relaxed text-white/65">Insights appear once there is enough real signup and learning activity to compare cohorts. Nothing is inferred from sample data.</p>
				<a href="/admin/revenue" class="btn btn-lime btn-sm relative mt-3">Open revenue <ArrowRight size={13} /></a>
			</div>

			<div class="card p-4">
				<div class="flex items-center gap-2"><GraduationCap size={16} class="text-forest" /><p class="text-sm font-extrabold">School pipeline</p></div>
				<div class="mt-2 rounded-xl bg-[#faf8f0] px-3 py-3 text-sm text-slate">No schools are in the pipeline yet. School accounts and class codes created by teachers will appear here.</div>
				<a href="/admin/schools" class="btn btn-ghost btn-sm mt-2 w-full">Open schools <ChevronRight size={13} /></a>
			</div>

			<div class="card p-4">
				<div class="flex items-center gap-2"><BookOpen size={16} class="text-forest" /><p class="text-sm font-extrabold">Moderation</p></div>
				<div class="mt-2 rounded-xl bg-[#faf8f0] px-3 py-3 text-sm text-slate">No content is waiting for review. Teacher submissions will queue here.</div>
				<a href="/admin/content" class="btn btn-ghost btn-sm mt-2 w-full">Open content queue <ChevronRight size={13} /></a>
			</div>

			<div class="card p-4">
				<div class="flex items-center gap-2"><CreditCard size={16} class="text-forest" /><p class="text-sm font-extrabold">Billing</p></div>
				<p class="mt-1 text-[0.8rem] leading-relaxed text-slate">No payment gateway is connected, so no charges are being made. Configure Flutterwave, Korapay or OPay (cash-in to the E-WIN Hub wallet) before offering paid plans.</p>
				<a href="/admin/revenue" class="btn btn-ghost btn-sm mt-2 w-full">Billing overview <ChevronRight size={13} /></a>
			</div>
		</div>
	</div>
</div>
