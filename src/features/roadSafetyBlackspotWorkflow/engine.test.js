import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  appendStatusEvent,
  buildCorrectionIssueDraft,
  buildEvidenceSummaryDraft,
  classifyRoadSafetyIssue,
  clusterDuplicateReports,
  evaluateSourceFreshness,
  exportReportsCsv,
  exportReportsJson,
  haversineDistanceMeters,
  resolveCompetentAuthority,
} from './engine.js';

describe('source freshness evaluation', () => {
  it('flags verified, stale (>180d), conflicting, expired, unavailable, and missing-date records accurately', () => {
    const morth = OFFICIAL_SOURCES.find((s) => s.id === 'src-morth');
    expect(evaluateSourceFreshness(morth, '2026-12-29').status).toBe('verified');

    const uppwd = OFFICIAL_SOURCES.find((s) => s.id === 'src-up-pwd');
    expect(evaluateSourceFreshness(uppwd, '2026-12-29').status).toBe('stale');

    const unavail = OFFICIAL_SOURCES.find((s) => s.id === 'src-edge-unavailable-ulb');
    expect(evaluateSourceFreshness(unavail, '2026-12-29').status).toBe('unavailable');

    const conflict = OFFICIAL_SOURCES.find((s) => s.id === 'src-edge-conflicting-junction');
    expect(evaluateSourceFreshness(conflict, '2026-12-29').status).toBe('conflicting');

    const expired = OFFICIAL_SOURCES.find((s) => s.id === 'src-edge-expired-circular');
    expect(evaluateSourceFreshness(expired, '2026-12-29').status).toBe('expired');

    const missingDate = { ...morth, lastVerifiedDate: '' };
    expect(evaluateSourceFreshness(missingDate, '2026-12-29').status).toBe('missing');

    const futureDate = { ...morth, lastVerifiedDate: '2027-02-01' };
    expect(evaluateSourceFreshness(futureDate, '2026-12-29').status).toBe('missing');
  });
});

describe('duplicate clustering & Haversine distance', () => {
  it('computes geodesic distance and handles missing coordinates safely', () => {
    const d = haversineDistanceMeters(
      { lat: 18.52, lng: 73.856 },
      { lat: 18.5207, lng: 73.8566 }
    );
    expect(d).toBeGreaterThan(80);
    expect(d).toBeLessThan(120);
    expect(haversineDistanceMeters({ lat: null, lng: 73.8 }, { lat: 18.5, lng: 73.8 })).toBeNull();
  });

  it('clusters nearby reports while preserving conflicts and separating unmapped entries', () => {
    const reports = [
      { id: 'r1', lat: 18.52, lng: 73.856, roadClass: 'national_highway', issueType: 'sightline_geometry' },
      { id: 'r2', lat: 18.5205, lng: 73.8564, roadClass: 'municipal_urban', issueType: 'lighting_visibility' },
      { id: 'r3', lat: 28.613, lng: 77.209, roadClass: 'municipal_urban', issueType: 'pedestrian_crossing' },
      { id: 'r4', lat: null, lng: null, roadClass: 'rural_pmgsy', issueType: 'surface_drainage' },
    ];
    const res = clusterDuplicateReports(reports, { radiusMeters: 150 });
    expect(res.duplicateClusterCount).toBe(1);
    expect(res.unmapped.map((r) => r.id)).toEqual(['r4']);

    const multi = res.clusters.find((c) => c.isDuplicateCandidate);
    expect(multi.memberIds.sort()).toEqual(['r1', 'r2']);
    expect(multi.hasRoadClassConflict).toBe(true);
    expect(multi.hasMultipleIssues).toBe(true);
    expect(multi.needsManualReview).toBe(true);
    expect(multi.confidence).toBe('low_conflict_check_ownership');
  });

  it('does not cluster reports outside radius', () => {
    const reports = [
      { id: 'a', lat: 18.52, lng: 73.856, roadClass: 'state_highway_mdr', issueType: 'signage_markings' },
      { id: 'b', lat: 18.525, lng: 73.856, roadClass: 'state_highway_mdr', issueType: 'signage_markings' },
    ];
    const res = clusterDuplicateReports(reports, { radiusMeters: 150 });
    expect(res.duplicateClusterCount).toBe(0);
    expect(res.clusters).toHaveLength(2);
  });
});

