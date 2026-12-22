<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import {
		getRoute,
		getRoutesQueryKey,
		getRouteStop,
		getRouteStopQueryKey
	} from '$lib/api/ctb';

	import type { APIResponse } from '$lib/api/common/types';
	import type { Direction, Route } from '$lib/api/ctb/types';
	import {
		getRoute as getKMBRoute,
		getRouteStop as getKMBRouteStop
	} from '$lib/api/kmb';
	import Button from '$lib/components/Button.svelte';
	import FareCard from '$lib/components/FareCard.svelte';
	import LoadingSkeleton from '$lib/components/LoadingSkeleton.svelte';
	import LoadingSpinner from '$lib/components/LoadingSpinner.svelte';
	import RouteHeader from '$lib/components/RouteHeader.svelte';
	import ServiceHoursCard from '$lib/components/ServiceHoursCard.svelte';
	import Stop from '$lib/components/StopListItem.svelte';
	import TrafficNewsCard from '$lib/components/TrafficNewsCard.svelte';
	import {
		FARE_STALE_MS,
		fareDirectionEnds,
		getBusFareTable,
		getBusFareTableQueryKey,
		lookupBusFare
	} from '$lib/fare';
	import {
		getHeadwayIndex,
		getHeadwayIndexQueryKey,
		lookupHeadway
	} from '$lib/headway';
	import {
		getRoutePlaces,
		getRoutePlacesQueryKey,
		getTrafficNews,
		getTrafficNewsQueryKey,
		placesKey,
		relatedTrafficNews,
		tokensFromPlaceName
	} from '$lib/traffic-news';
	import * as m from '$lib/paraglide/messages.js';
	import { companyFromParam, getCompanyName, isCtb } from '$lib/utils/company';
	import {
		lastRouteDirections,
		resolveRouteDirection,
		routeDirectionKey
	} from '$lib/stores/route-direction';
	import {
		getDestination,
		getOrigin,
		pickLocalizedText
	} from '$lib/utils/localized';
	import { createQuery } from '@tanstack/svelte-query';

	const companyId = $derived(companyFromParam($page.params.companyId));
	const route = $derived($page.params.route ?? '');
	const direction = $derived(
		resolveRouteDirection(
			$page.url.searchParams.get('direction'),
			$lastRouteDirections[routeDirectionKey(companyId, route)]
		)
	);

	function setDirection(newDirection: Direction) {
		lastRouteDirections.update((current) => ({
			...current,
			[routeDirectionKey(companyId, route)]: newDirection
		}));
		const url = new URL($page.url);
		url.searchParams.set('direction', newDirection);
		goto(`${url.pathname}?${url.searchParams.toString()}`, {
			replaceState: true,
			keepFocus: true
		});
	}

	const routeQuery = $derived(
		createQuery<APIResponse<Route, 'RouteList' | 'Route'>>({
			queryKey: getRoutesQueryKey({
				companyId: 'CTB',
				route,
				direction
			}).concat(companyId),
			queryFn: () =>
				isCtb(companyId)
					? getRoute({ companyId: 'CTB', route })
					: (getKMBRoute({
							direction,
							route,
							serviceType: '1'
						}) as unknown as Promise<APIResponse<Route, 'RouteList' | 'Route'>>)
		})
	);

	const routeStopQuery = $derived(
		createQuery<APIResponse<any, any>>({
			queryKey: getRouteStopQueryKey({
				companyId: 'CTB',
				route,
				direction
			}).concat(companyId),
			queryFn: async () => {
				if (isCtb(companyId)) {
					return getRouteStop({
						companyId: 'CTB',
						route,
						direction
					});
				}

				const response = await getKMBRouteStop({
					direction,
					serviceType: '1',
					route
				});

				return {
					...response,
					data: response.data
				} as APIResponse<any, any>;
			}
		})
	);

	const fareTableQuery = createQuery({
		queryKey: getBusFareTableQueryKey(),
		staleTime: FARE_STALE_MS,
		queryFn: getBusFareTable
	});

	const headwayQuery = createQuery({
		queryKey: getHeadwayIndexQueryKey(),
		staleTime: Infinity,
		queryFn: getHeadwayIndex
	});

	const trafficNewsQuery = createQuery({
		queryKey: getTrafficNewsQueryKey(),
		staleTime: 60_000,
		queryFn: getTrafficNews
	});

	const routePlacesQuery = createQuery({
		queryKey: getRoutePlacesQueryKey(),
		staleTime: Infinity,
		queryFn: getRoutePlaces
	});

	const fareEnds = $derived(
		$routeQuery.data?.data
			? fareDirectionEnds(companyId, direction, $routeQuery.data.data)
			: null
	);
	const busFare = $derived(
		lookupBusFare(
			$fareTableQuery.data,
			companyId,
			route,
			fareEnds?.destTc,
			fareEnds?.destEn
		)
	);
	const fareDest = $derived(
		fareEnds ? pickLocalizedText(fareEnds.destTc, fareEnds.destEn) : ''
	);
	const serviceDays = $derived(
		lookupHeadway($headwayQuery.data, companyId, route, direction)
	);
	const newsPlaces = $derived.by(() => {
		const fromIndex =
			$routePlacesQuery.data?.[placesKey(companyId, route, direction)] ?? [];
		const live = $routeQuery.data?.data
			? [
					...tokensFromPlaceName($routeQuery.data.data.orig_tc),
					...tokensFromPlaceName($routeQuery.data.data.orig_en),
					...tokensFromPlaceName($routeQuery.data.data.dest_tc),
					...tokensFromPlaceName($routeQuery.data.data.dest_en)
				]
			: [];
		return [...new Set([...fromIndex, ...live])];
	});
	const relatedNews = $derived(
		relatedTrafficNews($trafficNewsQuery.data, route, newsPlaces)
	);

	// ponytail: local tab state; URL persistence if shareable deep links matter
	let infoTab = $state<'fare' | 'hours' | 'news'>('fare');
