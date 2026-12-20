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
				class="bg-vesuvius-400 text-vesuvius-900 rounded-sm p-4 text-center shadow-md"
			>
				{station ? getLrtStationName(station) : stationId}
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
											class="bg-vesuvius-300 inline-block min-w-[76px] rounded-full px-3 py-2 text-center tabular-nums"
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
