<script lang="ts">
	import { goto } from '$app/navigation';
	import { ArrowRight, Check, Eye, EyeOff, Lock, Mail, ShieldCheck, User } from '@lucide/svelte';
	import Logo from '$lib/components/Logo.svelte';
	import Mascot from '$lib/components/Mascot.svelte';
	import AuthButtons from '$lib/components/AuthButtons.svelte';
	import { register } from '$lib/stores/session';
	import { toast } from '$lib/stores/toast';
	import { readNext, stashNext } from '$lib/access';

	type Role = 'learner' | 'teacher' | 'parent';

	let name = $state('');
	let email = $state('');
	let password = $state('');
	let role = $state<Role>('learner');
	let grade = $state('Primary 5');
	let consent = $state(false);
	let show = $state(false);
	let loading = $state(false);
	let error = $state('');

	const roles: { id: Role; emoji: string; title: string; desc: string }[] = [
		{ id: 'learner', emoji: '🦊', title: 'Learner', desc: 'Lessons, games, quests and a study buddy.' },
		{ id: 'teacher', emoji: '👩🏾‍🏫', title: 'Teacher', desc: 'Class analytics, assignments and Content Studio.' },
		{ id: 'parent', emoji: '👨🏾‍👩🏾‍👧🏾', title: 'Parent', desc: 'Weekly reports, screen-time controls and progress.' }
	];

	async function create(event: SubmitEvent) {
		event.preventDefault();
		error = '';
		if (!name.trim()) { error = 'Enter your full name.'; return; }
		if (!email.includes('@')) { error = 'Enter a valid email address.'; return; }
		if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
			error = 'Use at least 8 characters, including a letter and a number.';
			return;
		}
		if (!consent) { error = 'Please accept the Terms and Privacy Policy to continue.'; return; }

		loading = true;
		try {
			const result = await register({ name: name.trim(), email: email.trim(), password, role, grade: role === 'learner' ? grade : undefined, consent });
			if (!result.ok) {
				error = result.error ?? 'Could not create your account.';
				return;
			}
			toast('Account created — welcome to Sabify.', 'success', '🎉');
			const next = readNext();
			if (role === 'learner') {
				if (next) stashNext(next);
				goto('/onboarding');
			} else if (next && next.startsWith(role === 'teacher' ? '/teacher' : '/parent')) {
				goto(next);
			} else {
				goto(role === 'teacher' ? '/teacher' : '/parent');
			}
		} finally {
			loading = false;
		}
	}
</script>

<svelte:head><title>Create your account · Sabify</title></svelte:head>

