import {
	cacheableRouteList,
	isCachedHomepageRoute,
	parseCachedRoutes,
	pickSuccessfulRoutes,
	showRouteLoadError,
	showRouteLoadSkeleton
} from './homepage-routes';

function assertEqual(actual: unknown, expected: unknown, label: string) {
	if (JSON.stringify(actual) !== JSON.stringify(expected)) {
		throw new Error(
			`${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`
		);
	}
}

const sample = {
	route: '1',
	dest_tc: '中環',
	dest_en: 'Central',
	orig_tc: '跑馬地',
	orig_en: 'Happy Valley',
	co: 'CTB'
};

assertEqual(isCachedHomepageRoute(sample), true, 'valid route fields pass');
assertEqual(
	isCachedHomepageRoute({ route: '1' }),
	false,
	'missing dest/orig fails'
);
assertEqual(parseCachedRoutes(null), null, 'missing cache is null');
assertEqual(parseCachedRoutes(''), null, 'empty string is null');
assertEqual(parseCachedRoutes('[]'), null, 'empty array is not a successful list');
assertEqual(parseCachedRoutes('{'), null, 'invalid json is null');
assertEqual(
	parseCachedRoutes(JSON.stringify([sample])),
	[sample],
	'parses a successful list'
);
assertEqual(
	parseCachedRoutes(JSON.stringify([{ route: '1' }])),
	null,
	'rejects items missing bilingual fields'
);

assertEqual(
	pickSuccessfulRoutes([sample], [{ ...sample, route: '2' }]),
	[sample],
	'live non-empty list wins'
);
assertEqual(
	pickSuccessfulRoutes([], [sample]),
	[sample],
	'empty live keeps cached list'
);
assertEqual(
	pickSuccessfulRoutes(undefined, [sample]),
	[sample],
	'pending live keeps cached list'
);
assertEqual(
	pickSuccessfulRoutes([], null),
	[],
	'no live and no cache is empty'
);

assertEqual(cacheableRouteList([sample]), true, 'non-empty list is cacheable');
assertEqual(cacheableRouteList([]), false, 'empty list is not cacheable');
assertEqual(cacheableRouteList(undefined), false, 'missing list is not cacheable');
assertEqual(cacheableRouteList(null), false, 'null list is not cacheable');

assertEqual(
	showRouteLoadSkeleton(true, false),
	true,
	'skeleton only when loading with no list'
);
assertEqual(
	showRouteLoadSkeleton(true, true),
	false,
	'cached or live list skips skeleton'
);
assertEqual(
	showRouteLoadError(true, true),
	false,
	'error does not wipe a displayed list'
);
assertEqual(
	showRouteLoadError(true, false),
	true,
	'error shows when nothing is displayed'
);

console.log('homepage-routes.check ok');
