import { describe, expect, it } from 'vitest';
import {
  ILLUSTRATIVE_COMMUNITY_REPORTS,
  ILLUSTRATIVE_SAMPLE_REVIEWS,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  analyzeStockDisclosure,
  buildAuthorityEscalationPlan,
  buildSourceCorrectionDraft,
  canTransitionReviewState,
  createSanitizedCommunityReport,
  createSanitizedReviewRecord,
  detectEntitlementAnomalies,
  evaluateCommunityReports,
  evaluateSourceFreshness,
  exportReviewsAsCsv,
  exportReviewsAsJson,
  exportReviewsAsText,
  filterOfficialSources,
  filterReviewRecords,
  resolveEntitlementRule,
  summarizeReviewRegister,
} from './engine.js';
import { FRESHNESS_STATES, REVIEW_STATES } from './schema.js';

const REF_DATE = '2026-12-29';

describe('source freshness & uncertainty tracking (#7489)', () => {
  it('classifies verified, aging, stale, incomplete, conflicting, and unavailable sources', () => {
    const byId = Object.fromEntries(OFFICIAL_SOURCES.map((s) => [s.id, s]));
    expect(evaluateSourceFreshness(byId['src-up-fcs'], REF_DATE).status).toBe(FRESHNESS_STATES.VERIFIED);
    expect(evaluateSourceFreshness(byId['src-dfpd-pmgkay'], REF_DATE).status).toBe(FRESHNESS_STATES.AGING);
    expect(evaluateSourceFreshness(byId['src-dl-nfs'], REF_DATE).status).toBe(FRESHNESS_STATES.STALE);
    expect(evaluateSourceFreshness(byId['src-wb-food'], REF_DATE).status).toBe(FRESHNESS_STATES.INCOMPLETE);
    expect(evaluateSourceFreshness(byId['src-ka-ahara'], REF_DATE).status).toBe(FRESHNESS_STATES.CONFLICTING);
    expect(evaluateSourceFreshness(byId['src-od-food'], REF_DATE).status).toBe(FRESHNESS_STATES.UNAVAILABLE);
  });

  it('filters official sources by tier, quality, and keyword', () => {
    expect(filterOfficialSources({ quality: 'conflicting', referenceDate: REF_DATE }).map((s) => s.id)).toContain('src-ka-ahara');
    expect(filterOfficialSources({ tier: 'central', referenceDate: REF_DATE }).length).toBeGreaterThanOrEqual(3);
    expect(filterOfficialSources({ query: 'nonexistent-xyz-999', referenceDate: REF_DATE })).toEqual([]);
  });
});

describe('entitlement rules & jurisdiction variation (#7489)', () => {
  it('computes verified UP entitlements and flags conflicting KA / unavailable OD / unknown card rules', () => {
    const upPhh = resolveEntitlementRule({ stateCode: 'UP', cardCategory: 'PHH', householdUnits: 4, referenceDate: REF_DATE });
    expect(upPhh.confirmed).toBe(true);
    expect(upPhh.expectedKg).toBe(20);
    expect(upPhh.maxPricePerKgInr).toBe(0);

    const upAay = resolveEntitlementRule({ stateCode: 'UP', cardCategory: 'AAY', householdUnits: 4, referenceDate: REF_DATE });
    expect(upAay.expectedKg).toBe(35);

    const ka = resolveEntitlementRule({ stateCode: 'KA', cardCategory: 'PHH', householdUnits: 3, referenceDate: REF_DATE });
    expect(ka.confirmed).toBe(false);
    expect(ka.status).toBe(FRESHNESS_STATES.CONFLICTING);

    const od = resolveEntitlementRule({ stateCode: 'OD', cardCategory: 'PHH', householdUnits: 3, referenceDate: REF_DATE });
    expect(od.confirmed).toBe(false);
    expect(od.expectedKg).toBeNull();
    expect(od.status).toBe(FRESHNESS_STATES.UNAVAILABLE);

    const unknownCard = resolveEntitlementRule({ stateCode: 'UP', cardCategory: 'UNKNOWN', referenceDate: REF_DATE });
    expect(unknownCard.confirmed).toBe(false);
    expect(unknownCard.expectedKg).toBeNull();
  });

  it('maps jurisdiction-specific authorities and caution sources', () => {
    const planUp = buildAuthorityEscalationPlan({ stateCode: 'UP', anomalyType: 'surplus_ledger_refusal', referenceDate: REF_DATE });
    expect(planUp.recommendedTier).toBe('sub_division');
    expect(planUp.authorityChain.some((t) => t.authorityName.includes('SDM'))).toBe(true);

    const planOd = buildAuthorityEscalationPlan({ stateCode: 'OD', anomalyType: 'rule_conflict_review', referenceDate: REF_DATE });
    expect(planOd.cautionSources.length).toBeGreaterThan(0);
  });
});

