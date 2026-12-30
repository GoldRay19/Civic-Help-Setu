import { describe, expect, it } from 'vitest';
import {
  buildDraft,
  buildExport,
  canTransition,
  classifyRecord,
  containsPrivateData,
  containsSafetyVerdict,
  createEntry,
  findConflictingNotices,
  findDuplicate,
  isSecureSource,
  isValidDate,
  summarize,
  validateEntry,
} from './domainRules';
import { foodSafetyFixtures } from './domainFixtures';

const workflow = {
  domainKey: 'food-safety',
  maxAgeDays: 14,
  draftTitle: 'Food incident notice review',
  duplicateKeys: ['noticeTitle', 'affectedArea', 'noticeDate', 'sourceUrl'],
  conflictKeys: ['affectedArea', 'facilityType', 'noticeDate'],
  exportFields: ['noticeTitle', 'authority', 'affectedArea', 'noticeDate', 'noticeStatus', 'sourceUrl', 'verifiedAt', 'status'],
  fields: [
    { name: 'noticeTitle', required: true, maxLength: 120 },
    { name: 'authority', required: true, maxLength: 120 },
    { name: 'affectedArea', required: true, maxLength: 100 },
    { name: 'facilityType', required: true, maxLength: 80 },
    { name: 'noticeDate', required: true, type: 'date' },
    { name: 'noticeStatus', required: true, type: 'select', options: ['notice-issued', 'inspection-pending', 'corrected', 'withdrawn', 'unknown'] },
    { name: 'publicSummary', required: true, maxLength: 300 },
    { name: 'sourceUrl', required: true, type: 'url' },
    { name: 'verifiedAt', required: true, type: 'date' },
    { name: 'status', required: true, type: 'select', options: ['draft', 'source-check', 'authority-review', 'published', 'corrected', 'withdrawn', 'unverified'] },
  ],
  initialStatus: 'draft',
  transitions: {
    draft: ['source-check', 'unverified'],
    'source-check': ['authority-review', 'unverified'],
    'authority-review': ['published', 'corrected', 'withdrawn'],
    published: ['corrected', 'withdrawn'],
    corrected: ['withdrawn'],
    unverified: ['source-check'],
    withdrawn: [],
  },
};

const valid = {
  noticeTitle: 'District notice 01',
  authority: 'District food safety office',
  affectedArea: 'Ward A',
  facilityType: 'Relief kitchen',
  noticeDate: '2026-12-29',
  noticeStatus: 'inspection-pending',
  publicSummary: 'The authority has issued an inspection notice; no independent conclusion is made.',
  sourceUrl: 'https://example.gov.in/food/notice',
  verifiedAt: '2026-12-29',
  status: 'draft',
};

describe('food safety notice input rules', () => {
  it('rejects HTTP and credential-bearing source URLs', () => {
    expect(isSecureSource('http://example.gov.in')).toBe(false);
    expect(isSecureSource('https://user:pass@example.gov.in')).toBe(false);
  });

  it('validates real calendar dates rather than date-shaped strings', () => {
    expect(isValidDate('2026-02-31')).toBe(false);
    expect(isValidDate('2026-12-29')).toBe(true);
  });

  it('requires the issuing authority and affected public area', () => {
    const errors = validateEntry({}, workflow);
    expect(errors.authority).toBeTruthy();
    expect(errors.affectedArea).toBeTruthy();
  });

  it('rejects public summaries that declare food safe or unsafe', () => {
    expect(containsSafetyVerdict('This food is safe')).toBe(true);
    expect(validateEntry({ ...valid, publicSummary: 'The food is safe' }, workflow).publicSummary).toBeTruthy();
  });

  it('rejects notice statuses that turn the portal into a food-safety adjudicator', () => {
    expect(validateEntry({ ...valid, noticeStatus: 'unsafe' }, workflow).noticeStatus).toBeTruthy();
  });

  it('rejects patient and identity details', () => {
    expect(containsPrivateData('Patient name and phone number')).toBe(true);
    expect(validateEntry({ ...valid, publicSummary: 'Patient name: Asha' }, workflow).publicSummary).toBeTruthy();
  });

  it('rejects invalid dropdown values', () => {
    expect(validateEntry({ ...valid, noticeStatus: 'safe' }, workflow).noticeStatus).toBeTruthy();
  });

  it('accepts a neutral source-backed notice draft', () => {
    expect(validateEntry(valid, workflow)).toEqual({});
  });
});

describe('food safety notice lifecycle and conflict review', () => {
  it('detects possible duplicate notices by title, area, date and source', () => {
    expect(findDuplicate(valid, [valid], workflow)).toBeTruthy();
    expect(findDuplicate(valid, [], workflow)).toBeNull();
  });

  it('detects conflicting authority-reported notice states for the same facility and date', () => {
    const rows = [
      { ...valid, noticeStatus: 'inspection-pending' },
      { ...valid, noticeStatus: 'corrected' },
    ];
    expect(findConflictingNotices(rows, workflow)).toHaveLength(1);
  });

  it('does not report a conflict when authority statuses agree', () => {
    expect(findConflictingNotices([{ ...valid }, { ...valid }], workflow)).toHaveLength(0);
  });

  it('marks withdrawn notices as withdrawn even with a recent source date', () => {
    expect(classifyRecord({ ...valid, status: 'withdrawn' }, workflow, '2026-12-30').state).toBe('withdrawn');
  });

  it('marks missing or stale verification metadata conservatively', () => {
    expect(classifyRecord({ ...valid, verifiedAt: '' }, workflow, '2026-12-30').state).toBe('unverified');
    expect(classifyRecord({ ...valid, verifiedAt: '2026-01-01' }, workflow, '2026-12-30').state).toBe('stale');
  });

  it('requires an issuing authority and HTTPS source before publication', () => {
    expect(canTransition({ ...valid, authority: '', status: 'authority-review' }, 'published', workflow).allowed).toBe(false);
  });

  it('keeps workflow transitions constrained', () => {
    expect(canTransition({ ...valid, status: 'withdrawn' }, 'published', workflow).allowed).toBe(false);
  });

  it('creates a local reference and marks the record local-only', () => {
    const record = createEntry(valid, 2, workflow);
    expect(record.localReference).toBe('LOCAL-FOOD-0002');
    expect(record.localOnly).toBe(true);
  });

  it('summarises stale, unverified and conflicting sample records', () => {
    const summary = summarize(foodSafetyFixtures, workflow, '2026-12-30');
    expect(summary.total).toBeGreaterThan(0);
    expect(summary.conflicts).toBeGreaterThan(0);
  });

  it('escapes spreadsheet formulas in CSV exports', () => {
    const csv = buildExport([{ ...valid, noticeTitle: '=HYPERLINK("https://bad.test")' }], workflow);
    expect(csv).toContain('"\'=HYPERLINK');
  });

  it('builds a neutral note that defers all findings to the issuing authority', () => {
    const note = buildDraft({ ...valid, localReference: 'LOCAL-FOOD-1' }, workflow);
    expect(note).toContain('Do not infer that food is safe or unsafe');
  });
});
