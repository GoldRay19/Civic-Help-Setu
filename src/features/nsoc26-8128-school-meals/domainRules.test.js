import { describe, expect, it } from 'vitest';
import {
  buildDraft, buildExport, canTransition, classifyRecord, containsChildMealData,
  createEntry, findDuplicate, secureSource, validDate, validateEntry,
} from './domainRules';
import { schoolMealFixtures } from './domainFixtures';

const workflow = {
  domainKey: 'school-meal',
  maxAgeDays: 14,
  draftTitle: 'School meal continuity review',
  duplicateKeys: ['district', 'schoolCluster', 'mealProgram', 'serviceDate'],
  exportFields: ['localReference', 'district', 'schoolCluster', 'mealProgram', 'serviceDate', 'continuityStatus', 'authority', 'sourceUrl', 'verifiedAt', 'status'],
  fields: [
    { name: 'district', required: true, maxLength: 100 },
    { name: 'schoolCluster', required: true, maxLength: 120 },
    { name: 'mealProgram', required: true, type: 'select', options: ['Public school meal service', 'School meal continuity information'] },
    { name: 'serviceDate', required: true, type: 'date' },
    { name: 'continuityStatus', required: true, type: 'select', options: ['Authority notice published', 'Service interruption reported', 'Withdrawn notice', 'Unknown'] },
    { name: 'publicSummary', required: true, maxLength: 240 },
    { name: 'authority', required: false, maxLength: 120 },
    { name: 'sourceUrl', required: false, type: 'url' },
    { name: 'verifiedAt', required: false, type: 'date' },
    { name: 'status', required: true, type: 'select', options: ['draft', 'source-check', 'authority-review', 'continuity-confirmed', 'service-disrupted', 'restored', 'withdrawn', 'unverified'] },
  ],
  transitions: {
    draft: ['source-check', 'unverified'],
    'source-check': ['authority-review', 'unverified'],
    'authority-review': ['continuity-confirmed', 'service-disrupted', 'withdrawn'],
    'continuity-confirmed': ['service-disrupted', 'restored', 'withdrawn'],
    'service-disrupted': ['restored', 'withdrawn'],
    restored: ['withdrawn'],
    unverified: ['source-check'],
    withdrawn: [],
  },
};
const valid = {
  district: 'Example district',
  schoolCluster: 'Example school cluster',
  mealProgram: 'Public school meal service',
  serviceDate: '2026-12-29',
  continuityStatus: 'Authority notice published',
  publicSummary: 'The district notice describes meal-service continuity arrangements.',
  authority: 'District education office',
  sourceUrl: 'https://example.gov.in/meals/notice',
  verifiedAt: '2026-12-29',
  status: 'draft',
};

describe('school meal privacy and validation', () => {
  it('detects student identity, roll number, allergy and health details', () => {
    expect(containsChildMealData('student name')).toBe(true);
    expect(containsChildMealData('allergy record')).toBe(true);
  });
  it('rejects child-level information in public fields', () => {
    expect(validateEntry({ ...valid, publicSummary: 'Student name and allergy record' }, workflow).publicSummary).toBeTruthy();
  });
  it('rejects unsupported nutrition and food-safety conclusions', () => {
    expect(validateEntry({ ...valid, publicSummary: 'This is a healthy meal' }, workflow).publicSummary).toBeTruthy();
  });
  it('validates dates and secure official sources', () => {
    expect(validDate('2026-02-31')).toBe(false);
    expect(secureSource('http://example.gov.in')).toBe(false);
  });
  it('requires district, school cluster, programme and service date', () => {
    const errors = validateEntry({}, workflow);
    for (const key of ['district', 'schoolCluster', 'mealProgram', 'serviceDate']) expect(errors[key]).toBeTruthy();
  });
  it('accepts a neutral source-backed continuity record', () => {
    expect(validateEntry(valid, workflow)).toEqual({});
  });
});

describe('school meal continuity workflow', () => {
  it('detects duplicate programme records by district, cluster and date', () => {
    expect(findDuplicate(valid, [valid], workflow)).toBeTruthy();
    expect(findDuplicate(valid, [], workflow)).toBeNull();
  });
  it('marks missing source metadata unverified', () => {
    expect(classifyRecord({ ...valid, sourceUrl: '' }, workflow).state).toBe('unverified');
  });
  it('marks old source dates stale', () => {
    expect(classifyRecord({ ...valid, verifiedAt: '2026-01-01' }, workflow, '2026-12-30').state).toBe('stale');
  });
  it('requires an authority source to confirm continuity', () => {
    expect(canTransition({ ...valid, sourceUrl: '', status: 'authority-review' }, 'continuity-confirmed', workflow).allowed).toBe(false);
  });
  it('prevents invalid local status transitions', () => {
    expect(canTransition({ ...valid, status: 'withdrawn' }, 'continuity-confirmed', workflow).allowed).toBe(false);
  });
  it('creates a local-only reference', () => {
    const record = createEntry(valid, 1, workflow);
    expect(record.localReference).toBe('LOCAL-MEAL-0001');
    expect(record.localOnly).toBe(true);
  });
  it('builds a draft that disclaims nutrition assessment and service guarantee', () => {
    expect(buildDraft({ ...valid, localReference: 'LOCAL-MEAL-1' }, workflow)).toContain('does not assess nutrition quality');
  });
  it('exports spreadsheet-safe CSV and uses synthetic fixtures', () => {
    expect(buildExport(schoolMealFixtures, workflow)).toContain('schoolCluster');
    expect(schoolMealFixtures.every((record) => record.id.startsWith('sample-'))).toBe(true);
  });
});
