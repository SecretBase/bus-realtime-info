<script lang="ts">
	import {
		formatClock,
		type HeadwayDays,
		type HeadwayPeriod
	} from '$lib/headway';
	import {
		getHkHolidaysQueryKey,
		getHkPublicHolidays,
		hkCalendarParts,
		serviceDayKind
	} from '$lib/holidays';
	import * as m from '$lib/paraglide/messages.js';
	import { createQuery } from '@tanstack/svelte-query';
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

	const holidaysQuery = createQuery({
		staleTime: 24 * 60 * 60 * 1000,
		queryKey: getHkHolidaysQueryKey(),
		queryFn: getHkPublicHolidays,
		retry: 1
	});

	const todayKind = $derived(serviceDayKind(new Date(), $holidaysQuery.data));
	const todayIsHoliday = $derived(
		Boolean($holidaysQuery.data?.includes(hkCalendarParts().iso))
	);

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
	<p class="mb-3 text-xs text-gray-600">
		{m.service_hours_note()}
		{m.service_holiday_follows_sunday()}
	</p>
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
		<dl class="grid gap-1.5 text-sm">
			{#each rows as { key, period, label } (key)}
				{@const isToday = key === todayKind}
				<div
					class="flex items-start justify-between gap-3 rounded-md px-3 py-2 {isToday
						? 'bg-vesuvius-100 ring-1 ring-vesuvius-300'
						: ''}"
				>
					<dt class="flex min-w-0 flex-wrap items-center gap-1.5 {isToday
						? 'text-vesuvius-900 font-medium'
						: 'text-gray-600'}">
						{label}
						{#if isToday}
							<span
								class="bg-vesuvius-400 text-vesuvius-900 rounded-full px-2 py-0.5 text-xs font-medium"
							>
								{todayIsHoliday
									? m.service_today_holiday()
									: m.service_today()}
							</span>
						{/if}
					</dt>
					<dd class="text-vesuvius-900 shrink-0 text-end tabular-nums">
						<div>
							{m.service_period({
								start: formatClock(period.start),
								end: formatClock(period.end)
							})}
						</div>
						<div class="text-xs font-normal text-gray-600">
							{headwayLabel(period)}
						</div>
					</dd>
				</div>
			{/each}
		</dl>
	{/if}
</section>
