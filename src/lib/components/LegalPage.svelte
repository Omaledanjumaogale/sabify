<script lang="ts">
	import type { Snippet } from 'svelte';
	import Logo from './Logo.svelte';
	import Footer from './Footer.svelte';

	let { title, summary, updated, children }: { title: string; summary: string; updated: string; children: Snippet } = $props();
</script>

<div class="min-h-dvh bg-cream">
	<header class="border-b border-[#e8e2d2]">
		<div class="container-page flex items-center justify-between py-4">
			<a href="/" aria-label="Sabify home"><Logo size={34} /></a>
			<a href="/login" class="text-sm font-extrabold text-forest">Sign in</a>
		</div>
	</header>

	<main class="container-page max-w-3xl py-12 sm:py-16">
		<p class="eyebrow">Legal</p>
		<h1 class="mt-2 display text-4xl font-semibold sm:text-5xl">{title}</h1>
		<p class="mt-3 text-base leading-relaxed text-slate">{summary}</p>
		<p class="mt-3 text-sm font-bold text-slate/80">Last updated: {updated}</p>
		<div class="legal-prose mt-9 space-y-6">
			{@render children()}
		</div>
	</main>

	<Footer />
</div>

<style>
	.legal-prose :global(h2) {
		font-family: var(--font-display);
		font-size: 1.35rem;
		font-weight: 600;
		margin-top: 2rem;
		color: var(--color-forest);
	}
	.legal-prose :global(h2:first-child) {
		margin-top: 0;
	}
	.legal-prose :global(p),
	.legal-prose :global(li) {
		font-size: 0.95rem;
		line-height: 1.75;
		color: #40564b;
	}
	.legal-prose :global(ul) {
		list-style: disc;
		padding-left: 1.25rem;
		display: grid;
		gap: 0.35rem;
	}
	.legal-prose :global(a) {
		color: var(--color-forest);
		font-weight: 800;
		text-decoration: underline;
		text-underline-offset: 3px;
	}
</style>
