import { describe, expect, it } from 'vitest';
import {
  PM_SVANIDHI_SOURCE,
  INFORMATIONAL_DISCLAIMER,
  SAFETY_AND_ANTI_FRAUD_NOTICE,
  evaluateSourceFreshness,
  getPmSvanidhiGuidance,
} from './issue2548PmSvanidhiService';

describe('issue2548PmSvanidhiService', () => {
  it('clearly identifies PM SVANidhi as a repayable working-capital loan, not a free cart or grant', () => {
    const guidance = getPmSvanidhiGuidance(new Date('2026-04-01T00:00:00Z'));

    expect(guidance.benefitType).toBe('repayable_working_capital_loan');
    expect(guidance.isFreeCartOrGrant).toBe(false);
    expect(guidance.stagedLoansAndEquipment.loanNature).toContain('Repayable working-capital loan');
    expect(guidance.disclaimer).toBe(INFORMATIONAL_DISCLAIMER);
    expect(guidance.safetyNotice).toBe(SAFETY_AND_ANTI_FRAUD_NOTICE);
  });

  it('cites primary MoHUA source, geographic coverage, and lastVerified date', () => {
    expect(PM_SVANIDHI_SOURCE.officialPortalUrl).toBe('https://pmsvanidhi.mohua.gov.in/');
    expect(PM_SVANIDHI_SOURCE.implementingDepartment).toContain('MoHUA');
    expect(PM_SVANIDHI_SOURCE.lastVerified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('includes eligibility, exclusions, documents, and numbered application steps', () => {
    const guidance = getPmSvanidhiGuidance();
    expect(guidance.eligibilityAndExclusions.eligible.length).toBeGreaterThanOrEqual(2);
    expect(guidance.eligibilityAndExclusions.exclusions.length).toBeGreaterThanOrEqual(2);
    expect(guidance.requiredDocuments.length).toBeGreaterThanOrEqual(3);
    expect(guidance.applicationSteps.length).toBeGreaterThanOrEqual(4);
  });

  it('evaluates source freshness and flags stale or invalid dates', () => {
    expect(evaluateSourceFreshness('2026-03-01', new Date('2026-04-01T00:00:00Z')).isStale).toBe(false);
    expect(evaluateSourceFreshness('2025-01-01', new Date('2026-04-01T00:00:00Z')).isStale).toBe(true);
    expect(evaluateSourceFreshness('', new Date()).status).toBe('unverified');
    expect(evaluateSourceFreshness('invalid', new Date()).status).toBe('invalid-date');
  });
});

