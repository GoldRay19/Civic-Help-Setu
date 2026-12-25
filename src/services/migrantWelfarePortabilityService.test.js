import { describe, it, expect } from 'vitest';
import {
  DEFAULT_REFERENCE_DATE,
  ENTITLEMENT_LAYERS,
  RULE_VERIFICATION_STATUS,
  SAMPLE_MIGRANT_FIXTURES,
  SOURCE_REVIEW_DRAFT_STATUS,
  SOURCE_REVIEW_PENDING_STATUS,
  SOURCE_REVIEW_ISSUE_TYPES,
  TRANSFER_MODES,
} from '../data/migrantWelfarePortabilityData.js';
import {
  buildMultilingualDocumentChecklist,
  buildPrintableCaseSummary,
  buildUpdateChecklist,
  compareStatePortability,
  createHandoverEntry,
  createSourceReviewDraft,
  evaluatePortabilityRule,
  exportCaseSummaryJson,
  exportCaseSummaryMarkdown,
  exportSourceReviewDraftsJson,
  safeOfficialPortalUrl,
  summarizeHandoverTracker,
  updateHandoverEntryStatus,
  validateNoCredentialsOrSensitivePII,
} from './migrantWelfarePortabilityService.js';

describe('migrantWelfarePortabilityService (#3779)', () => {
  it('keeps origin/destination districts as context and exposes explicit authority scope without inventing district routes', () => {
    const result = compareStatePortability({
      originState: 'Uttar Pradesh',
      originDistrict: 'Prayagraj',
      destinationState: 'Maharashtra',
      destinationDistrict: 'Pune',
      referenceDate: '2026-12-19',
    });
    expect(result.originDistrict).toBe('Prayagraj');
    expect(result.destinationDistrict).toBe('Pune');
    expect(result.authorityScope.central.level).toBe('CENTRAL');
    expect(result.authorityScope.originState.state).toBe('Uttar Pradesh');
    expect(result.authorityScope.destinationState.state).toBe('Maharashtra');
    expect(result.authorityScope.originDistrict).toMatchObject({
      district: 'Prayagraj',
      authorityName: null,
      status: 'DISTRICT_ROUTE_NOT_VERIFIED',
    });
    expect(result.authorityScope.destinationDistrict.message).toContain('verified here');

    const sensitiveDistrict = compareStatePortability({
      originState: 'Uttar Pradesh',
      originDistrict: '9876543210',
      destinationState: 'Maharashtra',
    });
    expect(sensitiveDistrict.originDistrict).toBe('');
  });

  it('creates deduplicated, private, explicitly unsubmitted source review drafts', () => {
    const draftInput = {
      ruleId: 'central_onorc_ration',
      issueType: SOURCE_REVIEW_ISSUE_TYPES.STALE_SOURCE,
      originState: 'Uttar Pradesh',
      originDistrict: 'Prayagraj',
      destinationState: 'Maharashtra',
      destinationDistrict: 'Pune',
      sourceUrl: 'https://nfsa.gov.in/',
      note: 'Please recheck the current official notice date.',
      id: 'review-1',
      createdAt: '2026-12-19T12:00:00.000Z',
    };
    const created = createSourceReviewDraft(draftInput);
    expect(created.ok).toBe(true);
    expect(created.entry.status).toBe(SOURCE_REVIEW_DRAFT_STATUS);
    expect(created.entry.submitted).toBe(false);
    expect(createSourceReviewDraft(draftInput, [created.entry])).toMatchObject({
      ok: true,
      duplicate: true,
      entry: { id: 'review-1' },
    });
    expect(createSourceReviewDraft({ ...draftInput, sourceUrl: 'https://unofficial.example/' }).ok).toBe(false);
    expect(createSourceReviewDraft({ ...draftInput, issueType: 'unknown' }).ok).toBe(false);
    expect(createSourceReviewDraft({ ...draftInput, note: 'Call me 9876543210' }).ok).toBe(false);

    const exported = JSON.parse(exportSourceReviewDraftsJson([created.entry]));
    expect(exported.containsSubmittedReports).toBe(false);
    expect(exported.drafts[0].status).toBe(SOURCE_REVIEW_DRAFT_STATUS);
    expect(exported.notice).toContain('No report was submitted to an authority');
    const submitted = JSON.parse(exportSourceReviewDraftsJson([{ ...created.entry, submitted: true }]));
    expect(submitted.containsSubmittedReports).toBe(true);
    expect(submitted.drafts[0].status).toBe(SOURCE_REVIEW_PENDING_STATUS);
  });

  it('models central, origin-state, and destination-state entitlements separately with sources, verified dates, and caveats', () => {
    const result = compareStatePortability({
      originState: 'Uttar Pradesh',
      destinationState: 'Maharashtra',
      referenceDate: DEFAULT_REFERENCE_DATE,
    });

    expect(result.hasMissingData).toBe(false);
    expect(result.centralRules.length).toBeGreaterThanOrEqual(4);
    expect(result.originRules.length).toBeGreaterThanOrEqual(3);
    expect(result.destinationRules.length).toBeGreaterThanOrEqual(3);

    expect(result.centralRules.every((r) => r.layer === ENTITLEMENT_LAYERS.CENTRAL)).toBe(true);
    expect(result.originRules.every((r) => r.layer === ENTITLEMENT_LAYERS.ORIGIN_STATE)).toBe(true);
    expect(result.destinationRules.every((r) => r.layer === ENTITLEMENT_LAYERS.DESTINATION_STATE)).toBe(
      true
    );

    const allRules = [...result.centralRules, ...result.originRules, ...result.destinationRules];
    for (const rule of allRules) {
      expect(rule.sourceName).toBeTruthy();
      expect(rule.sourceUrl).toMatch(/^https:\/\//);
      expect(rule.lastVerifiedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(Array.isArray(rule.caveats)).toBe(true);
      expect(rule.caveats.length).toBeGreaterThan(0);
      expect(typeof rule.requiresReRegistration).toBe('boolean');
      expect(rule.reRegistrationExplanation).toBeTruthy();
    }

    // Worker board must explicitly explain re-registration rather than auto-transfer
    const mhBoard = result.destinationRules.find((r) => r.id === 'dest_worker_board_maharashtra');
    expect(mhBoard.requiresReRegistration).toBe(true);
    expect(mhBoard.transferMode).toBe(TRANSFER_MODES.REQUIRES_REREGISTRATION);
    expect(mhBoard.reRegistrationExplanation).toMatch(/do NOT auto-transfer/i);
  });

  it('handles changed state transitions cleanly between destination corridors', () => {
    const mhResult = compareStatePortability({
      originState: 'Bihar',
      destinationState: 'Maharashtra',
    });
    const dlResult = compareStatePortability({
      originState: 'Bihar',
      destinationState: 'Delhi',
    });

    expect(
      mhResult.destinationRules.some((r) => r.id === 'dest_worker_board_maharashtra')
    ).toBe(true);
    expect(dlResult.destinationRules.some((r) => r.id === 'dest_worker_board_delhi')).toBe(true);
    expect(
      dlResult.destinationRules.some((r) => r.id === 'dest_worker_board_maharashtra')
    ).toBe(false);
    expect(dlResult.destinationProfile.portals.worker_board.portalUrl).toBe(
      'https://labour.delhi.gov.in/'
    );
  });

  it('flags missing origin/destination states and unmapped states for human verification', () => {
    const missingBoth = compareStatePortability({
      originState: '',
      destinationState: '',
    });
    expect(missingBoth.hasMissingData).toBe(true);
    expect(missingBoth.requiresHumanVerification).toBe(true);
    expect(missingBoth.missingDataWarnings.map((w) => w.code)).toEqual([
      'MISSING_ORIGIN_STATE',
      'MISSING_DESTINATION_STATE',
    ]);

    const unmappedDest = compareStatePortability({
      originState: 'Bihar',
      destinationState: 'Sikkim',
    });
    expect(unmappedDest.hasMissingData).toBe(true);
    expect(unmappedDest.requiresHumanVerification).toBe(true);
    expect(unmappedDest.missingDataWarnings.some((w) => w.code === 'UNMAPPED_DESTINATION_STATE')).toBe(
      true
    );
    expect(
      unmappedDest.destinationRules.every(
        (r) => r.requiresHumanVerification && r.evaluatedStatus === RULE_VERIFICATION_STATUS.UNKNOWN
      )
    ).toBe(true);
  });

  it('flags expired sources (> 90 days), missing metadata, and conflicting rules for human verification', () => {
    const expired = evaluatePortabilityRule(
      {
        id: 'old_rule',
        layer: ENTITLEMENT_LAYERS.DESTINATION_STATE,
        category: 'worker_board',
        title: 'Old Circular',
        transferMode: TRANSFER_MODES.REQUIRES_REREGISTRATION,
        requiresReRegistration: true,
        reRegistrationExplanation: 'Confirm with Labour Officer.',
        sourceName: 'State Labour Dept',
        sourceUrl: 'https://labour.gov.in/',
        lastVerifiedAt: '2026-06-01',
        verificationStatus: RULE_VERIFICATION_STATUS.VERIFIED,
        caveats: ['Check current year circular.'],
      },
      { referenceDate: '2026-12-19' }
    );
    expect(expired.evaluatedStatus).toBe(RULE_VERIFICATION_STATUS.EXPIRED_SOURCE);
    expect(expired.isVerified).toBe(false);
    expect(expired.requiresHumanVerification).toBe(true);
    expect(expired.flagReasons).toContain('EXPIRED_SOURCE_OVER_90_DAYS');

    const missingMeta = evaluatePortabilityRule({
      id: 'incomplete_rule',
      title: 'Incomplete',
      sourceUrl: 'https://evil.example.com/fake',
      lastVerifiedAt: '',
      caveats: [],
    });
    expect(missingMeta.evaluatedStatus).toBe(RULE_VERIFICATION_STATUS.MISSING_SOURCE);
    expect(missingMeta.sourceUrl).toBeNull();
    expect(missingMeta.requiresHumanVerification).toBe(true);

    const conflictCorridor = compareStatePortability({
      originState: 'Uttar Pradesh',
      destinationState: 'Maharashtra',
    });
    expect(conflictCorridor.stats.conflictingCount).toBeGreaterThanOrEqual(1);
    expect(conflictCorridor.requiresHumanVerification).toBe(true);

    const expiredFixture = SAMPLE_MIGRANT_FIXTURES.find(
      (f) => f.id === 'fixture_odisha_to_rajasthan_expired'
    );
    const expiredCorridor = compareStatePortability({
      originState: expiredFixture.originState,
      destinationState: expiredFixture.destinationState,
      benefitCategory: expiredFixture.benefitCategory,
      referenceDate: expiredFixture.referenceDate,
    });
    expect(expiredCorridor.stats.expiredSourceCount).toBeGreaterThanOrEqual(1);
    expect(expiredCorridor.requiresHumanVerification).toBe(true);
  });

  it('links only to official government portals and rejects unsafe/third-party URLs', () => {
    expect(safeOfficialPortalUrl('https://nfsa.gov.in/')).toBe('https://nfsa.gov.in/');
    expect(safeOfficialPortalUrl('https://nfs.delhigovt.nic.in/')).toBe(
      'https://nfs.delhigovt.nic.in/'
    );
    expect(safeOfficialPortalUrl('https://mahabocw.in/')).toBe('https://mahabocw.in/');
    expect(safeOfficialPortalUrl('http://nfsa.gov.in/')).toBeNull();
    expect(safeOfficialPortalUrl('https://unofficial-portal.com/ration')).toBeNull();
    expect(safeOfficialPortalUrl('javascript:alert(1)')).toBeNull();
    expect(safeOfficialPortalUrl('https://user:pass@nfsa.gov.in/')).toBeNull();
  });

  it('never collects Aadhaar numbers, bank accounts, IFSC codes, OTPs, or passwords', () => {
    expect(
      validateNoCredentialsOrSensitivePII({
        title: 'UPBOCW Claim',
        maskedReferenceId: 'UPBOCW-****-4821',
      }).safe
    ).toBe(true);

    const aadhaarAttempt = createHandoverEntry({
      title: 'Ration update 1234 5678 9012',
      maskedReferenceId: 'REF-1',
    });
    expect(aadhaarAttempt.ok).toBe(false);
    expect(aadhaarAttempt.error).toMatch(/AADHAAR/i);

    const bankAttempt = createHandoverEntry({
      title: 'Pension claim',
      nextAction: 'bank account 1234567890123 IFSC SBIN0001234',
    });
    expect(bankAttempt.ok).toBe(false);
    expect(bankAttempt.error).toMatch(/BANK_ACCOUNT_NUMBER|IFSC_CODE/);

    const keyAttempt = validateNoCredentialsOrSensitivePII({
      ifscCode: 'SBIN0001234',
      aadhaarNumber: '987654321098',
    });
    expect(keyAttempt.safe).toBe(false);
  });

  it('builds grouped checklists, multilingual document checklists, handover summaries, and printable exports', () => {
    const checklist = buildUpdateChecklist({
      benefitCategory: 'ALL',
      checklistProgress: { chk_addr_eshram: true, chk_reg_onorc_test: true },
    });
    expect(checklist.groups.map((g) => g.id)).toEqual(['address', 'registration', 'identity']);
    expect(checklist.completedCount).toBe(2);

    const hiDocs = buildMultilingualDocumentChecklist({
      language: 'hi',
      documentProgress: { doc_ration_card_copy: true },
    });
    const taDocs = buildMultilingualDocumentChecklist({ language: 'ta' });
    expect(hiDocs.readyCount).toBe(1);
    expect(hiDocs.items[0].title).not.toBe(taDocs.items[0].title);

    const created = createHandoverEntry({
      title: 'Pending Bihar BOCW Claim',
      type: 'pending_application',
      category: 'worker_board',
      maskedReferenceId: 'BBOCW-****-101',
      originOffice: 'Labour Superintendent, Patna',
      destinationOffice: 'DBOCWWB, Delhi',
    });
    expect(created.ok).toBe(true);

    const updated = updateHandoverEntryStatus(created.entries, created.entry.id, 'grievance_filed');
    const trackerSummary = summarizeHandoverTracker(updated);
    expect(trackerSummary.total).toBe(1);
    expect(trackerSummary.grievanceCount).toBe(1);

    const comparison = compareStatePortability({
      originState: 'Bihar',
      destinationState: 'Delhi',
    });
    const summary = buildPrintableCaseSummary({
      comparison,
      checklist,
      documents: hiDocs,
      handoverItems: updated,
      language: 'hi',
    });
    const md = exportCaseSummaryMarkdown(summary);
    const json = exportCaseSummaryJson(summary);
    expect(md).toContain('Bihar -> Delhi');
    expect(md).toContain('BBOCW-****-101');
    expect(JSON.parse(json).corridor.originState).toBe('Bihar');
  });
});
