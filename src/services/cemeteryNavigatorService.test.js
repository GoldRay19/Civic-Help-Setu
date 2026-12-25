import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  DEFAULT_REFERENCE_DATE,
  ISSUE_TRACKS,
  SOURCE_REVIEW_STATES,
  buildStructuredCemeterySummary,
  createCemeteryGovernanceEngine,
  createHandoffMilestoneEntry,
  detectCemeteryPII,
  evaluateCemeteryEvidencePrep,
  evaluateSourceFreshness,
  exportCemeteryEvidenceBundle,
  getChecklistForTrack,
  getProcessTrackWithProvenance,
  hasForbiddenCemeteryPII,
  hasForbiddenTitleClaimFields,
  identifyManagingAuthority,
  migrateCemeteryNavigatorState,
  prepareCemeterySummarySharePayload,
  projectPublicRules,
  projectPublicSources,
  redactCemeterySensitiveText,
  rollbackCemeteryNavigatorState,
  searchAndFilterCemeteryNavigator,
} from './cemeteryNavigatorService.js';
import { setCurrentActor } from './accessControl.js';
import {
  FORBIDDEN_TITLE_PAYLOAD,
  PII_DECEASED_LEAK_PAYLOADS,
  UNKNOWN_LOCAL_PROCEDURE_INPUT,
  VALID_PLOT_ENQUIRY_INPUT,
  VALID_PUBLIC_RULE_SUBMISSION,
} from '../data/__fixtures__/cemeteryNavigatorFixtures.js';

