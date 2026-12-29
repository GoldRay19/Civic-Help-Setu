import { beforeEach, describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  auditCatalogHealth,
  buildCommunityReportRecord,
  buildPlannerWorkspace,
  detectPlannerConflicts,
  evaluateSourceFreshness,
  exportPlannerChecklistCsv,
  exportPlannerJson,
  filterOfficialSources,
  resolveJurisdiction,
} from './engine.js';
import { FRESHNESS_STATUS, REVIEW_STATES, ROLE_IDS } from './schema.js';
import {
  loadCommunityReports,
  resetMemoryStoreForTests,
  saveCommunityReports,
} from './storage.js';

describe('fisheries harbour planner engine', () => {
  beforeEach(() => {
    resetMemoryStoreForTests();
  });

  it('evaluates all 6 freshness/quality states across official catalog', () => {
    const audit = auditCatalogHealth(OFFICIAL_SOURCES, '2026-12-29');
    expect(audit.isHealthy).toBe(true);
    expect(audit.counts.verified).toBeGreaterThan(0);
    expect(audit.counts.aging).toBeGreaterThan(0);
    expect(audit.counts.stale).toBeGreaterThan(0);
    expect(audit.counts.incomplete).toBeGreaterThan(0);
    expect(audit.counts.conflicting).toBeGreaterThan(0);
    expect(audit.counts.unavailable).toBeGreaterThan(0);
  });

  it('marks non-allowlisted source URLs as incomplete/unverified fallback', () => {
    const result = evaluateSourceFreshness(
      {
        id: 'bad',
        url: 'https://example.org/info',
        lastVerifiedDate: '2026-12-20',
        declaredStatus: FRESHNESS_STATUS.VERIFIED,
      },
      '2026-12-29'
    );
    expect(result.status).toBe(FRESHNESS_STATUS.INCOMPLETE);
    expect(result.reviewState).toBe(REVIEW_STATES.UNVERIFIED_FALLBACK);
  });

  it('falls back safely to unverified other_ut for unknown jurisdictions', () => {
    const resolved = resolveJurisdiction('unknown_state_xyz');
    expect(resolved.id).toBe('other_ut');
    expect(resolved.isUnverifiedFallback).toBe(true);
    expect(resolved.reviewState).toBe(REVIEW_STATES.UNVERIFIED_FALLBACK);
  });

  it('flags conflicting harbour notices, unavailable tariffs, and role mismatches', () => {
    const ws = buildPlannerWorkspace({
      jurisdictionId: 'maharashtra',
      harbourId: 'hbr-mh-west-01',
      roleId: ROLE_IDS.WOMEN_VENDOR,
      selectedServiceIds: ['fac-berthing-quay', 'fac-ice-cold'],
      checkedDocIds: [],
      referenceDate: '2026-12-29',
    });

    const ids = ws.conflicts.map((f) => f.id);
    expect(ids).toContain('harbour-ICE_COLD_ROOM_TIMINGS');
    expect(ids).toContain('jurisdiction-split');
    expect(ids).toContain('fee-schedule-unavailable');
    expect(ids).toContain('role-mismatch-fac-berthing-quay');
    expect(ids).toContain('facility-conflict-fac-ice-cold');
    expect(ids).toContain('checklist-incomplete');
    expect(ws.includesCommunityReports).toBe(false);
  });

  it('keeps fallback jurisdiction conflicts explicit', () => {
    const ws = buildPlannerWorkspace({
      jurisdictionId: 'other_ut',
      roleId: ROLE_IDS.CREW_MEMBER,
      selectedServiceIds: ['fac-auction-hall'],
      referenceDate: '2026-12-29',
    });
    const ids = ws.conflicts.map((f) => f.id);
    expect(ids).toContain('fallback-unverified');
    expect(ids).toContain('facility-unavailable-fac-auction-hall');
    expect(ws.harbour.feeStatus).toBe('unavailable');
  });

  it('handles detectPlannerConflicts safely with empty inputs', () => {
    expect(detectPlannerConflicts({})).toEqual([]);
  });

  it('filters official sources by query, tier, and status', () => {
    const stale = filterOfficialSources(OFFICIAL_SOURCES, {
      status: FRESHNESS_STATUS.STALE,
      referenceDate: '2026-12-29',
    });
    expect(stale.some((s) => s.id === 'src-kl-fisheries')).toBe(true);
    expect(
      filterOfficialSources(OFFICIAL_SOURCES, {
        query: 'nonexistent-keyword-xyz',
        referenceDate: '2026-12-29',
      })
    ).toEqual([]);
  });

  it('pins community reports as non-official on both write and read', () => {
    const record = buildCommunityReportRecord({
      harbourId: 'hbr-tn-east-01',
      category: 'ice_cold_chain',
      observedDate: '2026-12-20',
      maskedRef: 'TN-FHD-12345',
      summary: 'Officer: Mohan phone 9876543210 ice machine under repair.',
    });
    expect(record.isOfficialFact).toBe(false);
    expect(record.reviewState).toBe(REVIEW_STATES.UNVERIFIED_COMMUNITY_REPORT);
    expect(record.summary).toContain('[REDACTED-NAME]');
    expect(record.summary).toContain('[REDACTED-PHONE]');
    expect(record.maskedRef).toBe('TN-FHD-***45');

    // Attempt to spoof official flag via storage
    saveCommunityReports([{ ...record, isOfficialFact: true, reviewState: 'verified_reference' }]);
    const loaded = loadCommunityReports();
    expect(loaded).toHaveLength(1);
    expect(loaded[0].isOfficialFact).toBe(false);
    expect(loaded[0].reviewState).toBe(REVIEW_STATES.UNVERIFIED_COMMUNITY_REPORT);
  });

  it('exports formula-safe CSV and segregated JSON', () => {
    const ws = buildPlannerWorkspace({
      jurisdictionId: 'tamil_nadu',
      roleId: ROLE_IDS.BOAT_OWNER,
      referenceDate: '2026-12-29',
    });
    const csv = exportPlannerChecklistCsv(ws, ['doc-fisher-id']);
    expect(csv).toContain('Ready (Self-checked)');
    expect(csv).toContain('no_planning_aid');

    const json = JSON.parse(
      exportPlannerJson({
        workspace: ws,
        checkedDocIds: ['doc-fisher-id'],
        communityReports: [
          {
            id: 'cr-1',
            summary: 'Unverified note',
            isOfficialFact: true,
          },
        ],
      })
    );
    expect(json.unverifiedCommunityReports[0].isOfficialFact).toBe(false);
    expect(json.unverifiedCommunityReports[0].reviewState).toBe(
      REVIEW_STATES.UNVERIFIED_COMMUNITY_REPORT
    );
  });
});
