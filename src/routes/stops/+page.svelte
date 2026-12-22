<script lang="ts">
	import { getCtbStopIndex, getCtbStopIndexQueryKey } from '$lib/api/ctb';
	import { getKmbStopIndex, getKmbStopIndexQueryKey } from '$lib/api/kmb';
	import { getLrtStations, getLrtStationsQueryKey } from '$lib/api/mtr/lrt';
	import {
		getLrtStationName,
		type LrtStation
	} from '$lib/api/mtr/lrt-data';
	import Button from '$lib/components/Button.svelte';
	import CompanyBadge from '$lib/components/CompanyBadge.svelte';
	import LoadingSkeleton from '$lib/components/LoadingSkeleton.svelte';
	import LrtBadge from '$lib/components/LrtBadge.svelte';
	import NearbyStopRoutes from '$lib/components/NearbyStopRoutes.svelte';
	import * as m from '$lib/paraglide/messages.js';
	import { localizeHref } from '$lib/paraglide/runtime';
	import {
		distanceMeters,
		expandCtbStops,
		expandKmbStops,
		SEARCH_ROUTE_LIMIT,
		routesForQuery,
		stopMatchesQuery,
		stopSearchRank,
		type IndexedStop
	} from '$lib/utils/stop-index';
	import { getDestination, getStopName } from '$lib/utils/localized';
	import { createQuery } from '@tanstack/svelte-query';

	const NEARBY_DISTANCE_OPTIONS = [100, 200, 400] as const;

	let activeTab = $state<'search' | 'nearby'>('search');
	let searchFilter = $state('');
	let nearbyMaxDistance = $state<(typeof NEARBY_DISTANCE_OPTIONS)[number]>(200);
	let userLocation = $state<{ latitude: number; longitude: number } | null>(
		null
	);
	let nearbyState = $state<
		'idle' | 'loading' | 'denied' | 'unavailable' | 'ready'
	>('idle');

	const kmbIndexQuery = createQuery({
		staleTime: Infinity,
		queryKey: getKmbStopIndexQueryKey(),
		queryFn: () => getKmbStopIndex()
	});

	const ctbIndexQuery = createQuery({
		staleTime: Infinity,
		queryKey: getCtbStopIndexQueryKey(),
		queryFn: () => getCtbStopIndex()
	});

	const lrtStationsQuery = createQuery({
		staleTime: Infinity,
		queryKey: getLrtStationsQueryKey(),
		queryFn: getLrtStations
	});

	const kmbStops = $derived(
		$kmbIndexQuery.data ? expandKmbStops($kmbIndexQuery.data) : []
	);

	const ctbStops = $derived(
		$ctbIndexQuery.data ? expandCtbStops($ctbIndexQuery.data) : []
	);

	const allStops = $derived([...kmbStops, ...ctbStops]);

	const searchResults = $derived(
		allStops
			.filter((stop) => stopMatchesQuery(stop, searchFilter))
			.sort(
				(a, b) =>
					stopSearchRank(a, searchFilter) - stopSearchRank(b, searchFilter)
			)
			.slice(0, 50)
	);

	type NearbyBus = IndexedStop & {
		kind: 'bus';
		distanceMeters: number;
	};
	type NearbyLrt = LrtStation & {
		kind: 'lrt';
		distanceMeters: number;
	};
	type NearbyPlace = NearbyBus | NearbyLrt;

	const nearbyStops = $derived.by(() => {
		const location = userLocation;
		if (!location) return [] as NearbyPlace[];
		const buses: NearbyPlace[] = allStops.map((stop) => ({
			...stop,
			kind: 'bus' as const,
			distanceMeters: distanceMeters(stop, location.latitude, location.longitude)
		}));
		const lrt: NearbyPlace[] = ($lrtStationsQuery.data ?? [])
			.filter(
				(station): station is LrtStation & { lat: number; long: number } =>
					station.lat != null && station.long != null
			)
			.map((station) => ({
				...station,
				kind: 'lrt' as const,
				distanceMeters: distanceMeters(
					{ lat: station.lat, long: station.long },
					location.latitude,
					location.longitude
				)
			}));
		return [...buses, ...lrt].sort((a, b) => a.distanceMeters - b.distanceMeters);
	});

	const filteredNearbyStops = $derived(
		nearbyStops
			.filter((stop) => stop.distanceMeters <= nearbyMaxDistance)
			.slice(0, 20)
	);

	const isLoading = $derived(
		($kmbIndexQuery.isLoading && !$kmbIndexQuery.data) ||
			($ctbIndexQuery.isLoading && !$ctbIndexQuery.data)
	);
	const isError = $derived(
		($kmbIndexQuery.isError && !$kmbIndexQuery.data) ||
			($ctbIndexQuery.isError && !$ctbIndexQuery.data && kmbStops.length === 0)
	);

	function findNearbyStops() {
		if (!navigator?.geolocation) {
			nearbyState = 'unavailable';
			return;
		}

		nearbyState = 'loading';

		navigator.geolocation.getCurrentPosition(
			(position) => {
				userLocation = {
					latitude: position.coords.latitude,
					longitude: position.coords.longitude
				};
				nearbyState = 'ready';
			},
			(error) => {
				nearbyState =
					error.code === error.PERMISSION_DENIED ? 'denied' : 'unavailable';
			},
			{ enableHighAccuracy: true, timeout: 10000 }
		);
	}

	function retry() {
		if ($kmbIndexQuery.isError) $kmbIndexQuery.refetch();
		if ($ctbIndexQuery.isError) $ctbIndexQuery.refetch();
	}
