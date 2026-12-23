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
	<div class="mt-1.5 grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-2 gap-y-0.5">
		{#each shown as item (`${item.route}:${item.direction}`)}
			{@const eta = nextEta(item)}
			<span class="text-vesuvius-800 pt-0.5 text-sm tabular-nums"
				>{item.route}</span
			>
			<span class="text-vesuvius-600 min-w-0 truncate pt-0.5 text-sm"
				>{getDestination(item)}</span
			>
			<span
				class="min-w-[4.75rem] text-end text-base font-semibold tabular-nums {eta &&
				eta.eta !== null &&
				!isArrivalMoreThanOneMinuteAway(eta.etaDate)
					? 'animate-pulse font-bold text-red-600'
					: 'text-vesuvius-900'}"
			>
				{#if eta && eta.eta !== null}
					{isArrivalMoreThanOneMinuteAway(eta.etaDate)
						? formatEtaMinutes(new Date(eta.eta).getTime())
						: m.arriving_soon()}
				{/if}
			</span>
		{/each}
		{#if extra > 0}
			<span class="text-vesuvius-500 col-span-3 text-sm"
				>{m.more_routes({ count: extra })}</span
			>
		{/if}
	</div>
{/if}
