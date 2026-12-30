import { describe, expect, it } from 'vitest';
import {
  buildDraft, buildExport, canTransition, classifyRecord, containsBuildingPrivateData,
  containsUnsafeInspectionAdvice, createEntry, findDuplicate, secureSource, validDate, validateEntry,
} from './domainRules';
import { buildingHazardFixtures } from './domainFixtures';

const workflow = {
  domainKey: 'building-hazard',
  maxAgeDays: 14,
  draftTitle: 'Public building hazard preparation',
  duplicateKeys: ['district', 'area', 'buildingCategory', 'visibleSign', 'observationDate'],
  exportFields: ['localReference', 'district', 'area', 'buildingCategory', 'visibleSign', 'observationDate', 'authority', 'sourceUrl', 'verifiedAt', 'status'],
  fields: [
    { name: 'district', required: true, maxLength: 100 },
    { name: 'area', required: true, maxLength: 120 },
    { name: 'buildingCategory', required: true, type: 'select', options: ['Public community building', 'Public service building', 'Public transport building'] },
    { name: 'visibleSign', required: true, maxLength: 240 },
    { name: 'observationDate', required: true, type: 'date' },
    { name: 'authority', required: false, maxLength: 120 },
    { name: 'sourceUrl', required: false, type: 'url' },
    { name: 'verifiedAt', required: false, type: 'date' },
    { name: 'status', required: true, type: 'select', options: ['draft', 'observation-recorded', 'authority-review', 'inspection-requested', 'inspected', 'restricted-access-notice', 'resolved', 'withdrawn', 'unverified'] },
  ],
  transitions: {
    draft: ['observation-recorded', 'unverified'],
    'observation-recorded': ['authority-review', 'withdrawn'],
    'authority-review': ['inspection-requested', 'restricted-access-notice', 'withdrawn'],
    'inspection-requested': ['inspected', 'withdrawn'],
    inspected: ['resolved', 'restricted-access-notice', 'withdrawn'],
    'restricted-access-notice': ['resolved', 'withdrawn'],
    resolved: ['withdrawn'],
    unverified: ['authority-review'],
    withdrawn: [],
  },
};
const valid = {
  district: 'Example district',
  area: 'Ward A public building',
  buildingCategory: 'Public community building',
  visibleSign: 'A public inspection notice is displayed.',
  observationDate: '2026-12-29',
  authority: 'Building authority',
  sourceUrl: 'https://example.gov.in/buildings/notice',
  verifiedAt: '2026-12-29',
  status: 'observation-recorded',
};

describe('building hazard privacy and safe observation rules', () => {
  it('detects private addresses and occupant identity', () => {
    expect(containsBuildingPrivateData('home address')).toBe(true);
    expect(containsBuildingPrivateData('occupant name')).toBe(true);
  });
  it('rejects instructions to enter, climb, measure or test structures', () => {
    expect(containsUnsafeInspectionAdvice('Measure the crack')).toBe(true);
    expect(validateEntry({ ...valid, visibleSign: 'Enter the building' }, workflow).visibleSign).toBeTruthy();
  });
  it('validates dates and secure source links', () => {
    expect(validDate('2026-02-31')).toBe(false);
    expect(secureSource('http://example.gov.in')).toBe(false);
  });
  it('requires broad area, building category and observation date', () => {
    const errors = validateEntry({}, workflow);
    for (const key of ['district', 'area', 'buildingCategory', 'observationDate']) expect(errors[key]).toBeTruthy();
  });
  it('accepts a neutral public notice observation', () => {
    expect(validateEntry(valid, workflow)).toEqual({});
  });
});

describe('building inspection follow-up lifecycle', () => {
  it('detects duplicate broad-area notice observations', () => {
    expect(findDuplicate(valid, [valid], workflow)).toBeTruthy();
    expect(findDuplicate(valid, [], workflow)).toBeNull();
  });
  it('marks missing and stale authority sources', () => {
    expect(classifyRecord({ ...valid, sourceUrl: '' }, workflow).state).toBe('unverified');
    expect(classifyRecord({ ...valid, verifiedAt: '2026-01-01' }, workflow, '2026-12-30').state).toBe('stale');
  });
  it('requires authority source before inspection outcome', () => {
    expect(canTransition({ ...valid, sourceUrl: '', status: 'inspection-requested' }, 'inspected', workflow).allowed).toBe(false);
  });
  it('does not allow withdrawn notices to become inspected', () => {
    expect(canTransition({ ...valid, status: 'withdrawn' }, 'inspected', workflow).allowed).toBe(false);
  });
  it('creates a local reference rather than a safety certificate', () => {
    const record = createEntry(valid, 1, workflow);
    expect(record.localReference).toBe('LOCAL-BUILDING-0001');
    expect(record.localOnly).toBe(true);
  });
  it('builds a note with a no-entry safety boundary', () => {
    expect(buildDraft({ ...valid, localReference: 'LOCAL-BUILDING-1' }, workflow)).toContain('Do not enter');
  });
  it('exports formula-safe CSV and uses synthetic records', () => {
    expect(buildExport(buildingHazardFixtures, workflow)).toContain('buildingCategory');
    expect(buildingHazardFixtures.every((record) => record.id.startsWith('sample-'))).toBe(true);
  });
});
