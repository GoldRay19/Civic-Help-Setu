import { describe, expect, it } from 'vitest';
import {
  buildDraft, buildExport, canTransition, classifyRecord, containsPassengerPrivateData,
  createEntry, fareDifference, findDuplicate, parseFare, secureSource, validDate, validateEntry,
} from './domainRules';
import { transportFareFixtures } from './domainFixtures';

const workflow = {
  domainKey: 'transport-fare',
  maxAgeDays: 30,
  draftTitle: 'Transport fare grievance preparation',
  duplicateKeys: ['district', 'operator', 'route', 'journeyDate'],
  exportFields: ['localReference', 'district', 'operator', 'route', 'journeyDate', 'issueType', 'publishedFare', 'chargedFare', 'fareCurrency', 'fareSource', 'sourceUrl', 'verifiedAt', 'status'],
  fields: [
    { name: 'district', required: true, maxLength: 100 },
    { name: 'operator', required: true, maxLength: 120 },
    { name: 'route', required: true, maxLength: 120 },
    { name: 'journeyDate', required: true, type: 'date' },
    { name: 'issueType', required: true, type: 'select', options: ['Fare amount differs from published source', 'Passenger stranded after service disruption', 'Published fare notice needs review'] },
    { name: 'publishedFare', required: false, maxLength: 20 },
    { name: 'chargedFare', required: false, maxLength: 20 },
    { name: 'fareCurrency', required: true, maxLength: 3 },
    { name: 'fareSource', required: false, maxLength: 120 },
    { name: 'sourceUrl', required: false, type: 'url' },
    { name: 'verifiedAt', required: false, type: 'date' },
    { name: 'status', required: true, type: 'select', options: ['draft', 'fare-check', 'authority-review', 'grievance-prepared', 'refund-requested', 'refund-confirmed', 'withdrawn', 'unverified'] },
  ],
  transitions: {
    draft: ['fare-check', 'unverified'],
    'fare-check': ['authority-review', 'grievance-prepared'],
    'authority-review': ['grievance-prepared', 'refund-requested', 'withdrawn'],
    'grievance-prepared': ['refund-requested', 'withdrawn'],
    'refund-requested': ['refund-confirmed', 'withdrawn'],
    'refund-confirmed': [],
    unverified: ['fare-check'],
    withdrawn: [],
  },
};
const valid = {
  district: 'Example district',
  operator: 'Example transport operator',
  route: 'Route A',
  journeyDate: '2026-12-29',
  issueType: 'Fare amount differs from published source',
  publishedFare: '20',
  chargedFare: '25',
  fareCurrency: 'INR',
  fareSource: 'Official fare notice',
  sourceUrl: 'https://example.gov.in/fares/notice',
  verifiedAt: '2026-12-29',
  status: 'draft',
};

describe('transport fare privacy and numeric validation', () => {
  it('detects passenger, ticket, phone and payment identifiers', () => {
    expect(containsPassengerPrivateData('ticket number')).toBe(true);
    expect(containsPassengerPrivateData('UPI ID')).toBe(true);
  });
  it('parses only finite non-negative fare amounts', () => {
    expect(parseFare('20.50')).toBe(20.5);
    expect(parseFare('-1')).toBeNull();
    expect(parseFare('NaN')).toBeNull();
  });
  it('rejects malformed dates and insecure sources', () => {
    expect(validDate('2026-02-31')).toBe(false);
    expect(secureSource('http://example.gov.in')).toBe(false);
  });
  it('requires route, operator, district and journey date', () => {
    const errors = validateEntry({}, workflow);
    for (const key of ['district', 'operator', 'route', 'journeyDate']) expect(errors[key]).toBeTruthy();
  });
  it('rejects negative or malformed fare amounts', () => {
    expect(validateEntry({ ...valid, chargedFare: '-5' }, workflow).chargedFare).toBeTruthy();
    expect(validateEntry({ ...valid, publishedFare: 'abc' }, workflow).publishedFare).toBeTruthy();
  });
  it('accepts a source-backed fare comparison record', () => {
    expect(validateEntry(valid, workflow)).toEqual({});
  });
});

describe('fare difference and grievance lifecycle', () => {
  it('labels a higher charged fare as a potential difference, not a legal finding', () => {
    const result = fareDifference(valid);
    expect(result.state).toBe('potential-difference');
    expect(result.label).toContain('authority review');
  });
  it('handles missing amounts as not comparable', () => {
    expect(fareDifference({ ...valid, publishedFare: '' }).state).toBe('not-comparable');
  });
  it('detects duplicate route/operator/journey records', () => {
    expect(findDuplicate(valid, [valid], workflow)).toBeTruthy();
    expect(findDuplicate(valid, [], workflow)).toBeNull();
  });
  it('marks stale and missing source records', () => {
    expect(classifyRecord({ ...valid, sourceUrl: '' }, workflow).state).toBe('unverified');
    expect(classifyRecord({ ...valid, verifiedAt: '2026-01-01' }, workflow, '2026-12-30').state).toBe('stale');
  });
  it('requires a source before refund confirmation', () => {
    expect(canTransition({ ...valid, sourceUrl: '', status: 'refund-requested' }, 'refund-confirmed', workflow).allowed).toBe(false);
  });
  it('creates a local reference and does not process refunds', () => {
    const record = createEntry(valid, 1, workflow);
    expect(record.localReference).toBe('LOCAL-FARE-0001');
    expect(record.localOnly).toBe(true);
  });
  it('builds a note that disclaims legal overcharge determination', () => {
    expect(buildDraft({ ...valid, localReference: 'LOCAL-FARE-1' }, workflow)).toContain('not an adjudicated overcharge');
  });
  it('exports safe CSV and uses synthetic fixtures', () => {
    expect(buildExport(transportFareFixtures, workflow)).toContain('publishedFare');
    expect(transportFareFixtures.every((record) => record.id.startsWith('sample-'))).toBe(true);
  });
});
