export const HOMEPAGE_CTB_ROUTES_KEY = 'homepage-ctb-routes';
export const HOMEPAGE_KMB_ROUTES_KEY = 'homepage-kmb-routes';

export type CachedHomepageRoute = {
	route: string;
	dest_tc: string;
	dest_en: string;
	orig_tc: string;
	orig_en: string;
	co?: string;
	bound?: string;
};

export function isCachedHomepageRoute(
	value: unknown
): value is CachedHomepageRoute {
	if (!value || typeof value !== 'object') return false;
	const item = value as Record<string, unknown>;
	return (
		typeof item.route === 'string' &&
		typeof item.dest_tc === 'string' &&
		typeof item.dest_en === 'string' &&
		typeof item.orig_tc === 'string' &&
		typeof item.orig_en === 'string'
	);
}

export function parseCachedRoutes(
	raw: string | null
): CachedHomepageRoute[] | null {
	if (!raw) return null;
	try {
		const parsed: unknown = JSON.parse(raw);
		if (!Array.isArray(parsed) || parsed.length === 0) return null;
		if (!parsed.every(isCachedHomepageRoute)) return null;
		return parsed;
	} catch {
		return null;
	}
}

export function pickSuccessfulRoutes<T>(
	live: T[] | undefined,
	cached: T[] | null | undefined
): T[] {
	if (live && live.length > 0) return live;
	return cached ?? [];
}

export function cacheableRouteList(
	routes: unknown[] | undefined | null
): routes is unknown[] {
	return Array.isArray(routes) && routes.length > 0;
}

export function showRouteLoadSkeleton(isLoading: boolean, hasData: boolean) {
	return isLoading && !hasData;
}

export function showRouteLoadError(hasError: boolean, hasData: boolean) {
	return hasError && !hasData;
}

function storage(): Storage | null {
	try {
		const store = (globalThis as { localStorage?: Storage }).localStorage;
		if (!store) return null;
		return store;
	} catch {
		return null;
	}
}

export function readCachedRoutes(key: string): CachedHomepageRoute[] | null {
	const store = storage();
	if (!store) return null;
	try {
		return parseCachedRoutes(store.getItem(key));
	} catch {
		return null;
	}
}

export function writeCachedRoutes(
	key: string,
	routes: unknown[] | undefined | null
) {
	if (!cacheableRouteList(routes)) return;
	const store = storage();
	if (!store) return;
	try {
		store.setItem(key, JSON.stringify(routes));
	} catch {
		// ponytail: quota/private mode — keep the last successful list
	}
}