describe('cemeteryNavigatorService (#4901)', () => {
  beforeEach(() => setCurrentActor(null));
  afterEach(() => setCurrentActor(null));

  it('identifies likely managing authority and separates underlying land-record custody', () => {
    const delhi = identifyManagingAuthority({
      jurisdiction: 'Delhi',
      settlementArea: 'municipal_corporation',
      cemeteryKind: 'municipal_public_cemetery',
      referenceDate: DEFAULT_REFERENCE_DATE,
    });

    expect(delhi.primaryManagingAuthority.id).toBe('auth-mcd-burial-wing');
    expect(delhi.landRecordCustodian.id).toBe('auth-district-revenue-land');
    expect(delhi.officialConfirmationRequired).toBe(false);
    expect(delhi.claimsOwnership).toBe(false);
    expect(delhi.validatesPlotTitle).toBe(false);
  });

  it('routes unknown jurisdictions, stale/conflicting local rules, and mixed custody to official confirmation', () => {
    const unknownState = identifyManagingAuthority({
      jurisdiction: UNKNOWN_LOCAL_PROCEDURE_INPUT.jurisdiction,
      settlementArea: UNKNOWN_LOCAL_PROCEDURE_INPUT.settlementArea,
      cemeteryKind: UNKNOWN_LOCAL_PROCEDURE_INPUT.cemeteryKind,
      referenceDate: DEFAULT_REFERENCE_DATE,
    });
    expect(unknownState.officialConfirmationRequired).toBe(true);
    expect(unknownState.confidence).toBe('unknown_requires_official_confirmation');
    expect(unknownState.confirmationRoutes.some((r) => r.url.includes('rtionline.gov.in'))).toBe(true);

    const bbmp = identifyManagingAuthority({
      jurisdiction: 'Karnataka',
      settlementArea: 'municipal_corporation',
      cemeteryKind: 'municipal_public_cemetery',
      referenceDate: DEFAULT_REFERENCE_DATE,
    });
    expect(bbmp.freshness.status).toBe('stale');
    expect(bbmp.officialConfirmationRequired).toBe(true);
  });

  it('separates all 4 issue tracks with source-backed steps, review dates, and upload-free checklists', () => {
    expect(ISSUE_TRACKS.map((t) => t.id)).toEqual([
      'plot_record_enquiry',
      'maintenance_complaint',
      'access_concern',
      'fee_dispute',
    ]);

    for (const track of ISSUE_TRACKS) {
      const enriched = getProcessTrackWithProvenance(track.id);
      expect(enriched.claimsOwnership).toBe(false);
      expect(enriched.validatesPlotTitle).toBe(false);
      expect(enriched.reviewDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(enriched.reviewDueDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(enriched.steps.length).toBeGreaterThanOrEqual(4);
      for (const step of enriched.steps) {
        expect(step.sourceUrl).toMatch(/^https:\/\//);
        expect(step.lastReviewedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(step.reviewDueDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      }

      const checklist = getChecklistForTrack(track.id);
      expect(checklist.length).toBeGreaterThan(0);
      expect(checklist.every((item) => item.uploadRequired === false)).toBe(true);
    }

    // Track separation check: plot register checklist item is specific to plot_record_enquiry
    const maintChecklist = getChecklistForTrack('maintenance_complaint').map((i) => i.id);
    expect(maintChecklist).not.toContain('chk-ref-burial-register');
  });

  it('evaluates evidence readiness, handoff milestones, and never requires file uploads', () => {
    const prep = evaluateCemeteryEvidencePrep(VALID_PLOT_ENQUIRY_INPUT, {
      referenceDate: DEFAULT_REFERENCE_DATE,
    });

    expect(prep.requiresFileUploads).toBe(false);
    expect(prep.claimsOwnership).toBe(false);
    expect(prep.validatesPlotTitle).toBe(false);
    expect(prep.piiBlocked).toBe(false);
    expect(prep.checklist.heldCount).toBe(3);
    expect(prep.checklist.totalApplicable).toBe(7);
    expect(prep.handoffTimeline.totalMilestones).toBe(2);
    expect(prep.handoffTimeline.handoffCount).toBe(1);
    expect(prep.handoffTimeline.currentCustodian).toContain('Revenue');

    const bundle = exportCemeteryEvidenceBundle(prep, VALID_PLOT_ENQUIRY_INPUT);
    expect(bundle.markdown).toContain('does not claim land or plot ownership');
    const parsedJson = JSON.parse(bundle.jsonIndex);
    expect(parsedJson.requiresFileUploads).toBe(false);
    expect(parsedJson.claimsOwnership).toBe(false);
    expect(parsedJson.validatesPlotTitle).toBe(false);
  });

  it('blocks family, deceased-person, and personal identifiers plus title-validation claims', () => {
    for (const [label, text] of Object.entries(PII_DECEASED_LEAK_PAYLOADS)) {
      expect(hasForbiddenCemeteryPII(text), label).toBe(true);
      const redacted = redactCemeterySensitiveText(text);
      expect(redacted, label).not.toContain('Ramesh Kumar Sharma');
      expect(redacted, label).not.toContain('9876543210');
      expect(redacted, label).not.toContain('1234 5678 9012');
    }

    expect(detectCemeteryPII({ deceasedName: 'Test' }).hasSensitiveData).toBe(true);
    expect(hasForbiddenTitleClaimFields(FORBIDDEN_TITLE_PAYLOAD)).toBe(true);

    const msRejected = createHandoffMilestoneEntry({
      stageId: 'submitted_to_custodian',
      status: 'pending',
      date: '2026-12-20',
      toAuthority: 'MCD Desk',
      summary: PII_DECEASED_LEAK_PAYLOADS.deceasedName,
    });
    expect(msRejected.ok).toBe(false);
    expect(msRejected.code).toBe('personal_data_rejected');
  });

  it('enforces summary review gate, freshness classification, filtering, and RBAC governance', () => {
    const prep = evaluateCemeteryEvidencePrep(VALID_PLOT_ENQUIRY_INPUT);
    const summaryText = buildStructuredCemeterySummary(prep, VALID_PLOT_ENQUIRY_INPUT);

    expect(prepareCemeterySummarySharePayload({ summaryText, reviewedConfirmed: false }).ok).toBe(false);
    expect(prepareCemeterySummarySharePayload({ summaryText, reviewedConfirmed: true }).ok).toBe(true);

    const staleEval = evaluateSourceFreshness(
      { url: 'https://bbmp.gov.in/', lastReviewedAt: '2026-08-15', reviewDueDate: '2026-11-13' },
      DEFAULT_REFERENCE_DATE
    );
    expect(staleEval.isStale).toBe(true);
    expect(staleEval.officialConfirmationRequired).toBe(true);

    const filtered = searchAndFilterCemeteryNavigator({
      filters: { confirmationOnly: true },
      referenceDate: DEFAULT_REFERENCE_DATE,
    });
    expect(filtered.rules.length).toBeGreaterThan(0);
    expect(filtered.rules.every((r) => r.officialConfirmationRequired)).toBe(true);

    const engine = createCemeteryGovernanceEngine({ enforceClientPermission: true });
    const propRes = engine.submitPublicRuleProposal(VALID_PUBLIC_RULE_SUBMISSION, {
      now: '2026-12-24T10:00:00.000Z',
    });
    expect(propRes.ok).toBe(true);
    expect(propRes.record.reviewStatus).toBe(SOURCE_REVIEW_STATES.AWAITING_VERIFICATION);

    // Duplicate rule submission blocked
    expect(engine.submitPublicRuleProposal(VALID_PUBLIC_RULE_SUBMISSION).status).toBe(409);

    // Citizen cannot moderate
    const citizen = { id: 'c1', role: 'citizen' };
    setCurrentActor(citizen);
    expect(() =>
      engine.moderateItem(citizen, {
        targetKind: 'source',
        targetId: 'src-cem-trust-unconfirmed-notice',
        decision: SOURCE_REVIEW_STATES.APPROVED,
        reason: 'Trying without admin role',
      })
    ).toThrow();

    // Admin cannot approve unresolved conflict / missing fields (409)
    const admin = { id: 'a1', role: 'admin' };
    setCurrentActor(admin);
    const conflictApprove = engine.moderateItem(admin, {
      targetKind: 'source',
      targetId: 'src-cem-bbmp-cemetery-handbook',
      decision: SOURCE_REVIEW_STATES.APPROVED,
      reason: 'Attempting to approve conflicted item',
    });
    expect(conflictApprove.ok).toBe(false);
    expect(conflictApprove.status).toBe(409);

    // Admin can move to needs_correction and audit log is hash-chained
    const validMod = engine.moderateItem(admin, {
      targetKind: 'source',
      targetId: 'src-cem-trust-unconfirmed-notice',
      decision: SOURCE_REVIEW_STATES.NEEDS_CORRECTION,
      reason: 'Awaiting local trust bye-law circular link',
    });
    expect(validMod.ok).toBe(true);
    const audit = engine.getAuditLog(admin);
    expect(audit.ok).toBe(true);
    expect(audit.entries).toHaveLength(1);
    expect(audit.entries[0].prevHash).toBe('GENESIS');

    // Public projections strip private/non-allowlisted fields
    const pubSources = projectPublicSources([{ id: 's1', sourceName: 'Test', deceasedName: 'Hidden' }]);
    expect(pubSources[0].deceasedName).toBeUndefined();
    const pubRules = projectPublicRules([{ id: 'r1', title: 'Test', nextOfKin: 'Hidden' }]);
    expect(pubRules[0].nextOfKin).toBeUndefined();
  });

  it('migrates v0 state to v1 and rolls back safely', () => {
    const v0 = {
      schemaVersion: 'chs-cemetery-navigator/v0',
      consentGranted: true,
      jurisdiction: 'Maharashtra',
      trackId: 'fee_dispute',
      cemeteryZoneLabel: 'Ward 5 Public Cemetery',
    };
    const v1 = migrateCemeteryNavigatorState(v0);
    expect(v1.schemaVersion).toBe('chs-cemetery-navigator/v1');
    expect(v1.trackId).toBe('fee_dispute');
    const back = rollbackCemeteryNavigatorState(v1);
    expect(back.schemaVersion).toBe('chs-cemetery-navigator/v0');
    expect(back.cemeteryZoneLabel).toBe('Ward 5 Public Cemetery');
  });
});
