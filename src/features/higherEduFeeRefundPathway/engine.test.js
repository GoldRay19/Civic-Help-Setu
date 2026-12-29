import { describe, expect, it } from 'vitest';
import {
  INITIAL_COMMUNITY_REPORTS,
  INITIAL_DEMO_CASES,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  buildSafeCsvExport,
  buildSafeJsonExport,
  computeSummaryMetrics,
  createSafeCommunityReport,
  createSafeDraftCase,
  deriveCertaintyState,
  diffSnapshots,
  estimateRefundWindow,
  evaluateSourceFreshness,
  filterCases,
  flagCommunityReportNeedsVerification,
  raiseAmbiguityHold,
  resolveAmbiguityHold,
  resolveJurisdictionProfile,
  restoreCaseSnapshotAsDraft,
  revertJurisdictionOverride,
  saveJurisdictionOverride,
  transitionCaseStage,
} from './engine.js';
import { CERTAINTY_STATES, FRESHNESS_STATES, STORAGE_KEY } from './schema.js';
import { loadPathwayState, sanitizeLoadedPayload } from './storage.js';

const REF_DATE = '2026-12-29';

describe('source freshness & jurisdiction resolution', () => {
  it('flags current, stale, conflicting, superseded, and missing sources accurately', () => {
    const byId = Object.fromEntries(OFFICIAL_SOURCES.map((s) => [s.id, s]));
    expect(evaluateSourceFreshness(byId.src_ugc_fee_refund_2026, REF_DATE).freshnessState).toBe(FRESHNESS_STATES.CURRENT);
    expect(evaluateSourceFreshness(byId.src_mh_cet_fra, REF_DATE).freshnessState).toBe(FRESHNESS_STATES.STALE);
    expect(evaluateSourceFreshness(byId.src_aicte_aph_refund, REF_DATE).freshnessState).toBe(FRESHNESS_STATES.CONFLICTING);
    expect(evaluateSourceFreshness(byId.src_ugc_legacy_2018, REF_DATE).freshnessState).toBe(FRESHNESS_STATES.SUPERSEDED);
    expect(evaluateSourceFreshness(byId.src_tn_dote_missing, REF_DATE).freshnessState).toBe(FRESHNESS_STATES.MISSING_SOURCE);
  });

  it('derives missing_or_incomplete and conflicting_guidance without fabricating certainty', () => {
    const tnCase = INITIAL_DEMO_CASES.find((c) => c.jurisdictionId === 'state_univ_tn');
    const aicteCase = INITIAL_DEMO_CASES.find((c) => c.jurisdictionId === 'aicte_technical');
    const ugcCase = INITIAL_DEMO_CASES.find((c) => c.jurisdictionId === 'ugc_central');

    expect(deriveCertaintyState(tnCase, resolveJurisdictionProfile('state_univ_tn', {}, REF_DATE))).toBe(
      CERTAINTY_STATES.MISSING_OR_INCOMPLETE,
    );
    expect(deriveCertaintyState(aicteCase, resolveJurisdictionProfile('aicte_technical', {}, REF_DATE))).toBe(
      CERTAINTY_STATES.CONFLICTING_GUIDANCE,
    );
    expect(deriveCertaintyState(ugcCase, resolveJurisdictionProfile('ugc_central', {}, REF_DATE))).toBe(
      CERTAINTY_STATES.INDICATIVE_ONLY,
    );
  });

  it('allows local override by policy_verifier and rejects unauthorized roles', () => {
    const denied = saveJurisdictionOverride({}, { jurisdictionId: 'state_univ_mh', customDeadlineNote: 'test' }, 'student_citizen');
    expect(denied.ok).toBe(false);

    const saved = saveJurisdictionOverride(
      {},
      { jurisdictionId: 'state_univ_mh', customDeadlineNote: 'Updated circular verified locally', verifiedLastCheckedDate: '2026-12-28' },
      'policy_verifier',
    );
    expect(saved.ok).toBe(true);
    const resolved = resolveJurisdictionProfile('state_univ_mh', saved.overrides, REF_DATE);
    expect(resolved.hasStaleSource).toBe(false);
    expect(resolved.effectiveDeadlineNote).toBe('Updated circular verified locally');

    const reverted = revertJurisdictionOverride(saved.overrides, 'state_univ_mh', 'policy_verifier');
    expect(reverted.ok).toBe(true);
    expect(reverted.overrides.state_univ_mh).toBeUndefined();
  });
});

