import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  buildAppointmentSummaryText,
  buildFollowUpCsv,
  buildFollowUpJson,
  buildMaintenancePatchMarkdown,
  computeSourceAuditSummary,
  evaluateAdministrativeEligibility,
  evaluateSourceFreshness,
  filterAuditedSources,
  resolveJurisdictionRoute,
} from './engine.js';

const REF_DATE = '2026-12-29';

describe('evaluateSourceFreshness', () => {
  it('marks verified recent HTTPS sources as verified', () => {
    const arjun = OFFICIAL_SOURCES.find((s) => s.id === 'src-arjun-portal');
    const res = evaluateSourceFreshness(arjun, REF_DATE);
    expect(res.effectiveStatus).toBe('verified');
    expect(res.needsReview).toBe(false);
  });

  it('marks sources past effectivePeriodEnd as expired', () => {
    const adip = OFFICIAL_SOURCES.find((s) => s.id === 'src-depwd-adip');
    const res = evaluateSourceFreshness(adip, REF_DATE);
    expect(res.effectiveStatus).toBe('expired');
    expect(res.needsReview).toBe(true);
    expect(res.reasons.join(' ')).toContain('2026-03-31');
  });

  it('marks sources older than 180 days as stale', () => {
    const up = OFFICIAL_SOURCES.find((s) => s.id === 'src-up-legacy-circular');
    const res = evaluateSourceFreshness(up, REF_DATE);
    expect(res.effectiveStatus).toBe('stale');
    expect(res.ageDays).toBeGreaterThan(180);
    expect(res.needsReview).toBe(true);
  });

  it('surfaces unavailable, conflicting, and incomplete records transparently', () => {
    const unavailable = OFFICIAL_SOURCES.find((s) => s.id === 'src-legacy-adip-php');
    const conflicting = OFFICIAL_SOURCES.find((s) => s.id === 'src-conflict-repeat-rule');
    const incomplete = OFFICIAL_SOURCES.find((s) => s.id === 'src-incomplete-ddrc-local');
    expect(evaluateSourceFreshness(unavailable, REF_DATE).effectiveStatus).toBe('unavailable');
    expect(evaluateSourceFreshness(conflicting, REF_DATE).effectiveStatus).toBe('conflicting');
    expect(evaluateSourceFreshness(incomplete, REF_DATE).effectiveStatus).toBe('incomplete');
  });

  it('handles missing or future verification dates safely', () => {
    expect(evaluateSourceFreshness(null, REF_DATE).effectiveStatus).toBe('incomplete');
    expect(
      evaluateSourceFreshness(
        {
          id: 'future',
          url: 'https://depwd.gov.in/',
          lastVerifiedDate: '2027-05-01',
          dataStatus: 'verified',
        },
        REF_DATE
      ).effectiveStatus
    ).toBe('incomplete');
  });
});

describe('resolveJurisdictionRoute', () => {
  it('routes Tamil Nadu to SPDS/DDAWO with central ADIP caveats', () => {
    const route = resolveJurisdictionRoute('TN', 'discovery', REF_DATE);
    expect(route.profile.id).toBe('TN');
    expect(route.profile.localOffice).toContain('DDAWO');
    expect(route.liveStatusConnected).toBe(false);
    expect(route.warnings.join(' ')).toContain('31 March 2026');
  });

  it('flags Uttar Pradesh stale state source transparently', () => {
    const route = resolveJurisdictionRoute('UP', 'authorised_channel', REF_DATE);
    expect(route.warnings.join(' ')).toContain('stale');
  });

  it('falls back honestly for unmapped Indian states/UTs', () => {
    const route = resolveJurisdictionRoute('UNKNOWN_STATE', 'discovery', REF_DATE);
    expect(route.profile.id).toBe('other_in');
    expect(route.warnings.join(' ')).toContain('not yet verified');
  });

  it('guards Outside India jurisdiction and omits Indian channels', () => {
    const route = resolveJurisdictionRoute('outside_in', 'discovery', REF_DATE);
    expect(route.profile.regionType).toBe('outside');
    expect(route.channels).toEqual([]);
    expect(route.escalationSteps).toEqual([]);
  });
});