</script>

<svelte:head>
	<title>
		{m.page_title_route({
			company: getCompanyName(companyId),
			route: $routeQuery?.data?.data.route ?? ''
		})}
	</title>
</svelte:head>

<div
	class="routes-filter-grid grid h-full w-full max-w-md justify-center gap-4 px-4 py-4"
>
	{#if $routeQuery.isLoading}
		<LoadingSpinner />
	{:else if $routeQuery.isError}
		<p>{m.error_occurred()}</p>
	{:else if $routeQuery.isSuccess}
		<div class="w-full">
			<RouteHeader
				{companyId}
				route={$routeQuery.data.data.route}
				{direction}
			/>

			<div class="grid w-full auto-cols-fr grid-flow-col gap-2">
				<Button
					type="button"
					class="px-6 py-4"
					variant={direction === 'inbound' ? 'primary' : 'secondary'}
					onclick={() => setDirection('inbound')}
					>{m.direction_to({
						destination: isCtb(companyId)
							? getOrigin($routeQuery.data.data)
							: getDestination($routeQuery.data.data)
					})}</Button
				>
				<Button
					type="button"
					class="px-6 py-4"
					variant={direction === 'outbound' ? 'primary' : 'secondary'}
					onclick={() => setDirection('outbound')}
					>{m.direction_to({
						destination: isCtb(companyId)
							? getDestination($routeQuery.data.data)
							: getOrigin($routeQuery.data.data)
					})}</Button
				>
			</div>
			<div class="mt-4">
				<div class="grid w-full auto-cols-fr grid-flow-col gap-2">
					<Button
						type="button"
						class="min-w-0 px-2 py-3 text-sm leading-tight"
						variant={infoTab === 'fare' ? 'primary' : 'secondary'}
						aria-pressed={infoTab === 'fare'}
						onclick={() => {
							infoTab = 'fare';
						}}>{m.fare()}</Button
					>
					<Button
						type="button"
						class="min-w-0 px-2 py-3 text-sm leading-tight"
						variant={infoTab === 'hours' ? 'primary' : 'secondary'}
						aria-pressed={infoTab === 'hours'}
						onclick={() => {
							infoTab = 'hours';
						}}>{m.service_hours()}</Button
					>
					<Button
						type="button"
						class="min-w-0 px-2 py-3 text-sm leading-tight"
						variant={infoTab === 'news' ? 'primary' : 'secondary'}
						aria-pressed={infoTab === 'news'}
						onclick={() => {
							infoTab = 'news';
						}}>{m.traffic_news()}</Button
					>
				</div>
				<div class="mt-4">
					{#if infoTab === 'fare'}
						<FareCard
							loading={$fareTableQuery.isLoading}
							error={$fareTableQuery.isError}
							onretry={() => $fareTableQuery.refetch()}
							adult={busFare?.adult}
							subtitle={busFare && fareDest
								? `${m.fare_full()} · ${m.direction_to({
										destination: fareDest
									})}`
								: undefined}
						/>
					{:else if infoTab === 'hours'}
						<ServiceHoursCard
							loading={$headwayQuery.isLoading}
							error={$headwayQuery.isError}
							onretry={() => $headwayQuery.refetch()}
							days={serviceDays}
						/>
					{:else}
						<TrafficNewsCard
							loading={$trafficNewsQuery.isLoading}
							error={$trafficNewsQuery.isError}
							onretry={() => $trafficNewsQuery.refetch()}
							incidents={relatedNews}
						/>
					{/if}
				</div>
			</div>
		</div>
	{/if}
	<div class="min-h-0 w-full">
		{#if $routeStopQuery.isLoading}
			<LoadingSkeleton skeletonHeightClass="h-14" />
		{:else if $routeStopQuery.isError}
			<p>{m.error_occurred()}</p>
		{:else if $routeStopQuery.isSuccess}
			<ul class="no-scroll-bar h-full overflow-auto">
				{#each $routeStopQuery.data.data as routeStop}
					<li class="mb-4">
						<Stop stopId={routeStop.stop} {companyId} {route} {direction} />
					</li>
				{/each}
			</ul>
		{/if}
	</div>
</div>
