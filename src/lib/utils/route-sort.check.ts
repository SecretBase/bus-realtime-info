import {
	compareRouteIds,
	moveFavorite,
	parseRouteId,
	pinFavorite,
	reorderFavorite,
	sortFavorites,
	unpinFavorite
} from './route-sort';

function assertEqual(actual: unknown, expected: unknown, label: string) {
	if (JSON.stringify(actual) !== JSON.stringify(expected)) {
		throw new Error(
			`${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`
		);
	}
}

assertEqual(
	['N619', '1A', '11', 'E22', '2', 'A22', '101', '1'].sort(compareRouteIds),
	['1', '1A', '2', '11', '101', 'A22', 'E22', 'N619'],
	'HK bus route natural order'
);

assertEqual(
	parseRouteId('E22A'),
	{ prefix: 'E', number: 22, suffix: 'A' },
	'E22A parse'
);
assertEqual(
	parseRouteId('88R'),
	{ prefix: '', number: 88, suffix: 'R' },
	'88R parse'
);
assertEqual(parseRouteId('TWL'), null, 'MTR line has no route number');

const byRoute = sortFavorites(
	[
		{ companyId: 'MTR', routeId: 'TWL', stopId: 'TST' },
		{ companyId: 'KMB', routeId: '11', stopId: 'B' },
		{ companyId: 'CTB', routeId: '2', stopId: 'A' },
		{ companyId: 'MTR', routeId: 'ISL', stopId: 'ADM' },
		{ companyId: 'CTB', routeId: '1A', stopId: 'C' },
		{ companyId: 'KMB', routeId: '1', stopId: 'D' },
		{ companyId: 'LRT', routeId: 'LRT', stopId: '265' }
	],
	'route'
).map((stop) => `${stop.companyId}:${stop.routeId}`);

assertEqual(
	byRoute,
	[
		'KMB:1',
		'CTB:1A',
		'CTB:2',
		'KMB:11',
		'MTR:ISL',
		'LRT:LRT',
		'MTR:TWL'
	],
	'bus routes before MTR/LRT, rail by line'
);

const missingLast = sortFavorites(
	[
		{ companyId: 'CTB', routeId: '2', stopId: 'old' },
		{ companyId: 'CTB', routeId: '1', stopId: 'new', lastViewedAt: 50 },
		{ companyId: 'KMB', routeId: '3', stopId: 'newer', lastViewedAt: 100 }
	],
	'recent'
).map((stop) => stop.stopId);

assertEqual(
	missingLast,
	['newer', 'new', 'old'],
	'recency descending; missing timestamps last'
);

const sameRouteStops = sortFavorites(
	[
		{ companyId: 'CTB', routeId: '1', stopId: 'Z' },
		{ companyId: 'CTB', routeId: '1', stopId: 'A' }
	],
	'route'
).map((stop) => stop.stopId);

assertEqual(sameRouteStops, ['A', 'Z'], 'same route sorts by stopId');

const customBase: {
	companyId: string;
	routeId: string;
	stopId: string;
	pinned?: boolean;
}[] = [
	{ companyId: 'CTB', routeId: '1', stopId: 'A' },
	{ companyId: 'KMB', routeId: '69M', stopId: 'B' },
	{ companyId: 'MTR', routeId: 'TWL', stopId: 'TST' }
];

assertEqual(
	sortFavorites(
		[
			customBase[1],
			{ ...customBase[2], pinned: true },
			customBase[0]
		],
		'custom'
	).map((stop) => stop.stopId),
	['TST', 'B', 'A'],
	'custom: pinned first, then stored order'
);

const pinned = pinFavorite(customBase, customBase[1]);
assertEqual(
	pinned.map((stop) => `${stop.stopId}:${!!stop.pinned}`),
	['B:true', 'A:false', 'TST:false'],
	'pin moves item to top'
);

assertEqual(
	unpinFavorite(pinned, pinned[0]).map((stop) => !!stop.pinned),
	[false, false, false],
	'unpin keeps position'
);

const moved = moveFavorite(customBase, customBase, customBase[1], -1);
assertEqual(
	moved.map((stop) => stop.stopId),
	['B', 'A', 'TST'],
	'move up swaps with previous'
);

const filteredVisible = [customBase[0], customBase[2]];
const movedFiltered = moveFavorite(
	customBase,
	filteredVisible,
	customBase[2],
	-1
);
assertEqual(
	movedFiltered.map((stop) => stop.stopId),
	['TST', 'B', 'A'],
	'filtered move up does not drop hidden items'
);

const mixed = [
	{ companyId: 'CTB', routeId: '1', stopId: 'P', pinned: true },
	{ companyId: 'CTB', routeId: '2', stopId: 'Q', pinned: true },
	{ companyId: 'CTB', routeId: '3', stopId: 'A' },
	{ companyId: 'CTB', routeId: '4', stopId: 'B' }
];

assertEqual(
	reorderFavorite(mixed, mixed, mixed[0], 1).map((stop) => stop.stopId),
	['Q', 'P', 'A', 'B'],
	'reorder pinned within pinned'
);
assertEqual(
	reorderFavorite(mixed, mixed, mixed[2], 3).map((stop) => stop.stopId),
	['P', 'Q', 'B', 'A'],
	'reorder unpinned within unpinned'
);
assertEqual(
	reorderFavorite(mixed, mixed, mixed[2], 0).map((stop) => stop.stopId),
	['P', 'Q', 'A', 'B'],
	'drag across pin boundary does not move or pin'
);
assertEqual(
	reorderFavorite(mixed, mixed, mixed[0], 3).map((stop) => stop.stopId),
	['Q', 'P', 'A', 'B'],
	'pinned drag past unpinned clamps to last pinned'
);

console.log('route-sort.check ok');
