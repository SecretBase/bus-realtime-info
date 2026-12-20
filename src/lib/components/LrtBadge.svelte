<script lang="ts">
	import { LRT_LINE_COLOR } from '$lib/api/mtr/lrt-data';
	import * as m from '$lib/paraglide/messages.js';
</script>

<span
	class="text-vesuvius-900 inline-flex items-center gap-1.5 rounded-md border border-gray-200 bg-white px-2 py-1 text-sm font-medium"
>
	<span
		class="h-2.5 w-2.5 shrink-0 rounded-full"
		style:background-color={LRT_LINE_COLOR}
		aria-hidden="true"
	></span>
	{m.lrt()}
</span>
