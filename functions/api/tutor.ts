import { authenticateRequest, rateLimit } from '../lib/accounts';

const UNSAFE = [
	'kill myself',
	'suicide',
	'self harm',
	'hurt myself',
	'want to die',
	'end my life',
	'weapon',
	'drugs'
];

interface ChatMessage {
	role: 'user' | 'assistant';
	content: string;
}

/* ------------------------------------------------------------------ */
/* AI model registry & routing (Master v2 section 28)                  */
/*                                                                     */
/* Every usable model is declared here with its env requirements and   */
/* priority. `auto` routes top-down through everything configured; a   */
/* preferred model from the learner is tried first and the chain       */
/* resumes below it on failure. The offline heuristic tutor in         */
/* src/lib/engine/tutor.ts remains the final client-side fallback.     */
/* ------------------------------------------------------------------ */

interface ModelEntry {
	id: string;
	provider: 'agnes' | 'workers-ai';
	label: string;
	defaultModel: string;
	priority: number;
	run: (conversation: ChatMessage[]) => Promise<string | null>;
}

function availableModels(env: Record<string, unknown>): ModelEntry[] {
	const models: ModelEntry[] = [];
	if (env.AGNES_AI_KEY) {
		const base = String(env.AGNES_AI_BASE_URL ?? 'https://apihub.agnes-ai.com/v1').replace(/\/+$/, '');
		const model = String(env.AGNES_MODEL ?? 'agnes-3.0-flash');
		models.push({
			id: 'agnes',
			provider: 'agnes',
			label: 'Agnes 3.0 Flash',
			defaultModel: model,
			priority: 1,
			run: async (conversation) => {
				const controller = new AbortController();
				const timeout = setTimeout(() => controller.abort(), 15_000);
				try {
					const upstream = await fetch(`${base}/chat/completions`, {
						method: 'POST',
						headers: { Authorization: `Bearer ${env.AGNES_AI_KEY}`, 'Content-Type': 'application/json' },
						body: JSON.stringify({ model, messages: conversation, max_tokens: 420, temperature: 0.55 }),
						signal: controller.signal
					});
					if (!upstream.ok) {
						throw new Error(`Agnes ${upstream.status}: ${(await upstream.text().catch(() => '')).slice(0, 160)}`);
					}
					const data = (await upstream.json()) as any;
					return data?.choices?.[0]?.message?.content ?? null;
				} finally {
					clearTimeout(timeout);
				}
			}
		});
	}
	if (env.CLOUDFLARE_AI_TOKEN && env.CLOUDFLARE_ACCOUNT_ID) {
		const model = String(env.CLOUDFLARE_AI_MODEL ?? '@cf/meta/llama-3.1-8b-instruct');
		models.push({
			id: 'llama',
			provider: 'workers-ai',
			label: 'Llama 3.1 8B (edge)',
			defaultModel: model,
			priority: 2,
			run: async (conversation) => {
				const upstream = await fetch(
					`https://api.cloudflare.com/client/v4/accounts/${env.CLOUDFLARE_ACCOUNT_ID}/ai/run/${model}`,
					{
						method: 'POST',
						headers: { Authorization: `Bearer ${env.CLOUDFLARE_AI_TOKEN}`, 'Content-Type': 'application/json' },
						body: JSON.stringify({ messages: conversation, max_tokens: 420 })
					}
				);
				if (!upstream.ok) {
					throw new Error(`Workers AI ${upstream.status}: ${(await upstream.text().catch(() => '')).slice(0, 160)}`);
				}
				const data = (await upstream.json()) as any;
				return data?.result?.response ?? data?.result?.choices?.[0]?.message?.content ?? null;
			}
		});
	}
	return models.sort((a, b) => a.priority - b.priority);
}

/** Catalogue the client model selector reads: only routable models are listed. */
export const onRequestGet = async (context: any) => {
	const env = context.env ?? {};
	const caller = await authenticateRequest(context.request, env);
	if (!caller) return Response.json({ ok: false, error: 'Sign in to use the tutor.' }, { status: 401 });
	const models = availableModels(env).map((m) => ({ id: m.id, provider: m.provider, label: m.label }));
	return Response.json({ ok: true, models, auto: models.length > 1 });
};

