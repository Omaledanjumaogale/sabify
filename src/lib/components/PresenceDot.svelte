<script lang="ts">
	import type { PresenceState } from '$lib/stores/presence';

	let { status = 'offline', size = 10 }: { status?: PresenceState; size?: number } = $props();

	const colors: Record<PresenceState, string> = {
		online: '#22c55e',
		away: '#f59e0b',
		offline: '#ef4444'
	};
	const titles: Record<PresenceState, string> = {
		online: 'Online in the app',
		away: 'Away — app minimised',
		offline: 'Not online'
	};
</script>

<span
	class="inline-block rounded-full ring-2 ring-white"
	style={`width:${size}px;height:${size}px;background:${colors[status]};${status === 'online' ? 'box-shadow:0 0 0 3px rgba(34,197,94,0.25);' : ''}`}
	title={titles[status]}
>
</span>
