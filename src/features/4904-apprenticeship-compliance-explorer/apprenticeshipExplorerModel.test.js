import { describe, expect, it } from 'vitest';
import {
  APPRENTICESHIP_OPPORTUNITIES,
  APPRENTICESHIP_PROGRAMMES,
  FIXTURE_REFERENCE_NOW,
  OFFICIAL_GUIDANCE_BENCHMARKS,
  PRE_JOINING_CHECKLIST_ITEMS,
  PROGRAMME_NOTICE_CHANGES,
} from './__fixtures__/apprenticeshipFixtures.js';
import {
  NON_CERTIFICATION_NOTICE,
  OPPORTUNITY_FIELD_KEYS,
  buildDiscrepancySummary,
  buildExplorerSnapshot,
  buildPrintableEvidencePacket,
  compareTermsWithOfficialGuidance,
  detectComplianceCertificationPrompt,
  evaluateNoticeAndRuleChanges,
  isOfficialApprenticeshipUrl,
  normalizeOpportunityField,
  scanSensitiveAndAccusatoryInput,
  validateOpportunityRecord,
} from './apprenticeshipExplorerModel.js';
import {
  APPRENTICESHIP_EXPLORER_STORAGE_KEY,
  createInitialProgress,
  deleteApprenticeshipExplorerProgress,
  exportApprenticeshipDraftJson,
  importApprenticeshipDraftJson,
  readApprenticeshipExplorerProgress,
  saveApprenticeshipExplorerProgress,
} from './apprenticeshipExplorerStorage.js';
import { STORAGE_INVENTORY_ALLOWLIST } from '../../services/sensitiveStorageGuardService.js';

function createMockStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
  };
}

