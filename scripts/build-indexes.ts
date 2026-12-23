import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tokensFromPlaceName } from '../src/lib/traffic-news';
import {
	boundToDirection,
	buildKmbIndexedStops,
	type CtbStopIndexFile
} from '../src/lib/utils/stop-index';

const ROOT = join(import.meta.dir, '..');
const STATIC = join(ROOT, 'static');
const CACHE = process.env.INDEX_CACHE ?? '';

const LRT_CSV =
	'https://opendata.mtr.com.hk/data/light_rail_routes_and_stops.csv';
const GTFS = 'https://static.data.gov.hk/td/pt-headway-tc';
const ROUTE_XML = 'https://static.data.gov.hk/td/routes-fares-xml/ROUTE_BUS.xml';
const RSTOP_XML = 'https://static.data.gov.hk/td/routes-fares-xml/RSTOP_BUS.xml';
const FARE_XML = 'https://static.data.gov.hk/td/routes-fares-xml/FARE_BUS.xml';
const KMB = 'https://data.etabus.gov.hk/v1/transport/kmb';

type TdStop = { seq: number; nameTc: string; nameEn: string };
type OpStop = { id: string; seq: number; nameTc: string; nameEn: string };

function xmlField(block: string, tag: string) {
	return (
		block.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`))?.[1]?.trim() ?? ''
	);
}

function normalizeName(value: string) {
	return value
		.toUpperCase()
		.replace(/[滙匯]/g, '匯')
		.replace(/[\s()（）[\]\-–—–,，.'']/g, '');
}

function namesClose(a: string, b: string) {
	const left = normalizeName(a);
	const right = normalizeName(b);
	if (!left || !right) return false;
	return (
		left === right ||
		(left.length >= 4 && right.includes(left)) ||
		(right.length >= 4 && left.includes(right))
	);
}

function operatorIds(code: string) {
	const ids = new Set<string>();
	for (const part of code.split('+')) {
		if (part === 'KMB' || part === 'LWB') ids.add('KMB');
		if (part === 'CTB') ids.add('CTB');
	}
	return [...ids];
}

function seqToDirection(seq: string) {
	return seq === '2' ? 'inbound' : 'outbound';
}

async function readCachedOrFetch(url: string, cacheName: string) {
	const cached = CACHE ? join(CACHE, cacheName) : '';
	if (cached && existsSync(cached)) {
		console.log(`cache ${cacheName}`);
		return readFileSync(cached, 'utf8');
	}
	const response = await fetch(url);
	if (!response.ok) throw new Error(`${url} ${response.status}`);
	return response.text();
}

async function readJson(url: string) {
	const response = await fetch(url);
	if (!response.ok) throw new Error(`${url} ${response.status}`);
	return response.json();
}

function parseCsv(text: string) {
	const lines = text.replace(/^\uFEFF/, '').trim().split(/\r?\n/);
	const headers = (lines[0] ?? '').split(',').map((h) => h.trim());
	return lines.slice(1).map((line) => {
		const cols = line.split(',');
		const row: Record<string, string> = {};
		headers.forEach((header, i) => {
			row[header] = (cols[i] ?? '').trim();
		});
		return row;
	});
}

function alignStops(tdStops: TdStop[], opStops: OpStop[], ordered: boolean) {
	const ids = new Array(tdStops.length).fill('');
	if (tdStops.length === 0 || opStops.length === 0) return ids;
	if (ordered && tdStops.length === opStops.length) {
		const hits = tdStops.filter((td, i) =>
			namesClose(td.nameTc, opStops[i]?.nameTc ?? '')
		).length;
		if (hits / tdStops.length >= 0.6) {
			return opStops.map((stop) => stop.id);
		}
	}
	const used = new Set<number>();
	tdStops.forEach((td, i) => {
		const match = opStops.findIndex(
			(op, j) =>
				!used.has(j) &&
				(namesClose(td.nameTc, op.nameTc) || namesClose(td.nameEn, op.nameEn))
		);
		if (match >= 0) {
			used.add(match);
			ids[i] = opStops[match].id;
		}
	});
	return ids;
}

function toCompactIndex(
	stops: ReturnType<typeof buildKmbIndexedStops>
): CtbStopIndexFile {
	const file: CtbStopIndexFile = { routes: {}, stops: {} };
	for (const stop of stops) {
		file.stops[stop.stop] = {
			t: stop.name_tc,
			e: stop.name_en,
			a: stop.lat,
			o: stop.long,
			r: stop.routes.map((item) => [
				item.route,
				item.direction === 'inbound' ? 'I' : 'O'
			])
		};
		for (const item of stop.routes) {
			const bound = item.direction === 'inbound' ? 'I' : 'O';
			file.routes[item.route] ??= {};
			file.routes[item.route][bound] ??= [item.dest_tc, item.dest_en];
		}
	}
	return file;
}

function normLrtName(value: string, kind: 'zh' | 'en') {
	const stripped =
		kind === 'zh'
			? value.replace(/站/g, '').replace(/輕鐵/g, '')
			: value.toLowerCase().replace(/ stop/g, '').replace(/ station/g, '');
	return stripped.replace(/[（）]/g, (ch) => (ch === '（' ? '(' : ')')).replace(/\s+/g, '');
}

async function lrtCoordinates() {
	const query = `SELECT ?zh ?en ?lat ?lon WHERE {
  ?item wdt:P31 wd:Q2175765 .
  ?item wdt:P16 wd:Q3083033 .
  ?item p:P625/psv:P625 ?n .
  ?n wikibase:geoLatitude ?lat .
  ?n wikibase:geoLongitude ?lon .
  OPTIONAL { ?item rdfs:label ?zh FILTER(LANG(?zh)="zh-hant") }
  OPTIONAL { ?item rdfs:label ?en FILTER(LANG(?en)="en") }
}`;
	const response = await fetch(
		`https://query.wikidata.org/sparql?query=${encodeURIComponent(query)}`,
		{
			headers: {
				Accept: 'application/sparql-results+json',
				'User-Agent':
					'bus-realtime-info/1.0 (https://github.com/SecretBase/bus-realtime-info)'
			}
		}
	);
	if (!response.ok) throw new Error(`wikidata lrt ${response.status}`);
	const json = (await response.json()) as {
		results?: {
			bindings?: {
				zh?: { value: string };
				en?: { value: string };
				lat: { value: string };
				lon: { value: string };
			}[];
		};
	};
	return json.results?.bindings ?? [];
}

