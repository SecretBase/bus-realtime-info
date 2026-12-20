export type TrafficIncident = {
	id: string;
	headingCn: string;
	headingEn: string;
	detailCn: string;
	detailEn: string;
	contentCn: string;
	contentEn: string;
	statusCn: string;
	statusEn: string;
	announced: string;
	haystack: string;
};

export type RoutePlacesIndex = Record<string, string[]>;

export const getTrafficNewsQueryKey = () => ['traffic-news'] as const;
export const getRoutePlacesQueryKey = () => ['route-places'] as const;

export async function getTrafficNews(): Promise<TrafficIncident[]> {
	const response = await fetch('/api/traffic-news');
	if (!response.ok) {
		throw new Error('Unable to load traffic news');
	}
	return parseTrafficNewsXml(await response.text());
}

export async function getRoutePlaces(): Promise<RoutePlacesIndex> {
	const response = await fetch('/route-places.json');
	if (!response.ok) {
		throw new Error('Unable to load route places');
	}
	return response.json();
}

function xmlField(block: string, tag: string) {
	return (
		block.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`))?.[1]?.trim() ?? ''
	);
}

export function parseTrafficNewsXml(xml: string): TrafficIncident[] {
	const incidents: TrafficIncident[] = [];
	for (const match of xml.matchAll(/<message>([\s\S]*?)<\/message>/g)) {
		const block = match[1] ?? '';
		const headingCn = xmlField(block, 'INCIDENT_HEADING_CN');
		const headingEn = xmlField(block, 'INCIDENT_HEADING_EN');
		const detailCn = xmlField(block, 'INCIDENT_DETAIL_CN');
		const detailEn = xmlField(block, 'INCIDENT_DETAIL_EN');
		const contentCn = xmlField(block, 'CONTENT_CN');
		const contentEn = xmlField(block, 'CONTENT_EN');
		const haystack = [
			headingCn,
			headingEn,
			detailCn,
			detailEn,
			xmlField(block, 'LOCATION_CN'),
			xmlField(block, 'LOCATION_EN'),
			xmlField(block, 'DISTRICT_CN'),
			xmlField(block, 'DISTRICT_EN'),
			xmlField(block, 'NEAR_LANDMARK_CN'),
			xmlField(block, 'NEAR_LANDMARK_EN'),
			xmlField(block, 'BETWEEN_LANDMARK_CN'),
			xmlField(block, 'BETWEEN_LANDMARK_EN'),
			contentCn,
			contentEn
		]
			.join('\n')
			.toUpperCase();
		incidents.push({
			id: xmlField(block, 'INCIDENT_NUMBER') || xmlField(block, 'ID'),
			headingCn,
			headingEn,
			detailCn,
			detailEn,
			contentCn,
			contentEn,
			statusCn: xmlField(block, 'INCIDENT_STATUS_CN'),
			statusEn: xmlField(block, 'INCIDENT_STATUS_EN'),
			announced: xmlField(block, 'ANNOUNCEMENT_DATE'),
			haystack
		});
	}
	return incidents;
}

export function placesKey(
	companyId: string,
	route: string,
	direction: string
) {
	return `${companyId.toUpperCase()}:${route.toUpperCase()}:${direction}`;
}

export function incidentMatchesRoute(
	incident: TrafficIncident,
	route: string,
	places: string[]
) {
	const haystack = incident.haystack;
	const routeKey = route.trim().toUpperCase();
	if (routeKey && haystack.includes(routeKey)) return true;
	return places.some(
		(place) => place.length >= 2 && haystack.includes(place.toUpperCase())
	);
}

export function relatedTrafficNews(
	incidents: TrafficIncident[] | undefined,
	route: string,
	places: string[]
) {
	if (!incidents) return [];
	return incidents.filter((incident) =>
		incidentMatchesRoute(incident, route, places)
	);
}

const GENERIC_PLACE = new Set([
	'中心',
	'公園',
	'大廈',
	'巴士',
	'轉乘',
	'香港',
	'方向',
	'總站',
	'車站',
	'路',
	'道',
	'街'
]);

export function tokensFromPlaceName(name: string) {
	const parts = name
		.split(/[,，\-–—/()（）]/)
		.map((part) => part.trim())
		.filter(Boolean);
	const tokens = new Set<string>();
	for (const part of parts) {
		if (part.length >= 2) tokens.add(part);
		const stripped = part
			.replace(/巴士轉乘站|巴士總站|輕鐵|總站|車站/g, '')
			.replace(/[站邨苑樓]$/, '');
		if (stripped.length >= 2 && !GENERIC_PLACE.has(stripped)) {
			tokens.add(stripped);
		}
		if (part.endsWith('市中心') && part.length > 3) {
			tokens.add(part.slice(0, -3));
		}
	}
	return [...tokens];
}
