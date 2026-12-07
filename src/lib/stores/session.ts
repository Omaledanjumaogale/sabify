import { browser } from '$app/environment';
import { derived, get, writable } from 'svelte/store';
import { fetchSession, registerRequest, signInRequest, signOutRequest, updateProfileRequest, type ServerUser } from '$lib/backend/auth-client';
import { ensureBackendUser } from '$lib/backend/identity';
import { firstNameOf, type AccountUser } from '$lib/data/account';

export type SessionStatus = 'loading' | 'authenticated' | 'anonymous';

export interface SessionState {
	user: AccountUser | null;
	status: SessionStatus;
	onboardingComplete: boolean;
	joinedAt: string;
}

const STORAGE_KEY = 'sabify.session.v2';
const EMPTY: SessionState = { user: null, status: 'loading', onboardingComplete: false, joinedAt: '' };

function toAccountUser(server: ServerUser): AccountUser {
	const profile = server.profile ?? {};
	return {
		id: server.id,
		name: server.name,
		firstName: firstNameOf(server.name),
		email: server.email,
		role: server.role,
		avatar: server.avatar ?? '🦊',
		age: profile.age ?? null,
		grade: server.grade ?? '',
		curriculum: profile.curriculum ?? '',
		city: profile.city ?? '',
		interests: profile.interests ?? [],
		learningStyle: profile.learningStyle ?? '',
		joined: server.createdAt ? new Date(server.createdAt).toISOString() : new Date().toISOString(),
		plan: server.role === 'admin' ? 'school' : 'free',
		streak: 0,
		coins: 0,
		provider: server.provider ?? 'password',
		onboarded: Boolean(server.onboardedAt)
	};
}

function readCache(): SessionState | null {
	if (!browser) return null;
	try {
		const raw = localStorage.getItem(STORAGE_KEY);
		if (!raw) return null;
		const parsed = JSON.parse(raw) as SessionState;
		if (!parsed?.user) return null;
		return { ...parsed, status: 'loading' };
	} catch {
		return null;
	}
}

export const session = writable<SessionState>(readCache() ?? EMPTY);

if (browser) {
	session.subscribe((value) => {
		try {
			if (value.status === 'authenticated' && value.user) localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
			else localStorage.removeItem(STORAGE_KEY);
		} catch {
			/* storage unavailable */
		}
	});
}

export const currentUser = derived(session, ($s) => $s.user);
export const isLoggedIn = derived(session, ($s) => Boolean($s.user));
export const sessionLoading = derived(session, ($s) => $s.status === 'loading');

export const hasActiveSubscription = derived(session, ($s) => {
	const plan = $s.user?.plan;
	return plan === 'family' || plan === 'family-plus' || plan === 'school';
});

let refreshPromise: Promise<SessionState> | null = null;

/** Revalidate the signed cookie with the server. Cached identity is only a paint aid. */
export async function refreshSession(): Promise<SessionState> {
	if (refreshPromise) return refreshPromise;
	refreshPromise = (async () => {
		const result = await fetchSession();
		if (result.ok && result.data.user) {
			const user = toAccountUser(result.data.user);
			const next: SessionState = { user, status: 'authenticated', onboardingComplete: user.onboarded, joinedAt: user.joined };
			session.set(next);
			linkBackend(user);
			return next;
		}
		// A failed revalidation means the cookie is gone or invalid; never keep
		// a cached identity alive on the strength of localStorage alone.
		const next: SessionState = { ...get(session), user: null, status: 'anonymous', onboardingComplete: false, joinedAt: '' };
		session.set(next);
		return next;
	})();
	try {
		return await refreshPromise;
	} finally {
		refreshPromise = null;
	}
}

function linkBackend(user: AccountUser) {
	if (!browser) return;
	void ensureBackendUser({ name: user.name, email: user.email, role: user.role, avatar: user.avatar, grade: user.grade });
}

export async function login(email: string, password: string): Promise<{ ok: boolean; error?: string; user?: AccountUser }> {
	const result = await signInRequest(email, password);
	if (!result.ok) return { ok: false, error: result.error };
	const user = toAccountUser(result.data.user);
	session.set({ user, status: 'authenticated', onboardingComplete: user.onboarded, joinedAt: user.joined });
	linkBackend(user);
	return { ok: true, user };
}

export async function register(input: { name: string; email: string; password: string; role: 'learner' | 'teacher' | 'parent'; grade?: string; consent: boolean }): Promise<{ ok: boolean; error?: string; user?: AccountUser }> {
	const result = await registerRequest(input);
	if (!result.ok) return { ok: false, error: result.error };
	const user = toAccountUser(result.data.user);
	session.set({ user, status: 'authenticated', onboardingComplete: user.onboarded, joinedAt: user.joined });
	linkBackend(user);
	return { ok: true, user };
}

export async function logout() {
	await signOutRequest();
	session.set({ user: null, status: 'anonymous', onboardingComplete: false, joinedAt: '' });
}

export async function updateProfile(patch: Partial<AccountUser>): Promise<{ ok: boolean; error?: string }> {
	const current = get(session);
	if (!current.user) return { ok: false, error: 'Sign in to update your profile.' };
	const optimistic = { ...current.user, ...patch, firstName: patch.name ? firstNameOf(patch.name) : current.user.firstName };
	session.set({ ...current, user: optimistic });

	const payload: Record<string, unknown> = {};
	if (patch.name !== undefined) payload.name = patch.name;
	if (patch.grade !== undefined) payload.grade = patch.grade;
	if (patch.avatar !== undefined) payload.avatar = patch.avatar;
	if (patch.age !== undefined && patch.age !== null) payload.age = patch.age;
	if (patch.curriculum !== undefined) payload.curriculum = patch.curriculum;
	if (patch.city !== undefined) payload.city = patch.city;
	if (patch.interests !== undefined) payload.interests = patch.interests;
	if (patch.learningStyle !== undefined) payload.learningStyle = patch.learningStyle;

	const result = await updateProfileRequest(payload);
	if (!result.ok) {
		session.set(current);
		return { ok: false, error: result.error };
	}
	const verified = toAccountUser(result.data.user);
	session.set({ ...get(session), user: { ...verified, plan: optimistic.plan, streak: optimistic.streak, coins: optimistic.coins }, joinedAt: verified.joined });
	return { ok: true };
}

export async function completeOnboarding(patch: Partial<AccountUser>): Promise<{ ok: boolean; error?: string }> {
	const current = get(session);
	if (!current.user) return { ok: false, error: 'Sign in to finish setting up your account.' };
	const optimistic = { ...current.user, ...patch };
	session.set({ ...current, user: optimistic, onboardingComplete: true });
	const result = await updateProfileRequest({ ...patch, complete: true });
	if (!result.ok) {
		session.set(current);
		return { ok: false, error: result.error };
	}
	const verified = toAccountUser(result.data.user);
	session.set({ user: { ...verified, plan: optimistic.plan, streak: optimistic.streak, coins: optimistic.coins }, status: 'authenticated', onboardingComplete: true, joinedAt: verified.joined });
	return { ok: true };
}

export function setPlan(plan: AccountUser['plan']) {
	session.update((s) => (s.user ? { ...s, user: { ...s.user, plan } } : s));
}

export function requireUser(): AccountUser | null {
	return get(session).user;
}
