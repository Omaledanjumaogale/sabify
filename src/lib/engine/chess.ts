/* Compact chess engine: legal move generation, check/checkmate detection
 * and a small capture-aware AI. Board is Piece[64], index 0 = a8. */

export type PieceColor = 'w' | 'b';
export type PieceType = 'P' | 'N' | 'B' | 'R' | 'Q' | 'K';
export interface Piece {
	color: PieceColor;
	type: PieceType;
}
export type Board = (Piece | null)[];

export const VALUES: Record<PieceType, number> = { P: 1, N: 3, B: 3, R: 5, Q: 9, K: 1000 };

export function initialBoard(): Board {
	const board: Board = new Array(64).fill(null);
	const back: PieceType[] = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'];
	for (let c = 0; c < 8; c++) {
		board[c] = { color: 'b', type: back[c] };
		board[8 + c] = { color: 'b', type: 'P' };
		board[48 + c] = { color: 'w', type: 'P' };
		board[56 + c] = { color: 'w', type: back[c] };
	}
	return board;
}

const INSIDE = (r: number, c: number) => r >= 0 && r < 8 && c >= 0 && c < 8;
const idx = (r: number, c: number) => r * 8 + c;
export const rowOf = (i: number) => Math.floor(i / 8);
export const colOf = (i: number) => i % 8;
/** Square name like "e4". */
export const squareName = (i: number) => 'abcdefgh'[colOf(i)] + (8 - rowOf(i));

function sliding(board: Board, from: number, color: PieceColor, dirs: number[][]): number[] {
	const targets: number[] = [];
	const r0 = rowOf(from), c0 = colOf(from);
	for (const [dr, dc] of dirs) {
		let r = r0 + dr, c = c0 + dc;
		while (INSIDE(r, c)) {
			const to = idx(r, c);
			const piece = board[to];
			if (!piece) targets.push(to);
			else {
				if (piece.color !== color) targets.push(to);
				break;
			}
			r += dr;
			c += dc;
		}
	}
	return targets;
}

/** Square is attacked by any piece of `by`. */
export function attacked(board: Board, square: number, by: PieceColor): boolean {
	const r0 = rowOf(square), c0 = colOf(square);
	const knights = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
	for (const [dr, dc] of knights) {
		const r = r0 + dr, c = c0 + dc;
		if (!INSIDE(r, c)) continue;
		const p = board[idx(r, c)];
		if (p && p.color === by && p.type === 'N') return true;
	}
	const kings = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
	for (const [dr, dc] of kings) {
		const r = r0 + dr, c = c0 + dc;
		if (!INSIDE(r, c)) continue;
		const p = board[idx(r, c)];
		if (p && p.color === by && p.type === 'K') return true;
	}
	const diagonal = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
	for (const [dr, dc] of diagonal) {
		let r = r0 + dr, c = c0 + dc;
		while (INSIDE(r, c)) {
			const p = board[idx(r, c)];
			if (p) {
				if (p.color === by && (p.type === 'B' || p.type === 'Q')) return true;
				break;
			}
			r += dr;
			c += dc;
		}
	}
	const straight = [[-1, 0], [1, 0], [0, -1], [0, 1]];
	for (const [dr, dc] of straight) {
		let r = r0 + dr, c = c0 + dc;
		while (INSIDE(r, c)) {
			const p = board[idx(r, c)];
			if (p) {
				if (p.color === by && (p.type === 'R' || p.type === 'Q')) return true;
				break;
			}
			r += dr;
			c += dc;
		}
	}
	const pawnDir = by === 'w' ? 1 : -1; // white pawns attack upward (towards row 0)
	for (const dc of [-1, 1]) {
		const r = r0 + pawnDir, c = c0 + dc;
		if (!INSIDE(r, c)) continue;
		const p = board[idx(r, c)];
		if (p && p.color === by && p.type === 'P') return true;
	}
	return false;
}

export function kingSquare(board: Board, color: PieceColor): number {
	for (let i = 0; i < 64; i++) {
		const p = board[i];
		if (p && p.color === color && p.type === 'K') return i;
	}
	return -1;
}

export function inCheck(board: Board, color: PieceColor): boolean {
	const king = kingSquare(board, color);
	return king >= 0 && attacked(board, king, color === 'w' ? 'b' : 'w');
}

