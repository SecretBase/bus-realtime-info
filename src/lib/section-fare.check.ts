import { lookupSectionFare, packedPairIndex, type SectionFareEntry } from './section-fare';

function assertEqual(actual: unknown, expected: unknown, label: string) {
	if (actual !== expected) {
		throw new Error(`${label}: expected ${expected}, got ${actual}`);
	}
}

assertEqual(packedPairIndex(0, 1, 4), 0, 'first pair');
assertEqual(packedPairIndex(0, 2, 4), 1, '0-2');
assertEqual(packedPairIndex(1, 2, 4), 3, '1-2');
assertEqual(packedPairIndex(2, 3, 4), 5, 'last pair');

const entry: SectionFareEntry = {
	s: ['A', 'B', 'C'],
	n: ['甲', '乙', '丙'],
	e: ['A', 'B', 'C'],
	p: [4.9, 12.2, 27.3]
};

assertEqual(lookupSectionFare(entry, 'A', 'B'), 4.9, 'A→B');
assertEqual(lookupSectionFare(entry, 'A', 'C'), 12.2, 'A→C');
assertEqual(lookupSectionFare(entry, 'B', 'C'), 27.3, 'B→C');
assertEqual(lookupSectionFare(entry, 'B', 'A'), undefined, 'backwards');
assertEqual(lookupSectionFare(entry, 'A', 'A'), undefined, 'same stop');
assertEqual(lookupSectionFare(entry, 'A', 'Z'), undefined, 'unmapped dest');

const withHole: SectionFareEntry = {
	...entry,
	p: [4.9, null, 27.3]
};
assertEqual(lookupSectionFare(withHole, 'A', 'C'), undefined, 'missing pair');

console.log('section-fare.check ok');