async function buildLrt() {
	const csv = await readCachedOrFetch(LRT_CSV, 'light_rail_routes_and_stops.csv');
	const stations = new Map<
		string,
		{ id: string; code: string; tc: string; en: string; lat?: number; long?: number }
	>();
	for (const row of parseCsv(csv)) {
		const id = row['Stop ID'];
		if (!id || stations.has(id)) continue;
		stations.set(id, {
			id,
			code: row['Stop Code'] ?? '',
			tc: row['Chinese Name'] ?? '',
			en: row['English Name'] ?? ''
		});
	}
	try {
		const coords = await lrtCoordinates();
		for (const station of stations.values()) {
			const hit = coords.find((row) => {
				const zh = row.zh?.value ?? '';
				const en = row.en?.value ?? '';
				return (
					(zh && normLrtName(zh, 'zh') === normLrtName(station.tc, 'zh')) ||
					(en && normLrtName(en, 'en') === normLrtName(station.en, 'en'))
				);
			});
			if (!hit) continue;
			station.lat = Number(hit.lat.value);
			station.long = Number(hit.lon.value);
		}
	} catch (error) {
		console.warn('lrt coordinates skipped', error);
	}
	const list = [...stations.values()].sort((a, b) => Number(a.id) - Number(b.id));
	writeFileSync(join(STATIC, 'lrt-stations.json'), JSON.stringify(list));
	console.log(
		'lrt stations',
		list.length,
		'with coords',
		list.filter((station) => station.lat != null).length
	);
}

