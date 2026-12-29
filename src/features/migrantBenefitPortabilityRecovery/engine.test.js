import { describe, it, expect } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  daysBetweenIso,
  evaluateSourceStatus,
  resolveGuidancePlan,
  buildCorrectionReportDraft,
  buildRedactedExport,
} from './engine.js';

describe('engine — source freshness and degraded states', () => {
  it('computes calendar day deltas accurately', () => {
    expect(daysBetweenIso('2026-04-10', '2026-12-28')).toBe(262);
    expect(daysBetweenIso('invalid', '2026-12-28')).toBeNull();
  });

  it('automatically promotes verified sources older than 180 days to [OUTDATED]', () => {
    const delhiSource = OFFICIAL_SOURCES.find((s) => s.id === 'src-state-dl');
    const status = evaluateSourceStatus(delhiSource, '2026-12-28');
    expect(status.effectiveState).toBe('outdated');
    expect(status.badge).toBe('[OUTDATED]');
    expect(status.isStale).toBe(true);
    expect(status.warning).toContain('180-day');
  });

  it('preserves conflicting, incomplete, and unavailable statuses explicitly', () => {
    const wb = OFFICIAL_SOURCES.find((s) => s.id === 'src-state-wb');
    const jh = OFFICIAL_SOURCES.find((s) => s.id === 'src-state-jh');
    const unmapped = OFFICIAL_SOURCES.find((s) => s.id === 'src-unmapped-fallback');

    expect(evaluateSourceStatus(wb, '2026-12-28').badge).toBe('[CONFLICT]');
    expect(evaluateSourceStatus(jh, '2026-12-28').badge).toBe('[INCOMPLETE]');
    expect(evaluateSourceStatus(unmapped, '2026-12-28').badge).toBe('[UNAVAILABLE]');
  });

  it('handles null source gracefully as [UNAVAILABLE]', () => {
    const res = evaluateSourceStatus(null, '2026-12-28');
    expect(res.effectiveState).toBe('unavailable');
    expect(res.badge).toBe('[UNAVAILABLE]');
  });
});

describe('engine — jurisdiction routing and workflow logic', () => {
  it('resolves origin vs destination states across all four authority tiers', () => {
    const plan = resolveGuidancePlan({
      originStateId: 'bihar',
      destinationStateId: 'maharashtra',
      tierId: 'local_body',
      areaType: 'rural',
      workflowGoalId: 'both',
      selectedBenefitIds: ['onorc_ration', 'bocw_board', 'state_pension'],
      selectedRecoveryDocIds: ['aadhaar', 'ration_card'],
      docIssueType: 'withheld',
      agentFeeDemanded: true,
      emergencyIncident: true,
    });

    expect(plan.originState.name).toBe('Bihar');
    expect(plan.destinationState.name).toBe('Maharashtra');
    expect(plan.tierDetails).toHaveLength(4);
    expect(plan.tierDetails.find((t) => t.id === 'local_body').localNote).toContain('Gram Panchayat');
    expect(plan.benefitPlans.find((b) => b.id === 'bocw_board').routeSummary).toContain(
      'Bihar to Maharashtra',
    );
    expect(plan.benefitPlans.find((b) => b.id === 'state_pension').routeSummary).toContain(
      'origin state',
    );
    expect(plan.safetyAlerts.map((a) => a.id)).toEqual(
      expect.arrayContaining(['emergency', 'withheldDocs', 'agentFraud']),
    );
  });

  it('surfaces transparent warnings for unmapped states, outdated Delhi, conflicting WB, and incomplete JH', () => {
    const plan = resolveGuidancePlan({
      originStateId: 'other_unmapped',
      destinationStateId: 'delhi',
      selectedBenefitIds: ['bocw_board'],
      selectedRecoveryDocIds: ['birth_certificate'],
    });
    expect(plan.originState.id).toBe('other_unmapped');
    expect(plan.dataWarnings.some((w) => w.includes('unmapped'))).toBe(true);
    expect(plan.dataWarnings.some((w) => w.includes('[OUTDATED]'))).toBe(true);
    expect(plan.dataWarnings.some((w) => w.includes('[CONFLICT]'))).toBe(true);
    expect(plan.dataWarnings.some((w) => w.includes('[INCOMPLETE]'))).toBe(true);
  });

  it('filters checklist items by workflow goal', () => {
    const recoveryOnly = resolveGuidancePlan({ workflowGoalId: 'document_recovery' });
    expect(recoveryOnly.checklist.every((i) => i.goals.includes('document_recovery'))).toBe(true);
  });
});

describe('engine — correction drafts and redacted exports', () => {
  it('blocks correction drafts containing sensitive data without echoing it', () => {
    const secretPhone = '9876543210';
    const result = buildCorrectionReportDraft({
      issueType: 'outdated_url',
      geography: 'Maharashtra',
      sourceUrl: 'https://mahabocw.in/',
      summary: `Please call ${secretPhone} for updated circular details in Pune.`,
    });
    expect(result.valid).toBe(false);
    expect(result.draft).toBeNull();
    expect(result.errors.join(' ')).not.toContain(secretPhone);
  });

  it('rejects non-official URLs in correction drafts', () => {
    const result = buildCorrectionReportDraft({
      issueType: 'authority_change',
      geography: 'Bihar',
      sourceUrl: 'https://mahabocw.in.evil.example/fake',
      summary: 'Updated portal URL should be reviewed by maintainers soon.',
    });
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes('allow-listed'))).toBe(true);
  });

  it('creates valid unsent local JSON draft for clean input', () => {
    const result = buildCorrectionReportDraft({
      issueType: 'rule_version',
      geography: 'Delhi (NCT)',
      sourceUrl: 'https://labour.delhi.gov.in/',
      summary: 'Delhi portal guidance snapshot should be re-verified after 180 days.',
    });
    expect(result.valid).toBe(true);
    expect(result.draft.status).toBe('LOCAL_DRAFT_NOT_SUBMITTED');
    expect(result.draft.personalDataConfirmedAbsent).toBe(true);
  });

  it('redacts sensitive details from both .txt and .json exports', () => {
    const state = {
      originStateId: 'bihar',
      destinationStateId: 'delhi',
      notes: 'Worker Aadhaar 1234 5678 9012 and phone 9876543210 and IFSC SBIN0001234',
      followUpNote: 'OTP: 458921 and UAN: 100987654321',
    };

    const txt = buildRedactedExport(state, 'txt');
    const json = buildRedactedExport(state, 'json');

    for (const secret of ['1234 5678 9012', '9876543210', 'SBIN0001234', '458921']) {
      expect(txt.content).not.toContain(secret);
      expect(json.content).not.toContain(secret);
    }
    expect(txt.content).toContain('DISCLAIMER:');
    expect(JSON.parse(json.content).disclaimer).toContain('Independent information');
  });
});
