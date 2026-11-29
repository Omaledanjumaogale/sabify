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
	const body = await context.request.json().catch(() => null);
	const raw = Array.isArray(body?.messages) ? body.messages.slice(-10) : [];
	const messages: ChatMessage[] = raw
		.filter((entry: any) => entry && (entry.role === 'user' || entry.role === 'assistant') && typeof entry.content === 'string')
		.map((entry: any) => ({ role: entry.role, content: entry.content.slice(0, 2000) }));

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
	let lastError = '';

	if (env.AGNES_AI_KEY) {
		const base = String(env.AGNES_AI_BASE_URL ?? 'https://apihub.agnes-ai.com/v1').replace(/\/+$/, '');
		const model = String(env.AGNES_MODEL ?? 'agnes-3.0-flash');
		const controller = new AbortController();
		const timeout = setTimeout(() => controller.abort(), 15_000);
		try {
			const upstream = await fetch(`${base}/chat/completions`, {
				method: 'POST',
				headers: {
					Authorization: `Bearer ${env.AGNES_AI_KEY}`,
					'Content-Type': 'application/json'
				},
				body: JSON.stringify({ model, messages: conversation, max_tokens: 420, temperature: 0.55 }),
				signal: controller.signal
			});
			if (upstream.ok) {
				const data = (await upstream.json()) as any;
				const reply = data?.choices?.[0]?.message?.content;
				if (reply) {
					return Response.json({
						reply,
						source: 'agnes',
						model,
						suggestions: ['Give me a practice question', 'Explain it more simply', 'What should I learn next?']
					});
				}
				lastError = 'Empty Agnes response.';
			} else {
				lastError = `Agnes ${upstream.status}: ${(await upstream.text().catch(() => '')).slice(0, 160)}`;
			}
		} catch (error) {
			lastError = error instanceof Error && error.name === 'AbortError' ? 'Agnes request timed out.' : 'Agnes unreachable.';
		} finally {
			clearTimeout(timeout);
		}
	}

	if (env.CLOUDFLARE_AI_TOKEN && env.CLOUDFLARE_ACCOUNT_ID) {
		const model = String(env.CLOUDFLARE_AI_MODEL ?? '@cf/meta/llama-3.1-8b-instruct');
		try {
			const upstream = await fetch(
				`https://api.cloudflare.com/client/v4/accounts/${env.CLOUDFLARE_ACCOUNT_ID}/ai/run/${model}`,
				{
					method: 'POST',
					headers: {
						Authorization: `Bearer ${env.CLOUDFLARE_AI_TOKEN}`,
						'Content-Type': 'application/json'
					},
					body: JSON.stringify({ messages: conversation, max_tokens: 420 })
				}
			);
			if (upstream.ok) {
				const data = (await upstream.json()) as any;
				const reply = data?.result?.response ?? data?.result?.choices?.[0]?.message?.content;
				if (reply) {
					return Response.json({
						reply,
						source: 'workers-ai',
						model,
						suggestions: ['Give me a practice question', 'Explain it more simply', 'What should I learn next?']
					});
				}
				lastError = 'Empty Workers AI response.';
			} else {
				lastError = `Workers AI ${upstream.status}: ${(await upstream.text().catch(() => '')).slice(0, 160)}`;
			}
		} catch {
			lastError = 'Workers AI unreachable.';
		}
	}

	return Response.json({ reply: null, error: 'The live tutor is busy right now.', detail: lastError.slice(0, 300) }, { status: 502 });

};
