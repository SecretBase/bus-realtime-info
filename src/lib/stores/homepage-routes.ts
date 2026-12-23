export const HOMEPAGE_CTB_ROUTES_KEY = 'homepage-ctb-routes';
export const HOMEPAGE_KMB_ROUTES_KEY = 'homepage-kmb-routes';

const HOMEPAGE_ROUTE_SNAPSHOT_BASE =
	'https://raw.githubusercontent.com/SecretBase/bus-realtime-info/master/data';

export const HOMEPAGE_CTB_SNAPSHOT_URL = `${HOMEPAGE_ROUTE_SNAPSHOT_BASE}/ctb-routes.json`;
export const HOMEPAGE_KMB_SNAPSHOT_URL = `${HOMEPAGE_ROUTE_SNAPSHOT_BASE}/kmb-routes.json`;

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
	...lists: Array<T[] | null | undefined>
): T[] {
	for (const list of lists) {
		if (list && list.length > 0) return list;
	}
	return [];
}

function xmlField(block: string, tag: string) {
	return (
		block.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`))?.[1]?.trim() ?? ''
	);
}

export function parseCtbRoutesFromTdXml(xml: string): CachedHomepageRoute[] {
	const byRoute = new Map<
		string,
		{ score: number; id: number; route: CachedHomepageRoute }
	>();
	for (const match of xml.matchAll(/<ROUTE>([\s\S]*?)<\/ROUTE>/g)) {
		const block = match[1] ?? '';
		if (!xmlField(block, 'COMPANY_CODE').split('+').includes('CTB')) continue;
		const route = xmlField(block, 'ROUTE_NAMEE');
		if (!route) continue;
		const score =
			(xmlField(block, 'SERVICE_MODE') === 'R' ? 2 : 0) +
			(xmlField(block, 'SPECIAL_TYPE') === '0' ? 1 : 0);
		const id = Number(xmlField(block, 'ROUTE_ID')) || 0;
		const prev = byRoute.get(route);
		if (prev && (prev.score > score || (prev.score === score && prev.id <= id))) {
			continue;
		}
		byRoute.set(route, {
			score,
			id,
			route: {
				co: 'CTB',
				route,
				orig_tc: xmlField(block, 'LOC_START_NAMEC'),
				orig_en: xmlField(block, 'LOC_START_NAMEE'),
				dest_tc: xmlField(block, 'LOC_END_NAMEC'),
				dest_en: xmlField(block, 'LOC_END_NAMEE')
			}
		});
	}
	return [...byRoute.values()].map((item) => item.route);
}

export function snapshotRoutesFromUnknown(
	data: unknown
): CachedHomepageRoute[] | null {
	if (!Array.isArray(data) || data.length === 0) return null;
	if (!data.every(isCachedHomepageRoute)) return null;
	return data;
}

export function resolveCtbSnapshot(
	live: unknown,
	xml: string | null
): CachedHomepageRoute[] | null {
	const fromLive = snapshotRoutesFromUnknown(live);
	if (fromLive) return fromLive;
	if (!xml) return null;
	const fromXml = parseCtbRoutesFromTdXml(xml);
	return cacheableRouteList(fromXml) ? fromXml : null;
}

export function kmbInboundSnapshot(
	data: unknown
): CachedHomepageRoute[] | null {
	if (!Array.isArray(data)) return null;
	const routes: CachedHomepageRoute[] = [];
	for (const item of data) {
		if (!isCachedHomepageRoute(item) || item.bound !== 'I') continue;
		routes.push({
			route: item.route,
			dest_tc: item.dest_tc,
			dest_en: item.dest_en,
			orig_tc: item.orig_tc,
			orig_en: item.orig_en,
			co: 'KMB',
			bound: 'I'
		});
	}
	return routes.length > 0 ? routes : null;
}

export async function loadRouteSnapshot(url: string) {
	const response = await fetch(url);
	if (!response.ok) return null;
	return parseCachedRoutes(await response.text());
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
