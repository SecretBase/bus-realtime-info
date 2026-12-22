<script lang="ts">
	import {
		getLrtSchedule,
		getLrtScheduleQueryKey,
		getLrtStations,
		getLrtStationsQueryKey,
		isLrtScheduleOk,
		lrtTrainDest,
		lrtTrainTime
	} from '$lib/api/mtr/lrt';
	import { findLrtStation, getLrtStationName } from '$lib/api/mtr/lrt-data';
	import LrtBadge from '$lib/components/LrtBadge.svelte';
	import LoadingSkeleton from '$lib/components/LoadingSkeleton.svelte';
	import { REFETCH_EVERY_TEN_SECONDS } from '$lib/constants';
	import * as m from '$lib/paraglide/messages.js';
	import { localizeHref } from '$lib/paraglide/runtime';
	import { createQuery } from '@tanstack/svelte-query';
	import type { Snippet } from 'svelte';

	const { stationId, onRemove, pinned, onTogglePin, dragHandle } = $props<{
		stationId: string;
		onRemove: () => void;
		pinned?: boolean;
		onTogglePin?: () => void;
		dragHandle?: Snippet;
	}>();

	const stationsQuery = createQuery({
		staleTime: Infinity,
		queryKey: getLrtStationsQueryKey(),
		queryFn: getLrtStations
	});

	const station = $derived(
		findLrtStation($stationsQuery.data ?? [], stationId)
	);

	const etaQuery = $derived(
		createQuery({
			queryKey: getLrtScheduleQueryKey(stationId),
			enabled: Boolean(stationId),
			refetchInterval: REFETCH_EVERY_TEN_SECONDS,
			retry: 1,
			queryFn: () => getLrtSchedule(stationId)
		})
	);

	const trains = $derived(
		($etaQuery.data?.platform_list ?? []).flatMap(
			(platform) => platform.route_list ?? []
		)
	);
	const shown = $derived(trains.slice(0, 4));
	const stopHref = $derived(localizeHref(`/mtr/lrt/${stationId}`));
</script>

{#if $stationsQuery.isLoading || $etaQuery.isLoading}
	<LoadingSkeleton numberOfSkeletonBar={2} />
{:else if $etaQuery.isError || ($stationsQuery.isSuccess && !station)}
	<div class="rounded-xl bg-white p-4 shadow-md">
		<p class="text-vesuvius-900 text-sm">{m.load_data_error()}</p>
	</div>
{:else}
	<article class="flex items-center rounded-xl bg-white shadow-md">
		{#if dragHandle}
			<div class="flex shrink-0 items-center pl-1">
				{@render dragHandle()}
			</div>
		{/if}
		<div class="min-w-0 flex-1">
			<div class="flex items-start gap-2 p-4 pb-3">
				<a
					href={stopHref}
					class="min-w-0 flex-1 active:opacity-80"
					data-sveltekit-preload-data="hover"
				>
					<div class="mb-1 flex items-center gap-2">
						<LrtBadge />
						<p class="text-vesuvius-700 truncate text-sm">
							{station ? getLrtStationName(station) : stationId}
						</p>
					</div>
				</a>
				<div class="-mt-1 -mr-1 flex shrink-0">
					{#if onTogglePin}
						<button
							type="button"
							class="flex h-11 w-11 items-center justify-center rounded-full transition-colors {pinned
								? 'text-vesuvius-800 hover:bg-vesuvius-100'
								: 'text-vesuvius-500 hover:bg-vesuvius-100 hover:text-vesuvius-700'}"
							aria-label={pinned ? m.unpin_favorite() : m.pin_favorite()}
							aria-pressed={Boolean(pinned)}
							onclick={onTogglePin}
						>
							<svg
								xmlns="http://www.w3.org/2000/svg"
								viewBox="0 0 24 24"
								fill={pinned ? 'currentColor' : 'none'}
								stroke="currentColor"
								stroke-width="2"
								class="h-5 w-5"
								aria-hidden="true"
							>
								<path
									d="M16 3v4.5c0 .8.4 1.5 1 2L19 12v2h-5.5V21l-1.5 1-1.5-1v-7H5v-2l2-2.5c.6-.5 1-1.2 1-2V3h8z"
								/>
							</svg>
						</button>
					{/if}
					<button
						type="button"
						class="text-vesuvius-500 hover:bg-vesuvius-100 hover:text-vesuvius-700 flex h-11 w-11 items-center justify-center rounded-full transition-colors"
						aria-label={m.remove_favorite_aria()}
						onclick={onRemove}
					>
						<svg
							xmlns="http://www.w3.org/2000/svg"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="2"
							stroke-linecap="round"
							class="h-5 w-5"
							aria-hidden="true"
						>
							<path d="M18 6 6 18M6 6l12 12" />
						</svg>
					</button>
				</div>
			</div>
			<a
				href={stopHref}
				class="flex flex-wrap gap-2 px-4 pb-4 active:opacity-80"
				data-sveltekit-preload-data="hover"
			>
				{#if $etaQuery.isSuccess && isLrtScheduleOk($etaQuery.data) && shown.length > 0}
					{#each shown as train, index (`${train.route_no}-${train.time_ch}-${index}`)}
						<span
							class="bg-vesuvius-100 text-vesuvius-900 inline-flex min-w-[4.5rem] flex-col rounded-full px-3 py-1.5 text-center text-sm font-medium"
						>
							<span class="tabular-nums">{lrtTrainTime(train)}</span>
							<span class="text-vesuvius-700 text-xs font-normal"
								>{lrtTrainDest(train)}</span
							>
						</span>
					{/each}
				{:else}
					<span
						class="bg-vesuvius-50 text-vesuvius-600 inline-block min-w-[4.5rem] rounded-full px-3 py-1.5 text-center text-sm"
					>
						{m.no_service()}
					</span>
				{/if}
			</a>
		</div>
	</article>
{/if}
