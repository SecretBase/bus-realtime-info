<script lang="ts">
	import { format } from 'date-fns';
	import { page } from '$app/stores';
	import RouteHeader from '$lib/components/RouteHeader.svelte';
	import { getStop as getKMBStop, getETA as getKmbETA } from '$lib/api/kmb';
	import { createQuery } from '@tanstack/svelte-query';
	import { getStop, getStopQueryKey } from '$lib/api/ctb';
	import { getETA, getETAQueryKey } from '$lib/api/ctb';
	import { getRoute, getRouteStop, getRouteStopQueryKey, getRoutesQueryKey } from '$lib/api/ctb';
	import type { Route } from '$lib/api/ctb/types';
	import type { APIResponse } from '$lib/api/common/types';
	import LoadingSkeleton from '$lib/components/LoadingSkeleton.svelte';
	import BusStopMap from '$lib/components/BusStopMap.svelte';
	import FareCard from '$lib/components/FareCard.svelte';
	import {
		FARE_STALE_MS,
		fareDirectionEnds,
		getBusFareTable,
		getBusFareTableQueryKey,
		lookupBusFare
	} from '$lib/fare';
	import {
		getSectionFareIndex,
		getSectionFareIndexQueryKey,
		lookupSectionFare,
		sectionFareKey
	} from '$lib/section-fare';
	import { getRoute as getKMBRoute, getRouteStop as getKMBRouteStop } from '$lib/api/kmb';

	import {
		formatEtaMinutes,
		isArrivalMoreThanOneMinuteAway,
		sortEta
	} from '$lib/utils/eta';
	import {
		getDateFnsLocale,
		getDestination,
		getRemark,
		getStopName,
		pickLocalizedText
	} from '$lib/utils/localized';
	import { REFETCH_EVERY_TEN_SECONDS } from '$lib/constants';
	import * as m from '$lib/paraglide/messages.js';
	import { companyFromParam, getCompanyName, isCtb } from '$lib/utils/company';
	import {
		matchesKmbServiceType,
		parseKmbServiceType
	} from '$lib/utils/kmb-service';
	import {
		lastRouteDirections,
		resolveRouteDirection,
		routeDirectionKey
	} from '$lib/stores/route-direction';

	import {
		favorites,
		touchFavorite,
		type FavoriteStop as Stop
	} from '$lib/stores/favorites';

	const companyId = $derived(companyFromParam($page.params.companyId));
	const route = $derived($page.params.route ?? '');
	const stopId = $derived($page.params.stopId ?? '');
	const direction = $derived(
		resolveRouteDirection(
			$page.url.searchParams.get('direction'),
			$lastRouteDirections[routeDirectionKey(companyId, route)]
		)
	);
	const serviceType = $derived(
		parseKmbServiceType($page.url.searchParams.get('serviceType'))
	);
	const kmbServiceFilter = $derived(
		!isCtb(companyId) && $page.url.searchParams.has('serviceType')
			? serviceType
			: undefined
	);

	const routeQuery = $derived(
		createQuery<APIResponse<Route, 'Route' | 'RouteList'>>({
			queryKey: getRoutesQueryKey({
				companyId: 'CTB',
				route
			}).concat(companyId, direction, serviceType),
			queryFn: () => {
				return isCtb(companyId)
					? getRoute({
							companyId: 'CTB',
							route
						})
					: (getKMBRoute({
							direction,
							route,
							serviceType
						}) as unknown as Promise<
							APIResponse<Route, 'Route' | 'RouteList'>
						>);
			}
		})
	);

	const stopQuery = $derived(
		createQuery({
			queryKey: [...getStopQueryKey({ stopId }), companyId],
			queryFn: () =>
				isCtb(companyId) ? getStop({ stopId }) : getKMBStop({ stop: stopId })
		})
	);

	const etaQuery = $derived(
		createQuery({
			queryKey: [
				...getETAQueryKey({
					companyId,
					stopId,
					route
				}),
				direction,
				kmbServiceFilter ?? 'all'
			],
			refetchInterval: REFETCH_EVERY_TEN_SECONDS,
			queryFn: async () => {
				const dir = direction === 'inbound' ? 'I' : 'O';
				if (isCtb(companyId)) {
					const response = await getETA({
						companyId: 'CTB',
						stopId,
						route
					});
					return {
						...response,
						data: response.data?.filter((eta) => eta.dir === dir) ?? []
					};
				}

				const response = await getKmbETA({ stop: stopId });
				return {
					...response,
					data: response.data.filter(
						(eta: {
							route: string;
							dir: string;
							service_type?: number | string;
						}) =>
							eta.route === route &&
							eta.dir === dir &&
							(!kmbServiceFilter ||
								matchesKmbServiceType(eta.service_type, kmbServiceFilter))
					)
				};
			}
		})
	);

	const stopEtas = $derived(sortEta($etaQuery.data?.data));

	const matchFavoritesStop = (stop: Stop) =>
		stop.companyId === companyId &&
		stop.stopId === stopId &&
		stop.routeId === route;

	const hasFavorites = $derived($favorites.stops.some(matchFavoritesStop));

	$effect(() => {
		touchFavorite({
			companyId,
			routeId: route,
			stopId
		});
	});

	const fareTableQuery = createQuery({
		queryKey: getBusFareTableQueryKey(),
		staleTime: FARE_STALE_MS,
		queryFn: getBusFareTable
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

	const routeStopQuery = $derived(
		createQuery({
			queryKey: getRouteStopQueryKey({
				companyId: 'CTB',
				route,
				direction
			}).concat(companyId, serviceType),
			queryFn: async () => {
				if (isCtb(companyId)) {
					return getRouteStop({
						companyId: 'CTB',
						route,
						direction
					});
				}
				return getKMBRouteStop({
					direction,
					serviceType,
					route
				});
			}
		})
	);

	const sectionFareQuery = createQuery({
		queryKey: getSectionFareIndexQueryKey(),
		staleTime: Infinity,
		queryFn: getSectionFareIndex
	});

	let alightStopId = $state('');
	$effect(() => {
		void stopId;
		void direction;
		alightStopId = '';
	});

	const sectionEntry = $derived(
		$sectionFareQuery.data?.[sectionFareKey(companyId, route, direction)]
	);
	const laterStops = $derived.by(() => {
		const stops = ($routeStopQuery.data?.data ?? []) as { stop: string }[];
		const currentIndex = stops.findIndex((item) => item.stop === stopId);
		if (currentIndex < 0 || !sectionEntry) return [];
		return stops.slice(currentIndex + 1).flatMap((item) => {
			const idx = sectionEntry.s.indexOf(item.stop);
			if (idx < 0) return [];
			const price = lookupSectionFare(sectionEntry, stopId, item.stop);
			if (price == null) return [];
			return [
				{
					stop: item.stop,
					name: pickLocalizedText(
						sectionEntry.n[idx] ?? '',
						sectionEntry.e[idx] ?? ''
					),
					price
				}
			];
		});
	});
	const selectedAlight = $derived(
		laterStops.find((stop) => stop.stop === alightStopId)
	);
	const shownFare = $derived(selectedAlight?.price ?? busFare?.adult);
	const fareSubtitle = $derived.by(() => {
		if (shownFare == null) return undefined;
		if (selectedAlight) {
			return `${m.fare_section()} · ${m.direction_to({
				destination: selectedAlight.name
			})}`;
		}
		return fareDest
			? `${m.fare_full()} · ${m.direction_to({ destination: fareDest })}`
			: m.fare_full();
	});
</script>

<svelte:head>
	<title>
		{m.page_title_stop({
			stop: $stopQuery?.data?.data ? getStopName($stopQuery.data.data) : '',
			company: getCompanyName(companyId),
			route: $routeQuery?.data?.data.route ?? ''
		})}
	</title>
</svelte:head>

<div
	class="routes-filter-grid grid h-full min-h-0 w-full max-w-md gap-4 px-4 py-4"
>
	<div class="w-full min-w-xs">
		<RouteHeader {companyId} {route} />
	</div>
	<div class="no-scroll-bar min-h-0 w-full overflow-y-auto">
		{#if $stopQuery.isLoading}
			<LoadingSkeleton skeletonHeightClass="h-14" />
		{:else if $stopQuery.isError}
			<p>{m.error_occurred()}</p>
		{:else if $stopQuery.isSuccess}
			<div class="flex gap-2">
				<div
					class="bg-vesuvius-400 text-vesuvius-900 flex-1 rounded-sm p-4 text-center shadow-md"
					style:--tag={`stop-item-${stopId}`}
				>
					<span style:--tag={`stop-title-${stopId}`}
						>{getStopName($stopQuery.data.data)}</span
					>
				</div>
				<button
					type="button"
					class="bg-vesuvius-400 w-14 rounded-sm"
					onclick={(event) => {
						event.preventDefault();

						if (hasFavorites) {
							favorites.update((favorites) => {
								return {
									...favorites,
									stops: favorites.stops.filter(
										(stop) => !matchFavoritesStop(stop)
									)
								};
							});
						} else {
							favorites.update((favorites) => {
								return {
									...favorites,
									stops: favorites.stops.concat({
										stopId,
										companyId,
										routeId: route,
										direction: direction,
										lastViewedAt: Date.now()
									})
								};
							});
						}
					}}
				>
					<svg
						xmlns="http://www.w3.org/2000/svg"
						height="1em"
						viewBox="0 0 512 512"
						class={`${
							hasFavorites ? 'fill-red-600' : 'fill-white'
						} mx-auto h-6 w-6`}
					>
						<path
							d="M47.6 300.4L228.3 469.1c7.5 7 17.4 10.9 27.7 10.9s20.2-3.9 27.7-10.9L464.4 300.4c30.4-28.3 47.6-68 47.6-109.5v-5.8c0-69.9-50.5-129.5-119.4-141C347 36.5 300.6 51.4 268 84L256 96 244 84c-32.6-32.6-79-47.5-124.6-39.9C50.5 55.6 0 115.2 0 185.1v5.8c0 41.5 17.2 81.2 47.6 109.5z"
						/>
					</svg>
					<span class="sr-only"
						>{hasFavorites ? m.remove_from_favorites() : m.add_to_favorites()}
					</span>
				</button>
			</div>
			{#if Number($stopQuery.data.data.lat) !== 0 && Number($stopQuery.data.data.long) !== 0}
				<h2 class="text-vesuvius-900 mt-4 mb-2 text-sm font-medium">
					{m.stop_location()}
				</h2>
				<BusStopMap
					lat={$stopQuery.data.data.lat}
					lng={$stopQuery.data.data.long}
					label={getStopName($stopQuery.data.data)}
				/>
			{/if}

			<div class="mt-4">
				<FareCard
					loading={$fareTableQuery.isLoading}
					error={$fareTableQuery.isError}
					onretry={() => $fareTableQuery.refetch()}
					adult={shownFare}
					subtitle={fareSubtitle}
				>
					{#if laterStops.length > 0}
						<label class="mb-3 block">
							<span class="sr-only">{m.fare_select_alight()}</span>
							<select
								class="bg-vesuvius-100 text-vesuvius-900 focus-visible:outline-vesuvius-700 w-full rounded-sm px-3 py-3 focus-visible:outline-2 focus-visible:outline-offset-2"
								value={selectedAlight?.stop ?? ''}
								onchange={(event) => {
									alightStopId = event.currentTarget.value;
								}}
							>
								<option value="">{m.fare_select_alight()}</option>
								{#each laterStops as stop (stop.stop)}
									<option value={stop.stop}>{stop.name}</option>
								{/each}
							</select>
						</label>
					{/if}
				</FareCard>
			</div>
		{/if}

		{#if $etaQuery.isLoading}
			<LoadingSkeleton skeletonHeightClass="h-14" />
		{:else if $etaQuery.isError}
			<p class="mt-4">{m.error_occurred()}</p>
		{:else if $etaQuery.isSuccess}
			<ul class="mt-4 grid auto-rows-min gap-4">
				{#each stopEtas ?? [] as eta}
					<li
						class="flex items-center justify-between gap-4 rounded-lg bg-white p-2 shadow-md"
					>
						<span>
							{#if isArrivalMoreThanOneMinuteAway(eta.etaDate)}
								<span
									class="bg-vesuvius-300 inline-block min-w-[76px] rounded-full px-3 py-2 text-center"
								>
									{formatEtaMinutes(new Date(eta.eta).getTime())}
								</span>
							{:else if eta.eta !== null}
								<span
									class="bg-vesuvius-300 inline-block min-w-[76px] rounded-full px-3 py-2 text-center"
								>
									<span class="animate-pulse font-bold text-red-600"
										>{m.arriving_soon()}</span
									>
								</span>
							{/if}
						</span>
						<span class="flex-1 text-center">
							<div class="flex flex-col gap-1">
								<span class="font-medium">{getDestination(eta)}</span>
								{#if getRemark(eta)}
									<span class="text-sm text-gray-600">{getRemark(eta)}</span>
								{/if}
							</div>
						</span>
						<span class="text-end">
							{eta.eta
								? format(new Date(eta.eta), 'HH:mm:ss', {
										locale: getDateFnsLocale()
									})
								: ''}
						</span>
					</li>
				{:else}
					<li class="p-4 bg-white shadow-md rounded-sm">
						<span
							class="bg-vesuvius-300 rounded-full py-2 px-3 inline-block min-w-[76px] text-center text-gray-600"
							>{m.no_service()}</span
						>
					</li>
				{/each}
			</ul>
		{/if}
	</div>
</div>
