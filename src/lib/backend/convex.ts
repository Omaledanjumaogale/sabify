import { browser } from '$app/environment';
import { env } from '$env/dynamic/public';
import { ConvexClient } from 'convex/browser';
import { anyApi } from 'convex/server';

/**
 * Optional live Convex transport.
 *
 * When PUBLIC_CONVEX_URL is present, Sabify hydrates real progress and syncs
 * learner actions to Convex. When it is absent (or the deployment is
 * unreachable), callers fall back to the signed-in account and local state.
 */
export const convexUrl = env.PUBLIC_CONVEX_URL?.trim() ?? '';
export const convexConfigured = Boolean(convexUrl);

let client: ConvexClient | null = null;

export function getConvex(): ConvexClient | null {
	if (!browser || !convexConfigured) return null;
	if (!client) client = new ConvexClient(convexUrl);
	return client;
}

function resolve(path: string): any {
	return path.split('.').reduce((node: any, key) => node?.[key], anyApi as any);
}

export async function convexQuery<T = any>(path: string, args: Record<string, unknown> = {}): Promise<T | null> {
	const c = getConvex();
	if (!c) return null;
	try {
		return (await c.query(resolve(path), args)) as T;
	} catch (error) {
		console.warn(`[Sabify] Convex query ${path} unavailable; using local state.`, error);
		return null;
	}
}

export async function convexMutation<T = any>(path: string, args: Record<string, unknown> = {}): Promise<T | null> {
	const c = getConvex();
	if (!c) return null;
	try {
		return (await c.mutation(resolve(path), args)) as T;
	} catch (error) {
		console.warn(`[Sabify] Convex mutation ${path} failed; keeping local state.`, error);
		return null;
	}
}
