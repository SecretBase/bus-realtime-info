<script lang="ts">
	import FavoriteCard from '$lib/components/FavoriteCard.svelte';
	import LrtFavoriteCard from '$lib/components/LrtFavoriteCard.svelte';
	import MtrFavoriteCard from '$lib/components/MtrFavoriteCard.svelte';
	import Button from '$lib/components/Button.svelte';
	import {
		favorites,
		favoriteSortMode,
		resolveFavoriteSortMode,
		type FavoriteSortMode,
		type FavoriteStop
	} from '$lib/stores/favorites';
	import {
		launchPage,
		resolveLaunchPage,
		type LaunchPage
	} from '$lib/stores/launch-page';
	import type { Direction } from '$lib/api/ctb/types';
	import { getLrtStations, getLrtStationsQueryKey } from '$lib/api/mtr/lrt';
	import { findLrtStation, lrtStationMatches } from '$lib/api/mtr/lrt-data';
	import { getMtrLineName, getMtrStationName } from '$lib/api/mtr/data';
	import * as m from '$lib/paraglide/messages.js';
	import { localizeHref } from '$lib/paraglide/runtime';
	import { createQuery } from '@tanstack/svelte-query';
	import {
		favoriteKey,
		moveFavorite,
		pinFavorite,
		reorderFavorite,
		sortFavorites,
		unpinFavorite
	} from '$lib/utils/route-sort';

	let filterString = $state('');
	let listEl: HTMLUListElement | undefined = $state();
	let drag = $state<{
		key: string;
		from: number;
		over: number;
		pinned: boolean;
		y: number;
		originY: number;
		slots: number[];
	} | null>(null);

	const sortMode = $derived(resolveFavoriteSortMode($favoriteSortMode));
	const customMode = $derived(sortMode === 'custom');
	const launch = $derived(resolveLaunchPage($launchPage));

	const lrtStationsQuery = createQuery({
		staleTime: Infinity,
		queryKey: getLrtStationsQueryKey(),
		queryFn: getLrtStations
	});

	const stops = $derived.by(() => {
		const query = filterString.trim().toLowerCase();
		const filtered = $favorites.stops.filter((stop) => {
			if (!query) return true;
			if (stop.routeId.toLowerCase().startsWith(query)) return true;
			if (stop.companyId === 'LRT') {
				const station = findLrtStation(
					$lrtStationsQuery.data ?? [],
					stop.stopId
				);
				return station
					? lrtStationMatches(station, filterString)
					: stop.stopId.toLowerCase().includes(query);
			}
			if (stop.companyId !== 'MTR') return false;
			return (
				getMtrStationName(stop.stopId).toLowerCase().includes(query) ||
				getMtrLineName(stop.routeId).toLowerCase().includes(query)
			);
		});
		return sortFavorites(filtered, sortMode);
	});

	function setLaunchPage(page: LaunchPage) {
		launchPage.set(page);
	}

	function setSortMode(mode: FavoriteSortMode) {
		favoriteSortMode.set(mode);
	}

	function removeFavorite(stop: FavoriteStop) {
		favorites.update((current) => ({
			...current,
			stops: current.stops.filter(
				(favorite) =>
					!(
						favorite.companyId === stop.companyId &&
						favorite.routeId === stop.routeId &&
						favorite.stopId === stop.stopId
					)
			)
		}));
	}

	function togglePin(stop: FavoriteStop) {
		favorites.update((current) => ({
			...current,
			stops: stop.pinned
				? unpinFavorite(current.stops, stop)
				: pinFavorite(current.stops, stop)
		}));
	}

	function pinBounds(pinned: boolean): [number, number] {
		let lo = -1;
		let hi = -1;
		for (let i = 0; i < stops.length; i++) {
			if (!!stops[i].pinned === pinned) {
				if (lo < 0) lo = i;
				hi = i;
			}
		}
		return lo < 0 ? [0, -1] : [lo, hi];
	}

	function hoverIndex(clientY: number, pinned: boolean): number {
		if (!drag) return 0;
		const [lo, hi] = pinBounds(pinned);
		if (hi < lo) return 0;
		let best = lo;
		for (let i = lo; i <= hi; i++) {
			if (clientY >= (drag.slots[i] ?? 0)) best = i;
		}
		return best;
	}

	function onHandlePointerDown(
		event: PointerEvent,
		index: number,
		stop: FavoriteStop
	) {
		if (event.button !== 0) return;
		event.preventDefault();
		(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
		const slots = listEl
			? [...listEl.querySelectorAll<HTMLElement>('[data-fav-index]')].map(
					(item) => {
						const rect = item.getBoundingClientRect();
						return rect.top + rect.height / 2;
					}
				)
			: [];
		drag = {
			key: favoriteKey(stop),
			from: index,
			over: index,
			pinned: Boolean(stop.pinned),
			y: 0,
			originY: event.clientY,
			slots
		};
	}

	function onHandlePointerMove(event: PointerEvent) {
		if (!drag) return;
		drag.y = event.clientY - drag.originY;
		drag.over = hoverIndex(event.clientY, drag.pinned);
	}

	function finishDrag(commit: boolean) {
		if (!drag) return;
		const target = stops[drag.from];
		const dest = drag.over;
		drag = null;
		if (!commit || !target) return;
		favorites.update((current) => ({
			...current,
			stops: reorderFavorite(current.stops, stops, target, dest)
		}));
	}

	function onHandleKeydown(event: KeyboardEvent, stop: FavoriteStop) {
		if (event.key === 'ArrowUp') {
			event.preventDefault();
			favorites.update((current) => ({
				...current,
				stops: moveFavorite(current.stops, stops, stop, -1)
			}));
		} else if (event.key === 'ArrowDown') {
			event.preventDefault();
			favorites.update((current) => ({
				...current,
				stops: moveFavorite(current.stops, stops, stop, 1)
			}));
		}
	}
</script>

<svelte:head>
	<title>{m.page_title_favorites()}</title>
</svelte:head>

<div
	class="grid-flow-cols routes-filter-grid grid h-full w-full max-w-md gap-4 px-4 py-4"
>
	<div class="grid w-full gap-2">
		<input
			type="text"
			placeholder={m.route_filter_placeholder()}
			bind:value={filterString}
			class="bg-vesuvius-700 min-w-[200px] rounded-xl border-b p-4 text-center text-white placeholder:text-white"
		/>
		{#if $favorites.stops.length > 0}
			<div
				class="grid w-full auto-cols-fr grid-flow-col gap-2"
				role="group"
				aria-label={m.sort_favorites_label()}
			>
				<Button
					type="button"
					class="px-2 py-1.5 text-xs"
					variant={sortMode === 'recent' ? 'primary' : 'secondary'}
					aria-pressed={sortMode === 'recent'}
					onclick={() => setSortMode('recent')}>{m.sort_recent()}</Button
				>
				<Button
					type="button"
					class="px-2 py-1.5 text-xs"
					variant={sortMode === 'route' ? 'primary' : 'secondary'}
					aria-pressed={sortMode === 'route'}
					onclick={() => setSortMode('route')}>{m.sort_route()}</Button
				>
				<Button
					type="button"
					class="px-2 py-1.5 text-xs"
					variant={sortMode === 'custom' ? 'primary' : 'secondary'}
					aria-pressed={sortMode === 'custom'}
					onclick={() => setSortMode('custom')}>{m.sort_custom()}</Button
				>
			</div>
		{/if}
	</div>

	<div class="no-scroll-bar min-h-0 w-full overflow-y-auto">
		{#if $favorites.stops.length === 0}
			<div class="rounded-xl bg-white p-6 text-center shadow-md">
				<p class="text-vesuvius-900">{m.favorites_empty()}</p>
				<a
					href={localizeHref('/')}
					class="text-vesuvius-700 mt-4 inline-block text-sm underline"
				>
					{m.browse_routes()}
				</a>
			</div>
		{:else if stops.length === 0}
			<div class="rounded-xl bg-white p-6 text-center shadow-md">
				<p class="text-vesuvius-900">{m.no_matching_routes()}</p>
			</div>
		{:else}
			<ul
				bind:this={listEl}
				class="flex flex-col gap-3"
				class:select-none={drag}
			>
				{#each stops as stop, index (stop.companyId + stop.routeId + stop.stopId)}
					{@const isDragging = drag?.key === favoriteKey(stop)}
					<li
						data-fav-index={index}
						class={isDragging ? 'relative z-10' : ''}
						style:transform={isDragging
							? `translateY(${drag?.y ?? 0}px)`
							: undefined}
					>
						{#snippet dragHandle()}
							<button
								type="button"
								class="text-vesuvius-500 hover:text-vesuvius-800 flex h-11 w-4 shrink-0 cursor-grab touch-none items-center justify-center rounded-sm active:cursor-grabbing {isDragging
									? 'text-vesuvius-800'
									: ''}"
								aria-label={m.drag_to_reorder()}
								onpointerdown={(event) =>
									onHandlePointerDown(event, index, stop)}
								onpointermove={onHandlePointerMove}
								onpointerup={() => finishDrag(true)}
								onpointercancel={() => finishDrag(false)}
								onkeydown={(event) => onHandleKeydown(event, stop)}
							>
								<svg
									xmlns="http://www.w3.org/2000/svg"
									viewBox="0 0 16 24"
									fill="currentColor"
									class="h-5 w-3"
									aria-hidden="true"
								>
									<circle cx="5" cy="5" r="1.5" />
									<circle cx="11" cy="5" r="1.5" />
									<circle cx="5" cy="12" r="1.5" />
									<circle cx="11" cy="12" r="1.5" />
									<circle cx="5" cy="19" r="1.5" />
									<circle cx="11" cy="19" r="1.5" />
								</svg>
							</button>
						{/snippet}
						{#if drag && drag.over === index && drag.from !== index}
							<div
								class="bg-vesuvius-500 mb-1 h-1 rounded-full"
								aria-hidden="true"
							></div>
						{/if}
						<div
							class="rounded-xl {isDragging
								? 'ring-vesuvius-500 shadow-xl ring-2'
								: ''}"
						>
							{#if stop.companyId === 'MTR'}
								<MtrFavoriteCard
									line={stop.routeId}
									station={stop.stopId}
									onRemove={() => removeFavorite(stop)}
									pinned={customMode ? Boolean(stop.pinned) : undefined}
									onTogglePin={customMode ? () => togglePin(stop) : undefined}
									dragHandle={customMode ? dragHandle : undefined}
								/>
							{:else if stop.companyId === 'LRT'}
								<LrtFavoriteCard
									stationId={stop.stopId}
									onRemove={() => removeFavorite(stop)}
									pinned={customMode ? Boolean(stop.pinned) : undefined}
									onTogglePin={customMode ? () => togglePin(stop) : undefined}
									dragHandle={customMode ? dragHandle : undefined}
								/>
							{:else}
								<FavoriteCard
									stopId={stop.stopId}
									companyId={stop.companyId}
									route={stop.routeId}
									direction={stop.direction as Direction}
									onRemove={() => removeFavorite(stop)}
									pinned={customMode ? Boolean(stop.pinned) : undefined}
									onTogglePin={customMode ? () => togglePin(stop) : undefined}
									dragHandle={customMode ? dragHandle : undefined}
								/>
							{/if}
						</div>
					</li>
				{/each}
			</ul>
		{/if}
		<div
			class="text-vesuvius-600 mt-4 flex flex-wrap items-baseline gap-x-1.5 gap-y-1 px-1 text-xs"
			role="group"
			aria-label={m.launch_setting_label()}
		>
			<span>{m.launch_setting_label()}</span>
			<button
				type="button"
				class="rounded-sm px-1 py-0.5 {launch === 'home'
					? 'text-vesuvius-900 font-medium'
					: 'text-vesuvius-500'}"
				aria-pressed={launch === 'home'}
				onclick={() => setLaunchPage('home')}>{m.launch_home()}</button
			>
			<span class="text-vesuvius-400" aria-hidden="true">/</span>
			<button
				type="button"
				class="rounded-sm px-1 py-0.5 {launch === 'favorites'
					? 'text-vesuvius-900 font-medium'
					: 'text-vesuvius-500'}"
				aria-pressed={launch === 'favorites'}
				onclick={() => setLaunchPage('favorites')}>{m.launch_favorites()}</button
			>
		</div>
	</div>
</div>
