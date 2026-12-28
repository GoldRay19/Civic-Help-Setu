import { describe, expect, it } from 'vitest';
import {
  addObservation,
  addRelation,
  buildEntities,
  createDocument,
  filterRecords,
  isOfficialHttpsUrl,
  makeBundle,
  sourceFreshness,
  validateDocument,
  validateImportBundle,
} from './model.js';

const validInput = overrides => ({
  kind: 'renewal-notice',
  title: 'Renewal notice for public land file',
  authority: 'District Revenue Office',
  jurisdiction: 'Example State · Example District',
  sourceTitle: 'Public renewal notice',
  sourceUrl: 'https://revenue.example.gov.in/notices/renewal-2026',
  published: '2026-12-10',
  effective: '2027-01-01',
  expires: null,
  checked: '2026-12-28',
  checksum: null,
  availability: 'available',
  ...overrides,
});

describe('public land lease record model', () => {
  it('accepts valid official HTTPS sources and rejects lookalike or credential URLs', () => {
    expect(isOfficialHttpsUrl('https://revenue.example.gov.in/notices/renewal-2026')).toBe(true);
    expect(isOfficialHttpsUrl('http://revenue.example.gov.in/notices/renewal-2026')).toBe(false);
    expect(isOfficialHttpsUrl('https://example.gov.in.attacker.test/document')).toBe(false);
    expect(isOfficialHttpsUrl('https://person:secret@example.gov.in/document')).toBe(false);
    expect(isOfficialHttpsUrl('javascript:alert(1)')).toBe(false);
  });

  it('rejects malformed dates, inverted validity, unsafe links, and sensitive identifiers', () => {
    const first = createDocument(validInput(), [], new Date('2026-12-28T10:00:00Z')).document;
    expect(validateDocument({ ...first, published: '2026-02-30' })).toMatch(/valid dates/);
    expect(validateDocument({ ...first, effective: '2027-04-01', expires: '2027-03-01' })).toMatch(/Expiry/);
    expect(validateDocument({ ...first, sourceUrl: 'https://attacker.test/notice' })).toMatch(/official/);
    expect(validateDocument({ ...first, title: 'Notice for contact 9876543210' })).toMatch(/Remove personal/);
  });

  it('appends versions without overwriting history and flags duplicate series records', () => {
    const first = createDocument(validInput(), [], new Date('2026-12-28T10:00:00Z')).document;
    const duplicate = createDocument(validInput(), [first], new Date('2026-12-28T10:00:00Z'));
    expect(duplicate.error).toMatch(/Duplicate/);
    const second = createDocument(validInput({ id: first.id, checked: '2026-12-29', checksum: 'a'.repeat(64) }), [first], new Date('2026-12-29T10:00:00Z')).document;
    expect(second.version).toBe(2);
    expect(second.previousVersion).toBe(1);
    expect(first.checked).toBe('2026-12-28');
  });

  it('marks stale, unavailable, invalid, and future source-check dates explicitly', () => {
    expect(sourceFreshness({ availability: 'available', checked: '2026-09-29' }, '2026-12-28')).toBe('fresh');
    expect(sourceFreshness({ availability: 'available', checked: '2026-09-28' }, '2026-12-28')).toBe('stale');
    expect(sourceFreshness({ availability: 'unavailable', checked: '2026-12-28' }, '2026-12-28')).toBe('unavailable');
    expect(sourceFreshness({ availability: 'available', checked: 'not-a-date' }, '2026-12-28')).toBe('unknown');
    expect(sourceFreshness({ availability: 'available', checked: '2027-01-01' }, '2026-12-28')).toBe('conflict');
  });

  it('validates explicit and inferred links and prevents duplicate links', () => {
    const a = createDocument(validInput(), []).document;
    const b = createDocument(validInput({ title: 'Hearing record', sourceTitle: 'Public hearing record', sourceUrl: 'https://revenue.example.gov.in/notices/hearing', kind: 'hearing-record', published: '2026-12-12' }), [a]).document;
    const link = addRelation({ fromId: a.id, toId: b.id, kind: 'refers-to', basis: 'inferred' }, [a, b], []);
    expect(link.relation.basis).toBe('inferred');
    expect(addRelation({ fromId: a.id, toId: b.id, kind: 'refers-to', basis: 'inferred' }, [a, b], [link.relation]).error).toMatch(/already/);
    expect(addRelation({ fromId: a.id, toId: a.id, kind: 'refers-to', basis: 'explicit' }, [a], []).error).toMatch(/different records/);
  });

  it('filters and deterministically sorts records by jurisdiction, kind, freshness, and relationship basis', () => {
    const old = createDocument(validInput({ title: 'Old public notice', checked: '2026-01-01', published: '2026-01-01' }), []).document;
    const current = createDocument(validInput({ title: 'Current public notice', published: '2026-12-10' }), [old]).document;
    const otherJurisdiction = createDocument(validInput({ title: 'Other district notice', jurisdiction: 'Other State · Example District', sourceTitle: 'Other notice', sourceUrl: 'https://records.example.gov.in/other', published: '2026-12-12' }), [old, current]).document;
    const assessed = [old, current, otherJurisdiction].map(row => ({ ...row, freshness: sourceFreshness({ availability: row.availability, checked: row.checked }, '2026-12-28') }));
    expect(filterRecords(assessed, { freshness: 'stale' })).toHaveLength(1);
    expect(filterRecords(assessed, { kind: 'renewal-notice', jurisdiction: 'Example State · Example District' })).toHaveLength(2);
    expect(filterRecords(assessed, { jurisdiction: 'Other State · Example District' })).toHaveLength(1);
    expect(filterRecords(assessed, { authority: 'District Revenue Office', dateFrom: '2026-12-11' })).toHaveLength(1);
    expect(filterRecords(assessed, { basis: 'inferred', basisById: { [old.id]: ['inferred'], [current.id]: [] } })).toHaveLength(1);
    expect(filterRecords(assessed, { query: 'not found' })).toEqual([]);
    const entities = buildEntities(assessed);
    expect(entities.jurisdictions).toHaveLength(2);
    expect(new Set(assessed.map(row => row.jurisdictionId)).size).toBe(2);
  });

  it('keeps community observations category-only, unverified, and duplicate-safe', () => {
    const one = addObservation('date-unclear', '2026-12-20', []);
    expect(one.observation.status).toBe('unverified');
    expect(addObservation('date-unclear', '2026-12-20', [one.observation]).error).toMatch(/already/);
    expect(addObservation('private-narrative', '2026-12-20', []).error).toMatch(/category/);
  });

  it('rejects malformed and cross-jurisdiction version bundles without partial import', () => {
    const first = createDocument(validInput(), []).document;
    const second = createDocument(validInput({ id: first.id, checked: '2026-12-29' }), [first]).document;
    const base = makeBundle({ documents: [first, second], relations: [], observations: [] });
    expect(validateImportBundle(base, '2026-12-28').error).toBeUndefined();
    expect(validateImportBundle({ ...base, documents: [{ ...first, version: 3, previousVersion: 2 }] }, '2026-12-28').error).toMatch(/version chain/);
    expect(validateImportBundle({ ...base, documents: [{ ...first, title: 'Mira 9876543210' }, second] }, '2026-12-28').error).toMatch(/invalid/);
    const changedJurisdiction = createDocument(validInput({ id: first.id, jurisdiction: 'Other State', checked: '2026-12-29', sourceUrl: 'https://revenue.example.gov.in/renewed' }), [first]).document;
    expect(validateImportBundle(makeBundle({ documents: [first, changedJurisdiction], relations: [], observations: [] }), '2026-12-29').error).toMatch(/version chain/);
    expect(validateImportBundle({ ...base, relations: [{ id: 'relation-abc', fromId: first.id, toId: 'missing', kind: 'refers-to', basis: 'inferred' }] }, '2026-12-28').error).toMatch(/invalid/);
  });
});
