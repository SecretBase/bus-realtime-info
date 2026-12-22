import {
	hkCalendarParts,
	parse1823HolidayDates,
	serviceDayKind
} from './holidays';

function assertEqual(actual: unknown, expected: unknown, label: string) {
	if (JSON.stringify(actual) !== JSON.stringify(expected)) {
		throw new Error(
			`${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`
		);
	}
}

assertEqual(
	hkCalendarParts(new Date('2026-12-22T00:00:00Z')).iso,
	'2026-12-22',
	'HK date from UTC midnight'
);
assertEqual(
	serviceDayKind(new Date('2026-12-22T04:00:00Z')),
	'weekday',
	'Tue 22 Dec 2026 is weekday'
);
assertEqual(
	serviceDayKind(new Date('2026-12-26T04:00:00Z')),
	'saturday',
	'Sat 26 Dec 2026'
);
assertEqual(
	serviceDayKind(new Date('2026-12-27T04:00:00Z')),
	'sunday',
	'Sun 27 Dec 2026'
);
assertEqual(
	serviceDayKind(new Date('2026-12-25T04:00:00Z'), ['2026-12-25']),
	'sunday',
	'Christmas public holiday follows Sunday'
);
assertEqual(
	serviceDayKind(new Date('2026-12-22T04:00:00Z'), ['2026-12-25']),
	'weekday',
	'non-holiday weekday stays weekday'
);

const parsed = parse1823HolidayDates({
	vcalendar: [
		{
			vevent: [
				{ dtstart: ['20251225', { value: 'DATE' }] },
				{ dtstart: ['20260101'] },
				{ dtstart: 'bad' }
			]
		}
	]
});
assertEqual(parsed, ['2025-12-25', '2026-01-01'], '1823 dtstart dates');

console.log('holidays.check ok');
