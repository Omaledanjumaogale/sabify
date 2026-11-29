/* Daily puzzle engine — deterministic per calendar day, like the big
 * puzzle apps. Every learner sees the same puzzle number on the same day. */

/** Days since the puzzle epoch — the daily puzzle number. */
export function dailyNumber(date = new Date()): number {
	const epoch = Date.UTC(2026, 0, 1);
	const today = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
	return Math.max(1, Math.floor((today - epoch) / 86_400_000));
}

/** Mulberry32 — small seeded PRNG so everyone gets the same daily puzzle. */
export function seededRandom(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a |= 0;
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

export interface DailySudoku {
	puzzle: (0 | 1 | 2 | 3 | 4)[];
	solution: (1 | 2 | 3 | 4)[];
}

/** Generates a 4×4 sudoku (2×2 boxes) from a daily seed. */
export function generateSudoku(seed: number): DailySudoku {
	const rnd = seededRandom(seed * 7919 + 13);
	const base: (1 | 2 | 3 | 4)[][] = [
		[1, 2, 3, 4],
		[3, 4, 1, 2],
		[2, 1, 4, 3],
		[4, 3, 2, 1]
	];
	const swap = <T,>(arr: T[]): T[] => {
		const copy = [...arr];
		for (let i = copy.length - 1; i > 0; i--) {
			const j = Math.floor(rnd() * (i + 1));
			[copy[i], copy[j]] = [copy[j], copy[i]];
		}
		return copy;
	};
	const perm = swap([1, 2, 3, 4]);
	const labels: Record<number, 1 | 2 | 3 | 4> = { 1: perm[0] as 1, 2: perm[1] as 2, 3: perm[2] as 3, 4: perm[3] as 4 };
	const rowOrder = [swap([0, 1]), swap([2, 3])];
	const colOrder = [swap([0, 1]), swap([2, 3])];
	const grid: (1 | 2 | 3 | 4)[] = new Array(16).fill(1) as (1 | 2 | 3 | 4)[];
	for (let r = 0; r < 4; r++) {
		for (let c = 0; c < 4; c++) {
			const srcRow = rowOrder[Math.floor(r / 2)][r % 2];
			const srcCol = colOrder[Math.floor(c / 2)][c % 2];
			grid[r * 4 + c] = labels[base[srcRow][srcCol]];
		}
	}
	const solution = grid.slice();
	// Keep 2 givens per 2×2 box, chosen deterministically.
	const puzzle: (0 | 1 | 2 | 3 | 4)[] = solution.slice() as (0 | 1 | 2 | 3 | 4)[];
	const order = swap([0, 1, 2, 3]);
	for (let box = 0; box < 4; box++) {
		const cells = [0, 1, 2, 3].map((i) => Math.floor(box / 2) * 8 + (box % 2) * 2 + Math.floor(i / 2) * 4 + (i % 2));
		for (let i = 0; i < 4; i++) puzzle[cells[i]] = order[i] < 2 ? solution[cells[i]] : 0;
	}
	return { puzzle, solution };
}

export interface DailyTango {
	/** true = sun, false = moon; the hidden solution. */
	solution: boolean[];
	/** Cell indices where the RIGHT neighbour must be EQUAL (row pairs). */
	equals: number[];
	/** Cell indices where the neighbour (right or below) must DIFFER. */
	nequals: number[];
	/** Given cells revealed at start. */
	givens: number[];
}

/** Generates a 5×5 tango puzzle. Rows/columns hold 2–3 suns, no three
 *  alike in a line, plus '=' / '×' neighbour constraints. */
export function generateTango(seed: number): DailyTango {
	const rnd = seededRandom(seed * 104_729 + 7);
	const N = 5;
	const at = (r: number, c: number) => r * N + c;
	const okLine = (line: boolean[]) => {
		const suns = line.filter(Boolean).length;
		if (suns < 2 || suns > 3) return false;
		for (let i = 0; i < line.length - 2; i++) if (line[i] === line[i + 1] && line[i + 1] === line[i + 2]) return false;
		return true;
	};
	let solution: boolean[] = [];
	for (let attempt = 0; attempt < 400; attempt++) {
		const candidate: boolean[] = new Array(25).fill(false);
		for (let r = 0; r < N; r++) {
			for (let tries = 0; tries < 120; tries++) {
				const row = [rnd() > 0.5, rnd() > 0.5, rnd() > 0.5, rnd() > 0.5, rnd() > 0.5];
				if (!okLine(row)) continue;
				for (let c = 0; c < N; c++) candidate[at(r, c)] = row[c];
				break;
			}
		}
		let valid = true;
		for (let r = 0; r < N && valid; r++) if (!okLine(candidate.slice(r * N, r * N + N))) valid = false;
		for (let c = 0; c < N && valid; c++) if (!okLine([0, 1, 2, 3, 4].map((r) => candidate[at(r, c)]))) valid = false;
		if (valid) {
			solution = candidate;
			break;
		}
	}
	if (!solution.length) {
		solution = [true, true, false, false, true, false, true, true, false, false, true, false, true, true, false, false, true, false, true, true, false, false, true, true, false];
	}
	const equals: number[] = [];
	const nequals: number[] = [];
	for (let r = 0; r < N; r++) {
		for (let c = 0; c < N; c++) {
			const right = c < N - 1;
			const down = r < N - 1;
			if (!right && !down) continue;
			const same = right ? solution[at(r, c)] === solution[at(r, c + 1)] : solution[at(r, c)] === solution[at(r + 1, c)];
			if (rnd() < 0.55) (same ? equals : nequals).push(at(r, c));
		}
	}
	if (!equals.length) equals.push(0);
	if (!nequals.length) nequals.push(at(0, 0));
	const givens = [0, 6, 12, 18, 24].filter(() => rnd() < 0.8);
	return { solution, equals, nequals, givens };
}

export interface DailyQueens {
	/** Colour region id (0–4) per cell on a 5×5 board. */
	regions: number[];
	/** Indices of the hidden solution queens. */
	solution: number[];
}

/** Generates a 5×5 Queens (star-battle) puzzle: one queen per row, column
 *  and colour region; queens never touch — not even diagonally. */
export function generateQueens(seed: number): DailyQueens {
	const rnd = seededRandom(seed * 154_858 + 3);
	const N = 5;
	const at = (r: number, c: number) => r * N + c;
	const diagFree = (queens: number[]): boolean => {
		for (let i = 0; i < queens.length; i++) {
			for (let j = i + 1; j < queens.length; j++) {
				const r1 = Math.floor(queens[i] / N), c1 = queens[i] % N;
				const r2 = Math.floor(queens[j] / N), c2 = queens[j] % N;
				if (Math.abs(r1 - r2) <= 1 && Math.abs(c1 - c2) <= 1) return false;
			}
		}
		return true;
	};
	let solution: number[] = [];
	for (let attempt = 0; attempt < 500 && !solution.length; attempt++) {
		const cols = [0, 1, 2, 3, 4];
		for (let i = cols.length - 1; i > 0; i--) {
			const j = Math.floor(rnd() * (i + 1));
			[cols[i], cols[j]] = [cols[j], cols[i]];
		}
		const candidate = cols.map((c, r) => at(r, c));
		if (diagFree(candidate)) solution = candidate;
	}
	if (!solution.length) solution = [at(0, 0), at(1, 2), at(2, 4), at(3, 1), at(4, 3)];
	// Grow one colour region from each queen cell until the board is claimed.
	const regions: number[] = new Array(25).fill(-1);
	solution.forEach((q, id) => (regions[q] = id));
	const frontiers: number[][] = solution.map((q) => [q]);
	let guard = 0;
	while (regions.some((r) => r === -1) && guard++ < 200) {
		for (let id = 0; id < N; id++) {
			const expanded: number[] = [];
			for (const cell of frontiers[id]) {
				const r = Math.floor(cell / N), c = cell % N;
				for (const [dr, dc] of [[0, 1], [0, -1], [1, 0], [-1, 0]] as const) {
					const nr = r + dr, nc = c + dc;
					if (nr < 0 || nc < 0 || nr >= N || nc >= N) continue;
					const n = at(nr, nc);
					if (regions[n] === -1 && rnd() < 0.6) {
						regions[n] = id;
						expanded.push(n);
					}
				}
			}
			frontiers[id] = expanded;
		}
		const missing = regions.findIndex((r) => r === -1);
		if (missing >= 0) {
			const counts = new Array(N).fill(0);
			for (const r of regions) if (r >= 0) counts[r]++;
			regions[missing] = counts.indexOf(Math.min(...counts));
		}
	}
	return { regions, solution };
}

/** Curated one-letter-change word ladders (5–7 rungs). */
export const wordLadders: string[][] = [
	['CAT', 'CAN', 'FAN', 'FUN', 'RUN'],
	['SUN', 'FUN', 'FAN', 'FAT', 'BAT', 'BAG', 'BIG'],
	['COLD', 'CORD', 'WORD', 'WARD', 'WARM'],
	['BOOK', 'HOOK', 'COOK', 'COOL', 'POOL', 'WOOL'],
	['MATH', 'PATH', 'PATE', 'DATE', 'DARE', 'DARK'],
	['STAR', 'SOAR', 'BOAR', 'BOAT', 'COAT', 'COAL'],
	['RAIN', 'MAIN', 'MAID', 'SAID', 'SAIL', 'FAIL'],
	['FOUR', 'FOUL', 'FOOL', 'TOOL', 'TOLL', 'TALL']
];

export function dailyLadder(seed = dailyNumber()): { ladder: string[]; reversed: boolean } {
	const ladder = wordLadders[seed % wordLadders.length];
	return { ladder, reversed: seed % 2 === 1 };
}

export interface PinpointEntry {
	answer: string;
	/** Clues ordered from hardest to easiest. */
	clues: string[];
	emoji: string;
}

export const pinpointBank: PinpointEntry[] = [
	{ answer: 'School subjects', emoji: '📚', clues: ['You revise it before exams', 'It comes with homework', 'You have a period for it', 'It can be practical or theory', 'Mathematics is one of them', 'English is one of them'] },
	{ answer: 'Things in a kitchen', emoji: '🍳', clues: ['It can burn you', 'Children are told to be careful with it', 'It helps make dinner', 'It can hold water', 'Fire is often involved', 'A pot is one'] },
	{ answer: 'Ways to travel in Nigeria', emoji: '🚌', clues: ['You may wait long for it', 'It has a driver', 'You pay before entering', 'It moves on roads', 'It honks in traffic', 'A danfo bus is one'] },
	{ answer: 'Farm crops', emoji: '🌾', clues: ['Farmers plant it', 'Rain helps it grow', 'It can be harvested', 'It is sold in the market', 'It feeds families', 'Cassava is one'] },
	{ answer: 'Sports', emoji: '⚽', clues: ['It has rules', 'People cheer for it', 'There is a winner', 'It needs energy', 'It often has a ball', 'Football is one'] },
	{ answer: 'Weather', emoji: '🌦️', clues: ['You talk about it every day', 'It changes without asking you', 'It can ruin a washing day', 'Farmers watch it closely', 'Umbrellas answer it', 'Rain is one kind'] },
	{ answer: 'Parts of the body', emoji: '🦴', clues: ['Doctors check it', 'It can ache', 'It grows as you grow', 'It helps you move or sense', 'There are two of most of them', 'A hand is one'] },
	{ answer: 'Things on a phone', emoji: '📱', clues: ['You tap it', 'It helps you do something', 'Some of them cost money', 'You download some of them', 'It lives inside a phone', 'A game is one'] },
	{ answer: 'Musical instruments', emoji: '🥁', clues: ['It makes a sound', 'People learn to play it', 'It can be beaten or strummed', 'You hear it in church on Sunday', 'It keeps rhythm', 'A drum is one'] },
	{ answer: 'Emotions', emoji: '😊', clues: ['You can hide it', 'It shows on your face', 'It can change in seconds', 'It is a feeling, not a thought', 'Friends cause the happy ones', 'Joy is one'] }
];
