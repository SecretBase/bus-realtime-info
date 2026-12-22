<script lang="ts">
	import { getETA } from '$lib/api/ctb';
	import type { ETA } from '$lib/api/ctb/types';
	import { getETA as getKmbETA } from '$lib/api/kmb';
	import { REFETCH_EVERY_TEN_SECONDS } from '$lib/constants';
	import * as m from '$lib/paraglide/messages.js';
	import { isCtb } from '$lib/utils/company';
	import {
		formatEtaMinutes,
		isArrivalMoreThanOneMinuteAway,
		sortEta
	} from '$lib/utils/eta';
	import { getDestination } from '$lib/utils/localized';
	import {
		SEARCH_ROUTE_LIMIT,
		type IndexedStop,
		type StopRouteRef
	} from '$lib/utils/stop-index';
	import { createQuery } from '@tanstack/svelte-query';

	const { stop } = $props<{ stop: IndexedStop }>();

	const shown = $derived(stop.routes.slice(0, SEARCH_ROUTE_LIMIT));
	const extra = $derived(stop.routes.length - shown.length);

	const etaQuery = $derived(
		createQuery({
			queryKey: [
				'nearby-stop-eta',
				stop.companyId,
				stop.stop,
				shown
					.map((item: StopRouteRef) => `${item.route}:${item.direction}`)
					.join(',')
			],
			refetchInterval: REFETCH_EVERY_TEN_SECONDS,
			queryFn: async () => {
				if (isCtb(stop.companyId)) {
					const responses = await Promise.all(
						shown.map((item: StopRouteRef) =>
							getETA({
								companyId: 'CTB',
								stopId: stop.stop,
								route: item.route
							})
						)
					);
					return responses.flatMap((response) => response.data ?? []);
				}
				const response = await getKmbETA({ stop: stop.stop });
				return (response.data ?? []) as ETA[];
			}
		})
	);

	const sorted = $derived(sortEta($etaQuery.data) ?? []);

	function nextEta(item: StopRouteRef) {
		const dir = item.direction === 'inbound' ? 'I' : 'O';
		return sorted.find((eta) => eta.route === item.route && eta.dir === dir);
	}
</script>

{#if shown.length > 0}
	<div class="mt-1 grid gap-1">
		{#each shown as item (`${item.route}:${item.direction}`)}
			{@const eta = nextEta(item)}
			<div class="flex items-baseline justify-between gap-2">
				<span class="text-vesuvius-700 min-w-0 truncate text-sm">
					{m.route_to_dest({
						route: item.route,
						destination: getDestination(item)
					})}
				</span>
				{#if eta && eta.eta !== null}
					{#if isArrivalMoreThanOneMinuteAway(eta.etaDate)}
						<span
							class="text-vesuvius-900 shrink-0 text-sm font-medium tabular-nums"
						>
							{formatEtaMinutes(new Date(eta.eta).getTime())}
						</span>
					{:else}
						<span
							class="shrink-0 animate-pulse text-sm font-bold text-red-600"
							>{m.arriving_soon()}</span
						>
					{/if}
				{/if}
			</div>
		{/each}
		{#if extra > 0}
			<span class="text-vesuvius-600 text-sm">{m.more_routes({ count: extra })}</span>
		{/if}
	</div>
{/if}
