import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  buildComplaintPrepDraft,
  buildCorrectionDraft,
  buildEvidenceSummary,
  buildFollowUpSummary,
  classifyDisclosureStatus,
  evaluateSources,
  exportFollowUpsCsv,
  exportFollowUpsJson,
  getSourceFreshness,
  resolveReraRoute,
} from './engine.js';

describe('source freshness & provenance', () => {
  it('flags Punjab source as stale (>180 days) and keeps Maharashtra verified', () => {
    const evalResult = evaluateSources(OFFICIAL_SOURCES, '2026-12-29');
    expect(evalResult.summary.stale).toBeGreaterThanOrEqual(1);
    expect(evalResult.summary.unavailable).toBeGreaterThanOrEqual(1);
    expect(evalResult.summary.conflicting).toBeGreaterThanOrEqual(1);

    const pb = evalResult.items.find((i) => i.id === 'src-pbrera');
    expect(pb.freshness.effectiveStatus).toBe('stale');
    expect(pb.freshness.ageDays).toBeGreaterThan(180);

    const mh = evalResult.items.find((i) => i.id === 'src-maharera');
    expect(mh.freshness.effectiveStatus).toBe('verified');
    expect(mh.freshness.safeUrl).toBe('https://maharera.maharashtra.gov.in/');
  });

  it('handles expired, missing-date, and non-HTTPS URL edge cases', () => {
    expect(
      getSourceFreshness(
        {
          id: 'exp-1',
          title: 'Expired circular',
          authority: 'Test',
          geography: 'India',
          sourceUrl: 'https://www.indiacode.nic.in/',
          lastVerifiedDate: '2026-12-01',
          expiryDate: '2026-12-15',
          dataStatus: 'verified',
          dataKind: 'official_reference',
        },
        '2026-12-29'
      ).effectiveStatus
    ).toBe('expired');

    expect(
      getSourceFreshness(
        {
          id: 'nodate-1',
          title: 'No date',
          authority: 'Test',
          geography: 'India',
          sourceUrl: 'https://www.indiacode.nic.in/',
          dataStatus: 'verified',
          dataKind: 'official_reference',
        },
        '2026-12-29'
      ).effectiveStatus
    ).toBe('missing');

    expect(
      getSourceFreshness(
        {
          id: 'http-1',
          title: 'Insecure',
          authority: 'Test',
          geography: 'India',
          sourceUrl: 'http://rera.example.gov.in/',
          lastVerifiedDate: '2026-12-29',
          dataStatus: 'verified',
          dataKind: 'official_reference',
        },
        '2026-12-29'
      ).effectiveStatus
    ).toBe('unavailable');
  });
});

describe('jurisdiction routing & Sec. 3(2) branching', () => {
  it('routes Haryana dual benches explicitly', () => {
    const unspecified = resolveReraRoute({ stateId: 'haryana', haryanaBench: 'unspecified' });
    expect(unspecified.notices.some((n) => n.includes('TWO separate RERA benches'))).toBe(true);

    const ggm = resolveReraRoute({ stateId: 'haryana', haryanaBench: 'gurugram' });
    expect(ggm.effectiveAuthorityName).toContain('Gurugram');

    const pkl = resolveReraRoute({ stateId: 'haryana', haryanaBench: 'panchkula' });
    expect(pkl.effectiveAuthorityName).toContain('Panchkula');
  });

  it('disambiguates Kerala vs Karnataka K-RERA and attaches MahaREAT for Maharashtra', () => {
    const kl = resolveReraRoute({ stateId: 'kerala' });
    expect(kl.notices.some((n) => n.includes('rera.kerala.gov.in'))).toBe(true);

    const mh = resolveReraRoute({ stateId: 'maharashtra' });
    expect(mh.appellateSource.id).toBe('src-mahareat');
  });

  it('falls back gracefully for unknown state IDs and flags stale Punjab source', () => {
    const unknown = resolveReraRoute({ stateId: 'nonexistent_state' });
    expect(unknown.profile.id).toBe('other_state_ut');
    expect(unknown.primarySource.id).toBe('src-national-portal');

    const pb = resolveReraRoute({ stateId: 'punjab', referenceDate: '2026-12-29' });
    expect(pb.notices.some((n) => n.includes('last verified'))).toBe(true);
  });

  it('branches across Section 3(2) exemption checks and complaint forums', () => {
    expect(
      resolveReraRoute({ hasPreReraCc: true }).registrationScope.code
    ).toBe('possibly_exempt_pre_rera_cc');

    expect(
      resolveReraRoute({ isRenovationOnly: true }).registrationScope.code
    ).toBe('possibly_exempt_renovation');

    expect(
      resolveReraRoute({ landAreaSqm: 450, apartmentCount: 20 }).registrationScope.code
    ).toBe('possibly_exempt_small_project');

    expect(
      resolveReraRoute({ landAreaSqm: 1200, apartmentCount: 40 }).registrationScope.code
    ).toBe('likely_requires_registration');

    expect(
      resolveReraRoute({ landAreaSqm: 1200, apartmentCount: '' }).registrationScope.code
    ).toBe('partial_threshold_info');

    expect(
      resolveReraRoute({ landAreaSqm: -5 }).registrationScope.code
    ).toBe('invalid_threshold_input');

    expect(
      resolveReraRoute({ complaintCategory: 'compensation_claim_ao' }).forumLabel
    ).toContain('Adjudicating Officer');

    expect(
      resolveReraRoute({ complaintCategory: 'appeal_existing_order' }).forumLabel
    ).toContain('REAT');
  });
});

