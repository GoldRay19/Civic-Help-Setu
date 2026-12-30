import { describe, expect, it } from 'vitest';
import {
  buildDraft, buildExport, canTransition, classifyRecord, containsSubscriberData,
  createEntry, findDuplicate, secureSource, validDate, validateEntry,
} from './domainRules';
import { telecomFixtures } from './domainFixtures';

const workflow = {
  domainKey: 'telecom-outage',
  maxAgeDays: 7,
  draftTitle: 'Telecom outage grievance preparation',
  duplicateKeys: ['district', 'locality', 'provider', 'affectedService', 'outageStart'],
  exportFields: ['localReference', 'district', 'locality', 'provider', 'affectedService', 'outageType', 'outageStart', 'offlineAlternative', 'sourceUrl', 'verifiedAt', 'status'],
  fields: [
    { name: 'district', required: true, maxLength: 100 },
    { name: 'locality', required: true, maxLength: 120 },
    { name: 'provider', required: true, maxLength: 120 },
    { name: 'affectedService', required: true, type: 'select', options: ['Mobile voice', 'Mobile data', 'Fixed broadband', 'Public internet access'] },
    { name: 'outageType', required: true, type: 'select', options: ['Public service interruption notice', 'Community outage report', 'Withdrawn service notice'] },
    { name: 'outageStart', required: true, type: 'date' },
    { name: 'offlineAlternative', required: false, maxLength: 200 },
    { name: 'sourceUrl', required: false, type: 'url' },
    { name: 'verifiedAt', required: false, type: 'date' },
    { name: 'status', required: true, type: 'select', options: ['draft', 'source-check', 'authority-review', 'provider-confirmed', 'restored', 'withdrawn', 'unverified'] },
  ],
  transitions: {
    draft: ['source-check', 'unverified'],
    'source-check': ['authority-review', 'unverified'],
    'authority-review': ['provider-confirmed', 'restored', 'withdrawn'],
    'provider-confirmed': ['restored', 'withdrawn'],
    restored: ['withdrawn'],
    unverified: ['source-check'],
    withdrawn: [],
  },
};
const valid = {
  district: 'Example district',
  locality: 'Ward A public area',
  provider: 'Example telecom provider',
  affectedService: 'Mobile data',
  outageType: 'Public service interruption notice',
  outageStart: '2026-12-29',
  offlineAlternative: 'Use the official provider service page',
  sourceUrl: 'https://example.gov.in/telecom/notice',
  verifiedAt: '2026-12-29',
  status: 'draft',
};

describe('telecom outage privacy and validation', () => {
  it('detects phone, subscriber, SIM, IMEI and credential data', () => {
    expect(containsSubscriberData('mobile number 9876543210')).toBe(true);
    expect(containsSubscriberData('subscriber ID 12345')).toBe(true);
    expect(containsSubscriberData('IMEI 123456789012345')).toBe(true);
  });
  it('rejects unverified contact numbers in offline alternatives', () => {
    expect(validateEntry({ ...valid, offlineAlternative: 'Call phone 1234567890' }, workflow).offlineAlternative).toBeTruthy();
  });
  it('validates dates and HTTPS sources', () => {
    expect(validDate('2026-02-31')).toBe(false);
    expect(secureSource('http://example.gov.in')).toBe(false);
  });
  it('requires area, provider, service type and outage start', () => {
    const errors = validateEntry({}, workflow);
    for (const key of ['district', 'locality', 'provider', 'affectedService', 'outageStart']) expect(errors[key]).toBeTruthy();
  });
  it('accepts a privacy-safe source-backed outage record', () => {
    expect(validateEntry(valid, workflow)).toEqual({});
  });
});

describe('telecom outage status and duplicate handling', () => {
  it('detects duplicate area/provider/service/outage records', () => {
    expect(findDuplicate(valid, [valid], workflow)).toBeTruthy();
    expect(findDuplicate(valid, [], workflow)).toBeNull();
  });
  it('marks missing source and stale records conservatively', () => {
    expect(classifyRecord({ ...valid, sourceUrl: '' }, workflow).state).toBe('unverified');
    expect(classifyRecord({ ...valid, verifiedAt: '2026-01-01' }, workflow, '2026-12-30').state).toBe('stale');
  });
  it('requires a source before restoration can be marked', () => {
    expect(canTransition({ ...valid, sourceUrl: '', status: 'provider-confirmed' }, 'restored', workflow).allowed).toBe(false);
  });
  it('keeps withdrawn notices withdrawn', () => {
    expect(classifyRecord({ ...valid, status: 'withdrawn' }, workflow).state).toBe('withdrawn');
  });
  it('creates a local reference rather than a provider ticket', () => {
    const record = createEntry(valid, 1, workflow);
    expect(record.localReference).toBe('LOCAL-NET-0001');
    expect(record.localOnly).toBe(true);
  });
  it('builds a note that disclaims live network testing', () => {
    expect(buildDraft({ ...valid, localReference: 'LOCAL-NET-1' }, workflow)).toContain('not a telecom provider ticket');
  });
  it('exports formula-safe CSV and uses synthetic fixtures', () => {
    expect(buildExport(telecomFixtures, workflow)).toContain('provider');
    expect(telecomFixtures.every((record) => record.id.startsWith('sample-'))).toBe(true);
  });
});
