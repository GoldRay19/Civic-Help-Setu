import { describe, it, expect } from 'vitest';
import {
  STORAGE_INVENTORY_ALLOWLIST,
  purgeCitizenStorageOnConsentWithdrawal,
} from './sensitiveStorageGuardService.js';
import {
  CONSENT_STATUS,
  SERVICE_CATEGORIES,
  SHARE_GRANT_STATUS,
  SHARE_SCOPES,
} from '../data/internationalServicesAccessData.js';
import {
  buildPrintableChecklistSummary,
  evaluateShareGrantAccess,
  exportChecklistJson,
  exportChecklistMarkdown,
  routeInternationalService,
} from './internationalServicesAccessService.js';
import {
  INTERNATIONAL_ACCESS_STORAGE_KEY,
  getInternationalAccessConsent,
  issueStoredShareGrant,
  loadInternationalUserData,
  revokeAllInternationalAccessAndPurge,
  revokeStoredShareGrant,
  saveInternationalUserData,
  setInternationalAccessConsent,
} from './internationalServicesAccessStorage.js';

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, val) => store.set(key, String(val)),
    removeItem: (key) => store.delete(key),
  };
}

describe('internationalServicesAccessStorage (#3963) — Integration Tests', () => {
  it('registers chs_international_access_v1 in STORAGE_INVENTORY_ALLOWLIST with consentRequired=true', () => {
    const entry = STORAGE_INVENTORY_ALLOWLIST[INTERNATIONAL_ACCESS_STORAGE_KEY];
    expect(entry).toBeDefined();
    expect(entry.storageType).toBe('localStorage');
    expect(entry.consentRequired).toBe(true);
  });

  it('blocks offline writes without consent and enforces actor isolation + retention expiry', () => {
    const storage = createMemoryStorage();

    expect(getInternationalAccessConsent({ storage, actorId: 'user-1' }).status).toBe(
      CONSENT_STATUS.NOT_GRANTED
    );

    const blockedSave = saveInternationalUserData(
      { checklistProgress: { 'chk-wm-passport-validity': true } },
      { storage, actorId: 'user-1', now: '2026-12-20T00:00:00.000Z' }
    );
    expect(blockedSave.saved).toBe(false);
    expect(blockedSave.reason).toBe('consent_required');

    // Grant 7-day consent for user-1 and 30-day consent for user-2
    setInternationalAccessConsent({
      granted: true,
      shareOptIn: false,
      retentionDays: 7,
      storage,
      actorId: 'user-1',
      now: '2026-12-20T00:00:00.000Z',
    });
    setInternationalAccessConsent({
      granted: true,
      shareOptIn: true,
      retentionDays: 30,
      storage,
      actorId: 'user-2',
      now: '2026-12-20T00:00:00.000Z',
    });

    const saved1 = saveInternationalUserData(
      {
        countryCode: 'AE',
        languageCode: 'hi',
        checklistProgress: { 'chk-wm-passport-validity': true },
        prepNotes: [{ id: 'n1', text: 'Verify eMigrate RA registration', createdAt: '2026-12-20' }],
      },
      { storage, actorId: 'user-1', now: '2026-12-20T00:00:00.000Z' }
    );
    expect(saved1.saved).toBe(true);

    // Actor isolation
    const loaded2 = loadInternationalUserData({
      storage,
      actorId: 'user-2',
      now: '2026-12-21T00:00:00.000Z',
    });
    expect(loaded2.userData.prepNotes).toEqual([]);

    // Expiry after 7 days auto-purges user-1 while leaving user-2 intact
    const expired1 = loadInternationalUserData({
      storage,
      actorId: 'user-1',
      now: '2026-12-28T01:00:00.000Z',
    });
    expect(expired1.expired).toBe(true);
    expect(expired1.status).toBe(CONSENT_STATUS.EXPIRED);
    expect(expired1.userData).toBeNull();

    const active2 = loadInternationalUserData({
      storage,
      actorId: 'user-2',
      now: '2026-12-28T01:00:00.000Z',
    });
    expect(active2.status).toBe(CONSENT_STATUS.ACTIVE);
  });

  it('integrates opt-in share grants, per-grant revocation, and full consent-withdrawal purge', () => {
    const storage = createMemoryStorage();

    setInternationalAccessConsent({
      granted: true,
      shareOptIn: true,
      retentionDays: 30,
      storage,
      actorId: 'citizen-a',
      now: '2026-12-20T00:00:00.000Z',
    });
    saveInternationalUserData(
      {
        countryCode: 'GB',
        languageCode: 'bn',
        serviceCategory: SERVICE_CATEGORIES.STUDY_EDUCATION,
        checklistProgress: { 'chk-se-apostille': true },
      },
      { storage, actorId: 'citizen-a', now: '2026-12-20T00:00:00.000Z' }
    );

    const grantRes = issueStoredShareGrant({
      label: 'Trusted relative',
      scope: SHARE_SCOPES.CHECKLIST_AND_GLOSSARY,
      ttlHours: 48,
      storage,
      actorId: 'citizen-a',
      now: '2026-12-20T01:00:00.000Z',
    });
    expect(grantRes.created).toBe(true);
    expect(evaluateShareGrantAccess(grantRes.grant, '2026-12-20T05:00:00.000Z').active).toBe(true);

    // Revoke single grant
    const revokeOne = revokeStoredShareGrant({
      grantId: grantRes.grant.grantId,
      storage,
      actorId: 'citizen-a',
      now: '2026-12-20T06:00:00.000Z',
    });
    expect(revokeOne.revoked).toBe(true);
    expect(revokeOne.grants[0].status).toBe(SHARE_GRANT_STATUS.REVOKED);

    // Revoke all & purge
    const purged = revokeAllInternationalAccessAndPurge({
      storage,
      actorId: 'citizen-a',
      now: '2026-12-20T07:00:00.000Z',
    });
    expect(purged.persisted).toBe(true);
    expect(storage.getItem(INTERNATIONAL_ACCESS_STORAGE_KEY)).toBeNull();

    // Global consent withdrawal purge also removes key
    setInternationalAccessConsent({
      granted: true,
      shareOptIn: false,
      retentionDays: 30,
      storage,
      actorId: 'citizen-b',
      now: '2026-12-20T00:00:00.000Z',
    });
    expect(storage.getItem(INTERNATIONAL_ACCESS_STORAGE_KEY)).not.toBeNull();
    const globallyPurged = purgeCitizenStorageOnConsentWithdrawal(storage);
    expect(globallyPurged).toContain(INTERNATIONAL_ACCESS_STORAGE_KEY);
    expect(storage.getItem(INTERNATIONAL_ACCESS_STORAGE_KEY)).toBeNull();
  });

  it('rejects credentials, OTPs, and document scans even after consent, and supports freshness-aware exports', () => {
    const storage = createMemoryStorage();
    setInternationalAccessConsent({
      granted: true,
      shareOptIn: false,
      retentionDays: 30,
      storage,
      actorId: 'citizen-c',
      now: '2026-12-20T00:00:00.000Z',
    });

    const badSave = saveInternationalUserData(
      {
        prepNotes: [{ id: 'bad', text: 'OTP is 123456 and Passport A9988776' }],
      },
      { storage, actorId: 'citizen-c', now: '2026-12-20T00:00:00.000Z' }
    );
    expect(badSave.saved).toBe(false);
    expect(badSave.reason).toContain('prohibited_sensitive_data');

    const routed = routeInternationalService({
      countryCode: 'SA',
      languageCode: 'en',
      serviceCategory: SERVICE_CATEGORIES.WORK_MIGRATION,
      isOnline: false,
    });
    const summary = buildPrintableChecklistSummary({
      routedGuidance: routed,
      checklistProgress: { 'chk-wm-passport-validity': true },
      prepNotes: [{ id: 'ok', text: 'Check Qiwa digital portal directly', createdAt: '2026-12-20' }],
      includeNotes: false,
      now: '2026-12-20T00:00:00.000Z',
    });
    const md = exportChecklistMarkdown(summary);
    const json = exportChecklistJson(summary);

    expect(md).toContain('Informational Guidance Only');
    expect(md).toContain('Status: EXPIRED');
    expect(md).not.toContain('Check Qiwa digital portal directly');
    expect(JSON.parse(json).excludedFromExport).toContain('privateNotes');
  });
});
