import { browser } from '$app/environment';
import { derived, writable } from 'svelte/store';

export interface AppNotification {
	id: string;
	emoji: string;
	title: string;
	body: string;
	createdAt: number;
	read: boolean;
	href?: string;
}

const KEY = 'sabify.notifications.v1';
const MAX = 30;

function load(): AppNotification[] {
	if (!browser) return [];
	try {
		const raw = localStorage.getItem(KEY);
		if (!raw) return [];
		const parsed = JSON.parse(raw);
		return Array.isArray(parsed) ? parsed.slice(0, MAX) : [];
	} catch {
		return [];
	}
}

export const notifications = writable<AppNotification[]>(load());

if (browser) {
	notifications.subscribe((items) => {
		try {
			localStorage.setItem(KEY, JSON.stringify(items.slice(0, MAX)));
		} catch {
			/* storage unavailable */
		}
	});
}

export const unreadCount = derived(notifications, (items) => items.filter((item) => !item.read).length);

/** Record a real event for the signed-in account. */
export function pushNotification(input: { emoji: string; title: string; body: string; href?: string }) {
	notifications.update((items) => [
		{
			id: crypto.randomUUID?.() ?? `n_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
			emoji: input.emoji,
			title: input.title,
			body: input.body,
			createdAt: Date.now(),
			read: false,
			href: input.href
		},
		...items
	].slice(0, MAX));
}

export function markAllRead() {
	notifications.update((items) => items.map((item) => ({ ...item, read: true })));
}

export function clearNotifications() {
	notifications.set([]);
}

export function relativeTime(createdAt: number): string {
	const seconds = Math.max(0, Math.floor((Date.now() - createdAt) / 1000));
	if (seconds < 60) return 'Just now';
	const minutes = Math.floor(seconds / 60);
	if (minutes < 60) return `${minutes}m ago`;
	const hours = Math.floor(minutes / 60);
	if (hours < 24) return `${hours}h ago`;
	const days = Math.floor(hours / 24);
	if (days < 7) return `${days}d ago`;
	return new Date(createdAt).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' });
}
