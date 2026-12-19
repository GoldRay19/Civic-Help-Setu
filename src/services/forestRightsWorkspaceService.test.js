import { describe, it, expect } from 'vitest';
import {
  assertWorkspaceAccess,
  checkWorkspaceAccess,
  evaluateEvidenceCompleteness,
  exportWorkspaceJson,
  exportWorkspaceMarkdown,
  ForestRightsWorkspaceStore,
  getStateLanguageHook,
  getVerifiedReferences,
  redactExportBundle,
  safeHttpUrl,
  searchGlossaryTerms,
  validateNoCredentialsOrSensitivePII,
} from './forestRightsWorkspaceService';
import { EVIDENCE_CHECKLISTS, FRA_CLAIM_STAGES } from '../data/forestRightsWorkspaceData';

describe('forestRightsWorkspaceService (#3782)', () => {
  it('provides verified FRA references and claim stages for Gram Sabha, SDLC, DLC, and SLMC', () => {
    const refs = getVerifiedReferences();
    expect(refs.length).toBeGreaterThanOrEqual(4);
    for (const ref of refs) {
      expect(ref.sourceUrl).toMatch(/^https:\/\//);
      expect(ref.verificationStatus).toBe('VERIFIED');
    }
    expect(FRA_CLAIM_STAGES.map((s) => s.id)).toEqual([
      'stage-gram-sabha-frc',
      'stage-sdlc',
      'stage-dlc',
      'stage-slmc',
    ]);
    expect(safeHttpUrl('javascript:alert(1)')).toBeNull();
    expect(safeHttpUrl('https://user:pass@tribal.nic.in')).toBeNull();
  });

  it('provides distinct checklists for IFR, CR, and CFR and evaluates incomplete evidence states accurately', () => {
    expect(EVIDENCE_CHECKLISTS.IFR).not.toEqual(EVIDENCE_CHECKLISTS.CR);
    expect(EVIDENCE_CHECKLISTS.CR).not.toEqual(EVIDENCE_CHECKLISTS.CFR);

    const emptyIfr = evaluateEvidenceCompleteness('IFR', []);
    expect(emptyIfr.state).toBe('EMPTY');
    expect(emptyIfr.educationalOnly).toBe(true);
    expect(emptyIfr.notOfficialSubmission).toBe(true);

    const partialIfr = evaluateEvidenceCompleteness('IFR', ['ifr-public-doc']);
    expect(partialIfr.state).toBe('INCOMPLETE_EVIDENCE');
    expect(partialIfr.missingMandatoryIds).toContain('ifr-gs-resolution');

    // All mandatory items checked -> PREPARATION_COMPLETE across >= 2 Rule 13 categories
    const allMandatoryCfr = EVIDENCE_CHECKLISTS.CFR.filter((i) => i.mandatory).map((i) => i.id);
    const completeCfr = evaluateEvidenceCompleteness('CFR', allMandatoryCfr);
    expect(completeCfr.state).toBe('PREPARATION_COMPLETE');
    expect(completeCfr.categoriesCovered.length).toBeGreaterThanOrEqual(2);

    // Single category only -> flagged incomplete Rule 13 diversity
    const unknownClaim = evaluateEvidenceCompleteness('UNKNOWN', []);
    expect(unknownClaim.state).toBe('UNKNOWN_CLAIM_TYPE');
  });

  it('enforces deny-by-default role-based access control across community and reviewer roles', () => {
    expect(checkWorkspaceAccess('UNKNOWN_ROLE', 'fra.guidance.read').allowed).toBe(false);
    expect(checkWorkspaceAccess('PUBLIC_VISITOR', 'fra.guidance.read').allowed).toBe(true);
    expect(checkWorkspaceAccess('PUBLIC_VISITOR', 'fra.checklist.edit').allowed).toBe(false);
    expect(checkWorkspaceAccess('PUBLIC_VISITOR', 'fra.minutes.draft').allowed).toBe(false);
    expect(checkWorkspaceAccess('PUBLIC_VISITOR', 'fra.records.readPrivate').allowed).toBe(false);

    expect(checkWorkspaceAccess('COMMUNITY_MEMBER', 'fra.checklist.edit').allowed).toBe(true);
    expect(checkWorkspaceAccess('COMMUNITY_MEMBER', 'fra.minutes.draft').allowed).toBe(false);
    expect(checkWorkspaceAccess('FRC_SECRETARY', 'fra.minutes.draft').allowed).toBe(true);
    expect(checkWorkspaceAccess('FRC_SECRETARY', 'fra.minutes.approve').allowed).toBe(false);
    expect(checkWorkspaceAccess('GRAM_SABHA_COORDINATOR', 'fra.minutes.approve').allowed).toBe(true);
    expect(checkWorkspaceAccess('GRAM_SABHA_COORDINATOR', 'fra.audit.read').allowed).toBe(false);
    expect(checkWorkspaceAccess('REVIEWER_ADMIN', 'fra.audit.read').allowed).toBe(true);

    expect(() => assertWorkspaceAccess('PUBLIC_VISITOR', 'fra.tracker.write')).toThrow(/FORBIDDEN/);
  });

  it('never publishes claimant names, maps, or community evidence by default and gates publication on consent', () => {
    const store = new ForestRightsWorkspaceStore();
    const draft = store.createMinutesOrResolution('FRC_SECRETARY', {
      templateId: 'tpl-cfr-cfrmc',
      claimType: 'CFR',
      gramSabhaCode: 'GS-01',
      quorumCount: 30,
      claimantName: 'Birsa Munda Household',
      mapReference: '22.3456, 85.4321 Compartment-4',
      communityEvidenceSummary: 'Sacred grove elder testimony',
      resolutionText: 'Approved Form C draft for discussion.',
    });

    expect(draft.published).toBe(false);
    expect(draft.visibility).toBe('PRIVATE_LOCAL');
    expect(draft.claimantNamesRedacted).toBe(true);
    expect(draft.mapsRedacted).toBe(true);
    expect(draft.communityEvidenceRedacted).toBe(true);

    // Public visitor sees zero unpublished drafts
    expect(store.getMinutesForRole('PUBLIC_VISITOR')).toHaveLength(0);
    expect(store.getTrackerForRole('PUBLIC_VISITOR').restricted).toBe(true);

    // Coordinator approval still keeps record unpublished by default
    const approved = store.approveCommunityResolution('GRAM_SABHA_COORDINATOR', draft.id);
    expect(approved.approvalStatus).toBe('COMMUNITY_APPROVED');
    expect(approved.published).toBe(false);
    expect(store.getMinutesForRole('PUBLIC_VISITOR')).toHaveLength(0);

    // Publishing without recorded consent throws
    expect(() =>
      store.updateRecordConsent('GRAM_SABHA_COORDINATOR', draft.id, {
        communityConsentRecorded: false,
        published: true,
      })
    ).toThrow(/consent/i);

    // Attempting to publish unredacted claimant names or maps throws
    expect(() =>
      store.updateRecordConsent('GRAM_SABHA_COORDINATOR', draft.id, {
        communityConsentRecorded: true,
        published: true,
        claimantNamesRedacted: false,
      })
    ).toThrow(/redacted/i);

    // Publishing with consent & redaction exposes ONLY sanitized summary to Public Visitor
    store.updateRecordConsent('GRAM_SABHA_COORDINATOR', draft.id, {
      communityConsentRecorded: true,
      published: true,
    });
    const publicView = store.getMinutesForRole('PUBLIC_VISITOR');
    expect(publicView).toHaveLength(1);
    expect(publicView[0].claimantName).toBe('[REDACTED-CLAIMANT-NAME]');
    expect(publicView[0].mapReference).toBe('[REDACTED-MAP-COORDINATES]');
    expect(publicView[0].communityEvidenceSummary).toBe('[REDACTED-COMMUNITY-EVIDENCE]');
  });

  it('redacts claimant names, maps, community evidence, and PII in offline Markdown and JSON exports', () => {
    const store = new ForestRightsWorkspaceStore();
    store.createMinutesOrResolution('FRC_SECRETARY', {
      templateId: 'tpl-claim-approval',
      claimType: 'IFR',
      gramSabhaCode: 'GS-09',
      quorumCount: 25,
      claimantName: 'Sita Devi',
      mapReference: '20.1234, 84.5678 Plot-12',
      communityEvidenceSummary: 'Elder statement from hamlet',
      resolutionText: 'Verified near 20.1234, 84.5678',
    });

    const bundle = {
      claimType: 'IFR',
      stateName: 'Odisha',
      checkedIds: ['ifr-public-doc'],
      ...store.snapshot(),
    };

    // Even if COMMUNITY_MEMBER asks for includeSensitiveWithConsent: true, RBAC forces redaction
    const redacted = redactExportBundle(bundle, {
      actorRole: 'COMMUNITY_MEMBER',
      communityConsentGranted: true,
      includeSensitiveWithConsent: true,
    });
    expect(redacted.redactionSummary.claimantNamesRedacted).toBe(true);
    expect(redacted.redactionSummary.mapsRedacted).toBe(true);
    expect(redacted.redactionSummary.communityEvidenceRedacted).toBe(true);
    expect(redacted.minutesAndResolutions[0].claimantName).toBe('[REDACTED-CLAIMANT-NAME]');
    expect(redacted.minutesAndResolutions[0].mapReference).toBe('[REDACTED-MAP-COORDINATES]');
    expect(redacted.minutesAndResolutions[0].communityEvidenceSummary).toBe('[REDACTED-COMMUNITY-EVIDENCE]');
    expect(redacted.minutesAndResolutions[0].resolutionText).toContain('[REDACTED-MAP-COORDINATES]');

    const md = exportWorkspaceMarkdown(bundle, { actorRole: 'FRC_SECRETARY' });
    expect(md).toContain('Educational Preparation Workspace Only');
    expect(md).not.toContain('Sita Devi');
    expect(md).not.toContain('20.1234, 84.5678');

    const json = JSON.parse(exportWorkspaceJson(bundle, { actorRole: 'FRC_SECRETARY' }));
    expect(json.redactionSummary.piiScrubbed).toBe(true);
    expect(json.minutesAndResolutions[0].claimantName).toBe('[REDACTED-CLAIMANT-NAME]');
  });

  it('tracks objections, hearings, and submissions manually while rejecting credentials and sensitive PII', () => {
    const store = new ForestRightsWorkspaceStore();
    const obj = store.addObjection('COMMUNITY_MEMBER', {
      objectionCode: 'OBJ-11',
      objectionSummary: 'Forest compartment boundary overlap note',
      hearingDate: '2026-12-28',
    });
    expect(obj.status).toBe('OPEN');
    store.updateObjectionStatus('FRC_SECRETARY', obj.id, 'HEARD_AT_GRAM_SABHA');
    expect(obj.status).toBe('HEARD_AT_GRAM_SABHA');

    const hearing = store.addHearing('FRC_SECRETARY', {
      body: 'SDLC',
      hearingDate: '2027-01-10',
      summary: 'SDLC petition review',
    });
    expect(hearing.body).toBe('SDLC');

    const sub = store.addDocumentSubmission('FRC_SECRETARY', {
      claimType: 'CFR',
      recipientBody: 'DLC',
      acknowledgementRef: 'DLC-ACK-22',
      status: 'FORWARDED_TO_DLC',
    });
    expect(sub.status).toBe('FORWARDED_TO_DLC');

    expect(() =>
      store.addObjection('COMMUNITY_MEMBER', {
        objectionSummary: 'Call 9876543210 or Aadhaar 1234 5678 9012',
      })
    ).toThrow(/PII/i);

    const piiCheck = validateNoCredentialsOrSensitivePII({ otp: '123456', email: 'test@example.com' });
    expect(piiCheck.safe).toBe(false);
    expect(piiCheck.violations).toContain('FIELD:otp');
    expect(piiCheck.violations).toContain('EMAIL_ADDRESS');

    expect(store.getAccessAuditLog('REVIEWER_ADMIN').length).toBeGreaterThanOrEqual(4);
  });

  it('provides state-language content hooks and source-linked terminology glossary search', () => {
    const odisha = getStateLanguageHook('Odisha');
    expect(odisha.configured).toBe(true);
    expect(odisha.stateLanguageCode).toBe('or');
    expect(odisha.localTerms.gramSabha).toContain('Palli Sabha');

    const unconfigured = getStateLanguageHook('Assam');
    expect(unconfigured.configured).toBe(false);
    expect(unconfigured.verificationStatus).toBe('INCOMPLETE');

    const matches = searchGlossaryTerms('SDLC');
    expect(matches.length).toBeGreaterThanOrEqual(1);
    expect(matches[0].sourceUrl).toMatch(/^https:\/\//);
  });
});
