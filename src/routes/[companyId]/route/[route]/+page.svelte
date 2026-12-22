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
		getRoutes as getKMBRoutes,
		getRouteStop as getKMBRouteStop
	} from '$lib/api/kmb';
	import type { Route as KmbRoute } from '$lib/api/kmb/types';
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
		kmbServicesFor,
		resolveKmbServiceType
	} from '$lib/utils/kmb-service';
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

	const kmbRoutesQuery = $derived(
		createQuery({
			staleTime: Infinity,
			queryKey: ['kmb-routes'],
			enabled: !isCtb(companyId),
			queryFn: getKMBRoutes
		})
	);

	const kmbServices = $derived(
		isCtb(companyId)
			? []
			: kmbServicesFor(
					$kmbRoutesQuery.data?.data as KmbRoute[] | undefined,
					route,
					direction
				)
	);
	const serviceType = $derived(
		isCtb(companyId)
			? '1'
			: resolveKmbServiceType(
					$page.url.searchParams.get('serviceType'),
					kmbServices.map((item) => item.service_type)
				)
	);
	function setDirection(newDirection: Direction) {
		lastRouteDirections.update((current) => ({
			...current,
			[routeDirectionKey(companyId, route)]: newDirection
		}));
		const url = new URL($page.url);
		url.searchParams.set('direction', newDirection);
		const nextServices = isCtb(companyId)
			? []
			: kmbServicesFor(
					$kmbRoutesQuery.data?.data as KmbRoute[] | undefined,
					route,
					newDirection
				);
		const nextType = resolveKmbServiceType(
			serviceType,
			nextServices.map((item) => item.service_type)
		);
		if (nextType === '1') url.searchParams.delete('serviceType');
		else url.searchParams.set('serviceType', nextType);
		goto(`${url.pathname}?${url.searchParams.toString()}`, {
			replaceState: true,
			keepFocus: true
		});
	}

	function toggleDirection() {
		setDirection(direction === 'inbound' ? 'outbound' : 'inbound');
	}

	function setServiceType(nextType: string) {
		const url = new URL($page.url);
		url.searchParams.set('direction', direction);
		if (nextType === '1') url.searchParams.delete('serviceType');
		else url.searchParams.set('serviceType', nextType);
		goto(`${url.pathname}?${url.searchParams.toString()}`, {
			replaceState: true,
			keepFocus: true
		});
	}

	function serviceLabel(item: KmbRoute) {
		const origs = new Set(kmbServices.map((service) => service.orig_tc));
		if (origs.size > 1) {
			return m.service_from({ origin: getOrigin(item) });
		}
		if (item.service_type === '1') return m.service_normal();
		return m.service_special({ type: item.service_type });
	}

	async function loadRouteStops(dir: Direction) {
		if (isCtb(companyId)) {
			return getRouteStop({
				companyId: 'CTB',
				route,
				direction: dir
			});
		}

		const response = await getKMBRouteStop({
			direction: dir,
			serviceType,
			route
		});

		return {
			...response,
			data: response.data
		} as APIResponse<any, any>;
	}

	const routeQuery = $derived(
		createQuery<APIResponse<Route, 'RouteList' | 'Route'>>({
			queryKey: getRoutesQueryKey({
				companyId: 'CTB',
				route,
				direction
			}).concat(companyId, serviceType),
			queryFn: () =>
				isCtb(companyId)
					? getRoute({ companyId: 'CTB', route })
					: (getKMBRoute({
							direction,
							route,
							serviceType
						}) as unknown as Promise<APIResponse<Route, 'RouteList' | 'Route'>>)
		})
	);

	const routeStopQuery = $derived(
		createQuery<APIResponse<any, any>>({
			queryKey: getRouteStopQueryKey({
				companyId: 'CTB',
				route,
				direction
			}).concat(companyId, serviceType),
			queryFn: () => loadRouteStops(direction)
		})
	);

	const otherDirection = $derived(
		direction === 'inbound' ? 'outbound' : 'inbound'
	);
	const otherKmbServices = $derived(
		isCtb(companyId)
			? []
			: kmbServicesFor(
					$kmbRoutesQuery.data?.data as KmbRoute[] | undefined,
					route,
					otherDirection
				)
	);
	const otherStopQuery = $derived(
		createQuery<APIResponse<any, any>>({
			enabled: isCtb(companyId),
			queryKey: getRouteStopQueryKey({
				companyId: 'CTB',
				route,
				direction: otherDirection
			}).concat(companyId),
			queryFn: () => loadRouteStops(otherDirection)
		})
	);
	// ponytail: KMB specials often have no matching serviceType on the other bound
	const canToggleDirection = $derived(
		isCtb(companyId)
			? !$otherStopQuery.isSuccess ||
				(Array.isArray($otherStopQuery.data?.data) &&
					$otherStopQuery.data.data.length > 0)
			: !$kmbRoutesQuery.isSuccess || otherKmbServices.length > 0
	);

	const directionDest = $derived.by(() => {
		const data = $routeQuery.data?.data;
		if (!data) return '';
		if (isCtb(companyId)) {
			return direction === 'inbound'
				? getOrigin(data)
				: getDestination(data);
		}
		return getDestination(data);
	});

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
	let routeTab = $state<'arrivals' | 'other'>('arrivals');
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

			<Button
				type="button"
				class="flex w-full items-center justify-center gap-2 px-6 py-4"
				variant="primary"
				aria-label={canToggleDirection
					? `${m.reverse_stations()}, ${m.direction_to({
							destination: directionDest
						})}`
					: undefined}
				onclick={canToggleDirection ? toggleDirection : undefined}
			>
				{#if canToggleDirection}
					<svg
						xmlns="http://www.w3.org/2000/svg"
						fill="none"
						viewBox="0 0 24 24"
						stroke-width="1.5"
						stroke="currentColor"
						class="h-5 w-5 shrink-0"
						aria-hidden="true"
					>
						<path
							stroke-linecap="round"
							stroke-linejoin="round"
							d="M7.5 21 3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5"
						/>
					</svg>
				{/if}
				{m.direction_to({ destination: directionDest })}
			</Button>
			{#if kmbServices.length > 1}
				<div class="mt-2">
					<p class="text-vesuvius-600 mb-1 text-xs">{m.service_branch_label()}</p>
					<div class="flex flex-wrap gap-1.5">
						{#each kmbServices as item (item.service_type)}
							<button
								type="button"
								class="rounded-full border px-3 py-1 text-xs {serviceType ===
								item.service_type
									? 'border-vesuvius-700 bg-vesuvius-800 text-white'
									: 'border-vesuvius-200 bg-white text-vesuvius-800'}"
								aria-pressed={serviceType === item.service_type}
								onclick={() => setServiceType(item.service_type)}
								>{serviceLabel(item)}</button
							>
						{/each}
					</div>
				</div>
			{/if}
			<div class="mt-4 grid w-full auto-cols-fr grid-flow-col gap-2">
				<Button
					type="button"
					class="px-4 py-3"
					variant={routeTab === 'arrivals' ? 'primary' : 'secondary'}
					aria-pressed={routeTab === 'arrivals'}
					onclick={() => {
						routeTab = 'arrivals';
					}}>{m.tab_arrivals()}</Button
				>
				<Button
					type="button"
					class="px-4 py-3"
					variant={routeTab === 'other' ? 'primary' : 'secondary'}
					aria-pressed={routeTab === 'other'}
					onclick={() => {
						routeTab = 'other';
					}}>{m.tab_other()}</Button
				>
			</div>
		</div>
	{/if}
	<div class="min-h-0 w-full">
		{#if routeTab === 'arrivals'}
			{#if $routeStopQuery.isLoading}
				<LoadingSkeleton skeletonHeightClass="h-14" />
			{:else if $routeStopQuery.isError}
				<p>{m.error_occurred()}</p>
			{:else if $routeStopQuery.isSuccess}
				<ul class="no-scroll-bar h-full overflow-auto">
					{#each $routeStopQuery.data.data as routeStop}
						<li class="mb-4">
							<Stop
								stopId={routeStop.stop}
								{companyId}
								{route}
								{direction}
								serviceType={isCtb(companyId) ? undefined : serviceType}
								maxEtas={2}
							/>
						</li>
					{/each}
				</ul>
			{/if}
		{:else}
			<div class="no-scroll-bar h-full overflow-auto">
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
				<div class="mt-4">
					<ServiceHoursCard
						loading={$headwayQuery.isLoading}
						error={$headwayQuery.isError}
						onretry={() => $headwayQuery.refetch()}
						days={serviceDays}
					/>
				</div>
				<div class="mt-4">
					<TrafficNewsCard
						loading={$trafficNewsQuery.isLoading}
						error={$trafficNewsQuery.isError}
						onretry={() => $trafficNewsQuery.refetch()}
						incidents={relatedNews}
					/>
				</div>
			</div>
		{/if}
	</div>
</div>
