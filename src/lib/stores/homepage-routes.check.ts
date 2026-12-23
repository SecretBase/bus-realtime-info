import {
	cacheableRouteList,
	HOMEPAGE_CTB_SNAPSHOT_URL,
	HOMEPAGE_KMB_SNAPSHOT_URL,
	isCachedHomepageRoute,
	kmbInboundSnapshot,
	parseCachedRoutes,
	parseCtbRoutesFromTdXml,
	pickSuccessfulRoutes,
	resolveCtbSnapshot,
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
assertEqual(
	pickSuccessfulRoutes([], null, [sample]),
	[sample],
	'committed snapshot used when live and cache are empty'
);
assertEqual(
	pickSuccessfulRoutes([], [sample], [{ ...sample, route: '969' }]),
	[sample],
	'last successful cache still beats snapshot'
);
assertEqual(
	HOMEPAGE_CTB_SNAPSHOT_URL,
	'https://raw.githubusercontent.com/SecretBase/bus-realtime-info/master/data/ctb-routes.json',
	'Citybus snapshot is fetched from GitHub raw'
);
assertEqual(
	HOMEPAGE_KMB_SNAPSHOT_URL,
	'https://raw.githubusercontent.com/SecretBase/bus-realtime-info/master/data/kmb-routes.json',
	'KMB snapshot is fetched from GitHub raw'
);

const tdXml = `
<ROUTE>
<COMPANY_CODE>KMB</COMPANY_CODE>
<ROUTE_NAMEE>1</ROUTE_NAMEE>
<LOC_START_NAMEC>尖沙咀碼頭</LOC_START_NAMEC>
<LOC_START_NAMEE>Star Ferry</LOC_START_NAMEE>
<LOC_END_NAMEC>竹園邨</LOC_END_NAMEC>
<LOC_END_NAMEE>Chuk Yuen Estate</LOC_END_NAMEE>
<SERVICE_MODE>R</SERVICE_MODE>
<SPECIAL_TYPE>0</SPECIAL_TYPE>
<ROUTE_ID>1</ROUTE_ID>
</ROUTE>
<ROUTE>
<COMPANY_CODE>CTB</COMPANY_CODE>
<ROUTE_NAMEE>969</ROUTE_NAMEE>
<LOC_START_NAMEC>天水圍市中心</LOC_START_NAMEC>
<LOC_START_NAMEE>Tin Shui Wai Town Centre</LOC_START_NAMEE>
<LOC_END_NAMEC>銅鑼灣 (摩頓台)</LOC_END_NAMEC>
<LOC_END_NAMEE>Causeway Bay (Moreton Terrace)</LOC_END_NAMEE>
<SERVICE_MODE>T</SERVICE_MODE>
<SPECIAL_TYPE>1</SPECIAL_TYPE>
<ROUTE_ID>1796</ROUTE_ID>
</ROUTE>
<ROUTE>
<COMPANY_CODE>CTB</COMPANY_CODE>
<ROUTE_NAMEE>969</ROUTE_NAMEE>
<LOC_START_NAMEC>天恩邨</LOC_START_NAMEC>
<LOC_START_NAMEE>Tin Yan Estate</LOC_START_NAMEE>
<LOC_END_NAMEC>銅鑼灣(摩頓台)</LOC_END_NAMEC>
<LOC_END_NAMEE>Causeway Bay (Moreton Terrace)</LOC_END_NAMEE>
<SERVICE_MODE>T</SERVICE_MODE>
<SPECIAL_TYPE>1</SPECIAL_TYPE>
<ROUTE_ID>1000054</ROUTE_ID>
</ROUTE>
`;

const xmlCtb = parseCtbRoutesFromTdXml(tdXml);
assertEqual(xmlCtb.length, 1, 'td xml keeps one row per Citybus route');
assertEqual(xmlCtb[0]?.route, '969', 'td xml includes 969');
assertEqual(xmlCtb[0]?.co, 'CTB', 'td xml keeps company');
assertEqual(xmlCtb[0]?.orig_tc, '天水圍市中心', 'td xml keeps chinese origin');
assertEqual(
	xmlCtb[0]?.dest_en,
	'Causeway Bay (Moreton Terrace)',
	'td xml keeps english destination'
);

assertEqual(
	resolveCtbSnapshot([sample], tdXml)?.[0]?.route,
	'1',
	'live Citybus list wins over td xml'
);
assertEqual(
	resolveCtbSnapshot(undefined, tdXml)?.[0]?.route,
	'969',
	'403/missing live falls back to td xml'
);
assertEqual(
	resolveCtbSnapshot([], tdXml)?.[0]?.route,
	'969',
	'empty live Citybus list falls back to td xml'
);
assertEqual(
	resolveCtbSnapshot([], '<ROUTE></ROUTE>'),
	null,
	'empty live and empty xml is not a successful list'
);
assertEqual(
	cacheableRouteList(resolveCtbSnapshot([], '<ROUTE></ROUTE>')),
	false,
	'failed Citybus snapshot must not overwrite a previous file'
);

assertEqual(
	kmbInboundSnapshot([
		{ ...sample, route: '1A', bound: 'O', co: 'KMB' },
		{ ...sample, route: '1A', bound: 'I', co: 'KMB' }
	])?.map((route) => route.bound),
	['I'],
	'kmb snapshot keeps inbound only'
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
