import { describe, expect, it } from 'vitest';
import {
  DEFAULT_AS_OF_ISO,
  OFFICIAL_SOURCES,
  SEED_COMMUNITY_REPORTS,
  SEED_OFFICIAL_CLOSURES,
} from './catalog.js';
import {
  annotateConflicts,
  clusterCommunityReports,
  evaluateFreshness,
  evaluateRouteGuidance,
  filterItems,
  formatIstTimestamp,
  normalizeCorridorKey,
  publishOfficialClosure,
  validateReportDraft,
} from './engine.js';
import { coarsenCoordinate, isSafeHttpUrl, redactText, sanitizeCommunityReportInput } from './privacy.js';
import { clearWorkspaceState, loadWorkspaceState, saveWorkspaceState } from './storage.js';

describe('privacy and data minimization', () => {
  it('rounds coordinates to approximate grid', () => {
    expect(coarsenCoordinate(19.04678)).toBe(19.05);
    expect(coarsenCoordinate('72.86123')).toBe(72.86);
    expect(coarsenCoordinate('')).toBeNull();
  });

  it('redacts PII, credentials, vehicle plates, and precise coordinates', () => {
    const raw =
      'Call 9876543210 or mail user@example.com, Aadhaar 1234 5678 9012, MH 02 AB 1234, OTP: 458912, at 19.04678, 72.86123 <script>alert(1)</script>';
    const res = redactText(raw);
    expect(res.hadSensitiveData).toBe(true);
    expect(res.text).not.toContain('9876543210');
    expect(res.text).not.toContain('user@example.com');
    expect(res.text).not.toContain('1234 5678 9012');
    expect(res.text).not.toContain('MH 02 AB 1234');
    expect(res.text).not.toContain('458912');
    expect(res.text).not.toContain('19.04678');
    expect(res.text).not.toContain('<script>');
  });

  it('forces community submissions to unverified and coarsens coords', () => {
    const { sanitized, coordinatesCoarsened } = sanitizeCommunityReportInput({
      corridor: 'Near Station Underpass',
      note: 'Saw water',
      approxLat: '19.04691',
      approxLng: '72.86342',
      verificationStatus: 'verified_cleared',
    });
    expect(sanitized.verificationStatus).toBe('unverified');
    expect(sanitized.approxLat).toBe(19.05);
    expect(sanitized.approxLng).toBe(72.86);
    expect(coordinatesCoarsened).toBe(true);
  });

  it('accepts only http/https URLs and verifies all catalog source URLs', () => {
    expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpUrl('data:text/html,hi')).toBe(false);
    expect(isSafeHttpUrl('https://ndma.gov.in/')).toBe(true);
    OFFICIAL_SOURCES.forEach((src) => {
      expect(isSafeHttpUrl(src.url)).toBe(true);
      expect(src.jurisdiction.length).toBeGreaterThan(2);
      expect(src.lastVerifiedDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });
  });
});

describe('validation and timestamps', () => {
  it('formats IST timestamps cleanly and handles missing values', () => {
    expect(formatIstTimestamp('2026-12-30T10:00:00Z')).toContain('IST');
    expect(formatIstTimestamp('')).toBe('Timestamp unavailable');
  });

  it('rejects incomplete, future, or half-specified coordinate drafts', () => {
    const bad = validateReportDraft(
      {
        jurisdictionId: '',
        corridor: 'ab',
        hazardType: 'invalid',
        severity: 'invalid',
        observedAt: '2026-12-30T18:00:00Z',
        approxLat: '19.04',
        approxLng: '',
      },
      DEFAULT_AS_OF_ISO,
    );
    expect(bad.ok).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(5);
  });

  it('validates and strips sensitive data from a valid report draft', () => {
    const res = validateReportDraft(
      {
        jurisdictionId: 'mh-mumbai',
        corridor: 'Sample Underpass',
        hazardType: 'submerged_underpass',
        severity: 'knee_moderate',
        observedAt: '2026-12-30T09:30:00Z',
        approxLat: '19.044',
        approxLng: '72.862',
        note: 'Phone 9876543210 submerged lane',
      },
      DEFAULT_AS_OF_ISO,
    );
    expect(res.ok).toBe(true);
    expect(res.record.verificationStatus).toBe('unverified');
    expect(res.record.note).not.toContain('9876543210');
    expect(res.record.approxLat).toBe(19.04);
    expect(res.record.approxLng).toBe(72.86);
  });
});

