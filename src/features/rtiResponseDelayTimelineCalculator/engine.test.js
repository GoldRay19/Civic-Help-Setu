import { describe, expect, it } from 'vitest';
import {
  INITIAL_GOVERNANCE_RECORDS,
  INITIAL_JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  addCalendarDays,
  approveReviewGate,
  buildAuditCsv,
  buildCorrectionReportDraft,
  buildTimelineExportJson,
  buildTimelineExportText,
  calculateRtiTimeline,
  computeVersionDiff,
  createRollbackDraft,
  diffCalendarDays,
  evaluateFreshness,
  filterSources,
  flagAmbiguity,
  resolveAmbiguity,
  summarizeSourceHealth,
  transitionRecordStage,
  updateJurisdictionConfig,
} from './engine.js';

describe('RTI timeline date math (UTC-safe & leap years)', () => {
  it('handles leap years accurately without timezone drift', () => {
    expect(addCalendarDays('2024-02-01', 30)).toBe('2024-03-02');
    expect(addCalendarDays('2025-02-01', 30)).toBe('2025-03-03');
    expect(diffCalendarDays('2024-02-28', '2024-03-01')).toBe(2);
    expect(diffCalendarDays('2025-02-28', '2025-03-01')).toBe(1);
  });

  it('auto-downgrades verified records older than maxFreshnessDays to [OUTDATED]', () => {
    const delhi = INITIAL_JURISDICTION_PROFILES.find((j) => j.id === 'nct_delhi');
    const fresh = evaluateFreshness(delhi, '2026-12-29');
    expect(fresh.state).toBe('outdated');
    expect(fresh.badge).toBe('[OUTDATED]');
    expect(fresh.isStale).toBe(true);
  });
});

