<script lang="ts">
	import { untrack } from 'svelte';
	import * as THREE from 'three';
	import { Flag, Play, RotateCcw, Trophy } from '@lucide/svelte';
	import { getGame } from '$lib/data/games';
	import { progress, recordGame } from '$lib/stores/progress';
	import { celebrate } from '$lib/utils';
	import { playTone } from '$lib/engine/sound';
	import GameTopBar from '$lib/components/games/GameTopBar.svelte';
	import GameResult from '$lib/components/games/GameResult.svelte';
	import {
		applyMove,
		attacked,
		chooseAiMove,
		inCheck,
		initialBoard,
		legalMoves,
		outcome,
		rowOf,
		colOf,
		type Board,
		type PieceColor
	} from '$lib/engine/chess';

	const game = getGame('chess-3d')!;

	let started = $state(false);
	let over = $state(false);
	let score = $state(0);
	let xp = $state(0);
	let best = $derived($progress.gameBests['chess-3d'] ?? 0);
	let status = $state('Your move — white plays first');
	let turn = $state<PieceColor>('w');
	let result = $state<{ title: string; subtitle: string } | null>(null);
	let thinking = $state(false);

	let board: Board = initialBoard();
	let selected = $state(-1);
	let targets = $state<number[]>([]);
	let history = $state<string[]>([]);
	let captured = $state({ w: 0, b: 0 });

	/* three.js handles (non-reactive) */
	let host = $state<HTMLDivElement | null>(null);
	let renderer: THREE.WebGLRenderer | null = null;
	let scene: THREE.Scene | null = null;
	let camera: THREE.PerspectiveCamera | null = null;
	const tileMeshes: THREE.Mesh[] = [];
	const pieceGroups = new Map<number, THREE.Group>();
	let raycaster = new THREE.Raycaster();
	let pointer = new THREE.Vector2();
	let dragMoved = false;
	let dragStart = { x: 0, y: 0 };
	let azimuth = Math.PI * 0.25;
	let elevation = Math.PI * 0.30;
	let radius = 14;
	let aiTimer: ReturnType<typeof setTimeout> | null = null;

	function buildScene() {
		if (!host) return;
		const smallScreen = Math.min(window.innerWidth, window.innerHeight) <= 700;
				renderer = new THREE.WebGLRenderer({ antialias: !smallScreen, alpha: true, powerPreference: 'high-performance' });
				renderer.setPixelRatio(smallScreen ? Math.min(devicePixelRatio, 1.5) : Math.min(devicePixelRatio, 2));
		renderer.setSize(host.clientWidth, host.clientHeight);
		host.appendChild(renderer.domElement);

		scene = new THREE.Scene();
		camera = new THREE.PerspectiveCamera(46, host.clientWidth / host.clientHeight, 0.1, 100);

		scene.add(new THREE.AmbientLight(0xffffff, 0.75));
		const sun = new THREE.DirectionalLight(0xfff3d6, 1.1);
		sun.position.set(6, 12, 8);
		scene.add(sun);
		const rim = new THREE.DirectionalLight(0xc9f26b, 0.35);
		rim.position.set(-8, 6, -6);
		scene.add(rim);

		// Board tiles
		const tileGeo = new THREE.BoxGeometry(1, 0.3, 1);
		for (let r = 0; r < 8; r++) {
			for (let c = 0; c < 8; c++) {
				const light = (r + c) % 2 === 0;
				const material = new THREE.MeshStandardMaterial({
					color: light ? 0xead9b0 : 0x2f6b46,
					roughness: 0.55
				});
				const tile = new THREE.Mesh(tileGeo, material);
				tile.position.set(c - 3.5, -0.15, r - 3.5);
				tile.userData.square = r * 8 + c;
				scene.add(tile);
				tileMeshes.push(tile);
			}
		}
		// Frame
		const frame = new THREE.Mesh(
			new THREE.BoxGeometry(9.4, 0.35, 9.4),
			new THREE.MeshStandardMaterial({ color: 0x5a4426, roughness: 0.8 })
		);
		frame.position.y = -0.28;
		scene.add(frame);

		updateCamera();
	}

	function updateCamera() {
		if (!camera) return;
		const y = Math.sin(elevation) * radius;
		const horizontal = Math.cos(elevation) * radius;
		camera.position.set(Math.sin(azimuth) * horizontal, y, Math.cos(azimuth) * horizontal);
		camera.lookAt(0, 0, 0);
	}

	/* Piece meshes ------------------------------------------------------ */

	const WHITE = 0xf5efdf;
	const BLACK = 0x2b2620;

	function pieceMaterial(color: PieceColor, highlight = false): THREE.MeshStandardMaterial {
		return new THREE.MeshStandardMaterial({
			color: highlight ? 0xc9f26b : color === 'w' ? WHITE : BLACK,
			roughness: 0.35,
			metalness: 0.15
		});
	}

	function buildPieceMesh(type: string, color: PieceColor): THREE.Group {
		const group = new THREE.Group();
		const body = pieceMaterial(color);
		const add = (geo: THREE.BufferGeometry, y: number, x = 0, z = 0) => {
			const mesh = new THREE.Mesh(geo, body);
			mesh.position.set(x, y, z);
			group.add(mesh);
		};
		switch (type) {
			case 'P':
				add(new THREE.CylinderGeometry(0.22, 0.28, 0.35, 16), 0.17);
				add(new THREE.SphereGeometry(0.2, 16, 12), 0.5);
				break;
			case 'R':
				add(new THREE.CylinderGeometry(0.26, 0.3, 0.55, 16), 0.28);
				add(new THREE.BoxGeometry(0.5, 0.18, 0.5), 0.63);
				break;
			case 'N':
				add(new THREE.CylinderGeometry(0.24, 0.29, 0.4, 16), 0.2);
				add(new THREE.BoxGeometry(0.24, 0.4, 0.42), 0.55);
				group.children[1].rotation.z = 0.4;
				break;
			case 'B':
				add(new THREE.CylinderGeometry(0.24, 0.29, 0.35, 16), 0.17);
				add(new THREE.ConeGeometry(0.22, 0.5, 16), 0.58);
				break;
			case 'Q':
				add(new THREE.CylinderGeometry(0.24, 0.3, 0.45, 16), 0.22);
				add(new THREE.SphereGeometry(0.26, 16, 12), 0.62);
				add(new THREE.ConeGeometry(0.12, 0.22, 8), 0.9);
				break;
			case 'K':
				add(new THREE.CylinderGeometry(0.26, 0.31, 0.5, 16), 0.25);
				add(new THREE.SphereGeometry(0.24, 16, 12), 0.68);
				add(new THREE.BoxGeometry(0.08, 0.3, 0.08), 0.95);
				add(new THREE.BoxGeometry(0.22, 0.08, 0.08), 0.99);
				break;
		}
		return group;
	}

	const squareX = (square: number) => colOf(square) - 3.5;
	const squareZ = (square: number) => rowOf(square) - 3.5;

	function refreshPieces() {
		if (!scene) return;
		pieceGroups.forEach((group) => scene!.remove(group));
		pieceGroups.clear();
		for (let i = 0; i < 64; i++) {
			const piece = board[i];
			if (!piece) continue;
			const group = buildPieceMesh(piece.type, piece.color);
			group.position.set(squareX(i), 0.15, squareZ(i));
			group.userData.square = i;
			scene.add(group);
			pieceGroups.set(i, group);
		}
	}

	function highlightTiles(square: number[]) {
		for (const tile of tileMeshes) {
			const material = tile.material as THREE.MeshStandardMaterial;
			const square0 = tile.userData.square as number;
			const isTarget = square.includes(square0);
			const isSelected = square0 === selected;
			const light = (Math.floor(square0 / 8) + (square0 % 8)) % 2 === 0;
			const targetPiece = board[square0];
			const isCapture = isTarget && Boolean(targetPiece);
			const inCheckNow = targetPiece?.type === 'K' && inCheck(board, targetPiece.color);
			material.color.set(isSelected ? 0xc9f26b : isCapture ? 0xffc53d : isTarget ? 0x9fe870 : inCheckNow ? 0xff6b4a : light ? 0xead9b0 : 0x2f6b46);
		}
	}

	/* Interaction ------------------------------------------------------- */

	function pickSquare(event: PointerEvent): { square: number; mesh: THREE.Object3D } | null {
		if (!renderer || !camera) return null;
		const rect = renderer.domElement.getBoundingClientRect();
		pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
		pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
		raycaster.setFromCamera(pointer, camera);
		const hits = raycaster.intersectObjects([...tileMeshes, ...pieceGroups.values()], true);
		if (!hits.length) return null;
		let obj: THREE.Object3D | null = hits[0].object;
		while (obj && obj.userData.square === undefined) obj = obj.parent;
		if (!obj || obj.userData.square === undefined) return null;
		return { square: obj.userData.square as number, mesh: obj };
	}

	function onTap(event: PointerEvent) {
		if (dragMoved || !started || over || turn !== 'w' || thinking) return;
		const hit = pickSquare(event);
		if (!hit) return;
		playTone('click');
		if (selected >= 0 && targets.includes(hit.square)) {
			doMove({ from: selected, to: hit.square });
			return;
		}
		const piece = board[hit.square];
		if (piece && piece.color === 'w') {
			selected = hit.square;
			targets = legalMoves(board, hit.square);
			highlightTiles([hit.square, ...targets]);
			if (!targets.length) status = 'That piece has no legal moves right now.';
			else status = `Move to any green square${targets.some((t) => board[t]) ? ' — gold squares capture!' : ''}`;
		} else {
			selected = -1;
			targets = [];
			highlightTiles([]);
			status = 'Pick one of your white pieces.';
		}
	}

	function doMove(move: { from: number; to: number }) {
		const capturedPiece = board[move.to];
		if (capturedPiece) {
			captured = { ...captured, [capturedPiece.color]: captured[capturedPiece.color] + 1 };
			score += { P: 15, N: 40, B: 40, R: 70, Q: 120, K: 0 }[capturedPiece.type];
			playTone('power');
		} else {
			playTone('move');
		}
		board = applyMove(board, move);
		history = [...history, `${'abcdefgh'[colOf(move.from)]}${8 - rowOf(move.from)}→${'abcdefgh'[colOf(move.to)]}${8 - rowOf(move.to)}`];
		selected = -1;
		targets = [];
		refreshPieces();
		highlightTiles([]);

		const end = outcome(board, 'b');
		if (end.over) {
			finish(end.result === 'checkmate' ? 'win' : 'draw', end.result === 'stalemate');
			return;
		}
		turn = 'b';
		thinking = true;
		status = 'Sabi (black) is thinking…';
		aiTimer = setTimeout(aiReply, 550);
	}

	function aiReply() {
		const move = chooseAiMove(board, 'b');
		thinking = false;
		if (!move) {
			finish('win', false);
			return;
		}
		const capturedPiece = board[move.to];
		if (capturedPiece) {
			captured = { ...captured, [capturedPiece.color]: captured[capturedPiece.color] + 1 };
			playTone('power');
		} else {
			playTone('move');
		}
		board = applyMove(board, move);
		history = [...history, `${'abcdefgh'[colOf(move.from)]}${8 - rowOf(move.from)}→${'abcdefgh'[colOf(move.to)]}${8 - rowOf(move.to)}`];
		refreshPieces();
		highlightTiles([]);
		const end = outcome(board, 'w');
		if (end.over) {
			finish(end.result === 'checkmate' ? 'lose' : 'draw', end.result === 'stalemate');
			return;
		}
		turn = 'w';
		status = inCheck(board, 'w') ? '⚠️ Your king is in check — save it!' : 'Your move — tap a white piece.';
	}

	function finish(resultKind: 'win' | 'lose' | 'draw', stalemate = false) {
		over = true;
		started = false;
		thinking = false;
		if (aiTimer) clearTimeout(aiTimer);
		if (resultKind === 'win') {
			score += 600;
			xp = 180;
			celebrate();
		} else if (resultKind === 'draw') {
			score += 250;
			xp = 90;
		} else {
			score = Math.max(50, score);
			xp = 60;
		}
		recordGame('chess-3d', score, xp, resultKind === 'win');
		result = {
			title: resultKind === 'win' ? 'Checkmate — you win!' : resultKind === 'draw' ? 'Stalemate — a fair draw.' : 'Checkmate — Sabi wins.',
			subtitle: stalemate
				? 'No legal moves left, but no check. A stalemate is still half the glory.'
				: resultKind === 'win'
					? `You captured ${captured.b} black pieces. The kingdom is yours.`
					: `Sabi captured ${captured.w} of your pieces. Rematch?`
		};
	}

	function start() {
		started = true;
		over = false;
		board = initialBoard();
		selected = -1;
		targets = [];
		history = [];
		captured = { w: 0, b: 0 };
		score = 0;
		xp = 0;
		turn = 'w';
		thinking = false;
		result = null;
		status = 'Your move — white plays first';
		refreshPieces();
		highlightTiles([]);
	}

	/* Lifecycle --------------------------------------------------------- */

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
		elevation = Math.min(Math.PI * 0.48, Math.max(0.22, elevation - dy * 0.006));
		dragStart = { x: event.clientX, y: event.clientY };
		updateCamera();
	}

	function onWheel(event: WheelEvent) {
		event.preventDefault();
		radius = Math.min(24, Math.max(8, radius + event.deltaY * 0.01));
		updateCamera();
	}

	$effect(() => {
		if (!host) return;
		return untrack(() => {
			buildScene();
			refreshPieces();
			highlightTiles([]);
			let raf = 0;
			const animate = () => {
				raf = requestAnimationFrame(animate);
				if (!renderer || !scene || !camera) return;
				// Gentle idle float for pieces.
				const t = performance.now() * 0.002;
				pieceGroups.forEach((group, square) => {
					if (board[square]?.type === 'K') group.position.y = 0.15 + Math.sin(t) * 0.02;
				});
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

<svelte:head><title>3D Chess · Sabify Arcade</title></svelte:head>

<div class="space-y-3">
	<GameTopBar {game} {score} {best} status={over ? 'Game over' : status} />

	<div class="overflow-hidden rounded-[2rem] border border-[#e3ddca] bg-gradient-to-br from-[#3a3630] via-[#5a4426] to-[#8a6d3b] p-4 shadow-soft sm:p-6">
		<div class="relative">
			<div bind:this={host} class="mx-auto h-[340px] w-full max-w-xl cursor-grab touch-none select-none rounded-2xl bg-[#241f1a]/40 active:cursor-grabbing sm:h-[420px]" role="application" aria-label="3D chess board"></div>
			{#if !started && !over}
				<div class="absolute inset-0 z-10 flex items-center justify-center p-3">
					<div class="w-full max-w-md rounded-[1.75rem] border border-white/20 bg-white/95 p-6 text-center">
						<span class="text-4xl">♟️</span>
						<h1 class="mt-2 display text-2xl font-semibold">3D Chess</h1>
						<p class="mt-1 text-xs text-slate">Full legal chess on a board you can orbit with your finger or mouse. Sabi plays black.</p>
						<button class="btn btn-primary mt-4 w-full" onclick={start}><Play size={16} fill="currentColor" /> Start the game</button>
						<p class="mt-2 text-[0.6rem] text-slate">Drag to orbit · scroll to zoom · tap a piece to see its moves.</p>
					</div>
				</div>
			{:else if over && result}
				<div class="absolute inset-0 z-10 flex items-center justify-center overflow-y-auto p-3">
					<GameResult title={result.title} subtitle={result.subtitle} {score} {xp} {best} stats={[{ label: 'Captured', value: `${captured.b}` }, { label: 'Lost', value: `${captured.w}` }, { label: 'Moves', value: `${history.length}` }]} onreplay={start} nextHref="/app/games/ludo-3d" />
				</div>
			{/if}
		</div>
		{#if started && !over}
			<div class="mt-3 flex flex-wrap items-center justify-center gap-2">
				{#if thinking}<span class="pill bg-white/15 text-[0.6rem] text-white">🤔 Sabi is thinking…</span>{/if}
				{#if turn === 'w' && !thinking}<span class="pill bg-lime text-[0.6rem] text-ink">● Your move</span>{/if}
				<span class="pill bg-white/15 text-[0.6rem] text-white">White captured: {captured.b}</span>
				<span class="pill bg-white/15 text-[0.6rem] text-white">Black captured: {captured.w}</span>
				{#if history.length}<span class="pill bg-white/15 text-[0.6rem] text-white">{history.length} moves</span>{/if}
				<button class="btn btn-white btn-sm" onclick={start}><RotateCcw size={13} /> Restart</button>
				<button class="btn btn-white btn-sm" onclick={() => { if (turn === 'b') return; finish('lose'); }}><Flag size={13} /> Resign</button>
			</div>
		{/if}
	</div>

	<div class="flex flex-wrap items-center justify-between gap-2 px-1 text-[0.64rem] font-bold text-slate">
		<span class="flex items-center gap-1"><Trophy size={12} /> Beat Sabi to win the crown — captures and checkmates score points.</span>
		<span>Drag the board to orbit. Scroll to zoom.</span>
	</div>
</div>