async function buildKmbIndex() {
	const [stops, routeStops, routes] = await Promise.all([
		readJson(`${KMB}/stop`),
		readJson(`${KMB}/route-stop`),
		readJson(`${KMB}/route`)
	]);
	const indexed = buildKmbIndexedStops(
		stops.data ?? [],
		routeStops.data ?? [],
		routes.data ?? []
	);
	const file = toCompactIndex(indexed);
	writeFileSync(join(STATIC, 'kmb-stops.json'), JSON.stringify(file));
	console.log('kmb stops', indexed.length);
	const byRouteBound = new Map<string, OpStop[]>();
	const stopName = new Map(
		indexed.map((stop) => [stop.stop, { t: stop.name_tc, e: stop.name_en }])
	);
	for (const item of routeStops.data ?? []) {
		const key = `${item.route}:${boundToDirection(item.bound)}`;
		const name = stopName.get(item.stop);
		const list = byRouteBound.get(key) ?? [];
		list.push({
			id: item.stop,
			seq: Number(item.seq) || list.length + 1,
			nameTc: name?.t ?? '',
			nameEn: name?.e ?? ''
		});
		byRouteBound.set(key, list);
	}
	for (const list of byRouteBound.values()) {
		list.sort((a, b) => a.seq - b.seq);
	}
	return { file, byRouteBound };
}

function loadCtbOpStops() {
	const file = JSON.parse(
		readFileSync(join(STATIC, 'ctb-stops.json'), 'utf8')
	) as CtbStopIndexFile;
	const byRouteBound = new Map<string, OpStop[]>();
	for (const [id, entry] of Object.entries(file.stops)) {
		for (const [route, bound] of entry.r) {
			const key = `${route}:${boundToDirection(bound)}`;
			const list = byRouteBound.get(key) ?? [];
			list.push({
				id,
				seq: list.length + 1,
				nameTc: entry.t,
				nameEn: entry.e
			});
			byRouteBound.set(key, list);
		}
	}
	return { file, byRouteBound };
}

function parseRouteBus(xml: string) {
	const routes: {
		id: string;
		companies: string[];
		route: string;
		fromTc: string;
		fromEn: string;
		toTc: string;
		toEn: string;
		mode: string;
		special: string;
	}[] = [];
	for (const match of xml.matchAll(/<ROUTE>([\s\S]*?)<\/ROUTE>/g)) {
		const block = match[1] ?? '';
		const companies = operatorIds(xmlField(block, 'COMPANY_CODE'));
		if (companies.length === 0) continue;
		routes.push({
			id: xmlField(block, 'ROUTE_ID'),
			companies,
			route: xmlField(block, 'ROUTE_NAMEE'),
			fromTc: xmlField(block, 'LOC_START_NAMEC'),
			fromEn: xmlField(block, 'LOC_START_NAMEE'),
			toTc: xmlField(block, 'LOC_END_NAMEC'),
			toEn: xmlField(block, 'LOC_END_NAMEE'),
			mode: xmlField(block, 'SERVICE_MODE'),
			special: xmlField(block, 'SPECIAL_TYPE')
		});
	}
	return routes;
}

function parseRstop(xml: string) {
	const byRoute = new Map<string, TdStop[]>();
	for (const match of xml.matchAll(/<RSTOP>([\s\S]*?)<\/RSTOP>/g)) {
		const block = match[1] ?? '';
		const key = `${xmlField(block, 'ROUTE_ID')}:${xmlField(block, 'ROUTE_SEQ')}`;
		const list = byRoute.get(key) ?? [];
		list.push({
			seq: Number(xmlField(block, 'STOP_SEQ')) || 0,
			nameTc: xmlField(block, 'STOP_NAMEC'),
			nameEn: xmlField(block, 'STOP_NAMEE')
		});
		byRoute.set(key, list);
	}
	for (const list of byRoute.values()) list.sort((a, b) => a.seq - b.seq);
	return byRoute;
}

