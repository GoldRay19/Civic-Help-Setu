import { describe, it, expect } from 'vitest';
import {
  buildCsvExport,
  buildDuplicateClusters,
  buildJsonExport,
  buildPrintableSummary,
  createResidentReport,
  enrichSchedules,
  enrichSupplyPoints,
  evaluateVerificationStatus,
  filterDirectoryItems,
  findDuplicateCandidates,
  linkReportAsDuplicate,
  transitionReportStatus,
  unlinkDuplicateReport,
} from './engine.js';
import {
  AUTHORIZED_SUPPLY_POINTS,
  OFFICIAL_TANKER_SCHEDULES,
  SAMPLE_RESIDENT_REPORTS,
} from './catalog.js';
import { MANDATORY_NON_CERTIFICATION_WARNING, MANDATORY_NON_LAB_WARNING } from './schema.js';

describe('verification status evaluation (#8101)', () => {
  const ref = '2026-12-30';

  it('exercises verified, review_due_soon, stale, incomplete, conflicting, missing_date, and unavailable states', () => {
    const enriched = enrichSchedules(OFFICIAL_TANKER_SCHEDULES, ref);
    const byId = Object.fromEntries(enriched.map((s) => [s.id, s]));

    expect(byId['sch-ka-south-jayanagar'].verification.status).toBe('verified');
    expect(byId['sch-dl-south-w141'].verification.status).toBe('review_due_soon');
    expect(byId['sch-mh-bmc-ward-d'].verification.status).toBe('stale');
    expect(byId['sch-mh-bmc-ward-d'].verification.isScheduleExpired).toBe(true);
    expect(byId['sch-dl-central-w78'].verification.status).toBe('incomplete');
    expect(byId['sch-dl-central-w79-a'].verification.status).toBe('conflicting');
    expect(byId['sch-dl-central-w79-b'].verification.status).toBe('conflicting');
    expect(byId['sch-ts-hmwssb-central'].verification.status).toBe('missing_date');
    expect(byId['sch-other-unavailable'].verification.status).toBe('unavailable');
    expect(byId['sch-other-unavailable'].verification.safeUrl).toBeNull();
    expect(byId['sch-other-unavailable'].verification.suppressLink).toBe(true);
  });

  it('flags future verification dates as review_due_soon (clock skew)', () => {
    const status = evaluateVerificationStatus(
      {
        lastVerifiedDate: '2027-01-05',
        sourceUrl: 'https://delhijalboard.delhi.gov.in/',
        staticScheduleAttached: true,
        upstreamStatus: 'ok',
      },
      ref,
    );
    expect(status.status).toBe('review_due_soon');
    expect(status.isOfficialFact).toBe(false);
  });

  it('filters schedules and supply points by state, verification status, and search text', () => {
    const schedules = enrichSchedules(OFFICIAL_TANKER_SCHEDULES, ref);
    const points = enrichSupplyPoints(AUTHORIZED_SUPPLY_POINTS, ref);

    expect(filterDirectoryItems(schedules, { stateCode: 'KA' })).toHaveLength(1);
    expect(filterDirectoryItems(schedules, { statusFilter: 'conflicting' })).toHaveLength(2);
    expect(filterDirectoryItems(points, { searchText: 'Jhandewalan' })).toHaveLength(1);
  });
});

