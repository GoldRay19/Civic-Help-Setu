import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  DEFAULT_REFERENCE_DATE,
  MEDIATION_CENTRES,
  OFFICIAL_SOURCES,
  SOURCE_RECORD_KIND,
  SOURCE_REVIEW_STATES,
  buildPreparationAndConsentSummary,
  createMediationGovernanceEngine,
  evaluateDisputeSuitabilityTriage,
  evaluateRecordFreshness,
  exportMediationGuideBundle,
  hasForbiddenMediationPII,
  migrateMediationDirectoryState,
  rollbackMediationDirectoryState,
  searchAndFilterMediationDirectory,
  validateOfficialMediationUrl,
} from './mediationDirectoryService.js';
import { setCurrentActor } from './accessControl.js';
import {
  INVALID_PROTOCOL_URL,
  INVALID_UNOFFICIAL_URL,
  PII_LEAK_TEXT,
  STALE_JURISDICTION_TRIAGE_INPUT,
  URGENT_CHILD_SAFETY_INPUT,
  URGENT_SAFETY_TRIAGE_INPUT,
  VALID_INSTITUTION_CORRECTION,
  VALID_NEW_CENTRE_LEAD,
  VALID_SAFE_TRIAGE_INPUT,
} from '../data/__fixtures__/mediationDirectoryFixtures.js';