</script>

<svelte:head>
	<title>{m.page_title_search_stops()}</title>
</svelte:head>

{#snippet routeLabels(stop: IndexedStop)}
	{@const ordered = routesForQuery(stop, searchFilter)}
	{@const shown = ordered.slice(0, SEARCH_ROUTE_LIMIT)}
	{@const extra = ordered.length - shown.length}
	{#if shown.length > 0}
		<div class="mt-1 flex flex-wrap gap-x-2 gap-y-1">
			{#each shown as item}
				<span class="text-vesuvius-700 text-sm">
					{m.route_to_dest({
						route: item.route,
						destination: getDestination(item)
					})}
				</span>
			{/each}
			{#if extra > 0}
				<span class="text-vesuvius-600 text-sm">{m.more_routes({ count: extra })}</span>
			{/if}
		</div>
	{/if}
{/snippet}

<div
	class="grid-flow-cols routes-filter-grid grid h-full w-full max-w-md gap-4 px-4 py-4"
>
	<div class="grid w-full gap-2">
		<div class="grid w-full auto-cols-fr grid-flow-col gap-2">
			<Button
				type="button"
				class="px-4 py-3"
				variant={activeTab === 'search' ? 'primary' : 'secondary'}
				onclick={() => {
					activeTab = 'search';
				}}>{m.tab_search()}</Button
			>
			<Button
				type="button"
				class="px-4 py-3"
				variant={activeTab === 'nearby' ? 'primary' : 'secondary'}
				onclick={() => {
					activeTab = 'nearby';
					if (nearbyState === 'idle') findNearbyStops();
				}}>{m.tab_nearby()}</Button
			>
		</div>

		{#if activeTab === 'search'}
			<input
				type="text"
				placeholder={m.stop_or_route_placeholder()}
				bind:value={searchFilter}
				class="bg-vesuvius-700 w-full rounded-xl border-b p-4 text-center text-white placeholder:text-white"
			/>
		{:else}
			<div class="grid w-full auto-cols-fr grid-flow-col gap-2">
				{#each NEARBY_DISTANCE_OPTIONS as distance}
					<Button
						type="button"
						class="px-2 py-2 text-sm"
						variant={nearbyMaxDistance === distance ? 'primary' : 'secondary'}
						onclick={() => {
							nearbyMaxDistance = distance;
						}}>{m.nearby_distance_meters({ distance })}</Button
					>
				{/each}
			</div>
		{/if}
	</div>

	<div class="no-scroll-bar h-full min-h-0 overflow-y-auto">
		{#if isLoading}
			<LoadingSkeleton />
		{:else if isError}
			<div class="rounded-xl bg-white p-6 text-center shadow-md">
				<p class="text-vesuvius-900">{m.stops_load_error()}</p>
				<Button
					type="button"
					variant="primary"
					class="mt-4 px-6 py-3"
					onclick={retry}>{m.retry()}</Button
				>
			</div>
		{:else if activeTab === 'search'}
			{#if !searchFilter.trim()}
				<div class="rounded-xl bg-white p-6 text-center shadow-md">
					<p class="text-vesuvius-900">{m.search_stops_or_route_hint()}</p>
				</div>
			{:else if searchResults.length === 0}
				<div class="rounded-xl bg-white p-6 text-center shadow-md">
					<p class="text-vesuvius-900">{m.no_matching_stops()}</p>
				</div>
			{:else}
				<ul class="grid gap-3">
					{#each searchResults as stop (stop.companyId + stop.stop)}
						<li>
							<a
								href={localizeHref(`/stops/${stop.stop}`)}
								class="block rounded-xl bg-white p-4 shadow-md hover:shadow-lg"
							>
								<div class="flex items-start gap-3">
									<CompanyBadge companyId={stop.companyId} />
									<div class="min-w-0 flex-1">
										<span class="text-vesuvius-900 font-medium"
											>{getStopName(stop)}</span
										>
										{@render routeLabels(stop)}
									</div>
								</div>
							</a>
						</li>
					{/each}
				</ul>
			{/if}
		{:else if !navigator?.geolocation}
			<div class="rounded-xl bg-white p-6 text-center shadow-md">
				<p class="text-vesuvius-900">{m.geo_not_supported()}</p>
			</div>
		{:else if nearbyState === 'loading'}
			<LoadingSkeleton />
		{:else if nearbyState === 'denied'}
			<div class="rounded-xl bg-white p-6 text-center shadow-md">
				<p class="text-vesuvius-900">{m.location_denied()}</p>
				<Button
					type="button"
					variant="primary"
					class="mt-4 px-6 py-3"
					onclick={findNearbyStops}>{m.retry()}</Button
				>
			</div>
		{:else if nearbyState === 'unavailable'}
			<div class="rounded-xl bg-white p-6 text-center shadow-md">
				<p class="text-vesuvius-900">{m.location_unavailable()}</p>
				<Button
					type="button"
					variant="primary"
					class="mt-4 px-6 py-3"
					onclick={findNearbyStops}>{m.retry()}</Button
				>
			</div>
		{:else if nearbyStops.length === 0}
			<div class="rounded-xl bg-white p-6 text-center shadow-md">
				<p class="text-vesuvius-900">{m.no_nearby_stops()}</p>
			</div>
		{:else if filteredNearbyStops.length === 0}
			<div class="rounded-xl bg-white p-6 text-center shadow-md">
				<p class="text-vesuvius-900">
					{m.no_stops_within_distance({ distance: nearbyMaxDistance })}
				</p>
			</div>
		{:else}
			<ul class="grid gap-3">
				{#each filteredNearbyStops as stop (stop.kind === 'lrt' ? `lrt-${stop.id}` : stop.companyId + stop.stop)}
					<li>
						{#if stop.kind === 'lrt'}
							<a
								href={localizeHref(`/mtr/lrt/${stop.id}`)}
								class="block rounded-xl bg-white p-4 shadow-md hover:shadow-lg"
							>
								<div class="flex items-start gap-3">
									<LrtBadge />
									<div class="min-w-0 flex-1">
										<div class="flex items-start justify-between gap-2">
											<span class="text-vesuvius-900 font-medium"
												>{getLrtStationName(stop)}</span
											>
											<span class="text-vesuvius-700 shrink-0 text-sm"
												>{m.distance_meters({
													distance: Math.round(stop.distanceMeters)
												})}</span
											>
										</div>
									</div>
								</div>
							</a>
						{:else}
							<a
								href={localizeHref(`/stops/${stop.stop}`)}
								class="block rounded-xl bg-white p-4 shadow-md hover:shadow-lg"
							>
								<div class="flex items-start gap-3">
									<CompanyBadge companyId={stop.companyId} />
									<div class="min-w-0 flex-1">
										<div class="flex items-start justify-between gap-2">
											<span class="text-vesuvius-900 font-medium"
												>{getStopName(stop)}</span
											>
											<span class="text-vesuvius-700 shrink-0 text-sm"
												>{m.distance_meters({
													distance: Math.round(stop.distanceMeters)
												})}</span
											>
										</div>
										<NearbyStopRoutes {stop} />
									</div>
								</div>
							</a>
						{/if}
					</li>
				{/each}
			</ul>
		{/if}
	</div>
</div>
