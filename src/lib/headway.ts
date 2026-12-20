export type HeadwayPeriod = {
	start: string;
	end: string;
	headwayMin: number;
	headwayMax: number;
};

export type HeadwayDays = {
	weekday?: HeadwayPeriod;
	saturday?: HeadwayPeriod;
	sunday?: HeadwayPeriod;
};

export type HeadwayIndex = Record<string, HeadwayDays>;

export const getHeadwayIndexQueryKey = () => ['headway-index'] as const;

export async function getHeadwayIndex(): Promise<HeadwayIndex> {
	const response = await fetch('/headway.json');
	if (!response.ok) {
		throw new Error('Unable to load service hours');
	}
	return response.json();
}

export function headwayKey(
	companyId: string,
	route: string,
	direction: string
) {
	return `${companyId.toUpperCase()}:${route.toUpperCase()}:${direction}`;
}

export function lookupHeadway(
	index: HeadwayIndex | undefined,
	companyId: string,
	route: string,
	direction: string
) {
	return index?.[headwayKey(companyId, route, direction)];
}

export function formatClock(value: string) {
	return value.slice(0, 5);
}
