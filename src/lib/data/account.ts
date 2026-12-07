export type UserRole = 'learner' | 'teacher' | 'parent' | 'admin';
export type PlanId = 'free' | 'sabi-day' | 'family' | 'family-plus' | 'school' | 'school-xl' | 'educator';

/** The signed-in person, hydrated from the verified server session. */
export interface AccountUser {
	id: string;
	name: string;
	firstName: string;
	email: string;
	role: UserRole;
	avatar: string;
	age: number | null;
	grade: string;
	curriculum: string;
	city: string;
	interests: string[];
	learningStyle: string;
	joined: string;
	plan: PlanId;
	streak: number;
	coins: number;
	provider: string;
	onboarded: boolean;
}

/** First name from a full name, or from a hydrated account. */
export function firstNameOf(who: string | { name?: string; firstName?: string; email?: string }): string {
	if (typeof who === 'string') return who.trim().split(/\s+/)[0] || who;
	if (who.firstName?.trim()) return who.firstName.trim();
	const name = who.name?.trim();
	if (name) return name.split(/\s+/)[0];
	return who.email?.split('@')[0] ?? 'there';
}