describe('mediationDirectoryService (#4905)', () => {
  beforeEach(() => {
    setCurrentActor(null);
  });

  afterEach(() => {
    setCurrentActor(null);
  });

  it('catalogues official mediation centres, legal-services authorities, and court programmes with official links', () => {
    const res = searchAndFilterMediationDirectory({ jurisdiction: 'All India' });
    expect(res.centres.length).toBeGreaterThanOrEqual(3);
    const types = new Set(MEDIATION_CENTRES.map((c) => c.institutionType));
    expect(types.has('court_connected')).toBe(true);
    expect(types.has('legal_services_authority')).toBe(true);
    expect(types.has('statutory_mediation_cell')).toBe(true);
    expect(types.has('community_mediation')).toBe(true);

    for (const c of res.centres) {
      expect(c.officialSourceUrl.startsWith('https://')).toBe(true);
      expect(c.publishedScope.length).toBeGreaterThan(20);
    }
  });

  it('filters directory by matter category, referral route, accessibility, and verification status', () => {
    const verifiedOnly = searchAndFilterMediationDirectory({
      jurisdiction: 'Delhi',
      matterCategory: 'neighbourhood',
      referralRoute: 'pre_litigation_walk_in',
      accessibilityFeature: 'wheelchair_ramp',
      verificationFilter: 'verified_only',
    });
    expect(verifiedOnly.centres.length).toBeGreaterThan(0);
    expect(verifiedOnly.centres.every((c) => c.freshness.isVerifiedOfficial)).toBe(true);
    expect(verifiedOnly.centres[0].reasons.length).toBeGreaterThan(0);

    const wbCaution = searchAndFilterMediationDirectory({
      jurisdiction: 'West Bengal',
      verificationFilter: 'all_non_rejected',
    });
    const wbDraft = wbCaution.centres.find((c) => c.id === 'mc-wb-slsa-conflicting-draft');
    expect(wbDraft).toBeDefined();
    expect(wbDraft.freshness.requiresCaution).toBe(true);
    expect(wbDraft.freshness.hasConflict).toBe(true);
  });

  it('blocks routine mediation routing and surfaces urgent helplines when safety exclusion triggers exist', () => {
    const dvResult = evaluateDisputeSuitabilityTriage(URGENT_SAFETY_TRIAGE_INPUT);
    expect(dvResult.triageOutcome).toBe('URGENT_SAFETY_EXCLUSION');
    expect(dvResult.routeToRoutineMediation).toBe(false);
    expect(dvResult.routineMediationSuppressed).toBe(true);
    expect(dvResult.matchingCentres).toEqual([]);
    expect(dvResult.triggeredExclusions.length).toBeGreaterThanOrEqual(2);
    expect(dvResult.urgentEscalationChannels.some((ch) => ch.helpline === '181')).toBe(true);
    expect(dvResult.urgentEscalationChannels.some((ch) => ch.helpline === '112')).toBe(true);
    expect(dvResult.decidesLegalRightsOrOutcome).toBe(false);
    expect(dvResult.suitabilityDeterminedBy).toBe('COMPETENT_SERVICE_PROVIDER');

    const childResult = evaluateDisputeSuitabilityTriage(URGENT_CHILD_SAFETY_INPUT);
    expect(childResult.routeToRoutineMediation).toBe(false);
    expect(childResult.routineMediationSuppressed).toBe(true);
    expect(childResult.matchingCentres).toEqual([]);
    expect(childResult.urgentEscalationChannels[0].helpline).toBe('1098');
  });

  it('detects urgent safety keywords in free-text summary and blocks routine mediation', () => {
    const res = evaluateDisputeSuitabilityTriage({
      jurisdiction: 'Delhi',
      matterCategory: 'family_non_violent',
      safetyFlags: [],
      disputeSummary: 'Facing domestic violence and physical assault at home.',
    });
    expect(res.triageOutcome).toBe('URGENT_SAFETY_EXCLUSION');
    expect(res.routeToRoutineMediation).toBe(false);
    expect(res.matchingCentres).toEqual([]);
  });

  it('keeps safe non-urgent triage informational and explicitly leaves suitability to the competent provider', () => {
    const res = evaluateDisputeSuitabilityTriage(VALID_SAFE_TRIAGE_INPUT);
    expect(res.triageOutcome).toBe('INFORMATIONAL_PROVIDER_REVIEW');
    expect(res.routeToRoutineMediation).toBe(true);
    expect(res.routineMediationSuppressed).toBe(false);
    expect(res.decidesLegalRightsOrOutcome).toBe(false);
    expect(res.bindingDecision).toBe(false);
    expect(res.suitabilityDeterminedBy).toBe('COMPETENT_SERVICE_PROVIDER');
    expect(res.providerDeterminationNotice).toContain('determined solely by the competent mediation centre');
    expect(res.matchingCentres.length).toBeGreaterThan(0);

    const staleRes = evaluateDisputeSuitabilityTriage(STALE_JURISDICTION_TRIAGE_INPUT);
    expect(staleRes.hasStaleOrConflictingMatch).toBe(true);
    expect(staleRes.triageOutcome).toBe('STALE_OR_CONFLICTING_SOURCES_CAUTION');
  });

  it('validates official URLs, detects PII, and flags stale/conflicting freshness', () => {
    expect(validateOfficialMediationUrl('https://nalsa.gov.in/').ok).toBe(true);
    expect(validateOfficialMediationUrl('https://dslsa.org/').ok).toBe(true);
    expect(validateOfficialMediationUrl(INVALID_UNOFFICIAL_URL).ok).toBe(false);
    expect(validateOfficialMediationUrl(INVALID_PROTOCOL_URL).ok).toBe(false);

    expect(hasForbiddenMediationPII({ note: PII_LEAK_TEXT })).toBe(true);
    expect(hasForbiddenMediationPII({ note: 'Shared water tank repair dispute' })).toBe(false);

    const staleEval = evaluateRecordFreshness(
      OFFICIAL_SOURCES.find((s) => s.id === 'src-wbslsa-schedule-conflict'),
      DEFAULT_REFERENCE_DATE
    );
    expect(staleEval.isStale).toBe(true);
    expect(staleEval.hasConflict).toBe(true);
    expect(staleEval.requiresCaution).toBe(true);
    expect(staleEval.isVerifiedOfficial).toBe(false);
  });

  it('exports preparation checklist & consent packet without registration and scrubs PII', () => {
    const md = exportMediationGuideBundle({
      format: 'markdown',
      triageInput: VALID_SAFE_TRIAGE_INPUT,
      checkedItemIds: ['prep_timeline', 'prep_documents'],
    });
    expect(md.mimeType).toBe('text/markdown');
    expect(md.content).toContain('VOLUNTARY CONSENT & CONFIDENTIALITY PRINCIPLES');
    expect(md.content).toContain('COMPETENT_SERVICE_PROVIDER');
    expect(md.content).toContain('[READY]');

    const jsonBundle = exportMediationGuideBundle({
      format: 'json',
      triageInput: URGENT_SAFETY_TRIAGE_INPUT,
    });
    const parsed = JSON.parse(jsonBundle.content);
    expect(parsed.registrationRequired).toBe(false);
    expect(parsed.decidesLegalRightsOrOutcome).toBe(false);
    expect(parsed.routineMediationSuppressed).toBe(true);
    expect(parsed.urgentEscalationChannels.length).toBeGreaterThan(0);

    const summary = buildPreparationAndConsentSummary({
      triageInput: {
        ...VALID_SAFE_TRIAGE_INPUT,
        disputeSummary: 'Issue with party 9876543210 on boundary wall',
      },
    });
    expect(summary).toContain('[REDACTED_PHONE]');
  });

  it('manages public institution corrections, unverified leads, duplicate blocking, RBAC moderation, appeals, and audit hash chain', () => {
    const engine = createMediationGovernanceEngine({ enforceClientPermission: true });

    const corr = engine.submitInstitutionCorrection(VALID_INSTITUTION_CORRECTION);
    expect(corr.correction.reviewStatus).toBe(SOURCE_REVIEW_STATES.AWAITING_VERIFICATION);

    expect(() => engine.submitInstitutionCorrection(VALID_INSTITUTION_CORRECTION)).toThrow(
      /identical institution correction/i
    );
    expect(() =>
      engine.submitInstitutionCorrection({
        centreId: 'mc-nalsa-adr-national',
        reportedIssue: PII_LEAK_TEXT,
      })
    ).toThrow(/personal phone/i);

    const lead = engine.submitCentreLead(VALID_NEW_CENTRE_LEAD);
    expect(lead.centre.recordKind).toBe(SOURCE_RECORD_KIND.UNVERIFIED_SUBMISSION);
    expect(lead.centre.reviewStatus).toBe(SOURCE_REVIEW_STATES.AWAITING_VERIFICATION);

    // Citizen cannot moderate or inspect audit log
    setCurrentActor({ id: 'cit-1', role: 'citizen' });
    expect(() =>
      engine.moderateItem(
        { id: 'cit-1', role: 'citizen' },
        { targetKind: 'correction', targetId: corr.correction.id, decision: 'approved', reason: 'Attempted bypass' }
      )
    ).toThrow();
    expect(() => engine.getAuditLog({ id: 'cit-1', role: 'citizen' })).toThrow();

    // Admin cannot approve unresolved conflicting entry
    const admin = { id: 'adm-1', role: 'admin', username: 'ReviewerOne' };
    setCurrentActor(admin);
    expect(() =>
      engine.moderateItem(admin, {
        targetKind: 'centre',
        targetId: 'mc-wb-slsa-conflicting-draft',
        decision: 'approved',
        reason: 'Trying to approve conflict without clearing flag',
      })
    ).toThrow(/unresolved conflict/i);

    // Admin rejects correction -> citizen appeals -> admin approves with corrected fields
    const rejected = engine.moderateItem(admin, {
      targetKind: 'correction',
      targetId: corr.correction.id,
      decision: SOURCE_REVIEW_STATES.REJECTED,
      reason: 'Need updated circular date reference.',
    });
    expect(rejected.item.reviewStatus).toBe(SOURCE_REVIEW_STATES.REJECTED);

    const appealed = engine.appealDecision(
      { id: 'cit-1', role: 'citizen' },
      {
        targetKind: 'correction',
        targetId: corr.correction.id,
        appealReason: 'Circular reference published on UPSLSA portal December 2026.',
      }
    );
    expect(appealed.item.reviewStatus).toBe(SOURCE_REVIEW_STATES.AWAITING_VERIFICATION);

    const approvedLead = engine.moderateItem(admin, {
      targetKind: 'centre',
      targetId: lead.centre.id,
      decision: SOURCE_REVIEW_STATES.APPROVED,
      reason: 'Verified against Pune District Court ADR circular.',
      correctedFields: {
        issueDate: '2026-01-10',
        lastCheckedAt: '2026-12-20',
        missingFields: [],
      },
    });
    expect(approvedLead.item.recordKind).toBe(SOURCE_RECORD_KIND.OFFICIAL_RECORD);

    const audit = engine.getAuditLog(admin);
    expect(audit.length).toBeGreaterThanOrEqual(5);
    expect(audit[0].prevHash).toBe('GENESIS');
    expect(audit[1].prevHash).toBe(audit[0].entryHash);
  });

  it('migrates v0 snapshots to v1 and rolls back safely without data loss', () => {
    const v0 = {
      schemaVersion: 'chs-mediation-directory/v0',
      actorId: 'u-10',
      consentGranted: true,
      triageInput: {
        jurisdiction: 'Delhi',
        matterCategory: 'consumer',
        safetyFlags: [],
      },
      checkedItemIds: ['prep_timeline'],
      privateNotes: 'Bought extended warranty receipt copy.',
    };
    const v1 = migrateMediationDirectoryState(v0);
    expect(v1.schemaVersion).toBe('chs-mediation-directory/v1');
    expect(v1.migratedFrom).toBe('chs-mediation-directory/v0');
    expect(v1.checkedItemIds).toEqual(['prep_timeline']);

    const rolled = rollbackMediationDirectoryState(v1);
    expect(rolled.schemaVersion).toBe('chs-mediation-directory/v0');
    expect(rolled.privateNotes).toBe('Bought extended warranty receipt copy.');
  });
});
