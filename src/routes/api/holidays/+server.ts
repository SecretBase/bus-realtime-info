import type { RequestHandler } from './$types';
import { error } from '@sveltejs/kit';

const SOURCE = 'https://www.1823.gov.hk/common/ical/en.json';

export const GET: RequestHandler = async () => {
	const response = await fetch(SOURCE);
	if (!response.ok) {
		error(502, 'Holiday calendar unavailable');
	}

	const body = (await response.text()).replace(/^\uFEFF/, '');
	return new Response(body, {
		headers: {
			'content-type': 'application/json; charset=utf-8',
			'cache-control': 'public, max-age=86400, stale-while-revalidate=86400'
		}
	});
};
