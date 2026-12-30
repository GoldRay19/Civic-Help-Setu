import { describe, expect, it } from 'vitest';
import {
  ILLUSTRATIVE_HOTSPOTS,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  buildExportSummaryText,
  buildSafeSourceAuditCsv,
  computeAccountabilitySummary,
  evaluateSourceFreshness,
  filterHotspots,
  filterOfficialSources,
  formatCsvCell,
  resolveGuidedRoute,
} from './engine.js';
import {
  buildStorageKey,
  clearLocalWorkspaceState,
  loadLocalWorkspaceState,
  saveLocalWorkspaceState,
} from './storage.js';
import { buildPublicHotspotProjection } from './privacy.js';

const REF_DATE = '2026-12-30';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

describe('freshness, routing, filtering, and exports (#6895)', () => {
  it('evaluates all freshness and data-quality states accurately', () => {
    expect(
      evaluateSourceFreshness(
        { status: 'verified', freshnessTier: 'grievance_portal', lastVerifiedDate: '2026-12-20' },
        REF_DATE,
      ).state,
    ).toBe('fresh');

    expect(
      evaluateSourceFreshness(
        { status: 'verified', freshnessTier: 'grievance_portal', lastVerifiedDate: '2026-10-10' },
        REF_DATE,
      ).state,
    ).toBe('aging');

    expect(
      evaluateSourceFreshness(
        { status: 'verified', freshnessTier: 'operational_feed', lastVerifiedDate: '2026-12-10' },
        REF_DATE,
      ).state,
    ).toBe('outdated');

    expect(
      evaluateSourceFreshness(
        { status: 'verified', freshnessTier: 'statutory_framework', lastVerifiedDate: null },
        REF_DATE,
      ).state,
    ).toBe('missing_date');

    expect(
      evaluateSourceFreshness(
        { status: 'incomplete', freshnessTier: 'grievance_portal', lastVerifiedDate: '2026-12-15' },
        REF_DATE,
      ).state,
    ).toBe('incomplete');

    expect(
      evaluateSourceFreshness(
        { status: 'conflicting', freshnessTier: 'grievance_portal', lastVerifiedDate: '2026-12-15' },
        REF_DATE,
      ).state,
    ).toBe('conflicting');

    expect(
      evaluateSourceFreshness(
        { status: 'unavailable', freshnessTier: 'operational_feed', lastVerifiedDate: null },
        REF_DATE,
      ).state,
    ).toBe('unavailable');
  });

  it('represents central, state, district, and local-body levels and every edge status in catalog', () => {
    const levels = new Set(OFFICIAL_SOURCES.map((s) => s.authorityLevel));
    expect(levels).toEqual(new Set(['central', 'state', 'district', 'local_body']));

    const states = new Set(
      OFFICIAL_SOURCES.map((s) => evaluateSourceFreshness(s, REF_DATE).state),
    );
    expect(states.has('fresh')).toBe(true);
    expect(states.has('outdated')).toBe(true);
    expect(states.has('conflicting')).toBe(true);
    expect(states.has('incomplete')).toBe(true);
    expect(states.has('unavailable')).toBe(true);
  });

  it('handles emergency banner, corridor override, sewer mix, and ticket-history routing', () => {
    const emergency = resolveGuidedRoute(
      { immediateDanger: 'yes', jurisdictionId: 'mh_mumbai_bmc' },
      OFFICIAL_SOURCES,
      REF_DATE,
    );
    expect(emergency.emergencyBanner).toBe(true);
    expect(emergency.completenessWarnings[0]).toContain('NOT an emergency dispatch system');

    const highway = resolveGuidedRoute(
      {
        jurisdictionId: 'mh_mumbai_bmc',
        corridorType: 'highway_railway',
        issueCategory: 'road_waterlogging',
      },
      OFFICIAL_SOURCES,
      REF_DATE,
    );
    expect(highway.primarySource.id).toBe('SRC-CEN-CORRIDOR-06');
    expect(highway.primarySource.freshness.state).toBe('conflicting');

    const sewerMix = resolveGuidedRoute(
      {
        jurisdictionId: 'tn_chennai_gcc',
        issueCategory: 'sewer_mix_overflow',
        priorTicketStatus: 'closed_persists',
      },
      OFFICIAL_SOURCES,
      REF_DATE,
    );
    expect(sewerMix.additionalSources.some((s) => s.id === 'SRC-ST-MPCB-10')).toBe(true);
    expect(sewerMix.additionalSources.some((s) => s.id === 'SRC-CEN-RTI-05')).toBe(true);
    expect(sewerMix.stages.find((s) => s.isCurrentFocus)?.code).toBe('CLOSED_UNVERIFIED');

    const stale = resolveGuidedRoute(
      { jurisdictionId: 'ka_bengaluru_bbmp', priorTicketStatus: 'returned_jurisdiction' },
      OFFICIAL_SOURCES,
      REF_DATE,
    );
    expect(stale.primarySource.freshness.state).toBe('outdated');
    expect(stale.stages.find((s) => s.isCurrentFocus)?.code).toBe('JURISDICTION_RETURNED');
  });

  it('filters hotspots and official sources cleanly including empty matches', () => {
    const conflicts = filterOfficialSources({
      sources: OFFICIAL_SOURCES,
      statusFilter: 'conflicting',
      referenceDate: REF_DATE,
    });
    expect(conflicts.length).toBeGreaterThanOrEqual(2);

    const delhiHotspots = filterHotspots({
      hotspots: ILLUSTRATIVE_HOTSPOTS,
      sources: OFFICIAL_SOURCES,
      state: 'Delhi',
      referenceDate: REF_DATE,
    });
    expect(delhiHotspots).toHaveLength(1);
    expect(delhiHotspots[0].effectiveQuality).toBe('conflicting');

    const empty = filterHotspots({
      hotspots: ILLUSTRATIVE_HOTSPOTS,
      sources: OFFICIAL_SOURCES,
      query: 'nonexistent-ward-xyz',
      referenceDate: REF_DATE,
    });
    expect(empty).toHaveLength(0);
  });

  it('computes derived KPIs labelled non-official', () => {
    const summary = computeAccountabilitySummary({
      sources: OFFICIAL_SOURCES,
      hotspots: ILLUSTRATIVE_HOTSPOTS,
      localDrafts: [{ id: 'd1' }],
      corrections: [{ id: 'c1' }, { id: 'c2' }],
      referenceDate: REF_DATE,
    });
    expect(summary.dataLayer).toBe('derived');
    expect(summary.isOfficialFinding).toBe(false);
    expect(summary.totalSources).toBe(OFFICIAL_SOURCES.length);
    expect(summary.localDraftCount).toBe(1);
    expect(summary.queuedCorrectionCount).toBe(2);
    expect(summary.needsAttentionCount).toBeGreaterThan(0);
  });

  it('builds non-submission plain-text exports and formula-safe CSV', () => {
    const route = resolveGuidedRoute(
      { jurisdictionId: 'mh_mumbai_bmc', issueCategory: 'choked_stormwater_drain' },
      OFFICIAL_SOURCES,
      REF_DATE,
    );
    const proj = buildPublicHotspotProjection({
      id: 'local-1',
      title: 'Blocked grate',
      wardArea: 'Zone A',
      landmark: 'Market road',
      observedDate: REF_DATE,
      observationSummary: 'Standing water after moderate shower.',
      privateNotes: 'CONFIDENTIAL_PRIVATE_NOTE',
    });
    const text = buildExportSummaryText({
      routeResult: route,
      checkedChecklistIds: ['prep-safety'],
      draftProjection: proj,
      referenceDate: REF_DATE,
    });
    expect(text).toContain('NOT SUBMITTED TO ANY GOVERNMENT AUTHORITY');
    expect(text).toContain('https://portal.mcgm.gov.in/');
    expect(text).toContain('Last Verified Date:');
    expect(text).toContain('[x] Confirm you are observing from a safe, dry location');
    expect(text).not.toContain('CONFIDENTIAL_PRIVATE_NOTE');

    expect(formatCsvCell('=SUM(A1:A2)')).toBe('"\'=SUM(A1:A2)"');
    expect(formatCsvCell('+cmd')).toBe('"\'+cmd"');
    const csv = buildSafeSourceAuditCsv(OFFICIAL_SOURCES, REF_DATE);
    expect(csv.split('\n').length).toBe(OFFICIAL_SOURCES.length + 1);
    expect(csv).toContain('SRC-ULB-BBMP-16');
  });
});

