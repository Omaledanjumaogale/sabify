<script lang="ts">
	import { untrack } from 'svelte';
	import * as THREE from 'three';
	import { Eye, Play, RotateCcw, Sparkles, Wand2 } from '@lucide/svelte';
	import { getGame } from '$lib/data/games';
	import { progress, recordGame } from '$lib/stores/progress';
	import { celebrate } from '$lib/utils';
	import { playTone } from '$lib/engine/sound';
	import GameTopBar from '$lib/components/games/GameTopBar.svelte';
	import GameResult from '$lib/components/games/GameResult.svelte';

	const game = getGame('juju-cards')!;

	const SUITS = [
		{ name: 'Suya', symbol: '🌶️', color: '#d43f2a' },
		{ name: 'Palm', symbol: '🌴', color: '#0b6b45' },
		{ name: 'Crown', symbol: '👑', color: '#7a4f00' },
		{ name: 'Drum', symbol: '🥁', color: '#3b82f6' }
	];
	interface CardDef { id: number; value: string; suit: number }

	const CARD_VALUES = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
	const DECK: CardDef[] = Array.from({ length: 21 }, (_, i) => ({
		id: i,
		value: CARD_VALUES[Math.floor(i / 4) % 13],
		suit: i % 4
	}));

	type Phase = 'intro' | 'deal' | 'pick' | 'reveal';
	let started = $state(false);
	let over = $state(false);
	let phase = $state<Phase>('intro');
	let round = $state(0);
	let secret = $state(-1);
	let revealed = $state<{ value: string; suitName: string } | null>(null);
	let score = $state(0);
	let xp = $state(0);
	let best = $derived($progress.gameBests['juju-cards'] ?? 0);
	let hint = $state('Look at the cards and silently memorise ONE.');

	/* three.js */
	let host = $state<HTMLDivElement | null>(null);
	let renderer: THREE.WebGLRenderer | null = null;
	let scene: THREE.Scene | null = null;
	let camera: THREE.PerspectiveCamera | null = null;
	const meshes = new Map<number, THREE.Mesh>();
	/** Deal order of card ids — the trick's actual state. */
	let order: number[] = DECK.map((c) => c.id);
	let pickedColumn = 0;
	let raycaster = new THREE.Raycaster();
	let pointer = new THREE.Vector2();

	function cardTexture(card: CardDef): THREE.CanvasTexture {
		const canvas = document.createElement('canvas');
		canvas.width = 256;
		canvas.height = 360;
		const ctx = canvas.getContext('2d')!;
		const suit = SUITS[card.suit];
		ctx.fillStyle = '#faf6ea';
		ctx.fillRect(0, 0, 256, 360);
		ctx.strokeStyle = suit.color;
		ctx.lineWidth = 10;
		ctx.strokeRect(10, 10, 236, 340);
		ctx.fillStyle = suit.color;
		ctx.font = '900 64px system-ui, sans-serif';
		ctx.textAlign = 'center';
		ctx.fillText(card.value, 128, 120);
		ctx.font = '90px system-ui, sans-serif';
		ctx.fillText(suit.symbol, 128, 240);
		ctx.font = '700 26px system-ui, sans-serif';
		ctx.fillStyle = '#3a3630';
		ctx.fillText(suit.name, 128, 320);
		return new THREE.CanvasTexture(canvas);
	}

	function layoutTargets(arrangement: number[]) {
		// arrangement: array of {id, x, z, lift} in deal order
		for (const [i, id] of arrangement.entries()) {
			const mesh = meshes.get(id)!;
			const col = i % 3;
			const row = Math.floor(i / 3);
			mesh.userData.target = {
				x: (col - 1) * 2.0,
				y: 0.02 + row * 0.001,
				z: (row - 3) * 0.78
			};
		}
	}

	function dealColumns() {
		// Deal row by row: column c gets card at index r*3+c.
		layoutTargets(order.map((id) => id));
		phase = 'pick';
		hint = `Deal ${round + 1} of 3 — which column holds YOUR card? Tap it.`;
		playTone('move');
	}

	function collect(picked: number) {
		const columns: number[][] = [[], [], []];
		for (const [i, id] of order.entries()) columns[i % 3].push(id);
		const others = [0, 1, 2].filter((c) => c !== picked);
		order = [...columns[others[0]], ...columns[picked], ...columns[others[1]]];
		pickedColumn = picked;
		// Stack up briefly then redeal.
		layoutTargets(order.map((id, i) => id).map((id) => id));
		playTone('click');
		round++;
		if (round >= 3) {
			reveal();
		} else {
			phase = 'deal';
			hint = 'Collecting the piles…';
			setTimeout(dealColumns, 500);
		}
	}

	function reveal() {
		const chosenId = order[10];
		const chosen = DECK[chosenId];
		phase = 'reveal';
		hint = 'Sabí reading your mind…';
		setTimeout(() => {
			revealed = { value: chosen.value, suitName: SUITS[chosen.suit].name };
			const mesh = meshes.get(chosenId)!;
			mesh.userData.target = { x: 0, y: 2.4, z: 1.5 };
			playTone('correct');
			celebrate();
			score = 320;
			xp = 80;
			recordGame('juju-cards', score, xp, true);
			hint = `Gotcha! The maths: 21 cards split three ways is 7-7-7 — your card lands in the middle pile every time. Three splits: 7 → 7 → 1.`;
		}, 1200);
	}

	function start() {
		started = true;
		over = false;
		phase = 'deal';
		round = 0;
		revealed = null;
		score = 0;
		xp = 0;
		secret = -1;
		// Shuffle visual order slightly for flavour (trick works for any order).
		order = DECK.map((c) => c.id);
		for (let i = order.length - 1; i > 0; i--) {
			const j = Math.floor(Math.random() * (i + 1));
			[order[i], order[j]] = [order[j], order[i]];
		}
		hint = 'Look at the cards and silently memorise ONE.';
		setTimeout(dealColumns, 900);
	}

	function pickByTap(event: PointerEvent) {
		if (phase !== 'pick' || !renderer || !camera) return;
		const rect = renderer.domElement.getBoundingClientRect();
		pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
		pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
		raycaster.setFromCamera(pointer, camera);
		const hits = raycaster.intersectObjects([...meshes.values()], false);
		if (!hits.length) return;
		const mesh = hits[0].object as THREE.Mesh;
		const column = Math.round((mesh.userData.target.x / 2.0) + 1);
		collect(Math.max(0, Math.min(2, column)));
	}

	function buildScene() {
		if (!host) return;
		const smallScreen = Math.min(window.innerWidth, window.innerHeight) <= 700;
				renderer = new THREE.WebGLRenderer({ antialias: !smallScreen, alpha: true, powerPreference: 'high-performance' });
				renderer.setPixelRatio(smallScreen ? Math.min(devicePixelRatio, 1.5) : Math.min(devicePixelRatio, 2));
		renderer.setSize(host.clientWidth, host.clientHeight);
		host.appendChild(renderer.domElement);
		scene = new THREE.Scene();
		camera = new THREE.PerspectiveCamera(46, host.clientWidth / host.clientHeight, 0.1, 100);
		camera.position.set(0, 9.5, 8.5);
		camera.lookAt(0, 0, 0.6);

		scene.add(new THREE.AmbientLight(0xffffff, 0.85));
		const sun = new THREE.DirectionalLight(0xffe9c4, 0.9);
		sun.position.set(4, 10, 6);
		scene.add(sun);

		const table = new THREE.Mesh(
			new THREE.CircleGeometry(9, 48),
			new THREE.MeshStandardMaterial({ color: 0x14342b, roughness: 0.9 })
		);
		table.rotation.x = -Math.PI / 2;
		table.position.y = -0.12;
		scene.add(table);

		const cardGeo = new THREE.PlaneGeometry(1.7, 2.4);
		DECK.forEach((card) => {
			const material = new THREE.MeshStandardMaterial({ map: cardTexture(card), roughness: 0.5, side: THREE.DoubleSide });
			const mesh = new THREE.Mesh(cardGeo, material);
			mesh.rotation.x = -Math.PI / 2;
			mesh.position.set((Math.random() - 0.5) * 0.6, 0.02, -6);
			mesh.userData = { id: card.id, target: { x: 0, y: 0.02, z: -6 } };
			scene!.add(mesh);
			meshes.set(card.id, mesh);
		});
	}

	$effect(() => {
		if (!host) return;
		return untrack(() => {
			buildScene();
			let raf = 0;
			const animate = () => {
				raf = requestAnimationFrame(animate);
				if (!renderer || !scene || !camera) return;
				meshes.forEach((mesh) => {
					const target = mesh.userData.target as { x: number; y: number; z: number };
					if (target) {
						mesh.position.lerp(new THREE.Vector3(target.x, target.y, target.z), 0.12);
					}
				});
				renderer.render(scene, camera);
			};
			animate();
			const dom = renderer!.domElement;
			dom.addEventListener('pointerup', pickByTap);
			const resize = () => {
				if (!renderer || !camera || !host) return;
				renderer.setSize(host.clientWidth, host.clientHeight);
				camera.aspect = host.clientWidth / host.clientHeight;
				camera.updateProjectionMatrix();
			};
			window.addEventListener('resize', resize);
			return () => {
				cancelAnimationFrame(raf);
				window.removeEventListener('resize', resize);
				dom.removeEventListener('pointerup', pickByTap);
				renderer?.dispose();
				if (host && renderer) host.removeChild(renderer.domElement);
			};
		});
	});
