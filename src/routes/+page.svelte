<script lang="ts">
	import { getRoutes, getRoutesQueryKey } from '$lib/api/ctb';
	import { getRoutes as getKMBRoutes } from '$lib/api/kmb';
	import type { OperatorId } from '$lib/api/ctb/types';
	import type { Route as KMBRoute } from '$lib/api/kmb/types';
	import CompanyBadge from '$lib/components/CompanyBadge.svelte';
	import Button from '$lib/components/Button.svelte';
	import LoadingSkeleton from '$lib/components/LoadingSkeleton.svelte';
	import TransportModeSwitch from '$lib/components/TransportModeSwitch.svelte';
	import {
		FARE_STALE_MS,
		formatHkd,
		getBusFareTable,
		getBusFareTableQueryKey,
		lookupBusFare
	} from '$lib/fare';
	import * as m from '$lib/paraglide/messages.js';
	import { localizeHref } from '$lib/paraglide/runtime';
	import { browser } from '$app/environment';
	import {
		HOMEPAGE_CTB_ROUTES_KEY,
		HOMEPAGE_CTB_SNAPSHOT_URL,
		HOMEPAGE_KMB_ROUTES_KEY,
		HOMEPAGE_KMB_SNAPSHOT_URL,
		loadRouteSnapshot,
		pickSuccessfulRoutes,
		readCachedRoutes,
		showRouteLoadError,
		showRouteLoadSkeleton,
		writeCachedRoutes,
		type CachedHomepageRoute
	} from '$lib/stores/homepage-routes';
	import { getDestination, getOrigin } from '$lib/utils/localized';
	import { createQuery } from '@tanstack/svelte-query';
	import { createVirtualizer } from '@tanstack/svelte-virtual';

	type RouteListItem = {
		co: OperatorId;
		route: string;
		inboundDest: string;
		outboundDest: string;
	};

	function inboundKmbRoutes(data: KMBRoute[] | undefined) {
		return data
			?.filter((i) => i.bound === 'I')
			.map((i) => ({ ...i, co: 'KMB' as const }));
	}

	function toRouteListItem(
		route: CachedHomepageRoute & { co?: string }
	): RouteListItem {
		if (route.co === 'KMB') {
			return {
				co: 'KMB',
				route: route.route,
				inboundDest: getDestination(route),
				outboundDest: getOrigin(route)
			};
		}

		return {
			co: 'CTB',
			route: route.route,
			inboundDest: getOrigin(route),
			outboundDest: getDestination(route)
		};
	}

	const ctbQuery = createQuery({
		staleTime: Infinity,
		queryKey: getRoutesQueryKey({ companyId: 'CTB' }),
		queryFn: () =>
			getRoutes({
				companyId: 'CTB'
			})
	});

	const kmbQuery = createQuery({
		staleTime: Infinity,
		queryKey: ['kmb-routes'],
		queryFn: () => getKMBRoutes()
	});

	const fareTableQuery = createQuery({
		staleTime: FARE_STALE_MS,
		queryKey: getBusFareTableQueryKey(),
		queryFn: getBusFareTable
	});

	const ctbSnapshotQuery = createQuery({
		staleTime: Infinity,
		queryKey: ['homepage-routes-snapshot', 'CTB'],
		queryFn: () => loadRouteSnapshot(HOMEPAGE_CTB_SNAPSHOT_URL)
	});

	const kmbSnapshotQuery = createQuery({
		staleTime: Infinity,
		queryKey: ['homepage-routes-snapshot', 'KMB'],
		queryFn: () => loadRouteSnapshot(HOMEPAGE_KMB_SNAPSHOT_URL)
	});

	let routeFilter = $state('');

	const cachedCtbRoutes = browser
		? readCachedRoutes(HOMEPAGE_CTB_ROUTES_KEY)
		: null;
	const cachedKmbRoutes = browser
		? readCachedRoutes(HOMEPAGE_KMB_ROUTES_KEY)
		: null;

	const ctbRoutes = $derived(
		pickSuccessfulRoutes<CachedHomepageRoute>(
			$ctbQuery.data?.data,
			cachedCtbRoutes,
			$ctbSnapshotQuery.data
		)
	);
	const kmbRoutes = $derived(
		pickSuccessfulRoutes<CachedHomepageRoute & { co: 'KMB' }>(
			inboundKmbRoutes($kmbQuery.data?.data),
			cachedKmbRoutes?.map((route) => ({ ...route, co: 'KMB' as const })),
			$kmbSnapshotQuery.data?.map((route) => ({ ...route, co: 'KMB' as const }))
		)
	);

	$effect(() => {
		writeCachedRoutes(HOMEPAGE_CTB_ROUTES_KEY, $ctbQuery.data?.data);
	});
	$effect(() => {
		writeCachedRoutes(
			HOMEPAGE_KMB_ROUTES_KEY,
			inboundKmbRoutes($kmbQuery.data?.data)
		);
	});

	const routes = $derived(
		[...kmbRoutes, ...ctbRoutes].map(toRouteListItem).filter((route) => {
			const query = routeFilter.toLowerCase();
			return (
				route.route.toLowerCase().includes(query) ||
				route.inboundDest.toLowerCase().includes(query) ||
				route.outboundDest.toLowerCase().includes(query)
			);
		})
	);

	let scrollElement = $state<HTMLDivElement | null>(null);
	let virtualizer = $derived.by(() => {
		if (!scrollElement) return null;
		return createVirtualizer<HTMLDivElement, Element>({
			getScrollElement: () => scrollElement,
			count: routes.length,
			estimateSize: () => 72,
			gap: 16,
			overscan: 5
		});
	});

	const isLoading = $derived(
		$ctbQuery.isLoading ||
			$kmbQuery.isLoading ||
			$ctbSnapshotQuery.isLoading ||
			$kmbSnapshotQuery.isLoading
	);
	const hasError = $derived($ctbQuery.isError || $kmbQuery.isError);
	const hasData = $derived(ctbRoutes.length > 0 || kmbRoutes.length > 0);

	function retry() {
		if ($ctbQuery.isError) $ctbQuery.refetch();
		if ($kmbQuery.isError) $kmbQuery.refetch();
	}