describe('duplicate detection, linking, and status tracking (#8101)', () => {
  it('detects exact fingerprint matches and near-matches within 3 days, ignoring unrelated zones', () => {
    const base = createResidentReport(
      {
        stateCode: 'DL',
        serviceZone: 'Central Zone · Ward 78 - Karol Bagh',
        targetId: 'sch-dl-central-w78',
        category: 'missed_tanker',
        observedDate: '2026-12-28',
        summary: 'Tanker did not arrive during evening window.',
      },
      [],
      { referenceDate: '2026-12-30' },
    );
    expect(base.ok).toBe(true);
    expect(base.report.verifiedOfficial).toBe(false);
    expect(base.report.isLaboratoryResult).toBe(false);

    const exact = findDuplicateCandidates(
      {
        stateCode: 'DL',
        serviceZone: 'Central Zone · Ward 78 - Karol Bagh',
        targetId: 'sch-dl-central-w78',
        category: 'missed_tanker',
        observedDate: '2026-12-28',
      },
      [base.report],
    );
    expect(exact[0].score).toBe(100);
    expect(exact[0].matchType).toBe('exact_fingerprint');

    const near = findDuplicateCandidates(
      {
        stateCode: 'DL',
        serviceZone: 'Central Zone · Ward 78 - Karol Bagh',
        targetId: 'sch-dl-central-w78',
        category: 'missed_tanker',
        observedDate: '2026-12-30',
      },
      [base.report],
    );
    expect(near[0].matchType).toBe('near_match');
    expect(near[0].score).toBe(90);

    const tooFar = findDuplicateCandidates(
      {
        stateCode: 'DL',
        serviceZone: 'Central Zone · Ward 78 - Karol Bagh',
        targetId: 'sch-dl-central-w78',
        category: 'missed_tanker',
        observedDate: '2026-12-20',
      },
      [base.report],
    );
    expect(tooFar).toHaveLength(0);
  });

  it('scrubs PII, masks complaint ref, detects unverified safety claims, and links duplicates cleanly', () => {
    const res = createResidentReport(
      {
        stateCode: 'DL',
        serviceZone: 'Central Zone · Ward 78 - Karol Bagh',
        targetId: 'sch-dl-central-w78',
        category: 'odour_discolouration_observation',
        observedDate: '2026-12-28',
        complaintRef: 'DJB-2026-7788',
        summary:
          'Call 9876543210; tanker helper claimed water is lab-certified safe despite cloudy look.',
      },
      SAMPLE_RESIDENT_REPORTS,
      { referenceDate: '2026-12-30', linkToDuplicateId: 'REP-DEMO-1002' },
    );

    expect(res.ok).toBe(true);
    expect(res.redactions).toContain('phone');
    expect(res.report.summary).not.toContain('9876543210');
    expect(res.report.maskedReference).toBe('[MASKED_REF:***7788]');
    expect(res.report.unverifiedSafetyClaimDetected).toBe(true);
    // Resolves transitive link to canonical root REP-DEMO-1001.
    expect(res.report.duplicateOfId).toBe('REP-DEMO-1001');
    expect(res.report.status).toBe('duplicate_linked');
    expect(res.report.isLaboratoryResult).toBe(false);
    expect(res.report.verifiedOfficial).toBe(false);
  });

  it('validates future dates, prevents duplicate cycles/self-links, and supports unlink', () => {
    const future = createResidentReport(
      {
        stateCode: 'DL',
        serviceZone: 'Ward 78',
        category: 'missed_tanker',
        observedDate: '2027-01-05',
        summary: 'Scheduled tanker missed window.',
      },
      [],
      { referenceDate: '2026-12-30' },
    );
    expect(future.ok).toBe(false);
    expect(future.errors.observedDate).toBeDefined();

    const selfLink = linkReportAsDuplicate(
      SAMPLE_RESIDENT_REPORTS,
      'REP-DEMO-1001',
      'REP-DEMO-1001',
    );
    expect(selfLink.ok).toBe(false);

    const cycle = linkReportAsDuplicate(
      SAMPLE_RESIDENT_REPORTS,
      'REP-DEMO-1001',
      'REP-DEMO-1002',
    );
    expect(cycle.ok).toBe(false);

    const unlinked = unlinkDuplicateReport(SAMPLE_RESIDENT_REPORTS, 'REP-DEMO-1002');
    expect(unlinked.ok).toBe(true);
    const updated = unlinked.reports.find((r) => r.id === 'REP-DEMO-1002');
    expect(updated.duplicateOfId).toBeNull();
    expect(updated.status).toBe('submitted_locally');
  });

  it('enforces valid status transitions and rejects fake lab statuses or unlinked duplicate_linked', () => {
    const created = createResidentReport(
      {
        stateCode: 'KA',
        serviceZone: 'South Division · Jayanagar Sub-Division',
        category: 'missed_tanker',
        observedDate: '2026-12-29',
        summary: 'Tanker did not reach notified supply point.',
      },
      [],
      { referenceDate: '2026-12-30' },
    );

    const badStatus = transitionReportStatus(created.report, 'lab_verified_safe');
    expect(badStatus.ok).toBe(false);

    const unlinkedDup = transitionReportStatus(created.report, 'duplicate_linked');
    expect(unlinkedDup.ok).toBe(false);

    const step1 = transitionReportStatus(created.report, 'acknowledged_ref_recorded', {
      complaintRef: 'BWSSB-9941',
      note: 'Docket saved after phone call 9876543210.',
      changedAt: '2026-12-30T14:00:00+05:30',
    });
    expect(step1.ok).toBe(true);
    expect(step1.report.maskedReference).toBe('[MASKED_REF:***9941]');
    expect(step1.report.statusHistory).toHaveLength(2);
    expect(step1.report.statusHistory[1].note).not.toContain('9876543210');

    const step2 = transitionReportStatus(step1.report, 'testing_requested');
    expect(step2.ok).toBe(true);
    expect(step2.report.isLaboratoryResult).toBe(false);

    // Closed cannot jump straight to resolved_reported.
    const closed = transitionReportStatus(step2.report, 'closed_unverified');
    expect(closed.ok).toBe(true);
    const illegalJump = transitionReportStatus(closed.report, 'resolved_reported');
    expect(illegalJump.ok).toBe(false);
  });

  it('builds duplicate clusters with small-count suppression flags and non-lab warnings', () => {
    const clusters = buildDuplicateClusters(SAMPLE_RESIDENT_REPORTS);
    const dlCluster = clusters.find((c) => c.canonicalId === 'REP-DEMO-1001');
    expect(dlCluster.totalReports).toBe(2);
    expect(dlCluster.duplicateIds).toEqual(['REP-DEMO-1002']);
    expect(dlCluster.smallCountSuppressed).toBe(true);
    expect(dlCluster.isLaboratoryResult).toBe(false);
    expect(dlCluster.warning).toBe(MANDATORY_NON_LAB_WARNING);
  });
});

