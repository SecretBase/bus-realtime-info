<script lang="ts">
	import { getCtbStopIndex, getCtbStopIndexQueryKey, getETA, getStop } from '$lib/api/ctb';
	import type { ETA } from '$lib/api/ctb/types';
	import { getETA as getKmbETA, getStop as getKmbStop } from '$lib/api/kmb';
	import CompanyBadge from '$lib/components/CompanyBadge.svelte';
	import LoadingSkeleton from '$lib/components/LoadingSkeleton.svelte';
	import { REFETCH_EVERY_TEN_SECONDS } from '$lib/constants';
	import * as m from '$lib/paraglide/messages.js';
	import { getLocale, localizeHref } from '$lib/paraglide/runtime';
	import { companyFromStopId, isCtb } from '$lib/utils/company';
	import {
		formatEtaMinutes,
		isArrivalMoreThanOneMinuteAway,
		sortEta
	} from '$lib/utils/eta';
	import { getDestination, getStopName } from '$lib/utils/localized';
	import { boundToDirection, getCtbIndexedStop } from '$lib/utils/stop-index';
	import { createQuery } from '@tanstack/svelte-query';
	import { page } from '$app/stores';

	const stopId = $derived($page.params.stopId ?? '');
	const companyId = $derived(companyFromStopId(stopId));
	const ctbStop = $derived(isCtb(companyId));

	const stopQuery = $derived(
		createQuery({
			queryKey: ['stop', companyId, stopId],
			queryFn: () =>
				ctbStop ? getStop({ stopId }) : getKmbStop({ stop: stopId })
		})
	);

	const ctbIndexQuery = $derived(
		createQuery({
			enabled: ctbStop,
			staleTime: Infinity,
			queryKey: getCtbStopIndexQueryKey(),
			queryFn: () => getCtbStopIndex()
		})
	);

	const indexedCtbStop = $derived(
		getCtbIndexedStop($ctbIndexQuery.data, stopId)
	);
	const ctbRoutes = $derived(indexedCtbStop?.routes ?? []);

	const etaQuery = $derived(
		createQuery({
			queryKey: ['stop-eta', companyId, stopId, ctbRoutes.map((r) => r.route).join(',')],
			refetchInterval: REFETCH_EVERY_TEN_SECONDS,
			enabled: !ctbStop || ctbRoutes.length > 0 || $ctbIndexQuery.isSuccess,
			queryFn: async () => {
				if (!ctbStop) {
					return getKmbETA({ stop: stopId });
				}
				const responses = await Promise.all(
					ctbRoutes.map((item) =>
						getETA({
							companyId: 'CTB',
							stopId,
							route: item.route
						})
					)
				);
				return {
					data: responses.flatMap((response) => response.data ?? [])
				};
			}
		})
	);

	const routeGroups = $derived.by(() => {
		const sorted = sortEta(($etaQuery.data?.data ?? []) as ETA[]) ?? [];
		const grouped = new Map<string, (ETA & { etaDate: Date })[]>();

		for (const eta of sorted) {
			const key = `${eta.route}-${eta.dir}`;
			const existing = grouped.get(key);
			if (existing) existing.push(eta);
			else grouped.set(key, [eta]);
		}

		if (ctbStop) {
			for (const item of ctbRoutes) {
				const dir = item.direction === 'inbound' ? 'I' : 'O';
				const key = `${item.route}-${dir}`;
				if (!grouped.has(key)) grouped.set(key, []);
			}
		}

		return [...grouped.entries()]
			.map(([key, etas]) => {
				const [route, dir] = key.split('-');
				const indexed = ctbRoutes.find(
					(item) =>
						item.route === route &&
						(item.direction === 'inbound' ? 'I' : 'O') === dir
				);
				const sample = etas[0];
				return {
					route,
					direction: boundToDirection(dir),
					destination:
						sample ? getDestination(sample) : indexed
							? getDestination(indexed)
							: '',
					etas
				};
			})
			.sort((a, b) =>
				a.route.localeCompare(b.route, getLocale() === 'en' ? 'en' : 'zh-HK')
			);
	});

	const liveStop = $derived($stopQuery.data?.data as { name_tc?: string; name_en?: string } | undefined);
	const stopName = $derived(
		liveStop?.name_tc
			? getStopName({ name_tc: liveStop.name_tc, name_en: liveStop.name_en ?? '' })
			: indexedCtbStop
				? getStopName(indexedCtbStop)
				: m.default_stop_name()
	);
</script>

<svelte:head>
	<title>
		{m.page_title_stop_routes({
			stop: stopName
		})}
	</title>
</svelte:head>

<div
	class="grid-flow-cols routes-filter-grid grid h-full w-full max-w-md gap-4 px-4 py-4"
>
	<div class="w-full">
		<a
			href={localizeHref('/stops')}
			class="text-vesuvius-700 mb-4 inline-block text-sm underline"
			>{m.back_to_search()}</a
		>

		{#if $stopQuery.isLoading}
			<LoadingSkeleton skeletonHeightClass="h-14" />
		{:else if $stopQuery.isError && !stopName}
			<p class="rounded-xl bg-white p-4 text-center shadow-md">
				{m.stop_load_error()}
			</p>
		{:else}
			<h1 class="rounded-xl bg-white px-6 py-4 text-xl font-bold shadow-md">
				{stopName}
			</h1>
		{/if}
	</div>

	<div class="min-h-0 w-full">
		{#if $etaQuery.isLoading || (ctbStop && $ctbIndexQuery.isLoading)}
			<LoadingSkeleton />
		{:else if $etaQuery.isError}
			<p class="rounded-xl bg-white p-4 text-center shadow-md">
				{m.eta_load_error()}
			</p>
		{:else if routeGroups.length === 0}
			<div class="rounded-xl bg-white p-6 text-center shadow-md">
				<p class="text-vesuvius-900">{m.no_routes_at_stop()}</p>
			</div>
		{:else}
			<ul
				class="no-scroll-bar grid h-full auto-rows-min items-start gap-3 overflow-auto"
			>
				{#each routeGroups as group}
					{@const nextEta = group.etas[0]}
					<li>
						<a
							href={localizeHref(
								`/${companyId}/route/${group.route}/stop/${stopId}?direction=${group.direction}`
							)}
							class="flex items-start gap-3 rounded-xl bg-white p-4 shadow-md hover:shadow-lg"
						>
							<CompanyBadge {companyId} />
							<div class="min-w-0 flex-1">
								<div class="text-vesuvius-900 font-medium">
									{m.route_to_dest({
										route: group.route,
										destination: group.destination
									})}
								</div>
								{#if nextEta}
									<div class="mt-1 text-sm text-gray-600">
										{#if nextEta.eta === null}
											{m.no_service()}
										{:else if isArrivalMoreThanOneMinuteAway(nextEta.etaDate)}
											{formatEtaMinutes(new Date(nextEta.eta).getTime())}
										{:else}
											<span class="font-medium text-red-600"
												>{m.arriving_soon()}</span
											>
										{/if}
									</div>
								{/if}
							</div>
						</a>
					</li>
				{/each}
			</ul>
		{/if}
	</div>
</div>