describe('refund-window estimator', () => {
  const ugcProfile = resolveJurisdictionProfile('ugc_central', {}, REF_DATE);
  const tnProfile = resolveJurisdictionProfile('state_univ_tn', {}, REF_DATE);

  it('maps withdrawal offsets to indicative slabs and always marks unconfirmed', () => {
    const early = estimateRefundWindow({
      withdrawalDate: '2026-07-10',
      lastNotifiedAdmissionDate: '2026-07-31',
      illustrativeFeePaid: 50000,
      resolvedProfile: ugcProfile,
    });
    expect(early.isEstimateOnly).toBe(true);
    expect(early.officiallyConfirmed).toBe(false);
    expect(early.matchedSlab.id).toBe('gte_15_before');
    expect(early.illustrativeAmountEstimate).toBe(50000);

    const mid = estimateRefundWindow({
      withdrawalDate: '2026-08-20',
      lastNotifiedAdmissionDate: '2026-07-31',
      illustrativeFeePaid: 40000,
      resolvedProfile: ugcProfile,
    });
    expect(mid.matchedSlab.id).toBe('16_to_30_after');
    expect(mid.illustrativeAmountEstimate).toBe(20000);
  });

  it('refuses to fabricate percentages for missing official schedules or caution deposits', () => {
    const missing = estimateRefundWindow({
      withdrawalDate: '2026-07-10',
      lastNotifiedAdmissionDate: '2026-07-31',
      illustrativeFeePaid: 50000,
      resolvedProfile: tnProfile,
    });
    expect(missing.matchedSlab).toBeNull();
    expect(missing.certaintyState).toBe(CERTAINTY_STATES.MISSING_OR_INCOMPLETE);

    const deposit = estimateRefundWindow({
      withdrawalDate: '2026-07-10',
      lastNotifiedAdmissionDate: '2026-07-31',
      isCautionDeposit: true,
      resolvedProfile: ugcProfile,
    });
    expect(deposit.matchedSlab).toBeNull();
    expect(deposit.warnings.some((w) => w.toLowerCase().includes('caution'))).toBe(true);
  });
});

describe('ambiguity hold & separation of duties', () => {
  it('enforces separation of duties when resolving holds and blocks readiness while open', () => {
    const base = INITIAL_DEMO_CASES[0];
    const raised = raiseAmbiguityHold(base, 'Prospectus clause conflicts with public notice', 'policy_verifier', '2026-12-25T10:00:00Z');
    expect(raised.ok).toBe(true);
    expect(raised.record.stage).toBe('on_hold');

    const selfResolve = resolveAmbiguityHold(raised.record, 'Verified manually against notice', 'policy_verifier');
    expect(selfResolve.ok).toBe(false);
    expect(selfResolve.error).toContain('Separation of duties');

    const studentResolve = resolveAmbiguityHold(raised.record, 'Verified manually against notice', 'student_citizen');
    expect(studentResolve.ok).toBe(false);

    const validResolve = resolveAmbiguityHold(raised.record, 'Cross-checked official session circular PDF', 'compliance_reviewer', '2026-12-26T10:00:00Z');
    expect(validResolve.ok).toBe(true);
    expect(validResolve.record.ambiguityHold.status).toBe('resolved');
  });

  it('blocks escalation_ready when required docs are unchecked or source is missing', () => {
    const tnCase = {
      ...INITIAL_DEMO_CASES.find((c) => c.jurisdictionId === 'state_univ_tn'),
      stage: 'institution_filing_prep',
      checkedDocs: ['doc_noc_request', 'doc_transfer_ledger'],
    };
    const tnProfile = resolveJurisdictionProfile('state_univ_tn', {}, REF_DATE);
    const blocked = transitionCaseStage(tnCase, 'escalation_ready', 'compliance_reviewer', 'Try escalate', tnProfile);
    expect(blocked.ok).toBe(false);
    expect(blocked.error).toContain('unavailable');
  });

  it('supports non-destructive restore as draft and snapshot diffing', () => {
    const record = INITIAL_DEMO_CASES[0];
    const diffs = diffSnapshots(record.versionHistory[0].snapshot, record.versionHistory[1].snapshot);
    expect(diffs.some((d) => d.field === 'stage')).toBe(true);

    const restored = restoreCaseSnapshotAsDraft(record, 'v1', 'student_citizen', '2026-12-27T10:00:00Z');
    expect(restored.ok).toBe(true);
    expect(restored.record.stage).toBe('intake_draft');
    expect(restored.record.versionHistory.length).toBe(record.versionHistory.length + 1);
  });
});

