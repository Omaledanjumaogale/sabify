<script lang="ts">
	import { Check, CreditCard, GraduationCap, Link2, Mail, Save, Shield, Users, Wallet, Zap } from '@lucide/svelte';
	import { session, updateProfile } from '$lib/stores/session';
	import { toast } from '$lib/stores/toast';
	import { wallet, ensureTeacherCode, COMMISSION_PERCENT } from '$lib/stores/wallet';
	import { formatNaira } from '$lib/utils';

	let name = $state($session.user?.name ?? '');
	let email = $state($session.user?.email ?? '');
	let school = $state('');
	let subject = $state('');
	let classSize = $state('32');
	let joinPolicy = $state('Approval required');
	let reminders = $state(true);
	let weeklyDigest = $state(true);
	let parentReports = $state(true);
	let googleClassroom = $state(false);
	let teams = $state(false);

	function save() {
		updateProfile({ name, email });
		toast('Teacher settings saved', 'success', '✅');
	}

	function connect(name: string) {
		toast(`${name} connection started — you will be redirected to sign in.`, 'info', '🔗');
	}
</script>

<svelte:head><title>Teacher settings · Sabify</title></svelte:head>

<div class="space-y-5">
	<div>
		<h1 class="display text-2xl font-semibold sm:text-3xl">Teacher settings</h1>
		<p class="mt-1 text-sm text-slate">Your profile, class defaults and integrations.</p>
	</div>

	<div class="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
		<div class="space-y-4">
			<div class="card p-4 sm:p-5">
				<div class="flex items-center gap-2"><GraduationCap size={17} class="text-forest" /><h2 class="display text-base font-semibold">Teacher profile</h2></div>
				<div class="mt-3 grid gap-3 sm:grid-cols-2">
					<div><label class="label" for="name">Full name</label><input id="name" class="input" bind:value={name} /></div>
					<div><label class="label" for="email">Email</label><input id="email" class="input" bind:value={email} /></div>
					<div><label class="label" for="school">School</label><input id="school" class="input" bind:value={school} /></div>
					<div><label class="label" for="subject">Main subject</label><input id="subject" class="input" bind:value={subject} /></div>
				</div>
				<button class="btn btn-primary btn-sm mt-3" onclick={save}><Save size={14} /> Save profile</button>
			</div>

			<div class="card p-4 sm:p-5">
				<div class="flex items-center gap-2"><Users size={17} class="text-forest" /><h2 class="display text-base font-semibold">Class defaults</h2></div>
				<div class="mt-3 grid gap-3 sm:grid-cols-2">
					<div><label class="label" for="size">Default class size</label><input id="size" class="input" type="number" bind:value={classSize} /></div>
					<div>
						<label class="label" for="policy">Join policy</label>
						<select id="policy" class="input" bind:value={joinPolicy}><option>Approval required</option><option>Open with code</option><option>Invite only</option></select>
					</div>
				</div>
				<div class="mt-3 rounded-xl bg-[#f7f5ec] p-3 text-[0.8rem] text-slate">Join codes are issued per class from the Classes page. No classes exist yet.</div>
			</div>

			<div class="card p-4 sm:p-5">
				<div class="flex items-center gap-2"><Mail size={17} class="text-forest" /><h2 class="display text-base font-semibold">Notifications</h2></div>
				<div class="mt-2 divide-y divide-[#f0ece0]">
					{#each [
						{ l: 'Assignment reminders', d: 'When learners are close to a deadline.', v: reminders, set: (x: boolean) => (reminders = x) },
						{ l: 'Weekly class digest', d: 'Every Monday with mastery and risk changes.', v: weeklyDigest, set: (x: boolean) => (weeklyDigest = x) },
						{ l: 'Parent report copies', d: 'Receive a copy of each weekly parent report.', v: parentReports, set: (x: boolean) => (parentReports = x) }
					] as row}
						<div class="flex items-center gap-3 py-3">
							<div class="flex-1"><p class="text-[0.78rem] font-extrabold">{row.l}</p><p class="text-[0.8rem] text-slate">{row.d}</p></div>
							<button role="switch" aria-label={row.l} aria-checked={row.v} class={`relative h-6 w-11 shrink-0 rounded-full transition ${row.v ? 'bg-forest' : 'bg-[#ddd8c8]'}`} onclick={() => row.set(!row.v)}>
								<span class={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${row.v ? 'left-[22px]' : 'left-0.5'}`}></span>
							</button>
						</div>
					{/each}
				</div>
			</div>

			<div class="card p-4 sm:p-5">
				<div class="flex items-center gap-2"><Link2 size={17} class="text-forest" /><h2 class="display text-base font-semibold">Integrations</h2></div>
				<div class="mt-3 grid gap-2 sm:grid-cols-2">
					{#each [{ n: 'Google Classroom', d: 'Import classes and post assignments.', v: googleClassroom, set: (x: boolean) => (googleClassroom = x) }, { n: 'Microsoft Teams', d: 'Share lesson links and grades.', v: teams, set: (x: boolean) => (teams = x) }] as i}
						<div class="rounded-xl border border-[#eee9dc] p-3">
							<div class="flex items-center justify-between">
								<p class="text-[0.74rem] font-extrabold">{i.n}</p>
								<span class={`pill text-[0.75rem] ${i.v ? '' : 'pill-gold'}`}>{i.v ? 'Connected' : 'Not connected'}</span>
							</div>
							<p class="mt-0.5 text-[0.8rem] text-slate">{i.d}</p>
							<button class="btn btn-ghost btn-sm mt-2 w-full" onclick={() => (i.v ? i.set(false) : connect(i.n))}>{i.v ? 'Disconnect' : 'Connect'}</button>
						</div>
					{/each}
				</div>
			</div>
		</div>

		<div class="space-y-4">
			<div class="card p-4 sm:p-5">
				<div class="flex items-center justify-between">
					<div class="flex items-center gap-2"><Wallet size={17} class="text-forest" /><p class="text-sm font-extrabold">Teaching earnings</p></div>
					<span class="pill text-[0.75rem] pill-gold">{COMMISSION_PERCENT}% of learner fees</span>
				</div>
				<p class="mt-1.5 text-[0.8rem] leading-relaxed text-slate">When a learner you teach pays for a plan, {COMMISSION_PERCENT}% is recorded for your E-WIN wallet. Credits appear only after the payment provider and payout API are connected.</p>
				<div class="mt-3 grid grid-cols-3 gap-2 text-center">
					<div class="rounded-xl bg-[#f7f5ec] p-2.5"><p class="text-[0.75rem] font-bold uppercase tracking-wider text-slate">Balance</p><p class="display text-sm font-semibold">{formatNaira($wallet.balance)}</p></div>
					<div class="rounded-xl bg-[#f7f5ec] p-2.5"><p class="text-[0.75rem] font-bold uppercase tracking-wider text-slate">Total earned</p><p class="display text-sm font-semibold">{formatNaira($wallet.totalEarned)}</p></div>
					<div class="rounded-xl bg-[#f7f5ec] p-2.5"><p class="text-[0.75rem] font-bold uppercase tracking-wider text-slate">Learners</p><p class="display text-sm font-semibold">{$wallet.teacherLearners.length}</p></div>
				</div>
				<div class="mt-3 rounded-xl border border-[#eee9dc] p-3">
					<p class="text-[0.75rem] font-bold uppercase tracking-wider text-slate">Your class code — share it with your learners</p>
					<div class="mt-1 flex items-center gap-2">
						<code class="display text-base font-semibold tracking-widest">{$wallet.teacherCode ?? ensureTeacherCode() ?? 'Not issued yet'}</code>
						<button class="btn btn-ghost btn-sm ml-auto" onclick={() => { const code = $wallet.teacherCode ?? ensureTeacherCode(); if (code) { void navigator.clipboard?.writeText(`Join my Sabify class with code ${code} — https://sabify.ewinproject.org/signup`).then(() => toast('Class code copied', 'success', '📋')); } }}>Copy invite</button>
					</div>
				</div>
				<div class="mt-3 divide-y divide-[#f0ece0]">
					{#each $wallet.teacherLearners.slice(0, 5) as l}
						<div class="flex items-center gap-2.5 py-2">
							<span class="grid h-8 w-8 place-items-center rounded-full bg-[#f4f8ec] text-base">{l.avatar}</span>
							<div class="min-w-0 flex-1"><p class="truncate text-[0.72rem] font-extrabold">{l.name}</p><p class="text-[0.75rem] text-slate">{l.grade} · paid {formatNaira(l.paidTotal)} · {l.payments} payment{l.payments === 1 ? '' : 's'}</p></div>
							<p class="text-[0.7rem] font-extrabold text-[#0b6b45]">+{formatNaira(l.earned)}</p>
						</div>
					{:else}
						<p class="py-2 text-[0.8rem] text-slate">Your learners appear here once they pay for a plan.</p>
					{/each}
				</div>
				<p class="mt-2 text-[0.8rem] text-slate">Class codes are issued by the school workspace once a class is created. Payouts open when the E-WIN payout API is connected (minimum ₦1,000).</p>
			</div>

			<div class="card p-4 sm:p-5">
				<div class="flex items-center gap-2"><CreditCard size={17} class="text-forest" /><p class="text-sm font-extrabold">School plan</p></div>
				<p class="mt-1 text-[0.7rem] leading-relaxed text-slate">{school.trim() ? school.trim() : 'No school linked yet'} · no school subscription is active.</p>
				<p class="mt-2 text-[0.8rem] text-slate">School plans are quoted per learner seat and invoiced through the E-WIN hub. Email <a class="font-extrabold text-forest" href="mailto:schools@sabify.ewinproject.org">schools@sabify.ewinproject.org</a> to start one.</p>
			</div>

			<div class="card p-4">
				<div class="flex items-center gap-2"><Shield size={16} class="text-forest" /><p class="text-sm font-extrabold">Safeguarding</p></div>
				<p class="mt-1 text-[0.8rem] leading-relaxed text-slate">Learner conversations with Sabi are filtered for safety. Guardians can review their child’s activity from the parent dashboard.</p>
				<a href="/pricing" class="mt-2 inline-flex items-center gap-1 text-[0.8rem] font-extrabold text-forest">Read safety policy</a>
			</div>

			<div class="rounded-[1.5rem] bg-[#f4f1e4] p-4">
				<div class="flex items-center gap-2"><Zap size={15} class="text-[#7a4f00]" /><p class="text-sm font-extrabold">Need help?</p></div>
				<p class="mt-1 text-[0.8rem] text-slate">Our team answers school and teacher questions by email, usually within one working day.</p>
				<a href="mailto:support@sabify.ewinproject.org" class="btn btn-primary btn-sm mt-2 w-full">Contact support</a>
			</div>
	</div>
</div>
		</div>