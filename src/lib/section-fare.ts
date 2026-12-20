export type SectionFareEntry = {
	s: string[];
	n: string[];
	e: string[];
	p: (number | null)[];
};

export type SectionFareIndex = Record<string, SectionFareEntry>;

export const getSectionFareIndexQueryKey = () =>
	['section-fare-index'] as const;

export async function getSectionFareIndex(): Promise<SectionFareIndex> {
	const response = await fetch('/bus-section-fares.json');
	if (!response.ok) {
		throw new Error('Unable to load section fares');
	}
	return response.json();
}

export function sectionFareKey(
	companyId: string,
	route: string,
	direction: string
) {
	return `${companyId.toUpperCase()}:${route.toUpperCase()}:${direction}`;
}

export function packedPairIndex(on: number, off: number, n: number) {
	return (on * (2 * n - on - 1)) / 2 + (off - on - 1);
}

export function lookupSectionFare(
	entry: SectionFareEntry | undefined,
	fromStop: string,
	toStop: string
) {
	if (!entry || fromStop === toStop) return;
	const on = entry.s.indexOf(fromStop);
	const off = entry.s.indexOf(toStop);
	if (on < 0 || off < 0 || off <= on) return;
	const price = entry.p[packedPairIndex(on, off, entry.s.length)];
	return price == null ? undefined : price;
}
