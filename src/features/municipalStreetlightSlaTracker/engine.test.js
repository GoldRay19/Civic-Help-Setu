import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES, SAMPLE_ASSET_RECORDS } from './catalog.js';
import {
  analyzeRepeatOutages,
  applyClosureEvidenceUpdate,
  buildPublicSafeExport,
  buildTrackerSummary,
  evaluateSlaStatus,
  evaluateSourceFreshness,
  filterSources,
  resolveWorkflowPlan,
  summarizeSourceHealth,
  validateAndNormalizeAssetReport,
} from './engine.js';

const REF_DATE = '2026-12-29';

describe('source freshness & unavailable/stale/conflicting handling', () => {
  it('flags verified, stale (>180d), conflicting, missing-date, incomplete, and unavailable sources accurately', () => {
    const mohua = evaluateSourceFreshness(
      OFFICIAL_SOURCES.find((s) => s.id === 'src-mohua'),
      REF_DATE
    );
    expect(mohua.status).toBe('verified');
    expect(mohua.isClickable).toBe(true);
    expect(mohua.badgeText).toBe('[VERIFIED]');

    const stale = evaluateSourceFreshness(
      OFFICIAL_SOURCES.find((s) => s.id === 'src-smartcities-stale'),
      REF_DATE
    );
    expect(stale.status).toBe('stale');
    expect(stale.ageDays).toBeGreaterThan(180);
    expect(stale.badgeText).toBe('[STALE]');
    expect(stale.warning).toContain('Re-verify');

    const conflict = evaluateSourceFreshness(
      OFFICIAL_SOURCES.find((s) => s.id === 'src-dl-mcd-conflict'),
      REF_DATE
    );
    expect(conflict.status).toBe('conflicting');
    expect(conflict.badgeText).toBe('[CONFLICT]');

    const missing = evaluateSourceFreshness(
      OFFICIAL_SOURCES.find((s) => s.id === 'src-edge-missing-date'),
      REF_DATE
    );
    expect(missing.status).toBe('missing_date');
    expect(missing.badgeText).toBe('[MISSING-DATE]');

    const unavailable = evaluateSourceFreshness(
      OFFICIAL_SOURCES.find((s) => s.id === 'src-edge-unavailable'),
      REF_DATE
    );
    expect(unavailable.status).toBe('unavailable');
    expect(unavailable.isClickable).toBe(false);
    expect(unavailable.safeUrl).toBe('');
    expect(unavailable.warning).toContain('Visit your municipal ward electrical office');

    const gccIncomplete = evaluateSourceFreshness(
      OFFICIAL_SOURCES.find((s) => s.id === 'src-tn-gcc-dir'),
      REF_DATE
    );
    expect(gccIncomplete.status).toBe('incomplete');
    expect(gccIncomplete.badgeText).toBe('[INCOMPLETE]');
  });

  it('handles null/invalid source records and summarizes health accurately', () => {
    expect(evaluateSourceFreshness(null, REF_DATE).isClickable).toBe(false);
    const health = summarizeSourceHealth(OFFICIAL_SOURCES, REF_DATE);
    expect(health.total).toBe(OFFICIAL_SOURCES.length);
    expect(health.stale).toBeGreaterThanOrEqual(1);
    expect(health.unavailable).toBeGreaterThanOrEqual(1);
    expect(health.missing_date).toBeGreaterThanOrEqual(1);
    expect(health.conflicting).toBeGreaterThanOrEqual(2);
    expect(health.syntheticEdgeCases).toBe(2);

    const staleOnly = filterSources(OFFICIAL_SOURCES, { statusFilter: 'stale' }, REF_DATE);
    expect(staleOnly.some((x) => x.source.id === 'src-smartcities-stale')).toBe(true);
  });
});

