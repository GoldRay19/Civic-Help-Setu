import { describe, expect, it } from 'vitest';
import {
  ISSUE_3298_METADATA,
  OFFICIAL_CHILD_MARRIAGE_SOURCES,
  RESPONSE_PATHWAYS,
  RESPONSE_PATHWAY_GUIDES,
  REPORTING_CHANNELS,
  CONFIDENTIALITY_OPTIONS,
  INSTITUTIONAL_RESPONSIBILITIES,
  RETALIATION_AND_CONFIDENTIALITY_SAFEGUARDS,
  PRIVACY_SAFE_NOTICE,
  containsSensitivePII,
  redactSensitiveText,
  evaluateSourceFreshness,
  classifySituationRoute,
  createPrivateIncidentPreparationChecklist,
  exportPrivateChecklistSummary,
  getChildMarriageProhibitionGuideOverview,
  findDistrictAuthorities,
} from './childMarriageProhibitionService';

describe('childMarriageProhibitionService', () => {
  it('links to legal framework, CMPO contacts, emergency helplines, and source dates', () => {
    expect(ISSUE_3298_METADATA.issueNumber).toBe(3298);
    expect(ISSUE_3298_METADATA.publishesAllegations).toBe(false);
    expect(ISSUE_3298_METADATA.collectsSensitivePII).toBe(false);

    const portal = OFFICIAL_CHILD_MARRIAGE_SOURCES.find((s) => s.id === 'pca-2006');
    expect(portal).toBeDefined();
    expect(portal.url).toBe('https://www.indiacode.gov.in');

    const regs = OFFICIAL_CHILD_MARRIAGE_SOURCES.find((s) => s.id === 'pca-2006-section-8');
    expect(regs.publishedDate).toBe('2006-11-10');

    for (const src of OFFICIAL_CHILD_MARRIAGE_SOURCES) {
      expect(src.url).toMatch(/^https:\/\//);
      expect(src.publishedDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(src.lastVerified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(src.isOfficial).toBe(true);
    }
  });

  it('provides immediate emergency guidance and distinguishes from institutional processing', () => {
    expect(RESPONSE_PATHWAY_GUIDES.map((g) => g.pathway)).toEqual([
      RESPONSE_PATHWAYS.IMMEDIATE_EMERGENCY,
      RESPONSE_PATHWAYS.INSTITUTIONAL_PROCESSING,
    ]);

    const emergency = classifySituationRoute({ immediateDanger: true, medicalEmergency: true });
    expect(emergency.primaryPathway).toBe(RESPONSE_PATHWAYS.IMMEDIATE_EMERGENCY);
    expect(emergency.requiresImmediateEmergency).toBe(true);
    expect(emergency.urgency).toBe('IMMEDIATE');
    expect(emergency.followWithInstitutionalComplaint).toBe(true);
    expect(emergency.publishesAllegations).toBe(false);

    const institutional = classifySituationRoute({
      immediateDanger: false,
      medicalEmergency: false,
      unlawfulConfinement: false,
      activeThreat: false,
    });
    expect(institutional.primaryPathway).toBe(RESPONSE_PATHWAYS.INSTITUTIONAL_PROCESSING);
    expect(institutional.requiresImmediateEmergency).toBe(false);
    expect(institutional.urgency).toBe('FORMAL_WORKFLOW');
    expect(institutional.followWithInstitutionalComplaint).toBe(false);
  });

  it('explains official reporting channels, confidentiality options, institutional duties, and privacy safeguards', () => {
    expect(REPORTING_CHANNELS.length).toBeGreaterThanOrEqual(4);
    expect(REPORTING_CHANNELS.some((c) => c.supportsConfidentialFiling)).toBe(true);
    expect(REPORTING_CHANNELS.every((c) => c.sourceLastVerified === '2026-12-27')).toBe(true);

    expect(CONFIDENTIALITY_OPTIONS.map((o) => o.id)).toEqual([
      'confidential_identity_protected',
      'family_or_third_party_report',
      'anonymous_tip_for_inspection',
    ]);

    expect(INSTITUTIONAL_RESPONSIBILITIES.length).toBeGreaterThanOrEqual(3);
    const cmpoRole = INSTITUTIONAL_RESPONSIBILITIES.find((r) => r.id === 'cmpo-role');
    expect(cmpoRole.duties.some((d) => d.includes('Prohibition Officer'))).toBe(true);

    expect(PRIVACY_SAFE_NOTICE).toContain('Do NOT publish');
    expect(PRIVACY_SAFE_NOTICE).toContain('Section 74');
  });

  it('builds a private incident-preparation checklist without publishing allegations and strips/redacts PII', () => {
    const checklist = createPrivateIncidentPreparationChecklist({
      confidentialityOption: 'family_or_third_party_report',
      riskIndicators: { immediateDanger: true },
      publishPublicly: true,
      namedAccused: 'Should not be published',
      victimName: 'Should not be stored',
      privateNotes: 'Incident near community hall; avoid calling 9876543210 or Aadhaar 1234 5678 9012, otp: 4455',
    });

    expect(checklist.localOnly).toBe(true);
    expect(checklist.publishesAllegations).toBe(false);
    expect(checklist.sharedPublicly).toBe(false);
    expect(checklist.publicPostingBlocked).toBe(true);
    expect(checklist.blockedFields).toEqual(['namedAccused', 'victimName']);
    expect(checklist.notesContainedPII).toBe(true);
    expect(checklist.sanitizedPrivateNotes).toContain('[REDACTED-PHONE]');
    expect(checklist.sanitizedPrivateNotes).toContain('[REDACTED-ID]');
    expect(checklist.sanitizedPrivateNotes).toContain('[REDACTED-DATE]');
    expect(checklist.sanitizedPrivateNotes).not.toContain('9876543210');
    expect(checklist.sanitizedPrivateNotes).not.toContain('1234 5678 9012');
    expect(checklist.requiresImmediateEmergency).toBe(true);
    expect(checklist.items.some((i) => i.id === 'prep-immediate-safety')).toBe(true);
    expect(checklist.confidentialityOption.id).toBe('family_or_third_party_report');
    expect(checklist.noPublicPostingNotice).toBe(PRIVACY_SAFE_NOTICE);
  });

  it('exports a safe local checklist summary and guards against invalid input', () => {
    const checklist = createPrivateIncidentPreparationChecklist({
      confidentialityOption: 'confidential_identity_protected',
      riskIndicators: {},
      privateNotes: 'Hostel corridor incident around 10 PM.',
    });
    expect(checklist.confidentialityOption.id).toBe('confidential_identity_protected');
    expect(checklist.notesContainedPII).toBe(false);
    expect(checklist.publicPostingBlocked).toBe(false);

    checklist.items[0].completed = true;
    const summary = exportPrivateChecklistSummary(checklist);
    expect(summary.issueNumber).toBe(3298);
    expect(summary.localOnly).toBe(true);
    expect(summary.publishesAllegations).toBe(false);
    expect(summary.sharedPublicly).toBe(false);
    expect(summary.completedCount).toBe(1);
    expect(summary.totalItems).toBe(checklist.items.length);

    expect(() => exportPrivateChecklistSummary(null)).toThrow();
  });

  it('detects and redacts sensitive PII and evaluates source freshness accurately', () => {
    expect(containsSensitivePII('student@example.edu')).toBe(true);
    expect(containsSensitivePII('ABCDE1234F')).toBe(true);
    expect(containsSensitivePII('Hostel wing B at 21:30')).toBe(false);
    expect(redactSensitiveText(null)).toBe('');

    const refDate = new Date('2026-12-27T00:00:00Z');
    expect(evaluateSourceFreshness('2026-12-27', refDate)).toEqual({
      state: 'fresh',
      ageDays: 0,
      needsReview: false,
    });
    expect(evaluateSourceFreshness('2026-11-01', refDate).state).toBe('aging');
    expect(evaluateSourceFreshness('2025-01-01', refDate)).toMatchObject({
      state: 'stale',
      needsReview: true,
    });
    expect(evaluateSourceFreshness('2027-01-01', refDate).state).toBe('future-dated');
    expect(evaluateSourceFreshness('invalid-date', refDate).state).toBe('unknown');
    expect(evaluateSourceFreshness('', refDate).state).toBe('unknown');
  });

  it('returns complete guide overview and supports pathway filtering', () => {
    const full = getChildMarriageProhibitionGuideOverview({ referenceDate: new Date('2026-12-27T00:00:00Z') });
    expect(full.metadata.issueNumber).toBe(3298);
    expect(full.responsePathways).toHaveLength(2);
    expect(full.officialSources.every((s) => s.freshness.state === 'fresh')).toBe(true);

    const emergencyOnly = getChildMarriageProhibitionGuideOverview({
      pathway: RESPONSE_PATHWAYS.IMMEDIATE_EMERGENCY,
    });
    expect(emergencyOnly.responsePathways).toHaveLength(1);
    expect(emergencyOnly.responsePathways[0].pathway).toBe(RESPONSE_PATHWAYS.IMMEDIATE_EMERGENCY);
  });

  it('provides district authority lookup functionality', () => {
    const cmpoKarnataka = findDistrictAuthorities('Karnataka', 'Bengaluru Urban');
    expect(cmpoKarnataka.length).toBeGreaterThan(0);
    expect(cmpoKarnataka[0].cmpo).toBeDefined();
    expect(cmpoKarnataka[0].cmpo.name).toContain('Child Marriage Prohibition Officer');

    const cmpoDelhi = findDistrictAuthorities('Delhi (NCT)', 'Central Delhi');
    expect(cmpoDelhi.length).toBeGreaterThan(0);
    expect(cmpoDelhi[0].cmpo).toBeDefined();
    expect(cmpoDelhi[0].cmpo.name).toContain('Child Marriage Prohibition Officer');
  });
});