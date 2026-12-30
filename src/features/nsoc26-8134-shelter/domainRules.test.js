import { describe, expect, it } from 'vitest';
import {
  buildDraft,
  buildExport,
  canTransition,
  classifyRecord,
  containsShelterSensitiveDetail,
  createEntry,
  findDuplicate,
  validDate,
  validSource,
  validateEntry,
} from './domainRules';
import { shelterGapFixtures } from './domainFixtures';

const workflow = {
  domainKey: 'shelter-gap',
  maxAgeDays: 14,
  draftTitle: 'Shelter service-gap preparation',
  duplicateKeys: ['district', 'facilityType', 'gapCategory', 'observationDate'],
  exportFields: ['localReference', 'district', 'facilityType', 'gapCategory', 'accessImpact', 'observationDate', 'sourceUrl', 'verifiedAt', 'status'],
  fields: [
    { name: 'district', required: true, maxLength: 100 },
    { name: 'facilityType', required: true, type: 'select', options: ['Public emergency shelter', 'Temporary relief centre'] },
    { name: 'gapCategory', required: true, type: 'select', options: ['Accessible sanitation unavailable', 'Registration instructions unclear', 'Published closure notice needs review'] },
    { name: 'accessImpact', required: true, maxLength: 180 },
    { name: 'observationDate', required: true, type: 'date' },
    { name: 'publicSummary', required: true, maxLength: 250 },
    { name: 'sourceUrl', required: false, type: 'url' },
    { name: 'verifiedAt', required: false, type: 'date' },
    { name: 'status', required: true, type: 'select', options: ['draft', 'community-reported', 'authority-review', 'verified-update', 'withdrawn', 'unverified'] },
  ],
  initialStatus: 'community-reported',
  transitions: {
    draft: ['community-reported', 'unverified'],
    'community-reported': ['authority-review', 'withdrawn'],
    'authority-review': ['verified-update', 'withdrawn'],
    'verified-update': ['withdrawn'],
    unverified: ['authority-review'],
    withdrawn: [],
  },
};

const valid = {
  district: 'Example district',
  facilityType: 'Public emergency shelter',
  gapCategory: 'Accessible sanitation unavailable',
  accessImpact: 'Accessible sanitation details are not published',
  observationDate: '2026-12-29',
  publicSummary: 'A resident reports that public accessibility information is unclear.',
  sourceUrl: 'https://example.gov.in/shelter/notice',
  verifiedAt: '2026-12-29',
  status: 'community-reported',
};

describe('shelter service-gap privacy rules', () => {
  it('detects occupancy counts, room numbers and security details', () => {
    expect(containsShelterSensitiveDetail('12 beds available')).toBe(true);
    expect(containsShelterSensitiveDetail('room number 4')).toBe(true);
    expect(containsShelterSensitiveDetail('security code 1234')).toBe(true);
  });

  it('rejects exact occupancy and capacity in public summaries', () => {
    expect(validateEntry({ ...valid, publicSummary: 'There are 42 occupants' }, workflow).publicSummary).toBeTruthy();
  });

  it('rejects sensitive detail in form fields', () => {
    expect(validateEntry({ ...valid, accessImpact: 'Room number 4 and 20 beds' }, workflow).accessImpact).toBeTruthy();
  });

  it('validates strict dates and HTTPS sources', () => {
    expect(validDate('2026-02-31')).toBe(false);
    expect(validSource('http://example.gov.in')).toBe(false);
    expect(validSource('https://user:pass@example.gov.in')).toBe(false);
  });

  it('requires the area, facility, gap and observation date', () => {
    const errors = validateEntry({}, workflow);
    for (const key of ['district', 'facilityType', 'gapCategory', 'observationDate']) {
      expect(errors[key]).toBeTruthy();
    }
  });

  it('accepts a neutral, non-sensitive community report', () => {
    expect(validateEntry(valid, workflow)).toEqual({});
  });
});

describe('shelter report verification lifecycle', () => {
  it('detects duplicate reports by area, facility, gap and date', () => {
    expect(findDuplicate(valid, [valid], workflow)).toBeTruthy();
    expect(findDuplicate(valid, [], workflow)).toBeNull();
  });

  it('labels community reports unverified until authority review', () => {
    expect(classifyRecord(valid, workflow, '2026-12-30').state).toBe('unverified');
  });

  it('marks stale authority data for review', () => {
    const record = { ...valid, status: 'verified-update', authority: 'District authority', verifiedAt: '2026-01-01' };
    expect(classifyRecord(record, workflow, '2026-12-30').state).toBe('stale');
  });

  it('requires an authority and source before verified-update', () => {
    expect(canTransition({ ...valid, authority: '', status: 'authority-review' }, 'verified-update', workflow).allowed).toBe(false);
  });

  it('does not allow a withdrawn record to be reopened silently', () => {
    expect(canTransition({ ...valid, status: 'withdrawn' }, 'verified-update', workflow).allowed).toBe(false);
  });

  it('creates a local reference only', () => {
    const record = createEntry(valid, 1, workflow);
    expect(record.localReference).toBe('LOCAL-SHELTER-0001');
    expect(record.localOnly).toBe(true);
  });

  it('builds a note that disclaims authority verification and occupancy counts', () => {
    const note = buildDraft({ ...valid, localReference: 'LOCAL-SHELTER-1' }, workflow);
    expect(note).toContain('occupancy estimates');
    expect(note).toContain('unverified until reviewed');
  });

  it('exports spreadsheet-safe CSV', () => {
    expect(buildExport([{ ...valid, district: '=1+1' }], workflow)).toContain('"\'=1+1"');
  });

  it('uses synthetic starter records only', () => {
    expect(shelterGapFixtures.every((record) => record.id.startsWith('sample-'))).toBe(true);
  });
});
