<script lang="ts">
	import {
		formatClock,
		type HeadwayDays,
		type HeadwayPeriod
	} from '$lib/headway';
	import * as m from '$lib/paraglide/messages.js';
	import Button from './Button.svelte';
	import LoadingSkeleton from './LoadingSkeleton.svelte';

	const {
		loading = false,
		error = false,
		onretry,
		days
	}: {
		loading?: boolean;
		error?: boolean;
		onretry?: () => void;
		days?: HeadwayDays;
	} = $props();

	const rows = $derived.by(() => {
		const list: { key: string; period: HeadwayPeriod; label: string }[] = [];
		if (days?.weekday) {
			list.push({
				key: 'weekday',
				period: days.weekday,
				label: m.service_weekday()
			});
		}
		if (days?.saturday) {
			list.push({
				key: 'saturday',
				period: days.saturday,
				label: m.service_saturday()
			});
		}
		if (days?.sunday) {
			list.push({
				key: 'sunday',
				period: days.sunday,
				label: m.service_sunday()
			});
		}
		return list;
	});

	function headwayLabel(period: HeadwayPeriod) {
		return period.headwayMin === period.headwayMax
			? m.service_headway_exact({ minutes: period.headwayMin })
			: m.service_headway({
					min: period.headwayMin,
					max: period.headwayMax
				});
	}
</script>

<section class="rounded-xl bg-white p-4 shadow-md">
	<h2 class="text-vesuvius-900 mb-1 text-sm font-medium">
		{m.service_hours()}
	</h2>
	<p class="mb-3 text-xs text-gray-600">{m.service_hours_note()}</p>
	{#if loading}
		<LoadingSkeleton skeletonHeightClass="h-14" numberOfSkeletonBar={1} />
	{:else if error}
		<p class="text-vesuvius-900">{m.service_hours_unavailable()}</p>
		{#if onretry}
			<Button
				type="button"
				variant="primary"
				class="mt-3 px-6 py-3"
				onclick={onretry}>{m.retry()}</Button
			>
		{/if}
	{:else if rows.length === 0}
		<p class="text-gray-600">{m.service_hours_unavailable()}</p>
	{:else}
		<dl class="grid gap-2 text-sm">
			{#each rows as { key, period, label } (key)}
				<div class="flex items-start justify-between gap-3">
					<dt class="text-gray-600">{label}</dt>
					<dd class="text-vesuvius-900 text-end tabular-nums">
						<div>
							{m.service_period({
								start: formatClock(period.start),
								end: formatClock(period.end)
							})}
						</div>
						<div class="text-xs text-gray-600">{headwayLabel(period)}</div>
					</dd>
				</div>
			{/each}
		</dl>
	{/if}
</section>