<div class="grid min-h-dvh lg:grid-cols-[0.95fr_1.05fr]">
	<aside class="relative hidden overflow-hidden bg-[#0b2b1f] p-10 text-white lg:flex lg:flex-col lg:justify-between">
		<div class="pointer-events-none absolute -right-24 top-10 h-96 w-96 rounded-full bg-lime/15 blur-3xl"></div>
		<div class="relative"><Logo light size={38} /></div>
		<div class="relative mx-auto max-w-md">
			<Mascot size={158} expression="cheer" float />
			<h1 class="mt-6 display text-4xl font-semibold leading-[1.05]">Start free.<br />Stay curious.</h1>
			<p class="mt-3 text-base leading-relaxed text-white/60">No card needed. Your first lesson, game and quest are waiting.</p>
			<ul class="mt-6 space-y-3">
				{#each ['Two free lessons every week', 'Two learning games included', 'Daily streaks, XP and badges', 'Upgrade or cancel anytime'] as fact}
					<li class="flex items-start gap-2.5 text-sm font-semibold text-white/75"><Check size={16} class="mt-0.5 shrink-0 text-lime" /> {fact}</li>
				{/each}
			</ul>
		</div>
		<div class="relative flex items-center gap-2 text-sm font-semibold text-white/45"><ShieldCheck size={15} /> Designed for ages 6–18 · Guardian consent built in</div>
	</aside>

	<main class="flex flex-col justify-center bg-cream px-5 py-10 sm:px-10">
		<div class="mx-auto w-full max-w-lg">
			<div class="mb-8 flex items-center justify-between lg:hidden">
				<Logo size={34} />
				<a href="/" class="text-sm font-extrabold text-slate">Back home</a>
			</div>

			<p class="eyebrow">Create account</p>
			<h1 class="mt-2 display text-3xl font-semibold sm:text-4xl">Your adventure starts here.</h1>
			<p class="mt-2 text-base text-slate">Already have an account? <a href="/login" class="font-extrabold text-forest hover:underline">Log in</a></p>

			<div class="mt-6"><AuthButtons /></div>
			<div class="my-6 flex items-center gap-3"><div class="h-px flex-1 bg-[#e5e0d1]"></div><span class="text-xs font-bold uppercase tracking-wider text-slate">or with email</span><div class="h-px flex-1 bg-[#e5e0d1]"></div></div>

			<form class="space-y-4" onsubmit={create} novalidate>
				<fieldset>
					<legend class="label">I am joining as</legend>
					<div class="grid gap-2 sm:grid-cols-3">
						{#each roles as option}
							<label class={`cursor-pointer rounded-2xl border-2 p-3 transition ${role === option.id ? 'border-forest bg-[#f2fbdf]' : 'border-[#e9e4d6] bg-white hover:border-[#c9d7b8]'}`}>
								<input class="sr-only" type="radio" name="role" value={option.id} bind:group={role} />
								<span class="flex items-center justify-between"><span class="text-xl">{option.emoji}</span><span class={`grid h-5 w-5 place-items-center rounded-full border-2 ${role === option.id ? 'border-forest bg-forest text-white' : 'border-[#d8d3c2]'}`}>{#if role === option.id}<Check size={11} />{/if}</span></span>
								<span class="mt-1.5 block text-sm font-extrabold">{option.title}</span>
								<span class="mt-0.5 block text-xs leading-snug text-slate">{option.desc}</span>
							</label>
						{/each}
					</div>
				</fieldset>

				<div>
					<label class="label" for="name">Full name</label>
					<div class="relative">
						<User size={17} class="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate" />
						<input id="name" class="input !pl-10" bind:value={name} autocomplete="name" placeholder="Your full name" required />
					</div>
				</div>
				<div>
					<label class="label" for="email">Email address</label>
					<div class="relative">
						<Mail size={17} class="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate" />
						<input id="email" class="input !pl-10" type="email" bind:value={email} autocomplete="email" placeholder="you@example.com" required />
					</div>
				</div>
				<div>
					<label class="label" for="password">Password</label>
					<div class="relative">
						<Lock size={17} class="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate" />
						<input id="password" class="input !pl-10 !pr-11" type={show ? 'text' : 'password'} bind:value={password} autocomplete="new-password" placeholder="At least 8 characters" required />
						<button type="button" class="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate" onclick={() => (show = !show)} aria-label={show ? 'Hide password' : 'Show password'}>
							{#if show}<EyeOff size={18} />{:else}<Eye size={18} />{/if}
						</button>
					</div>
					<p class="mt-1.5 text-xs text-slate">At least 8 characters, with one letter and one number.</p>
				</div>
				{#if role === 'learner'}
					<div>
						<label class="label" for="grade">Grade / class</label>
						<select id="grade" class="input" bind:value={grade}>
							<option>Primary 1</option><option>Primary 2</option><option>Primary 3</option><option>Primary 4</option><option>Primary 5</option><option>Primary 6</option><option>JSS 1</option><option>JSS 2</option><option>JSS 3</option><option>SSS 1</option><option>SSS 2</option><option>SSS 3</option>
						</select>
					</div>
				{/if}
				<label class="flex items-start gap-2.5 text-sm leading-snug text-slate">
					<input type="checkbox" class="mt-0.5 h-4 w-4 shrink-0 accent-[#0d3b2a]" bind:checked={consent} />
					<span>I agree to the <a href="/terms" class="font-bold text-forest underline">Terms</a> and <a href="/privacy" class="font-bold text-forest underline">Privacy Policy</a>. For learners under 13, a parent or guardian confirms this account.</span>
				</label>
				{#if error}<p class="rounded-xl border border-[#ffd0c7] bg-[#fff3f0] p-3 text-sm font-semibold text-[#a23c17]" role="alert">{error}</p>{/if}
				<button class="btn btn-primary w-full" type="submit" disabled={loading}>{loading ? 'Creating your account…' : 'Create my account'}{#if !loading}<ArrowRight size={17} />{/if}</button>
			</form>

			<p class="mt-6 text-center text-xs font-semibold text-slate">Child-safe by design · NERDC aligned · ₦100 Day Pass · Sabi Keys for families & schools</p>
		</div>
	</main>
</div>
