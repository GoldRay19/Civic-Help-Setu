import { describe, expect, it } from 'vitest';
import {
  buildDraft, buildExport, canTransition, classifyRecord, containsPrivateFerryData,
  containsUnsafeCrossingAdvice, createEntry, findDuplicate, secureSource, validDate, validateEntry,
} from './domainRules';
import { ferryFixtures } from './domainFixtures';

const workflow = {
  domainKey: 'ferry-crossing',
  maxAgeDays: 3,
  draftTitle: 'Ferry suspension notice review',
  duplicateKeys: ['district', 'routeName', 'crossingPoint', 'noticePublishedAt'],
  exportFields: ['localReference', 'district', 'routeName', 'operator', 'crossingPoint', 'noticeType', 'noticePublishedAt', 'sourceUrl', 'verifiedAt', 'status'],
  fields: [
    { name: 'district', required: true, maxLength: 100 },
    { name: 'routeName', required: true, maxLength: 120 },
    { name: 'operator', required: true, maxLength: 120 },
    { name: 'crossingPoint', required: true, maxLength: 120 },
    { name: 'noticeType', required: true, type: 'select', options: ['Temporary suspension notice', 'Reopening notice', 'Community suspension report'] },
    { name: 'noticePublishedAt', required: true, type: 'date' },
    { name: 'publicSummary', required: true, maxLength: 240 },
    { name: 'sourceUrl', required: false, type: 'url' },
    { name: 'verifiedAt', required: false, type: 'date' },
    { name: 'status', required: true, type: 'select', options: ['draft', 'source-check', 'authority-review', 'suspended', 'reopened', 'withdrawn', 'unverified'] },
  ],
  transitions: {
    draft: ['source-check', 'unverified'],
    'source-check': ['authority-review', 'unverified'],
    'authority-review': ['suspended', 'reopened', 'withdrawn'],
    suspended: ['reopened', 'withdrawn'],
    reopened: ['suspended', 'withdrawn'],
    unverified: ['source-check'],
    withdrawn: [],
  },
};
const valid = {
  district: 'Example district',
  routeName: 'Example ferry route',
  operator: 'Ferry authority',
  crossingPoint: 'Public landing point',
  noticeType: 'Temporary suspension notice',
  noticePublishedAt: '2026-12-29',
  publicSummary: 'Authority notice states a temporary crossing suspension.',
  sourceUrl: 'https://example.gov.in/ferry/notice',
  verifiedAt: '2026-12-29',
  status: 'draft',
};

describe('ferry notice safety and privacy rules', () => {
  it('detects operator private contacts and credentials', () => {
    expect(containsPrivateFerryData('crew personal contact')).toBe(true);
    expect(containsPrivateFerryData('OTP 123456')).toBe(true);
  });
  it('rejects unsafe alternative crossing advice', () => {
    expect(containsUnsafeCrossingAdvice('Use an unofficial boat')).toBe(true);
    expect(validateEntry({ ...valid, publicSummary: 'Use an unofficial boat' }, workflow).publicSummary).toBeTruthy();
  });
  it('validates dates and HTTPS source URLs', () => {
    expect(validDate('2026-02-31')).toBe(false);
    expect(secureSource('http://example.gov.in')).toBe(false);
  });
  it('requires route, operator, crossing point and notice date', () => {
    const errors = validateEntry({}, workflow);
    for (const key of ['routeName', 'operator', 'crossingPoint', 'noticePublishedAt']) expect(errors[key]).toBeTruthy();
  });
  it('accepts a source-backed notice record', () => {
    expect(validateEntry(valid, workflow)).toEqual({});
  });
});

describe('ferry notice lifecycle', () => {
  it('detects duplicate route/crossing/date notices', () => {
    expect(findDuplicate(valid, [valid], workflow)).toBeTruthy();
    expect(findDuplicate(valid, [], workflow)).toBeNull();
  });
  it('keeps suspension notices explicit', () => {
    expect(classifyRecord({ ...valid, status: 'suspended' }, workflow).state).toBe('suspended');
  });
  it('does not equate reopening with safety', () => {
    expect(classifyRecord({ ...valid, status: 'reopened' }, workflow).label).toContain('not a live crossing safety assessment');
  });
  it('marks stale and missing sources', () => {
    expect(classifyRecord({ ...valid, sourceUrl: '' }, workflow).state).toBe('unverified');
    expect(classifyRecord({ ...valid, verifiedAt: '2026-01-01' }, workflow, '2026-12-30').state).toBe('stale');
  });
  it('requires an official source before reopening transition', () => {
    expect(canTransition({ ...valid, sourceUrl: '', status: 'suspended' }, 'reopened', workflow).allowed).toBe(false);
  });
  it('creates a local-only reference', () => {
    const record = createEntry(valid, 1, workflow);
    expect(record.localReference).toBe('LOCAL-FERRY-0001');
    expect(record.localOnly).toBe(true);
  });
  it('builds a note that rejects unofficial crossings', () => {
    expect(buildDraft({ ...valid, localReference: 'LOCAL-FERRY-1' }, workflow)).toContain('Do not use an unofficial boat');
  });
  it('exports safe CSV and uses synthetic fixtures', () => {
    expect(buildExport(ferryFixtures, workflow)).toContain('routeName');
    expect(ferryFixtures.every((record) => record.id.startsWith('sample-'))).toBe(true);
  });
});
