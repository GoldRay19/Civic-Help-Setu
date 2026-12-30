import { describe, expect, it } from 'vitest';
import {
  buildDraft, buildExport, canTransition, classifyRecord, containsHousingPrivateData,
  containsUnsafeHousingAdvice, createEntry, findDuplicate, secureSource, validDate, validateEntry,
} from './domainRules';
import { housingFixtures } from './domainFixtures';

const workflow = {
  domainKey: 'housing-habitability',
  maxAgeDays: 30,
  draftTitle: 'Housing inspection and referral preparation',
  duplicateKeys: ['district', 'area', 'housingType', 'visibleIssue', 'observedDate'],
  exportFields: ['localReference', 'district', 'area', 'housingType', 'visibleIssue', 'inspectionRequestType', 'observedDate', 'authority', 'sourceUrl', 'verifiedAt', 'status'],
  fields: [
    { name: 'district', required: true, maxLength: 100 },
    { name: 'area', required: true, maxLength: 120 },
    { name: 'housingType', required: true, type: 'select', options: ['Public housing complex', 'Public rental housing', 'Temporary accommodation facility'] },
    { name: 'visibleIssue', required: true, maxLength: 240 },
    { name: 'inspectionRequestType', required: true, type: 'select', options: ['Public-area habitability inspection enquiry', 'Public-area repair/inspection enquiry', 'Published inspection notice', 'Temporary accommodation referral'] },
    { name: 'observedDate', required: true, type: 'date' },
    { name: 'authority', required: false, maxLength: 120 },
    { name: 'sourceUrl', required: false, type: 'url' },
    { name: 'verifiedAt', required: false, type: 'date' },
    { name: 'status', required: true, type: 'select', options: ['draft', 'observation-recorded', 'authority-review', 'inspection-requested', 'temporary-accommodation-referral', 'inspected', 'withdrawn', 'unverified'] },
  ],
  transitions: {
    draft: ['observation-recorded', 'unverified'],
    'observation-recorded': ['authority-review', 'withdrawn'],
    'authority-review': ['inspection-requested', 'temporary-accommodation-referral', 'withdrawn'],
    'inspection-requested': ['inspected', 'withdrawn'],
    'temporary-accommodation-referral': ['withdrawn'],
    inspected: ['withdrawn'],
    unverified: ['authority-review'],
    withdrawn: [],
  },
};
const valid = {
  district: 'Example district',
  area: 'Ward A public housing area',
  housingType: 'Public housing complex',
  visibleIssue: 'Public-area lighting information requires inspection.',
  inspectionRequestType: 'Public-area habitability inspection enquiry',
  observedDate: '2026-12-29',
  authority: 'Housing authority',
  sourceUrl: 'https://example.gov.in/housing/notice',
  verifiedAt: '2026-12-29',
  status: 'observation-recorded',
};

describe('housing privacy and safe observation rules', () => {
  it('detects private home and tenant details', () => {
    expect(containsHousingPrivateData('home address')).toBe(true);
    expect(containsHousingPrivateData('tenant name')).toBe(true);
  });
  it('rejects instructions to enter or test a potentially unsafe structure', () => {
    expect(containsUnsafeHousingAdvice('Enter the damaged building')).toBe(true);
    expect(validateEntry({ ...valid, visibleIssue: 'Enter the damaged building' }, workflow).visibleIssue).toBeTruthy();
  });
  it('does not require a private home address or tenant identity', () => {
    expect(JSON.stringify(workflow.fields)).not.toMatch(/flat number|tenant name|home address/i);
  });
  it('validates dates and secure source URLs', () => {
    expect(validDate('2026-02-31')).toBe(false);
    expect(secureSource('http://example.gov.in')).toBe(false);
  });
  it('requires district, broad area, issue and observation date', () => {
    const errors = validateEntry({}, workflow);
    for (const key of ['district', 'area', 'visibleIssue', 'observedDate']) expect(errors[key]).toBeTruthy();
  });
  it('accepts a neutral public-area observation', () => {
    expect(validateEntry(valid, workflow)).toEqual({});
  });
});

describe('housing inspection and referral lifecycle', () => {
  it('detects duplicate broad-area issue reports', () => {
    expect(findDuplicate(valid, [valid], workflow)).toBeTruthy();
    expect(findDuplicate(valid, [], workflow)).toBeNull();
  });
  it('marks missing and stale sources conservatively', () => {
    expect(classifyRecord({ ...valid, sourceUrl: '' }, workflow).state).toBe('unverified');
    expect(classifyRecord({ ...valid, verifiedAt: '2026-01-01' }, workflow, '2026-12-30').state).toBe('stale');
  });
  it('requires an authority source before an inspection result is recorded', () => {
    expect(canTransition({ ...valid, sourceUrl: '', status: 'inspection-requested' }, 'inspected', workflow).allowed).toBe(false);
  });
  it('prevents invalid status transitions', () => {
    expect(canTransition({ ...valid, status: 'withdrawn' }, 'inspected', workflow).allowed).toBe(false);
  });
  it('creates a local reference rather than an inspection report number', () => {
    const record = createEntry(valid, 1, workflow);
    expect(record.localReference).toBe('LOCAL-HOUSING-0001');
    expect(record.localOnly).toBe(true);
  });
  it('builds a draft that disclaims habitability certification', () => {
    expect(buildDraft({ ...valid, localReference: 'LOCAL-HOUSING-1' }, workflow)).toContain('not an inspection report');
  });
  it('exports safe CSV and uses synthetic fixtures', () => {
    expect(buildExport(housingFixtures, workflow)).toContain('housingType');
    expect(housingFixtures.every((record) => record.id.startsWith('sample-'))).toBe(true);
  });
});
