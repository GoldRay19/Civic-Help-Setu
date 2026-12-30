import { describe, expect, it } from 'vitest';
import {
  buildDraft, buildExport, canTransition, classifyRecord, containsPrivateFuelData,
  containsRestrictedSupplyData, containsUnsafeFuelAdvice, createEntry, findDuplicate,
  secureSource, validDate, validateEntry,
} from './domainRules';
import { fuelSupplyFixtures } from './domainFixtures';

const workflow = {
  domainKey: 'fuel-priority',
  maxAgeDays: 7,
  draftTitle: 'Fuel supply interruption information note',
  duplicateKeys: ['district', 'fuelType', 'publicServiceArea', 'affectedService', 'noticeDate'],
  exportFields: ['localReference', 'district', 'fuelType', 'publicServiceArea', 'affectedService', 'priorityGuidance', 'authority', 'noticeDate', 'sourceUrl', 'verifiedAt', 'status'],
  fields: [
    { name: 'district', required: true, maxLength: 100 },
    { name: 'fuelType', required: true, type: 'select', options: ['Petrol', 'Diesel', 'CNG', 'LPG', 'Other public fuel service'] },
    { name: 'publicServiceArea', required: true, maxLength: 120 },
    { name: 'affectedService', required: true, type: 'select', options: ['Public bus operations', 'Emergency service support information', 'Public utility service', 'Other essential public service'] },
    { name: 'priorityGuidance', required: false, maxLength: 180 },
    { name: 'authority', required: false, maxLength: 120 },
    { name: 'noticeDate', required: true, type: 'date' },
    { name: 'publicSummary', required: true, maxLength: 240 },
    { name: 'sourceUrl', required: false, type: 'url' },
    { name: 'verifiedAt', required: false, type: 'date' },
    { name: 'status', required: true, type: 'select', options: ['draft', 'source-check', 'authority-review', 'interruption-reported', 'priority-guidance-published', 'service-restored', 'withdrawn', 'unverified'] },
  ],
  transitions: {
    draft: ['source-check', 'unverified'],
    'source-check': ['authority-review', 'unverified'],
    'authority-review': ['interruption-reported', 'priority-guidance-published', 'withdrawn'],
    'interruption-reported': ['priority-guidance-published', 'service-restored', 'withdrawn'],
    'priority-guidance-published': ['service-restored', 'withdrawn'],
    'service-restored': ['withdrawn'],
    unverified: ['source-check'],
    withdrawn: [],
  },
};
const valid = {
  district: 'Example district',
  fuelType: 'Diesel',
  publicServiceArea: 'Example public transport service area',
  affectedService: 'Public bus operations',
  priorityGuidance: 'Authority notice identifies a public enquiry route',
  authority: 'District authority',
  noticeDate: '2026-12-29',
  publicSummary: 'The authority has published a fuel service notice.',
  sourceUrl: 'https://example.gov.in/fuel/notice',
  verifiedAt: '2026-12-29',
  status: 'draft',
};

describe('fuel supply privacy and safety rules', () => {
  it('detects vehicle, driver and private contact data', () => {
    expect(containsPrivateFuelData('vehicle registration')).toBe(true);
    expect(containsPrivateFuelData('driver name')).toBe(true);
  });
  it('rejects depot stock and security information', () => {
    expect(containsRestrictedSupplyData('fuel stock quantity')).toBe(true);
    expect(validateEntry({ ...valid, publicSummary: 'Depot stock quantity is 5000' }, workflow).publicSummary).toBeTruthy();
  });
  it('rejects unsafe fuel handling instructions', () => {
    expect(containsUnsafeFuelAdvice('Transfer fuel into bottles')).toBe(true);
    expect(validateEntry({ ...valid, publicSummary: 'Transfer fuel into bottles' }, workflow).publicSummary).toBeTruthy();
  });
  it('validates dates and secure sources', () => {
    expect(validDate('2026-02-31')).toBe(false);
    expect(secureSource('http://example.gov.in')).toBe(false);
  });
  it('requires district, fuel type, service area and notice date', () => {
    const errors = validateEntry({}, workflow);
    for (const key of ['district', 'fuelType', 'publicServiceArea', 'noticeDate']) expect(errors[key]).toBeTruthy();
  });
  it('accepts a neutral public fuel service notice', () => {
    expect(validateEntry(valid, workflow)).toEqual({});
  });
});

describe('fuel priority notice lifecycle', () => {
  it('detects duplicate public service notices', () => {
    expect(findDuplicate(valid, [valid], workflow)).toBeTruthy();
    expect(findDuplicate(valid, [], workflow)).toBeNull();
  });
  it('marks missing and stale authority sources', () => {
    expect(classifyRecord({ ...valid, sourceUrl: '' }, workflow).state).toBe('unverified');
    expect(classifyRecord({ ...valid, verifiedAt: '2026-01-01' }, workflow, '2026-12-30').state).toBe('stale');
  });
  it('requires official source before priority guidance publication', () => {
    expect(canTransition({ ...valid, sourceUrl: '', status: 'authority-review' }, 'priority-guidance-published', workflow).allowed).toBe(false);
  });
  it('does not grant an individual entitlement', () => {
    expect(canTransition({ ...valid, status: 'authority-review' }, 'priority-guidance-published', workflow).reason).toContain('no fuel allocation');
  });
  it('creates a local reference, not an allocation number', () => {
    const record = createEntry(valid, 1, workflow);
    expect(record.localReference).toBe('LOCAL-FUEL-0001');
    expect(record.localOnly).toBe(true);
  });
  it('builds a note that disclaims priority entitlement', () => {
    expect(buildDraft({ ...valid, localReference: 'LOCAL-FUEL-1' }, workflow)).toContain('does not grant entitlement');
  });
  it('exports safe CSV and uses synthetic fixtures', () => {
    expect(buildExport(fuelSupplyFixtures, workflow)).toContain('fuelType');
    expect(fuelSupplyFixtures.every((record) => record.id.startsWith('sample-'))).toBe(true);
  });
});
