<script lang="ts">
	import { page } from '$app/stores';
	import {
		getLrtSchedule,
		getLrtScheduleQueryKey,
		getLrtStations,
		getLrtStationsQueryKey,
		isLrtScheduleOk,
		lrtTrainDest,
		lrtTrainTime,
		type LrtPlatform
	} from '$lib/api/mtr/lrt';
	import { findLrtStation, getLrtStationName } from '$lib/api/mtr/lrt-data';
	import Button from '$lib/components/Button.svelte';
	import LoadingSkeleton from '$lib/components/LoadingSkeleton.svelte';
	import LrtBadge from '$lib/components/LrtBadge.svelte';
	import { REFETCH_EVERY_TEN_SECONDS } from '$lib/constants';
	import * as m from '$lib/paraglide/messages.js';
	import { localizeHref } from '$lib/paraglide/runtime';
	import { favorites, touchFavorite } from '$lib/stores/favorites';
	import { createQuery } from '@tanstack/svelte-query';

	const stationId = $derived($page.params.station ?? '');

	const stationsQuery = createQuery({
		staleTime: Infinity,
		queryKey: getLrtStationsQueryKey(),
		queryFn: getLrtStations
	});

	const station = $derived(findLrtStation($stationsQuery.data ?? [], stationId));

	const etaQuery = $derived(
		createQuery({
			queryKey: getLrtScheduleQueryKey(stationId),
			enabled: Boolean(stationId),
			refetchInterval: REFETCH_EVERY_TEN_SECONDS,
			retry: 1,
			queryFn: () => getLrtSchedule(stationId)
		})
	);

	const platforms = $derived(
		($etaQuery.data?.platform_list ?? []).filter(
			(platform) => (platform.route_list?.length ?? 0) > 0
		)
	);

	function platformTrains(platform: LrtPlatform) {
		return platform.route_list ?? [];
	}

	const matchFavorite = (stop: (typeof $favorites.stops)[number]) =>
		stop.companyId === 'LRT' &&
		stop.routeId === 'LRT' &&
		stop.stopId === stationId;

	const hasFavorite = $derived($favorites.stops.some(matchFavorite));

	$effect(() => {
		touchFavorite({
			companyId: 'LRT',
			routeId: 'LRT',
			stopId: stationId
		});
	});

	function toggleFavorite() {
		if (hasFavorite) {
			favorites.update((current) => ({
				...current,
				stops: current.stops.filter((stop) => !matchFavorite(stop))
			}));
			return;
		}

		favorites.update((current) => ({
			...current,
			stops: current.stops.concat({
				companyId: 'LRT',
				routeId: 'LRT',
				stopId: stationId,
				lastViewedAt: Date.now()
			})
		}));
	}
</script>

<svelte:head>
	<title>
		{m.page_title_lrt_station({
			station: station ? getLrtStationName(station) : stationId
		})}
	</title>
</svelte:head>

<div
	class="routes-filter-grid grid h-full min-h-0 w-full max-w-md gap-4 px-4 py-4"
>
	<div class="w-full min-w-xs">
		<a href={localizeHref('/mtr/lrt')}>
			<h1
				class="mb-4 flex w-full items-center justify-center gap-2 rounded-xl bg-white px-6 py-4 text-2xl shadow-md"
			>
				<LrtBadge />
			</h1>
		</a>
	</div>

	<div class="no-scroll-bar min-h-0 w-full overflow-y-auto">
		{#if $stationsQuery.isSuccess && !station}
			<div class="rounded-xl bg-white p-6 text-center shadow-md">
				<p class="text-vesuvius-900">{m.error_occurred()}</p>
				<a
					href={localizeHref('/mtr/lrt')}
					class="text-vesuvius-700 mt-4 inline-block text-sm underline"
				>
					{m.browse_lrt()}
				</a>
			</div>
		{:else}
			<div
				class="bg-vesuvius-400 text-vesuvius-900 flex items-stretch rounded-sm shadow-md"
			>
				<div class="min-w-0 flex-1 p-4 text-center">
					{station ? getLrtStationName(station) : stationId}
				</div>
				<button
					type="button"
					class="flex w-12 shrink-0 items-center justify-center"
					onclick={toggleFavorite}
				>
					<svg
						xmlns="http://www.w3.org/2000/svg"
						height="1em"
						viewBox="0 0 512 512"
						class={`${
							hasFavorite ? 'fill-red-600' : 'fill-white'
						} h-5 w-5`}
					>
						<path
							d="M47.6 300.4L228.3 469.1c7.5 7 17.4 10.9 27.7 10.9s20.2-3.9 27.7-10.9L464.4 300.4c30.4-28.3 47.6-68 47.6-109.5v-5.8c0-69.9-50.5-129.5-119.4-141C347 36.5 300.6 51.4 268 84L256 96 244 84c-32.6-32.6-79-47.5-124.6-39.9C50.5 55.6 0 115.2 0 185.1v5.8c0 41.5 17.2 81.2 47.6 109.5z"
						/>
					</svg>
					<span class="sr-only"
						>{hasFavorite
							? m.remove_from_favorites()
							: m.add_to_favorites()}</span
					>
				</button>
			</div>

			{#if $etaQuery.isLoading}
				<div class="mt-4">
					<LoadingSkeleton skeletonHeightClass="h-14" />
				</div>
			{:else if $etaQuery.isError}
				<div class="mt-4 rounded-xl bg-white p-6 text-center shadow-md">
					<p class="text-vesuvius-900">{m.eta_load_error()}</p>
					<Button
						type="button"
						variant="primary"
						class="mt-4 px-6 py-3"
						onclick={() => $etaQuery.refetch()}>{m.retry()}</Button
					>
				</div>
			{:else if $etaQuery.isSuccess}
				{#if !isLrtScheduleOk($etaQuery.data)}
					<div class="mt-4 rounded-xl bg-white p-6 text-center shadow-md">
						<p class="text-vesuvius-900">{m.eta_load_error()}</p>
						<Button
							type="button"
							variant="primary"
							class="mt-4 px-6 py-3"
							onclick={() => $etaQuery.refetch()}>{m.retry()}</Button
						>
					</div>
				{:else if platforms.length === 0}
					<div class="mt-4 rounded-xl bg-white p-6 text-center shadow-md">
						<p class="text-vesuvius-900">{m.no_service()}</p>
					</div>
				{:else}
					{#each platforms as platform (platform.platform_id)}
						<section class="mt-4">
							<h2 class="text-vesuvius-900 mb-2 text-sm font-medium">
								{m.mtr_platform({ platform: String(platform.platform_id) })}
							</h2>
							<ul class="grid auto-rows-min gap-4">
								{#each platformTrains(platform) as train, index (`${platform.platform_id}-${train.route_no}-${train.time_ch}-${index}`)}
									<li
										class="flex items-center justify-between gap-4 rounded-lg bg-white p-2 shadow-md"
									>
										<span
											class="bg-vesuvius-300 text-vesuvius-900 inline-block min-w-[4.75rem] rounded-full px-3 py-2.5 text-center text-lg font-semibold tabular-nums"
										>
											{lrtTrainTime(train)}
										</span>
										<span class="flex-1 text-center">
											<div class="flex flex-col gap-1">
												<span class="font-medium">{lrtTrainDest(train)}</span>
												<span class="text-sm text-gray-600"
													>{m.lrt_route({ route: train.route_no })}</span
												>
											</div>
										</span>
									</li>
								{/each}
							</ul>
						</section>
					{/each}
				{/if}
			{/if}
		{/if}
	</div>
</div>