</script>

<svelte:head>
	<title>{m.page_title_bus_eta()}</title>
</svelte:head>

<div
	class="grid-flow-cols routes-filter-grid grid h-full w-full max-w-md gap-4 px-4 py-4"
>
	<div class="grid w-full gap-2">
		<TransportModeSwitch />
		<input
			type="text"
			placeholder={m.route_filter_placeholder_home()}
			bind:value={routeFilter}
			class="bg-vesuvius-700 min-w-[200px] rounded-xl border-b p-4 text-center text-white placeholder:text-white"
		/>
	</div>
	<div
		class="no-scroll-bar h-full min-h-0 overflow-y-auto"
		bind:this={scrollElement}
	>
		{#if showRouteLoadSkeleton(isLoading, hasData)}
			<LoadingSkeleton />
		{:else if showRouteLoadError(hasError, hasData)}
			<div class="rounded-xl bg-white p-6 text-center shadow-md">
				<p class="text-vesuvius-900">{m.routes_load_error()}</p>
				<Button
					type="button"
					variant="primary"
					class="mt-4 px-6 py-3"
					onclick={retry}>{m.retry()}</Button
				>
			</div>
		{:else if routes.length === 0}
			<div class="rounded-xl bg-white p-6 text-center shadow-md">
				<p class="text-vesuvius-900">{m.no_matching_routes()}</p>
			</div>
		{:else if $virtualizer}
			<div
				style="height: {$virtualizer.getTotalSize()}px; width: 100%; position: relative;"
			>
				{#each $virtualizer.getVirtualItems() as virtualItem (virtualItem.key)}
					{@const item = routes[virtualItem.index]}
					{@const fare = lookupBusFare(
						$fareTableQuery.data,
						item.co,
						item.route
					)}
					<div
						style="position: absolute; top: {virtualItem.start}px; left: 0; width: 100%; height: {virtualItem.size}px;"
					>
						<div
							class="border-px mb-4 min-w-[200px] rounded-xl bg-white shadow-md hover:shadow-lg"
							style:--tag={`header-${item.co}-${item.route}`}
						>
							<a
								class="flex items-center gap-3 p-4"
								href={localizeHref(`/${item.co}/route/${item.route}`)}
								data-sveltekit-preload-data="hover"
							>
								<CompanyBadge companyId={item.co as OperatorId} />
								<div class="min-w-0 flex-1">
									<div
										class="text-vesuvius-900 font-bold"
										style:--tag={`route-${item.route}`}
									>
										{item.route}
									</div>
									<div class="text-vesuvius-700 truncate text-sm">
										{m.route_direction_both({
											inbound: item.inboundDest,
											outbound: item.outboundDest
										})}
									</div>
								</div>
								{#if fare}
									<span
										class="bg-vesuvius-100 text-vesuvius-900 shrink-0 rounded-full px-2 py-1 text-xs font-semibold tabular-nums"
										aria-label={`${m.fare()} ${formatHkd(fare.adult)}`}
									>
										{formatHkd(fare.adult)}
									</span>
								{/if}
							</a>
						</div>
					</div>
				{/each}
			</div>
		{/if}
	</div>
</div>
