<script lang="ts">
	import Shell from '$lib/components/Shell.svelte';
	import type { Snippet } from 'svelte';
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import { session } from '$lib/stores/session';
	import { toast } from '$lib/stores/toast';
	import { roleAllowed } from '$lib/access';

	let { children }: { children: Snippet } = $props();

	let path = $derived($page.url.pathname);
	let loading = $derived($session.status === 'loading');
	let authed = $derived(Boolean($session.user));
	let roleOk = $derived(authed && roleAllowed($session.user!.role, 'teacher'));

	$effect(() => {
		if (!loading && !authed) {
			goto('/login?next=' + encodeURIComponent(path + $page.url.search), { replaceState: true });
		}
	});

	$effect(() => {
		if (authed && !roleOk) {
			toast('This area is for teacher accounts. Switching you to your own dashboard.', 'error', '🔐');
			goto('/app', { replaceState: true });
		}
	});
</script>

<Shell role="teacher">
	{#if !authed || !roleOk}
		<div class="flex min-h-[60vh] items-center justify-center p-6 text-sm font-bold text-slate">{!authed ? 'Redirecting to sign in…' : 'Opening your dashboard…'}</div>
	{:else}
		{@render children()}
	{/if}
</Shell>