describe('stock reconciliation, anomaly detection & community separation (#7489)', () => {
  it('treats missing fields as incomplete_data and detects balance & e-PoS mismatches', () => {
    const incomplete = analyzeStockDisclosure({ openingKg: 100, receivedKg: '', distributedKg: 40, closingKg: '' }, { referenceDate: REF_DATE });
    expect(incomplete.valid).toBe(true);
    expect(incomplete.status).toBe('incomplete_data');
    expect(incomplete.indeterminate).toBe(true);

    const mismatch = analyzeStockDisclosure(
      {
        disclosureDate: '2026-12-28',
        openingKg: 200,
        receivedKg: 500,
        distributedKg: 300,
        closingKg: 460,
        eposClosingKg: 400,
      },
      { referenceDate: REF_DATE },
    );
    expect(mismatch.status).toBe('mismatch_detected');
    expect(mismatch.computedClosingKg).toBe(400);
    expect(mismatch.closingVarianceKg).toBe(60);
    expect(mismatch.eposVarianceKg).toBe(60);
  });

  it('enforces 48-hour community report decay and never alters official records', () => {
    const evaluated = evaluateCommunityReports(ILLUSTRATIVE_COMMUNITY_REPORTS, {
      referenceDate: REF_DATE,
      decayHours: 48,
      consensusMinCount: 2,
    });
    expect(evaluated.officialConfirmation).toBe(false);
    expect(evaluated.altersOfficialRecord).toBe(false);
    expect(evaluated.archived.some((r) => r.id === 'comm-sample-003')).toBe(true);
    expect(evaluated.consensusShops.some((c) => c.maskedShopCode === 'FPS-UP-LKO-014')).toBe(true);
  });

  it('flags cross-check signal when unverified stock-out reports coincide with surplus ledger without confirming violation', () => {
    const result = detectEntitlementAnomalies({
      stateCode: 'UP',
      cardCategory: 'PHH',
      householdUnits: 4,
      receivedByCitizenKg: 15,
      chargedInr: 20,
      slipIssued: 'no',
      biometricRefusedNoFallback: true,
      stockBoardPresent: false,
      maskedShopCode: 'FPS-UP-LKO-014',
      stockSnapshot: {
        disclosureDate: '2026-12-27',
        openingKg: 300,
        receivedKg: 600,
        distributedKg: 280,
        closingKg: 620,
      },
      communityReports: ILLUSTRATIVE_COMMUNITY_REPORTS,
      referenceDate: REF_DATE,
    });
    expect(result.hasConfirmedOfficialViolation).toBe(false);
    expect(result.findings.some((f) => f.type === 'under_allocation')).toBe(true);
    expect(result.findings.some((f) => f.type === 'overcharging')).toBe(true);
    expect(result.findings.some((f) => f.type === 'missing_pos_slip')).toBe(true);
    expect(result.findings.some((f) => f.type === 'biometric_denial_no_exception')).toBe(true);
    expect(result.findings.some((f) => f.type === 'stale_or_missing_board')).toBe(true);
    expect(
      result.findings.some(
        (f) => f.type === 'surplus_ledger_refusal' && f.confidence === 'community_signal_only' && f.officiallyConfirmed === false,
      ),
    ).toBe(true);
  });

  it('enforces multi-stage workflow transitions', () => {
    expect(canTransitionReviewState(REVIEW_STATES.INTAKE, REVIEW_STATES.EVIDENCE_PENDING)).toBe(true);
    expect(canTransitionReviewState(REVIEW_STATES.INTAKE, REVIEW_STATES.ESCALATED)).toBe(false);
    expect(canTransitionReviewState(REVIEW_STATES.FLAGGED_FOR_AUTHORITY, REVIEW_STATES.ESCALATED)).toBe(true);
  });
});

