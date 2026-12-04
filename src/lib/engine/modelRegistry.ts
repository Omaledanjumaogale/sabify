import { browser } from '$app/environment';
import { derived, writable } from 'svelte/store';

/* ================================================================== */
/* AI model registry (Master v2 §28)                                   */
/*                                                                     */
/* Client mirror of the routing table in functions/api/tutor.ts. The    */
/* learner picks a "brain" for Sabi; the server tries that model first  */
/* and falls back down the chain automatically. 'auto' always picks     */
/* the smartest configured model, and the offline heuristic tutor       */
/* (src/lib/engine/tutor.ts) is the last-resort brain that never        */
/* needs the network.                                                   */
/* ================================================================== */

export interface AiModel {
	id: string;
	label: string;
	provider: 'agnes' | 'workers-ai' | 'offline' | 'auto';
	description: string;
	/** Server-configured availability; fetched from GET /api/tutor. */
	available?: boolean;
}

export const AI_MODELS: AiModel[] = [
	{
		id: 'auto',
		label: 'Auto',
		provider: 'auto',
		description: 'Smartest brain available, with automatic fallback if one is slow.'
	},
	{
		id: 'agnes',
		label: 'Agnes 3.0',
		provider: 'agnes',
		description: 'Primary cloud model — strongest explanations and stories.'
	},
	{
		id: 'llama',
		label: 'Llama Edge',
		provider: 'workers-ai',
		description: 'Fast model running on Cloudflare’s edge network.'
	},
	{
		id: 'offline',
		label: 'Sabi Offline',
		provider: 'offline',
		description: 'Built-in brain that works with zero data. Great for practice questions.'
	}
];

const STORAGE_KEY = 'sabify.ai.model';

function loadPreferred(): string {
	if (!browser) return 'auto';
	try {
		return localStorage.getItem(STORAGE_KEY) ?? 'auto';
	} catch {
		return 'auto';
	}
}

/** The learner's chosen brain ('auto' | 'agnes' | 'llama' | 'offline'). */
export const preferredAiModel = writable<string>(loadPreferred());

preferredAiModel.subscribe((value) => {
	if (!browser) return;
	try {
		localStorage.setItem(STORAGE_KEY, value);
	} catch {
		/* storage may be unavailable */
	}
});

/** Model catalogue annotated with what the server currently supports. */
export const aiCatalog = derived(preferredAiModel, (preferred) => {
	return AI_MODELS.map((m) => ({ ...m, selected: m.id === preferred }));
});

/** Fetch server availability into the catalogue (best effort). */
export async function refreshAiAvailability(): Promise<void> {
	if (!browser) return;
	try {
		const res = await fetch('/api/tutor');
		if (!res.ok) return;
		const data = (await res.json()) as { models?: { id: string }[] };
		const ids = new Set(data.models?.map((m) => m.id) ?? []);
		AI_MODELS.forEach((m) => {
			if (m.provider !== 'offline' && m.provider !== 'auto') m.available = ids.has(m.id);
		});
	} catch {
		/* offline — the offline brain still works */
	}
}

export function modelLabel(id: string | undefined | null): string {
	if (!id || id === 'auto') return 'Auto';
	return AI_MODELS.find((m) => m.id === id)?.label ?? id;
}