describe('classification & jurisdiction routing', () => {
  it('separates immediate hazard emergency notice and keeps citizen observations non-official', () => {
    const urgent = classifyRoadSafetyIssue({
      issueType: 'junction_signal',
      immediateHazard: true,
      recurringCount: 1,
    });
    expect(urgent.priorityTier).toBe('immediate_life_safety');
    expect(urgent.emergencyNotice).toContain('112');
    expect(urgent.verificationStatus).toBe('citizen_observation_only');

    const recurring = classifyRoadSafetyIssue({
      issueType: 'pedestrian_crossing',
      recurringCount: 4,
    });
    expect(recurring.priorityTier).toBe('elevated_recurring_pattern');
  });

  it('routes differently across road classes and states, surfacing stale/gap warnings transparently', () => {
    const nh = resolveCompetentAuthority({ stateId: 'MH', roadClass: 'national_highway' });
    expect(nh.primaryAuthority).toContain('NHAI');

    const shUp = resolveCompetentAuthority({ stateId: 'UP', roadClass: 'state_highway_mdr', referenceDate: '2026-12-29' });
    expect(shUp.primaryAuthority).toContain('Uttar Pradesh');
    expect(shUp.hasDataCaveats).toBe(true);
    expect(shUp.jurisdictionWarning).toContain('stale');

    const rural = resolveCompetentAuthority({ stateId: 'HP', roadClass: 'rural_pmgsy' });
    expect(rural.primaryAuthority).toContain('PMGSY');

    const disputed = resolveCompetentAuthority({ stateId: 'MH', roadClass: 'unclear_disputed' });
    expect(disputed.primaryAuthority).toContain('District Road Safety Committee');
    expect(disputed.hasDataCaveats).toBe(true);

    const other = resolveCompetentAuthority({ stateId: 'OTHER', roadClass: 'municipal_urban' });
    expect(other.sources.some((s) => s.id === 'src-edge-unavailable-ulb')).toBe(true);
  });
});

describe('status history transitions, drafts & exports', () => {
  const baseReport = {
    id: 'local-1',
    dataKind: 'citizen_observation',
    title: 'Blind curve near school',
    stateId: 'MH',
    roadClass: 'state_highway_mdr',
    issueType: 'sightline_geometry',
    locationLabel: 'Near KM 12 junction MH 12 AB 1234',
    lat: 18.52,
    lng: 73.856,
    coordinatesGeneralized: true,
    observedDate: '2026-12-20',
    observationTime: 'dusk_dawn',
    recurringCount: 3,
    immediateHazard: false,
    description: 'Overgrown hedge blocks view. Contact 9876543210.',
    status: 'observation_logged',
    history: [
      {
        id: 'ev-0',
        status: 'observation_logged',
        entryRole: 'citizen_observation',
        date: '2026-12-20',
        note: 'Initial log',
        evidenceUrl: '',
      },
    ],
  };

  it('appends valid transitions, blocks invalid regressions, and redacts notes', () => {
    const ok = appendStatusEvent(baseReport, {
      status: 'agency_identified',
      entryRole: 'citizen_observation',
      date: '2026-12-21',
      note: 'Identified PWD division; contact 9876543210',
      evidenceUrl: 'https://pwd.maharashtra.gov.in/?ref=abc',
    });
    expect(ok.ok).toBe(true);
    expect(ok.report.status).toBe('agency_identified');
    expect(ok.event.note).not.toContain('9876543210');
    expect(ok.event.evidenceUrl).toBe('https://pwd.maharashtra.gov.in/');

    const badRegression = appendStatusEvent(ok.report, {
      status: 'observation_logged',
      entryRole: 'citizen_observation',
      date: '2026-12-22',
      note: 'Trying to move backward',
    });
    expect(badRegression.ok).toBe(false);
  });

  it('builds redacted filing drafts, correction drafts, JSON, and formula-safe CSV exports', () => {
    const route = resolveCompetentAuthority({ stateId: 'MH', roadClass: 'state_highway_mdr' });
    const draft = buildEvidenceSummaryDraft(baseReport, route);
    expect(draft).toContain('NOT SUBMITTED BY CIVIC HELP SETU');
    expect(draft).not.toContain('9876543210');
    expect(draft).not.toContain('MH 12 AB 1234');

    const json = JSON.parse(exportReportsJson([baseReport], '2026-12-29'));
    expect(json.reportCount).toBe(1);
    expect(json.reports[0].description).not.toContain('9876543210');

    const csv = exportReportsCsv([{ ...baseReport, title: '=evil()', locationLabel: '+danger' }]);
    expect(csv).toContain('"\'+danger"');

    const corr = buildCorrectionIssueDraft({
      issueKind: 'stale_link',
      stateId: 'UP',
      sourceId: 'src-up-pwd',
      summary: 'Portal check needed 9876543210',
      suggestedUrl: 'https://uppwd.gov.in/?q=1',
    });
    expect(corr).not.toContain('9876543210');
    expect(corr).toContain('https://uppwd.gov.in/');
  });
});
