import type { RequestHandler } from './$types';
import { error } from '@sveltejs/kit';

const SOURCE = 'https://www.td.gov.hk/tc/special_news/trafficnews.xml';

export const GET: RequestHandler = async () => {
	const response = await fetch(SOURCE);
	if (!response.ok) {
		error(502, 'Traffic news source unavailable');
	}

	return new Response(response.body, {
		headers: {
			'content-type': 'application/xml; charset=utf-8',
			'cache-control': 'public, max-age=60, stale-while-revalidate=60'
		}
	});
};
