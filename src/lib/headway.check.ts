import { formatClock, headwayKey, lookupHeadway } from './headway';

function assertEqual(actual: unknown, expected: unknown, label: string) {
	if (actual !== expected) {
		throw new Error(`${label}: expected ${expected}, got ${actual}`);
	}
}

assertEqual(formatClock('05:10:00'), '05:10', 'strip seconds');
assertEqual(formatClock('24:45:00'), '24:45', 'keep 24:45');
assertEqual(headwayKey('kmb', '69M', 'inbound'), 'KMB:69M:inbound', 'key');

const index = {
	'KMB:69M:inbound': {
		weekday: { start: '05:10:00', end: '23:55:00', headwayMin: 6, headwayMax: 30 }
	}
};
assertEqual(
	lookupHeadway(index, 'KMB', '69M', 'inbound')?.weekday?.start,
	'05:10:00',
	'69M inbound weekday'
);
assertEqual(
	lookupHeadway(index, 'KMB', '69M', 'outbound')?.weekday,
	undefined,
	'missing direction is unavailable'
);

console.log('headway.check ok');
