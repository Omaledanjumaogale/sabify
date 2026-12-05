<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { loginWithIdentity } from '$lib/stores/session';
	import { popNext } from '$lib/access';
	import Logo from '$lib/components/Logo.svelte';
	import Mascot from '$lib/components/Mascot.svelte';

	let status = $state('Checking your secure sign-in…');
	let failed = $state(false);

	onMount(async () => {
		try {
			const response = await fetch('/api/auth/session', { headers: { Accept: 'application/json' } });
			const data = await response.json();
			if (!response.ok || !data.authenticated) {
				failed = true;
				status = 'That sign-in link has expired. Please try again.';
				return;
			}
			const role = data.role === 'superadmin' || data.role === 'admin' ? 'admin' : data.role === 'teacher' ? 'teacher' : data.role === 'parent' ? 'parent' : 'learner';
			loginWithIdentity({ email: data.email, name: data.name, role });
			status = `Welcome, ${data.name}. Opening your workspace…`;
			setTimeout(() => {
				const next = popNext();
				const dest = next && next.startsWith('/') ? next : role === 'admin' ? '/admin' : role === 'teacher' ? '/teacher' : role === 'parent' ? '/parent' : '/app';
				goto(dest, { replaceState: true });
			}, 500);
		} catch {
			failed = true;
			status = 'We could not reach the sign-in service. Please try again.';
		}
	});
</script>

<svelte:head><title>Signing you in · Sabify</title></svelte:head>

<div class="mesh-hero grain relative grid min-h-dvh place-items-center px-5 py-16">
	<div class="relative w-full max-w-md rounded-[2rem] border border-[#e3ddca] bg-white/90 p-7 text-center shadow-soft backdrop-blur">
		<div class="flex justify-center"><Logo size={44} /></div>
		<div class="mt-4 flex justify-center"><Mascot size={92} expression={failed ? 'think' : 'cheer'} float={!failed} /></div>
		<h1 class="mt-3 display text-2xl font-semibold">{failed ? 'Sign-in needs another try' : 'You are signed in'}</h1>
		<p class="mt-1 text-sm text-slate">{status}</p>
		{#if failed}
			<a href="/login" class="btn btn-primary mt-4 w-full">Back to sign in</a>
		{:else}
			<div class="mt-4 flex items-center justify-center gap-2 text-[0.66rem] font-bold text-[#0b6b45]"><span class="h-2 w-2 animate-pulse rounded-full bg-emerald"></span> Securing your session</div>
		{/if}
	</div>
</div>
