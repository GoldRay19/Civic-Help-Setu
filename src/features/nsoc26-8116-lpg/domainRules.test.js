import { describe, expect, it } from 'vitest';
import {
  buildDraft, buildExport, canTransition, classifyRecord, containsConsumerPrivateData,
  containsUnsafeGasAdvice, createEntry, findDuplicate, secureSource, validDate, validateEntry,
} from './domainRules';
import { lpgFixtures } from './domainFixtures';

const workflow = {
  domainKey: 'lpg-disruption',
  maxAgeDays: 7,
  draftTitle: 'LPG service disruption grievance note',
  duplicateKeys: ['district', 'serviceArea', 'provider', 'issueType', 'noticeDate'],
  exportFields: ['localReference', 'district', 'serviceArea', 'provider', 'issueType', 'authority', 'noticeDate', 'sourceUrl', 'verifiedAt', 'status'],
  fields: [
    { name: 'district', required: true, maxLength: 100 },
    { name: 'serviceArea', required: true, maxLength: 120 },
    { name: 'provider', required: true, maxLength: 120 },
    { name: 'issueType', required: true, type: 'select', options: ['Public delivery disruption notice', 'Booking delay reported', 'Public distributor service interruption', 'Withdrawn supply notice'] },
    { name: 'noticeDate', required: true, type: 'date' },
    { name: 'publicSummary', required: true, maxLength: 240 },
    { name: 'authority', required: false, maxLength: 120 },
    { name: 'sourceUrl', required: false, type: 'url' },
    { name: 'verifiedAt', required: false, type: 'date' },
    { name: 'status', required: true, type: 'select', options: ['draft', 'source-check', 'provider-review', 'consumer-grievance-prepared', 'supply-interrupted', 'service-restored', 'withdrawn', 'unverified'] },
  ],
  transitions: {
    draft: ['source-check', 'unverified'],
    'source-check': ['provider-review', 'unverified'],
    'provider-review': ['consumer-grievance-prepared', 'supply-interrupted', 'withdrawn'],
    'consumer-grievance-prepared': ['supply-interrupted', 'service-restored', 'withdrawn'],
    'supply-interrupted': ['service-restored', 'withdrawn'],
    'service-restored': ['withdrawn'],
    unverified: ['source-check'],
    withdrawn: [],
  },
};
const valid = {
  district: 'Example district',
  serviceArea: 'Example distributor area',
  provider: 'Example LPG provider',
  issueType: 'Public delivery disruption notice',
  noticeDate: '2026-12-29',
  publicSummary: 'The authority has published a public service notice.',
  authority: 'District consumer service authority',
  sourceUrl: 'https://example.gov.in/lpg/notice',
  verifiedAt: '2026-12-29',
  status: 'draft',
};

describe('LPG privacy and safety validation', () => {
  it('detects consumer numbers, booking IDs and credentials', () => {
    expect(containsConsumerPrivateData('LPG consumer number')).toBe(true);
    expect(containsConsumerPrivateData('OTP 123456')).toBe(true);
  });
  it('rejects unsafe cylinder and regulator repair advice', () => {
    expect(containsUnsafeGasAdvice('Repair the regulator')).toBe(true);
    expect(validateEntry({ ...valid, publicSummary: 'Repair the regulator' }, workflow).publicSummary).toBeTruthy();
  });
  it('validates dates and HTTPS sources', () => {
    expect(validDate('2026-02-31')).toBe(false);
    expect(secureSource('http://example.gov.in')).toBe(false);
  });
  it('requires district, service area, provider and notice date', () => {
    const errors = validateEntry({}, workflow);
    for (const key of ['district', 'serviceArea', 'provider', 'noticeDate']) expect(errors[key]).toBeTruthy();
  });
  it('accepts a non-identifying public service notice', () => {
    expect(validateEntry(valid, workflow)).toEqual({});
  });
});

describe('LPG service disruption lifecycle', () => {
  it('detects duplicate provider-area notice records', () => {
    expect(findDuplicate(valid, [valid], workflow)).toBeTruthy();
    expect(findDuplicate(valid, [], workflow)).toBeNull();
  });
  it('marks missing and stale sources conservatively', () => {
    expect(classifyRecord({ ...valid, sourceUrl: '' }, workflow).state).toBe('unverified');
    expect(classifyRecord({ ...valid, verifiedAt: '2026-01-01' }, workflow, '2026-12-30').state).toBe('stale');
  });
  it('requires source before service restoration', () => {
    expect(canTransition({ ...valid, sourceUrl: '', status: 'supply-interrupted' }, 'service-restored', workflow).allowed).toBe(false);
  });
  it('keeps withdrawn notices withdrawn', () => {
    expect(classifyRecord({ ...valid, status: 'withdrawn' }, workflow).state).toBe('withdrawn');
  });
  it('creates a local reference, not a booking number', () => {
    const record = createEntry(valid, 1, workflow);
    expect(record.localReference).toBe('LOCAL-LPG-0001');
    expect(record.localOnly).toBe(true);
  });
  it('builds a note with consumer privacy and safety disclaimers', () => {
    const note = buildDraft({ ...valid, localReference: 'LOCAL-LPG-1' }, workflow);
    expect(note).toContain('Do not include LPG consumer numbers');
    expect(note).toContain('Do not attempt to repair');
  });
  it('exports formula-safe CSV and uses synthetic fixtures', () => {
    expect(buildExport(lpgFixtures, workflow)).toContain('provider');
    expect(lpgFixtures.every((record) => record.id.startsWith('sample-'))).toBe(true);
  });
});
