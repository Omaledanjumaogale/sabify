<script lang="ts">
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { Eye, EyeOff, Lock, Mail, ArrowRight, Check, ShieldCheck, ArrowLeft } from '@lucide/svelte';
	import Logo from '$lib/components/Logo.svelte';
	import Mascot from '$lib/components/Mascot.svelte';
	import AuthButtons from '$lib/components/AuthButtons.svelte';
	import { login, refreshSession, session } from '$lib/stores/session';
	import { completePasswordReset, requestPasswordReset } from '$lib/backend/auth-client';
	import { toast } from '$lib/stores/toast';
	import { readNext, popNext, stashNext } from '$lib/access';

	let email = $state('');
	let password = $state('');
	let show = $state(false);
	let loading = $state(false);
	let error = $state('');
	let forgot = $state(false);
	let resetStep = $state<'request' | 'complete'>('request');
	let resetCode = $state('');
	let resetPassword = $state('');
	let resetBusy = $state(false);
	let resetMessage = $state('');

	function destination(role?: string): string {
		const next = readNext() ?? popNext();
		if (next && next.startsWith('/')) return next;
		if (role === 'admin') return '/admin';
		if (role === 'teacher') return '/teacher';
		if (role === 'parent') return '/parent';
		return '/app';
	}

	onMount(() => {
		const next = readNext();
		if (next) stashNext(next);
		const reason = new URLSearchParams(location.search).get('oauth');
		if (reason === 'cancelled') toast('Sign-in was cancelled. You can try again.', 'info', '↩️');
		else if (reason === 'state_error') toast('That sign-in link expired. Please try again.', 'error', '🔐');
		else if (reason) toast('Social sign-in could not complete. Please try again.', 'error', '⚠️');
		if ($session.status === 'loading') void refreshSession();
	});

	$effect(() => {
		if ($session.status === 'authenticated' && $session.user) {
			goto(destination($session.user.role), { replaceState: true });
		}
	});

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		error = '';
		if (!email.trim() || !password) {
			error = 'Enter your email and password.';
			return;
		}
		loading = true;
		try {
			const result = await login(email.trim(), password);
			if (!result.ok) {
				error = result.error ?? 'Unable to sign in.';
				return;
			}
			toast('Welcome back — your workspace is ready.', 'success', '👋');
			goto(destination(result.user?.role), { replaceState: true });
		} finally {
			loading = false;
		}
	}

	async function sendReset() {
		resetMessage = '';
		if (!email.trim()) {
			resetMessage = 'Enter the email on your account first.';
			return;
		}
		resetBusy = true;
		try {
			const result = await requestPasswordReset(email.trim());
			if (!result.ok) {
				resetMessage = result.error;
				return;
			}
			resetStep = 'complete';
			toast(result.data.message, 'success', '✉️');
		} finally {
			resetBusy = false;
		}
	}

	async function finishReset() {
		resetMessage = '';
		if (resetCode.replace(/\D/g, '').length !== 6 || resetPassword.length < 8) {
			resetMessage = 'Enter the six-digit code and a password of at least 8 characters.';
			return;
		}
		resetBusy = true;
		try {
			const result = await completePasswordReset(email.trim(), resetCode, resetPassword);
			if (!result.ok) {
				resetMessage = result.error;
				return;
			}
			toast('Password updated. Log in with your new password.', 'success', '🔓');
			password = resetPassword;
			forgot = false;
			resetStep = 'request';
			resetCode = '';
			resetPassword = '';
		} finally {
			resetBusy = false;
		}
	}
</script>

<svelte:head><title>Log in · Sabify</title></svelte:head>

