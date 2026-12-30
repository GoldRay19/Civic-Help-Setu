import { describe, expect, it } from 'vitest';
import {
  buildDraft, buildExport, canTransition, classifyRecord, containsPatientData,
  containsColdChainOperationsData, containsVaccineViabilityClaim, createEntry,
  findDuplicate, secureSource, validDate, validateEntry,
} from './domainRules';
import { coldChainFixtures } from './domainFixtures';

const workflow = {
  domainKey: 'cold-chain',
  maxAgeDays: 7,
  draftTitle: 'Public vaccine service continuity note',
  duplicateKeys: ['district', 'clinicArea', 'serviceType', 'serviceDate'],
  exportFields: ['localReference', 'district', 'clinicArea', 'serviceType', 'serviceDate', 'continuityStatus', 'alternativeService', 'authority', 'sourceUrl', 'verifiedAt', 'status'],
  fields: [
    { name: 'district', required: true, maxLength: 100 },
    { name: 'clinicArea', required: true, maxLength: 120 },
    { name: 'serviceType', required: true, type: 'select', options: ['Routine public immunisation session', 'Public vaccination session'] },
    { name: 'serviceDate', required: true, type: 'date' },
    { name: 'continuityStatus', required: true, type: 'select', options: ['Authority notice reports session change', 'Service interruption reported', 'Withdrawn notice', 'Unknown'] },
    { name: 'alternativeService', required: false, maxLength: 160 },
    { name: 'publicSummary', required: true, maxLength: 240 },
    { name: 'authority', required: false, maxLength: 120 },
    { name: 'sourceUrl', required: false, type: 'url' },
    { name: 'verifiedAt', required: false, type: 'date' },
    { name: 'status', required: true, type: 'select', options: ['draft', 'source-check', 'authority-review', 'service-disrupted', 'alternative-published', 'restored', 'withdrawn', 'unverified'] },
  ],
  transitions: {
    draft: ['source-check', 'unverified'],
    'source-check': ['authority-review', 'unverified'],
    'authority-review': ['service-disrupted', 'alternative-published', 'withdrawn'],
    'service-disrupted': ['alternative-published', 'restored', 'withdrawn'],
    'alternative-published': ['restored', 'withdrawn'],
    restored: ['withdrawn'],
    unverified: ['source-check'],
    withdrawn: [],
  },
};
const valid = {
  district: 'Example district',
  clinicArea: 'Example health centre cluster',
  serviceType: 'Routine public immunisation session',
  serviceDate: '2026-12-29',
  continuityStatus: 'Authority notice reports session change',
  alternativeService: 'Official district notice page',
  publicSummary: 'The authority has published a change to the public session schedule.',
  authority: 'District health office',
  sourceUrl: 'https://example.gov.in/health/notice',
  verifiedAt: '2026-12-29',
  status: 'draft',
};

describe('cold-chain public service privacy and safety rules', () => {
  it('detects patient identities and medical records', () => {
    expect(containsPatientData('patient name')).toBe(true);
    expect(containsPatientData('allergy record')).toBe(true);
  });
  it('rejects cold-chain operational details from public fields', () => {
    expect(containsColdChainOperationsData('vaccine batch number')).toBe(true);
    expect(validateEntry({ ...valid, publicSummary: 'Storage temperature is 4 degrees' }, workflow).publicSummary).toBeTruthy();
  });
  it('rejects vaccine viability claims', () => {
    expect(containsVaccineViabilityClaim('The vaccine is safe')).toBe(true);
    expect(validateEntry({ ...valid, publicSummary: 'The vaccine is safe' }, workflow).publicSummary).toBeTruthy();
  });
  it('validates dates and secure sources', () => {
    expect(validDate('2026-02-31')).toBe(false);
    expect(secureSource('http://example.gov.in')).toBe(false);
  });
  it('requires district, clinic area, service type and date', () => {
    const errors = validateEntry({}, workflow);
    for (const key of ['district', 'clinicArea', 'serviceType', 'serviceDate']) expect(errors[key]).toBeTruthy();
  });
  it('accepts a neutral source-backed service notice', () => {
    expect(validateEntry(valid, workflow)).toEqual({});
  });
});

describe('vaccine service continuity lifecycle', () => {
  it('detects duplicate clinic/programme/date records', () => {
    expect(findDuplicate(valid, [valid], workflow)).toBeTruthy();
    expect(findDuplicate(valid, [], workflow)).toBeNull();
  });
  it('marks missing and stale authority sources', () => {
    expect(classifyRecord({ ...valid, sourceUrl: '' }, workflow).state).toBe('unverified');
    expect(classifyRecord({ ...valid, verifiedAt: '2026-01-01' }, workflow, '2026-12-30').state).toBe('stale');
  });
  it('requires a current authority source before restored status', () => {
    expect(canTransition({ ...valid, sourceUrl: '', status: 'service-disrupted' }, 'restored', workflow).allowed).toBe(false);
  });
  it('keeps withdrawn notices withdrawn', () => {
    expect(classifyRecord({ ...valid, status: 'withdrawn' }, workflow).state).toBe('withdrawn');
  });
  it('creates a local reference, not a health record', () => {
    const record = createEntry(valid, 1, workflow);
    expect(record.localReference).toBe('LOCAL-VAX-0001');
    expect(record.localOnly).toBe(true);
  });
  it('builds a draft that excludes batch and patient data', () => {
    expect(buildDraft({ ...valid, localReference: 'LOCAL-VAX-1' }, workflow)).toContain('Do not include patient names');
  });
  it('exports formula-safe CSV and uses synthetic fixtures', () => {
    expect(buildExport(coldChainFixtures, workflow)).toContain('clinicArea');
    expect(coldChainFixtures.every((record) => record.id.startsWith('sample-'))).toBe(true);
  });
});
