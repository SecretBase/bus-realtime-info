<script lang="ts">
	import {
		getETA,
		getETAQueryKey,
		getRoute,
		getRoutesQueryKey,
		getStop,
		getStopQueryKey
	} from '$lib/api/ctb';
	import {
		getStop as getKMBStop,
		getETA as getKmbETA,
		getRoute as getKMBRoute
	} from '$lib/api/kmb';
	import type { APIResponse } from '$lib/api/common/types';
	import type { Direction, OperatorId, Route } from '$lib/api/ctb/types';
	import { createQuery } from '@tanstack/svelte-query';
	import LoadingSkeleton from '$lib/components/LoadingSkeleton.svelte';
	import * as m from '$lib/paraglide/messages.js';
	import { localizeHref } from '$lib/paraglide/runtime';
	import { companyFromParam, getCompanyName, isCtb } from '$lib/utils/company';
	import {
		formatEtaMinutes,
		isArrivalMoreThanOneMinuteAway,
		sortEta
	} from '$lib/utils/eta';
	import { favoriteDirectionDest } from '$lib/utils/favorite-destination';
	import { getDestination, getStopName } from '$lib/utils/localized';
	import { REFETCH_EVERY_TEN_SECONDS } from '$lib/constants';
	import type { Snippet } from 'svelte';

	const {
		stopId,
		companyId,
		route,
		direction,
		maxEtas = 3,
		onRemove,
		pinned,
		onTogglePin,
		dragHandle
	} = $props<{
		stopId: string;
		companyId: OperatorId;
		route: string;
		direction?: Direction;
		maxEtas?: number;
		onRemove: () => void;
		pinned?: boolean;
		onTogglePin?: () => void;
		dragHandle?: Snippet;
	}>();

	const operatorId = $derived(companyFromParam(companyId));

	const stopQuery = $derived(
		createQuery({
			queryKey: [...getStopQueryKey({ stopId }), operatorId],
			queryFn: () =>
				isCtb(operatorId) ? getStop({ stopId }) : getKMBStop({ stop: stopId })
		})
	);

	const routeQuery = $derived(
		createQuery({
			enabled: Boolean(direction),
			staleTime: Infinity,
			queryKey: [
				...getRoutesQueryKey({
					companyId: 'CTB',
					route,
					direction
				}),
				operatorId
			],
			queryFn: () =>
				isCtb(operatorId)
					? getRoute({ companyId: 'CTB', route })
					: (getKMBRoute({
							direction: direction as Direction,
							route,
							serviceType: '1'
						}) as unknown as Promise<APIResponse<Route, 'RouteList' | 'Route'>>)
		})
	);

	const etaQuery = $derived(
		createQuery({
			queryKey: [
				...getETAQueryKey({
					companyId: operatorId,
					stopId,
					route
				}),
				direction ?? 'all'
			],
			refetchInterval: REFETCH_EVERY_TEN_SECONDS,
			queryFn: async () => {
				if (isCtb(operatorId)) {
					const response = await getETA({
						companyId: operatorId,
						stopId,
						route
					});
					if (!direction) return response;
					const dir = direction === 'inbound' ? 'I' : 'O';
					return {
						...response,
						data: (response.data ?? []).filter((eta) => eta.dir === dir)
					};
				}

				const response = await getKmbETA({ stop: stopId });
				let data = response.data.filter(
					(eta: { route: string }) => eta.route === route
				);
				if (direction) {
					const dir = direction === 'inbound' ? 'I' : 'O';
					data = data.filter((eta: { dir: string }) => eta.dir === dir);
				}
				return { ...response, data };
			}
		})
	);

	const stopEtas = $derived(sortEta($etaQuery?.data?.data)?.slice(0, maxEtas));
	const destFields = $derived(
		favoriteDirectionDest(operatorId, direction, $routeQuery.data?.data)
	);
	const destination = $derived(
		destFields ? getDestination(destFields) : undefined
	);
	const stopName = $derived(
		$stopQuery.data?.data ? getStopName($stopQuery.data.data) : ''
	);
	const stopHref = $derived(
		localizeHref(
			`/${operatorId}/route/${route}/stop/${stopId}${direction ? `?direction=${direction}` : ''}`
		)
	);
</script>

{#if $etaQuery.isLoading || $stopQuery.isLoading || (direction && $routeQuery.isLoading)}
	<LoadingSkeleton numberOfSkeletonBar={2} />
{:else if $etaQuery.isError || $stopQuery.isError}
	<div class="rounded-xl bg-white p-4 shadow-md">
		<p class="text-vesuvius-900 text-base">{m.load_data_error()}</p>
	</div>
{:else if $etaQuery.isSuccess && $stopQuery.isSuccess}
	<article
		class="flex items-center rounded-xl bg-white shadow-md"
		style:--tag={`favorite-${operatorId}-${route}-${stopId}`}
	>
		{#if dragHandle}
			<div class="flex shrink-0 items-center pl-1">
				{@render dragHandle()}
			</div>
		{/if}
		<div class="min-w-0 flex-1">
		<div class="flex items-start gap-2 p-4 pb-3 {dragHandle ? 'pl-2' : ''}">
			<a
				href={stopHref}
				class="flex min-w-0 flex-1 gap-3 active:opacity-80"
				data-sveltekit-preload-data="hover"
			>
				<div class="shrink-0">
					<div
						class="text-vesuvius-900 text-xl font-bold leading-none tabular-nums"
						style:--tag={`route-${route}`}
					>
						{route}
					</div>
					<p class="text-vesuvius-700 mt-1 text-base">
						{getCompanyName(operatorId)}
					</p>
				</div>
				<div class="min-w-0 flex-1">
					<p
						class="text-vesuvius-900 text-base leading-tight font-bold text-balance"
						style:--tag={`stop-title-${stopId}`}
					>
						{destination ? m.direction_to({ destination }) : stopName}
					</p>
					{#if destination}
						<p class="text-vesuvius-700 mt-1 text-base leading-snug">
							{stopName}
						</p>
					{/if}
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
			class="flex flex-wrap gap-2 px-4 pb-4 active:opacity-80 {dragHandle ? 'pl-2' : ''}"
			data-sveltekit-preload-data="hover"
		>
			{#each stopEtas ?? [] as eta}
				{#if isArrivalMoreThanOneMinuteAway(eta.etaDate) && eta.eta !== null}
					<span
						class="bg-vesuvius-100 text-vesuvius-900 inline-block min-w-[4.5rem] rounded-full px-3 py-1.5 text-center text-base font-medium tabular-nums"
					>
						{formatEtaMinutes(new Date(eta.eta).getTime())}
					</span>
				{:else if eta.eta !== null}
					<span
						class="bg-vesuvius-100 inline-block min-w-[4.5rem] rounded-full px-3 py-1.5 text-center text-base font-medium"
					>
						<span class="animate-pulse font-bold text-red-600"
							>{m.arriving_soon()}</span
						>
					</span>
				{:else}
					<span
						class="bg-vesuvius-50 text-vesuvius-600 inline-block min-w-[4.5rem] rounded-full px-3 py-1.5 text-center text-base"
					>
						{m.no_service()}
					</span>
				{/if}
			{:else}
				<span
					class="bg-vesuvius-50 text-vesuvius-600 inline-block min-w-[4.5rem] rounded-full px-3 py-1.5 text-center text-base"
				>
					{m.no_service()}
				</span>
			{/each}
		</a>
		</div>
	</article>
{/if}