/** Pseudo-legal moves for the piece at `from` (no castling/en passant). */
export function pieceMoves(board: Board, from: number): number[] {
	const piece = board[from];
	if (!piece) return [];
	const { color, type } = piece;
	const r0 = rowOf(from), c0 = colOf(from);
	const push = (r: number, c: number): number[] => {
		if (!INSIDE(r, c)) return [];
		const to = idx(r, c);
		const target = board[to];
		if (!target || target.color !== color) return [to];
		return [];
	};
	switch (type) {
		case 'P': {
			const dir = color === 'w' ? -1 : 1;
			const targets: number[] = [];
			const one = idx(r0 + dir, c0);
			if (INSIDE(r0 + dir, c0) && !board[one]) {
				targets.push(one);
				const startRow = color === 'w' ? 6 : 1;
				const two = idx(r0 + 2 * dir, c0);
				if (r0 === startRow && !board[two]) targets.push(two);
			}
			for (const dc of [-1, 1]) {
				const r = r0 + dir, c = c0 + dc;
				if (!INSIDE(r, c)) continue;
				const target = board[idx(r, c)];
				if (target && target.color !== color) targets.push(idx(r, c));
			}
			return targets;
		}
		case 'N': {
			const jumps = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
			const targets: number[] = [];
			for (const [dr, dc] of jumps) targets.push(...push(r0 + dr, c0 + dc));
			return targets;
		}
		case 'B':
			return sliding(board, from, color, [[-1, -1], [-1, 1], [1, -1], [1, 1]]);
		case 'R':
			return sliding(board, from, color, [[-1, 0], [1, 0], [0, -1], [0, 1]]);
		case 'Q':
			return sliding(board, from, color, [[-1, -1], [-1, 1], [1, -1], [1, 1], [-1, 0], [1, 0], [0, -1], [0, 1]]);
		case 'K': {
			const steps = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
			const targets: number[] = [];
			for (const [dr, dc] of steps) targets.push(...push(r0 + dr, c0 + dc));
			return targets;
		}
	}
}

export interface Move {
	from: number;
	to: number;
	/** Piece promoted to (pawns reaching the last row auto-queen). */
	promotion?: PieceType;
}

export function applyMove(board: Board, move: Move): Board {
	const next = board.slice();
	const piece = next[move.from]!;
	next[move.from] = null;
	const isPawn = piece.type === 'P';
	const finalRow = rowOf(move.to);
	if (isPawn && (finalRow === 0 || finalRow === 7)) {
		next[move.to] = { color: piece.color, type: move.promotion ?? 'Q' };
	} else {
		next[move.to] = piece;
	}
	return next;
}

/** Fully legal moves (king never left in check). */
export function legalMoves(board: Board, from: number): number[] {
	const piece = board[from];
	if (!piece) return [];
	return pieceMoves(board, from).filter((to) => !inCheck(applyMove(board, { from, to }), piece.color));
}

export function allLegalMoves(board: Board, color: PieceColor): Move[] {
	const moves: Move[] = [];
	for (let i = 0; i < 64; i++) {
		const piece = board[i];
		if (!piece || piece.color !== color) continue;
		for (const to of legalMoves(board, i)) moves.push({ from: i, to });
	}
	return moves;
}

export type GameOutcome = { over: false } | { over: true; result: 'checkmate' | 'stalemate'; winner: PieceColor | null };

export function outcome(board: Board, turn: PieceColor): GameOutcome {
	const moves = allLegalMoves(board, turn);
	if (moves.length > 0) return { over: false };
	if (inCheck(board, turn)) return { over: true, result: 'checkmate', winner: turn === 'w' ? 'b' : 'w' };
	return { over: true, result: 'stalemate', winner: null };
}

/** Greedy AI with a 1-ply safety check — likes captures, avoids retries. */
export function chooseAiMove(board: Board, color: PieceColor): Move | null {
	const moves = allLegalMoves(board, color);
	if (!moves.length) return null;
	const enemy: PieceColor = color === 'w' ? 'b' : 'w';
	let best = moves[0];
	let bestScore = -Infinity;
	for (const move of moves) {
		const next = applyMove(board, move);
		let score = 0;
		const captured = board[move.to];
		if (captured) score += VALUES[captured.type] * 10;
		if (move.promotion) score += 40;
		const toRow = rowOf(move.to), toCol = colOf(move.to);
		// Gentle centre control + pawn advancement.
		score += (3.5 - Math.abs(3.5 - toCol)) * 0.2 + (3.5 - Math.abs(3.5 - toRow)) * 0.2;
		if (inCheck(next, enemy)) score += 12;
		if (inCheck(next, color)) score -= 60;
		// What is the opponent's best capture after our move?
		let worst = 0;
		for (const reply of allLegalMoves(next, enemy)) {
			const loss = next[reply.to];
			if (loss && loss.color === color) worst = Math.max(worst, VALUES[loss.type] * 10);
		}
		score -= worst * 0.9;
		score += Math.random() * 2;
		if (score > bestScore) {
			bestScore = score;
			best = move;
		}
	}
	return best;
}
