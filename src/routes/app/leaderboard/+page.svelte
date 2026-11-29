<script lang="ts">
	import { Award, Clock, Crown, Flame, Handshake, TrendingDown, TrendingUp, Trophy, Users, Zap } from '@lucide/svelte';
	import { leaderboard } from '$lib/data/seed';
	import { progress, level, rankTitle } from '$lib/stores/progress';
	import { session } from '$lib/stores/session';
	import { presenceList, onlineCount } from '$lib/stores/presence';
	import { myStatsFor } from '$lib/stores/social';
	import { duelStats, earnedAwardCount } from '$lib/stores/awards';
	import Avatar from '$lib/components/Avatar.svelte';
	import PresenceDot from '$lib/components/PresenceDot.svelte';
	import Tabs from '$lib/components/Tabs.svelte';
	import BarChart from '$lib/components/BarChart.svelte';

	type Period = 'today' | 'week' | 'month' | 'all';
	type Category = 'scores' | 'playtime' | 'paired' | 'awards';

	let period = $state<Period>('week');
	let category = $state<Category>('scores');
	let user = $derived($session.user);

	const periodTabs = [
		{ id: 'today', label: 'Today' },
		{ id: 'week', label: 'This week' },
		{ id: 'month', label: 'This month' },
		{ id: 'all', label: 'All-time boss' }
	];

	const categoryTabs = [
		{ id: 'scores', label: 'Top scores' },
		{ id: 'playtime', label: 'Most play time' },
		{ id: 'paired', label: 'Most paired' },
		{ id: 'awards', label: 'Most awards' }
	];

	interface Row {
		id: string;
		name: string;
		avatar: string;
		grade: string;
		value: number;
		streak: number;
		trend: number;
		status: 'online' | 'away' | 'offline';
		isMe?: boolean;
	}

	/** Deterministic per-(user, period, category) value for rival players. */
	function rivalValue(id: string, p: Period, c: Category): number {
		let h = 7;
		for (const ch of `${id}:${p}:${c}`) h = (h * 33 + ch.charCodeAt(0)) % 1_000_003;
		const base = { scores: 2600, playtime: 1400, paired: 90, awards: 12 }[c];
		return Math.round(base * (0.25 + (h % 1000) / 1000));
	}

	const fmt = (v: number, c: Category) =>
		c === 'playtime' ? `${Math.round(v / 60).toLocaleString()} min` : c === 'paired' ? `${Math.round(v / 3).toLocaleString()}` : c === 'awards' ? `${Math.max(1, Math.round(v / 8))}` : v.toLocaleString();

	// Recompute when the clock ticks or stores change.
	const rows = $derived.by(() => {
		void $progress;
		void $presenceList;
		const mine = myStatsFor(period);
		const myValues: Record<Category, number> = {
			scores: mine.score,
			playtime: mine.playSeconds,
			paired: mine.duels * 3,
			awards: mine.awards * 8
		};
		const list: Row[] = leaderboard.map((u, i) => {
			const presence = $presenceList.find((p) => p.id === u.id);
			return {
				id: u.id,
				name: u.name,
				avatar: u.avatar,
				grade: u.grade,
				value: rivalValue(u.id, period, category),
				streak: u.streak,
				trend: u.trend,
				status: presence?.status ?? (i % 3 === 0 ? 'online' : i % 4 === 0 ? 'away' : 'offline')
			};
		});
		list.push({
			id: 'me',
			name: user?.name ?? 'You',
			avatar: user?.avatar ?? '🦊',
			grade: 'Primary 5',
			value: myValues[category],
			streak: $progress.streak,
			trend: 1,
			status: 'online',
			isMe: true
		});
		return list.sort((a, b) => b.value - a.value);
	});

	let me = $derived(rows.find((r) => r.isMe));
	let myRank = $derived(rows.findIndex((r) => r.isMe) + 1);
	let podium = $derived([rows[1], rows[0], rows[2]]);
	let leaderLabel = $derived.by(() => {
		if (category === 'scores') return 'points';
		if (category === 'playtime') return 'played';
		if (category === 'paired') return 'duels paired';
		return 'awards';
	});
	let duelSummary = $derived($duelStats);

	const weeklyXp = $derived([4, 6, 5, 9, 7, 11, 8].map((v, i) => ({ label: ['M', 'T', 'W', 'T', 'F', 'S', 'S'][i], value: v * 45 })));
</script>

<svelte:head><title>Leaderboard · Sabify</title></svelte:head>