describe('calculateRtiTimeline core paths & edge cases', () => {
  it('calculates standard 30-day overdue deemed refusal and open First Appeal window', () => {
    const res = calculateRtiTimeline(
      {
        jurisdictionId: 'central_dopt',
        clockType: 'standard_30',
        receiptDate: '2026-11-10',
        evaluationDate: '2026-12-29',
      },
      INITIAL_JURISDICTION_PROFILES,
    );
    expect(res.ok).toBe(true);
    expect(res.pioDueDate).toBe('2026-12-10');
    expect(res.responseStatus).toBe('overdue_deemed_refusal');
    expect(res.responseDelayDays).toBe(19);
    expect(res.firstAppealDeadlineDate).toBe('2027-01-09');
    expect(res.firstAppealStatus).toBe('open_within_window');
    expect(res.appealDaysRemaining).toBe(11);
  });

  it('handles due_today boundary accurately', () => {
    const res = calculateRtiTimeline(
      {
        jurisdictionId: 'central_dopt',
        clockType: 'standard_30',
        receiptDate: '2026-11-10',
        evaluationDate: '2026-12-10',
      },
      INITIAL_JURISDICTION_PROFILES,
    );
    expect(res.ok).toBe(true);
    expect(res.responseStatus).toBe('due_today');
    expect(res.responseDelayDays).toBe(0);
    expect(res.firstAppealStatus).toBe('not_yet_open');
  });

  it('handles past 30-day First Appeal window with FAA discretion caveat', () => {
    const res = calculateRtiTimeline(
      {
        jurisdictionId: 'central_dopt',
        clockType: 'standard_30',
        receiptDate: '2026-09-01',
        evaluationDate: '2026-12-29',
      },
      INITIAL_JURISDICTION_PROFILES,
    );
    expect(res.ok).toBe(true);
    expect(res.pioDueDate).toBe('2026-10-01');
    expect(res.firstAppealDeadlineDate).toBe('2026-10-31');
    expect(res.firstAppealStatus).toBe('past_reference_window');
    expect(res.caveats.join(' ')).toContain('sufficient cause');
  });

  it('excludes Section 7(3)(a) additional fee pause interval and computes FAA disposal window', () => {
    const res = calculateRtiTimeline(
      {
        jurisdictionId: 'maharashtra',
        clockType: 'standard_30',
        receiptDate: '2026-11-01',
        evaluationDate: '2026-12-29',
        feeIntimationDate: '2026-11-15',
        feePaymentDate: '2026-11-25',
        pioResponseDate: '2026-12-10',
        firstAppealFiledDate: '2026-12-22',
        firstAppealReceiptDate: '2026-12-23',
      },
      INITIAL_JURISDICTION_PROFILES,
    );
    expect(res.ok).toBe(true);
    expect(res.feePauseDays).toBe(10);
    expect(res.totalAllowedDays).toBe(40);
    expect(res.pioDueDate).toBe('2026-12-11');
    expect(res.responseStatus).toBe('response_received_on_time');
    expect(res.firstAppealStatus).toBe('filed_within_window');
    expect(res.faaDisposal30Date).toBe('2027-01-22');
    expect(res.faaDisposalMaxDate).toBe('2027-02-06');
    expect(res.secondAppealReferenceDate).toBe('2027-05-07');
  });

  it('pauses the clock and flags [AMBIGUOUS] when fee intimation has no payment date', () => {
    const res = calculateRtiTimeline(
      {
        jurisdictionId: 'central_dopt',
        clockType: 'standard_30',
        receiptDate: '2026-11-01',
        evaluationDate: '2026-12-29',
        feeIntimationDate: '2026-11-15',
      },
      INITIAL_JURISDICTION_PROFILES,
    );
    expect(res.ok).toBe(true);
    expect(res.feePauseOpen).toBe(true);
    expect(res.responseStatus).toBe('clock_paused_fee_pending');
    expect(res.uncertaintyState).toBe('ambiguous');
    expect(res.ambiguities.some((a) => a.code === 'fee_pause_unclosed')).toBe(true);
  });

  it('flags transfer ambiguity when Section 6(3) receiving date is unknown, and warns on late transfer', () => {
    const res = calculateRtiTimeline(
      {
        jurisdictionId: 'uttar_pradesh',
        clockType: 'transfer_6_3',
        receiptDate: '2026-11-05',
        evaluationDate: '2026-12-29',
        transferNoticeDate: '2026-11-12',
      },
      INITIAL_JURISDICTION_PROFILES,
    );
    expect(res.ok).toBe(true);
    expect(res.transferDelayDays).toBe(7);
    expect(res.uncertaintyState).toBe('ambiguous');
    expect(res.ambiguities.some((a) => a.code === 'transfer_receipt_unknown')).toBe(true);
    expect(res.caveats.join(' ')).toContain('exceeds the 5-day guidance');
  });

  it('uses receiving authority receipt date when known under Section 6(3)', () => {
    const res = calculateRtiTimeline(
      {
        jurisdictionId: 'central_dopt',
        clockType: 'transfer_6_3',
        receiptDate: '2026-11-01',
        transferNoticeDate: '2026-11-04',
        transferReceiptDate: '2026-11-06',
        evaluationDate: '2026-12-10',
      },
      INITIAL_JURISDICTION_PROFILES,
    );
    expect(res.ok).toBe(true);
    expect(res.pioDueDate).toBe('2026-12-06');
    expect(res.responseDelayDays).toBe(4);
  });

  it('supports life/liberty 48h, APIO +5, and third-party 40-day clocks with explicit caveats', () => {
    const ll = calculateRtiTimeline(
      {
        jurisdictionId: 'central_dopt',
        clockType: 'life_liberty_48h',
        receiptDate: '2026-12-27',
        evaluationDate: '2026-12-29',
      },
      INITIAL_JURISDICTION_PROFILES,
    );
    expect(ll.ok).toBe(true);
    expect(ll.totalAllowedDays).toBe(2);
    expect(ll.ambiguities.some((a) => a.code === 'life_liberty_substantiation')).toBe(true);

    const apio = calculateRtiTimeline(
      {
        jurisdictionId: 'central_dopt',
        clockType: 'apio_plus_5',
        receiptDate: '2026-11-01',
        evaluationDate: '2026-12-10',
      },
      INITIAL_JURISDICTION_PROFILES,
    );
    expect(apio.totalAllowedDays).toBe(35);
    expect(apio.pioDueDate).toBe('2026-12-06');

    const tp = calculateRtiTimeline(
      {
        jurisdictionId: 'central_dopt',
        clockType: 'third_party_40',
        receiptDate: '2026-11-01',
        evaluationDate: '2026-12-15',
      },
      INITIAL_JURISDICTION_PROFILES,
    );
    expect(tp.totalAllowedDays).toBe(40);
    expect(tp.pioDueDate).toBe('2026-12-11');
  });

  it('flags weekend due dates cleanly', () => {
    const res = calculateRtiTimeline(
      {
        jurisdictionId: 'central_dopt',
        clockType: 'standard_30',
        receiptDate: '2026-11-12', // +30 days = 2026-12-12 (Saturday)
        evaluationDate: '2026-12-15',
      },
      INITIAL_JURISDICTION_PROFILES,
    );
    expect(res.ok).toBe(true);
    expect(res.dueOnWeekend).toBe(true);
    expect(res.ambiguities.some((a) => a.code === 'holiday_calendar_variance')).toBe(true);
  });

  it('rejects invalid dates and chronology inversions', () => {
    expect(calculateRtiTimeline({ receiptDate: '2026-02-30' }).ok).toBe(false);
    expect(
      calculateRtiTimeline({
        receiptDate: '2026-12-10',
        evaluationDate: '2026-12-01',
      }).ok,
    ).toBe(false);
    expect(
      calculateRtiTimeline({
        receiptDate: '2026-11-01',
        evaluationDate: '2026-12-20',
        feePaymentDate: '2026-11-20',
      }).ok,
    ).toBe(false);
    expect(
      calculateRtiTimeline({
        receiptDate: '2026-11-01',
        evaluationDate: '2026-12-20',
        feeIntimationDate: '2026-11-20',
        feePaymentDate: '2026-11-15',
      }).ok,
    ).toBe(false);
    expect(
      calculateRtiTimeline({
        receiptDate: '2026-11-01',
        evaluationDate: '2026-12-20',
        firstAppealReceiptDate: '2026-12-10',
      }).ok,
    ).toBe(false);
  });
});

