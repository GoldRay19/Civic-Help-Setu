import { describe, expect, it } from 'vitest';
import { RECOVERY_RULE_CATALOG } from './catalog.js';
import {
  addReviewerNote,
  appendRuleAmendment,
  authorizeReviewerAction,
  buildEvidenceChronology,
  buildPrintableRecoverySummary,
  checkJurisdictionMismatch,
  classifySubmissionState,
  computeChecklistProgress,
  detectDuplicateReceipts,
  detectDuplicateRules,
  evaluateRuleFreshness,
  filterRulesByJurisdiction,
  flagRuleForReview,
  groupRulesByJurisdiction,
  isSourceExpired,
  validateReceiptDraft,
  validateRecoveryRuleRecord,
} from './engine.js';

describe('serviceCentreReceiptRecovery/engine', () => {
  it('validates all catalog records with no errors or embedded PII', () => {
    for (const record of RECOVERY_RULE_CATALOG) {
      const check = validateRecoveryRuleRecord(record);
      expect(check.valid, `${record.id}: ${check.errors.join(', ')}`).toBe(true);
    }
    expect(detectDuplicateRules(RECOVERY_RULE_CATALOG)).toEqual([]);
  });

  it('rejects invalid or incomplete public rule records', () => {
    const res = validateRecoveryRuleRecord({
      id: '',
      title: 'Missing authority',
      jurisdictionLevel: 'galactic',
      sourceUrl: 'javascript:alert(1)',
      verificationStatus: 'made_up',
    });
    expect(res.valid).toBe(false);
    expect(res.errors.length).toBeGreaterThanOrEqual(4);
  });

  it('detects stale/expired sources and missing metadata dates', () => {
    const verifiedRule = RECOVERY_RULE_CATALOG.find((r) => r.id === 'nat-cpgrams-grievance');
    expect(isSourceExpired(verifiedRule, { now: '2026-12-01' })).toBe(false);
    expect(isSourceExpired(verifiedRule, { now: '2027-04-01' })).toBe(true);

    const expiredEval = evaluateRuleFreshness(verifiedRule, { now: '2027-04-01' });
    expect(expiredEval.effectiveStatus).toBe('stale');
    expect(expiredEval.needsReview).toBe(true);

    const incompleteRule = RECOVERY_RULE_CATALOG.find((r) => r.id === 'state-ts-meeseva');
    expect(evaluateRuleFreshness(incompleteRule, { now: '2026-12-01' }).flags).toContain('incomplete');
  });

  it('separates rules by jurisdiction and warns on mismatch', () => {
    const grouped = groupRulesByJurisdiction(RECOVERY_RULE_CATALOG);
    expect(grouped.map((g) => g.level)).toEqual([
      'national',
      'state',
      'district',
      'municipal',
      'agency',
    ]);
    for (const group of grouped) {
      expect(group.rules.length).toBeGreaterThan(0);
    }

    const municipalOnly = filterRulesByJurisdiction(RECOVERY_RULE_CATALOG, {
      level: 'municipal',
      query: 'mcd',
    });
    expect(municipalOnly.map((r) => r.id)).toEqual(['muni-mcd-receipts']);

    const mismatch = checkJurisdictionMismatch('municipal', RECOVERY_RULE_CATALOG[0]);
    expect(mismatch.mismatch).toBe(true);
    expect(mismatch.message).toContain('Jurisdiction boundary notice');
  });

  it('validates citizen drafts, masks refs, rejects PII, and detects duplicates', () => {
    const bad = validateReceiptDraft({
      serviceName: 'Income Certificate',
      jurisdictionLevel: 'state',
      attemptDate: '2026-12-10',
      transactionRef: 'ACK-2026-4418',
      userNote: 'OTP is 998877 and email resident@example.org',
    });
    expect(bad.valid).toBe(false);
    expect(bad.piiFields.length).toBeGreaterThan(0);

    const good = validateReceiptDraft({
      serviceName: 'Income Certificate',
      centreName: 'Ward Facilitation Desk',
      jurisdictionLevel: 'state',
      attemptDate: '2026-12-10',
      transactionRef: 'ACK-2026-4418',
      paymentMode: 'online_gateway',
      failureMessage: 'Timeout after payment confirmation',
    });
    expect(good.valid).toBe(true);
    expect(good.normalized.transactionRefMasked).toBe('ACK***4418');
    expect(good.normalized.isOfficialStatus).toBe(false);

    const dupByRef = detectDuplicateReceipts(good.normalized, [
      { ...good.normalized, id: 'existing-1' },
    ]);
    expect(dupByRef.isDuplicate).toBe(true);
    expect(dupByRef.matchType).toBe('reference');

    const dupByVisit = detectDuplicateReceipts(
      { ...good.normalized, rawRefFingerprint: 'OTHER9999' },
      [{ ...good.normalized, id: 'existing-2', rawRefFingerprint: 'DIFF1111' }],
    );
    expect(dupByVisit.isDuplicate).toBe(true);
    expect(dupByVisit.matchType).toBe('service_date');
  });

  it('classifies failed vs pending submissions without fabricating live status', () => {
    const debited = classifySubmissionState({ paymentDebited: true, gotAcknowledgement: false });
    expect(debited.code).toBe('debited_no_receipt');
    expect(debited.doNotPayAgainWarning).toBe(true);
    expect(debited.isLiveOfficialStatus).toBe(false);

    const failed = classifySubmissionState({ sawErrorMessage: true });
    expect(failed.code).toBe('likely_failed');
    expect(failed.isLiveOfficialStatus).toBe(false);

    const pending = classifySubmissionState({ gotAcknowledgement: true });
    expect(pending.code).toBe('likely_pending');
    expect(pending.isLiveOfficialStatus).toBe(false);

    const rejected = classifySubmissionState({ markedRejected: true });
    expect(rejected.code).toBe('rejected_or_returned');
    expect(rejected.isLiveOfficialStatus).toBe(false);
  });

  it('computes checklist progress and keeps user chronology separate from official sources', () => {
    const progress = computeChecklistProgress(['ev-masked-ref', 'ev-date-time', 'ev-failure-message']);
    expect(progress.requiredDone).toBe(2);
    expect(progress.optionalDone).toBe(1);
    expect(progress.allRequiredComplete).toBe(false);

    const chronology = buildEvidenceChronology(
      [
        {
          id: 'd1',
          serviceName: 'Domicile Certificate',
          transactionRefMasked: 'ACK***1234',
          jurisdictionLevel: 'state',
          attemptDate: '2026-12-15',
          userNote: 'Called back next morning',
        },
      ],
      RECOVERY_RULE_CATALOG[0],
    );
    const userItem = chronology.find((c) => c.origin === 'user_entered');
    const officialItem = chronology.find((c) => c.origin === 'official_source');
    expect(userItem.isOfficial).toBe(false);
    expect(userItem.originLabel).toContain('unofficial');
    expect(officialItem.isOfficial).toBe(true);
    expect(officialItem.sourceUrl).toBe('https://pgportal.gov.in/');
  });

  it('enforces reviewer permissions and preserves amendment history & audit records', () => {
    const baseRule = RECOVERY_RULE_CATALOG.find((r) => r.id === 'state-mh-aaple-sarkar');

    expect(authorizeReviewerAction(null, 'state').status).toBe(401);
    expect(authorizeReviewerAction({ role: 'citizen' }, 'state').status).toBe(403);
    expect(
      authorizeReviewerAction({ role: 'reviewer', jurisdictionLevel: 'municipal' }, 'state').status,
    ).toBe(403);
    expect(
      authorizeReviewerAction({ role: 'admin', jurisdictionLevel: 'municipal' }, 'state').authorized,
    ).toBe(true);

    expect(() =>
      flagRuleForReview(baseRule, {
        nextStatus: 'conflicting',
        reason: 'Conflicting notice found',
        actor: { role: 'citizen' },
      }),
    ).toThrow(/cannot modify/i);

    const flagged = flagRuleForReview(baseRule, {
      nextStatus: 'conflicting',
      reason: 'Two state circulars differ on kiosk acknowledgement text',
      actor: { role: 'reviewer', jurisdictionLevel: 'state' },
    });
    expect(flagged.updatedRule.verificationStatus).toBe('conflicting');
    expect(flagged.auditEntry.action).toBe('STATUS_FLAGGED');

    const noted = addReviewerNote(flagged.updatedRule, {
      note: 'Escalated for maintainer review of official circular',
      actor: { role: 'maintainer', jurisdictionLevel: 'state' },
    });
    expect(noted.updatedRule.reviewNotes.length).toBeGreaterThan(0);
    expect(noted.auditEntry.action).toBe('REVIEWER_NOTE_ADDED');

    const amended = appendRuleAmendment(noted.updatedRule, {
      version: '1.3',
      summary: 'Updated after confirming revised state circular wording',
      sourceUrl: 'https://aaplesarkar.mahaonline.gov.in/',
      actor: { role: 'admin', jurisdictionLevel: 'all' },
    });
    expect(amended.updatedRule.version).toBe('1.3');
    expect(amended.updatedRule.amendmentHistory[0].status).toBe('verified');
    expect(amended.updatedRule.amendmentHistory[1].status).toBe('superseded');
    expect(amended.auditEntry.action).toBe('AMENDMENT_RECORDED');
  });

  it('produces a redacted printable summary separating user notes from official sources', () => {
    const summary = buildPrintableRecoverySummary({
      drafts: [
        {
          serviceName: 'Residence Certificate',
          transactionRefMasked: 'ACK-2026-4418',
          jurisdictionLevel: 'state',
          attemptDate: '2026-12-10',
          userNote: 'Do not include password=hiddenValue 9876543210',
        },
      ],
      checkedEvidenceIds: ['ev-masked-ref'],
      selectedRule: RECOVERY_RULE_CATALOG[0],
      triage: classifySubmissionState({ paymentDebited: true }),
      generatedAt: '2026-12-26T06:00:00Z',
    });

    expect(summary).toContain('NOT an official government receipt');
    expect(summary).toContain('USER-ENTERED RECEIPT NOTES (UNOFFICIAL — REDACTED)');
    expect(summary).toContain('ACK***4418');
    expect(summary).not.toContain('hiddenValue');
    expect(summary).not.toContain('9876543210');
    expect(summary).toContain('https://pgportal.gov.in/');
  });
});
