import { describe, expect, it } from 'vitest';
import {
  buildDraft,
  buildExport,
  canTransition,
  classifyRecord,
  containsFamilyPersonalData,
  createEntry,
  findDuplicate,
  secureSource,
  validDate,
  validateEntry,
} from './domainRules';
import { cremationFixtures } from './domainFixtures';

const workflow = {
  domainKey: 'cremation-disruption',
  maxAgeDays: 30,
  draftTitle: 'Public facility disruption note',
  duplicateKeys: ['district', 'facilityType', 'disruptionType', 'serviceDate'],
  exportFields: ['localReference', 'district', 'facilityType', 'disruptionType', 'serviceDate', 'authority', 'sourceUrl', 'verifiedAt', 'status'],
  fields: [
    { name: 'district', required: true, maxLength: 100 },
    { name: 'facilityType', required: true, type: 'select', options: ['Public cremation facility', 'Public burial ground'] },
    { name: 'disruptionType', required: true, type: 'select', options: ['Public water or sanitation service interruption', 'Published service closure notice', 'Accessibility information unavailable', 'Public fee information unclear'] },
    { name: 'serviceDate', required: true, type: 'date' },
    { name: 'authority', required: true, maxLength: 120 },
    { name: 'publicSummary', required: true, maxLength: 240 },
    { name: 'sourceUrl', required: true, type: 'url' },
    { name: 'verifiedAt', required: true, type: 'date' },
    { name: 'status', required: true, type: 'select', options: ['draft', 'source-check', 'authority-review', 'public-notice', 'service-restored', 'withdrawn', 'unverified'] },
  ],
  transitions: {
    draft: ['source-check', 'unverified'],
    'source-check': ['authority-review', 'unverified'],
    'authority-review': ['public-notice', 'service-restored', 'withdrawn'],
    'public-notice': ['service-restored', 'withdrawn'],
    'service-restored': ['withdrawn'],
    unverified: ['source-check'],
    withdrawn: [],
  },
};

const valid = {
  district: 'Example district',
  facilityType: 'Public cremation facility',
  disruptionType: 'Public water or sanitation service interruption',
  serviceDate: '2026-12-29',
  authority: 'Municipal authority',
  publicSummary: 'Public service information requires confirmation.',
  sourceUrl: 'https://example.gov.in/facility/notice',
  verifiedAt: '2026-12-29',
  status: 'draft',
};

describe('cremation and burial disruption privacy rules', () => {
  it('detects deceased-person and family identifiers', () => {
    expect(containsFamilyPersonalData('deceased person name')).toBe(true);
    expect(containsFamilyPersonalData('family phone number')).toBe(true);
    expect(containsFamilyPersonalData('death certificate number')).toBe(true);
  });

  it('rejects personal details from a public summary', () => {
    expect(validateEntry({ ...valid, publicSummary: 'Family phone number 9876543210' }, workflow).publicSummary).toBeTruthy();
  });

  it('requires district, facility, disruption type and date', () => {
    const errors = validateEntry({}, workflow);
    for (const key of ['district', 'facilityType', 'disruptionType', 'serviceDate']) {
      expect(errors[key]).toBeTruthy();
    }
  });

  it('validates calendar dates and credential-free HTTPS URLs', () => {
    expect(validDate('2026-02-31')).toBe(false);
    expect(secureSource('https://user:pass@example.gov.in')).toBe(false);
  });

  it('accepts a neutral public facility service record', () => {
    expect(validateEntry(valid, workflow)).toEqual({});
  });
});

describe('facility disruption lifecycle', () => {
  it('detects duplicate facility disruption reports', () => {
    expect(findDuplicate(valid, [valid], workflow)).toBeTruthy();
    expect(findDuplicate(valid, [], workflow)).toBeNull();
  });

  it('classifies missing source metadata as unverified', () => {
    expect(classifyRecord({ ...valid, sourceUrl: '' }, workflow).state).toBe('unverified');
  });

  it('marks old source dates stale', () => {
    expect(classifyRecord({ ...valid, verifiedAt: '2026-01-01' }, workflow, '2026-12-30').state).toBe('stale');
  });

  it('requires an issuing authority and source before public notice', () => {
    expect(canTransition({ ...valid, authority: 'Not confirmed', status: 'authority-review' }, 'public-notice', workflow).allowed).toBe(false);
  });

  it('does not allow a withdrawn notice to become current without a new review', () => {
    expect(canTransition({ ...valid, status: 'withdrawn' }, 'public-notice', workflow).allowed).toBe(false);
  });

  it('creates a local-only reference', () => {
    const record = createEntry(valid, 1, workflow);
    expect(record.localReference).toBe('LOCAL-FACILITY-0001');
    expect(record.localOnly).toBe(true);
  });

  it('builds a respectful note that excludes family information', () => {
    expect(buildDraft({ ...valid, localReference: 'LOCAL-FACILITY-1' }, workflow)).toContain('Do not include names');
  });

  it('exports CSV safely and uses synthetic examples', () => {
    expect(buildExport(cremationFixtures, workflow)).toContain('facilityType');
    expect(cremationFixtures.every((record) => record.id.startsWith('sample-'))).toBe(true);
  });
});
