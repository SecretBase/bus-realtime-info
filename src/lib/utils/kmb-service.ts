import type { Direction } from '$lib/api/ctb/types';
import type { Route as KmbRoute } from '$lib/api/kmb/types';

export function kmbBound(direction: Direction): 'I' | 'O' {
	return direction === 'inbound' ? 'I' : 'O';
}

export function parseKmbServiceType(value: string | null | undefined): string {
	if (value && /^\d+$/.test(value)) return value;
	return '1';
}

export function kmbServicesFor(
	routes: KmbRoute[] | undefined,
	route: string,
	direction: Direction
): KmbRoute[] {
	const bound = kmbBound(direction);
	return (routes ?? [])
		.filter((item) => item.route === route && item.bound === bound)
		.sort(
			(a, b) => Number(a.service_type) - Number(b.service_type)
		);
}

export function resolveKmbServiceType(
	urlValue: string | null,
	available: string[]
): string {
	const parsed = parseKmbServiceType(urlValue);
	if (available.length === 0) return parsed;
	if (available.includes(parsed)) return parsed;
	return available.includes('1') ? '1' : (available[0] ?? '1');
}

export function matchesKmbServiceType(
	etaServiceType: number | string | undefined,
	serviceType: string
) {
	return String(etaServiceType) === String(serviceType);
}
