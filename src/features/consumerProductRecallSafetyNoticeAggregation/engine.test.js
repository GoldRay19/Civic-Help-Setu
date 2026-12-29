import { describe, expect, it } from 'vitest';
import {
  AGGREGATED_OFFICIAL_NOTICES,
  CONFLICT_CLUSTERS,
  SEED_USER_REPORTS,
} from './catalog.js';
import {
  buildConflictComparison,
  computeProcessStageStatus,
  createCitizenObservationReport,
  evaluateNoticeFreshnessAndUncertainty,
  exportPrivacySafeCsv,
  filterAndAggregateNotices,
  matchProductBatchReadiness,
  resolveAuthorityRouting,
  transitionAuditReviewItem,
} from './engine.js';
import { DEFAULT_REFERENCE_DATE, RECORD_ORIGINS } from './schema.js';

describe('evaluateNoticeFreshnessAndUncertainty', () => {
  it('flags notices older than 180 days as stale with low confidence', () => {
    const stale = AGGREGATED_OFFICIAL_NOTICES.find((n) => n.id === 'REC-2026-105');
    const result = evaluateNoticeFreshnessAndUncertainty(stale, DEFAULT_REFERENCE_DATE);
    expect(result.freshnessState).toBe('stale');
    expect(result.isStale).toBe(true);
    expect(result.confidenceBand).toBe('low_stale_or_incomplete');
    expect(result.ageDays).toBeGreaterThan(180);
  });

  it('flags missing verification date and missing batch codes transparently', () => {
    const incomplete = AGGREGATED_OFFICIAL_NOTICES.find((n) => n.id === 'REC-2026-106-TN');
    const result = evaluateNoticeFreshnessAndUncertainty(incomplete, DEFAULT_REFERENCE_DATE);
    expect(result.missingFields).toContain('batchCodes');
    expect(result.missingFields).toContain('verificationDate');
    expect(result.confidenceBand).toBe('low_stale_or_incomplete');
  });

  it('flags conflicting notices as unresolved_conflict', () => {
    const conflict = AGGREGATED_OFFICIAL_NOTICES.find((n) => n.id === 'REC-2026-104-REG');
    const result = evaluateNoticeFreshnessAndUncertainty(conflict, DEFAULT_REFERENCE_DATE);
    expect(result.hasConflict).toBe(true);
    expect(result.confidenceBand).toBe('unresolved_conflict');
  });

  it('handles future dates and invalid dates safely', () => {
    const future = {
      ...AGGREGATED_OFFICIAL_NOTICES[0],
      sourceDates: {
        publicationDate: '2027-05-01',
        verificationDate: '2027-05-02',
        effectiveFrom: '2027-05-01',
        effectiveTo: null,
      },
    };
    expect(evaluateNoticeFreshnessAndUncertainty(future, '2026-12-29').freshnessState).toBe(
      'future_date'
    );

    const invalid = {
      ...AGGREGATED_OFFICIAL_NOTICES[0],
      sourceDates: {
        publicationDate: '2026-13-99',
        verificationDate: '2026-13-99',
        effectiveFrom: null,
        effectiveTo: null,
      },
    };
    expect(evaluateNoticeFreshnessAndUncertainty(invalid, '2026-12-29').freshnessState).toBe(
      'invalid_date'
    );
  });
});

describe('filterAndAggregateNotices', () => {
  it('quarantines unknown-jurisdiction notices from national results by default', () => {
    const res = filterAndAggregateNotices({
      notices: AGGREGATED_OFFICIAL_NOTICES,
      stateId: 'all',
      referenceDate: DEFAULT_REFERENCE_DATE,
    });
    expect(res.items.some((i) => i.notice.id === 'REC-2026-107-UNK')).toBe(false);
    expect(res.summary.excludedReasons.unknownQuarantined).toBe(1);

    const withUnknown = filterAndAggregateNotices({
      notices: AGGREGATED_OFFICIAL_NOTICES,
      stateId: 'all',
      includeUnknownJurisdiction: true,
      referenceDate: DEFAULT_REFERENCE_DATE,
    });
    expect(withUnknown.items.some((i) => i.notice.id === 'REC-2026-107-UNK')).toBe(true);
  });

  it('hides superseded notices by default and scopes state results correctly', () => {
    const mh = filterAndAggregateNotices({
      notices: AGGREGATED_OFFICIAL_NOTICES,
      stateId: 'maharashtra',
      referenceDate: DEFAULT_REFERENCE_DATE,
    });
    expect(mh.items.some((i) => i.notice.id === 'REC-2026-104-REG')).toBe(true);
    expect(mh.items.some((i) => i.notice.id === 'REC-2026-106-TN')).toBe(false);
    expect(mh.items.some((i) => i.notice.id === 'REC-2026-103-OLD')).toBe(false);
    expect(mh.summary.excludedReasons.supersededHidden).toBe(1);
  });

  it('never mixes unverified user reports into official aggregation results', () => {
    const res = filterAndAggregateNotices({
      notices: [...AGGREGATED_OFFICIAL_NOTICES, ...SEED_USER_REPORTS],
      includeSuperseded: true,
      includeUnknownJurisdiction: true,
    });
    expect(res.items.every((i) => i.notice.recordOrigin !== RECORD_ORIGINS.USER_REPORT)).toBe(true);
  });
});

