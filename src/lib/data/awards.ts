import { games } from './games';

/**
 * Prizes & awards — two families:
 *
 * 1. Medals: gold / silver / bronze per game, earned by beating score
 *    thresholds (par-based, derived from each game's design target).
 * 2. Special awards: performance feats across the whole app — duels,
 *    play time, social pairing, streaks. Every award carries a prize.
 */

export interface AwardDef {
	id: string;
	name: string;
	icon: string;
	description: string;
	/** What the learner wins with the award. */
	prize: string;
	kind: 'medal' | 'special';
	game?: string;
	/** For medals: 'gold' | 'silver' | 'bronze'. */
	tier?: 'gold' | 'silver' | 'bronze';
}

/** Design-target score per game, used to compute medal thresholds. */
const PAR: Record<string, number> = {
	'number-nebula': 900,
	'word-forge': 700,
	'type-storm': 650,
	'memory-match': 600,
	'money-quest': 800,
	'logic-lab': 500,
	'quiz-arena': 900,
	'mini-sudoku': 300,
	tango: 260,
	queens: 320,
	crossclimb: 380,
	pinpoint: 420,
	'chess-3d': 700,
	'ludo-3d': 900,
	'juju-cards': 300
};

const TIER_ICON: Record<string, string> = { gold: '🥇', silver: '🥈', bronze: '🥉' };

export const medals: AwardDef[] = games
	.filter((g) => PAR[g.slug])
	.flatMap((g) => {
		const par = PAR[g.slug];
		const tiers: { tier: 'gold' | 'silver' | 'bronze'; factor: number; prize: string }[] = [
			{ tier: 'gold', factor: 1, prize: '+100 coins · Champion crown' },
			{ tier: 'silver', factor: 0.7, prize: '+50 coins' },
			{ tier: 'bronze', factor: 0.4, prize: '+20 coins' }
		];
		return tiers.map(({ tier, factor, prize }) => ({
			id: `${g.slug}-${tier}`,
			name: `${TIER_ICON[tier]} ${tier[0].toUpperCase()}${tier.slice(1)} — ${g.name}`,
			icon: TIER_ICON[tier],
			description: `Score ${Math.round(par * factor).toLocaleString()}+ in ${g.name}.`,
			prize,
			kind: 'medal' as const,
			game: g.slug,
			tier
		}));
	});

export const specialAwards: AwardDef[] = [
	{
		id: 'duel-first-win',
		name: 'First Blood',
		icon: '🩸',
		description: 'Win your first paired duel in the Arena.',
		prize: '+40 coins · Duelist badge',
		kind: 'special'
	},
	{
		id: 'duel-five-wins',
		name: 'Rival Wrangler',
		icon: '🤝',
		description: 'Win 5 paired duels against other players.',
		prize: '+150 coins · Rival tamer trophy',
		kind: 'special'
	},
	{
		id: 'duel-ten-wins',
		name: 'Arena Boss',
		icon: '👑',
		description: 'Win 10 paired duels. The Arena bows to you.',
		prize: '₦1,000 data voucher · Arena Boss crown',
		kind: 'special'
	},
	{
		id: 'duel-streak-3',
		name: 'Hat-Trick Hero',
		icon: '🎩',
		description: 'Win 3 paired duels in a row.',
		prize: '+80 coins · Golden hat-trick',
		kind: 'special'
	},
	{
		id: 'socialite-10',
		name: 'Socialite',
		icon: '📣',
		description: 'Get paired with 10 different players.',
		prize: '+60 coins · Mixer medal',
		kind: 'special'
	},
	{
		id: 'marathon-60',
		name: 'Marathoner',
		icon: '🏃',
		description: 'Play for 60 minutes in a single day.',
		prize: '+50 coins · Endurance ribbon',
		kind: 'special'
	},
	{
		id: 'medal-hunter-5',
		name: 'Medal Hunter',
		icon: '🎯',
		description: 'Earn 5 game medals (any colour).',
		prize: '+70 coins · Collector chest',
		kind: 'special'
	},
	{
		id: 'medal-hunter-12',
		name: 'Trophy Cabinet',
		icon: '🗄️',
		description: 'Earn 12 game medals across the arcade.',
		prize: '₦2,000 airtime voucher · Full cabinet',
		kind: 'special'
	}
];

export const allAwards: AwardDef[] = [...medals, ...specialAwards];

export function getAward(id: string): AwardDef | undefined {
	return allAwards.find((a) => a.id === id);
}

/** Check which medal thresholds a score crosses for a game. */
export function medalTiersForScore(slug: string, score: number): ('gold' | 'silver' | 'bronze')[] {
	const par = PAR[slug];
	if (!par) return [];
	const tiers: ('gold' | 'silver' | 'bronze')[] = [];
	if (score >= Math.round(par * 0.4)) tiers.push('bronze');
	if (score >= Math.round(par * 0.7)) tiers.push('silver');
	if (score >= par) tiers.push('gold');
	return tiers;
}