describe('privacy-safe exports (#8101)', () => {
  it('embeds mandatory warnings and sets isLaboratoryResult=false in JSON, CSV, and printable exports', () => {
    const schedules = enrichSchedules(OFFICIAL_TANKER_SCHEDULES, '2026-12-30');
    const points = enrichSupplyPoints(AUTHORIZED_SUPPLY_POINTS, '2026-12-30');

    const json = JSON.parse(
      buildJsonExport({
        schedules,
        supplyPoints: points,
        reports: SAMPLE_RESIDENT_REPORTS,
        includeReports: true,
        referenceDate: '2026-12-30',
      }),
    );
    expect(json.warnings).toContain(MANDATORY_NON_CERTIFICATION_WARNING);
    expect(json.warnings).toContain(MANDATORY_NON_LAB_WARNING);
    expect(json.residentReports.every((r) => r.isLaboratoryResult === false)).toBe(true);

    const csv = buildCsvExport({
      schedules,
      reports: [
        {
          ...SAMPLE_RESIDENT_REPORTS[0],
          serviceZone: '=HYPERLINK("http://evil")',
        },
      ],
      includeReports: true,
    });
    expect(csv).toContain(MANDATORY_NON_LAB_WARNING);
    expect(csv).not.toContain('"=HYPERLINK');

    const printable = buildPrintableSummary({
      schedules,
      supplyPoints: points,
      reports: SAMPLE_RESIDENT_REPORTS,
      includeReports: true,
    });
    expect(printable).toContain(MANDATORY_NON_CERTIFICATION_WARNING);
    expect(printable).toContain('NOT Laboratory Results');
  });
});
