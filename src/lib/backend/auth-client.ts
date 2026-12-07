export type UserRole = 'learner' | 'teacher' | 'parent' | 'admin';

export interface ServerProfile {
	age?: number;
	curriculum?: string;
	city?: string;
	interests?: string[];
	learningStyle?: string;
}

export interface ServerUser {
	id: string;
	name: string;
	email: string;
	role: UserRole;
	grade?: string;
	avatar?: string;
	provider?: string;
	createdAt?: number;
	profile?: ServerProfile;
	onboardedAt?: number;
}

export type AuthResult<T> = { ok: true; data: T } | { ok: false; error: string; status: number };

async function request<T>(path: string, init: RequestInit = {}): Promise<AuthResult<T>> {
	try {
		const response = await fetch(path, {
			credentials: 'same-origin',
			headers: { Accept: 'application/json', ...(init.body ? { 'Content-Type': 'application/json' } : {}), ...init.headers },
			...init
		});
		const payload = await response.json().catch(() => null);
		if (!response.ok || payload?.ok === false) {
			return { ok: false, error: payload?.error ?? `Request failed (${response.status}).`, status: response.status };
		}
		return { ok: true, data: payload as T };
	} catch {
		return { ok: false, error: 'We could not reach Sabify. Check your connection and try again.', status: 0 };
	}
}

export async function fetchSession(): Promise<AuthResult<{ user: ServerUser }>> {
	return request<{ user: ServerUser }>('/api/auth/session');
}

export async function signInRequest(email: string, password: string) {
	return request<{ user: ServerUser }>('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
}

export interface RegisterInput {
	name: string;
	email: string;
	password: string;
	role: Exclude<UserRole, 'admin'>;
	grade?: string;
	consent: boolean;
}

export async function registerRequest(input: RegisterInput) {
	return request<{ user: ServerUser }>('/api/auth/signup', { method: 'POST', body: JSON.stringify(input) });
}

export async function signOutRequest() {
	return request<{ ok: true }>('/api/auth/logout', { method: 'POST', body: '{}' });
}

export async function updateProfileRequest(patch: Record<string, unknown>) {
	return request<{ user: ServerUser }>('/api/auth/profile', { method: 'POST', body: JSON.stringify(patch) });
}

export async function changePasswordRequest(currentPassword: string, newPassword: string) {
	return request<{ ok: true }>('/api/auth/password', { method: 'POST', body: JSON.stringify({ currentPassword, newPassword }) });
}

export async function requestPasswordReset(email: string) {
	return request<{ message: string }>('/api/auth/reset', { method: 'POST', body: JSON.stringify({ action: 'request', email }) });
}

export async function completePasswordReset(email: string, code: string, password: string) {
	return request<{ message: string }>('/api/auth/reset', { method: 'POST', body: JSON.stringify({ action: 'complete', email, code, password }) });
}
