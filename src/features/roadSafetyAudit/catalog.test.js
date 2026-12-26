import { describe, it, expect } from 'vitest';
import {
  buildCitation,
  indexRecords,
  isStaleSource,
  records,
  searchRecords,
  sourceStatus,
  statusBucket,
  validDate,
} from './catalog.js';

describe('roadSafetyAudit catalog validation', () => {
  it('indexes the default verified catalog cleanly in deterministic ID order', () => {
    const indexed = indexRecords(records);
    expect(indexed.length).toBe(records.length);
    expect(indexed.map((r) => r.id)).toEqual(
      [...records.map((r) => r.id)].sort((a, b) => a.localeCompare(b, 'en')),
    );
  });

  it('rejects non-HTTPS, credentialed, or untrusted host URLs', () => {
    const base = { ...records[0] };
    expect(() => indexRecords([{ ...base, url: 'http://morth.nic.in/' }])).toThrow(
      /untrusted/i,
    );
    expect(() => indexRecords([{ ...base, url: 'https://user:pass@morth.nic.in/' }])).toThrow(
      /untrusted/i,
    );
    expect(() => indexRecords([{ ...base, url: 'https://example.com/' }])).toThrow(
      /untrusted/i,
    );
  });

  it('rejects invalid dates, inconsistent publication/effective dates, conflicts, and broken links', () => {
    const base = { ...records[0] };
    expect(validDate('2026-02-29')).toBe(false);
    expect(validDate('2026-12-25')).toBe(true);

    expect(() => indexRecords([{ ...base, checked: '2026-13-01' }])).toThrow(/Incomplete/i);
    expect(() =>
      indexRecords([{ ...base, publishedDate: '2026-12-26', checked: '2026-12-25' }]),
    ).toThrow(/Incomplete/i);
    expect(() =>
      indexRecords([
        {
          ...base,
          publishedDate: '2026-12-10',
          effectiveDate: '2026-12-01',
          checked: '2026-12-25',
        },
      ]),
    ).toThrow(/Incomplete/i);
    expect(() =>
      indexRecords([base, { ...base, title: 'Conflicting duplicate' }]),
    ).toThrow(/Conflicting/i);
    expect(() => indexRecords([{ ...base, nextStepId: 'does-not-exist' }])).toThrow(
      /next-step/i,
    );
    expect(() => indexRecords([{ ...base, nextStepId: base.id }])).toThrow(/next-step/i);
  });

  it('flags stale sources and combines review states accurately', () => {
    const row = records.find((r) => r.id === 'in-nat-tender-portal'); // staleAfterDays: 30
    expect(isStaleSource(row, '2026-12-25')).toBe(false);
    expect(isStaleSource(row, '2027-01-24')).toBe(true);

    expect(sourceStatus(row, 'approved', '2026-12-25')).toBe('Source checked');
    expect(sourceStatus(row, 'approved', '2027-02-01')).toBe('Stale · confirm with authority');
    expect(sourceStatus(row, 'pending', '2027-02-01')).toBe(
      'Stale · disputed · confirm with authority',
    );
    expect(sourceStatus(row, 'retired', '2027-02-01')).toBe('Retired');
    expect(sourceStatus(row, undefined, '2026-12-25')).toBe('Review unavailable · unverified');
    expect(sourceStatus(row, 'approved', '2026-12-01')).toBe('Unverified date');

    expect(statusBucket(row, 'approved', '2027-02-01')).toBe('stale');
    expect(statusBucket(row, 'pending', '2026-12-25')).toBe('disputed');
    expect(statusBucket(row, 'retired', '2026-12-25')).toBe('retired');
  });

  it('filters by jurisdiction, authority, category, status, date range, and keywords', () => {
    const indexed = indexRecords(records);
    const reviews = {
      'in-nat-tender-portal': { state: 'pending', revision: 1, reason: 'Broken link' },
      'mh-transport-portal': { state: 'approved', revision: 0, reason: null },
    };

    expect(searchRecords(indexed, { jurisdiction: 'MH' }, reviews, '2026-12-25').map((r) => r.id)).toEqual([
      'mh-transport-portal',
    ]);
    expect(searchRecords(indexed, { authorityId: 'nhai' }, reviews, '2026-12-25').map((r) => r.id)).toEqual([
      'in-nat-nhai-rectification',
    ]);
    expect(
      searchRecords(indexed, { category: 'Enquiry & RTI' }, reviews, '2026-12-25').map((r) => r.id),
    ).toEqual(['in-nat-rti-online']);
    expect(
      searchRecords(indexed, { publishedStatus: 'disputed' }, reviews, '2026-12-25').map((r) => r.id),
    ).toEqual(['in-nat-tender-portal']);
    expect(
      searchRecords(indexed, { query: 'tender corrigendum' }, reviews, '2026-12-25').map((r) => r.id),
    ).toEqual(['in-nat-tender-portal']);
    expect(
      searchRecords(indexed, { dateFrom: '2027-01-01' }, reviews, '2026-12-25'),
    ).toEqual([]);
  });

  it('builds a citation string containing title, authority, jurisdiction, URL, dates, and status', () => {
    const row = records[0];
    const cite = buildCitation(row, 'Source checked');
    expect(cite).toContain(row.id);
    expect(cite).toContain(row.title);
    expect(cite).toContain(row.url);
    expect(cite).toContain('Published: unavailable');
    expect(cite).toContain('Effective: unavailable');
    expect(cite).toContain(`Last verified: ${row.checked}`);
    expect(cite).toContain('Source checked');
  });
});
