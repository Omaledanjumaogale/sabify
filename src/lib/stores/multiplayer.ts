/**
 * Multiplayer duels require the realtime backend (Convex). Until matchmaking
 * is live there is no simulated opponent: these are honest no-ops so callers
 * keep a stable shape without inventing a rival.
 */

export type DuelResult = 'won' | 'lost' | 'draw';

/** Record the player's own round result. Always false — no live duel exists. */
export function concludeWithScore(_slug: string, _score: number): boolean {
	return false;
}
