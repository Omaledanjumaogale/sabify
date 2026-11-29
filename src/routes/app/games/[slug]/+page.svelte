<script lang="ts">
	import { page } from '$app/stores';
	import { getGame } from '$lib/data/games';
	import { Swords } from '@lucide/svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import NumberNebula from '$lib/components/games/NumberNebula.svelte';
	import WordForge from '$lib/components/games/WordForge.svelte';
	import TypeStorm from '$lib/components/games/TypeStorm.svelte';
	import MemoryMatch from '$lib/components/games/MemoryMatch.svelte';
	import QuizArena from '$lib/components/games/QuizArena.svelte';
	import LogicLab from '$lib/components/games/LogicLab.svelte';
	import MoneyQuest from '$lib/components/games/MoneyQuest.svelte';
	import MiniSudoku from '$lib/components/games/MiniSudoku.svelte';
	import Tango from '$lib/components/games/Tango.svelte';
	import Queens from '$lib/components/games/Queens.svelte';
	import Crossclimb from '$lib/components/games/Crossclimb.svelte';
	import Pinpoint from '$lib/components/games/Pinpoint.svelte';
	import Chess3D from '$lib/components/games/Chess3D.svelte';
	import Ludo3D from '$lib/components/games/Ludo3D.svelte';
	import JujuCards from '$lib/components/games/JujuCards.svelte';

	let slug = $derived($page.params.slug ?? '');
	let game = $derived(getGame(slug));
</script>

<svelte:head><title>{game?.name ?? 'Arcade game'} · Sabify</title></svelte:head>

{#if slug === 'number-nebula'}
	<NumberNebula />
{:else if slug === 'word-forge'}
	<WordForge />
{:else if slug === 'type-storm'}
	<TypeStorm />
{:else if slug === 'memory-match'}
	<MemoryMatch />
{:else if slug === 'quiz-arena'}
	<QuizArena />
{:else if slug === 'logic-lab'}
	<LogicLab />
{:else if slug === 'money-quest'}
	<MoneyQuest />
{:else if slug === 'mini-sudoku'}
	<MiniSudoku />
{:else if slug === 'tango'}
	<Tango />
{:else if slug === 'queens'}
	<Queens />
{:else if slug === 'crossclimb'}
	<Crossclimb />
{:else if slug === 'pinpoint'}
	<Pinpoint />
{:else if slug === 'chess-3d'}
	<Chess3D />
{:else if slug === 'ludo-3d'}
	<Ludo3D />
{:else if slug === 'juju-cards'}
	<JujuCards />
{:else}
	<EmptyState title="Game not found" body="That game may have moved. Head back to the arcade and pick a new challenge." cta="Back to arcade" href="/app/games" emoji="🎮" />
{/if}

{#if game}
	<div class="mt-4 flex justify-center">
		<a href="/app/arena?game={slug}" class="btn btn-ghost btn-sm"><Swords size={14} /> Duel another player at {game.name}</a>
	</div>
{/if}
