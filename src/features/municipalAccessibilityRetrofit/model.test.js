import { describe, expect, it } from 'vitest';
import { catalog } from './catalog.js';
import {
  compareVersions, createObservation, documentStates, evidenceBundle, ingestCatalog,
  matchesJurisdiction, reviewRevision, searchWorks, validateCatalog, workSummary,
} from './model.js';

const NOW = '2027-01-01T12:00:00Z';
const copy = () => structuredClone(catalog);
const approve = (doc) => ({ ...doc, review: { state: 'approved', reviewer: 'test-maintainer', at: '2026-12-30T12:00:00Z', reason: 'Synthetic test review only', flags: [] } });
const ingest = (data = copy(), previous = null) => ingestCatalog(data, previous, NOW);

describe('retrofit provenance schema', () => {
  it('validates the official seed without inventing approval or publication dates', () => {
    expect(validateCatalog(catalog, NOW)).toEqual([]);
    expect(catalog.documents.every((d) => d.review.state === 'pending')).toBe(true);
    expect(catalog.documents[0].publicationDate).toBeNull();
  });
  it.each([
    ['date', (d) => { d.publicationDate = '2026-02-30'; }],
    ['future date', (d) => { d.publicationDate = '2028-01-01'; }],
    ['reversed period', (d) => { d.effectiveTo = '2023-01-01'; }],
    ['unsafe scheme', (d) => { d.url = 'javascript:alert(1)'; }],
    ['lookalike host', (d) => { d.url = 'https://ndmc.gov.in.attacker.example/budget'; }],
    ['credentials', (d) => { d.url = 'https://user:secret@ndmc.gov.in/budget'; }],
    ['port', (d) => { d.url = 'https://ndmc.gov.in:8443/budget'; }],
    ['amount type', (d) => { d.budget.amount = '5000000'; }],
    ['negative budget', (d) => { d.budget.amount = -1; }],
    ['misleading basis', (d) => { d.budget.basis = 'approved'; }],
    ['unknown fields', (d) => { d.personalRecord = 'must not be indexed'; }],
    ['invalid refresh', (d) => { d.refreshDays = 0; }],
    ['future retrieval', (d) => { d.lastCheckedAt = '2028-01-01T00:00:00Z'; }],
    ['invalid timestamp hour', (d) => { d.lastCheckedAt = '2026-12-30T24:00:00Z'; }],
    ['missing reference', (d) => { d.parent = { id: 'absent', revision: 1 }; }],
    ['cross-site claim', (d) => { d.facilityIds = ['charak']; }],
    ['unreviewed approval', (d) => { d.review.state = 'approved'; }],
  ])('rejects %s atomically', (_label, mutate) => {
    const data = copy(); mutate(data.documents[0]);
    expect(validateCatalog(data, NOW).length).toBeGreaterThan(0);
    expect(() => ingest(data)).toThrow(/Invalid retrofit/);
    expect(catalog.documents[0].budget.amount).toBe(5000000);
  });
  it('requires exact jurisdiction IDs and validates all cross-record mappings', () => {
    expect(matchesJurisdiction('in-dl-ndmc', 'in-dl-ndmc')).toBe(true);
    expect(matchesJurisdiction('in-dl-ndmc', 'in-dl')).toBe(false);
    expect(matchesJurisdiction(null, null)).toBe(false);
    const data = copy(); data.documents[0].jurisdictionId = 'in-dl';
    expect(validateCatalog(data, NOW).join()).toContain('jurisdiction');
    data.documents[0].jurisdictionId = 'in-dl-ndmc'; data.works[0].facilityIds.push('absent');
    expect(validateCatalog(data, NOW).join()).toContain('work:');
  });
  it('rejects cyclic evidence references', () => {
    const data = copy(); data.documents[0].parent = { id: data.documents[1].id, revision: 1 };
    expect(validateCatalog(data, NOW).join()).toContain('cyclicReference');
  });
  it('handles malformed collections without throwing during validation', () => {
    expect(validateCatalog(null, NOW).length).toBeGreaterThan(0);
    const data = copy(); data.documents = [null, {}];
    expect(validateCatalog(data, NOW).length).toBeGreaterThan(0);
    data.authorities[0].sourceHosts = {};
    expect(validateCatalog(data, NOW).length).toBeGreaterThan(0);
  });
});

