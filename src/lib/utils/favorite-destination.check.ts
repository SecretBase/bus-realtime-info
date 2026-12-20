import { favoriteDirectionDest } from './favorite-destination';

function assertEqual(actual: unknown, expected: unknown, label: string) {
	if (JSON.stringify(actual) !== JSON.stringify(expected)) {
		throw new Error(
			`${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`
		);
	}
}

const ctb1 = {
	orig_tc: '中環 (港澳碼頭)',
	orig_en: 'Central (Macao Ferry)',
	dest_tc: '跑馬地 (上)',
	dest_en: 'Happy Valley (Upper)'
};

const kmb19Inbound = {
	orig_tc: '鑽石山(啟翔苑)',
	orig_en: 'DIAMOND HILL (KAI CHEUNG COURT)',
	dest_tc: '安達臣',
	dest_en: 'ANDERSON'
};

const kmb19Outbound = {
	orig_tc: '安達臣',
	orig_en: 'ANDERSON',
	dest_tc: '鑽石山(啟翔苑)',
	dest_en: 'DIAMOND HILL (KAI CHEUNG COURT)'
};

assertEqual(
	favoriteDirectionDest('CTB', 'inbound', ctb1),
	{ dest_tc: ctb1.orig_tc, dest_en: ctb1.orig_en },
	'CTB inbound uses orig'
);
assertEqual(
	favoriteDirectionDest('CTB', 'outbound', ctb1),
	{ dest_tc: ctb1.dest_tc, dest_en: ctb1.dest_en },
	'CTB outbound uses dest'
);
assertEqual(
	favoriteDirectionDest('KMB', 'inbound', kmb19Inbound),
	{ dest_tc: kmb19Inbound.dest_tc, dest_en: kmb19Inbound.dest_en },
	'KMB inbound uses dest of inbound record'
);
assertEqual(
	favoriteDirectionDest('KMB', 'outbound', kmb19Outbound),
	{ dest_tc: kmb19Outbound.dest_tc, dest_en: kmb19Outbound.dest_en },
	'KMB outbound uses dest of outbound record'
);
assertEqual(
	favoriteDirectionDest('KMB', undefined, kmb19Inbound),
	undefined,
	'missing direction has no dest'
);
assertEqual(
	favoriteDirectionDest('CTB', 'outbound', undefined),
	undefined,
	'missing route has no dest'
);

const ctb969 = {
	orig_tc: '天水圍市中心',
	orig_en: 'Tin Shui Wai Town Centre',
	dest_tc: '銅鑼灣 (摩頓台)',
	dest_en: 'Causeway Bay (Moreton Terrace)'
};
assertEqual(
	favoriteDirectionDest('CTB', 'inbound', ctb969)?.dest_tc,
	'天水圍市中心',
	'969 inbound dest is 天水圍市中心'
);
assertEqual(
	favoriteDirectionDest('CTB', 'outbound', ctb969)?.dest_tc,
	'銅鑼灣 (摩頓台)',
	'969 outbound dest is 銅鑼灣'
);

console.log('favorite-destination.check ok');
