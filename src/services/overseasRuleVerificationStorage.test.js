import { describe, it, expect, beforeEach } from 'vitest';
import {
  CONSENT_STATUS,
  SERVICE_CATEGORIES,
  SHARE_GRANT_STATUS,
  SHARE_SCOPES,
  WORKFLOW_STATES,
} from '../data/overseasRuleVerificationData.js';
import {
  STORAGE_INVENTORY_ALLOWLIST,
  purgeCitizenStorageOnConsentWithdrawal,
} from './sensitiveStorageGuardService.js';
import {
  buildPrintableVerificationSummary,
  evaluateSourceVerification,
  exportVerificationJson,
  exportVerificationMarkdown,
  routeOverseasRuleVerification,
} from './overseasRuleVerificationService.js';
import {
  OVERSEAS_RULE_VERIFICATION_STORAGE_KEY,
  getOverseasVerificationConsent,
  issueStoredShareGrant,
  loadOverseasVerificationUserData,
  revokeAllOverseasRuleDataAndPurge,
  revokeStoredShareGrant,
  saveOverseasVerificationUserData,
  setOverseasVerificationConsent,
} from './overseasRuleVerificationStorage.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    keys: () => [...map.keys()],
  };
}

describe('overseasRuleVerificationStorage & workflow integration tests (#3962)', () => {
  let storage;

  beforeEach(() => {
    storage = createMemoryStorage();
  });

  it('registers chs_overseas_rule_verification_v1 in STORAGE_INVENTORY_ALLOWLIST with consentRequired=true', () => {
    const entry = STORAGE_INVENTORY_ALLOWLIST[OVERSEAS_RULE_VERIFICATION_STORAGE_KEY];
    expect(entry).toBeTruthy();
    expect(entry.consentRequired).toBe(true);
    expect(entry.storageType).toBe('localStorage');
  });

  it('blocks writes without consent and persists cleanly after opt-in consent', () => {
    const denied = saveOverseasVerificationUserData({
      userData: { countryCode: 'AE', checklistProgress: { 'chk-passport-validity': true } },
      storage,
      actorId: 'citizen-1',
      now: '2026-12-20T00:00:00.000Z',
    });
    expect(denied.saved).toBe(false);
    expect(denied.reason).toBe('CONSENT_REQUIRED');
    expect(storage.getItem(OVERSEAS_RULE_VERIFICATION_STORAGE_KEY)).toBeNull();

    setOverseasVerificationConsent({
      granted: true,
      retentionDays: 7,
      storage,
      actorId: 'citizen-1',
      now: '2026-12-20T00:00:00.000Z',
    });

    const saved = saveOverseasVerificationUserData({
      userData: {
        countryCode: 'DE',
        languageCode: 'hi',
        serviceCategory: SERVICE_CATEGORIES.STUDY_EDUCATION,
        checklistProgress: { 'chk-passport-validity': true },
        prepNotes: 'Check APS prerequisite before visa slot.',
      },
      storage,
      actorId: 'citizen-1',
      now: '2026-12-20T01:00:00.000Z',
    });
    expect(saved.saved).toBe(true);

    const loaded = loadOverseasVerificationUserData({
      storage,
      actorId: 'citizen-1',
      now: '2026-12-21T00:00:00.000Z',
    });
    expect(loaded.consent.status).toBe(CONSENT_STATUS.ACTIVE);
    expect(loaded.data.countryCode).toBe('DE');
    expect(loaded.data.prepNotes).toBe('Check APS prerequisite before visa slot.');
  });

  it('auto-expires and purges stored user data past bounded retention window', () => {
    setOverseasVerificationConsent({
      granted: true,
      retentionDays: 7,
      storage,
      actorId: 'citizen-exp',
      now: '2026-12-01T00:00:00.000Z',
    });
    saveOverseasVerificationUserData({
      userData: { prepNotes: 'Temporary note' },
      storage,
      actorId: 'citizen-exp',
      now: '2026-12-01T00:05:00.000Z',
    });

    const expiredLoad = loadOverseasVerificationUserData({
      storage,
      actorId: 'citizen-exp',
      now: '2026-12-08T00:00:00.000Z',
    });
    expect(expiredLoad.expired).toBe(true);
    expect(expiredLoad.consent.status).toBe(CONSENT_STATUS.EXPIRED);
    expect(expiredLoad.data).toBeNull();
    expect(storage.getItem(OVERSEAS_RULE_VERIFICATION_STORAGE_KEY)).toBeNull();
  });

  it('blocks sensitive data writes and supports opt-in revocable share grants + full purge', () => {
    setOverseasVerificationConsent({
      granted: true,
      shareOptIn: false,
      retentionDays: 30,
      storage,
      actorId: 'citizen-share',
      now: '2026-12-20T00:00:00.000Z',
    });

    const leakWrite = saveOverseasVerificationUserData({
      userData: { prepNotes: 'Passport Z1234567 and Aadhaar 1234 5678 9012' },
      storage,
      actorId: 'citizen-share',
      now: '2026-12-20T00:05:00.000Z',
    });
    expect(leakWrite.saved).toBe(false);
    expect(leakWrite.reason).toBe('PROHIBITED_SENSITIVE_DATA');

    // Share grant rejected while shareOptIn is false
    const deniedShare = issueStoredShareGrant({
      scope: SHARE_SCOPES.CHECKLIST_ONLY,
      ttlHours: 24,
      storage,
      actorId: 'citizen-share',
      now: '2026-12-20T00:10:00.000Z',
    });
    expect(deniedShare.issued).toBe(false);
    expect(deniedShare.reason).toBe('SHARE_OPT_IN_REQUIRED');

    setOverseasVerificationConsent({
      granted: true,
      shareOptIn: true,
      retentionDays: 30,
      storage,
      actorId: 'citizen-share',
      now: '2026-12-20T00:15:00.000Z',
    });
    const issued = issueStoredShareGrant({
      scope: SHARE_SCOPES.RULE_DIFF_SUMMARY,
      ttlHours: 24,
      storage,
      actorId: 'citizen-share',
      now: '2026-12-20T00:20:00.000Z',
    });
    expect(issued.issued).toBe(true);
    expect(issued.grant.status).toBe(SHARE_GRANT_STATUS.ACTIVE);

    const revoked = revokeStoredShareGrant({
      grantId: issued.grant.id,
      storage,
      actorId: 'citizen-share',
      now: '2026-12-20T01:00:00.000Z',
    });
    expect(revoked.revoked).toBe(true);
    expect(revoked.data.shareGrants[0].status).toBe(SHARE_GRANT_STATUS.REVOKED);

    // Full withdrawal purge
    const purged = revokeAllOverseasRuleDataAndPurge({
      storage,
      actorId: 'citizen-share',
      now: '2026-12-20T02:00:00.000Z',
    });
    expect(purged.purged).toBe(true);
    expect(storage.getItem(OVERSEAS_RULE_VERIFICATION_STORAGE_KEY)).toBeNull();
    expect(getOverseasVerificationConsent({ storage, actorId: 'citizen-share' }).status).toBe(
      CONSENT_STATUS.NOT_GRANTED
    );

    // Verify integration with sensitiveStorageGuardService global purge
    setOverseasVerificationConsent({
      granted: true,
      storage,
      actorId: 'citizen-share',
      now: '2026-12-20T03:00:00.000Z',
    });
    const purgedKeys = purgeCitizenStorageOnConsentWithdrawal(storage);
    expect(purgedKeys).toContain(OVERSEAS_RULE_VERIFICATION_STORAGE_KEY);
    expect(storage.getItem(OVERSEAS_RULE_VERIFICATION_STORAGE_KEY)).toBeNull();
  });

  it('supports offline freshness evaluation and sanitized Markdown/JSON export workflows', () => {
    const offlineSa = routeOverseasRuleVerification({
      countryCode: 'SA',
      languageCode: 'en',
      serviceCategory: SERVICE_CATEGORIES.CONSULAR_PASSPORT,
      isOnline: false,
      referenceDate: '2026-12-20',
    });
    expect(offlineSa.workflowState).toBe(WORKFLOW_STATES.OFFLINE_CACHED);

    const staleEval = evaluateSourceVerification(
      offlineSa.layers.destinationRules[0]?.sourceCitation && {
        ...offlineSa.layers.destinationRules[0].sourceCitation,
        impactLevel: 'HIGH',
      },
      { referenceDate: '2026-12-20' }
    );
    expect(staleEval.suppressed).toBe(true);

    const summary = buildPrintableVerificationSummary({
      routedResult: offlineSa,
      checklistProgress: { 'chk-passport-validity': true },
      prepNotes: 'Verify Saudi MOFA circular on mofa.gov.sa when online.',
    });
    const md = exportVerificationMarkdown(summary);
    expect(md).toContain('SUPPRESSED');
    expect(md).toContain('https://www.mofa.gov.sa/en/Pages/default.aspx');
    expect(md).toContain('[x]');

    const json = JSON.parse(exportVerificationJson(summary));
    expect(json.countryCode).toBe('SA');
    expect(json.sourcesCited.some((s) => s.suppressed)).toBe(true);

    expect(() =>
      buildPrintableVerificationSummary({
        routedResult: offlineSa,
        prepNotes: 'OTP is 459012',
      })
    ).toThrow();
  });
});