describe('scoped local storage (#6895)', () => {
  it('isolates data by scope and recovers gracefully from corrupt or unavailable storage', () => {
    const mem = createMemoryStorage();
    expect(buildStorageKey('User Alice!')).toBe('civic-help-setu:ufhd:v1:useralice');

    const saveA = saveLocalWorkspaceState(
      'alice',
      { checkedChecklistIds: ['prep-safety'], localDrafts: [{ id: 'a1' }], corrections: [] },
      mem,
    );
    expect(saveA.ok).toBe(true);
    expect(loadLocalWorkspaceState('bob', mem).state.localDrafts).toHaveLength(0);
    expect(loadLocalWorkspaceState('alice', mem).state.localDrafts).toHaveLength(1);

    clearLocalWorkspaceState('alice', mem);
    expect(loadLocalWorkspaceState('alice', mem).state.localDrafts).toHaveLength(0);

    mem.setItem(buildStorageKey('corrupt'), '{bad json');
    const corrupt = loadLocalWorkspaceState('corrupt', mem);
    expect(corrupt.state.localDrafts).toHaveLength(0);
    expect(corrupt.error).toBeTruthy();

    const blocked = loadLocalWorkspaceState('guest', null);
    expect(blocked.storageAvailable).toBe(false);
    expect(blocked.error).toBeTruthy();

    const quotaStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {},
    };
    const quotaRes = saveLocalWorkspaceState('guest', { localDrafts: [] }, quotaStorage);
    expect(quotaRes.ok).toBe(false);
    expect(quotaRes.error).toBeTruthy();
  });
});
