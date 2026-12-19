<script lang="ts">
	import FavoriteCard from '$lib/components/FavoriteCard.svelte';
	import MtrFavoriteCard from '$lib/components/MtrFavoriteCard.svelte';
	import Button from '$lib/components/Button.svelte';
	import {
		favorites,
		favoriteSortMode,
		resolveFavoriteSortMode,
		type FavoriteSortMode,
		type FavoriteStop
	} from '$lib/stores/favorites';
	import type { Direction } from '$lib/api/ctb/types';
	import { getMtrLineName, getMtrStationName } from '$lib/api/mtr/data';
	import * as m from '$lib/paraglide/messages.js';
	import { localizeHref } from '$lib/paraglide/runtime';
	import {
		moveFavorite,
		pinFavorite,
		sortFavorites,
		unpinFavorite
	} from '$lib/utils/route-sort';

	let filterString = $state('');

	const sortMode = $derived(resolveFavoriteSortMode($favoriteSortMode));

	const stops = $derived.by(() => {
		const query = filterString.trim().toLowerCase();
		const filtered = $favorites.stops.filter((stop) => {
			if (!query) return true;
			if (stop.routeId.toLowerCase().startsWith(query)) return true;
			if (stop.companyId !== 'MTR') return false;
			return (
				getMtrStationName(stop.stopId).toLowerCase().includes(query) ||
				getMtrLineName(stop.routeId).toLowerCase().includes(query)
			);
		});
		return sortFavorites(filtered, sortMode);
	});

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

	function move(stop: FavoriteStop, delta: -1 | 1) {
		favorites.update((current) => ({
			...current,
			stops: moveFavorite(current.stops, stops, stop, delta)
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
					class="px-2 py-3 text-sm"
					variant={sortMode === 'recent' ? 'primary' : 'secondary'}
					aria-pressed={sortMode === 'recent'}
					onclick={() => setSortMode('recent')}>{m.sort_recent()}</Button
				>
				<Button
					type="button"
					class="px-2 py-3 text-sm"
					variant={sortMode === 'route' ? 'primary' : 'secondary'}
					aria-pressed={sortMode === 'route'}
					onclick={() => setSortMode('route')}>{m.sort_route()}</Button
				>
				<Button
					type="button"
					class="px-2 py-3 text-sm"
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
			<ul class="flex flex-col gap-3">
				{#each stops as stop, index (stop.companyId + stop.routeId + stop.stopId)}
					<li class="flex items-stretch gap-2">
						{#if sortMode === 'custom'}
							<div class="flex shrink-0 flex-col gap-1">
								<button
									type="button"
									class="flex h-11 w-11 items-center justify-center rounded-lg shadow-md {stop.pinned
										? 'bg-vesuvius-200 text-vesuvius-900'
										: 'bg-white text-vesuvius-700'}"
									aria-label={stop.pinned ? m.unpin_favorite() : m.pin_favorite()}
									aria-pressed={Boolean(stop.pinned)}
									onclick={() => togglePin(stop)}
								>
									<svg
										xmlns="http://www.w3.org/2000/svg"
										viewBox="0 0 24 24"
										fill={stop.pinned ? 'currentColor' : 'none'}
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
								<button
									type="button"
									class="flex h-11 w-11 items-center justify-center rounded-lg bg-white shadow-md text-vesuvius-700 disabled:opacity-40"
									aria-label={m.move_favorite_up()}
									disabled={index === 0 ||
										Boolean(stop.pinned) !== Boolean(stops[index - 1]?.pinned)}
									onclick={() => move(stop, -1)}
								>
									<svg
										xmlns="http://www.w3.org/2000/svg"
										viewBox="0 0 24 24"
										fill="none"
										stroke="currentColor"
										stroke-width="2"
										class="h-5 w-5"
										aria-hidden="true"
									>
										<path d="M6 15l6-6 6 6" />
									</svg>
								</button>
								<button
									type="button"
									class="flex h-11 w-11 items-center justify-center rounded-lg bg-white shadow-md text-vesuvius-700 disabled:opacity-40"
									aria-label={m.move_favorite_down()}
									disabled={index === stops.length - 1 ||
										Boolean(stop.pinned) !== Boolean(stops[index + 1]?.pinned)}
									onclick={() => move(stop, 1)}
								>
									<svg
										xmlns="http://www.w3.org/2000/svg"
										viewBox="0 0 24 24"
										fill="none"
										stroke="currentColor"
										stroke-width="2"
										class="h-5 w-5"
										aria-hidden="true"
									>
										<path d="M6 9l6 6 6-6" />
									</svg>
								</button>
							</div>
						{/if}
						<div class="min-w-0 flex-1">
							{#if stop.companyId === 'MTR'}
								<MtrFavoriteCard
									line={stop.routeId}
									station={stop.stopId}
									onRemove={() => removeFavorite(stop)}
								/>
							{:else}
								<FavoriteCard
									stopId={stop.stopId}
									companyId={stop.companyId}
									route={stop.routeId}
									direction={stop.direction as Direction}
									onRemove={() => removeFavorite(stop)}
								/>
							{/if}
						</div>
					</li>
				{/each}
			</ul>
		{/if}
	</div>
</div>
