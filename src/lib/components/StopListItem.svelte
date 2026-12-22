<script lang="ts">
	import {
		getETA,
		getETAQueryKey,
		getStop,
		getStopQueryKey
	} from '$lib/api/ctb';

	import { getStop as getKMBStop, getETA as getKmbETA } from '$lib/api/kmb';

	import type { Direction, OperatorId } from '$lib/api/ctb/types';
	import { createQuery } from '@tanstack/svelte-query';
	import LoadingSkeleton from '$lib/components/LoadingSkeleton.svelte';
	import * as m from '$lib/paraglide/messages.js';
	import { localizeHref } from '$lib/paraglide/runtime';
	import {
		formatEtaMinutes,
		isArrivalMoreThanOneMinuteAway,
		sortEta
	} from '$lib/utils/eta';
	import { companyFromParam, isCtb } from '$lib/utils/company';
	import { matchesKmbServiceType } from '$lib/utils/kmb-service';
	import { getStopName } from '$lib/utils/localized';
	import { REFETCH_EVERY_TEN_SECONDS } from '$lib/constants';

	const {
		stopId,
		companyId,
		route,
		showRouteNumber = false,
		direction,
		maxEtas = 1,
		serviceType
	} = $props<{
		stopId: string;
		companyId: OperatorId;
		route: string;
		showRouteNumber?: boolean;
		direction?: Direction;
		maxEtas?: number;
		serviceType?: string;
	}>();

	const operatorId = $derived(companyFromParam(companyId));

	const stopQuery = $derived(
		createQuery({
			queryKey: [...getStopQueryKey({ stopId }), operatorId],
			queryFn: () =>
				isCtb(operatorId) ? getStop({ stopId }) : getKMBStop({ stop: stopId })
		})
	);

	const etaQuery = $derived(
		createQuery({
			queryKey: [
				...getETAQueryKey({
					companyId: operatorId,
					stopId,
					route
				}),
				direction ?? 'all',
				serviceType ?? 'all'
			],
			refetchInterval: REFETCH_EVERY_TEN_SECONDS,
			queryFn: async () => {
				if (isCtb(operatorId)) {
					const response = await getETA({
						companyId: operatorId,
						stopId,
						route
					});
					if (!direction) return response;
					const dir = direction === 'inbound' ? 'I' : 'O';
					return {
						...response,
						data: (response.data ?? []).filter((eta) => eta.dir === dir)
					};
				}

				const response = await getKmbETA({ stop: stopId });
				let data = response.data.filter(
					(eta: { route: string }) => eta.route === route
				);
				if (direction) {
					const dir = direction === 'inbound' ? 'I' : 'O';
					data = data.filter((eta: { dir: string }) => eta.dir === dir);
				}
				if (serviceType) {
					data = data.filter((eta: { service_type?: number | string }) =>
						matchesKmbServiceType(eta.service_type, serviceType)
					);
				}
				return { ...response, data };
			}
		})
	);

	const stopEtas = $derived(sortEta($etaQuery?.data?.data)?.slice(0, maxEtas));
</script>

{#if $etaQuery.isLoading || $stopQuery.isLoading}
	<LoadingSkeleton numberOfSkeletonBar={1} />
{:else if $etaQuery.isError || $stopQuery.isError}
	<p>{m.error_occurred()}</p>
{:else if $etaQuery.isSuccess && $stopQuery.isSuccess}
	<a
		href={localizeHref(
			`/${operatorId}/route/${route}/stop/${stopId}${
				direction
					? `?direction=${direction}${
							serviceType ? `&serviceType=${serviceType}` : ''
						}`
					: ''
			}`
		)}
		style:--tag={`stop-item-${stopId}`}
		class={`flex rounded-lg bg-white p-2.5 shadow-md hover:shadow-lg ${
			showRouteNumber ? 'justify-between' : 'justify-start gap-3'
		} box-border min-h-[3.25rem] items-center`}
	>
		<div class="shrink-0">
			<ul class="flex flex-nowrap gap-1">
				{#each stopEtas ?? [] as eta}
					<li class="shrink-0">
						{#if isArrivalMoreThanOneMinuteAway(eta.etaDate) && eta.eta !== null}
							<span
								class="bg-vesuvius-300 text-vesuvius-900 inline-block min-w-[4.5rem] rounded-full px-2.5 py-2 text-center text-base font-semibold tabular-nums"
							>
								{formatEtaMinutes(new Date(eta.eta).getTime())}
							</span>
						{:else if eta.eta !== null}
							<span
								class="bg-vesuvius-300 inline-block min-w-[4.5rem] rounded-full px-2.5 py-2 text-center text-base font-semibold"
							>
								<span class="animate-pulse font-bold text-red-600"
									>{m.arriving_soon()}</span
								>
							</span>
						{:else}
							<span
								class="bg-vesuvius-300 inline-block min-w-[4.5rem] rounded-full px-2.5 py-2 text-center text-base text-gray-600"
								>{m.no_service()}</span
							>
						{/if}
					</li>
				{:else}
					<li class="shrink-0">
						<span
							class="bg-vesuvius-300 inline-block min-w-[4.5rem] rounded-full px-2.5 py-2 text-center text-base text-gray-600"
							>{m.no_service()}</span
						>
					</li>
				{/each}
			</ul>
		</div>
		<div
			class={`${
				showRouteNumber ? 'text-center' : ''
			} min-w-0 flex-1 truncate`}
			style:--tag={`stop-title-${stopId}`}
		>
			{getStopName($stopQuery.data.data)}
		</div>
		{#if showRouteNumber}
			<div class="col-span-3 text-end">
				<span
					class="bg-vesuvius-300 inline-block min-w-[76px] rounded-full px-3 py-2 text-center"
				>
					{route}
				</span>
			</div>
		{/if}
	</a>
{/if}