function systemPrompt(context: any): string {
	const name = String(context?.name ?? 'the learner').slice(0, 40);
	const grade = String(context?.grade ?? 'Primary school').slice(0, 30);
	const age = Number(context?.age) || 11;
	return `You are Sabi, a warm and patient study buddy for a Nigerian learner named ${name}, aged ${age}, in ${grade}.
Rules:
- Use simple, clear English with a Nigerian context when helpful (market, Naira, harmattan, jollof, local travel).
- Be encouraging and concise: at most 180 words unless the learner asks for a story.
- Teach with a short explanation, one worked example, then one question back to the learner.
- Never shame, insult or frighten the learner. Never ask for their address, phone number, school name, passwords or photos.
- If the learner mentions self-harm, abuse or danger, tell them to speak to a trusted adult immediately and keep the reply short and caring.
- Do not claim to be human. You are Sabi, an AI study helper.
- Stay on school subjects: maths, English, science, coding, digital skills, money, civics, history and study skills.
- Use plain text with short paragraphs. Fractions can use a/b notation.`;
}

export const onRequestPost = async (context: any) => {
	const env = context.env ?? {};
	const caller = await authenticateRequest(context.request, env);
	if (!caller) return Response.json({ reply: null, error: 'Sign in to use the tutor.' }, { status: 401 });
	const limited = await rateLimit(env, `tutor:${caller.email}`, 30, 60);
	if (!limited.allowed) return Response.json({ reply: null, error: 'The tutor is resting — try again in a minute.' }, { status: 429 });
	const body = await context.request.json().catch(() => null);
	const raw = Array.isArray(body?.messages) ? body.messages.slice(-10) : [];
	const messages: ChatMessage[] = raw
		.filter((entry: any) => entry && (entry.role === 'user' || entry.role === 'assistant') && typeof entry.content === 'string')
		.map((entry: any) => ({ role: entry.role, content: entry.content.slice(0, 2000) }));
	const preferred = typeof body?.preferred === 'string' && body.preferred !== 'auto' ? String(body.preferred) : 'auto';

	const latest = messages.filter((m) => m.role === 'user').at(-1)?.content ?? '';
	const lower = latest.toLowerCase();
	if (UNSAFE.some((term) => lower.includes(term))) {
		return Response.json({
			reply:
				'I want you to be safe, and this is bigger than a study question. Please talk to a trusted adult right now — a parent, teacher, school counsellor or doctor. If you are in immediate danger, contact local emergency services.\n\nI can stay here and help with schoolwork whenever you are ready.',
			source: 'safety',
			suggestions: ['Help me with a maths problem', 'Explain something I am learning']
		});
	}

	if (!env.AGNES_AI_KEY && !env.CLOUDFLARE_AI_TOKEN) {
		return Response.json({ reply: null, error: 'Live tutor is not configured.' }, { status: 503 });
	}

	const conversation = [{ role: 'system', content: systemPrompt(body?.context) }, ...messages];
	const models = availableModels(env);
	if (models.length === 0) {
		return Response.json({ reply: null, error: 'Live tutor is not configured.' }, { status: 503 });
	}

	// Preferred model first (when it exists), then the rest in priority order.
	const chain = [...models].sort((a, b) => {
		const pa = a.id === preferred ? -1 : a.priority;
		const pb = b.id === preferred ? -1 : b.priority;
		return pa - pb;
	});
	const tried: { id: string; error: string }[] = [];

	for (const model of chain) {
		try {
			const reply = await model.run(conversation);
			if (reply) {
				return Response.json({
					reply,
					source: model.provider,
					modelId: model.id,
					model: model.defaultModel,
					tried,
					suggestions: ['Give me a practice question', 'Explain it more simply', 'What should I learn next?']
				});
			}
			tried.push({ id: model.id, error: 'Empty response.' });
		} catch (error) {
			const message = error instanceof Error ? error.message : 'unreachable';
			tried.push({ id: model.id, error: message.slice(0, 200) });
		}
	}

	return Response.json(
		{
			reply: null,
			error: 'The live tutor is busy right now.',
			detail: tried.map((t) => `${t.id}: ${t.error}`).join(' | ').slice(0, 300)
		},
		{ status: 502 }
	);
};
