<script lang="ts">
	import Logo from './Logo.svelte';
	const columns = [
		{
			title: 'Learn',
			links: [
				{ label: 'Subjects', href: '/#subjects' },
				{ label: 'Learning games', href: '/#games' },
				{ label: 'AI study buddy', href: '/app/tutor' },
				{ label: 'Resource library', href: '/app/library' }
			]
		},
		{
			title: 'For grown-ups',
			links: [
				{ label: 'Parents', href: '/parent' },
				{ label: 'Teachers', href: '/teacher' },
				{ label: 'Schools', href: '/#schools' },
				{ label: 'Pricing', href: '/pricing' }
			]
		},
		{
			title: 'Company',
			links: [
				{ label: 'Our story', href: '/#why' },
				{ label: 'Curriculum', href: '/#curriculum' },
				{ label: 'Child safety', href: '/child-safety' },
				{ label: 'Contact', href: 'mailto:support@sabify.ewinproject.org' }
			]
		}
	];
</script>

<footer class="border-t border-[#e8e3d4] bg-[#0b2b1f] text-white">
	<div class="container-page py-14">
		<div class="grid gap-10 lg:grid-cols-[1.4fr_2fr]">
			<div>
				<Logo light size={38} />
				<p class="mt-4 max-w-sm text-sm leading-relaxed text-white/60">
					Nigeria’s gamified learning universe. Built for curious kids, ambitious youths and the teachers and parents who cheer them on.
				</p>
				<div class="mt-5 flex flex-wrap gap-2">
					<span class="pill pill-dark text-[0.7rem]">🇳🇬 NERDC aligned</span>
					<span class="pill pill-dark text-[0.7rem]">🔒 Child-safe AI</span>
					<span class="pill pill-dark text-[0.7rem]">📱 Installable PWA</span>
				</div>
				<a href="https://chat.whatsapp.com/JHiVYQZQoxq3CMN3i39fPZ?s=cl&p=a&iam=2" target="_blank" rel="noreferrer" class="mt-5 inline-flex items-center gap-2 rounded-full bg-[#1faa55] px-4 py-2 text-sm font-bold text-white shadow-lg shadow-black/20 transition hover:bg-[#178a46]">
					<svg viewBox="0 0 24 24" class="h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M17.5 14.4c-.3-.2-1.8-.9-2-1-.3-.1-.5-.2-.7.2-.2.3-.8 1-.9 1.1-.2.2-.3.2-.6.1a8.3 8.3 0 0 1-4.1-3.6c-.3-.5.3-.5.9-1.6.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1 2.9 1.2 3.1c.1.2 2 3.1 5 4.3.7.3 1.2.5 1.6.6.7.2 1.3.2 1.8.1.5-.1 1.6-.7 1.9-1.3.3-.7.3-1.2.2-1.4-.1-.2-.3-.3-.6-.4ZM12 21.8a9.8 9.8 0 0 1-5.6-1.6l-1.8 1.2.5-2.1A9.8 9.8 0 1 1 12 21.8Zm0-21.6A10.2 10.2 0 0 1 1.8 12c0 1.8.5 3.4 1.3 4.9L1.5 23.5l6.8-1.8A10.2 10.2 0 1 0 12 .2Z" transform="scale(1.02) translate(-0.2 -0.2)"/></svg>
					Join the E-WIN Project community on WhatsApp
				</a>
			</div>
			<div class="grid gap-8 sm:grid-cols-3">
				{#each columns as col}
					<div>
						<p class="text-[0.7rem] font-extrabold uppercase tracking-[0.16em] text-white/45">{col.title}</p>
						<ul class="mt-3 space-y-2">
							{#each col.links as link}
								<li><a href={link.href} class="text-sm font-semibold text-white/65 transition hover:text-lime">{link.label}</a></li>
							{/each}
						</ul>
					</div>
				{/each}
			</div>
		</div>
		<div class="mt-12 flex flex-col gap-3 border-t border-white/10 pt-6 sm:flex-row sm:items-center sm:justify-between">
			<p class="text-xs text-white/40">© {new Date().getFullYear()} Sabify Technologies Ltd. All rights reserved.</p>
			<div class="flex flex-wrap gap-4 text-xs font-semibold text-white/45">
				<a href="/terms" class="hover:text-white">Terms</a>
				<a href="/privacy" class="hover:text-white">Privacy</a>
				<a href="/child-safety" class="hover:text-white">Child safety</a>
				<a href="mailto:support@sabify.ewinproject.org" class="hover:text-white">support@sabify.ewinproject.org</a>
			</div>
		</div>
	</div>
</footer>
