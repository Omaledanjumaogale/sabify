import { getCookie, json, sameOrigin, verifyToken } from '../../lib/session';
import { findAccount, publicAccount, saveAccount, validateName } from '../../lib/accounts';

export const onRequestPost = async (context: any) => {
	if (!sameOrigin(context.request)) return json({ ok: false, error: 'Cross-site request rejected.' }, 403);
	const token = getCookie(context.request, 'sabify_session');
	const secret = context.env?.ADMIN_SESSION_SECRET;
	if (!token || !secret) return json({ ok: false, error: 'Sign in to update your profile.' }, 401);
	const payload = await verifyToken(token, secret);
	if (!payload) return json({ ok: false, error: 'Your session expired. Sign in again.' }, 401);

	const account = await findAccount(context.env, payload.email);
	if (!account) return json({ ok: false, error: 'Account not found.' }, 404);

	const body = await context.request.json().catch(() => null);
	const patch: Record<string, unknown> = {};

	if (body?.name !== undefined) {
		const name = validateName(body.name);
		if (!name) return json({ ok: false, error: 'Enter a name between 2 and 60 characters.' }, 400);
		patch.name = name;
	}
	if (body?.grade !== undefined) patch.grade = String(body.grade).slice(0, 40);
	if (body?.avatar !== undefined) patch.avatar = String(body.avatar).slice(0, 8);

	const profile: Record<string, unknown> = { ...(account.profile ?? {}) };
	if (body?.age !== undefined) {
		const age = Number(body.age);
		if (!Number.isFinite(age) || age < 5 || age > 100) return json({ ok: false, error: 'Enter an age between 5 and 100.' }, 400);
		profile.age = Math.round(age);
	}
	if (body?.curriculum !== undefined) profile.curriculum = String(body.curriculum).slice(0, 40);
	if (body?.city !== undefined) profile.city = String(body.city).slice(0, 60);
	if (body?.learningStyle !== undefined) profile.learningStyle = String(body.learningStyle).slice(0, 30);
	if (body?.interests !== undefined) {
		if (!Array.isArray(body.interests)) return json({ ok: false, error: 'Interests must be a list.' }, 400);
		profile.interests = body.interests.slice(0, 12).map((item: unknown) => String(item).slice(0, 30));
	}
	if (Object.keys(profile).length) patch.profile = profile;
	if (body?.complete === true) patch.onboardedAt = Date.now();

	const updated = { ...account, ...patch, updatedAt: Date.now() };
	await saveAccount(context.env, updated);
	return json({ ok: true, user: publicAccount(updated) });
};