describe('missing data vs non-compliance classifier', () => {
  it('never confirms non-compliance for portal downtime, grace windows, or small projects', () => {
    const outage = classifyDisclosureStatus({
      registryStatus: 'registered_on_portal',
      observation: 'portal_down_or_unreachable',
      quarterWindow: 'past_grace_window',
    });
    expect(outage.ok).toBe(true);
    expect(outage.classification.code).toBe('portal_unavailable_not_violation');
    expect(outage.classification.isNonComplianceConfirmed).toBe(false);

    const grace = classifyDisclosureStatus({
      registryStatus: 'registered_on_portal',
      observation: 'not_updated_after_quarter_end',
      quarterWindow: 'within_grace_window',
    });
    expect(grace.classification.code).toBe('within_filing_window_pending');
    expect(grace.classification.isNonComplianceConfirmed).toBe(false);

    const exempt = classifyDisclosureStatus({
      registryStatus: 'not_found_on_portal',
      observation: 'missing_or_blank_fields',
      quarterWindow: 'unknown_window',
      apartmentCount: 6,
    });
    expect(exempt.classification.code).toBe('exempt_verify_state_threshold');
    expect(exempt.classification.isNonComplianceConfirmed).toBe(false);
  });

  it('handles conflicting, passed-completion, revoked, official-order, and unchecked states', () => {
    expect(
      classifyDisclosureStatus({
        registryStatus: 'unknown_not_checked',
        observation: 'missing_or_blank_fields',
        quarterWindow: 'unknown_window',
      }).classification.code
    ).toBe('not_yet_checked');

    expect(
      classifyDisclosureStatus({
        registryStatus: 'registered_on_portal',
        observation: 'conflicting_dates_or_counts',
        quarterWindow: 'unknown_window',
      }).classification.code
    ).toBe('conflicting_records_review');

    expect(
      classifyDisclosureStatus(
        {
          registryStatus: 'registered_on_portal',
          observation: 'published_current_portal',
          quarterWindow: 'unknown_window',
          promisedCompletionDate: '2025-06-30',
        },
        '2026-12-29'
      ).classification.code
    ).toBe('completion_date_passed_check_extension');

    expect(
      classifyDisclosureStatus({
        registryStatus: 'marked_revoked_or_suspended',
        observation: 'published_current_portal',
        quarterWindow: 'unknown_window',
      }).classification.code
    ).toBe('listed_revoked_or_suspended_verify');

    expect(
      classifyDisclosureStatus({
        registryStatus: 'registered_on_portal',
        observation: 'official_order_or_notice_seen',
        quarterWindow: 'past_grace_window',
      }).classification.code
    ).toBe('official_order_documented');
  });

  it('returns validation errors for invalid classifier input', () => {
    const res = classifyDisclosureStatus({
      registryStatus: 'bogus',
      observation: 'bogus',
      quarterWindow: 'bogus',
    });
    expect(res.ok).toBe(false);
    expect(res.errors.length).toBeGreaterThanOrEqual(3);
  });
});

describe('drafts, summaries, and safe exports', () => {
  it('computes checklist readiness and builds redacted offline draft', () => {
    const ev = buildEvidenceSummary(['ev_portal_screenshot', 'ev_registration_number']);
    expect(ev.essentialChecked).toBe(2);
    expect(ev.readyForNextStep).toBe(false);

    const draft = buildComplaintPrepDraft({
      stateId: 'maharashtra',
      projectLabel: 'West Tower',
      summaryNote: 'Call 9820012345 about P51800012345 and flat B-404',
      checkedChecklistIds: ['ev_portal_screenshot'],
    });
    expect(draft).toContain('NOT SUBMITTED');
    expect(draft).not.toContain('9820012345');
    expect(draft).not.toContain('P51800012345');
    expect(draft).not.toContain('B-404');
  });

  it('summarizes and safely exports follow-ups to JSON and CSV', () => {
    const entries = [
      {
        id: '1',
        shortLabel: '=FORMULA()',
        stateId: 'haryana',
        haryanaBench: 'gurugram',
        cityOrDistrictHint: 'Gurugram',
        stage: 'portal_checked',
        registryStatus: 'registered_on_portal',
        observation: 'missing_or_blank_fields',
        checkedDate: '2026-12-10',
        nextReviewDate: '2026-12-20',
        notes: 'Check again',
        dataKind: 'local_draft_unverified',
      },
    ];
    const sum = buildFollowUpSummary(entries, '2026-12-29');
    expect(sum.total).toBe(1);
    expect(sum.dueForReview).toBe(1);

    const json = exportFollowUpsJson(entries, '2026-12-29');
    expect(json).toContain('Not official RERA records');

    const csv = exportFollowUpsCsv(entries);
    expect(csv).toContain('"\'=FORMULA()"');
  });

  it('builds sanitized correction drafts and rejects short descriptions', () => {
    expect(buildCorrectionDraft({ summary: 'too short' }).ok).toBe(false);
    const ok = buildCorrectionDraft({
      stateId: 'punjab',
      issueType: 'stale_url',
      officialUrl: 'https://rera.punjab.gov.in/?ref=123',
      summary: 'Re-verified portal link; email user@example.com should be stripped.',
    });
    expect(ok.ok).toBe(true);
    expect(ok.draftText).toContain('https://rera.punjab.gov.in/');
    expect(ok.draftText).not.toContain('?ref=123');
    expect(ok.draftText).not.toContain('user@example.com');
  });
});
