import { describe, expect, it } from 'vitest';
import { catalog } from './catalog.js';
import {
  blankDraft, canAdvance, draftSummary, recordEvent, searchRecords,
  sourceState, usableRecords, validCatalogHistory, validRecord, validateDraft,
} from './model.js';

const today = '2026-07-29';
const base = catalog.records[0];
// Test-only jurisdiction fixtures, never loaded into the public catalog.
const local = { ...catalog.records[2], id: 'test-only-local', district: 'Test District',
  municipality: 'Test Municipality', jurisdiction: 'Maharashtra / Test District / Test Municipality' };

describe('crop-loss source directory', () => {
  it('validates source metadata and excludes duplicates and cross-jurisdiction links', () => {
    expect(validCatalogHistory(catalog)).toBe(true);
    expect(validCatalogHistory({ ...catalog, archive: [base] })).toBe(false);
    expect(validCatalogHistory({
      records: [{ ...base, version: 2, previousVersion: 1 }], archive: [base],
    })).toBe(true);
    expect(catalog.records.every(validRecord)).toBe(true);
    expect(validRecord({ ...base, authority: 'Unverified authority' })).toBe(false);
    expect(validRecord({ ...base, source: { ...base.source, url: 'https://example.org/' } })).toBe(false);
    expect(validRecord({ ...base, source: { ...base.source, checked: '2026-02-30' } })).toBe(false);
    expect(validRecord({ ...local, jurisdiction: 'Odisha' })).toBe(false);
    expect(usableRecords([base, base, local])).toEqual([local]);
  });
  it('keeps national and local records distinct and filters by the full location', () => {
    const rows = [...catalog.records, local];
    expect(searchRecords(rows, { state: 'Odisha', district: 'Test District' }).rows).not.toContain(local);
    expect(searchRecords(rows, { state: 'Maharashtra', district: 'Other' }).rows).not.toContain(local);
    expect(searchRecords(rows, { state: 'Maharashtra', district: 'Test District', municipality: 'Test Municipality' }).rows).toContain(local);
    expect(searchRecords(rows, { state: 'Maharashtra', route: 'relief' }, 99, 1).current).toBe(2);
    expect(searchRecords(rows, { query: 'no match' }).count).toBe(0);
  });
  it('shows stale, conflicting, withdrawn and withheld records explicitly', () => {
    expect(sourceState(base, null, today)).toBe('Reference checked');
    expect(sourceState(base, null, '2026-11-01')).toBe('Stale');
    expect(sourceState(base, { checked: '2026-07-01' }, today)).toBe('Conflicting dates');
    expect(sourceState(base, { pending: ['conflict'] }, today)).toBe('Reported conflict');
    expect(sourceState(base, { publication: 'withheld' }, today)).toBe('Withheld for review');
    expect(sourceState({ ...base, status: 'withdrawn' }, null, today)).toBe('withdrawn');
    expect(sourceState({ ...base, expires: '2026-07-28' }, null, today)).toBe('Expired');
  });
});

describe('private evidence preparation', () => {
  it('requires context and rejects malformed or unexpected fields', () => {
    const empty = blankDraft();
    expect(canAdvance(empty, today)).toBe(false);
    const ready = { ...empty, state: 'Odisha', route: 'insurance' };
    expect(canAdvance(ready, today)).toBe(true);
    expect(validateDraft({ ...ready, identity: 'TEST' }, today)).toBe(false);
    expect(validateDraft({ ...ready, district: '123456789012' }, today)).toBe(false);
    expect(validateDraft({ ...ready, municipality: 'Test' }, today)).toBe(false);
    expect(validateDraft({ ...ready, checks: { photos: 'uploaded' } }, today)).toBe(false);
  });
  it('keeps corrections in history and rejects invalid or out-of-order dates', () => {
    const now = new Date('2026-07-29T12:00:00.000Z');
    let d = { ...blankDraft(), state: 'Odisha', route: 'insurance' };
    d = recordEvent(d, 'notification', '2026-07-20', now);
    d = recordEvent(d, 'assessment', '2026-07-22', now);
    d = recordEvent(d, 'assessment', '2026-07-23', now);
    expect(d.history).toHaveLength(3);
    expect(validateDraft(d, today)).toBe(true);
    expect(recordEvent(d, 'response', '2026-02-30', now)).toBeNull();
    expect(recordEvent(d, 'response', '2026-07-30', now)).toBeNull();
    expect(validateDraft(recordEvent(d, 'response', '2026-07-19', now), today)).toBe(false);
    expect(validateDraft({ ...d, events: {} }, today)).toBe(false);
  });
  it('exports user observations and relevant sources without identifiers or withheld references', () => {
    const d = { ...blankDraft(), state: 'Odisha', route: 'insurance', comparisons: { area: 'different' } };
    const result = draftSummary(d, catalog.records, { 'pmfby-farmer-claim': { publication: 'withheld' } });
    expect(result).toContain('Affected area — different');
    expect(result).toContain('not an official assessment');
    expect(result).not.toContain('farmerClaim');
    expect(result).not.toContain('maharashtra.gov.in');
    expect(draftSummary(blankDraft(), catalog.records)).toBe('');
  });
});
