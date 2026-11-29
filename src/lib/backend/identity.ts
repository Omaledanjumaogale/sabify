import { browser } from '$app/environment';
import { convexConfigured, convexMutation, convexQuery } from './convex';

const KEY = 'sabify.convex.identity.v1';

export interface BackendProfile {
	name: string;
	email: string;
	role: 'learner' | 'teacher' | 'parent' | 'admin';
	avatar?: string;
	grade?: string;
}

function readCache(): Record<string, string> {
	if (!browser) return {};
	try {
		return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, string>;
	} catch {
		return {};
	}
}

function writeCache(email: string, id: string) {
	if (!browser) return;
	try {
		const cache = readCache();
		cache[email.toLowerCase()] = id;
		localStorage.setItem(KEY, JSON.stringify(cache));
	} catch {
		/* ignore storage errors */
	}
}

export function cachedBackendId(email?: string | null): string | null {
	if (!email) return null;
	return readCache()[email.toLowerCase()] ?? null;
}

/** Idempotently links the current browser identity to a Convex user document. */
export async function ensureBackendUser(profile: BackendProfile): Promise<string | null> {
	if (!convexConfigured || !profile.email) return null;
	const email = profile.email.toLowerCase().trim();
	const cached = cachedBackendId(email);
	if (cached) return cached;

	const existing = await convexQuery<{ _id: string } | null>('users.getByEmail', { email });
	if (existing?._id) {
		writeCache(email, existing._id);
		return existing._id;
	}

	const id = await convexMutation<string>('users.ensureUser', {
		name: profile.name,
		email,
		role: profile.role,
		avatar: profile.avatar ?? '🦊',
		grade: profile.grade
	});
	if (id) writeCache(email, id);
	return typeof id === 'string' ? id : null;
}
