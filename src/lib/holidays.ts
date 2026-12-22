export type ServiceDayKind = 'weekday' | 'saturday' | 'sunday';

const HK_OFFSET_MS = 8 * 60 * 60 * 1000;

export const getHkHolidaysQueryKey = () => ['hk-public-holidays'] as const;

export function hkCalendarParts(now = new Date()) {
	const hk = new Date(now.getTime() + HK_OFFSET_MS);
	const iso = hk.toISOString().slice(0, 10);
	return {
		iso,
		weekday: hk.getUTCDay()
	};
}

export function parse1823HolidayDates(payload: unknown): string[] {
	if (!payload || typeof payload !== 'object') return [];
	const calendar = (payload as { vcalendar?: { vevent?: unknown[] }[] })
		.vcalendar?.[0]?.vevent;
	if (!Array.isArray(calendar)) return [];
	const dates: string[] = [];
	for (const event of calendar) {
		if (!event || typeof event !== 'object') continue;
		const start = (event as { dtstart?: unknown }).dtstart;
		const raw = Array.isArray(start) ? start[0] : start;
		if (typeof raw !== 'string' || !/^\d{8}$/.test(raw)) continue;
		dates.push(`${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}`);
	}
	return dates;
}

export async function getHkPublicHolidays(): Promise<string[]> {
	const response = await fetch('/api/holidays');
	if (!response.ok) {
		throw new Error('Unable to load public holidays');
	}
	return parse1823HolidayDates(await response.json());
}

export function serviceDayKind(
	now = new Date(),
	holidays?: Iterable<string> | null
): ServiceDayKind {
	const { iso, weekday } = hkCalendarParts(now);
	if (holidays) {
		const set =
			holidays instanceof Set ? holidays : new Set(holidays);
		if (set.has(iso)) return 'sunday';
	}
	if (weekday === 0) return 'sunday';
	if (weekday === 6) return 'saturday';
	return 'weekday';
}