describe('idempotent ingestion, revisions and source updates', () => {
  it('deduplicates repeat imports regardless of object key order', () => {
    const first = ingest();
    const data = copy(); data.documents[0] = Object.fromEntries(Object.entries(data.documents[0]).reverse());
    const next = ingest(data, first);
    expect(next.catalog.documents).toEqual(first.catalog.documents);
    expect(next.duplicates).toBe(catalog.documents.length);
    expect(next.conflicts).toEqual([]);
  });
  it('quarantines conflicting edits to immutable revisions without losing either record', () => {
    const first = ingest(); const data = copy(); data.documents[0].budget.amount = 6000000;
    const next = ingest(data, first);
    expect(next.conflicts).toHaveLength(1);
    const original = next.catalog.documents.find((d) => d.id === data.documents[0].id);
    expect(original.budget.amount).toBe(5000000);
    expect(documentStates(original, next, NOW)).toContain('conflicting');
    expect(ingest(data, next).conflicts).toHaveLength(1);
  });
  it('retains old versions and compares changed amounts, provenance and availability', () => {
    const data = copy(); const before = data.documents[0];
    const after = { ...structuredClone(before), revision: 2, availability: 'unavailable', lastCheckedAt: '2026-12-31T12:00:00Z', budget: { ...before.budget, amount: 6000000 } };
    data.documents.push(after);
    const result = ingest(data);
    expect(result.catalog.documents.filter((d) => d.id === before.id)).toHaveLength(2);
    expect(compareVersions(before, after).map((d) => d.field)).toEqual(['budget', 'availability', 'lastCheckedAt']);
    expect(compareVersions(before, after)[0].after.amount).toBe(6000000);
    expect(documentStates(after, result, NOW)).toContain('unavailable');
    expect(documentStates(before, result, NOW)).toContain('superseded');
    expect(() => compareVersions(after, before)).toThrow();
  });
  it('prevents source identities being reassigned to other works', () => {
    const data = copy(); const update = { ...data.documents[0], revision: 2, workId: 'ndmc-bm2-access', facilityIds: data.works[1].facilityIds };
    data.documents.push(update);
    expect(() => ingest(data)).toThrow(/identity cannot move/);
  });
  it('rejects aliases of an existing source so imports cannot create duplicate claims', () => {
    const data = copy(); data.documents.push({ ...structuredClone(data.documents[0]), id: 'duplicate-alias' });
    expect(() => ingest(data)).toThrow(/duplicateSourceIdentity/);
  });
  it('flags conflicting financial claims only for the same basis, scope and period', () => {
    const data = copy(); const other = { ...structuredClone(data.documents[0]), id: 'contradictory-budget', url: 'https://ndmc.gov.in/another-official-test-source.pdf', budget: { amount: 9000000, currency: 'INR', basis: 'estimate' } };
    data.documents.push(other);
    expect(documentStates(data.documents[0], ingest(data), NOW)).toContain('conflicting');
    other.budget.basis = 'revised_estimate';
    expect(documentStates(data.documents[0], ingest(data), NOW)).not.toContain('conflicting');
  });
});

