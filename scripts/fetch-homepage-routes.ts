import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
	cacheableRouteList,
	kmbInboundSnapshot,
	resolveCtbSnapshot
} from '../src/lib/stores/homepage-routes';

const STATIC = join(import.meta.dir, '..', 'static');
const CTB_URL =
	process.env.CTB_ROUTE_URL ??
	'https://rt.data.gov.hk/v2/transport/citybus/route/CTB';
const KMB_URL =
	process.env.KMB_ROUTE_URL ??
	'https://data.etabus.gov.hk/v1/transport/kmb/route';
const TD_XML =
	process.env.TD_ROUTE_XML_URL ??
	'https://static.data.gov.hk/td/routes-fares-xml/ROUTE_BUS.xml';
const headers = { 'user-agent': 'bus-realtime-info/homepage-routes' };

async function fetchJson(url: string) {
	const response = await fetch(url, { headers });
	console.log(url, response.status);
	if (!response.ok) return null;
	const json: { data?: unknown } = await response.json();
	return json.data ?? null;
}

async function ctbSnapshot() {
	const live = await fetchJson(CTB_URL);
	if (cacheableRouteList(Array.isArray(live) ? live : null)) {
		return resolveCtbSnapshot(live, null);
	}
	const xmlResponse = await fetch(TD_XML, { headers });
	console.log(TD_XML, xmlResponse.status);
	const xml = xmlResponse.ok ? await xmlResponse.text() : null;
	return resolveCtbSnapshot(live, xml);
}

function writeIfNonEmpty(file: string, routes: unknown) {
	if (!cacheableRouteList(routes as unknown[] | null)) {
		console.log(`keep ${file}: refusing empty overwrite`);
		return;
	}
	writeFileSync(join(STATIC, file), JSON.stringify(routes));
	console.log(`wrote ${file}`, (routes as unknown[]).length);
}

writeIfNonEmpty('ctb-routes.json', await ctbSnapshot());
writeIfNonEmpty('kmb-routes.json', kmbInboundSnapshot(await fetchJson(KMB_URL)));
