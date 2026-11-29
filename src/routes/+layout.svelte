<script lang="ts">
	import '../app.css';
	import ToastHost from '$lib/components/ToastHost.svelte';
	import Confetti from '$lib/components/Confetti.svelte';
	import { onMount, type Snippet } from 'svelte';
	import { initBackendSync } from '$lib/backend/sync';

	let { children }: { children: Snippet } = $props();

	onMount(() => {
		initBackendSync();
	});
</script>

<svelte:head>
	<title>Sabify — Learn it. Play it. Own it.</title>
</svelte:head>

<ToastHost />
<Confetti />
{@render children()}
