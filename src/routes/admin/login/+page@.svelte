<script lang="ts">
	import { goto } from '$app/navigation';
	import { Eye, EyeOff, LockKeyhole, ShieldCheck, Sparkles } from '@lucide/svelte';
	import { loginWithIdentity } from '$lib/stores/session';
	import { toast } from '$lib/stores/toast';
	import Logo from '$lib/components/Logo.svelte';
	import Mascot from '$lib/components/Mascot.svelte';

	let email = $state('');
	let password = $state('');
	let show = $state(false);
	let loading = $state(false);
	let error = $state('');

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		error = '';
		loading = true;
		try {
			const response = await fetch('/api/auth/login', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ email, password })
			});
			const data = await response.json().catch(() => ({}));
			if (!response.ok || !data.ok) throw new Error(data.error ?? 'Unable to sign in.');
			loginWithIdentity({ email: data.email, name: 'Sabify Operations', role: 'admin' });
			toast('Super admin session verified', 'success', '🛡️');
			const next = new URLSearchParams(location.search).get('next');
			goto(next?.startsWith('/admin') ? next : '/admin', { replaceState: true });
		} catch (cause) {
			error = cause instanceof Error ? cause.message : 'Unable to sign in.';
		} finally {
			loading = false;
		}
	}
</script>

<svelte:head><title>Super admin sign in · Sabify</title></svelte:head>

<div class="grid min-h-dvh bg-cream lg:grid-cols-[1.1fr_0.9fr]">
	<div class="relative hidden overflow-hidden bg-[#0b2b1f] p-10 text-white lg:flex lg:flex-col lg:justify-between">
		<div class="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-lime/15 blur-3xl"></div>
		<div class="relative"><Logo light size={42} /></div>
		<div class="relative max-w-lg">
			<span class="pill pill-dark text-[0.6rem]"><ShieldCheck size={12} /> Restricted operations console</span>
			<h1 class="mt-4 display text-4xl font-semibold leading-tight">Run the learning universe.</h1>
			<p class="mt-3 text-sm leading-relaxed text-white/55">Revenue, schools, content moderation and learner safety. Every action is scoped to a verified super administrator session.</p>
			<div class="mt-6 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.06] p-3">
				<Mascot size={58} expression="wink" />
				<p class="text-[0.7rem] leading-snug text-white/60">Only <strong class="text-lime">Omaledanjumaogale@gmail.com</strong> is provisioned as a password super admin. Google and GitHub sign-in are available on the main login page.</p>
			</div>
		</div>
		<p class="relative text-[0.62rem] text-white/35">Sabify · E-WIN ecosystem · Made in Nigeria 🇳🇬</p>
	</div>

	<div class="flex items-center justify-center px-5 py-10">
		<div class="w-full max-w-md">
			<div class="lg:hidden"><Logo size={36} /></div>
			<div class="mt-6 lg:mt-0">
				<p class="eyebrow">Super admin</p>
				<h2 class="mt-1 display text-3xl font-semibold">Sign in to operations</h2>
				<p class="mt-1 text-sm text-slate">Protected by a signed, HttpOnly session cookie.</p>
			</div>

			<form class="mt-6 space-y-3" onsubmit={submit}>
				<div>
					<label class="label" for="admin-email">Super admin email</label>
					<input id="admin-email" class="input" type="email" autocomplete="username" bind:value={email} placeholder="you@example.com" required />
				</div>
				<div>
					<label class="label" for="admin-password">Password</label>
					<div class="relative">
						<input id="admin-password" class="input pr-11" type={show ? 'text' : 'password'} autocomplete="current-password" bind:value={password} placeholder="Enter your password" required />
						<button type="button" class="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-slate hover:bg-[#f1eee3]" onclick={() => (show = !show)} aria-label={show ? 'Hide password' : 'Show password'}>
							{#if show}<EyeOff size={16} />{:else}<Eye size={16} />{/if}
						</button>
					</div>
				</div>
				{#if error}<p class="rounded-xl bg-[#fff0ee] px-3 py-2 text-[0.72rem] font-bold text-[#b42318]">{error}</p>{/if}
				<button class="btn btn-primary w-full" type="submit" disabled={loading}>
					{#if loading}<Sparkles size={15} class="animate-spin" /> Verifying…{:else}<LockKeyhole size={15} /> Enter operations console{/if}
				</button>
			</form>

			<div class="mt-4 rounded-2xl border border-[#eee9dc] bg-white p-3 text-[0.66rem] leading-relaxed text-slate">
				<p class="font-extrabold text-ink">Security notes</p>
				<p class="mt-1">Sessions last 8 hours. Failed attempts are rejected server-side. This page is never indexed and is excluded from the public sitemap.</p>
			</div>
			<a href="/" class="mt-4 inline-flex items-center gap-1 text-[0.68rem] font-extrabold text-forest">← Back to Sabify</a>
		</div>
	</div>
</div>
