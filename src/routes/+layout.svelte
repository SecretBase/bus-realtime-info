<script lang="ts">
	import type { Pathname } from '$app/types';
	import { resolve } from '$app/paths';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { launchPage, resolveLaunchPage } from '$lib/stores/launch-page';
	import {
		deLocalizeUrl,
		locales,
		localizeHref
	} from '$lib/paraglide/runtime';
	import './app.css';
	import { QueryClientProvider } from '@tanstack/svelte-query';
	import { onMount } from 'svelte';
	import { get } from 'svelte/store';
	import type { PageData } from './$types';
	import Footer from '$lib/components/Footer.svelte';
	import ViewTransition from './ViewTransition.svelte';

	const { data, children } = $props<{ data: PageData }>();

	onMount(() => {
		if (sessionStorage.getItem('launch-handled')) return;
		sessionStorage.setItem('launch-handled', '1');
		if (resolveLaunchPage(get(launchPage)) !== 'favorites') return;
		if (deLocalizeUrl(page.url).pathname !== '/') return;
		goto(localizeHref('/favorites'), { replaceState: true });
	});
</script>

<QueryClientProvider client={data.queryClient}>
	<ViewTransition />

	<div class="page grid">
		<main
			class="container mx-auto flex h-full flex-col items-center justify-center"
		>
			{@render children()}
		</main>

		<Footer />
	</div>
</QueryClientProvider>

<div style="display:none">
	{#each locales as locale (locale)}
		<a href={resolve(localizeHref(page.url.pathname, { locale }) as Pathname)}
			>{locale}</a
		>
	{/each}
</div>

<style>
	.page {
		--footer-height: calc(env(safe-area-inset-bottom, 20px) + 52px);
		--main-height: 100vh;
		--main-height: 100dvh;
		height: 100vh;
		height: 100dvh;
		grid-template-rows: calc(var(--main-height) - var(--footer-height)) var(
				--footer-height
			);
		grid-template-rows: calc(var(--main-height) - var(--footer-height)) var(
				--footer-height
			);
	}
</style>
