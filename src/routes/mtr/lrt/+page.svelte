<script lang="ts">
	import { getLrtStations, getLrtStationsQueryKey } from '$lib/api/mtr/lrt';
	import {
		getLrtStationName,
		LRT_LINE_COLOR,
		lrtStationMatches
	} from '$lib/api/mtr/lrt-data';
	import Button from '$lib/components/Button.svelte';
	import LoadingSkeleton from '$lib/components/LoadingSkeleton.svelte';
	import LrtBadge from '$lib/components/LrtBadge.svelte';
	import * as m from '$lib/paraglide/messages.js';
	import { localizeHref } from '$lib/paraglide/runtime';
	import { createQuery } from '@tanstack/svelte-query';

	let filter = $state('');

	const stationsQuery = createQuery({
		staleTime: Infinity,
		queryKey: getLrtStationsQueryKey(),
		queryFn: getLrtStations
	});

	const stations = $derived(
		($stationsQuery.data ?? []).filter((station) =>
			lrtStationMatches(station, filter)
		)
	);
</script>

<svelte:head>
	<title>{m.page_title_lrt()}</title>
</svelte:head>

<div
	class="routes-filter-grid grid h-full w-full max-w-md justify-center gap-4 px-4 py-4"
>
	<div class="w-full">
		<a href={localizeHref('/mtr')}>
			<h1
				class="mb-4 flex w-full items-center justify-center gap-2 rounded-xl bg-white px-6 py-4 text-2xl shadow-md"
			>
				<LrtBadge />
			</h1>
		</a>
		<input
			type="text"
			placeholder={m.lrt_filter_placeholder()}
			bind:value={filter}
			class="bg-vesuvius-700 mb-4 w-full rounded-xl border-b p-4 text-center text-white placeholder:text-white"
		/>
	</div>

	<div class="min-h-0 w-full">
		{#if $stationsQuery.isLoading}
			<LoadingSkeleton />
		{:else if $stationsQuery.isError}
			<div class="rounded-xl bg-white p-6 text-center shadow-md">
				<p class="text-vesuvius-900">{m.error_occurred()}</p>
				<Button
					type="button"
					variant="primary"
					class="mt-4 px-6 py-3"
					onclick={() => $stationsQuery.refetch()}>{m.retry()}</Button
				>
			</div>
		{:else if stations.length === 0}
			<div class="rounded-xl bg-white p-6 text-center shadow-md">
				<p class="text-vesuvius-900">{m.no_matching_lrt()}</p>
			</div>
		{:else}
			<ul class="no-scroll-bar h-full overflow-auto">
				{#each stations as station (station.id)}
					<li class="mb-4">
						<a
							href={localizeHref(`/mtr/lrt/${station.id}`)}
							class="flex items-center gap-3 rounded-lg bg-white p-4 shadow-md hover:shadow-lg"
							data-sveltekit-preload-data="hover"
						>
							<span
								class="h-3 w-3 shrink-0 rounded-full"
								style:background-color={LRT_LINE_COLOR}
								aria-hidden="true"
							></span>
							<span class="text-vesuvius-900 font-medium">
								{getLrtStationName(station)}
							</span>
						</a>
					</li>
				{/each}
			</ul>
		{/if}
	</div>
</div>
