<script lang="ts">
	import { Moon, Sun } from '@lucide/svelte';
	import { theme, toggleTheme } from '$lib/stores/theme';

	let { variant = 'light' }: { variant?: 'light' | 'dark' } = $props();
</script>

<button
	class={`btn btn-icon ${variant === 'dark' ? 'btn-white' : 'btn-ghost'}`}
	onclick={toggleTheme}
	aria-label={$theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
	title={$theme === 'dark' ? 'Light mode' : 'Dark mode'}
>
	{#if $theme === 'dark'}
		<Sun size={17} class="text-[#ffd27a]" />
	{:else}
		<Moon size={17} />
	{/if}
</button>