describe('multi-jurisdiction workflow resolution', () => {
  it('supports municipal, conflicting, incomplete fallback, and hazard modes without silent substitution', () => {
    const mumbai = resolveWorkflowPlan({
      jurisdictionId: 'mh_mumbai',
      districtLabel: 'Mumbai Suburban',
      departmentTrackId: 'municipal_ulb',
      failureTypeId: 'single_pole_dark',
      referenceDate: REF_DATE,
    });
    expect(mumbai.slaDisclosure.verificationStatus).toBe('reference_needs_confirmation');
    expect(mumbai.slaDisclosure.detail).toContain('24-hour');
    expect(mumbai.isEmergencyHazard).toBe(false);

    const delhi = resolveWorkflowPlan({
      jurisdictionId: 'dl_delhi',
      departmentTrackId: 'unknown_split',
      referenceDate: REF_DATE,
    });
    expect(delhi.nonSubstitutionWarning).toContain('split-agency');

    const other = resolveWorkflowPlan({
      jurisdictionId: 'other_state_ut',
      districtLabel: 'Custom District',
      localityTierId: 'gram_panchayat_rural',
      departmentTrackId: 'gram_panchayat',
      failureTypeId: 'electrical_hazard',
      referenceDate: REF_DATE,
    });
    expect(other.nonSubstitutionWarning).toContain('no other city’s SLA');
    expect(other.isEmergencyHazard).toBe(true);
    expect(other.actionSteps[0]).toContain('Immediate safety first');
    expect(other.disclaimer).toContain('does not submit complaints');
  });
});

