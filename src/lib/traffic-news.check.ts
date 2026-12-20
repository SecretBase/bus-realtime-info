import {
	incidentMatchesRoute,
	parseTrafficNewsXml,
	tokensFromPlaceName
} from './traffic-news';

function assertEqual(actual: unknown, expected: unknown, label: string) {
	if (JSON.stringify(actual) !== JSON.stringify(expected)) {
		throw new Error(
			`${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`
		);
	}
}

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<list>
  <message>
    <INCIDENT_NUMBER>IN-26-09338</INCIDENT_NUMBER>
    <INCIDENT_HEADING_EN>Ferry Incident</INCIDENT_HEADING_EN>
    <INCIDENT_HEADING_CN>渡輪事故</INCIDENT_HEADING_CN>
    <INCIDENT_DETAIL_EN>mechanical fault</INCIDENT_DETAIL_EN>
    <INCIDENT_DETAIL_CN>機件故障</INCIDENT_DETAIL_CN>
    <LOCATION_EN/>
    <LOCATION_CN/>
    <DISTRICT_EN/>
    <DISTRICT_CN/>
    <NEAR_LANDMARK_EN/>
    <NEAR_LANDMARK_CN/>
    <BETWEEN_LANDMARK_EN/>
    <BETWEEN_LANDMARK_CN/>
    <CONTENT_EN>Tuen Mun to Tung Chung - Sha Lo Wan - Tai O</CONTENT_EN>
    <CONTENT_CN>屯門往東涌-沙螺灣-大澳方向</CONTENT_CN>
    <INCIDENT_STATUS_CN>最新情況</INCIDENT_STATUS_CN>
    <INCIDENT_STATUS_EN>NEW</INCIDENT_STATUS_EN>
    <ANNOUNCEMENT_DATE>2026-12-20T08:46:00</ANNOUNCEMENT_DATE>
  </message>
  <message>
    <INCIDENT_NUMBER>IN-TEST-969</INCIDENT_NUMBER>
    <INCIDENT_HEADING_CN>大欖隧道事故</INCIDENT_HEADING_CN>
    <INCIDENT_HEADING_EN>Tai Lam Tunnel incident</INCIDENT_HEADING_EN>
    <INCIDENT_DETAIL_CN>擠塞</INCIDENT_DETAIL_CN>
    <INCIDENT_DETAIL_EN>congestion</INCIDENT_DETAIL_EN>
    <LOCATION_CN>大欖隧道</LOCATION_CN>
    <LOCATION_EN>Tai Lam Tunnel</LOCATION_EN>
    <DISTRICT_CN/>
    <DISTRICT_EN/>
    <NEAR_LANDMARK_CN/>
    <NEAR_LANDMARK_EN/>
    <BETWEEN_LANDMARK_CN/>
    <BETWEEN_LANDMARK_EN/>
    <CONTENT_CN>大欖隧道往天水圍方向擠塞</CONTENT_CN>
    <CONTENT_EN>Congestion towards Tin Shui Wai</CONTENT_EN>
    <INCIDENT_STATUS_CN>最新情況</INCIDENT_STATUS_CN>
    <INCIDENT_STATUS_EN>NEW</INCIDENT_STATUS_EN>
    <ANNOUNCEMENT_DATE>2026-12-20T09:00:00</ANNOUNCEMENT_DATE>
  </message>
</list>`;

const incidents = parseTrafficNewsXml(xml);
assertEqual(incidents.length, 2, 'parsed 2 incidents');
assertEqual(incidents[0]?.id, 'IN-26-09338', 'ferry id');

const places969 = [
	...tokensFromPlaceName('天水圍市中心'),
	...tokensFromPlaceName('銅鑼灣(摩頓台)'),
	...tokensFromPlaceName('大欖隧道巴士轉乘站'),
	...tokensFromPlaceName('西區海底隧道巴士轉乘站')
];
const places69m = [
	...tokensFromPlaceName('天水圍市中心'),
	...tokensFromPlaceName('葵芳站'),
	...tokensFromPlaceName('天瑞邨')
];

assertEqual(
	incidentMatchesRoute(incidents[0]!, '969', places969),
	false,
	'ferry is not related to 969'
);
assertEqual(
	incidentMatchesRoute(incidents[0]!, '69M', places69m),
	false,
	'ferry is not related to 69M'
);
assertEqual(
	incidentMatchesRoute(incidents[1]!, '969', places969),
	true,
	'Tai Lam Tunnel matches 969'
);
assertEqual(places969.includes('天水圍'), true, 'strip 市中心 → 天水圍');
assertEqual(places969.includes('大欖隧道'), true, 'strip 巴士轉乘站');

console.log('traffic-news.check ok');
