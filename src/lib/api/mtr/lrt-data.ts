import { pickLocalizedText } from '$lib/utils/localized';

export type LrtStation = {
	id: string;
	code: string;
	tc: string;
	en: string;
	lat?: number;
	long?: number;
};

export const LRT_LINE_COLOR = '#D4A017';

export function getLrtStationName(station: LrtStation | undefined) {
	if (!station) return '';
	return pickLocalizedText(station.tc, station.en);
}

export function findLrtStation(stations: LrtStation[], id: string) {
	return stations.find((station) => station.id === id);
}

export function lrtStationMatches(station: LrtStation, query: string) {
	const trimmed = query.trim();
	if (!trimmed) return true;
	const lower = trimmed.toLowerCase();
	return (
		station.tc.includes(trimmed) ||
		station.en.toLowerCase().includes(lower) ||
		station.code.toLowerCase().includes(lower) ||
		station.id === trimmed
	);
}
