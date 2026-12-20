<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import Button from './Button.svelte';
	import * as m from '$lib/paraglide/messages.js';
	import { deLocalizeUrl, localizeHref } from '$lib/paraglide/runtime';

	const path = $derived(deLocalizeUrl($page.url).pathname);
	const isLrt = $derived(path.startsWith('/mtr/lrt'));
	const isMtr = $derived(path.startsWith('/mtr') && !isLrt);
</script>

<div
	class="grid w-full auto-cols-fr grid-flow-col gap-2"
	role="navigation"
	aria-label={m.mode_switch_label()}
>
	<Button
		type="button"
		class="min-w-0 px-2 py-3"
		variant={!isMtr && !isLrt ? 'primary' : 'secondary'}
		aria-current={!isMtr && !isLrt ? 'page' : undefined}
		onclick={() => goto(localizeHref('/'))}>{m.mode_bus()}</Button
	>
	<Button
		type="button"
		class="min-w-0 px-2 py-3"
		variant={isMtr ? 'primary' : 'secondary'}
		aria-current={isMtr ? 'page' : undefined}
		onclick={() => goto(localizeHref('/mtr'))}>{m.mode_mtr()}</Button
	>
	<Button
		type="button"
		class="min-w-0 px-2 py-3"
		variant={isLrt ? 'primary' : 'secondary'}
		aria-current={isLrt ? 'page' : undefined}
		onclick={() => goto(localizeHref('/mtr/lrt'))}>{m.lrt()}</Button
	>
</div>
