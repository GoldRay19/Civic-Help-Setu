import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES, SAMPLE_NOTICES } from './catalog.js';
import {
  assessSourceFreshness,
  buildCsvExport,
  buildRedactedTextExport,
  buildSourceMap,
  buildVersionEntry,
  canTransitionReviewStatus,
  computeWorkflowMetrics,
  evaluateClauseTraceability,
  resolveJurisdictionRoute,
  validateEditorialDraft,
  validateLegalMeaningCheck,
} from './engine.js';

const REF_DATE = '2026-12-28';

describe('official notice verification engine (#7337)', () => {
  it('classifies verified, aging, stale, missing, conflicting, expired, and unavailable sources accurately', () => {
    const byId = buildSourceMap(OFFICIAL_SOURCES);

    expect(assessSourceFreshness(byId.get('src-egazette-central'), REF_DATE).status).toBe('verified');
    expect(assessSourceFreshness(byId.get('src-portal-dl'), REF_DATE).status).toBe('aging');
    expect(assessSourceFreshness(byId.get('src-portal-ka'), REF_DATE).status).toBe('stale');
    expect(assessSourceFreshness(byId.get('src-other-missing'), REF_DATE).status).toBe('missing');
    expect(assessSourceFreshness(byId.get('src-portal-up'), REF_DATE).status).toBe('conflicting');
    expect(assessSourceFreshness(byId.get('src-expired-fee-order'), REF_DATE).status).toBe('expired');
    expect(assessSourceFreshness(byId.get('src-kerala-nalsa'), REF_DATE).status).toBe('unavailable');
    expect(assessSourceFreshness(null, REF_DATE).status).toBe('missing');
  });

  it('routes jurisdictions across tiers with explicit fallback warnings', () => {
    const central = resolveJurisdictionRoute({ stateCode: 'IN', tier: 'central', referenceDate: REF_DATE });
    expect(central.primarySource.id).toBe('src-egazette-central');
    expect(central.fallbackActive).toBe(false);

    const localIn = resolveJurisdictionRoute({ stateCode: 'IN', tier: 'local_body', referenceDate: REF_DATE });
    expect(localIn.primarySource.id).toBe('src-egramswaraj');

    const districtIn = resolveJurisdictionRoute({ stateCode: 'IN', tier: 'district', referenceDate: REF_DATE });
    expect(districtIn.primarySource.id).toBe('src-ecourts-district');

    const mhLocal = resolveJurisdictionRoute({ stateCode: 'MH', tier: 'local_body', referenceDate: REF_DATE });
    expect(mhLocal.warnings.some((w) => /eGramSwaraj/i.test(w))).toBe(true);

    const upConflict = resolveJurisdictionRoute({ stateCode: 'UP', tier: 'state', referenceDate: REF_DATE });
    expect(upConflict.primaryAssessment.status).toBe('conflicting');
    expect(upConflict.fallbackActive).toBe(true);

    const unlisted = resolveJurisdictionRoute({ stateCode: 'ZZ', tier: 'state', referenceDate: REF_DATE });
    expect(unlisted.jurisdiction.code).toBe('OTHER');
    expect(unlisted.primaryAssessment.status).toBe('missing');
    expect(unlisted.warnings.some((w) => /Do not invent a URL/i.test(w))).toBe(true);
  });

  it('evaluates clause claim traceability and flags unlinked/conflicting claims', () => {
    const byId = buildSourceMap(OFFICIAL_SOURCES);
    const okClause = SAMPLE_NOTICES[0].clauses[0];
    const okEval = evaluateClauseTraceability(okClause, byId, REF_DATE);
    expect(okEval.traceable).toBe(true);
    expect(okEval.approvalReady).toBe(true);

    const conflictNotice = SAMPLE_NOTICES.find((n) => n.id === 'notice-conflict-hearing-sample');
    const conflictEval = evaluateClauseTraceability(conflictNotice.clauses[0], byId, REF_DATE);
    expect(conflictEval.blockedCount).toBeGreaterThanOrEqual(1);
    expect(conflictEval.approvalReady).toBe(false);

    const unlinkedEval = evaluateClauseTraceability(
      { claims: [{ type: 'fee', label: 'Hidden fee', value: 'Rs 500', sourceId: 'unknown-id' }] },
      byId,
      REF_DATE,
    );
    expect(unlinkedEval.unlinkedCount).toBe(1);
    expect(unlinkedEval.traceable).toBe(false);
  });

  it('gates approval transitions on legal-meaning checks, precedence ack, and clean sources', () => {
    expect(canTransitionReviewStatus('draft', 'approved_informational').allowed).toBe(false);
    expect(canTransitionReviewStatus('superseded', 'draft').allowed).toBe(false);

    const allChecked = {
      negationPreserved: true,
      modalsPreserved: true,
      numbersAndDatesExact: true,
      exceptionsRetained: true,
      authorityMatched: true,
    };

    expect(
      canTransitionReviewStatus('bilingual_reviewed', 'approved_informational', {
        precedenceAcknowledged: false,
        legalMeaningCheck: allChecked,
        hasBlockedSources: false,
      }).allowed,
    ).toBe(false);

    expect(
      canTransitionReviewStatus('bilingual_reviewed', 'approved_informational', {
        precedenceAcknowledged: true,
        legalMeaningCheck: { ...allChecked, negationPreserved: false },
        hasBlockedSources: false,
      }).allowed,
    ).toBe(false);

    expect(
      canTransitionReviewStatus('bilingual_reviewed', 'approved_informational', {
        precedenceAcknowledged: true,
        legalMeaningCheck: allChecked,
        hasBlockedSources: true,
      }).allowed,
    ).toBe(false);

    expect(
      canTransitionReviewStatus('bilingual_reviewed', 'approved_informational', {
        precedenceAcknowledged: true,
        legalMeaningCheck: allChecked,
        hasBlockedSources: false,
      }).allowed,
    ).toBe(true);
  });

  it('validates editorial drafts, rejects invalid inputs, and redacts PII', () => {
    const invalid = validateEditorialDraft(
      {
        noticeRefMasked: 'bad ref!',
        sourceUrl: 'http://egazette.gov.in.evil.example/fake',
        lastVerifiedDate: '2027-01-15',
        plainEn: 'short',
        plainHi: 'कम',
        targetStatus: 'approved_informational',
        precedenceAcknowledged: false,
        legalMeaningCheck: {},
      },
      REF_DATE,
    );
    expect(invalid.valid).toBe(false);
    expect(invalid.fieldErrors.noticeRefMasked).toBeTruthy();
    expect(invalid.fieldErrors.sourceUrl).toBeTruthy();
    expect(invalid.fieldErrors.lastVerifiedDate).toBeTruthy();
    expect(invalid.fieldErrors.plainEn).toBeTruthy();
    expect(invalid.fieldErrors.plainHi).toBeTruthy();
    expect(invalid.fieldErrors.legalMeaningCheck).toBeTruthy();
    expect(invalid.fieldErrors.precedenceAcknowledged).toBeTruthy();

    const validWithPii = validateEditorialDraft(
      {
        noticeRefMasked: 'GAZ-2026-XX09',
        sourceUrl: 'https://egazette.gov.in/',
        lastVerifiedDate: '2026-12-10',
        plainEn: 'Send written objection within 30 days. Call 9876543210 for copy.',
        plainHi: '30 दिनों के भीतर लिखित आपत्ति दर्ज करें।',
        changeNote: 'Contact test@example.com for draft',
        targetStatus: 'needs_legal_check',
      },
      REF_DATE,
    );
    expect(validWithPii.valid).toBe(true);
    expect(validWithPii.sanitizedDraft.plainEn).not.toContain('9876543210');
    expect(validWithPii.sanitizedDraft.plainEn).toContain('[REDACTED-PHONE]');
    expect(validWithPii.sanitizedDraft.changeNote).toContain('[REDACTED-EMAIL]');
    expect(validWithPii.redactedCount).toBeGreaterThanOrEqual(2);
  });

  it('builds immutable version entries, metrics, and safe exports', () => {
    const version = buildVersionEntry({
      existingHistory: [{ version: 'v1.0' }, { version: 'v1.1' }],
      role: 'Reviewer',
      status: 'bilingual_reviewed',
      sourceVersion: '2026-12-10',
      summary: 'Checked phone 9876543210 removed',
      date: REF_DATE,
    });
    expect(version.version).toBe('v1.2');
    expect(version.summary).toContain('[REDACTED-PHONE]');

    const legalCheck = validateLegalMeaningCheck({ negationPreserved: true });
    expect(legalCheck.passed).toBe(false);
    expect(legalCheck.missingKeys).toHaveLength(4);

    const metrics = computeWorkflowMetrics({ notices: SAMPLE_NOTICES, sources: OFFICIAL_SOURCES, referenceDate: REF_DATE });
    expect(metrics.linkedClaims).toBeGreaterThanOrEqual(8);
    expect(metrics.flaggedSources).toBeGreaterThanOrEqual(5);

    const txt = buildRedactedTextExport(
      [{ noticeRefMasked: 'GAZ-1', stateCode: 'IN', tier: 'central', reviewStatus: 'draft', sourceUrl: 'https://egazette.gov.in/', lastVerifiedDate: REF_DATE, plainEn: 'Summary text', plainHi: 'सारांश पाठ' }],
      REF_DATE,
    );
    expect(txt).toContain('Original-notice precedence');

    const csv = buildCsvExport([
      { noticeRefMasked: '=CMD()', stateCode: 'IN', tier: 'central', reviewStatus: 'draft', sourceUrl: 'https://egazette.gov.in/', lastVerifiedDate: REF_DATE, plainEn: '+formula', plainHi: 'पाठ' },
    ]);
    expect(csv).toContain(`"'=CMD()"`);
    expect(csv).toContain(`"'+formula"`);
  });
});