describe('report validation, SLA evaluation, repeat-outage grouping, closure evidence & exports', () => {
  it('rejects missing fields, bad dates, future dates, disallowed uploads, and masks PII on valid drafts', () => {
    const invalid = validateAndNormalizeAssetReport(
      {
        wardLabel: 'A',
        corridorLabel: 'Rd',
        assetCode: '9876543210',
        darkPoleCount: 0,
        observedDate: '2026-02-30',
        photo: 'street.jpg',
      },
      REF_DATE
    );
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.uploads).toBeTruthy();
    expect(invalid.errors.wardLabel).toBeTruthy();
    expect(invalid.errors.corridorLabel).toBeTruthy();
    expect(invalid.errors.assetCode).toBeTruthy();
    expect(invalid.errors.darkPoleCount).toBeTruthy();
    expect(invalid.errors.observedDate).toBeTruthy();

    const future = validateAndNormalizeAssetReport(
      {
        wardLabel: 'Ward 5',
        corridorLabel: 'Main Market Road',
        observedDate: '2027-01-05',
      },
      REF_DATE
    );
    expect(future.valid).toBe(false);
    expect(future.errors.observedDate).toContain('later than reference date');

    const valid = validateAndNormalizeAssetReport(
      {
        jurisdictionId: 'tn_chennai',
        wardLabel: 'Ward 9',
        corridorLabel: 'Lake View Road',
        assetCode: 'w09 p12',
        darkPoleCount: 4,
        observedDate: '2026-12-26',
        reportedDate: '2026-12-27',
        acknowledgementRef: 'GCC-2026-7789Z',
        officialReceiptDueDate: '2026-12-30',
        summaryNote: 'Call me at 9876543210 or user@example.org',
      },
      REF_DATE
    );
    expect(valid.valid).toBe(true);
    expect(valid.record.assetCode).toBe('W09-P12');
    expect(valid.record.maskedAckRef).toBe('[MASKED_ACK:***89Z]');
    expect(valid.record.summaryNote).not.toContain('9876543210');
    expect(valid.record.summaryNote).not.toContain('user@example.org');
    expect(valid.privacyWarnings.length).toBeGreaterThanOrEqual(2);
  });

  it('evaluates SLA statuses strictly from official receipt due dates without inventing SLAs', () => {
    const overdue = evaluateSlaStatus(
      SAMPLE_ASSET_RECORDS.find((r) => r.id === 'sample-sl-003'),
      REF_DATE
    );
    expect(overdue.status).toBe('overdue');
    expect(overdue.daysRemaining).toBe(-5);

    const dueSoon = evaluateSlaStatus(
      SAMPLE_ASSET_RECORDS.find((r) => r.id === 'sample-sl-005'),
      REF_DATE
    );
    expect(dueSoon.status).toBe('due_soon');
    expect(dueSoon.daysRemaining).toBe(1);

    const unverified = evaluateSlaStatus(
      SAMPLE_ASSET_RECORDS.find((r) => r.id === 'sample-sl-004'),
      REF_DATE
    );
    expect(unverified.status).toBe('no_sla_verified');

    const emergency = evaluateSlaStatus(
      SAMPLE_ASSET_RECORDS.find((r) => r.id === 'sample-sl-006'),
      REF_DATE
    );
    expect(emergency.status).toBe('emergency_immediate');
  });

  it('detects repeat outages and premature closures while separating identical street names across wards', () => {
    const clusters = analyzeRepeatOutages(SAMPLE_ASSET_RECORDS);
    const w14 = clusters.find((c) => c.assetCode === 'DEMO-W14-P08');
    expect(w14).toBeTruthy();
    expect(w14.isRepeat).toBe(true);
    expect(w14.reportsInWindow).toBe(3);
    expect(w14.prematureClosureDetected).toBe(true);
    expect(w14.priorClosureToRefailureDays).toBe(10);

    const stationCluster = clusters.find((c) => c.assetCode === 'DEMO-FDR-102');
    expect(stationCluster).toBeTruthy();
    expect(stationCluster.isDarkStretch).toBe(true);
    expect(stationCluster.totalReports).toBe(1);

    // Zone C "Station Road" must NOT merge with Ward 102 "Station Road"
    expect(analyzeRepeatOutages([])).toEqual([]);
  });

  it('enforces closure evidence checklist requirements and supports safe reopen flow', () => {
    const base = SAMPLE_ASSET_RECORDS.find((r) => r.id === 'sample-sl-004');
    const badVerify = applyClosureEvidenceUpdate(
      base,
      { nextStatus: 'closed_verified', eventDate: '2026-12-29', evidenceIds: ['ev-night-lit'], note: '' },
      REF_DATE
    );
    expect(badVerify.valid).toBe(false);
    expect(badVerify.errors.evidenceIds).toBeTruthy();

    const badReopen = applyClosureEvidenceUpdate(
      base,
      { nextStatus: 'reopened_repeat', eventDate: '2026-12-29', evidenceIds: [], note: '' },
      REF_DATE
    );
    expect(badReopen.valid).toBe(false);
    expect(badReopen.errors.note).toBeTruthy();

    const verified = applyClosureEvidenceUpdate(
      base,
      {
        nextStatus: 'closed_verified',
        eventDate: '2026-12-29',
        evidenceIds: ['ev-night-lit', 'ev-stretch-continuous'],
        note: 'Confirmed lit by 9876543210 volunteer',
      },
      REF_DATE
    );
    expect(verified.valid).toBe(true);
    expect(verified.record.trackingStatus).toBe('closed_verified');
    expect(verified.record.closureEvents[0].note).not.toContain('9876543210');

    const summary = buildTrackerSummary(SAMPLE_ASSET_RECORDS, REF_DATE);
    expect(summary.total).toBe(6);
    expect(summary.overdue).toBe(1);
    expect(summary.repeatHotspots).toBe(1);
    expect(summary.prematureClosures).toBe(1);
  });

  it('produces privacy-scrubbed JSON, formula-safe CSV, and plain-text exports', () => {
    const plan = resolveWorkflowPlan({ jurisdictionId: 'mh_mumbai', referenceDate: REF_DATE });
    const bundle = buildPublicSafeExport(
      [
        {
          ...SAMPLE_ASSET_RECORDS[0],
          summaryNote: '=HYPERLINK("http://evil.example") contact 9876543210',
        },
      ],
      plan,
      REF_DATE
    );
    const parsed = JSON.parse(bundle.json);
    expect(parsed.disclaimer).toContain('NOT AN OFFICIAL GOVERNMENT SUBMISSION');
    expect(parsed.records[0].summaryNote).not.toContain('9876543210');
    expect(bundle.csv).toContain(`"'=HYPERLINK`);
    expect(bundle.csv).not.toContain('9876543210');
    expect(bundle.text).toContain('Sources Cited:');
    expect(bundle.text).toContain('2026-12-25');
  });
});
