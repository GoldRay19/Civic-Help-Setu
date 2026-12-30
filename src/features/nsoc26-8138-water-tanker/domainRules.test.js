import { describe, expect, it } from 'vitest';
import {
  buildDraft, buildExport, canTransition, classifyRecord, createEntry,
  findDuplicate, findScheduleConflicts, hasSensitiveSupplyData, validDate,
  validHttpsSource, validTime, validateEntry, windowsOverlap,
} from './domainRules';
import { waterTankerFixtures } from './domainFixtures';

const workflow = {
  domainKey: 'water-tanker',
  maxAgeDays: 7,
  initialStatus: 'draft',
  draftTitle: 'Emergency tanker schedule preparation',
  fields: [
    { name: 'serviceArea', required: true, maxLength: 100 },
    { name: 'ward', required: true, maxLength: 60 },
    { name: 'provider', required: true, maxLength: 100 },
    { name: 'servicePoint', required: true, maxLength: 120 },
    { name: 'scheduledDate', required: true, type: 'date' },
    { name: 'windowStart', required: true, type: 'time' },
    { name: 'windowEnd', required: true, type: 'time' },
    { name: 'sourceUrl', required: true, type: 'url' },
    { name: 'verifiedAt', required: true, type: 'date' },
    { name: 'status', required: true, type: 'select', options: ['draft','published','changed','cancelled','superseded','unverified'] },
  ],
  transitions: { draft: ['published','unverified'], published: ['changed','cancelled','superseded'], changed: ['published','cancelled','superseded'], unverified: ['draft','published'] },
};
const valid = {
  serviceArea: 'Example district', ward: 'Ward A', provider: 'Municipal water department',
  servicePoint: 'Community point', scheduledDate: '2026-12-31', windowStart: '08:00',
  windowEnd: '09:30', sourceUrl: 'https://example.gov.in/water/schedule',
  verifiedAt: '2026-12-29', status: 'draft',
};

describe('water tanker schedule validation', () => {
  it('validates a correct 24-hour time', () => { expect(validTime('23:59')).toBe(true); });
  it('rejects impossible time values', () => { expect(validTime('24:00')).toBe(false); expect(validTime('8:30')).toBe(false); });
  it('rejects an end time that is not later than the start', () => {
    expect(validateEntry({ ...valid, windowEnd: '08:00' }, workflow).windowEnd).toBeTruthy();
  });
  it('rejects malformed and rollover calendar dates', () => {
    expect(validDate('2026-02-31')).toBe(false);
    expect(validDate('31-12-2026')).toBe(false);
  });
  it('requires locality, ward, provider, distribution point and schedule window', () => {
    const errors = validateEntry({}, workflow);
    for (const key of ['serviceArea','ward','provider','servicePoint','scheduledDate','windowStart','windowEnd']) expect(errors[key]).toBeTruthy();
  });
  it('requires a credential-free HTTPS source for a published record', () => {
    expect(validHttpsSource('https://user:pass@example.gov.in')).toBe(false);
    expect(validateEntry({ ...valid, status: 'published', sourceUrl: 'http://example.gov.in' }, workflow).sourceUrl).toBeTruthy();
  });
  it('rejects phone, OTP and identity details in schedule entries', () => {
    expect(hasSensitiveSupplyData('Call mobile number 9876543210')).toBe(true);
    expect(hasSensitiveSupplyData('OTP 123456')).toBe(true);
  });
  it('accepts a complete schedule preparation record', () => {
    expect(validateEntry(valid, workflow)).toEqual({});
  });
});

describe('water tanker schedule reconciliation', () => {
  it('detects a duplicate locality, provider, point and date', () => {
    expect(findDuplicate(valid, [valid])).toBeTruthy();
    expect(findDuplicate(valid, [])).toBeNull();
  });
  it('does not label separate distribution points as duplicates', () => {
    expect(findDuplicate(valid, [{ ...valid, servicePoint: 'Different public point' }])).toBeNull();
  });
  it('detects overlapping time windows at the same point and date', () => {
    const first = { ...valid, windowStart: '08:00', windowEnd: '10:00' };
    const second = { ...valid, windowStart: '09:00', windowEnd: '11:00' };
    expect(windowsOverlap(first, second)).toBe(true);
    expect(findScheduleConflicts([first, second])).toHaveLength(1);
  });
  it('does not flag adjacent windows as overlapping', () => {
    expect(windowsOverlap({ windowStart: '08:00', windowEnd: '09:00' }, { windowStart: '09:00', windowEnd: '10:00' })).toBe(false);
  });
  it('does not compare schedules from different localities', () => {
    expect(findScheduleConflicts([valid, { ...valid, serviceArea: 'Other district' }])).toHaveLength(0);
  });
  it('flags sample fixtures as synthetic/unverified or stale rather than live supply', () => {
    const states = waterTankerFixtures.map((record) => classifyRecord(record, workflow, '2026-12-30').state);
    expect(states).toContain('stale');
    expect(states).toContain('unverified');
  });
});

describe('water tanker status and local export', () => {
  it('requires a source before a local schedule can move to published', () => {
    const decision = canTransition({ ...valid, sourceUrl: '' }, 'published', workflow);
    expect(decision.allowed).toBe(false);
  });
  it('prevents a cancelled schedule from silently reopening', () => {
    expect(canTransition({ ...valid, status: 'cancelled' }, 'published', workflow).allowed).toBe(false);
  });
  it('classifies old verification dates as stale', () => {
    expect(classifyRecord({ ...valid, verifiedAt: '2026-01-01' }, workflow, '2026-12-30').state).toBe('stale');
  });
  it('creates a local-only reference and status', () => {
    const record = createEntry(valid, 3, workflow);
    expect(record.localReference).toBe('LOCAL-WATER-0003');
    expect(record.localOnly).toBe(true);
  });
  it('builds a draft that disclaims live position and delivery guarantees', () => {
    const text = buildDraft({ ...valid, localReference: 'LOCAL-WATER-0001' }, workflow);
    expect(text).toContain('not an authority receipt');
    expect(text).toContain('No tanker location');
  });
  it('escapes CSV spreadsheet formulas', () => {
    expect(buildExport([{ ...valid, serviceArea: '=IMPORTDATA("https://bad.test")' }])).toContain('"\'=IMPORTDATA');
  });
});
