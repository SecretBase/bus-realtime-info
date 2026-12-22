import { persisted } from 'svelte-local-storage-store';

export type LaunchPage = 'home' | 'favorites';

export const launchPage = persisted<LaunchPage>('launch-page', 'home');

export function isLaunchPage(value: unknown): value is LaunchPage {
	return value === 'home' || value === 'favorites';
}

export function resolveLaunchPage(value: unknown): LaunchPage {
	return isLaunchPage(value) ? value : 'home';
}