describe('matchProductBatchReadiness', () => {
  it('never grants a safety clearance even when no match is found', () => {
    const res = matchProductBatchReadiness({
      notices: AGGREGATED_OFFICIAL_NOTICES,
      productQuery: 'UnlistedProduct999',
      batchCode: 'ZZZ999',
    });
    expect(res.outcome).toBe('no_match_in_local_catalogue_not_clearance');
    expect(res.isSafetyClearance).toBe(false);
    expect(res.trace.length).toBeGreaterThanOrEqual(3);
  });

  it('detects conflicting, superseded, amended, and active exact batch matches', () => {
    const conflict = matchProductBatchReadiness({
      notices: AGGREGATED_OFFICIAL_NOTICES,
      productQuery: 'MC-SYR-60ML',
      batchCode: 'MED26-042',
    });
    expect(conflict.outcome).toBe('matched_conflicting_notice');
    expect(conflict.isSafetyClearance).toBe(false);

    const superseded = matchProductBatchReadiness({
      notices: AGGREGATED_OFFICIAL_NOTICES,
      productQuery: 'VF-65C-IN',
      batchCode: 'VF25A2',
    });
    expect(superseded.outcome).toBe('matched_superseded_check_replacement');

    const amended = matchProductBatchReadiness({
      notices: AGGREGATED_OFFICIAL_NOTICES,
      productQuery: 'NS-CEREAL-400G',
      batchCode: 'INF2610',
    });
    expect(amended.outcome).toBe('matched_amended_check_latest');
  });
});

describe('resolveAuthorityRouting', () => {
  it('includes state FDA for food/medicine in Maharashtra and emergency banner when acute', () => {
    const res = resolveAuthorityRouting({
      stateId: 'maharashtra',
      categoryId: 'medicines_medical_devices',
      isAcuteHazard: true,
      isSellerRefusingRemedy: true,
    });
    const ids = res.routeChain.map((step) => step.authority.id);
    expect(ids).toEqual(['cdsco', 'mh_fda', 'ccpa', 'dcdrc']);
    expect(res.emergencyBanner?.title).toContain('112');
  });
});

describe('buildConflictComparison', () => {
  it('highlights disagreeing batch codes, severity, and remedy fields', () => {
    const diff = buildConflictComparison(CONFLICT_CLUSTERS[0], AGGREGATED_OFFICIAL_NOTICES);
    expect(diff.diffCount).toBeGreaterThan(0);
    const batchRow = diff.fields.find((f) => f.field === 'Affected Batches');
    expect(batchRow?.differs).toBe(true);
  });
});

describe('citizen report intake & immutable audit transitions', () => {
  it('forces user_report origin and requires HTTPS official URL to corroborate', () => {
    const created = createCitizenObservationReport(
      {
        productSummary: 'Test adapter call 9876543210',
        observedBatchCode: 'VF25A3',
        categoryId: 'electronics_chargers',
        stateId: 'maharashtra',
        observationNote: 'Order INV-2026-9988 email citizen@example.com still sold.',
      },
      '2026-12-21'
    );
    expect(created.ok).toBe(true);
    expect(created.report.recordOrigin).toBe(RECORD_ORIGINS.USER_REPORT);
    expect(created.report.observationNote).toContain('[REDACTED_EMAIL]');
    expect(created.report.observationNote).toContain('[REDACTED_REF]');
    expect(created.redactedFindings.length).toBeGreaterThan(0);

    const blocked = transitionAuditReviewItem(created.report, {
      toDecision: 'corroborated_official_match',
      rationale: 'Checking against regulator portal record.',
      referenceUrl: 'javascript:alert(1)',
    });
    expect(blocked.ok).toBe(false);

    const ok = transitionAuditReviewItem(created.report, {
      toDecision: 'corroborated_official_match',
      actorRole: 'qa_reviewer',
      rationale: 'Cross-checked notice REC-2026-103-NEW on BIS portal.',
      referenceUrl: 'https://www.bis.gov.in/?ref=123#top',
      referenceDate: '2026-12-22',
    });
    expect(ok.ok).toBe(true);
    expect(ok.item.recordOrigin).toBe(RECORD_ORIGINS.USER_REPORT);
    expect(ok.item.corroboratingOfficialUrl).toBe('https://www.bis.gov.in/');
    expect(ok.item.auditHistory).toHaveLength(2);
  });

  it('rejects disallowed transitions and short rationales', () => {
    const dismissed = transitionAuditReviewItem(SEED_USER_REPORTS[0], {
      toDecision: 'dismissed_no_official_basis',
      rationale: 'short',
    });
    expect(dismissed.ok).toBe(false);

    const validDismiss = transitionAuditReviewItem(SEED_USER_REPORTS[0], {
      toDecision: 'dismissed_no_official_basis',
      rationale: 'Duplicate entry with no matching official notice.',
    });
    expect(validDismiss.ok).toBe(true);

    const invalidJump = transitionAuditReviewItem(validDismiss.item, {
      toDecision: 'corroborated_official_match',
      rationale: 'Trying to skip pending_review directly.',
      referenceUrl: 'https://www.bis.gov.in',
    });
    expect(invalidJump.ok).toBe(false);
  });
});

describe('computeProcessStageStatus & exportPrivacySafeCsv', () => {
  it('computes 5 stages and neutralizes CSV formula injection', () => {
    const stages = computeProcessStageStatus({
      notices: AGGREGATED_OFFICIAL_NOTICES,
      conflictDecisions: {},
      userReports: SEED_USER_REPORTS,
      checkedChecklistIds: ['chk_stop_use'],
      hasRunBatchCheck: true,
    });
    expect(stages).toHaveLength(5);

    const csv = exportPrivacySafeCsv(
      [
        {
          ...AGGREGATED_OFFICIAL_NOTICES[0],
          title: '=HYPERLINK("https://evil.example","Click")',
        },
      ],
      DEFAULT_REFERENCE_DATE
    );
    expect(csv).toContain('"\'=HYPERLINK');
  });
});
