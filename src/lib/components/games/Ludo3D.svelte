<script lang="ts">
	import { untrack } from 'svelte';
	import * as THREE from 'three';
	import { Dices, Play, RotateCcw, Trophy } from '@lucide/svelte';
	import { getGame } from '$lib/data/games';
	import { progress, recordGame } from '$lib/stores/progress';
	import { celebrate } from '$lib/utils';
	import { playTone } from '$lib/engine/sound';
	import GameTopBar from '$lib/components/games/GameTopBar.svelte';
	import GameResult from '$lib/components/games/GameResult.svelte';

	const game = getGame('ludo-3d')!;

	/* ---------------- Board geometry (classic 15×15 cross) --------------- */
	type P = [number, number];
	const RING: P[] = [];
	{
		// Clockwise ring of 52 squares around the cross.
		const push = (from: P, to: P) => {
			const dr = Math.sign(to[0] - from[0]);
			const dc = Math.sign(to[1] - from[1]);
			let r = from[0], c = from[1];
			while (true) {
				RING.push([r, c]);
				if (r === to[0] && c === to[1]) break;
				r += dr;
				c += dc;
			}
		};
		push([6, 1], [6, 5]);       // top arm left→centre
		push([5, 6], [1, 6]);       // up right side of top arm
		push([0, 6], [0, 8]);       // top edge
		push([0, 9], [6, 9]);
		push([7, 10], [7, 14]);
		push([8, 14], [14, 14]);
		push([14, 13], [8, 13]);
		push([14, 12], [14, 6]);
		push([13, 5], [7, 5]);
		push([6, 4], [6, 0]);
		push([5, 0], [0, 0]);
		push([0, 1], [5, 1]);
	}
	const RING_START: Record<number, number> = { 0: 0, 1: 13, 2: 26, 3: 39 };
	const HOME_PATHS: Record<number, P[]> = {
		0: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6]],
		1: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7]],
		2: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9], [7, 8]],
		3: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7], [8, 7]]
	};
	const YARD_CELLS: Record<number, P[]> = {
		0: [[1, 1], [1, 3], [3, 1], [3, 3]],
		1: [[1, 11], [1, 13], [3, 11], [3, 13]],
		2: [[11, 11], [11, 13], [13, 11], [13, 13]],
		3: [[11, 1], [11, 3], [13, 1], [13, 3]]
	};
	const PLAYER_COLORS = [0x2f9e63, 0xe4572e, 0xffc53d, 0x3b82f6];
	const PLAYER_NAMES = ['Green (you)', 'Red', 'Yellow', 'Blue'];
	const TOTAL_STEPS = 56; // 51 ring steps + 5 home squares

	/* ---------------- Game state ----------------------------------------- */
	type Token = { player: number; index: number; step: number };
	/** step: -1 = yard, 0..50 = ring, 51..55 = home run, 56 = home */
	let tokens = $state<Token[]>([]);
	let turn = $state(0);
	let dice = $state(1);
	let rolled = $state(false);
	let mustRelease = $state(false);
	let finished = $state(false);
	let over = $state(false);
	let started = $state(false);
	let score = $state(0);
	let xp = $state(0);
	let best = $derived($progress.gameBests['ludo-3d'] ?? 0);
	let status = $state('Roll a 6 to leave your yard!');
	let movable = $state<number[]>([]);
	let winner = $state(-1);
	let captureFx = $state(0);

	/* three.js handles */
	let host = $state<HTMLDivElement | null>(null);
	let renderer: THREE.WebGLRenderer | null = null;
	let scene: THREE.Scene | null = null;
	let camera: THREE.PerspectiveCamera | null = null;
	const tokenMeshes: THREE.Mesh[] = [];
	const homeMarkers: THREE.Mesh[] = [];
	let raycaster = new THREE.Raycaster();
	let pointer = new THREE.Vector2();
	let dragMoved = false;
	let dragStart = { x: 0, y: 0 };
	let azimuth = Math.PI * 0.25;
	let elevation = Math.PI * 0.42;
	let radius = 17;
	let aiTimer: ReturnType<typeof setTimeout> | null = null;

	const cellX = (cell: P) => cell[1] - 7;
	const cellZ = (cell: P) => cell[0] - 7;

	function ringCell(player: number, step: number): P {
		return RING[(RING_START[player] + step) % 52];
	}

	function tokenCell(token: Token): P | null {
		if (token.step === -1) return YARD_CELLS[token.player][token.index];
		if (token.step >= TOTAL_STEPS) return null;
		if (token.step >= 51) return HOME_PATHS[token.player][token.step - 51];
		return ringCell(token.player, token.step);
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

		scene.add(new THREE.AmbientLight(0xffffff, 0.78));
		const sun = new THREE.DirectionalLight(0xfff3d6, 1.05);
		sun.position.set(8, 14, 6);
		scene.add(sun);

		const boardGeo = new THREE.BoxGeometry(1, 0.25, 1);
		const used = new Set<string>();
		const addTile = (cell: P, color: number, isHome = false) => {
			const key = cell.join(',');
			used.add(key);
			const tile = new THREE.Mesh(boardGeo, new THREE.MeshStandardMaterial({ color, roughness: 0.55 }));
			tile.position.set(cellX(cell), isHome ? 0.02 : -0.12, cellZ(cell));
			tile.scale.set(isHome ? 1 : 0.94, 1, isHome ? 1 : 0.94);
			scene!.add(tile);
		};
		// Ring squares: neutral cream; start squares coloured.
		RING.forEach((cell, i) => {
			let color = 0xead9b0;
			for (const p of [0, 1, 2, 3]) {
				const startStep = (52 - RING_START[p]) % 52;
				if (i === (RING_START[p] + 1) % 52) color = PLAYER_COLORS[p];
			}
			addTile(cell, color);
		});
		void startStepUnused;
		// Home stretches
		for (const p of [0, 1, 2, 3]) for (const cell of HOME_PATHS[p]) addTile(cell, PLAYER_COLORS[p], true);
		// Yards
		for (const p of [0, 1, 2, 3]) for (const cell of YARD_CELLS[p]) addTile(cell, PLAYER_COLORS[p]);
		// Fill the four corner blocks with a base colour
		for (let r = 0; r < 15; r++) {
			for (let c = 0; c < 15; c++) {
				const key = `${r},${c}`;
				if (used.has(key)) continue;
				addTile([r, c], 0xf7f3e6);
			}
		}
		// Centre finish platform
		const centre = new THREE.Mesh(
			new THREE.ConeGeometry(1.6, 0.7, 4),
			new THREE.MeshStandardMaterial({ color: 0x0b6b45, roughness: 0.4 })
		);
		centre.position.y = 0.35;
		centre.rotation.y = Math.PI * 0.25;
		scene.add(centre);

		// Token meshes
		const tokenGeo = new THREE.SphereGeometry(0.32, 20, 14);
		for (let p = 0; p < 4; p++) {
			for (let t = 0; t < 4; t++) {
				const mesh = new THREE.Mesh(tokenGeo, new THREE.MeshStandardMaterial({ color: PLAYER_COLORS[p], roughness: 0.3, metalness: 0.1 }));
				mesh.userData = { player: p, index: t };
				scene.add(mesh);
				tokenMeshes.push(mesh);
			}
		}
		// Home markers (rings) that show where finished tokens rest
		const homeGeo = new THREE.TorusGeometry(0.3, 0.07, 10, 24);
		for (let p = 0; p < 4; p++) {
			const marker = new THREE.Mesh(homeGeo, new THREE.MeshStandardMaterial({ color: PLAYER_COLORS[p] }));
			marker.rotation.x = Math.PI / 2;
			const angle = (p * Math.PI) / 2;
			marker.position.set(Math.cos(angle) * 0.7, 0.9, Math.sin(angle) * 0.7);
			marker.userData = { player: p };
			scene.add(marker);
			homeMarkers.push(marker);
		}
		updateCamera();
	}

	function startStepUnused() {
		/* helper placeholder to satisfy the earlier unused let */
	}

	function updateCamera() {
		if (!camera) return;
		const y = Math.sin(elevation) * radius;
		const horizontal = Math.cos(elevation) * radius;
		camera.position.set(Math.sin(azimuth) * horizontal, y, Math.cos(azimuth) * horizontal);
		camera.lookAt(0, 0, 0);
	}

	function refreshTokens() {
		for (const mesh of tokenMeshes) {
			const { player, index } = mesh.userData as { player: number; index: number };
			const token = tokens.find((t) => t.player === player && t.index === index);
			const cell = token ? tokenCell(token) : null;
			if (cell) {
				mesh.position.set(cellX(cell), 0.45, cellZ(cell));
				mesh.visible = true;
			} else if (token && token.step >= TOTAL_STEPS) {
				const angle = (player * Math.PI) / 2 + (index - 1.5) * 0.3;
				mesh.position.set(Math.cos(angle) * 0.7, 0.85, Math.sin(angle) * 0.7);
				mesh.scale.setScalar(0.7);
				mesh.visible = true;
			} else {
				mesh.visible = false;
			}
		}
	}

	/* ---------------- Rules ---------------------------------------------- */

	function legalTokenSteps(player: number, diceValue: number): number[] {
		const result: number[] = [];
		const playerTokens = tokens.filter((t) => t.player === player);
		for (const token of playerTokens) {
			if (token.step === -1) {
				if (diceValue === 6) result.push(token.index);
				continue;
			}
			if (token.step + diceValue > TOTAL_STEPS) continue;
			result.push(token.index);
		}
		return result;
	}

	function ringOccupant(player: number, step: number): Token | null {
		const cell = ringCell(player, step);
		return tokens.find((t) => t.player !== player && t.step >= 0 && t.step < 51 && tokenCell(t)![0] === cell[0] && tokenCell(t)![1] === cell[1]) ?? null;
	}

	function applyTokenMove(player: number, tokenIndex: number, diceValue: number) {
		const token = tokens.find((t) => t.player === player && t.index === tokenIndex)!;
		if (token.step === -1) {
			token.step = 0;
			status = `${PLAYER_NAMES[player]} released a token!`;
		} else {
			token.step += diceValue;
		}
		// Capture check on the ring.
		if (token.step < 51) {
			const rival = ringOccupant(player, token.step);
			if (rival) {
				rival.step = -1;
				captureFx = player;
				playTone('power');
				if (player === 0) score += 80;
			}
		}
		if (token.step >= TOTAL_STEPS) {
			playTone('correct');
			if (player === 0) score += 120;
		}
		tokens = [...tokens];
		refreshTokens();
	}

	function aiTurn() {
		const player = turn;
		const value = 1 + Math.floor(Math.random() * 6);
		dice = value;
		rolled = true;
		const options = legalTokenSteps(player, value);
		setTimeout(() => {
			if (options.length) {
				// Prefer capture, then progress.
				let chosen = options[0];
				let bestScore = -1;
				for (const index of options) {
					const token = tokens.find((t) => t.player === player && t.index === index)!;
					const targetStep = token.step === -1 ? 0 : token.step + value;
					let s = Math.random();
					if (targetStep < 51) {
						const occupant = ringOccupant(player, targetStep);
						if (occupant) s += 10;
					}
					s += targetStep * 0.05;
					if (s > bestScore) {
						bestScore = s;
						chosen = index;
					}
				}
				applyTokenMove(player, chosen, value);
			}
			rolled = false;
			if (tokens.filter((t) => t.player === player && t.step >= TOTAL_STEPS).length === 4) {
				winRound(player);
				return;
			}
			nextTurn(value === 6);
		}, 700);
	}

	function nextTurn(extra: boolean) {
		if (!extra) turn = (turn + 1) % 4;
		status = turn === 0 ? 'Your roll — tap the dice!' : `${PLAYER_NAMES[turn]} is rolling…`;
		if (!over && turn !== 0) {
			aiTimer = setTimeout(aiTurn, 650);
		} else {
			rolled = false;
		}
	}

	function winRound(player: number) {
		if (player === 0) {
			finish();
		} else {
			over = true;
			started = false;
			if (aiTimer) clearTimeout(aiTimer);
			status = `${PLAYER_NAMES[player]} brought all four tokens home!`;
			recordGame('ludo-3d', Math.max(40, score), 60, false);
			resultCard = { title: `${PLAYER_NAMES[player]} wins this round`, subtitle: 'Roll again — with a little luck and a few captures, the next round is yours.' };
		}
	}

	let resultCard = $state<{ title: string; subtitle: string } | null>(null);

	function roll() {
		if (!started || over || rolled || turn !== 0) return;
		const value = 1 + Math.floor(Math.random() * 6);
		dice = value;
		rolled = true;
		playTone(value === 6 ? 'correct' : 'click');
		const options = legalTokenSteps(0, value);
		mustRelease = value === 6 && tokens.some((t) => t.player === 0 && t.step === -1);
		if (!options.length) {
			status = value === 6 ? 'No move possible — rolling again!' : 'No legal move — next player.';
			setTimeout(() => nextTurn(value === 6), 800);
			return;
		}
		movable = options;
		status = value === 6 ? 'A six! Tap a token to release or move it.' : `Move ${value} steps — tap a highlighted token.`;
		if (options.length === 1) {
			setTimeout(() => moveToken(options[0]), 350);
		}
	}

	function moveToken(index: number) {
		if (!started || over) return;
		const value = dice;
		applyTokenMove(0, index, value);
		movable = [];
		if (tokens.filter((t) => t.player === 0 && t.step >= TOTAL_STEPS).length === 4) {
			winRound(0);
			return;
		}
		setTimeout(() => nextTurn(value === 6), 500);
	}

	function onTap(event: PointerEvent) {
		if (dragMoved || !started || over || turn !== 0 || !rolled) return;
		if (!renderer || !camera) return;
		const rect = renderer.domElement.getBoundingClientRect();
		pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
		pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
		raycaster.setFromCamera(pointer, camera);
		const hits = raycaster.intersectObjects(tokenMeshes, false);
		if (!hits.length) return;
		const { player, index } = hits[0].object.userData as { player: number; index: number };
		if (player !== 0 || !movable.includes(index)) return;
		playTone('click');
		moveToken(index);
	}

	function finish() {
		over = true;
		started = false;
		if (aiTimer) clearTimeout(aiTimer);
		score += 400;
		xp = 150;
		recordGame('ludo-3d', score, xp, true);
		resultCard = { title: 'All four tokens home — you win!', subtitle: `You captured rivals ${captureFx >= 0 ? '' : ''}and raced the whole board. Champion of Ludo!` };
	}

	function start() {
		started = true;
		over = false;
		finished = false;
		winner = -1;
		tokens = [0, 1, 2, 3].flatMap((player) => [0, 1, 2, 3].map((index) => ({ player, index, step: -1 })));
		turn = 0;
		dice = 1;
		rolled = false;
		movable = [];
		score = 0;
		xp = 0;
		status = 'Roll a 6 to leave your yard!';
		resultCard = null;
		refreshTokens();
	}

	function onPointerDown(event: PointerEvent) {
		dragMoved = false;
		dragStart = { x: event.clientX, y: event.clientY };
	}

	function onPointerMove(event: PointerEvent) {
		if (event.buttons !== 1) return;
		const dx = event.clientX - dragStart.x;
		const dy = event.clientY - dragStart.y;
		if (Math.abs(dx) + Math.abs(dy) > 6) dragMoved = true;
		if (!dragMoved) return;
		azimuth -= dx * 0.008;
		elevation = Math.min(Math.PI * 0.5, Math.max(0.18, elevation - dy * 0.006));
		dragStart = { x: event.clientX, y: event.clientY };
		updateCamera();
	}

	function onWheel(event: WheelEvent) {
		event.preventDefault();
		radius = Math.min(26, Math.max(9, radius + event.deltaY * 0.01));
		updateCamera();
	}

	$effect(() => {
		if (!host) return;
		return untrack(() => {
			buildScene();
			tokens = [0, 1, 2, 3].flatMap((player) => [0, 1, 2, 3].map((index) => ({ player, index, step: -1 })));
			refreshTokens();
			let raf = 0;
			const animate = () => {
				raf = requestAnimationFrame(animate);
				if (!renderer || !scene || !camera) return;
				const t = performance.now() * 0.003;
				tokenMeshes.forEach((mesh) => {
					if (!mesh.visible) return;
					mesh.position.y = 0.45 + Math.sin(t + mesh.userData.index) * 0.04;
				});
				homeMarkers.forEach((marker) => (marker.rotation.z += 0.02));
				renderer.render(scene, camera);
			};
			animate();
			const dom = renderer!.domElement;
			dom.addEventListener('pointerdown', onPointerDown);
			dom.addEventListener('pointermove', onPointerMove);
			dom.addEventListener('pointerup', onTap);
			dom.addEventListener('wheel', onWheel, { passive: false });
			const resize = () => {
				if (!renderer || !camera || !host) return;
				renderer.setSize(host.clientWidth, host.clientHeight);
				camera.aspect = host.clientWidth / host.clientHeight;
				camera.updateProjectionMatrix();
			};
			window.addEventListener('resize', resize);
			return () => {
				cancelAnimationFrame(raf);
				if (aiTimer) clearTimeout(aiTimer);
				window.removeEventListener('resize', resize);
				dom.removeEventListener('pointerdown', onPointerDown);
				dom.removeEventListener('pointermove', onPointerMove);
				dom.removeEventListener('pointerup', onTap);
				dom.removeEventListener('wheel', onWheel);
				renderer?.dispose();
				if (host && renderer) host.removeChild(renderer.domElement);
			};
		});
	});
