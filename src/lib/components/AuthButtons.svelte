<script lang="ts">
	import { onMount } from 'svelte';
	import { Code2 } from '@lucide/svelte';

	let services = $state<{ google: boolean; github: boolean } | null>(null);

	onMount(async () => {
		try {
			const response = await fetch('/api/health');
			if (!response.ok) throw new Error('offline');
			const data = await response.json();
			services = { google: Boolean(data.services?.google), github: Boolean(data.services?.github) };
		} catch {
			services = { google: false, github: false };
		}
	});

	let live = $derived(Boolean(services?.google || services?.github));
</script>

<div class="space-y-3">
	<div class="grid gap-2 sm:grid-cols-2">
		<a
			href={services?.google ? '/api/auth/oauth/google' : undefined}
			aria-disabled={!services?.google}
			class={`btn btn-ghost w-full ${services?.google ? '' : 'pointer-events-none opacity-55'}`}
			title={services?.google ? 'Continue with Google' : 'Google sign-in activates on the live deployment'}
		>
			<span class="grid h-5 w-5 place-items-center rounded-full bg-white text-[0.8rem] font-extrabold text-[#4285f4] ring-1 ring-[#e5e0d1]">G</span>
			Continue with Google
		</a>
		<a
			href={services?.github ? '/api/auth/oauth/github' : undefined}
			aria-disabled={!services?.github}
			class={`btn btn-ghost w-full ${services?.github ? '' : 'pointer-events-none opacity-55'}`}
			title={services?.github ? 'Continue with GitHub' : 'GitHub sign-in activates on the live deployment'}
		>
			<Code2 size={17} />
			Continue with GitHub
		</a>
	</div>
	{#if services && !live}
		<p class="text-center text-[0.8rem] font-semibold text-slate">OAuth sign-in is available when Google or GitHub credentials are configured.</p>
	{/if}
	<div class="flex items-center gap-2"><span class="h-px flex-1 bg-[#e7e2d3]"></span><span class="text-[0.75rem] font-extrabold uppercase tracking-wider text-slate">or continue with email</span><span class="h-px flex-1 bg-[#e7e2d3]"></span></div>
</div>
