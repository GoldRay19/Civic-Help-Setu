import { describe, it, expect } from 'vitest';
import {
  AUTHORITY_MODELS,
  CONSENT_STATUS,
  COUNTRY_MODELS,
  FRESHNESS_STATUS,
  LANGUAGE_MODELS,
  REVIEW_QUEUE_STATUS,
  REVIEW_QUEUE_TYPES,
  RULE_LAYERS,
  SERVICE_CATEGORIES,
  SHARE_GRANT_STATUS,
  SHARE_SCOPES,
  SOURCE_MODELS,
  TRANSLATION_PROVENANCE_STATUS,
  WORKFLOW_STATES,
} from '../data/internationalServicesAccessData.js';
import {
  InternationalServicesReviewStore,
  buildAudioSummaryScript,
  buildPublicShareUrlQueryString,
  buildSafeAuditMetadata,
  createDefaultConsentModel,
  createShareGrant,
  createUserControlledDataModel,
  detectSourceConflicts,
  evaluateConsentStatus,
  evaluateShareGrantAccess,
  evaluateSourceFreshness,
  getSourceVersionHistory,
  resolveTranslation,
  revokeShareGrant,
  routeInternationalService,
  safeHttpUrl,
  safeRouteInternationalService,
  sanitizePublicUrlParams,
  validateAuthorityModel,
  validateConsentModel,
  validateCountryModel,
  validateLanguageModel,
  validateNoCredentialsOrSensitiveData,
  validateSourceModel,
  validateUserControlledDataModel,
  validateWorkflowStateModel,
} from './internationalServicesAccessService.js';

