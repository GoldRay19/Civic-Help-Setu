import { describe, expect, it } from 'vitest';
import {
  AUTHORITIES,
  DOCUMENTS,
  EDITORIAL_REVIEW_QUEUE,
  FACILITIES,
  JURISDICTIONS,
  MODULE_META,
  STATUSES,
  USER_OBSERVATIONS,
} from './catalog.js';
import {
  applyEditorialDecision,
  buildEvidenceBundle,
  buildLookupMaps,
  buildRecordsCsv,
  buildTimelineView,
  compareDocumentVersions,
  computeExplorerSummary,
  enrichDocuments,
  getJurisdictionFilterOptions,
  queryOfficialRecords,
} from './engine.js';
import { EDITORIAL_STATES, SOURCE_LAYERS } from './schemas.js';
import {
  STORAGE_KEY,
  clearLocalExplorerData,
  loadLocalExplorerState,
  saveLocalExplorerState,
} from './storage.js';

describe('explorer query, timeline, and comparison engine', () => {
  const maps = buildLookupMaps({
    jurisdictions: JURISDICTIONS,
    authorities: AUTHORITIES,
    facilities: FACILITIES,
  });
  const enriched = enrichDocuments(DOCUMENTS, maps, MODULE_META.referenceDate);

  it('cascades jurisdiction filter options from state to district to block', () => {
    const mhOpts = getJurisdictionFilterOptions(JURISDICTIONS, AUTHORITIES, {
      stateName: 'Maharashtra',
    });
    expect(mhOpts.districts).toEqual(['Pune']);
    expect(mhOpts.blocks).toEqual(['Haveli']);

    const kaOpts = getJurisdictionFilterOptions(JURISDICTIONS, AUTHORITIES, {
      stateName: 'Karnataka',
    });
    expect(kaOpts.districts).toEqual(['Bengaluru Urban']);
  });

  it('distinguishes current vs historical orders and flags cross-authority results', () => {
    const all = queryOfficialRecords({
      documents: DOCUMENTS,
      jurisdictions: JURISDICTIONS,
      authorities: AUTHORITIES,
      facilities: FACILITIES,
      filters: { recordScope: 'all' },
    });
    expect(all.crossAuthority.hasMultipleAuthorities).toBe(true);

    const mhCurrent = queryOfficialRecords({
      documents: DOCUMENTS,
      jurisdictions: JURISDICTIONS,
      authorities: AUTHORITIES,
      facilities: FACILITIES,
      filters: { stateName: 'Maharashtra', recordScope: 'current' },
    });
    expect(mhCurrent.records.every((r) => r.isCurrent)).toBe(true);
    expect(mhCurrent.crossAuthority.hasMultipleAuthorities).toBe(false);

    const mhHistorical = queryOfficialRecords({
      documents: DOCUMENTS,
      jurisdictions: JURISDICTIONS,
      authorities: AUTHORITIES,
      facilities: FACILITIES,
      filters: { stateName: 'Maharashtra', recordScope: 'historical' },
    });
    expect(mhHistorical.records.every((r) => !r.isCurrent)).toBe(true);
    expect(mhHistorical.records.length).toBeGreaterThanOrEqual(2);
  });

  it('keeps user observations strictly separated from the official timeline', () => {
    const timeline = buildTimelineView({
      documents: DOCUMENTS,
      userObservations: USER_OBSERVATIONS,
      jurisdictions: JURISDICTIONS,
      authorities: AUTHORITIES,
      facilities: FACILITIES,
      filters: {},
    });

    expect(timeline.officialTimeline.every((item) => item.sourceLayer === SOURCE_LAYERS.AUTHORITY_OFFICIAL)).toBe(true);
    expect(timeline.separateObservations.every((item) => item.sourceLayer === SOURCE_LAYERS.USER_OBSERVATION)).toBe(true);
    expect(timeline.separateObservations.every((item) => item.verifiedByAuthority === false)).toBe(true);
  });

  it('compares versions and surfaces renewal condition diffs and status conflicts', () => {
    const v2 = enriched.find((d) => d.id === 'doc-mh-rec-v2');
    const v3 = enriched.find((d) => d.id === 'doc-mh-rec-v3');
    const diff = compareDocumentVersions(v2, v3);

    expect(diff.valid).toBe(true);
    expect(diff.versionOrder).toBe(-1);
    expect(diff.hasStatusConflict).toBe(false);
    expect(diff.changedFieldCount).toBeGreaterThan(3);
    expect(diff.addedConditions.length).toBeGreaterThan(0);
    expect(diff.removedConditions.length).toBeGreaterThan(0);

    const kaState = enriched.find((d) => d.id === 'doc-ka-rec-state');
    const kaDeo = enriched.find((d) => d.id === 'doc-ka-rec-deo');
    const conflictDiff = compareDocumentVersions(kaState, kaDeo);
    expect(conflictDiff.hasStatusConflict).toBe(true);
    expect(conflictDiff.crossAuthorityWarning).toBe(true);
    expect(conflictDiff.periodsOverlap).toBe(true);
  });

  it('excludes null/unavailable action-item counts from totals rather than coercing to zero', () => {
    const summary = computeExplorerSummary(enriched, EDITORIAL_REVIEW_QUEUE);
    expect(summary.conflictCount).toBe(2);
    expect(summary.staleCount).toBe(1);
    expect(summary.missingUpdateCount).toBe(1);
    expect(summary.unavailableCount).toBe(1);
    expect(summary.withdrawnCount).toBe(1);
    expect(summary.openActionItemsUnavailableCount).toBeGreaterThan(0);
    expect(summary.openActionItemsKnownRecords + summary.openActionItemsUnavailableCount).toBe(summary.totalRecords);
  });

  it('exports sanitized JSON evidence bundle and formula-safe CSV', () => {
    const mhFacility = FACILITIES.find((f) => f.id === 'fac-mh-pun-01');
    const bundle = buildEvidenceBundle({
      facility: mhFacility,
      officialRecords: enriched,
      statuses: STATUSES,
      userObservations: USER_OBSERVATIONS,
      editorialFlags: EDITORIAL_REVIEW_QUEUE,
    });
    expect(bundle.bundleDigest).toMatch(/^fnv-/);
    expect(bundle.disclaimer).toContain('does not decide legal rights');
    expect(bundle.authorityPublishedRecords.every((r) => r.sourceLayer === SOURCE_LAYERS.AUTHORITY_OFFICIAL)).toBe(true);
    expect(bundle.separateUserObservationsUnverified.every((o) => o.verifiedByAuthority === false)).toBe(true);

    const csv = buildRecordsCsv([
      {
        ...enriched[0],
        id: '=MALICIOUS()',
      },
    ]);
    expect(csv).toContain('"\'=MALICIOUS()"');
  });

  it('enforces admin role and rationale on human editorial review decisions', () => {
    const item = EDITORIAL_REVIEW_QUEUE[0];
    const citizenResult = applyEditorialDecision({
      item,
      nextStatus: EDITORIAL_STATES.IN_REVIEW,
      rationale: 'Attempted update as citizen role',
      actor: { id: 'u1', role: 'citizen', username: 'citizen_user' },
    });
    expect(citizenResult.ok).toBe(false);

    const shortRationale = applyEditorialDecision({
      item,
      nextStatus: EDITORIAL_STATES.IN_REVIEW,
      rationale: 'short',
      actor: { id: 'a1', role: 'admin', username: 'editor_admin' },
    });
    expect(shortRationale.ok).toBe(false);

    const validResult = applyEditorialDecision({
      item,
      nextStatus: EDITORIAL_STATES.NEEDS_CLARIFICATION,
      rationale: 'Requested verification against official district dispatch register.',
      actor: { id: 'a1', role: 'admin', username: 'editor_admin' },
    });
    expect(validResult.ok).toBe(true);
    expect(validResult.updatedItem.status).toBe(EDITORIAL_STATES.NEEDS_CLARIFICATION);
    expect(validResult.auditEntry.reviewedBy).toBe('editor_admin');
  });
});

describe('storage resilience and privacy mode', () => {
  it('supports session-only memory persistence, corruption recovery, and full delete', () => {
    const store = new Map();
    const fakeLs = {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, v),
      removeItem: (k) => store.delete(k),
    };
    const prevWindow = globalThis.window;
    globalThis.window = { localStorage: fakeLs };
    try {
      clearLocalExplorerData();
      saveLocalExplorerState(
        { userObservations: [{ id: 'obs-1', summary: 'test observation' }] },
        { sessionOnly: true },
      );
      expect(fakeLs.getItem(STORAGE_KEY)).toBeNull();

      fakeLs.setItem(STORAGE_KEY, '{corrupt json');
      const recovered = loadLocalExplorerState();
      expect(recovered.recoveredFromCorruption).toBe(true);
      expect(recovered.state.userObservations).toEqual([]);

      saveLocalExplorerState({ userObservations: [{ id: 'obs-2', summary: 'persisted' }] });
      expect(fakeLs.getItem(STORAGE_KEY)).toContain('obs-2');

      clearLocalExplorerData();
      expect(fakeLs.getItem(STORAGE_KEY)).toBeNull();
    } finally {
      globalThis.window = prevWindow;
    }
  });
});
