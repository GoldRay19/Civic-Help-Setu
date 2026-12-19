import { describe, it, expect } from 'vitest';
import {
  AUTHORITY_MODELS,
  CONSENT_STATUS,
  COUNTRY_MODELS,
  DEFAULT_REFERENCE_DATE,
  FRESHNESS_STATUS,
  IMPACT_LEVELS,
  LANGUAGE_MODELS,
  LINK_HEALTH_STATUS,
  REVIEW_QUEUE_STATUS,
  REVIEW_QUEUE_TYPES,
  REVIEWER_STATUSES,
  RULE_CHANGE_TYPES,
  RULE_LAYERS,
  SERVICE_CATEGORIES,
  SHARE_GRANT_STATUS,
  SHARE_SCOPES,
  SOURCE_REGISTRY,
  TRANSLATION_PROVENANCE_STATUS,
  WORKFLOW_STATES,
} from '../data/overseasRuleVerificationData.js';
import {
  OverseasRuleVerificationStore,
  buildPublicShareUrlQueryString,
  buildSafeAuditMetadata,
  computeRuleSnapshotDiff,
  createDefaultConsentModel,
  createShareGrant,
  createUserControlledDataModel,
  detectSourceConflicts,
  evaluateConsentStatus,
  evaluateShareGrantAccess,
  evaluateSourceVerification,
  getSourceVersionTimeline,
  mapRuleDiffToSavedChecklist,
  resolveTranslation,
  revokeShareGrant,
  routeOverseasRuleVerification,
  safeHttpUrl,
  safeRouteOverseasRuleVerification,
  validateAuthorityModel,
  validateConsentModel,
  validateCountryModel,
  validateLanguageModel,
  validateNoCredentialsOrSensitiveData,
  validateSourceModel,
  validateUserControlledDataModel,
  validateWorkflowStateModel,
} from './overseasRuleVerificationService.js';