describe('reviewed claims, stale dates and completion scope', () => {
  it('retains historical and stale labels independently and never certifies completion from a tender', () => {
    const data = copy(); data.documents = data.documents.map(approve);
    const imported = ingest(data);
    expect(workSummary(data.works[2], imported, NOW).stage).toBe('Planned — completion not established');
    expect(documentStates(data.documents[0], imported, '2027-05-01T12:00:00Z')).toEqual(['stale', 'historical', 'reviewed']);
    expect(workSummary(data.works[0], imported, '2027-05-01T12:00:00Z').stage).toContain('unverified');
  });
  it('distinguishes site completion from completion of a whole bundled work', () => {
    const data = copy();
    const completion = approve({ ...data.documents[0], id: 'completion', kind: 'completion', publicationDate: '2026-12-20', effectiveFrom: null, effectiveTo: null, budget: null, facilityIds: ['sbs'] });
    data.documents.push(completion);
    expect(workSummary(data.works[0], ingest(data), NOW).stage).toContain('Partial completion');
    completion.facilityIds = [...data.works[0].facilityIds];
    expect(workSummary(data.works[0], ingest(data), NOW).stage).toBe('Completion reported by authority');
    completion.review.flags = ['conflict']; completion.review.state = 'revise';
    expect(workSummary(data.works[0], ingest(data), NOW).stage).toContain('unverified');
  });
  it('requires a completion reference with matching site scope for access changes', () => {
    const data = copy(); data.documents[0].kind = 'access_change'; data.documents[0].budget = null;
    data.documents[0].publicationDate = '2024-04-01';
    expect(validateCatalog(data, NOW).join()).toContain('completionReference');
  });
  it('blocks a corrected completion claim until a reviewer resolves it with a new revision', () => {
    const data = copy();
    const completion = approve({ ...data.documents[0], id: 'completion', kind: 'completion', publicationDate: '2026-12-20', effectiveFrom: null, effectiveTo: null, budget: null });
    data.documents.push(completion);
    data.documents.push({ ...structuredClone(completion), id: 'correction', kind: 'correction', parent: { id: 'completion', revision: 1 }, review: structuredClone(catalog.documents[0].review) });
    const imported = ingest(data);
    expect(documentStates(completion, imported, NOW)).toContain('conflicting');
    expect(workSummary(data.works[0], imported, NOW).stage).toContain('unverified');
  });
  it('creates auditable review revisions and refuses unsupported approvals', () => {
    const original = copy().documents[0];
    const decision = { state: 'approved', reviewer: 'fixture-reviewer', reason: 'Test evidence checked', at: '2026-12-30T00:00:00Z' };
    const approved = reviewRevision(original, decision);
    expect(approved.revision).toBe(2); expect(original.review.state).toBe('pending');
    for (const state of ['revise', 'rejected', 'retired']) expect(reviewRevision(original, { ...decision, state }).review.state).toBe(state);
    expect(() => reviewRevision(original, { ...decision, reason: '' })).toThrow();
    expect(() => reviewRevision({ ...original, availability: 'unavailable' }, decision)).toThrow(/blockers/);
    expect(() => reviewRevision({ ...original, review: { ...original.review, flags: ['privacy'] } }, decision)).toThrow(/blockers/);
    expect(() => reviewRevision(original, { ...decision, at: '2027-12-30T00:00:00Z' })).toThrow(/refresh/);
  });
});

describe('search, exports and privacy', () => {
  it('combines search and structured filters with deterministic sorting', () => {
    const imported = ingest();
    expect(searchWorks(imported, { query: 'mohan revised', jurisdiction: 'in-dl-ndmc', status: 'pending', kind: 'budget_estimate' }, NOW).map((w) => w.id)).toEqual(['ndmc-market-access']);
    expect(searchWorks(imported, { query: 'mohan', kind: 'completion' }, NOW)).toEqual([]);
    expect(searchWorks(imported, { jurisdiction: 'in-dl' }, NOW)).toEqual([]);
    expect(searchWorks(imported, { sort: 'latest' }, NOW)[0].id).toBe('ndmc-bm3-access');
    expect(searchWorks(imported, {}, NOW)).toEqual(searchWorks(imported, {}, NOW));
  });
  it('exports all versions and citations while keeping observations separate and unverified', () => {
    const imported = ingest(); const observation = createObservation('ndmc-market-access', 'access_barrier', '2027-01-01', imported.catalog);
    const output = evidenceBundle(imported, ['ndmc-market-access'], [{ ...observation, email: 'should-not-export@example.org' }], NOW);
    expect(output.documents).toHaveLength(3);
    expect(output.documents.every((d) => d.url && d.lastCheckedAt && d.review)).toBe(true);
    expect(output.residentObservations[0].status).toContain('not an official inspection');
    expect(JSON.stringify(output)).not.toContain('should-not-export');
    expect(output.works[0].stage).toContain('unverified');
    expect(output.works[0].missingEvidence).toContain('completion');
    expect(() => createObservation('bad', 'access_barrier', '2027-01-01', imported.catalog)).toThrow();
    expect(() => createObservation('ndmc-market-access', 'private free text', '2027-01-01', imported.catalog)).toThrow();
  });
  it('withholds privacy-flagged content from exports and full-text matching', () => {
    const data = copy(); data.documents[0].review.flags = ['privacy']; data.documents[0].summary = 'PRIVATE SENTINEL';
    const imported = ingest(data);
    expect(searchWorks(imported, { query: 'SENTINEL' }, NOW)).toEqual([]);
    const bundle = evidenceBundle(imported, [data.works[0].id], [], NOW);
    expect(JSON.stringify(bundle)).not.toContain('PRIVATE SENTINEL');
    expect(bundle.documents.find((d) => d.id === data.documents[0].id).withheld).toContain('privacy');
  });
});
