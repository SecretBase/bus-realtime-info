<script lang="ts">
	import * as m from '$lib/paraglide/messages.js';
	import { getLocale } from '$lib/paraglide/runtime';
	import type { TrafficIncident } from '$lib/traffic-news';
	import Button from './Button.svelte';
	import LoadingSkeleton from './LoadingSkeleton.svelte';

	const {
		loading = false,
		error = false,
		onretry,
		incidents = []
	}: {
		loading?: boolean;
		error?: boolean;
		onretry?: () => void;
		incidents?: TrafficIncident[];
	} = $props();

	const english = $derived(getLocale() === 'en');
</script>

<section class="rounded-xl bg-white p-4 shadow-md">
	<h2 class="text-vesuvius-900 mb-3 text-sm font-medium">
		{m.traffic_news()}
	</h2>
	{#if loading}
		<LoadingSkeleton skeletonHeightClass="h-14" numberOfSkeletonBar={1} />
	{:else if error}
		<p class="text-vesuvius-900">{m.traffic_news_error()}</p>
		{#if onretry}
			<Button
				type="button"
				variant="primary"
				class="mt-3 px-6 py-3"
				onclick={onretry}>{m.retry()}</Button
			>
		{/if}
	{:else if incidents.length === 0}
		<p class="text-gray-600">{m.traffic_news_none()}</p>
	{:else}
		<ul class="grid gap-3">
			{#each incidents as incident (incident.id)}
				<li class="border-vesuvius-100 rounded-sm border p-3">
					<p class="text-vesuvius-900 font-medium">
						{english ? incident.headingEn : incident.headingCn}
					</p>
					{#if (english ? incident.detailEn : incident.detailCn)}
						<p class="mt-1 text-sm text-gray-700">
							{english ? incident.detailEn : incident.detailCn}
						</p>
					{/if}
					<p class="mt-2 whitespace-pre-wrap text-sm text-gray-700">
						{english ? incident.contentEn : incident.contentCn}
					</p>
					<div class="mt-2 flex flex-wrap gap-x-3 text-xs text-gray-600">
						{#if incident.announced}
							<span class="tabular-nums">{incident.announced.replace('T', ' ')}</span>
						{/if}
						{#if (english ? incident.statusEn : incident.statusCn)}
							<span>{english ? incident.statusEn : incident.statusCn}</span>
						{/if}
					</div>
				</li>
			{/each}
		</ul>
	{/if}
</section>
