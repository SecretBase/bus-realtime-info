export type FavoriteSortMode = 'recent' | 'route' | 'custom';

export type SortableFavorite = {
	companyId: string;
	routeId: string;
	stopId: string;
	lastViewedAt?: number;
	pinned?: boolean;
};

const ROUTE_ID = /^([A-Za-z]*)(\d+)([A-Za-z]*)$/;

type ParsedRoute = {
	prefix: string;
	number: number;
	suffix: string;
};

export function parseRouteId(routeId: string): ParsedRoute | null {
	const match = ROUTE_ID.exec(routeId.trim());
	if (!match) return null;
	return {
		prefix: match[1].toUpperCase(),
		number: Number(match[2]),
		suffix: match[3].toUpperCase()
	};
}

export function compareRouteIds(a: string, b: string): number {
	const parsedA = parseRouteId(a);
	const parsedB = parseRouteId(b);
	if (parsedA && parsedB) {
		if (parsedA.prefix !== parsedB.prefix) {
			return parsedA.prefix < parsedB.prefix ? -1 : 1;
		}
		if (parsedA.number !== parsedB.number)
			return parsedA.number - parsedB.number;
		if (parsedA.suffix !== parsedB.suffix) {
			return parsedA.suffix < parsedB.suffix ? -1 : 1;
		}
		return 0;
	}
	if (parsedA) return -1;
	if (parsedB) return 1;
	return a.localeCompare(b, 'en', { sensitivity: 'base' });
}

function routeGroup(stop: SortableFavorite): number {
	if (stop.companyId === 'MTR' || stop.companyId === 'LRT') return 2;
	return parseRouteId(stop.routeId) ? 0 : 1;
}

export function compareFavoritesByRoute(
	a: SortableFavorite,
	b: SortableFavorite
): number {
	const groupDiff = routeGroup(a) - routeGroup(b);
	if (groupDiff !== 0) return groupDiff;
	const routeDiff = compareRouteIds(a.routeId, b.routeId);
	if (routeDiff !== 0) return routeDiff;
	if (a.companyId !== b.companyId)
		return a.companyId.localeCompare(b.companyId);
	return a.stopId.localeCompare(b.stopId);
}

export function compareFavoritesByRecent(
	a: SortableFavorite,
	b: SortableFavorite
): number {
	return (b.lastViewedAt ?? 0) - (a.lastViewedAt ?? 0);
}

export function compareFavoritesByCustom(
	a: SortableFavorite,
	b: SortableFavorite
): number {
	return Number(!!b.pinned) - Number(!!a.pinned);
}

export function sortFavorites<T extends SortableFavorite>(
	stops: T[],
	mode: FavoriteSortMode
): T[] {
	const copy = [...stops];
	if (mode === 'custom') {
		copy.sort(compareFavoritesByCustom);
		return copy;
	}
	copy.sort(
		mode === 'route' ? compareFavoritesByRoute : compareFavoritesByRecent
	);
	return copy;
}

export function isFavoriteSortMode(value: unknown): value is FavoriteSortMode {
	return value === 'recent' || value === 'route' || value === 'custom';
}

export function favoriteKey(
	stop: Pick<SortableFavorite, 'companyId' | 'routeId' | 'stopId'>
) {
	return `${stop.companyId}:${stop.routeId}:${stop.stopId}`;
}

export function matchesFavorite(
	a: Pick<SortableFavorite, 'companyId' | 'routeId' | 'stopId'>,
	b: Pick<SortableFavorite, 'companyId' | 'routeId' | 'stopId'>
) {
	return (
		a.companyId === b.companyId &&
		a.routeId === b.routeId &&
		a.stopId === b.stopId
	);
}

function applyVisibleOrder<T extends SortableFavorite>(
	all: T[],
	visibleInNewOrder: T[]
): T[] {
	const visKeys = new Set(visibleInNewOrder.map(favoriteKey));
	const queue = [...visibleInNewOrder];
	return all.map((item) =>
		visKeys.has(favoriteKey(item)) ? queue.shift()! : item
	);
}

export function reorderFavorite<T extends SortableFavorite>(
	all: T[],
	visible: T[],
	target: Pick<SortableFavorite, 'companyId' | 'routeId' | 'stopId'>,
	toIndex: number
): T[] {
	const ordered = sortFavorites(visible, 'custom');
	const fromIndex = ordered.findIndex((stop) => matchesFavorite(stop, target));
	if (fromIndex < 0) return all;
	const pinned = !!ordered[fromIndex].pinned;
	let lo = fromIndex;
	let hi = fromIndex;
	while (lo > 0 && !!ordered[lo - 1].pinned === pinned) lo -= 1;
	while (hi < ordered.length - 1 && !!ordered[hi + 1].pinned === pinned) hi += 1;
	const dest = Math.max(lo, Math.min(hi, toIndex));
	if (dest === fromIndex) return all;
	const next = [...ordered];
	const [item] = next.splice(fromIndex, 1);
	next.splice(dest, 0, item);
	return applyVisibleOrder(all, next);
}

export function moveFavorite<T extends SortableFavorite>(
	all: T[],
	visible: T[],
	target: Pick<SortableFavorite, 'companyId' | 'routeId' | 'stopId'>,
	delta: -1 | 1
): T[] {
	const ordered = sortFavorites(visible, 'custom');
	const index = ordered.findIndex((stop) => matchesFavorite(stop, target));
	return reorderFavorite(all, visible, target, index + delta);
}

export function pinFavorite<T extends SortableFavorite>(
	stops: T[],
	target: Pick<SortableFavorite, 'companyId' | 'routeId' | 'stopId'>
): T[] {
	const index = stops.findIndex((stop) => matchesFavorite(stop, target));
	if (index < 0) return stops;
	const item = { ...stops[index], pinned: true };
	return [item, ...stops.filter((_, i) => i !== index)];
}

export function unpinFavorite<T extends SortableFavorite>(
	stops: T[],
	target: Pick<SortableFavorite, 'companyId' | 'routeId' | 'stopId'>
): T[] {
	return stops.map((stop) =>
		matchesFavorite(stop, target) ? { ...stop, pinned: false } : stop
	);
}
