import {
	companyFromParam,
	companyFromStopId,
	isCtb,
	isCtbStopId,
	isKmb,
	normalizeCompanyId
} from './company';

function assertEqual(actual: unknown, expected: unknown, label: string) {
	if (actual !== expected) {
		throw new Error(`${label}: expected ${expected}, got ${actual}`);
	}
}

assertEqual(normalizeCompanyId('kmb'), 'KMB', 'kmb → KMB');
assertEqual(normalizeCompanyId('KMB'), 'KMB', 'KMB stays KMB');
assertEqual(normalizeCompanyId('ctb'), 'CTB', 'ctb → CTB');
assertEqual(normalizeCompanyId('CTB'), 'CTB', 'CTB stays CTB');
assertEqual(normalizeCompanyId('nwfb'), undefined, 'unknown company');
assertEqual(companyFromParam('ctb'), 'CTB', 'param ctb');
assertEqual(companyFromParam('kmb'), 'KMB', 'param kmb');
assertEqual(isCtb('ctb') && isCtb('CTB'), true, 'isCtb ignores case');
assertEqual(isKmb('kmb') && isKmb('KMB'), true, 'isKmb ignores case');
assertEqual(isCtb('kmb'), false, 'kmb is not CTB');
assertEqual(isCtbStopId('001991'), true, 'Citybus stop id');
assertEqual(isCtbStopId('6DD025C559ABD59D'), false, 'KMB stop id');
assertEqual(companyFromStopId('001991'), 'CTB', 'numeric stop → CTB');
assertEqual(companyFromStopId('6DD025C559ABD59D'), 'KMB', 'hex stop → KMB');

console.log('company.check ok');