function pickMainTdRoute(
	tdRoutes: ReturnType<typeof parseRouteBus>,
	company: string,
	route: string
) {
	const matches = tdRoutes.filter(
		(row) => row.companies.includes(company) && row.route.toUpperCase() === route
	);
	matches.sort((a, b) => {
		const score = (row: (typeof matches)[number]) =>
			(row.mode === 'R' ? 2 : 0) + (row.special === '0' ? 1 : 0);
		return score(b) - score(a) || Number(a.id) - Number(b.id);
	});
	return matches[0];
}

async function buildHeadwayAndPlaces(
	tdRoutes: ReturnType<typeof parseRouteBus>,
	rstops: Map<string, TdStop[]>,
	kmbOp: Map<string, OpStop[]>,
	ctbOp: Map<string, OpStop[]>
) {
	const calendar = parseCsv(await readCachedOrFetch(`${GTFS}/calendar.txt`, 'calendar.txt'));
	const routes = parseCsv(await readCachedOrFetch(`${GTFS}/routes.txt`, 'routes.txt'));
	const trips = parseCsv(await readCachedOrFetch(`${GTFS}/trips.txt`, 'trips.txt'));
	const frequencies = parseCsv(
		await readCachedOrFetch(`${GTFS}/frequencies.txt`, 'frequencies.txt')
	);

	const bucketOf = new Map<string, Array<'weekday' | 'saturday' | 'sunday'>>();
	for (const row of calendar) {
		const buckets: Array<'weekday' | 'saturday' | 'sunday'> = [];
		if (
			row.monday === '1' ||
			row.tuesday === '1' ||
			row.wednesday === '1' ||
			row.thursday === '1' ||
			row.friday === '1'
		) {
			buckets.push('weekday');
		}
		if (row.saturday === '1') buckets.push('saturday');
		if (row.sunday === '1') buckets.push('sunday');
		bucketOf.set(row.service_id, buckets);
	}

	const chosen = new Map<string, string>();
	for (const row of routes) {
		const agency = row.agency_id === 'LWB' ? 'KMB' : row.agency_id;
		if (agency !== 'KMB' && agency !== 'CTB') continue;
		const route = (row.route_short_name ?? '').toUpperCase();
		if (!route) continue;
		const key = `${agency}:${route}`;
		const td = pickMainTdRoute(tdRoutes, agency, route);
		if (td) {
			if (row.route_id === td.id) chosen.set(key, row.route_id);
			continue;
		}
		if (!chosen.has(key) || Number(row.route_id) < Number(chosen.get(key))) {
			chosen.set(key, row.route_id);
		}
	}

	const tripMeta = new Map<
		string,
		{ key: string; direction: string; service: string }
	>();
	const chosenIds = new Set(chosen.values());
	const idToKey = new Map([...chosen].map(([key, id]) => [id, key]));
	for (const row of trips) {
		if (!chosenIds.has(row.route_id)) continue;
		const parts = row.trip_id.split('-');
		const dir = parts[1] === '2' ? 'inbound' : 'outbound';
		tripMeta.set(row.trip_id, {
			key: `${idToKey.get(row.route_id)}:${dir}`,
			direction: dir,
			service: row.service_id
		});
	}

	type Acc = { start: string; end: string; min: number; max: number };
	const acc = new Map<string, Acc>();
	for (const row of frequencies) {
		const meta = tripMeta.get(row.trip_id);
		if (!meta) continue;
		const buckets = bucketOf.get(meta.service) ?? [];
		const headway = Number(row.headway_secs);
		if (!Number.isFinite(headway) || headway <= 0) continue;
		const minutes = Math.round(headway / 60);
		for (const bucket of buckets) {
			const key = `${meta.key}:${bucket}`;
			const cur = acc.get(key);
			if (!cur) {
				acc.set(key, {
					start: row.start_time,
					end: row.end_time,
					min: minutes,
					max: minutes
				});
				continue;
			}
			if (row.start_time < cur.start) cur.start = row.start_time;
			if (row.end_time > cur.end) cur.end = row.end_time;
			if (minutes < cur.min) cur.min = minutes;
			if (minutes > cur.max) cur.max = minutes;
		}
	}

	const headway: Record<
		string,
		{
			weekday?: { start: string; end: string; headwayMin: number; headwayMax: number };
			saturday?: { start: string; end: string; headwayMin: number; headwayMax: number };
			sunday?: { start: string; end: string; headwayMin: number; headwayMax: number };
		}
	> = {};
	for (const [key, value] of acc) {
		const [company, route, direction, bucket] = key.split(':');
		const destKey = `${company}:${route}:${direction}`;
		headway[destKey] ??= {};
		headway[destKey][bucket as 'weekday' | 'saturday' | 'sunday'] = {
			start: value.start,
			end: value.end,
			headwayMin: value.min,
			headwayMax: value.max
		};
	}
	writeFileSync(join(STATIC, 'headway.json'), JSON.stringify(headway));
	console.log('headway routes', Object.keys(headway).length);

	const places: Record<string, string[]> = {};
	const mapped: Record<string, { s: string[]; n: string[]; e: string[] }> = {};
	for (const td of tdRoutes) {
		for (const seq of ['1', '2'] as const) {
			const direction = seqToDirection(seq);
			const tdStops = rstops.get(`${td.id}:${seq}`) ?? [];
			if (tdStops.length === 0) continue;
			for (const company of td.companies) {
				const opMap = company === 'CTB' ? ctbOp : kmbOp;
				const opStops = opMap.get(`${td.route}:${direction}`) ?? [];
				const aligned = alignStops(tdStops, opStops, company === 'KMB');
				const key = `${company}:${td.route.toUpperCase()}:${direction}`;
				const tokens = new Set<string>();
				for (const name of [
					td.fromTc,
					td.fromEn,
					td.toTc,
					td.toEn,
					...tdStops.map((stop) => stop.nameTc),
					...tdStops.map((stop) => stop.nameEn)
				]) {
					for (const token of tokensFromPlaceName(name)) tokens.add(token);
				}
				places[key] = [...tokens];
				if (aligned.filter(Boolean).length >= 2) {
					mapped[`${td.id}:${seq}:${company}:${td.route.toUpperCase()}:${direction}`] =
						{
							s: aligned,
							n: tdStops.map((stop) => stop.nameTc),
							e: tdStops.map((stop) => stop.nameEn)
						};
				}
			}
		}
	}
	writeFileSync(join(STATIC, 'route-places.json'), JSON.stringify(places));
	console.log('place keys', Object.keys(places).length);
	return mapped;
}

