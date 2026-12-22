import type { Direction, OperatorId } from '$lib/api/ctb/types';
import type { Route as KmbRoute, RouteStop as KmbRouteStop } from '$lib/api/kmb/types';
import type { Stop as KmbStop } from '$lib/api/kmb/types';
import { compareRouteIds } from './route-sort';

export type StopRouteRef = {
	route: string;
	direction: Direction;
	dest_tc: string;
	dest_en: string;
};

export type IndexedStop = {
	stop: string;
	companyId: OperatorId;
	name_tc: string;
	name_en: string;
	lat: number;
	long: number;
	routes: StopRouteRef[];
};

export type CtbStopIndexFile = {
	routes: Record<string, { I?: [string, string]; O?: [string, string] }>;
	stops: Record<
		string,
		{ t: string; e: string; a: number; o: number; r: [string, 'I' | 'O'][] }
	>;
};

export const SEARCH_ROUTE_LIMIT = 6;

export function boundToDirection(bound: string): Direction {
	return bound === 'I' || bound === 'inbound' ? 'inbound' : 'outbound';
}

function sortStopRoutes(routes: StopRouteRef[]): StopRouteRef[] {
	return [...routes].sort((a, b) => {
		const routeDiff = compareRouteIds(a.route, b.route);
		if (routeDiff !== 0) return routeDiff;
		return a.direction.localeCompare(b.direction);
	});
}

function expandCtbStop(
	file: CtbStopIndexFile,
	stop: string,
	entry: CtbStopIndexFile['stops'][string]
): IndexedStop {
	return {
		stop,
		companyId: 'CTB',
		name_tc: entry.t,
		name_en: entry.e,
		lat: entry.a,
		long: entry.o,
		routes: sortStopRoutes(
			entry.r.map(([route, bound]) => {
				const dest = file.routes[route]?.[bound] ?? ['', ''];
				return {
					route,
					direction: boundToDirection(bound),
					dest_tc: dest[0] ?? '',
					dest_en: dest[1] ?? ''
				};
			})
		)
	};
}

export function expandStopIndex(
	file: CtbStopIndexFile,
	companyId: OperatorId
): IndexedStop[] {
	return Object.entries(file.stops).map(([stop, entry]) => {
		const expanded = expandCtbStop(file, stop, entry);
		return { ...expanded, companyId };
	});
}

export function expandCtbStops(file: CtbStopIndexFile): IndexedStop[] {
	return expandStopIndex(file, 'CTB');
}

export function expandKmbStops(file: CtbStopIndexFile): IndexedStop[] {
	return expandStopIndex(file, 'KMB');
}

export function getCtbIndexedStop(
	file: CtbStopIndexFile | undefined,
	stopId: string
): IndexedStop | undefined {
	const entry = file?.stops[stopId];
	if (!file || !entry) return undefined;
	return expandCtbStop(file, stopId, entry);
}

export function buildKmbIndexedStops(
	stops: Pick<KmbStop, 'stop' | 'name_tc' | 'name_en' | 'lat' | 'long'>[],
	routeStops: Pick<KmbRouteStop, 'stop' | 'route' | 'bound'>[],
	routes: Pick<KmbRoute, 'route' | 'bound' | 'service_type' | 'dest_tc' | 'dest_en'>[]
): IndexedStop[] {
	const destByRouteBound = new Map<string, { dest_tc: string; dest_en: string }>();
	for (const route of routes) {
		const key = `${route.route}\0${route.bound}`;
		if (route.service_type === '1' || !destByRouteBound.has(key)) {
			destByRouteBound.set(key, {
				dest_tc: route.dest_tc,
				dest_en: route.dest_en
			});
		}
	}

	const routesByStop = new Map<string, Map<string, StopRouteRef>>();
	for (const item of routeStops) {
		const bound = item.bound;
		const direction = boundToDirection(bound);
		const dedupeKey = `${item.route}\0${direction}`;
		let atStop = routesByStop.get(item.stop);
		if (!atStop) {
			atStop = new Map();
			routesByStop.set(item.stop, atStop);
		}
		if (atStop.has(dedupeKey)) continue;
		const dest = destByRouteBound.get(`${item.route}\0${bound}`);
		if (!dest?.dest_tc && !dest?.dest_en) continue;
		atStop.set(dedupeKey, {
			route: item.route,
			direction,
			dest_tc: dest.dest_tc,
			dest_en: dest.dest_en
		});
	}

	return stops.map((stop) => ({
		stop: stop.stop,
		companyId: 'KMB',
		name_tc: stop.name_tc,
		name_en: stop.name_en,
		lat: Number(stop.lat),
		long: Number(stop.long),
		routes: sortStopRoutes([...(routesByStop.get(stop.stop)?.values() ?? [])])
	}));
}

export function routesForQuery(stop: IndexedStop, query: string): StopRouteRef[] {
	const lower = query.trim().toLowerCase();
	if (!lower) return stop.routes;
	const matched = stop.routes.filter((item) => item.route.toLowerCase() === lower);
	if (matched.length === 0) return stop.routes;
	return [
		...matched,
		...stop.routes.filter((item) => item.route.toLowerCase() !== lower)
	];
}

export function stopMatchesQuery(stop: IndexedStop, query: string): boolean {
	const trimmed = query.trim();
	if (!trimmed) return false;
	const lower = trimmed.toLowerCase();
	if (
		stop.name_tc.includes(trimmed) ||
		stop.name_en.toLowerCase().includes(lower) ||
		stop.stop.toLowerCase() === lower
	) {
		return true;
	}
	return stop.routes.some((item) => item.route.toLowerCase() === lower);
}

export function stopSearchRank(stop: IndexedStop, query: string): number {
	const lower = query.trim().toLowerCase();
	if (!lower) return 2;
	if (stop.routes.some((item) => item.route.toLowerCase() === lower)) return 0;
	if (
		stop.name_tc.toLowerCase().includes(lower) ||
		stop.name_en.toLowerCase().includes(lower)
	) {
		return 1;
	}
	return 2;
}

export function distanceMeters(
	stop: Pick<IndexedStop, 'lat' | 'long'>,
	latitude: number,
	longitude: number
) {
	return Math.hypot(
		(stop.lat - latitude) * 111_320,
		(stop.long - longitude) * 85_000
	);
}