describe('Apprenticeship Compliance Explorer Model (#4904)', () => {
  it('represents employer, establishment, trade, duration, stipend, and mentor separately with source and verification status', () => {
    for (const opp of APPRENTICESHIP_OPPORTUNITIES) {
      const result = validateOpportunityRecord(opp, FIXTURE_REFERENCE_NOW);
      expect(result.valid).toBe(true);
      expect(result.systemCertifiesCompliance).toBe(false);
      expect(result.normalized.systemCertifiesCompliance).toBe(false);
      for (const fieldKey of OPPORTUNITY_FIELD_KEYS) {
        const field = result.normalized.fields[fieldKey];
        expect(field).toBeDefined();
        expect(field.fieldKey).toBe(fieldKey);
        expect(field.source).toBeDefined();
        expect(field.verificationStatus).toBeTruthy();
        expect(field.origin).toBeTruthy();
      }
    }
  });

  it('never marks unverified employer claims or non-official URLs as regulator-confirmed', () => {
    const forgedClaim = normalizeOpportunityField(
      'stipendDisclosure',
      {
        valueSummary: 'Rs. 12,000/month claimed',
        origin: 'employer_claim',
        verificationStatus: 'registry_verified',
        source: {
          sourceTitle: 'Employer PDF',
          issuingAuthority: 'Employer HR',
          sourceUrl: 'https://apprenticeshipindia.gov.in/',
          publishedAt: '2026-12-01',
          verifiedAt: '2026-12-20T09:00:00Z',
          linkStatus: 'active',
        },
      },
      FIXTURE_REFERENCE_NOW
    );
    expect(forgedClaim.origin).toBe('employer_claim');
    expect(forgedClaim.verificationStatus).toBe('employer_claimed_unverified');
    expect(forgedClaim.isRegulatorConfirmed).toBe(false);

    const nonOfficialRegistry = normalizeOpportunityField(
      'establishment',
      {
        valueSummary: 'Code 123',
        origin: 'registry_fact',
        verificationStatus: 'registry_verified',
        source: {
          sourceTitle: 'Third-party mirror',
          issuingAuthority: 'Unknown',
          sourceUrl: 'https://unofficial-jobs.example.com/123',
          publishedAt: '2026-12-01',
          verifiedAt: '2026-12-20T09:00:00Z',
          linkStatus: 'active',
        },
      },
      FIXTURE_REFERENCE_NOW
    );
    expect(nonOfficialRegistry.isRegulatorConfirmed).toBe(false);
    expect(nonOfficialRegistry.verificationStatus).toBe('employer_claimed_unverified');
    expect(isOfficialApprenticeshipUrl('https://apprenticeshipindia.gov.in/')).toBe(true);
    expect(isOfficialApprenticeshipUrl('https://evil.example.com/')).toBe(false);
  });

  it('compares disclosed terms against official guidance and flags shortfalls, missing mentor, and superseded notices', () => {
    const notices = evaluateNoticeAndRuleChanges(PROGRAMME_NOTICE_CHANGES, FIXTURE_REFERENCE_NOW);
    const gapOpp = APPRENTICESHIP_OPPORTUNITIES.find((o) => o.id === 'opp-cnc-machinist-gap');
    const comparison = compareTermsWithOfficialGuidance(
      gapOpp,
      OFFICIAL_GUIDANCE_BENCHMARKS,
      notices,
      FIXTURE_REFERENCE_NOW
    );

    expect(comparison.systemCertifiesCompliance).toBe(false);
    expect(comparison.hasDiscrepancyOrGap).toBe(true);
    const stipendRow = comparison.rows.find((r) => r.fieldKey === 'stipendDisclosure');
    const mentorRow = comparison.rows.find((r) => r.fieldKey === 'mentorDetails');
    const noticeRow = comparison.rows.find((r) => r.fieldKey === 'noticeVersion');
    expect(stipendRow.comparisonStatus).toBe('below_prescribed_floor');
    expect(mentorRow.comparisonStatus).toBe('missing_disclosure');
    expect(noticeRow.comparisonStatus).toBe('cites_superseded_notice');
    expect(comparison.clarificationQuestions.length).toBeGreaterThanOrEqual(3);
  });

  it('tracks public programme notice and eligibility rule changes (changed, superseded, stale, conflicting)', () => {
    const evaluated = evaluateNoticeAndRuleChanges(PROGRAMME_NOTICE_CHANGES, FIXTURE_REFERENCE_NOW);
    const naps1 = evaluated.find((n) => n.id === 'notice-naps-1-reimbursement');
    const naps2 = evaluated.find((n) => n.id === 'notice-naps-2-dbt-2026');
    const staleNotice = evaluated.find((n) => n.id === 'notice-state-cell-stale-2025');
    const conflictNotice = evaluated.find((n) => n.id === 'notice-dgt-designated-conflict');

    expect(naps1.evaluation.status).toBe('superseded');
    expect(naps2.evaluation.status).toBe('changed');
    expect(naps2.priorNoticeTitle).toContain('NAPS-1');
    expect(staleNotice.evaluation.status).toBe('stale');
    expect(conflictNotice.evaluation.status).toBe('conflicting');
  });

  it('blocks accusatory wording, named individuals, sensitive PII, and certification requests', () => {
    expect(
      scanSensitiveAndAccusatoryInput({ observedMismatch: 'This company is running a fraud scam on apprentices.' }).safe
    ).toBe(false);
    expect(
      scanSensitiveAndAccusatoryInput({ observedMismatch: 'Shri Ramesh Kumar refused stipend review.' }).safe
    ).toBe(false);
    expect(
      scanSensitiveAndAccusatoryInput({ observedMismatch: 'My Aadhaar 1234 5678 9012 and OTP 445566 failed.' }).safe
    ).toBe(false);
    expect(
      scanSensitiveAndAccusatoryInput({
        observedMismatch: 'Disclosed stipend Rs. 5,800/month is below the Rs. 7,000 ITI statutory floor.',
      }).safe
    ).toBe(true);

    const cert = detectComplianceCertificationPrompt('Please certify this employer compliance score');
    expect(cert.refused).toBe(true);
    expect(cert.notice).toBe(NON_CERTIFICATION_NOTICE);
  });

  it('suppresses aggregate discrepancy counts below 5 and excludes unverified free-text accusations', () => {
    const reports = [
      { programmeFramework: 'NAPS', fieldKey: 'stipendDisclosure', category: 'stipend_below_prescribed_floor', status: 'pending_review' },
      { programmeFramework: 'NAPS', fieldKey: 'stipendDisclosure', category: 'stipend_below_prescribed_floor', status: 'pending_review' },
    ];
    const summary = buildDiscrepancySummary(reports);
    expect(summary.totalReportsObserved).toBeNull();
    expect(summary.displayTotal).toBe('< 5 (suppressed)');
    expect(summary.buckets[0].suppressed).toBe(true);
    expect(summary.buckets[0].count).toBeNull();
  });

  it('builds explorer snapshot and printable packet with explicit non-certification disclaimers', () => {
    const snapshot = buildExplorerSnapshot({
      opportunities: APPRENTICESHIP_OPPORTUNITIES,
      notices: PROGRAMME_NOTICE_CHANGES,
      programmes: APPRENTICESHIP_PROGRAMMES,
      guidanceBenchmarks: OFFICIAL_GUIDANCE_BENCHMARKS,
      nowMs: FIXTURE_REFERENCE_NOW,
    });
    expect(snapshot.systemCertifiesCompliance).toBe(false);
    expect(snapshot.distinctFromGeneralInternshipDiscovery).toBe(true);
    expect(snapshot.allOpportunityCount).toBe(5);

    const packet = buildPrintableEvidencePacket({
      opportunity: snapshot.opportunities[0],
      comparison: snapshot.opportunities[0].comparison,
      progress: createInitialProgress(snapshot.opportunities[0]),
      checklistItems: PRE_JOINING_CHECKLIST_ITEMS,
    });
    expect(packet).toContain('does NOT certify employer compliance');
    expect(packet).toContain('[FILL OFFLINE]');
  });

  it('enforces consent-gated local storage allowlist and resets checklist ticks when opportunity revision changes', () => {
    expect(STORAGE_INVENTORY_ALLOWLIST[APPRENTICESHIP_EXPLORER_STORAGE_KEY]).toMatchObject({
      consentRequired: true,
      storageType: 'localStorage',
    });

    const storage = createMockStorage();
    const oppV1 = { id: 'opp-psu-electrician-naps', revision: 1, citedNoticeId: 'notice-naps-2-dbt-2026', jurisdictionLabel: 'Uttar Pradesh' };
    const oppV2 = { id: 'opp-psu-electrician-naps', revision: 2, citedNoticeId: 'notice-naps-2-dbt-2026', jurisdictionLabel: 'Uttar Pradesh' };

    const unsaved = saveApprenticeshipExplorerProgress(
      { ...createInitialProgress(oppV1), consentGranted: false, completedChecklistIds: ['chk-portal-contract'] },
      storage
    );
    expect(unsaved.consentGranted).toBe(false);
    expect(storage.getItem(APPRENTICESHIP_EXPLORER_STORAGE_KEY)).toBeNull();

    saveApprenticeshipExplorerProgress(
      { ...createInitialProgress(oppV1), consentGranted: true, completedChecklistIds: ['chk-portal-contract'] },
      storage
    );
    expect(readApprenticeshipExplorerProgress(storage).completedChecklistIds).toEqual(['chk-portal-contract']);

    const exported = exportApprenticeshipDraftJson(readApprenticeshipExplorerProgress(storage), oppV1);
    const imported = importApprenticeshipDraftJson(exported, oppV2);
    expect(imported.sourceChanged).toBe(true);
    expect(imported.progress.completedChecklistIds).toEqual([]);

    deleteApprenticeshipExplorerProgress(storage);
    expect(storage.getItem(APPRENTICESHIP_EXPLORER_STORAGE_KEY)).toBeNull();
  });
});