</script>

<svelte:head><title>Juju Cards · Sabify Arcade</title></svelte:head>

<div class="space-y-3">
	<GameTopBar {game} {score} {best} status={phase === 'pick' ? `Deal ${round + 1}/3 — tap your column` : phase === 'reveal' ? 'Revealing…' : 'The mind-reading trick'} />

	<div class="overflow-hidden rounded-[2rem] border border-[#e3ddca] bg-gradient-to-br from-[#7a1f3d] via-[#a83256] to-[#ffc53d] p-4 shadow-soft sm:p-6">
		<div class="relative">
			<div bind:this={host} class="mx-auto h-[360px] w-full max-w-xl touch-none select-none rounded-2xl bg-[#2a0a14]/40 sm:h-[440px]" role="application" aria-label="3D card table"></div>
			{#if !started && !over}
				<div class="absolute inset-0 z-10 flex items-center justify-center p-3">
					<div class="w-full max-w-md rounded-[1.75rem] border border-white/30 bg-white/95 p-6 text-center">
						<span class="text-4xl">🃏</span>
						<h1 class="mt-2 display text-2xl font-semibold">Juju Cards</h1>
						<p class="mt-1 text-xs text-slate">21 cards. One secret card. Sabi reads your mind — three deals, three taps, one impossible reveal.</p>
						<button class="btn btn-primary mt-4 w-full" onclick={start}><Play size={16} fill="currentColor" /> Start the trick</button>
						<p class="mt-2 text-[0.6rem] text-slate">You never touch the cards — Sabi does all the dealing.</p>
					</div>
				</div>
			{:else if phase === 'reveal' && revealed}
				<div class="absolute inset-0 z-10 flex items-center justify-center overflow-y-auto p-3">
					<GameResult
						title={`It's the ${revealed.value} of ${revealed.suitName}!`}
						subtitle="Sabi never saw your card — the deal itself hid it in the middle, three times running. That's binary search wearing a costume."
						{score}
						{xp}
						{best}
						stats={[
							{ label: 'Rounds', value: '3' },
							{ label: 'Cards', value: '21' },
							{ label: 'Your taps', value: '3' }
						]}
						onreplay={start}
						nextHref="/app/games"
					/>
				</div>
			{/if}
		</div>
		{#if started && !over}
			<div class="mt-3 flex flex-wrap items-center justify-center gap-2">
				<span class="pill bg-white/90 text-[0.62rem] text-[#2a0a14]"><Wand2 size={12} /> {hint}</span>
				{#if phase === 'pick'}
					<div class="flex gap-1.5">
						{#each [0, 1, 2] as column}
							<button class="btn btn-white btn-sm" onclick={() => collect(column)}>Column {column + 1}</button>
						{/each}
					</div>
				{/if}
				{#if phase === 'deal'}
					<button class="btn btn-white btn-sm" onclick={dealColumns}><Eye size={13} /> Deal now</button>
				{/if}
				<button class="btn btn-white btn-sm" onclick={start}><RotateCcw size={13} /> Restart</button>
			</div>
		{/if}
	</div>

	<div class="flex flex-wrap items-center justify-between gap-2 px-1 text-[0.64rem] font-bold text-slate">
		<span class="flex items-center gap-1"><Sparkles size={12} /> Works every time — and it is pure maths, no juju.</span>
		<span>Tap a card, or use the column buttons.</span>
	</div>
</div>

	