import {
	boundToDirection,
	buildKmbIndexedStops,
	expandCtbStops,
	expandKmbStops,
	getCtbIndexedStop,
	stopMatchesQuery,
	routesForQuery,
	stopSearchRank,
	type CtbStopIndexFile
} from './stop-index';

function assertEqual(actual: unknown, expected: unknown, label: string) {
	if (JSON.stringify(actual) !== JSON.stringify(expected)) {
		throw new Error(
			`${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`
		);
	}
}

assertEqual(boundToDirection('I'), 'inbound', 'I → inbound');
assertEqual(boundToDirection('O'), 'outbound', 'O → outbound');

const file: CtbStopIndexFile = {
	routes: {
		'969': {
			I: ['天水圍市中心', 'Tin Shui Wai Town Centre'],
			O: ['銅鑼灣 (摩頓台)', 'Causeway Bay (Moreton Terrace)']
		}
	},
	stops: {
		'001991': {
			t: '天瑞邨, 天瑞路',
			e: 'Tin Shui Estate, Tin Shui Road',
			a: 22.45639,
			o: 113.99943,
			r: [['969', 'O']]
		},
		'001994': {
			t: '天瑞邨, 天瑞路',
			e: 'Tin Shui Estate, Tin Shui Road',
			a: 22.45675,
			o: 113.99904,
			r: [['969', 'I']]
		}
	}
};

const ctb = expandCtbStops(file);
const outbound = ctb.find((stop) => stop.stop === '001991');
const inbound = ctb.find((stop) => stop.stop === '001994');

assertEqual(outbound?.companyId, 'CTB', 'Citybus company');
assertEqual(outbound?.name_tc, '天瑞邨, 天瑞路', '001991 name');
assertEqual(outbound?.routes[0]?.route, '969', '001991 has 969');
assertEqual(outbound?.routes[0]?.direction, 'outbound', '001991 outbound');
assertEqual(outbound?.routes[0]?.dest_tc, '銅鑼灣 (摩頓台)', '001991 dest');
assertEqual(inbound?.routes[0]?.direction, 'inbound', '001994 inbound');
assertEqual(inbound?.routes[0]?.dest_tc, '天水圍市中心', '001994 dest');
assertEqual(stopMatchesQuery(outbound!, '天瑞'), true, 'search 天瑞 matches');
assertEqual(stopMatchesQuery(outbound!, 'tin shui'), true, 'en search matches');
assertEqual(stopMatchesQuery(outbound!, '969'), true, 'search 969 matches stop');
assertEqual(stopMatchesQuery(outbound!, '69M'), false, '969 stop is not 69M');
assertEqual(stopMatchesQuery(outbound!, '88'), false, 'unrelated route does not match');
assertEqual(
	getCtbIndexedStop(file, '001991')?.routes[0]?.dest_tc,
	'銅鑼灣 (摩頓台)',
	'lookup one Citybus stop from index'
);

const kmb = buildKmbIndexedStops(
	[
		{
			stop: '6DD025C559ABD59D',
			name_tc: '天瑞總站',
			name_en: 'TIN SHUI BUS TERMINUS',
			lat: 22.455359,
			long: 113.998857
		},
		{
			stop: 'C052B4D46E1F48EA',
			name_tc: '天瑞邨',
			name_en: 'TIN SHUI ESTATE',
			lat: 22.456,
			long: 113.999
		}
	],
	[
		{ route: '69M', bound: 'I', stop: '6DD025C559ABD59D' },
		{ route: '69M', bound: 'O', stop: 'C052B4D46E1F48EA' },
		{ route: '69M', bound: 'O', stop: 'C052B4D46E1F48EA' }
	],
	[
		{
			route: '69M',
			bound: 'I',
			service_type: '1',
			dest_tc: '葵芳站',
			dest_en: 'KWAI FONG STATION'
		},
		{
			route: '69M',
			bound: 'O',
			service_type: '1',
			dest_tc: '天水圍市中心',
			dest_en: 'TIN SHUI WAI TOWN CENTRE'
		}
	]
);

const terminus = kmb.find((stop) => stop.stop === '6DD025C559ABD59D');
const estate = kmb.find((stop) => stop.stop === 'C052B4D46E1F48EA');
assertEqual(terminus?.routes.map((r) => `${r.route}:${r.direction}:${r.dest_tc}`), [
	'69M:inbound:葵芳站'
], 'KMB terminus 69M inbound');
assertEqual(estate?.routes.map((r) => `${r.route}:${r.direction}:${r.dest_tc}`), [
	'69M:outbound:天水圍市中心'
], 'KMB 天瑞邨 69M towards 天水圍市中心');
assertEqual(estate?.routes.length, 1, 'duplicate service types collapsed');
assertEqual(stopMatchesQuery(estate!, '69M'), true, 'search 69M matches KMB stop');
assertEqual(stopMatchesQuery(estate!, '69m'), true, 'route search is case-insensitive');
assertEqual(stopMatchesQuery(estate!, '969'), false, '69M stop is not 969');
assertEqual(
	routesForQuery(estate!, '69M')[0]?.route,
	'69M',
	'matched route is listed first'
);
assertEqual(stopSearchRank(estate!, '69M'), 0, 'route match ranks first');
assertEqual(stopSearchRank(estate!, '天瑞'), 1, 'name match ranks after route');
assertEqual(stopSearchRank(estate!, estate!.stop), 2, 'id-only match ranks last');
assertEqual(
	stopMatchesQuery(
		{
			...estate!,
			stop: 'C052B4D46E1F4969'
		},
		'969'
	),
	false,
	'hex stop id containing 969 is not a 969 route match'
);

const kmbFile: CtbStopIndexFile = {
	routes: {
		'69M': {
			O: ['天水圍市中心', 'TIN SHUI WAI TOWN CENTRE']
		}
	},
	stops: {
		C052B4D46E1F48EA: {
			t: '天瑞邨',
			e: 'TIN SHUI ESTATE',
			a: 22.456,
			o: 113.999,
			r: [['69M', 'O']]
		}
	}
};
const fromFile = expandKmbStops(kmbFile);
assertEqual(fromFile[0]?.companyId, 'KMB', 'expand KMB company');
assertEqual(fromFile[0]?.routes[0]?.dest_tc, '天水圍市中心', 'KMB label dest');

console.log('stop-index.check ok');
