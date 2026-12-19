import { resolveRouteDirection, routeDirectionKey } from './route-direction';

function assertEqual(actual: unknown, expected: unknown, label: string) {
	if (actual !== expected) {
		throw new Error(`${label}: expected ${expected}, got ${actual}`);
	}
}

assertEqual(
	resolveRouteDirection('inbound', 'outbound'),
	'inbound',
	'URL wins over saved'
);
assertEqual(
	resolveRouteDirection('outbound', 'inbound'),
	'outbound',
	'URL outbound wins'
);
assertEqual(
	resolveRouteDirection(null, 'outbound'),
	'outbound',
	'saved used when URL has no direction'
);
assertEqual(
	resolveRouteDirection(null, undefined),
	'inbound',
	'default inbound when never chosen'
);
assertEqual(
	resolveRouteDirection('sideways', 'outbound'),
	'outbound',
	'invalid URL direction falls back to saved'
);
assertEqual(
	routeDirectionKey('ctb', '969'),
	'CTB:969',
	'key normalizes company and route'
);

console.log('route-direction.check ok');
