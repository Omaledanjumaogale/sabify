<script lang="ts">
	import Shell from '$lib/components/Shell.svelte';
	import PlanGate from '$lib/components/PlanGate.svelte';
	import type { Snippet } from 'svelte';
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import { session } from '$lib/stores/session';
	import { subscription } from '$lib/stores/subscription';
	import { toast } from '$lib/stores/toast';
	import { roleAllowed, planLocked, featureLabel, readNext } from '$lib/access';

	let { children }: { children: Snippet } = $props();

	let path = $derived($page.url.pathname);
	let authed = $derived(Boolean($session.user));
	let roleOk = $derived(authed && roleAllowed($session.user!.role, 'parent'));
	let locked = $derived(roleOk && planLocked(path, $subscription));
	let gateOpen = $state(false);

	// Gate 1 — no account: credentials required, deep link preserved.
	$effect(() => {
		if (!authed) {
			goto('/login?next=' + encodeURIComponent(path + $page.url.search), { replaceState: true });
			return;
		}
	});

	// Gate 2 — RBAC: only parents (and admins) may open this section.
	$effect(() => {
		if (authed && !roleOk) {
			toast('This area is for parent accounts. Switching you to your own dashboard.', 'error', '🔐');
			goto('/app', { replaceState: true });
		}
	});

	// Gate 3 — plan: parents without an active plan get the top-up popup when the
	// route is entered. Dismissing it reveals the locked panel instead of a fight.
	let seenPath = $state('');
	$effect(() => {
		if (locked) {
			if (seenPath !== path) {
				seenPath = path;
				gateOpen = true;
			}
		} else {
			seenPath = '';
			gateOpen = false;
		}
	});
</script>

<Shell role="parent">
	{#if !authed || !roleOk}
		<div class="flex min-h-[60vh] items-center justify-center p-6 text-sm font-bold text-slate">{!authed ? 'Redirecting to sign in…' : 'Opening your dashboard…'}</div>
	{:else if locked}
		<PlanGate bind:open={gateOpen} feature={featureLabel(path)} />
	{:else}
		{@render children()}
	{/if}
</Shell>