describe('clustering, staleness, conflicts, and safe-route refusal', () => {
  it('clusters duplicate reports by corridor/proximity within window and keeps separate outside window', () => {
    expect(normalizeCorridorKey('The Sample Railway Underpass Approach!')).toBe('sample railway underpass');
    const reports = [
      ...SEED_COMMUNITY_REPORTS,
      {
        id: 'outside-window',
        jurisdictionId: 'mh-mumbai',
        corridor: 'Sample Railway Underpass North Approach',
        hazardType: 'submerged_underpass',
        severity: 'knee_moderate',
        reportedPassable: false,
        approxLat: 19.04,
        approxLng: 72.86,
        observedAt: '2026-12-29T12:00:00Z',
      },
    ];
    const clusters = clusterCommunityReports(reports, { asOfIso: DEFAULT_AS_OF_ISO });
    const mumbaiActive = clusters.find(
      (c) => c.jurisdictionId === 'mh-mumbai' && !c.isStale,
    );
    const mumbaiOld = clusters.find(
      (c) => c.jurisdictionId === 'mh-mumbai' && c.isStale,
    );
    expect(mumbaiActive.reportCount).toBe(2);
    expect(mumbaiActive.highestSeverity).toBe('waist_severe');
    expect(mumbaiActive.verificationStatus).toBe('unverified');
    expect(mumbaiActive.safeRouteAllowed).toBe(false);
    expect(mumbaiOld.reportCount).toBe(1);
  });

  it('detects stale observations and conflicting internal and official updates', () => {
    const staleCheck = evaluateFreshness('2026-12-29T23:00:00Z', {
      asOfIso: DEFAULT_AS_OF_ISO,
      staleHours: 6,
    });
    expect(staleCheck.state).toBe('stale');

    const clusters = annotateConflicts(
      clusterCommunityReports(SEED_COMMUNITY_REPORTS, { asOfIso: DEFAULT_AS_OF_ISO }),
      [
        ...SEED_OFFICIAL_CLOSURES,
        {
          id: 'off-cleared',
          jurisdictionId: 'mh-mumbai',
          corridor: 'Sample Railway Underpass North Approach',
          status: 'verified_cleared',
          lastVerifiedAt: '2026-12-30T09:50:00Z',
        },
      ],
      DEFAULT_AS_OF_ISO,
    );

    const delhiCluster = clusters.find((c) => c.jurisdictionId === 'dl-south');
    expect(delhiCluster.hasInternalConflict).toBe(true);
    expect(delhiCluster.hasConflict).toBe(true);

    const chennaiCluster = clusters.find((c) => c.jurisdictionId === 'tn-chennai');
    expect(chennaiCluster.isStale).toBe(true);
  });

  it('flags conflict when official says cleared while fresh community report says flooded', () => {
    const clusters = annotateConflicts(
      clusterCommunityReports(
        [
          {
            id: 'r1',
            jurisdictionId: 'ka-bengaluru',
            corridor: 'Test Lake Underpass',
            hazardType: 'submerged_underpass',
            severity: 'knee_moderate',
            reportedPassable: false,
            observedAt: '2026-12-30T09:40:00Z',
          },
        ],
        { asOfIso: DEFAULT_AS_OF_ISO },
      ),
      [
        {
          id: 'o1',
          jurisdictionId: 'ka-bengaluru',
          corridor: 'Test Lake Underpass',
          status: 'verified_cleared',
          lastVerifiedAt: '2026-12-30T09:20:00Z',
        },
      ],
      DEFAULT_AS_OF_ISO,
    );
    expect(clusters[0].hasConflict).toBe(true);
    expect(clusters[0].conflictReasons[0]).toContain('cleared');
  });

  it('never generates safe routes for unverified, conflicting, stale, unavailable, or official notices', () => {
    expect(evaluateRouteGuidance({ officialClosure: null, asOfIso: DEFAULT_AS_OF_ISO }).safeRouteGenerated).toBe(false);
    expect(evaluateRouteGuidance({ officialClosure: SEED_OFFICIAL_CLOSURES[0], sourceAvailable: false, asOfIso: DEFAULT_AS_OF_ISO }).allowed).toBe(false);
    expect(evaluateRouteGuidance({ officialClosure: SEED_OFFICIAL_CLOSURES[1], asOfIso: DEFAULT_AS_OF_ISO }).label).toContain('conflicting');
    expect(evaluateRouteGuidance({ officialClosure: SEED_OFFICIAL_CLOSURES[2], asOfIso: DEFAULT_AS_OF_ISO }).label).toContain('stale');
    expect(evaluateRouteGuidance({ officialClosure: SEED_OFFICIAL_CLOSURES[3], asOfIso: DEFAULT_AS_OF_ISO }).label).toContain('unavailable');
    expect(evaluateRouteGuidance({ officialClosure: SEED_OFFICIAL_CLOSURES[0], asOfIso: DEFAULT_AS_OF_ISO }).safeRouteGenerated).toBe(false);
  });

  it('gates official publishing to authority roles and preserves superseding history', () => {
    const blocked = publishOfficialClosure({
      actorRole: 'community',
      draft: {
        jurisdictionId: 'mh-mumbai',
        corridor: 'New Flooded Lane',
        hazardType: 'waterlogged_road',
        status: 'verified_closed',
        authorityName: 'Self',
        sourceUrl: 'https://www.mcgm.gov.in/',
        summary: 'Attempted unauthorized publish',
      },
      existingClosures: SEED_OFFICIAL_CLOSURES,
      asOfIso: DEFAULT_AS_OF_ISO,
    });
    expect(blocked.ok).toBe(false);

    const dup = publishOfficialClosure({
      actorRole: 'traffic_police',
      draft: {
        jurisdictionId: 'mh-mumbai',
        corridor: 'Sample Railway Underpass North Approach',
        hazardType: 'submerged_underpass',
        status: 'verified_restricted',
        authorityName: 'Traffic Police Desk',
        sourceUrl: 'https://www.mcgm.gov.in/',
        summary: 'Updated barricade restriction on approach road.',
      },
      existingClosures: SEED_OFFICIAL_CLOSURES,
      asOfIso: DEFAULT_AS_OF_ISO,
    });
    expect(dup.ok).toBe(false);
    expect(dup.errors[0]).toContain('Supersede');

    const superseded = publishOfficialClosure({
      actorRole: 'traffic_police',
      draft: {
        jurisdictionId: 'mh-mumbai',
        corridor: 'Sample Railway Underpass North Approach',
        hazardType: 'submerged_underpass',
        status: 'verified_restricted',
        authorityName: 'Traffic Police Desk',
        sourceUrl: 'https://www.mcgm.gov.in/',
        summary: 'Reconciled notice with restricted controlled passage.',
      },
      existingClosures: SEED_OFFICIAL_CLOSURES,
      supersedesId: 'demo-off-201',
      asOfIso: DEFAULT_AS_OF_ISO,
    });
    expect(superseded.ok).toBe(true);
    expect(superseded.published.history).toHaveLength(2);
    const oldNotice = superseded.closures.find((c) => c.id === 'demo-off-201');
    expect(oldNotice.status).toBe('superseded');
  });

  it('filters items and handles storage save/load/clear safely', () => {
    const clusters = annotateConflicts(
      clusterCommunityReports(SEED_COMMUNITY_REPORTS, { asOfIso: DEFAULT_AS_OF_ISO }),
      SEED_OFFICIAL_CLOSURES,
      DEFAULT_AS_OF_ISO,
    );
    expect(filterItems(clusters, { status: 'stale' })).toHaveLength(1);
    expect(filterItems(clusters, { status: 'conflicting' })).toHaveLength(1);
    expect(filterItems(clusters, { query: 'nonexistent-road-xyz' })).toHaveLength(0);

    saveWorkspaceState('unit-test', {
      reports: [{ id: 't1', corridor: 'Road A', note: '9876543210' }],
      officialClosures: [],
    });
    const loaded = loadWorkspaceState('unit-test');
    expect(loaded.ok).toBe(true);
    expect(loaded.data.reports[0].note).not.toContain('9876543210');
    clearWorkspaceState('unit-test');
    expect(loadWorkspaceState('unit-test').data).toBeNull();
  });
});
