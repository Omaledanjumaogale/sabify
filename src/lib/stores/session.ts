import { browser } from '$app/environment';
import { derived, get, writable } from 'svelte/store';
import { demoUser, type DemoUser } from '$lib/data/seed';
import { ensureBackendUser } from '$lib/backend/identity';

export interface SessionState {
	user: DemoUser | null;
	isDemo: boolean;
	onboardingComplete: boolean;
	joinedAt: string;
}

const STORAGE_KEY = 'sabify.session.v1';

function loadSession(): SessionState {
	if (!browser) {
		return { user: null, isDemo: false, onboardingComplete: false, joinedAt: '' };
	}
	try {
		const raw = localStorage.getItem(STORAGE_KEY);
		if (raw) {
			const parsed = JSON.parse(raw) as SessionState;
			if (parsed.user) return parsed;
		}
	} catch {
		/* ignore corrupt storage */
	}
	// Full RBAC: nothing is explorable before a proper sign-up or login.
	// (The demo persona is only available via the explicit "Explore the demo
	// learner" action on the login screen.)
	return { user: null, isDemo: false, onboardingComplete: false, joinedAt: '' };
}

export const session = writable<SessionState>(loadSession());

if (browser) {
	session.subscribe((value) => {
		try {
			localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
		} catch {
			/* storage may be unavailable */
		}
	});
}

export const currentUser = derived(session, ($s) => $s.user);
export const isLoggedIn = derived(session, ($s) => Boolean($s.user));

/** Kept for compatibility: persona-level paid plan. Real access control
 *  (day pass, Sabi Keys, expiry locking) lives in stores/subscription.ts. */
export const hasActiveSubscription = derived(session, ($s) => {
	const plan = $s.user?.plan;
	return plan === 'family' || plan === 'family-plus' || plan === 'school';
});

function linkBackend(user: DemoUser) {
	if (!browser) return;
	void ensureBackendUser({
		name: user.name,
		email: user.email,
		role: user.role,
		avatar: user.avatar,
		grade: user.grade
	});
}

/** Used by the OAuth and super-admin callbacks after the server has verified identity. */
export function loginWithIdentity(data: { email: string; name: string; role?: DemoUser['role']; avatar?: string }) {
	const name = data.name.trim() || data.email.split('@')[0];
	const user: DemoUser = {
		...demoUser,
		id: 'usr_' + Math.random().toString(36).slice(2, 8),
		name,
		firstName: name.split(' ')[0],
		email: data.email,
		role: data.role ?? 'learner',
		avatar: data.avatar ?? '🦊',
		plan: data.role === 'admin' ? 'school' : 'family',
		streak: 1,
		coins: 0
	};
	session.set({ user, isDemo: false, onboardingComplete: true, joinedAt: new Date().toISOString() });
	linkBackend(user);
}

export function login(email: string, _password: string, role: DemoUser['role'] = 'learner') {
	const name = email
		.split('@')[0]
		.replace(/[._-]/g, ' ')
		.replace(/\b\w/g, (m) => m.toUpperCase());
	const user: DemoUser = {
		...demoUser,
		id: 'usr_' + Math.random().toString(36).slice(2, 8),
		name: name || demoUser.name,
		firstName: (name || demoUser.firstName).split(' ')[0],
		email,
		role,
		plan: role === 'admin' ? 'school' : 'family'
	};
	session.set({ user, isDemo: false, onboardingComplete: true, joinedAt: new Date().toISOString() });
	linkBackend(user);
}

export function signup(data: Partial<DemoUser> & { name: string; email: string; role?: DemoUser['role'] }) {
	const user: DemoUser = {
		...demoUser,
		...data,
		id: 'usr_' + Math.random().toString(36).slice(2, 8),
		firstName: data.name.split(' ')[0],
		role: data.role ?? 'learner',
		plan: 'free',
		streak: 1
	};
	session.set({ user, isDemo: false, onboardingComplete: false, joinedAt: new Date().toISOString() });
	linkBackend(user);
}

export function enterDemo() {
	session.set({
		user: { ...demoUser },
		isDemo: true,
		onboardingComplete: true,
		joinedAt: new Date().toISOString()
	});
}

export function logout() {
	session.set({ user: null, isDemo: false, onboardingComplete: false, joinedAt: '' });
}

export function updateProfile(patch: Partial<DemoUser>) {
	session.update((s) => (s.user ? { ...s, user: { ...s.user, ...patch } } : s));
	const user = get(session).user;
	if (user) linkBackend(user);
}

export function completeOnboarding(patch: Partial<DemoUser>) {
	session.update((s) =>
		s.user
			? { ...s, user: { ...s.user, ...patch }, onboardingComplete: true }
			: {
					user: { ...demoUser, ...patch },
					isDemo: true,
					onboardingComplete: true,
					joinedAt: new Date().toISOString()
				}
	);
}

export function setPlan(plan: DemoUser['plan']) {
	session.update((s) => (s.user ? { ...s, user: { ...s.user, plan } } : s));
}

export function requireUser(): DemoUser | null {
	return get(session).user;
}
