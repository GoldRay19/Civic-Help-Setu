import { describe, expect, it } from 'vitest';
import { INITIAL_PERMITS } from './catalog.js';
import {
  buildAllPermitFlags,
  buildFacetOptions,
  buildOfficialNoticeTimeline,
  checkBoundingBoxOverlap,
  checkDateWindowOverlap,
  computeBoundaryDiff,
  detectOverlappingLeases,
  evaluateAreaConsistency,
  exportPermitsToCsv,
  exportPermitsToRedactedJson,
  filterPermits,
  formatAccessibleBoundaryText,
  formatPrintableCitation,
} from './permitEngine.js';

describe('permitEngine: overlapping leases, changed boundaries, and cancelled permits', () => {
  it('detects overlapping active leases while ignoring touching edges and cancelled permits', () => {
    expect(
      checkBoundingBoxOverlap(
        { minLat: 20, maxLat: 21, minLng: 73, maxLng: 74 },
        { minLat: 21, maxLat: 22, minLng: 73, maxLng: 74 }
      ).overlaps
    ).toBe(false);

    expect(
      checkDateWindowOverlap('2026-01-01', '2026-06-30', '2026-06-30', '2026-12-31')
    ).toBe(true);
    expect(
      checkDateWindowOverlap('2026-01-01', '2026-06-29', '2026-06-30', '2026-12-31')
    ).toBe(false);

    const overlaps = detectOverlappingLeases(INITIAL_PERMITS);
    expect(overlaps).toHaveLength(1);
    expect(overlaps[0].permitIds).toEqual(['MH-RSM-2026-002', 'MH-RSM-2026-003']);
    expect(overlaps[0].sharedSurveys).toContain('115');
    expect(overlaps[0].bboxOverlaps).toBe(true);

    // Cancelled permit sharing identical bbox & dates with an active permit must NOT trigger active overlap
    const active = INITIAL_PERMITS[0];
    const cancelledClone = {
      ...active,
      id: 'MH-RSM-CANCELLED-TEST',
      status: 'cancelled',
    };
    expect(detectOverlappingLeases([active, cancelledClone])).toHaveLength(0);
  });

  it('computes changed boundary diffs between original grant and boundary revision notices', () => {
    const amended = INITIAL_PERMITS.find((p) => p.id === 'MH-RSM-2026-001');
    const diff = computeBoundaryDiff(amended);
    expect(diff.hasChanges).toBe(true);
    expect(diff.originalReference).toBe('DMN/NSK/SAND/2025/001');
    expect(diff.latestReference).toBe('DMN/NSK/SAND/2026/AMD-14');
    const fields = diff.changes.map((c) => c.field);
    expect(fields).toContain('Published Area');
    expect(fields).toContain('Survey / Khasra Numbers');
    expect(fields).toContain('Boundary Pillar Coordinates');

    const timeline = buildOfficialNoticeTimeline(amended);
    expect(timeline).toHaveLength(2);
    expect(timeline[0].isSuperseded).toBe(true);
    expect(timeline[1].isSuperseded).toBe(false);
    expect(timeline.every((n) => n.layer === 'official_record')).toBe(true);
  });

  it('flags inconsistent area units, missing maps, cancelled/suspended permits, unavailable sources, and stale dates', () => {
    const { byPermitId } = buildAllPermitFlags(INITIAL_PERMITS, '2026-12-26', 90);

    const inconsistent = byPermitId['UP-RSM-2026-004'].map((f) => f.code);
    expect(inconsistent).toContain('INCONSISTENT_AREA_UNIT');

    const cancelled = byPermitId['UP-RSM-2026-005'].map((f) => f.code);
    expect(cancelled).toContain('CANCELLED_PERMIT');
    expect(cancelled).not.toContain('OVERLAPPING_LEASE');

    const missingMapSuspended = byPermitId['MH-RSM-2026-006'].map((f) => f.code);
    expect(missingMapSuspended).toContain('MISSING_MAP');
    expect(missingMapSuspended).toContain('SUSPENDED_PERMIT');

    const staleExpired = byPermitId['MH-RSM-2025-007'].map((f) => f.code);
    expect(staleExpired).toContain('STALE_VERIFICATION');

    const unavailable = byPermitId['UP-RSM-2026-008'].map((f) => f.code);
    expect(unavailable).toContain('UNAVAILABLE_SOURCE');

    // Area check distinguishes matching units vs mismatched units
    const cleanArea = evaluateAreaConsistency(INITIAL_PERMITS[0]);
    expect(cleanArea.flags).toHaveLength(0);
    const mismatchArea = evaluateAreaConsistency(INITIAL_PERMITS.find((p) => p.id === 'UP-RSM-2026-004'));
    expect(mismatchArea.flags.length).toBeGreaterThanOrEqual(2);
  });

  it('respects exact stale-data threshold boundary (89 vs 90 vs 91 days)', () => {
    const sample = { ...INITIAL_PERMITS[1], lastVerifiedDate: '2026-09-27', sourceStatus: 'verified' };
    // 2026-09-27 to 2026-12-25 = 89 days (fresh)
    expect(
      buildAllPermitFlags([sample], '2026-12-25', 90).byPermitId[sample.id].some(
        (f) => f.code === 'STALE_VERIFICATION'
      )
    ).toBe(false);
    // 2026-09-27 to 2026-12-26 = 90 days (fresh at threshold)
    expect(
      buildAllPermitFlags([sample], '2026-12-26', 90).byPermitId[sample.id].some(
        (f) => f.code === 'STALE_VERIFICATION'
      )
    ).toBe(false);
    // 2026-09-27 to 2026-12-27 = 91 days (stale)
    expect(
      buildAllPermitFlags([sample], '2026-12-27', 90).byPermitId[sample.id].some(
        (f) => f.code === 'STALE_VERIFICATION'
      )
    ).toBe(true);
  });
});

