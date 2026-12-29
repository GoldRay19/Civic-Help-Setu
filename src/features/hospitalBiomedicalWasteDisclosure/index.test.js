import { describe, expect, it } from 'vitest';
import { catalog, initialDocuments } from './catalog.js';
import { matchesJurisdiction, officialUrl, validDate, validateDocument } from './schema.js';
import { compareDocuments, documentState, evidenceBundle, recordSourceCheck, reviewSource, searchDocuments, stageSource } from './index.js';

const base = initialDocuments[0];
const initial = () => ({ documents: [...initialDocuments], pending: [], checks: {}, conflicts: [] });
const editor = { roles: ['editor'], reviewedOn: '2026-12-29', publicationConfirmed: true };
const update = () => ({ ...base, id: 'bjrmh-auth-v2', version: 2, effectiveTo: '2028-11-21' });

describe('hospital disclosure schemas', () => {
  it('validates all curated metadata and dates', () => {
    for (const doc of initialDocuments) expect(validateDocument(doc, catalog)).toEqual([]);
    expect(validDate('2026-02-30')).toBe(false);
    expect(validateDocument({ ...base, effectiveFrom: '2028-01-01' }, catalog)).toContain('Invalid period');
    expect(validateDocument({ ...base, patientName: 'private' }, catalog)).toContain('Unexpected fields');
  });
  it('matches both facility and authority jurisdiction and rejects spoofed URLs', () => {
    expect(matchesJurisdiction(catalog.facilities[0], catalog.authorities[0])).toBe(true);
    expect(validateDocument({ ...base, facilityId: 'gmch' }, catalog)).toContain('Jurisdiction or facility mismatch');
    expect(validateDocument({ ...base, jurisdictionId: 'chandigarh' }, catalog)).toContain('Jurisdiction or facility mismatch');
    expect(officialUrl('https://bjrmh.delhi.gov.in.evil.example/file', catalog.authorities[0])).toBe(false);
    expect(officialUrl('http://bjrmh.delhi.gov.in/file', catalog.authorities[0])).toBe(false);
  });
});

describe('source ingestion and review', () => {
  it('deduplicates, flags immutable version conflicts and holds updates for review', () => {
    const state = initial();
    expect(stageSource(state, base, catalog).outcome).toBe('duplicate');
    const conflict = stageSource(state, { ...base, title: 'Changed' }, catalog);
    expect(conflict.outcome).toBe('conflict');
    expect(documentState(base, state.documents, {}, '2026-12-29', conflict.state.conflicts).sourceState).toBe('conflicting');
    const staged = stageSource(state, update(), catalog);
    expect(staged.outcome).toBe('pending');
    expect(staged.state.documents).toHaveLength(initialDocuments.length);
    expect(() => reviewSource(staged.state, update().id, 'approve', {}, catalog)).toThrow('Editor');
    expect(() => reviewSource(staged.state, update().id, 'approve', { ...editor, legalAmbiguity: true }, catalog)).toThrow();
    const approved = reviewSource(staged.state, update().id, 'approve', editor, catalog);
    expect(approved.documents).toHaveLength(initialDocuments.length + 1);
    expect(documentState(base, approved.documents).latest).toBe(false);
    expect(compareDocuments(base, update()).map((d) => d.field)).toContain('effectiveTo');
    expect(stageSource(approved, { ...base, version: 1 }, catalog).outcome).toBe('duplicate');
  });
  it('rejects invalid and cross-jurisdiction updates without publishing', () => {
    expect(stageSource(initial(), { ...update(), jurisdictionId: 'chandigarh' }, catalog).outcome).toBe('invalid');
    expect(stageSource(initial(), { ...update(), facilityId: 'gmch', authorityId: 'cpcc',
      jurisdictionId: 'chandigarh', sourceUrl: initialDocuments[1].sourceUrl }, catalog).outcome).toBe('invalid');
  });
  it('tracks stale, unavailable and expired independently', () => {
    const expired = initialDocuments[1];
    expect(documentState(expired, initialDocuments, {}, '2026-12-29').period).toBe('expired');
    expect(documentState(base, initialDocuments, {}, '2027-06-01').sourceState).toBe('stale');
    const checked = recordSourceCheck(initial(), base.id, { checkedAt: '2026-12-29T08:00:00Z', availability: 'unavailable' }, editor);
    expect(documentState(base, checked.documents, checked.checks, '2026-12-29').sourceState).toBe('unavailable');
    expect(() => recordSourceCheck(checked, base.id, { checkedAt: '2026-12-28T08:00:00Z', availability: 'available' }, editor)).toThrow();
  });
  it('searches and exports only selected official metadata with full version context', () => {
    const docs = [...initialDocuments, update()];
    const found = searchDocuments(docs, catalog, { query: 'babu', type: 'authorization' });
    expect(found).toHaveLength(2);
    const bundle = evidenceBundle([base], catalog, {}, '2026-12-29', [], docs);
    expect(bundle.records[0].indexState.latest).toBe(false);
    expect(bundle.records[0].document.sourceUrl).toBe(base.sourceUrl);
    expect(bundle).not.toHaveProperty('observations');
  });
});

describe('source change detection', () => {
  it('flags changed source bytes until a reviewed version is published', () => {
    const digest = (char) => 'sha256:' + char.repeat(64);
    const first = recordSourceCheck(initial(), base.id, {
      checkedAt: '2026-12-29T08:00:00Z', availability: 'available', digest: digest('a'),
    }, editor);
    const changed = recordSourceCheck(first, base.id, {
      checkedAt: '2026-12-29T09:00:00Z', availability: 'available', digest: digest('b'),
    }, editor);
    expect(documentState(base, changed.documents, changed.checks, '2026-12-29').sourceState).toBe('update_pending');
  });
});
