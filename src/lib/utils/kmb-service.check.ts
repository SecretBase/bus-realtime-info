import type { Route as KmbRoute } from '$lib/api/kmb/types';
import {
	kmbBound,
	kmbServicesFor,
	matchesKmbServiceType,
	parseKmbServiceType,
	resolveKmbServiceType
} from './kmb-service';

function assertEqual(actual: unknown, expected: unknown, label: string) {
	if (JSON.stringify(actual) !== JSON.stringify(expected)) {
		throw new Error(
			`${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`
		);
	}
}

assertEqual(kmbBound('inbound'), 'I', 'inbound bound');
assertEqual(kmbBound('outbound'), 'O', 'outbound bound');
assertEqual(parseKmbServiceType(null), '1', 'default service');
assertEqual(parseKmbServiceType('3'), '3', 'numeric service');
assertEqual(parseKmbServiceType('nope'), '1', 'junk service');

const routes = [
	{
		route: '68X',
		bound: 'O',
		service_type: '1',
		orig_tc: '洪水橋(洪福邨)',
		orig_en: 'A',
		dest_tc: '旺角(柏景灣)',
		dest_en: 'B'
	},
	{
		route: '68X',
		bound: 'O',
		service_type: '3',
		orig_tc: '元朗(西)',
		orig_en: 'C',
		dest_tc: '旺角(柏景灣)',
		dest_en: 'B'
	},
	{
		route: '68X',
		bound: 'I',
		service_type: '1',
		orig_tc: '旺角(柏景灣)',
		orig_en: 'B',
		dest_tc: '洪水橋(洪福邨)',
		dest_en: 'A'
	},
	{
		route: '69M',
		bound: 'O',
		service_type: '1',
		orig_tc: '葵芳站',
		orig_en: 'K',
		dest_tc: '天水圍市中心',
		dest_en: 'T'
	}
] as KmbRoute[];

assertEqual(
	kmbServicesFor(routes, '68X', 'outbound').map((item) => item.service_type),
	['1', '3'],
	'68X outbound specials stay separate'
);
assertEqual(
	kmbServicesFor(routes, '69M', 'outbound').map((item) => item.service_type),
	['1'],
	'69M only normal service'
);
assertEqual(
	kmbServicesFor(routes, '68X', 'inbound').map((item) => item.orig_tc),
	['旺角(柏景灣)'],
	'68X inbound has no extra service'
);
assertEqual(
	resolveKmbServiceType('3', ['1', '3']),
	'3',
	'keep requested special'
);
assertEqual(
	resolveKmbServiceType('9', ['1', '3']),
	'1',
	'unknown special falls back to 1'
);
assertEqual(matchesKmbServiceType(2, '2'), true, 'eta number vs string');
assertEqual(matchesKmbServiceType(1, '2'), false, 'wrong service');

console.log('kmb-service.check ok');
