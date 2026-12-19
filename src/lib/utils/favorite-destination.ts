import type { Direction, OperatorId } from '$lib/api/ctb/types';

export type RouteEnds = {
	orig_tc: string;
	orig_en: string;
	dest_tc: string;
	dest_en: string;
};

/**
 * Destination fields for a saved favourite direction.
 * CTB route objects use orig as inbound dest and dest as outbound dest.
 * KMB route objects must already be fetched for `direction` (dest is that bound).
 */
export function favoriteDirectionDest(
	companyId: OperatorId,
	direction: Direction | undefined,
	route: RouteEnds | undefined
): { dest_tc: string; dest_en: string } | undefined {
	if (!direction || !route) return undefined;
	if (companyId.toUpperCase() === 'CTB' && direction === 'inbound') {
		return { dest_tc: route.orig_tc, dest_en: route.orig_en };
	}
	return { dest_tc: route.dest_tc, dest_en: route.dest_en };
}