async function buildSectionFares(
	mapped: Record<string, { s: string[]; n: string[]; e: string[] }>
) {
	const wanted = new Map<string, string[]>();
	for (const key of Object.keys(mapped)) {
		const [routeId, seq] = key.split(':');
		const fareKey = `${routeId}:${seq}`;
		const list = wanted.get(fareKey) ?? [];
		list.push(key);
		wanted.set(fareKey, list);
	}

	const prices = new Map<string, Map<string, number>>();
	const openTag = '<FARE>';
	const closeTag = '</FARE>';
	let buf = '';
	let count = 0;

	const feed = async (chunk: string) => {
		buf += chunk;
		while (true) {
			const start = buf.indexOf(openTag);
			const end = buf.indexOf(closeTag);
			if (start < 0 || end < 0 || end < start) {
				if (buf.length > 2_000_000) buf = buf.slice(-400_000);
				break;
			}
			const block = buf.slice(start + openTag.length, end);
			buf = buf.slice(end + closeTag.length);
			const routeId = xmlField(block, 'ROUTE_ID');
			const seq = xmlField(block, 'ROUTE_SEQ');
			const keys = wanted.get(`${routeId}:${seq}`);
			if (!keys) continue;
			const on = Number(xmlField(block, 'ON_SEQ'));
			const off = Number(xmlField(block, 'OFF_SEQ'));
			const price = Number(xmlField(block, 'PRICE'));
			if (!Number.isFinite(on) || !Number.isFinite(off) || !Number.isFinite(price)) {
				continue;
			}
			if (off <= on) continue;
			const day = xmlField(block, 'DAY_CODE');
			if (day && day !== '287' && day !== '31' && day !== '415') continue;
			for (const key of keys) {
				const table = prices.get(key) ?? new Map();
				table.set(`${on}-${off}`, price);
				prices.set(key, table);
				count += 1;
			}
		}
	};

	const cached = CACHE ? join(CACHE, 'FARE_BUS.xml') : '';
	if (cached && existsSync(cached)) {
		console.log('cache FARE_BUS.xml');
		const file = Bun.file(cached);
		const stream = file.stream();
		const reader = stream.getReader();
		const decoder = new TextDecoder();
		for (;;) {
			const { done, value } = await reader.read();
			if (done) break;
			await feed(decoder.decode(value, { stream: true }));
		}
		await feed(decoder.decode());
	} else {
		const response = await fetch(FARE_XML);
		if (!response.ok || !response.body) {
			throw new Error(`FARE_BUS ${response.status}`);
		}
		const reader = response.body.getReader();
		const decoder = new TextDecoder();
		for (;;) {
			const { done, value } = await reader.read();
			if (done) break;
			await feed(decoder.decode(value, { stream: true }));
		}
		await feed(decoder.decode());
	}

	const index: Record<
		string,
		{ s: string[]; n: string[]; e: string[]; p: (number | null)[] }
	> = {};
	for (const [mapKey, stops] of Object.entries(mapped)) {
		const table = prices.get(mapKey);
		if (!table) continue;
		const parts = mapKey.split(':');
		const outKey = `${parts[2]}:${parts[3]}:${parts[4]}`;
		const n = stops.s.length;
		const packed: (number | null)[] = [];
		for (let on = 0; on < n; on++) {
			for (let off = on + 1; off < n; off++) {
				packed.push(table.get(`${on + 1}-${off + 1}`) ?? null);
			}
		}
		if (packed.some((price) => price != null)) {
			index[outKey] = { ...stops, p: packed };
		}
	}
	writeFileSync(join(STATIC, 'bus-section-fares.json'), JSON.stringify(index));
	console.log('section fare records', count, 'keys', Object.keys(index).length);
}

const INDEX_FILES = [
	'lrt-stations.json',
	'kmb-stops.json',
	'headway.json',
	'route-places.json',
	'bus-section-fares.json'
] as const;

mkdirSync(STATIC, { recursive: true });
if (process.argv.includes('--lrt')) {
	await buildLrt();
	process.exit(0);
}
if (
	!process.env.FORCE_INDEXES &&
	INDEX_FILES.every((file) => existsSync(join(STATIC, file)))
) {
	console.log('indexes already present; skip (FORCE_INDEXES=1 to rebuild)');
} else {
	console.log('building indexes');
	await buildLrt();
	const kmb = await buildKmbIndex();
	const ctb = loadCtbOpStops();
	const tdRoutes = parseRouteBus(
		await readCachedOrFetch(ROUTE_XML, 'ROUTE_BUS.xml')
	);
	const rstops = parseRstop(await readCachedOrFetch(RSTOP_XML, 'RSTOP_BUS.xml'));
	const mapped = await buildHeadwayAndPlaces(
		tdRoutes,
		rstops,
		kmb.byRouteBound,
		ctb.byRouteBound
	);
	await buildSectionFares(mapped);
	console.log('indexes done');
}