describe('overseasRuleVerificationService unit tests (#3962)', () => {
  it('validates all typed models (Country, Language, Authority, Source, Consent, UserControlledData, WorkflowState)', () => {
    for (const country of Object.values(COUNTRY_MODELS)) {
      expect(validateCountryModel(country), country.code).toEqual({ valid: true, errors: [] });
    }
    for (const language of Object.values(LANGUAGE_MODELS)) {
      expect(validateLanguageModel(language), language.code).toEqual({ valid: true, errors: [] });
    }
    for (const authority of Object.values(AUTHORITY_MODELS)) {
      expect(validateAuthorityModel(authority), authority.id).toEqual({ valid: true, errors: [] });
    }
    for (const source of Object.values(SOURCE_REGISTRY)) {
      expect(validateSourceModel(source), source.id).toEqual({ valid: true, errors: [] });
    }

    const defaultConsent = createDefaultConsentModel('actor-1');
    expect(defaultConsent.storageConsentGranted).toBe(false);
    expect(defaultConsent.shareOptIn).toBe(false);
    expect(validateConsentModel(defaultConsent).valid).toBe(true);

    const userData = createUserControlledDataModel({
      countryCode: 'AE',
      languageCode: 'hi',
      checklistProgress: { 'chk-passport-validity': true },
      prepNotes: 'Check passport expiry before renewal.',
    });
    expect(validateUserControlledDataModel(userData)).toEqual({ valid: true, errors: [] });

    expect(
      validateWorkflowStateModel({
        state: WORKFLOW_STATES.READY,
        isOnline: true,
        statusBanner: 'Verified baseline ready.',
      })
    ).toEqual({ valid: true, errors: [] });

    expect(safeHttpUrl('javascript:alert(1)')).toBeNull();
    expect(safeHttpUrl('https://user:pass@example.gov.in')).toBeNull();
    expect(safeHttpUrl('https://emigrate.gov.in/')).toBe('https://emigrate.gov.in/');
  });

  it('evaluates consent defaults, active window, expiry, and explicit revocation', () => {
    const def = createDefaultConsentModel();
    expect(evaluateConsentStatus(def, '2026-12-20T00:00:00.000Z').status).toBe(
      CONSENT_STATUS.NOT_GRANTED
    );

    const active = {
      ...def,
      storageConsentGranted: true,
      retentionDays: 7,
      grantedAt: '2026-12-10T00:00:00.000Z',
      expiresAt: '2026-12-17T00:00:00.000Z',
      status: CONSENT_STATUS.ACTIVE,
    };
    expect(evaluateConsentStatus(active, '2026-12-16T23:59:59.000Z').status).toBe(
      CONSENT_STATUS.ACTIVE
    );
    expect(evaluateConsentStatus(active, '2026-12-17T00:00:00.000Z').status).toBe(
      CONSENT_STATUS.EXPIRED
    );

    const revoked = { ...active, revokedAt: '2026-12-12T00:00:00.000Z', status: CONSENT_STATUS.REVOKED };
    expect(evaluateConsentStatus(revoked, '2026-12-13T00:00:00.000Z').status).toBe(
      CONSENT_STATUS.REVOKED
    );
  });

  it('enforces share grant TTL access expiry and immediate revocation', () => {
    const grant = createShareGrant({
      scope: SHARE_SCOPES.RULE_DIFF_SUMMARY,
      ttlHours: 12,
      now: '2026-12-20T00:00:00.000Z',
      grantId: 'shr_test_1',
    });

    expect(evaluateShareGrantAccess(grant, '2026-12-20T11:59:59.000Z')).toEqual({
      allowed: true,
      status: SHARE_GRANT_STATUS.ACTIVE,
    });
    expect(evaluateShareGrantAccess(grant, '2026-12-20T12:00:00.000Z')).toEqual({
      allowed: false,
      status: SHARE_GRANT_STATUS.EXPIRED,
    });

    const [revoked] = revokeShareGrant([grant], 'shr_test_1', '2026-12-20T02:00:00.000Z');
    expect(evaluateShareGrantAccess(revoked, '2026-12-20T03:00:00.000Z')).toEqual({
      allowed: false,
      status: SHARE_GRANT_STATUS.REVOKED,
    });
  });

  it('resolves reviewed, machine-reviewed, and unsupported language fallback chains accurately', () => {
    const sample = {
      en: { title: 'Passport Rule', plainLanguage: 'Check 6 months.', status: TRANSLATION_PROVENANCE_STATUS.REVIEWED },
      hi: { title: 'पासपोर्ट नियम', plainLanguage: '6 महीने जांचें।', status: TRANSLATION_PROVENANCE_STATUS.REVIEWED },
      te: { title: 'పాస్‌పోర్ట్ నియమం', plainLanguage: '6 నెలలు తనిఖీ చేయండి.', status: TRANSLATION_PROVENANCE_STATUS.MACHINE_TRANSLATED_NEEDS_REVIEW },
    };

    const hiRes = resolveTranslation(sample, 'hi', LANGUAGE_MODELS);
    expect(hiRes.isFallback).toBe(false);
    expect(hiRes.translationStatus).toBe(TRANSLATION_PROVENANCE_STATUS.REVIEWED);
    expect(hiRes.disclosureNeeded).toBe(false);

    const teRes = resolveTranslation(sample, 'te', LANGUAGE_MODELS);
    expect(teRes.isFallback).toBe(false);
    expect(teRes.translationStatus).toBe(TRANSLATION_PROVENANCE_STATUS.MACHINE_TRANSLATED_NEEDS_REVIEW);
    expect(teRes.disclosureNeeded).toBe(true);

    const frRes = resolveTranslation(sample, 'fr', LANGUAGE_MODELS);
    expect(frRes.isFallback).toBe(true);
    expect(frRes.resolvedLanguage).toBe('en');
    expect(frRes.translationStatus).toBe(TRANSLATION_PROVENANCE_STATUS.SOURCE_FALLBACK);
    expect(frRes.disclosureNeeded).toBe(true);
  });

  it('computes structured source-version diffs and maps impacts onto checklists', () => {
    const diff = computeRuleSnapshotDiff(
      { a: 'old', b: 'keep', c: 'drop' },
      { a: 'new', b: 'keep', d: 'added' }
    );
    expect(diff.hasChanges).toBe(true);
    expect(diff.summary).toEqual({
      addedCount: 1,
      removedCount: 1,
      modifiedCount: 1,
      unchangedCount: 1,
    });
    expect(diff.added[0].changeType).toBe(RULE_CHANGE_TYPES.ADDED);
    expect(diff.modified[0].changeType).toBe(RULE_CHANGE_TYPES.MODIFIED);
    expect(diff.removed[0].changeType).toBe(RULE_CHANGE_TYPES.REMOVED);

    const aeTimeline = getSourceVersionTimeline('src-ae-mohre-contract', SOURCE_REGISTRY);
    expect(aeTimeline.versionHistory.length).toBe(2);
    expect(aeTimeline.latestDiff.summary.addedCount).toBe(1);
    expect(aeTimeline.latestDiff.summary.modifiedCount).toBe(1);

    const mapped = mapRuleDiffToSavedChecklist(
      [
        { id: 'c1', sourceId: 'src-ae-mohre-contract' },
        { id: 'c2', sourceId: 'src-gb-ukvi-evisa' },
        { id: 'c3', sourceId: 'src-sa-mofa-stale' },
      ],
      SOURCE_REGISTRY,
      { referenceDate: DEFAULT_REFERENCE_DATE }
    );
    expect(mapped[0].impactBadge).toBe('REQUIREMENT_MODIFIED');
    expect(mapped[1].impactBadge).toBe('PENDING_HIGH_IMPACT_REVIEW');
    expect(mapped[2].impactBadge).toBe('VERIFICATION_SUPPRESSED');
  });

  it('suppresses stale, expired, broken-link, conflicting, and pending high-impact sources', () => {
    const freshAe = evaluateSourceVerification(SOURCE_REGISTRY['src-ae-mohre-contract'], {
      referenceDate: DEFAULT_REFERENCE_DATE,
    });
    expect(freshAe.freshnessStatus).toBe(FRESHNESS_STATUS.FRESH);
    expect(freshAe.suppressed).toBe(false);
    expect(freshAe.canExposeActionableGuidance).toBe(true);

    const staleSa = evaluateSourceVerification(SOURCE_REGISTRY['src-sa-mofa-stale'], {
      referenceDate: DEFAULT_REFERENCE_DATE,
    });
    expect(staleSa.freshnessStatus).toBe(FRESHNESS_STATUS.EXPIRED);
    expect(staleSa.suppressed).toBe(true);
    expect(staleSa.suppressionReasons).toContain('EXPIRED');
    expect(staleSa.suppressionReasons).toContain('STALE_OR_BROKEN_LINK');

    const conflictSa = evaluateSourceVerification(SOURCE_REGISTRY['src-sa-qiwa-conflict-a'], {
      referenceDate: DEFAULT_REFERENCE_DATE,
    });
    expect(conflictSa.suppressed).toBe(true);
    expect(conflictSa.suppressionReasons).toContain('CONFLICTING_SOURCES');
    expect(detectSourceConflicts(SOURCE_REGISTRY).length).toBeGreaterThanOrEqual(2);

    const pendingGb = evaluateSourceVerification(SOURCE_REGISTRY['src-gb-ukvi-evisa'], {
      referenceDate: DEFAULT_REFERENCE_DATE,
    });
    expect(pendingGb.suppressed).toBe(true);
    expect(pendingGb.suppressionReasons).toContain('PENDING_HIGH_IMPACT_REVIEW');
  });

  it('routes 3 layers separately and safely handles unsupported countries without fabricating rules', () => {
    const aeRouted = routeOverseasRuleVerification({
      countryCode: 'AE',
      languageCode: 'en',
      serviceCategory: SERVICE_CATEGORIES.WORK_MIGRATION,
    });
    expect(aeRouted.workflowState).toBe(WORKFLOW_STATES.READY);
    expect(aeRouted.layers.indianRules.every((r) => r.layer === RULE_LAYERS.INDIAN_AUTHORITY)).toBe(true);
    expect(
      aeRouted.layers.destinationRules.every((r) => r.layer === RULE_LAYERS.DESTINATION_GOVERNMENT)
    ).toBe(true);
    expect(aeRouted.layers.destinationRules.length).toBeGreaterThan(0);

    const xxRouted = routeOverseasRuleVerification({
      countryCode: 'XX',
      languageCode: 'en',
      serviceCategory: SERVICE_CATEGORIES.WORK_MIGRATION,
    });
    expect(xxRouted.workflowState).toBe(WORKFLOW_STATES.UNSUPPORTED_COUNTRY);
    expect(xxRouted.layers.destinationRules).toEqual([]);
    expect(xxRouted.layers.indianRules.length).toBeGreaterThan(0);

    expect(safeRouteOverseasRuleVerification({ countryCode: 'INVALID' }).workflowState).toBe(
      WORKFLOW_STATES.UNSUPPORTED_COUNTRY
    );
  });

  it('enforces human review for high-impact changes, preserves version history, and performs non-destructive rollback', () => {
    const store = new OverseasRuleVerificationStore();
    const initialHistoryLen = store.getSource('src-ae-mohre-contract').versionHistory.length;

    const proposal = store.submitRuleChangeProposal({
      sourceId: 'src-ae-mohre-contract',
      proposedSnapshot: {
        contractType: 'Updated MOHRE bilingual digital contract',
        feeResponsibility: 'Employer bears statutory fees',
      },
      circularRef: 'UAE-MOHRE-2026-12',
      effectiveDate: '2026-12-20',
      changeSummary: 'Mandate bilingual digital contract verification prior to departure.',
      impactLevel: IMPACT_LEVELS.HIGH,
      submitterRole: 'policy_moderator',
    });

    expect(proposal.requiresHumanReview).toBe(true);
    expect(proposal.source.reviewerStatus).toBe(REVIEWER_STATUSES.PENDING_HUMAN_REVIEW);
    // Historical snapshots untouched until human approval
    expect(proposal.source.versionHistory.length).toBe(initialHistoryLen);

    // Non-reviewer cannot approve
    expect(() =>
      store.reviewQueueDecision({
        reviewId: proposal.queueItem.id,
        decision: REVIEW_QUEUE_STATUS.APPROVED,
        reviewerRole: 'citizen',
        rationale: 'Trying unauthorized approval',
      })
    ).toThrow();

    const approved = store.reviewQueueDecision({
      reviewId: proposal.queueItem.id,
      decision: REVIEW_QUEUE_STATUS.APPROVED,
      reviewerRole: 'consular_reviewer',
      rationale: 'Verified directly against official MOHRE December 2026 circular.',
      reviewedAt: '2026-12-20',
    });

    expect(approved.source.reviewerStatus).toBe(REVIEWER_STATUSES.REVIEWED_APPROVED);
    expect(approved.source.versionHistory.length).toBe(initialHistoryLen + 1);
    expect(approved.source.versionHistory[initialHistoryLen - 1].reviewerStatus).toBe(
      REVIEWER_STATUSES.SUPERSEDED
    );

    // Non-destructive rollback appends a NEW version restoring v1.0.0 without erasing history
    const rolledBack = store.rollbackSourceToHistoricalVersion({
      sourceId: 'src-ae-mohre-contract',
      targetVersion: '1.0.0',
      reviewerRole: 'consular_reviewer',
      circularRef: 'UAE-MOHRE-REVERT-2026-12',
      rationale: 'Superseding circular restored baseline 1.0.0 contract clause.',
      reviewedAt: '2026-12-21',
    });
    expect(rolledBack.versionHistory.length).toBe(initialHistoryLen + 2);
    expect(rolledBack.versionHistory[0].version).toBe('1.0.0');
    expect(rolledBack.versionHistory[rolledBack.versionHistory.length - 1].supersedes).toBe(
      approved.source.version
    );

    // Broken link report sets STALE_LINK immediately and rejects duplicates
    const r1 = store.submitVerificationIssueReport({
      sourceId: 'src-sg-ica-arrival',
      type: REVIEW_QUEUE_TYPES.BROKEN_LINK,
      summary: 'Official portal page returned timeout error during verification check.',
    });
    expect(r1.duplicate).toBe(false);
    expect(r1.source.linkHealth).toBe(LINK_HEALTH_STATUS.STALE_LINK);

    const r2 = store.submitVerificationIssueReport({
      sourceId: 'src-sg-ica-arrival',
      type: REVIEW_QUEUE_TYPES.BROKEN_LINK,
      summary: 'Official portal page returned timeout error during verification check.',
    });
    expect(r2.duplicate).toBe(true);
  });

  it('blocks credentials/PII/ID scans and excludes sensitive details from public URLs and audit logs', () => {
    const blockedSamples = [
      { otp: '123456' },
      { prepNotes: 'My password is MySecret99' },
      { prepNotes: 'Aadhaar 1234 5678 9012' },
      { prepNotes: 'PAN ABCDE1234F' },
      { prepNotes: 'Passport Z1234567' },
      { prepNotes: 'Contact +91 9876543210 or user@example.org' },
      { prepNotes: 'IFSC SBIN0001234' },
      { prepNotes: 'eyJhbGciOiJub25lIn0.eyJzdWIiOiJ0ZXN0In0.dummysig' },
      { documentScan: 'data:image/png;base64,' + 'A'.repeat(40) },
    ];
    for (const sample of blockedSamples) {
      expect(validateNoCredentialsOrSensitiveData(sample).valid).toBe(false);
    }

    const qs = buildPublicShareUrlQueryString({
      country: 'AE',
      lang: 'hi',
      cat: SERVICE_CATEGORIES.WORK_MIGRATION,
      lowBw: '1',
      prepNotes: 'secret note',
      token: 'abc',
      aadhaar: '123456789012',
    });
    expect(qs).toBe('?country=AE&lang=hi&cat=WORK_MIGRATION&lowBw=1');
    expect(qs).not.toContain('secret');
    expect(qs).not.toContain('123456789012');

    const audit = buildSafeAuditMetadata({
      action: 'EXPORT_MD',
      countryCode: 'AE',
      languageCode: 'hi',
      prepNotes: 'private note',
      email: 'user@example.org',
    });
    expect(JSON.stringify(audit)).not.toContain('private note');
    expect(JSON.stringify(audit)).not.toContain('user@example.org');
  });
});