</script>

<svelte:head><title>Ludo 3D · Sabify Arcade</title></svelte:head>

<div class="space-y-3">
	<GameTopBar {game} {score} {best} status={over ? 'Round over' : `${PLAYER_NAMES[turn]}'s turn`} />

	<div class="overflow-hidden rounded-[2rem] border border-[#e3ddca] bg-gradient-to-br from-[#10b981] via-[#2f9e63] to-[#59c8f5] p-4 shadow-soft sm:p-6">
		<div class="relative">
			<div bind:this={host} class="mx-auto h-[340px] w-full max-w-xl cursor-grab touch-none select-none rounded-2xl bg-[#064420]/30 active:cursor-grabbing sm:h-[420px]" role="application" aria-label="3D ludo board"></div>
			{#if !started && !over}
				<div class="absolute inset-0 z-10 flex items-center justify-center p-3">
					<div class="w-full max-w-md rounded-[1.75rem] border border-white/50 bg-white/95 p-6 text-center">
						<span class="text-4xl">🎲</span>
						<h1 class="mt-2 display text-2xl font-semibold">Ludo 3D</h1>
						<p class="mt-1 text-xs text-slate">You are <strong class="text-[#2f9e63]">Green</strong>. Red, Yellow and Blue are Sabi's bots. Race all four tokens home!</p>
						<button class="btn btn-primary mt-4 w-full" onclick={start}><Play size={16} fill="currentColor" /> Start the race</button>
						<p class="mt-2 text-[0.6rem] text-slate">Drag to orbit · scroll to zoom · land on a rival to send it home.</p>
					</div>
				</div>
			{:else if over && resultCard}
				<div class="absolute inset-0 z-10 flex items-center justify-center overflow-y-auto p-3">
					<GameResult title={resultCard.title} subtitle={resultCard.subtitle} {score} {xp} {best} stats={[{ label: 'Score', value: `${score}` }, { label: 'Players', value: '4' }]} onreplay={start} nextHref="/app/games/juju-cards" />
				</div>
			{/if}
		</div>
		{#if started && !over}
			<div class="mt-3 flex flex-wrap items-center justify-center gap-2">
				<button class="btn btn-primary btn-sm" onclick={roll} disabled={rolled || turn !== 0}>
					<Dices size={14} /> {rolled ? `Rolled ${dice}` : 'Roll the dice'}
				</button>
				<span class="pill text-[0.6rem]">🎲 {dice}</span>
				{#each PLAYER_NAMES as name, i}
					<span class={`pill text-[0.56rem] ${turn === i ? 'bg-lime text-ink' : ''}`}>{name.split(' ')[0]}: {tokens.filter((t) => t.player === i && t.step >= TOTAL_STEPS).length}/4 home</span>
				{/each}
			</div>
			<p class="mt-1.5 text-center text-[0.62rem] font-bold text-slate">{status}</p>
		{/if}
	</div>

	<div class="flex flex-wrap items-center justify-between gap-2 px-1 text-[0.64rem] font-bold text-slate">
		<span class="flex items-center gap-1"><Trophy size={12} /> Every capture earns +80 and every homecoming +120.</span>
		<span>Need a 6 to release a token from your yard.</span>
	</div>
</div>