describe('permitEngine: filtering, accessible descriptions, citations, and exports', () => {
  it('filters permits by district, mineral type, authority, status, review flag, and text query', () => {
    const { byPermitId } = buildAllPermitFlags(INITIAL_PERMITS, '2026-12-26', 90);
    const facets = buildFacetOptions(INITIAL_PERMITS);
    expect(facets.districts).toContain('Nashik');
    expect(facets.districts).toContain('Prayagraj');

    expect(filterPermits(INITIAL_PERMITS, { district: 'Prayagraj' }, byPermitId)).toHaveLength(2);
    expect(filterPermits(INITIAL_PERMITS, { mineralType: 'desilted_silt' }, byPermitId)).toHaveLength(1);
    expect(filterPermits(INITIAL_PERMITS, { flagCode: 'OVERLAPPING_LEASE' }, byPermitId)).toHaveLength(2);
    expect(filterPermits(INITIAL_PERMITS, { query: 'Gata-72' }, byPermitId)).toHaveLength(1);
    expect(filterPermits(INITIAL_PERMITS, { onlyNeedsReview: true }, byPermitId).length).toBeGreaterThanOrEqual(5);
  });

  it('generates screen-reader boundary text, printable citations, and safe CSV/JSON exports', () => {
    const permit = INITIAL_PERMITS[0];
    const { byPermitId } = buildAllPermitFlags(INITIAL_PERMITS, '2026-12-26', 90);

    const text = formatAccessibleBoundaryText(permit);
    expect(text).toContain('Godavari River');
    expect(text).toContain('4.10 hectares');
    expect(text).toContain('P1: lat 20.0155, lng 73.7815');

    const citation = formatPrintableCitation(permit, byPermitId[permit.id], '2026-12-26');
    expect(citation).toContain('OFFICIAL PERMIT DISCLOSURE SUMMARY CITATION');
    expect(citation).toContain(permit.publishedPeriodText);
    expect(citation).toContain(permit.sourceUrl);
    expect(citation).toContain('Unverified citizen observations are excluded');

    const csv = exportPermitsToCsv(
      [{ ...permit, leaseName: '=HYPERLINK("bad")' }],
      byPermitId
    );
    expect(csv).toContain('"\'=HYPERLINK(""bad"")"');

    const json = JSON.parse(
      exportPermitsToRedactedJson(
        [{ ...permit, vehicleRegistration: 'MH-12-ZZ-9999' }],
        byPermitId,
        '2026-12-26'
      )
    );
    expect(json.records[0].vehicleRegistration).toBeUndefined();
    expect(json.note).toContain('Citizen observations');
  });
});