describe('sanitized builders, summaries, drafts & safe exports (#7489)', () => {
  it('auto-redacts PII in review records, community reports, and correction drafts', () => {
    const rev = createSanitizedReviewRecord({
      maskedRef: 'pds-rev-2026-077',
      maskedShopCode: 'fps-up-lko-014',
      stateCode: 'UP',
      observedDate: REF_DATE,
      summary: 'Short weighment check',
      evidenceNotes: 'Cardholder: Meena Devi phone 9876543210',
    });
    expect(rev.ok).toBe(true);
    expect(rev.record.maskedRef).toBe('PDS-REV-2026-077');
    expect(rev.record.evidenceNotes).toContain('[REDACTED-NAME]');
    expect(rev.record.evidenceNotes).toContain('[REDACTED-PHONE]');
    expect(rev.record.officiallyConfirmed).toBe(false);

    const comm = createSanitizedCommunityReport(
      {
        maskedShopCode: 'FPS-UP-LKO-014',
        stateCode: 'UP',
        observationType: 'stock_out_claimed',
        note: 'Called dealer at 9876543210 about shutter closure',
      },
      REF_DATE,
    );
    expect(comm.ok).toBe(true);
    expect(comm.report.note).toContain('[REDACTED-PHONE]');
    expect(comm.report.altersOfficialRecord).toBe(false);

    const draft = buildSourceCorrectionDraft({
      sourceId: 'src-ka-ahara',
      issueSummary: 'New circular issued on 2026-12-20 replacing DBT split note.',
    });
    expect(draft.ok).toBe(true);
    expect(draft.text).toContain('src-ka-ahara');
  });

  it('filters, summarizes, and exports JSON/CSV/text safely', () => {
    const filtered = filterReviewRecords(ILLUSTRATIVE_SAMPLE_REVIEWS, { stateCode: 'KA' });
    expect(filtered).toHaveLength(1);

    const summary = summarizeReviewRegister(ILLUSTRATIVE_SAMPLE_REVIEWS, ILLUSTRATIVE_COMMUNITY_REPORTS, { referenceDate: REF_DATE });
    expect(summary.totalReviews).toBe(3);
    expect(summary.illustrativeSamples).toBe(3);
    expect(summary.consensusSignals).toBe(1);

    const csv = exportReviewsAsCsv([
      { ...ILLUSTRATIVE_SAMPLE_REVIEWS[0], summary: '=HYPERLINK("http://evil")' },
    ]);
    expect(csv).toContain('"\'=HYPERLINK(""http://evil"")"');

    const json = JSON.parse(exportReviewsAsJson(ILLUSTRATIVE_SAMPLE_REVIEWS, ILLUSTRATIVE_COMMUNITY_REPORTS));
    expect(json.officiallyConfirmed).toBe(false);
    expect(json.officialReviews).toHaveLength(3);
    expect(json.unverifiedCommunityReports).toHaveLength(4);

    expect(exportReviewsAsText(ILLUSTRATIVE_SAMPLE_REVIEWS)).toContain('NOT officially confirmed');
  });
});