describe('evaluateAdministrativeEligibility', () => {
  const baseInput = {
    stateId: 'KA',
    ageBand: '18_to_59',
    disabilityBenchmark: 'yes_40_plus',
    udidStatus: 'has_udid_or_enrolment',
    incomeSlab: '15001_to_22500',
    deviceCategory: 'mobility',
    receivedSameDeviceBefore: 'no',
    lastIssueDate: '',
  };

  it('returns indicative 100% ADIP tier for >=40% and <=22,500/month', () => {
    const res = evaluateAdministrativeEligibility(baseInput, REF_DATE);
    expect(res.valid).toBe(true);
    expect(res.outcomeCode).toBe('eligible_100_indicative');
    expect(res.clinicalBoundaryNote).toContain('assessment');
  });

  it('returns indicative 50% ADIP tier for 22,501-30,000/month', () => {
    const res = evaluateAdministrativeEligibility(
      { ...baseInput, incomeSlab: '22501_to_30000' },
      REF_DATE
    );
    expect(res.outcomeCode).toBe('eligible_50_indicative');
  });

  it('flags income above published 30,000/month ceiling', () => {
    const res = evaluateAdministrativeEligibility(
      { ...baseInput, incomeSlab: 'above_30000' },
      REF_DATE
    );
    expect(res.outcomeCode).toBe('income_above_adip_limit');
    expect(res.nextSteps.join(' ')).toContain('Karnataka');
  });

  it('suggests RVY senior pathway for age 60+ below 40% benchmark', () => {
    const res = evaluateAdministrativeEligibility(
      { ...baseInput, ageBand: '60_plus', disabilityBenchmark: 'under_40' },
      REF_DATE
    );
    expect(res.outcomeCode).toBe('rvy_senior_pathway');
  });

  it('handles below 40% for non-senior adults without inventing eligibility', () => {
    const res = evaluateAdministrativeEligibility(
      { ...baseInput, disabilityBenchmark: 'under_40' },
      REF_DATE
    );
    expect(res.outcomeCode).toBe('below_adip_benchmark');
  });

  it('handles pending/unsure certification before income checks', () => {
    const res = evaluateAdministrativeEligibility(
      { ...baseInput, disabilityBenchmark: 'assessment_pending' },
      REF_DATE
    );
    expect(res.outcomeCode).toBe('certification_or_assessment_needed');
  });

  it('enforces 3-year adult cooling interval and 1-year child (<12) cooling interval', () => {
    const adultBlocked = evaluateAdministrativeEligibility(
      { ...baseInput, receivedSameDeviceBefore: 'yes', lastIssueDate: '2025-06-01' },
      REF_DATE
    );
    expect(adultBlocked.outcomeCode).toBe('cooling_period_review');

    const childCleared = evaluateAdministrativeEligibility(
      {
        ...baseInput,
        ageBand: 'under_12',
        receivedSameDeviceBefore: 'yes',
        lastIssueDate: '2025-06-01',
      },
      REF_DATE
    );
    expect(childCleared.outcomeCode).toBe('eligible_100_indicative');
  });

  it('handles Outside India and invalid/future repeat-issue dates', () => {
    const outside = evaluateAdministrativeEligibility(
      { ...baseInput, stateId: 'outside_in' },
      REF_DATE
    );
    expect(outside.outcomeCode).toBe('outside_india_confirm');

    const invalid = evaluateAdministrativeEligibility(
      { ...baseInput, receivedSameDeviceBefore: 'yes', lastIssueDate: '2027-01-10' },
      REF_DATE
    );
    expect(invalid.valid).toBe(false);
    expect(invalid.outcomeCode).toBe('invalid_input');
    expect(invalid.errors.lastIssueDate).toBeTruthy();
  });
});

describe('audit helpers & privacy-safe exports', () => {
  it('computes source audit counts and filters accurately', () => {
    const { counts, audited } = computeSourceAuditSummary(OFFICIAL_SOURCES, REF_DATE);
    expect(counts.total).toBe(OFFICIAL_SOURCES.length);
    expect(counts.expired).toBeGreaterThanOrEqual(2);
    expect(counts.stale).toBeGreaterThanOrEqual(1);
    expect(counts.conflicting).toBe(1);
    expect(counts.unavailable).toBe(1);
    expect(counts.incomplete).toBe(1);

    const keralaOnly = filterAuditedSources(audited, { query: 'kerala' });
    expect(keralaOnly.length).toBe(1);
    expect(keralaOnly[0].id).toBe('src-kl-suneethi');

    const reviewOnly = filterAuditedSources(audited, { statusFilter: 'needs_review' });
    expect(reviewOnly.length).toBe(counts.needsReview);
  });

  it('neutralizes CSV formula injection and redacts PII in CSV/JSON/TXT exports', () => {
    const entries = [
      {
        id: 'fu-1',
        shortLabel: '=CMD|calc',
        stateId: 'MH',
        deviceCategory: 'mobility',
        stage: 'repair_or_warranty_enquiry',
        channelType: 'ALIMCO / PMD-VK',
        eventDate: '2026-12-20',
        nextFollowUpDate: '2027-01-05',
        accessibilityNote: 'Step-free entrance',
        functionalNote: 'Call me at 9876543210 or Aadhaar 1234 5678 9012',
      },
    ];
    const csv = buildFollowUpCsv(entries);
    expect(csv).toContain("\"'=CMD|calc\"");
    expect(csv).not.toContain('9876543210');
    expect(csv).toContain('[REDACTED_PHONE]');
    expect(csv).toContain('[REDACTED_AADHAAR]');

    const json = JSON.parse(buildFollowUpJson(entries));
    expect(json.entries[0].functionalNote).toContain('[REDACTED_PHONE]');

    const summary = buildAppointmentSummaryText({
      stateId: 'KL',
      deviceCategory: 'hearing',
      checkedItemLabels: ['Bring UDID MH1234567890123456'],
      communicationPreference: 'Sign language',
      caregiverAssisted: true,
    });
    expect(summary).toContain('Kerala');
    expect(summary).toContain('[REDACTED_UDID]');
    expect(summary).toContain('NOT a government application');
  });

  it('builds sanitized Markdown maintenance patch drafts', () => {
    const md = buildMaintenancePatchMarkdown({
      targetSourceId: 'src-depwd-adip',
      issueType: 'expired_period',
      jurisdiction: 'India (Central)',
      authority: 'DEPwD',
      proposedStatus: 'verified',
      proposedUrl: 'https://depwd.gov.in/en/adip/',
      verifiedDate: '2026-12-29',
      proposedPeriodEnd: '2031-03-31',
      summary: 'Continuation notified via official circular. Contact: 9876543210',
    });
    expect(md).toContain('`src-depwd-adip`');
    expect(md).not.toContain('9876543210');
    expect(md).toContain('[REDACTED_PHONE]');
  });
});