describe('intake, community separation, exports, and storage recovery', () => {
  it('auto-redacts PII on new drafts and unverified community reports', () => {
    const draft = createSafeDraftCase(
      {
        maskedRef: 'HFR-UGC-2026-09',
        title: 'Withdrawal refund delayed after submission',
        jurisdictionId: 'ugc_central',
        issueType: 'admission_withdrawal_refund',
        notes: 'Call 9876543210 or mail test@example.org for status',
      },
      'student_citizen',
      '2026-12-29T00:00:00Z',
    );
    expect(draft.ok).toBe(true);
    expect(draft.record.notes).not.toContain('9876543210');
    expect(draft.record.officiallyConfirmed).toBe(false);

    const report = createSafeCommunityReport(
      {
        jurisdictionId: 'ugc_central',
        category: 'refund_delay',
        summary: 'Reported 5 week wait; clerk email help@college.edu bounced back',
      },
      'student_citizen',
      '2026-12-29T00:00:00Z',
    );
    expect(report.ok).toBe(true);
    expect(report.report.isOfficial).toBe(false);
    expect(report.report.summary).toContain('[REDACTED-EMAIL]');

    const voted = flagCommunityReportNeedsVerification([report.report], report.report.id);
    expect(voted[0].needsVerificationVotes).toBe(2);
    expect(voted[0].isOfficial).toBe(false);
  });

  it('filters cases, summarizes metrics, and builds safe JSON/CSV exports', () => {
    const filtered = filterCases(INITIAL_DEMO_CASES, { certaintyState: CERTAINTY_STATES.MISSING_OR_INCOMPLETE }, {}, REF_DATE);
    expect(filtered.map((c) => c.maskedRef)).toEqual(['HFR-TND-2026-03']);

    const metrics = computeSummaryMetrics(INITIAL_DEMO_CASES, INITIAL_COMMUNITY_REPORTS, {}, REF_DATE);
    expect(metrics.totalCases).toBe(4);
    expect(metrics.openHolds).toBe(1);
    expect(metrics.unverifiedCommunityCount).toBe(3);

    const json = JSON.parse(buildSafeJsonExport({ cases: INITIAL_DEMO_CASES, communityReports: INITIAL_COMMUNITY_REPORTS }, {}, REF_DATE));
    expect(json.informationalOnly).toBe(true);
    expect(json.officiallyConfirmed).toBe(false);
    expect(json.unverifiedCommunityReports.every((r) => r.isOfficial === false)).toBe(true);

    const csv = buildSafeCsvExport(
      [{ ...INITIAL_DEMO_CASES[0], title: '=HYPERLINK("http://evil","x")' }],
      {},
      REF_DATE,
    );
    expect(csv).toContain('"\'=HYPERLINK(""http://evil"",""x"")"');
  });

  it('recovers gracefully from corrupt storage payloads', () => {
    const sanitized = sanitizeLoadedPayload({ cases: [{ bad: true }], communityReports: [{ isOfficial: true }] });
    expect(sanitized.cases.length).toBeGreaterThan(0);
    expect(sanitized.communityReports.every((r) => r.isOfficial === false)).toBe(true);

    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, '{corrupt json');
      const loaded = loadPathwayState();
      expect(loaded.recoveredFromCorrupt).toBe(true);
      expect(loaded.state.cases.length).toBe(INITIAL_DEMO_CASES.length);
      window.localStorage.removeItem(STORAGE_KEY);
    }
  });
});
