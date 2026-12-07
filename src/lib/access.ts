export type Section = 'learner' | 'parent' | 'teacher' | 'admin';

/** Absolute RBAC: which persona roles may open which section. Admin sees all. */
export function roleAllowed(role: string | undefined | null, section: Section): boolean {
	if (!role) return false;
	if (role === 'admin') return true;
	if (role === 'teacher') return section === 'teacher' || section === 'learner';
	if (role === 'parent') return section === 'parent' || section === 'learner';
	return section === 'learner';
}

/** Friendly name for a gated feature (kept for consistent wording). */
export function featureLabel(path: string): string {
	const p = path.split('?')[0];
	if (p.startsWith('/app/games')) return 'the Arcade';
	if (p.startsWith('/app/subjects')) return 'Lessons & Subjects';
	if (p.startsWith('/app/learn')) return 'this lesson';
	if (p.startsWith('/app/quiz')) return 'the Daily Quiz';
	if (p.startsWith('/app/arena')) return 'the Arena';
	if (p.startsWith('/app/tutor')) return 'the AI Study Buddy';
	if (p.startsWith('/app/leaderboard')) return 'the Leaderboard';
	if (p.startsWith('/app/quests')) return 'Quests';
	if (p.startsWith('/app/achievements')) return 'Achievements';
	if (p.startsWith('/app/library')) return 'the Resource Library';
	if (p.startsWith('/parent')) return 'the Parent Dashboard';
	if (p.startsWith('/teacher')) return 'the Teacher Studio';
	return 'this feature';
}

/** Carry an intercepted deep link through login → signup → onboarding. */
export function readNext(): string | null {
	if (typeof location === 'undefined') return null;
	const next = new URLSearchParams(location.search).get('next');
	return next && next.startsWith('/') && !next.startsWith('//') ? next : null;
}

export function stashNext(next: string): void {
	try {
		sessionStorage.setItem('sabify.next', next);
	} catch {
		/* storage may be unavailable */
	}
}

export function popNext(): string | null {
	try {
		const v = sessionStorage.getItem('sabify.next');
		sessionStorage.removeItem('sabify.next');
		return v && v.startsWith('/') ? v : null;
	} catch {
		return null;
	}
}