describe('internationalServicesAccessService (#3963) — Unit Tests', () => {
  it('validates all typed models (country, language, authority, source, consent, userData, workflow)', () => {
    for (const country of Object.values(COUNTRY_MODELS)) {
      expect(validateCountryModel(country).valid).toBe(true);
    }
    for (const lang of Object.values(LANGUAGE_MODELS)) {
      expect(validateLanguageModel(lang).valid).toBe(true);
    }
    for (const auth of Object.values(AUTHORITY_MODELS)) {
      expect(validateAuthorityModel(auth).valid).toBe(true);
    }
    for (const source of Object.values(SOURCE_MODELS)) {
      expect(validateSourceModel(source).valid).toBe(true);
    }

    const defaultConsent = createDefaultConsentModel('actor-1');
    expect(validateConsentModel(defaultConsent).valid).toBe(true);

    const userData = createUserControlledDataModel({
      actorScope: 'actor-1',
      countryCode: 'AE',
      languageCode: 'hi',
      serviceCategory: SERVICE_CATEGORIES.WORK_MIGRATION,
      retentionDays: 30,
      now: '2026-12-20T00:00:00.000Z',
    });
    expect(validateUserControlledDataModel(userData).valid).toBe(true);

    const routed = routeInternationalService({ countryCode: 'AE', languageCode: 'hi' });
    expect(validateWorkflowStateModel(routed.workflow).valid).toBe(true);
  });

  it('enforces consent lifecycle: not-granted, active, expired, and revoked', () => {
    const baseConsent = {
      ...createDefaultConsentModel('u1'),
      consentId: 'cns-1',
      storageConsentGranted: true,
      shareOptIn: true,
      retentionDays: 7,
      grantedAt: '2026-12-01T00:00:00.000Z',
      expiresAt: '2026-12-08T00:00:00.000Z',
      status: CONSENT_STATUS.ACTIVE,
    };

    expect(evaluateConsentStatus(baseConsent, '2026-12-05T00:00:00.000Z')).toMatchObject({
      status: CONSENT_STATUS.ACTIVE,
      isStorageActive: true,
      isSharingAllowed: true,
      isExpired: false,
    });

    expect(evaluateConsentStatus(baseConsent, '2026-12-09T00:00:00.000Z')).toMatchObject({
      status: CONSENT_STATUS.EXPIRED,
      isStorageActive: false,
      isSharingAllowed: false,
      isExpired: true,
    });

    expect(
      evaluateConsentStatus(
        { ...baseConsent, revokedAt: '2026-12-03T00:00:00.000Z', status: CONSENT_STATUS.REVOKED },
        '2026-12-04T00:00:00.000Z'
      )
    ).toMatchObject({
      status: CONSENT_STATUS.REVOKED,
      isStorageActive: false,
      isSharingAllowed: false,
    });

    const invalidShareWithoutStorage = validateConsentModel({
      ...createDefaultConsentModel('u1'),
      storageConsentGranted: false,
      shareOptIn: true,
    });
    expect(invalidShareWithoutStorage.valid).toBe(false);
  });

  it('enforces access expiry, minimisation, and immediate revocation on share grants', () => {
    const consent = {
      ...createDefaultConsentModel('u1'),
      storageConsentGranted: true,
      shareOptIn: true,
      grantedAt: '2026-12-20T00:00:00.000Z',
      expiresAt: '2027-01-19T00:00:00.000Z',
      status: CONSENT_STATUS.ACTIVE,
    };
    const userData = createUserControlledDataModel({
      actorScope: 'u1',
      countryCode: 'GB',
      languageCode: 'ta',
      checklistProgress: { 'chk-wm-passport-validity': true },
      prepNotes: [{ id: 'n1', text: 'Private note must not be in share grant' }],
    });

    const blocked = createShareGrant({
      consent: { ...consent, shareOptIn: false },
      userData,
    });
    expect(blocked.created).toBe(false);

    const created = createShareGrant({
      consent,
      userData,
      label: 'Sister checklist review',
      scope: SHARE_SCOPES.CHECKLIST_ONLY,
      ttlHours: 12,
      now: '2026-12-20T00:00:00.000Z',
    });
    expect(created.created).toBe(true);
    expect(created.grant.minimisedSnapshot.completedItemIds).toEqual(['chk-wm-passport-validity']);
    expect(JSON.stringify(created.grant)).not.toContain('Private note must not be in share grant');

    // Active before TTL expiry, expired after 12h
    expect(evaluateShareGrantAccess(created.grant, '2026-12-20T06:00:00.000Z')).toMatchObject({
      active: true,
      status: SHARE_GRANT_STATUS.ACTIVE,
    });
    expect(evaluateShareGrantAccess(created.grant, '2026-12-20T13:00:00.000Z')).toMatchObject({
      active: false,
      status: SHARE_GRANT_STATUS.EXPIRED,
    });

    // Immediate revocation
    const { nextGrants, revokedCount } = revokeShareGrant(
      [created.grant],
      created.grant.grantId,
      '2026-12-20T01:00:00.000Z'
    );
    expect(revokedCount).toBe(1);
    expect(evaluateShareGrantAccess(nextGrants[0], '2026-12-20T02:00:00.000Z')).toMatchObject({
      active: false,
      status: SHARE_GRANT_STATUS.REVOKED,
    });
  });

  it('handles reviewed translations, machine-translated human-review markers, and unsupported language fallback', () => {
    const sampleTranslations = {
      en: {
        title: 'Check ECR Status',
        plainText: 'Verify agent on eMigrate.',
        transliteration: 'Check ECR status',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      hi: {
        title: 'ईसीआर जाँचें',
        plainText: 'ई-माइग्रेट पर जाँचें।',
        transliteration: 'eMigrate par jaanchen',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      te: {
        title: 'ECR తనిఖీ',
        plainText: 'eMigrate లో తనిఖీ చేయండి.',
        transliteration: 'eMigrate lo tanikhi cheyandi',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.MACHINE_TRANSLATED_NEEDS_REVIEW,
      },
    };

    const hiRes = resolveTranslation(sampleTranslations, 'hi');
    expect(hiRes.translationStatus).toBe(TRANSLATION_PROVENANCE_STATUS.REVIEWED);
    expect(hiRes.humanReviewRequired).toBe(false);
    expect(hiRes.fallbackUsed).toBe(false);

    const teRes = resolveTranslation(sampleTranslations, 'te');
    expect(teRes.translationStatus).toBe(
      TRANSLATION_PROVENANCE_STATUS.MACHINE_TRANSLATED_NEEDS_REVIEW
    );
    expect(teRes.humanReviewRequired).toBe(true);
    expect(teRes.canonicalEnglish.plainText).toBe('Verify agent on eMigrate.');

    const frRes = resolveTranslation(sampleTranslations, 'fr');
    expect(frRes.resolvedLanguage).toBe('en');
    expect(frRes.translationStatus).toBe(TRANSLATION_PROVENANCE_STATUS.SOURCE_FALLBACK);
    expect(frRes.fallbackUsed).toBe(true);
    expect(frRes.humanReviewRequired).toBe(true);
  });

  it('monitors source freshness, version history, reviewer notes, and conflicting-source states', () => {
    const freshEval = evaluateSourceFreshness(SOURCE_MODELS['src-in-emigrate-ecr'], {
      referenceDate: '2026-12-20',
    });
    expect(freshEval.freshnessStatus).toBe(FRESHNESS_STATUS.FRESH);
    expect(freshEval.canExposeActionableNumbers).toBe(true);
    expect(freshEval.versionHistory.length).toBeGreaterThan(0);

    const staleEval = evaluateSourceFreshness(SOURCE_MODELS['src-sa-stale-attestation'], {
      referenceDate: '2026-12-20',
    });
    expect(staleEval.isExpired).toBe(true);
    expect(staleEval.isStale).toBe(true);
    expect(staleEval.canExposeActionableNumbers).toBe(false);
    expect(staleEval.humanVerificationRequired).toBe(true);

    const conflicts = detectSourceConflicts(SOURCE_MODELS);
    expect(conflicts.has('src-sa-conflict-contract')).toBe(true);

    const history = getSourceVersionHistory('src-in-emigrate-ecr');
    expect(history.currentVersion).toBe('2026.4');
    expect(history.reviewerNotes).toHaveLength(1);
  });

  it('separates Indian, destination, and third-party rules and handles unknown/conflicting/empty/error states', () => {
    const aeRouted = routeInternationalService({
      countryCode: 'AE',
      languageCode: 'hi',
      serviceCategory: SERVICE_CATEGORIES.WORK_MIGRATION,
    });
    expect(aeRouted.workflow.state).toBe(WORKFLOW_STATES.READY);
    expect(aeRouted.layers[RULE_LAYERS.INDIAN_AUTHORITY].length).toBeGreaterThan(0);
    expect(aeRouted.layers[RULE_LAYERS.DESTINATION_GOVERNMENT].length).toBeGreaterThan(0);
    expect(aeRouted.layers[RULE_LAYERS.THIRD_PARTY_PROVIDER].length).toBeGreaterThan(0);

    const saRouted = routeInternationalService({
      countryCode: 'SA',
      languageCode: 'en',
      serviceCategory: SERVICE_CATEGORIES.WORK_MIGRATION,
    });
    expect(saRouted.workflow.state).toBe(WORKFLOW_STATES.CONFLICTING_SOURCES);
    expect(saRouted.hasConflictingSources).toBe(true);
    expect(saRouted.hasStaleContent).toBe(true);

    const unknownCountry = routeInternationalService({
      countryCode: 'XX',
      languageCode: 'en',
      serviceCategory: SERVICE_CATEGORIES.WORK_MIGRATION,
    });
    expect(unknownCountry.workflow.state).toBe(WORKFLOW_STATES.UNSUPPORTED_COUNTRY);
    expect(unknownCountry.layers[RULE_LAYERS.DESTINATION_GOVERNMENT]).toEqual([]);
    expect(unknownCountry.layers[RULE_LAYERS.INDIAN_AUTHORITY].length).toBeGreaterThan(0);

    const emptyRouted = routeInternationalService({
      countryCode: 'AE',
      languageCode: 'en',
      searchQuery: 'zzznomatch999',
    });
    expect(emptyRouted.workflow.state).toBe(WORKFLOW_STATES.EMPTY);

    const audio = buildAudioSummaryScript({
      country: aeRouted.country,
      languageCode: 'hi',
      rulesByLayer: aeRouted.layers,
      safetyWarnings: aeRouted.safetyWarnings,
      lowBandwidthMode: true,
    });
    expect(audio.fullScript.length).toBeGreaterThan(20);
    expect(audio.estimatedReadSeconds).toBeGreaterThanOrEqual(5);

    const safeErr = safeRouteInternationalService(null);
    expect(safeErr.workflow).toBeDefined();
  });

  it('rejects credentials, OTPs, Aadhaar, PAN, passport numbers, and ID scans, and strips PII from URLs and logs', () => {
    expect(safeHttpUrl('https://passportindia.gov.in')).toBe('https://passportindia.gov.in/');
    expect(safeHttpUrl('javascript:alert(1)')).toBeNull();
    expect(safeHttpUrl('https://user:pass@example.com')).toBeNull();

    const samples = [
      { text: 'OTP is 482910' },
      { text: 'password=mySecretLogin' },
      { text: 'Aadhaar 1234 5678 9012' },
      { text: 'PAN ABCDE1234F' },
      { text: 'Passport A1234567' },
      { text: 'Call 9876543210 or mail test@example.org' },
      { documentScan: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAA' },
    ];
    for (const s of samples) {
      expect(validateNoCredentialsOrSensitiveData(s).safe).toBe(false);
    }

    const cleanParams = sanitizePublicUrlParams({
      country: 'ae',
      lang: 'hi',
      cat: SERVICE_CATEGORIES.WORK_MIGRATION,
      lowBw: true,
      token: 'SECRET_TOKEN',
      note: '9876543210',
    });
    expect(cleanParams).toEqual({
      country: 'AE',
      lang: 'hi',
      cat: SERVICE_CATEGORIES.WORK_MIGRATION,
      lowBw: '1',
    });
    const qs = buildPublicShareUrlQueryString({
      country: 'GB',
      passport: 'Z1234567',
      otp: '999999',
    });
    expect(qs).toBe('country=GB');

    const audit = buildSafeAuditMetadata({
      action: 'EXPORT',
      countryCode: 'DE',
      languageCode: 'bn',
      secretToken: 'should-drop',
    });
    expect(audit.secretToken).toBeUndefined();
  });

  it('supports human review queue deduplication, role gating, and translation approval overlays', () => {
    const store = new InternationalServicesReviewStore();

    const dup = store.submitFlag({
      itemType: REVIEW_QUEUE_TYPES.MACHINE_TRANSLATION_REVIEW,
      targetId: 'rule-in-emigrate-ecr',
      languageCode: 'te',
      summary: 'Duplicate check',
    });
    expect(dup.submitted).toBe(false);
    expect(dup.reason).toBe('duplicate_pending_review_item');

    const unauthorized = store.resolveReviewItem({
      reviewId: 'rev-te-emigrate-01',
      reviewerRole: 'citizen',
      reviewerNote: 'Attempting unauthorized approval',
    });
    expect(unauthorized.resolved).toBe(false);
    expect(unauthorized.reason).toBe('unauthorized_reviewer_role');

    const approved = store.resolveReviewItem({
      reviewId: 'rev-te-emigrate-01',
      decision: REVIEW_QUEUE_STATUS.APPROVED,
      reviewerRole: 'translation_reviewer',
      reviewerNote: 'Verified Telugu terminology against Emigration Act.',
      reviewedTranslation: {
        title: 'eMigrate పోర్టల్‌లో ECR స్థితి తనిఖీ (మానవ సమీక్ష పూర్తయింది)',
        plainText: 'eMigrate లో ఏజెంట్ లైసెన్స్ మరియు PBBY బీమాను తనిఖీ చేయండి.',
        transliteration: 'eMigrate portallo ECR sthithi tanikhi',
      },
    });
    expect(approved.resolved).toBe(true);

    const routed = routeInternationalService({
      countryCode: 'AE',
      languageCode: 'te',
      serviceCategory: SERVICE_CATEGORIES.WORK_MIGRATION,
      store,
    });
    const emigrateRule = routed.layers[RULE_LAYERS.INDIAN_AUTHORITY].find(
      (r) => r.ruleId === 'rule-in-emigrate-ecr'
    );
    expect(emigrateRule.translationProvenance.status).toBe(TRANSLATION_PROVENANCE_STATUS.REVIEWED);
    expect(emigrateRule.title).toContain('మానవ సమీక్ష పూర్తయింది');
  });
});
