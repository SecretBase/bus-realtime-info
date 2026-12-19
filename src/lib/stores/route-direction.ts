import { persisted } from 'svelte-local-storage-store';
import type { Direction } from '$lib/api/ctb/types';

export const lastRouteDirections = persisted<Record<string, Direction>>(
	'route-directions',
	{}
);

export function routeDirectionKey(companyId: string, route: string) {
	return `${companyId.toUpperCase()}:${route.toUpperCase()}`;
}

export function resolveRouteDirection(
	urlDirection: string | null,
	saved: Direction | undefined
): Direction {
	if (urlDirection === 'inbound' || urlDirection === 'outbound') {
		return urlDirection;
	}
	return saved ?? 'inbound';
}
