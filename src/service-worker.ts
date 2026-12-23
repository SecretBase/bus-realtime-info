/// <reference types="@sveltejs/kit" />
/// <reference no-default-lib="true"/>
/// <reference lib="esnext" />
/// <reference lib="webworker" />

import { build, files, version, prerendered } from '$service-worker';
import { cleanupOutdatedCaches, precacheAndRoute } from 'workbox-precaching';
import { registerRoute } from 'workbox-routing';
import { StaleWhileRevalidate } from 'workbox-strategies';
import { CacheableResponsePlugin } from 'workbox-cacheable-response';

// Create a unique cache name for this deployment
const CACHE = `cache-${version}`;

const precache_list = [
	'/', // Attention: might not be ideal for your use case - read more below.
	...build,
	...files,
	...prerendered
]
	.map((s) => ({
		url: s,
		revision: CACHE
	}))
	.filter(({ url }) => !url.includes('_redirects'));

precacheAndRoute(precache_list);
cleanupOutdatedCaches();

// Cache CTB (Citybus) routes endpoints only (exclude ETA endpoints)
registerRoute(
	({ url }) =>
		url.origin === 'https://rt.data.gov.hk' &&
		url.pathname.startsWith('/v2/transport/citybus') &&
		!url.pathname.includes('/eta'),
	new StaleWhileRevalidate({
		cacheName: 'api-cache',
		plugins: [new CacheableResponsePlugin({ statuses: [200] })]
	})
);

// Cache KMB route/stop lists (exclude ETA endpoints)
registerRoute(
	({ url }) =>
		url.origin === 'https://data.etabus.gov.hk' &&
		url.pathname.startsWith('/v1/transport/kmb') &&
		!url.pathname.includes('eta'),
	new StaleWhileRevalidate({
		cacheName: 'api-cache',
		plugins: [new CacheableResponsePlugin({ statuses: [200] })]
	})
);

registerRoute(
	({ url }) =>
		url.pathname === '/ctb-stops.json' ||
		url.pathname === '/kmb-stops.json' ||
		url.pathname === '/lrt-stations.json' ||
		url.pathname === '/headway.json' ||
		url.pathname === '/route-places.json' ||
		url.pathname === '/bus-section-fares.json',
	new StaleWhileRevalidate({
		cacheName: 'api-cache',
		plugins: [new CacheableResponsePlugin({ statuses: [200] })]
	})
);

registerRoute(
	({ url }) =>
		url.origin === 'https://raw.githubusercontent.com' &&
		(url.pathname.endsWith('/data/ctb-routes.json') ||
			url.pathname.endsWith('/data/kmb-routes.json')),
	new StaleWhileRevalidate({
		cacheName: 'api-cache',
		plugins: [new CacheableResponsePlugin({ statuses: [200] })]
	})
);

registerRoute(
	({ url }) =>
		url.pathname.startsWith('/api/fare') ||
		(url.origin === 'https://static.data.gov.hk' &&
			url.pathname.includes('routes-fares-xml')),
	new StaleWhileRevalidate({
		cacheName: 'fare-cache',
		plugins: [new CacheableResponsePlugin({ statuses: [200] })]
	})
);
