import type { OperatorId } from '$lib/api/ctb/types';
import * as m from '$lib/paraglide/messages.js';

export function normalizeCompanyId(
	value: string | undefined | null
): OperatorId | undefined {
	if (!value) return undefined;
	const id = value.toUpperCase();
	if (id === 'KMB' || id === 'CTB') return id;
	return undefined;
}

export function companyFromParam(
	value: string | undefined | null
): OperatorId {
	return normalizeCompanyId(value) ?? 'KMB';
}

export function isCtb(companyId: string | undefined | null): boolean {
	return normalizeCompanyId(companyId) === 'CTB';
}

export function isKmb(companyId: string | undefined | null): boolean {
	return normalizeCompanyId(companyId) === 'KMB';
}

export function isCtbStopId(stopId: string): boolean {
	return /^\d+$/.test(stopId);
}

export function companyFromStopId(stopId: string): OperatorId {
	return isCtbStopId(stopId) ? 'CTB' : 'KMB';
}

export function getCompanyName(companyId: OperatorId | 'NWFB' | string) {
	const id = companyId.toUpperCase();
	if (id === 'KMB') return m.company_kmb();
	if (id === 'NWFB') return m.company_nwfb();
	return m.company_ctb();
}