<div class="grid min-h-dvh lg:grid-cols-[1.02fr_0.98fr]">
	<aside class="relative hidden overflow-hidden bg-[#0b2b1f] p-10 text-white lg:flex lg:flex-col lg:justify-between">
		<div class="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-lime/15 blur-3xl"></div>
		<div class="pointer-events-none absolute -bottom-24 -left-16 h-80 w-80 rounded-full bg-gold/10 blur-3xl"></div>
		<div class="relative"><Logo light size={38} /></div>
		<div class="relative mx-auto max-w-md">
			<Mascot size={168} expression="wink" float />
			<h1 class="mt-6 display text-4xl font-semibold leading-[1.05]">Welcome back.<br />Your streak missed you.</h1>
			<p class="mt-3 text-base leading-relaxed text-white/60">Pick up where you left off — one lesson, one game, one small win at a time.</p>
			<ul class="mt-6 space-y-3">
				{#each ['All 8 subjects and 7 games in one place', 'A study buddy that hints instead of guessing', 'Progress reports parents and teachers can act on'] as fact}
					<li class="flex items-start gap-2.5 text-sm font-semibold text-white/75"><Check size={16} class="mt-0.5 shrink-0 text-lime" /> {fact}</li>
				{/each}
			</ul>
		</div>
		<div class="relative rounded-2xl border border-white/10 bg-white/[0.05] p-4">
			<p class="flex items-center gap-2 text-sm font-bold text-white/80"><ShieldCheck size={15} class="text-lime" /> Accounts are verified by our servers</p>
			<p class="mt-2 text-sm leading-relaxed text-white/55">Passwords are hashed with PBKDF2. Sessions are signed, HTTP-only and revocable. Part of the <a href="https://ewinproject.org" class="font-bold text-lime underline decoration-lime/40 underline-offset-2" target="_blank" rel="noreferrer">E-WIN ecosystem</a>.</p>
		</div>
	</aside>

	<main class="flex flex-col justify-center bg-cream px-5 py-10 sm:px-10">
		<div class="mx-auto w-full max-w-md">
			<div class="mb-8 flex items-center justify-between lg:hidden">
				<Logo size={34} />
				<a href="/" class="text-sm font-extrabold text-slate">Back home</a>
			</div>

			{#if forgot}
				<button class="mb-5 flex items-center gap-1.5 text-sm font-extrabold text-slate hover:text-forest" onclick={() => (forgot = false)}><ArrowLeft size={15} /> Back to log in</button>
				<p class="eyebrow">Password reset</p>
				<h1 class="mt-2 display text-3xl font-semibold">{resetStep === 'request' ? 'Find your way back in.' : 'Check your inbox.'}</h1>
				<p class="mt-2 text-sm leading-relaxed text-slate">{resetStep === 'request' ? 'We will email a six-digit code to the address on your account.' : `Enter the code we sent to ${email.trim()} and choose a new password.`}</p>
				<div class="mt-5 space-y-3">
					{#if resetStep === 'request'}
						<div>
							<label class="label" for="reset-email">Email address</label>
							<input id="reset-email" class="input" type="email" bind:value={email} autocomplete="email" placeholder="you@example.com" />
						</div>
						<button class="btn btn-primary w-full" onclick={sendReset} disabled={resetBusy}>{resetBusy ? 'Sending…' : 'Send reset code'}</button>
					{:else}
						<div>
							<label class="label" for="reset-code">Six-digit code</label>
							<input id="reset-code" class="input tracking-[0.35em]" inputmode="numeric" maxlength="6" bind:value={resetCode} placeholder="000000" />
						</div>
						<div>
							<label class="label" for="reset-password">New password</label>
							<input id="reset-password" class="input" type="password" bind:value={resetPassword} autocomplete="new-password" placeholder="At least 8 characters" />
						</div>
						<button class="btn btn-primary w-full" onclick={finishReset} disabled={resetBusy}>{resetBusy ? 'Updating…' : 'Update password'}</button>
						<button class="btn btn-ghost w-full" onclick={() => (resetStep = 'request')}>Send a new code</button>
					{/if}
					{#if resetMessage}<p class="rounded-xl border border-[#ffd0c7] bg-[#fff3f0] p-3 text-sm font-semibold text-[#a23c17]" role="alert">{resetMessage}</p>{/if}
					<p class="text-center text-sm text-slate">No email arriving? Write to <a class="font-extrabold text-forest" href="mailto:hello@sabify.ewinproject.org">hello@sabify.ewinproject.org</a>.</p>
				</div>
			{:else}
				<p class="eyebrow">Log in</p>
				<h1 class="mt-2 display text-3xl font-semibold sm:text-4xl">Good to see you again.</h1>
				<p class="mt-2 text-base text-slate">Log in to continue your learning adventure.</p>

				<div class="mt-6"><AuthButtons /></div>

				<div class="my-6 flex items-center gap-3"><div class="h-px flex-1 bg-[#e5e0d1]"></div><span class="text-xs font-bold uppercase tracking-wider text-slate">or with email</span><div class="h-px flex-1 bg-[#e5e0d1]"></div></div>

				<form class="space-y-4" onsubmit={submit} novalidate>
					<div>
						<label class="label" for="email">Email address</label>
						<div class="relative">
							<Mail size={17} class="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate" />
							<input id="email" class="input !pl-10" type="email" bind:value={email} autocomplete="email" placeholder="you@example.com" required />
						</div>
					</div>
					<div>
						<div class="flex items-center justify-between">
							<label class="label" for="password">Password</label>
							<button type="button" class="mb-1 text-sm font-extrabold text-forest hover:underline" onclick={() => { forgot = true; resetMessage = ''; }}>Forgot password?</button>
						</div>
						<div class="relative">
							<Lock size={17} class="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate" />
							<input id="password" class="input !pl-10 !pr-11" type={show ? 'text' : 'password'} bind:value={password} autocomplete="current-password" placeholder="Your password" required />
							<button type="button" class="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate" onclick={() => (show = !show)} aria-label={show ? 'Hide password' : 'Show password'}>
								{#if show}<EyeOff size={18} />{:else}<Eye size={18} />{/if}
							</button>
						</div>
					</div>
					{#if error}<p class="rounded-xl border border-[#ffd0c7] bg-[#fff3f0] p-3 text-sm font-semibold text-[#a23c17]" role="alert">{error}</p>{/if}
					<button class="btn btn-primary w-full" type="submit" disabled={loading}>
						{#if loading}Signing in…{:else}<span>Log in</span><ArrowRight size={17} />{/if}
					</button>
				</form>

				<p class="mt-7 text-center text-sm text-slate">New to Sabify? <a href="/signup" class="font-extrabold text-forest hover:underline">Create a free account</a></p>
				<p class="mt-4 flex items-center justify-center gap-1.5 text-xs font-semibold text-slate"><ShieldCheck size={14} /> Child-safe · No card needed · Cancel anytime</p>
			{/if}
		</div>
	</main>
</div>