<div class="space-y-5">
	<div class="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#0b2b1f] via-[#15452f] to-[#255f43] p-5 text-white sm:p-7">
		<div class="pointer-events-none absolute -right-20 -top-24 h-80 w-80 rounded-full bg-gold/20 blur-3xl"></div>
		<div class="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
			<div>
				<p class="eyebrow !text-lime">Leaderboard</p>
				<h1 class="mt-2 display text-3xl font-semibold sm:text-4xl">Who is the boss today?</h1>
				<p class="mt-2 max-w-xl text-sm leading-relaxed text-white/60">Ranked by scores, play time, paired duels and awards — filter by today, this week, this month or the all-time boss. Live presence: <span class="font-bold text-lime">{($onlineCount + 240).toLocaleString()}</span> players online.</p>
			</div>
			<div class="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.06] p-3.5 backdrop-blur">
				<Avatar emoji={user?.avatar ?? '🦊'} size={44} ring={false} />
				<div>
					<p class="text-[0.6rem] font-extrabold uppercase tracking-wider text-white/40">Your position</p>
					<p class="display text-xl font-semibold">#{myRank} of {rows.length + 240}</p>
				</div>
				<div class="border-l border-white/10 pl-3 text-right">
					<p class="display text-xl font-semibold text-lime">{fmt(me?.value ?? 0, category)}</p>
					<p class="text-[0.6rem] font-bold text-white/40">{leaderLabel}</p>
				</div>
			</div>
		</div>
	</div>

	<div class="flex flex-wrap items-center justify-between gap-3">
		<Tabs tabs={periodTabs} active={period} onchange={(id) => (period = id as Period)} />
		<span class="flex items-center gap-2 text-[0.66rem] font-bold text-slate">
			<PresenceDot status="online" size={8} /> green · in app
			<PresenceDot status="away" size={8} /> amber · minimised
			<PresenceDot status="offline" size={8} /> red · offline
		</span>
	</div>

	<Tabs tabs={categoryTabs} active={category} onchange={(id) => (category = id as Category)} />

	<div class="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
		<div class="space-y-4">
			<div class="grid grid-cols-3 items-end gap-2 rounded-[2rem] border border-[#e3ddca] bg-white p-4 pt-8 shadow-soft sm:gap-3 sm:p-6 sm:pt-10">
				{#each podium as row, i}
					{@const place = [2, 1, 3][i]}
					<div class={`flex flex-col items-center ${place === 1 ? 'order-2' : ''}`}>
						{#if place === 1}<Crown size={26} class="mb-1 text-[#d99a00]" fill="currentColor" />{/if}
						<div class="relative">
							<Avatar emoji={row.avatar} size={place === 1 ? 76 : 58} ring={place === 1} ringClass="ring-gold" />
							<span class={`absolute -bottom-1 -right-1 grid h-6 w-6 place-items-center rounded-full text-[0.6rem] font-extrabold ${place === 1 ? 'bg-gold text-ink' : place === 2 ? 'bg-[#dfe7e2] text-ink' : 'bg-[#f3d7c4] text-ink'}`}>{place}</span>
							{#if row.isMe}<span class="absolute -top-1 -left-1"><PresenceDot status={row.status} size={10} /></span>{/if}
						</div>
						<p class="mt-2 max-w-full truncate text-center text-[0.72rem] font-extrabold">{row.name.split(' ')[0]}</p>
						<p class="text-[0.6rem] font-bold text-slate">{fmt(row.value, category)} {leaderLabel}</p>
						<div class={`mt-2 w-full rounded-t-xl ${place === 1 ? 'h-20 bg-gradient-to-t from-[#fff4d2] to-[#ffc53d]' : place === 2 ? 'h-14 bg-gradient-to-t from-[#f1f5f0] to-[#dfe7e2]' : 'h-10 bg-gradient-to-t from-[#fff0e4] to-[#f3d7c4]'}`}></div>
					</div>
				{/each}
			</div>

			<div class="card overflow-hidden">
				<div class="flex items-center justify-between border-b border-[#eee9dc] px-4 py-3">
					<p class="text-sm font-extrabold">Full ranking · {periodTabs.find((t) => t.id === period)?.label} · {categoryTabs.find((t) => t.id === category)?.label}</p>
					<span class="pill text-[0.56rem]">{period === 'all' ? 'Never resets' : period === 'today' ? 'Resets midnight WAT' : period === 'week' ? 'Resets Monday' : 'Resets 1st'}</span>
				</div>
				<div class="divide-y divide-[#f4f1e6]">
					{#each rows as row, i}
						<div class={`flex items-center gap-2.5 px-4 py-3 ${row.isMe ? 'bg-[#f2fbdf]' : ''}`}>
							<span class={`w-6 text-center text-[0.7rem] font-extrabold ${i < 3 ? 'text-[#a27000]' : 'text-slate'}`}>{i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : i + 1}</span>
							<div class="relative">
								<Avatar emoji={row.avatar} size={34} ring={false} />
								<span class="absolute -bottom-0.5 -right-0.5"><PresenceDot status={row.status} size={9} /></span>
							</div>
							<div class="min-w-0 flex-1">
								<p class="truncate text-[0.8rem] font-extrabold">{row.name} {#if row.isMe}<span class="pill ml-1 text-[0.5rem]">You</span>{/if}</p>
								<p class="text-[0.62rem] text-slate">{row.grade}</p>
							</div>
							<div class="hidden items-center gap-1 text-[0.66rem] font-bold text-[#a23c17] sm:flex"><Flame size={11} /> {row.streak}</div>
							<div class="w-20 text-right text-[0.74rem] font-extrabold">{fmt(row.value, category)}</div>
							<div class={`hidden w-9 items-center justify-end gap-0.5 text-[0.6rem] font-bold sm:flex ${row.trend > 0 ? 'text-[#0b6b45]' : row.trend < 0 ? 'text-[#b42318]' : 'text-slate'}`}>
								{#if row.trend > 0}<TrendingUp size={11} /> +{row.trend}{:else if row.trend < 0}<TrendingDown size={11} /> {row.trend}{:else}—{/if}
							</div>
						</div>
					{/each}
				</div>
			</div>
		</div>

		<div class="space-y-4">
			<div class="card p-4 sm:p-5">
				<p class="display text-base font-semibold">Your {period === 'all' ? 'lifetime' : period} so far</p>
				<p class="text-[0.68rem] text-slate">Everything counts towards every board.</p>
				<div class="mt-3"><BarChart data={weeklyXp} height={140} color="#10b981" accent="#c9f26b" showValues /></div>
				<div class="mt-3 grid grid-cols-2 gap-2">
					<div class="rounded-xl bg-[#f7f5ec] p-2.5"><p class="text-[0.58rem] font-bold uppercase text-slate">Level</p><p class="display text-lg font-semibold">{$level} · {$rankTitle}</p></div>
					<div class="rounded-xl bg-[#f7f5ec] p-2.5"><p class="text-[0.58rem] font-bold uppercase text-slate">Streak</p><p class="display text-lg font-semibold">{$progress.streak} days</p></div>
					<div class="rounded-xl bg-[#f7f5ec] p-2.5"><p class="text-[0.58rem] font-bold uppercase text-slate">Duel wins</p><p class="display text-lg font-semibold">{duelSummary.wins}</p></div>
					<div class="rounded-xl bg-[#f7f5ec] p-2.5"><p class="text-[0.58rem] font-bold uppercase text-slate">Awards</p><p class="display text-lg font-semibold">{$earnedAwardCount}</p></div>
				</div>
			</div>

			<div class="card p-4 sm:p-5">
				<div class="flex items-center gap-2"><Trophy size={16} class="text-[#a27000]" /><p class="text-sm font-extrabold">How the boards work</p></div>
				<ul class="mt-2 space-y-2 text-[0.7rem] leading-snug text-slate">
					<li class="flex gap-2"><Clock size={12} class="mt-0.5 shrink-0 text-emerald" /> Play time is tracked while you learn and play inside Sabify.</li>
					<li class="flex gap-2"><Handshake size={12} class="mt-0.5 shrink-0 text-emerald" /> Every paired duel — win or lose — counts on the "Most paired" board.</li>
					<li class="flex gap-2"><Award size={12} class="mt-0.5 shrink-0 text-emerald" /> Medals and special awards each add a point on the awards board.</li>
					<li class="flex gap-2"><Zap size={12} class="mt-0.5 shrink-0 text-emerald" /> Scores stack from games, quizzes and lessons each day.</li>
				</ul>
			</div>

			<a href="/app/arena" class="btn btn-primary btn-sm flex w-full items-center justify-center"><Users size={14} /> Pair up &amp; climb the boards</a>

			<div class="card p-4">
				<p class="text-sm font-extrabold">Chase the top 3</p>
				<div class="mt-2 space-y-1.5">
					{#each rows.slice(0, 3) as row, i}
						<div class="flex items-center gap-2 rounded-xl bg-[#faf8f0] px-2.5 py-2">
							<span class="w-4 text-center text-[0.62rem] font-extrabold text-slate">{i + 1}</span>
							<Avatar emoji={row.avatar} size={26} ring={false} />
							<PresenceDot status={row.status} size={8} />
							<p class="min-w-0 flex-1 truncate text-[0.7rem] font-bold">{row.name}</p>
							<span class="text-[0.62rem] font-extrabold">{fmt(row.value, category)}</span>
						</div>
					{/each}
				</div>
			</div>
		</div>
	</div>
</div>