describe('Governance RBAC, SoD, ambiguity, version diff, rollback & exports', () => {
  it('enforces Separation of Duties and blocks author self-approval or premature publish', () => {
    const draft = INITIAL_GOVERNANCE_RECORDS.find((r) => r.id === 'RTI-RULE-ULB-004');
    expect(approveReviewGate(draft, 'statutory_gate', 'rule_author').ok).toBe(false);
    expect(approveReviewGate(draft, 'statutory_gate', 'provenance_reviewer').ok).toBe(false);

    const up = INITIAL_GOVERNANCE_RECORDS.find((r) => r.id === 'RTI-RULE-TRF-002');
    expect(transitionRecordStage(up, 'published_informational', 'publishing_steward').ok).toBe(false);
  });

  it('supports ambiguity flagging and independent resolution by REV-AMB-04', () => {
    const std = INITIAL_GOVERNANCE_RECORDS.find((r) => r.id === 'RTI-RULE-STD-001');
    const flagged = flagAmbiguity(
      std,
      'holiday_calendar_variance',
      'Local holiday notification needs verification against gazette.',
      'provenance_reviewer',
    );
    expect(flagged.ok).toBe(true);
    expect(flagged.record.stage).toBe('ambiguity_review');

    const ambId = flagged.record.ambiguities[0].id;
    expect(resolveAmbiguity(flagged.record, ambId, 'Not allowed role note.', 'rule_author').ok).toBe(false);
    const resolved = resolveAmbiguity(
      flagged.record,
      ambId,
      'Confirmed caveat added for state holiday verification.',
      'ambiguity_reviewer',
    );
    expect(resolved.ok).toBe(true);
    expect(resolved.record.ambiguities[0].status).toBe('resolved');
  });

  it('computes field-level diffs and performs non-destructive rollback drafts', () => {
    const std = INITIAL_GOVERNANCE_RECORDS.find((r) => r.id === 'RTI-RULE-STD-001');
    const diffs = computeVersionDiff(std, 'v1.0', 'v2.1');
    expect(diffs.length).toBeGreaterThan(0);

    expect(createRollbackDraft(std, 'v1.0', 'rule_author').ok).toBe(false);
    const rb = createRollbackDraft(std, 'v1.0', 'publishing_steward');
    expect(rb.ok).toBe(true);
    expect(rb.record.stage).toBe('draft_rule');
    expect(rb.record.versionHistory.length).toBe(std.versionHistory.length + 1);
    expect(rb.record.gateApprovals.statutory_gate.approved).toBe(false);
  });

  it('validates bounded jurisdiction config updates', () => {
    expect(
      updateJurisdictionConfig(
        INITIAL_JURISDICTION_PROFILES,
        'central_dopt',
        { maxFreshnessDays: 10 },
        'publishing_steward',
      ).ok,
    ).toBe(false);
    expect(
      updateJurisdictionConfig(
        INITIAL_JURISDICTION_PROFILES,
        'central_dopt',
        { maxFreshnessDays: 120 },
        'rule_author',
      ).ok,
    ).toBe(false);
    const ok = updateJurisdictionConfig(
      INITIAL_JURISDICTION_PROFILES,
      'central_dopt',
      { maxFreshnessDays: 120 },
      'publishing_steward',
    );
    expect(ok.ok).toBe(true);
    expect(ok.updatedProfile.maxFreshnessDays).toBe(120);
  });

  it('summarizes and filters official sources including auto-outdated Delhi entry', () => {
    const health = summarizeSourceHealth(OFFICIAL_SOURCES, '2026-12-29');
    expect(health.total).toBe(OFFICIAL_SOURCES.length);
    expect(health.outdated).toBeGreaterThanOrEqual(1);
    expect(health.conflicting).toBeGreaterThanOrEqual(1);
    expect(filterSources(OFFICIAL_SOURCES, { state: 'outdated' }, '2026-12-29').length).toBeGreaterThanOrEqual(1);
    expect(filterSources(OFFICIAL_SOURCES, { query: 'zz-no-match-xyz' }, '2026-12-29')).toHaveLength(0);
  });

  it('redacts sensitive notes in exports and neutralizes formulas in CSV audit logs', () => {
    const res = calculateRtiTimeline(
      {
        jurisdictionId: 'central_dopt',
        clockType: 'standard_30',
        receiptDate: '2026-11-10',
        evaluationDate: '2026-12-29',
      },
      INITIAL_JURISDICTION_PROFILES,
    );
    const txt = buildTimelineExportText(res, 'Call 9876543210 or email user@example.com');
    expect(txt).not.toContain('9876543210');
    expect(txt).not.toContain('user@example.com');

    const json = JSON.parse(buildTimelineExportJson(res, 'PAN ABCDE1234F'));
    expect(json.redactedNotes).not.toContain('ABCDE1234F');

    const formulaRecord = {
      id: 'TEST-1',
      versionHistory: [
        { version: 'v1.0', at: '2026-12-29', actor: 'AUT-01', stage: 'draft_rule', summary: '=cmd|calc!A0' },
      ],
    };
    const csv = buildAuditCsv(formulaRecord);
    expect(csv).toContain(`"'=cmd|calc!A0"`);
  });

  it('blocks credential prompts, non-.gov.in URLs, and PII in correction report drafts', () => {
    expect(
      buildCorrectionReportDraft({
        issueType: 'outdated_url',
        geography: 'Delhi',
        sourceUrl: 'https://example.com/rti',
        summary: 'Portal link appears outdated and needs verification.',
      }).ok,
    ).toBe(false);

    expect(
      buildCorrectionReportDraft({
        issueType: 'privacy_concern',
        geography: 'India',
        sourceUrl: 'https://cic.gov.in/',
        summary: 'Please ask user to enter your password and OTP here.',
      }).ok,
    ).toBe(false);

    expect(
      buildCorrectionReportDraft({
        issueType: 'outdated_url',
        geography: 'Maharashtra',
        sourceUrl: 'https://sic.maharashtra.gov.in/',
        summary: 'Call 9876543210 for updated state appeal circular details.',
      }).ok,
    ).toBe(false);

    const valid = buildCorrectionReportDraft({
      issueType: 'outdated_url',
      geography: 'NCT of Delhi',
      sourceUrl: 'https://rtionline.delhi.gov.in/',
      summary: 'Verification timestamp exceeded 180 days; needs review.',
    });
    expect(valid.ok).toBe(true);
    expect(valid.draft.draftType).toBe('local_unsent_correction_report');
  });
});
