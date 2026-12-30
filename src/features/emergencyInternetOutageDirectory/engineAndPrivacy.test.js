import { describe, expect, it } from 'vitest';
import { createDefaultDataset } from './catalog.js';
import {
  buildOfflineContactCard,
  detectOperatorConflicts,
  evaluateAlternativeStatus,
  evaluateNoticeFreshness,
  evaluateSourceFreshness,
  evaluateWifiPointStatus,
  exportPublicSourcesCsv,
  resolveDirectoryView,
  validateCorrectionDraft,
} from './engine.js';
import {
  detectSensitiveContent,
  escapeCsvCell,
  redactForLocalDraft,
  safeOfficialHttpsUrl,
  toPublicSourceRecord,
} from './privacy.js';
import {
  CHANNEL_STATUS_STATES,
  NOTICE_FRESHNESS_STATES,
  STORAGE_KEY,
  WIFI_STATUS_STATES,
  parseIsoTimestampMs,
  validateDirectoryDataset,
  validatePreferences,
} from './schema.js';
import {
  clearPersistedState,
  loadPersistedState,
  savePersistedState,
} from './storage.js';

const REF_DATE = '2026-12-30T12:00:00Z';

function createMemoryStorage(initial = {}, { throwOnGet = false, throwQuotaOnSet = false } = {}) {
  const store = new Map(Object.entries(initial));
  return {
    store,
    getItem(key) {
      if (throwOnGet) throw new Error('SecurityError');
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      if (throwQuotaOnSet) {
        const err = new Error('QuotaExceededError');
        err.name = 'QuotaExceededError';
        throw err;
      }
      store.set(key, value);
    },
    removeItem(key) {
      store.delete(key);
    },
  };
}

describe('schema validation', () => {
  it('parses valid ISO dates/timestamps and rejects impossible calendar dates', () => {
    expect(parseIsoTimestampMs('2026-12-30')).not.toBeNull();
    expect(parseIsoTimestampMs('2026-12-30T08:15:00Z')).not.toBeNull();
    expect(parseIsoTimestampMs('2026-02-30')).toBeNull();
    expect(parseIsoTimestampMs('not-a-date')).toBeNull();
    expect(parseIsoTimestampMs('')).toBeNull();
  });

  it('rejects malformed directory datasets', () => {
    expect(validateDirectoryDataset(null).valid).toBe(false);
    expect(validateDirectoryDataset({ states: [] }).valid).toBe(false);
    expect(validateDirectoryDataset(createDefaultDataset()).valid).toBe(true);
  });

  it('allowlists only non-sensitive preference keys', () => {
    const res = validatePreferences({
      stateCode: 'OD',
      districtId: 'demo-coastal-district',
      includeExamples: true,
      password: 'should-be-dropped',
      privateNotes: 'do-not-store',
    });
    expect(res.valid).toBe(true);
    expect(res.value).toEqual({
      stateCode: 'OD',
      districtId: 'demo-coastal-district',
      includeExamples: true,
    });
    expect('password' in res.value).toBe(false);
  });
});

describe('privacy & official URL allowlisting', () => {
  it('allows vetted HTTPS official domains and blocks HTTP, credentials, javascript:, and unofficial hosts', () => {
    expect(safeOfficialHttpsUrl('https://www.dot.gov.in/')).toBe('https://www.dot.gov.in/');
    expect(safeOfficialHttpsUrl('https://pmwani.cdot.in/')).toBe('https://pmwani.cdot.in/');
    expect(safeOfficialHttpsUrl('http://www.dot.gov.in/')).toBe('');
    expect(safeOfficialHttpsUrl('https://user:pass@www.dot.gov.in/')).toBe('');
    expect(safeOfficialHttpsUrl('javascript:alert(1)')).toBe('');
    expect(safeOfficialHttpsUrl('https://example.com/fake-outage')).toBe('');
  });

  it('detects and redacts account credentials, OTPs, SIM PIN/PUK, private communications, and PII', () => {
    expect(detectSensitiveContent('My wifi password: MySecretPass123').hasSensitive).toBe(true);
    expect(detectSensitiveContent('OTP 482910 arrived late').hasSensitive).toBe(true);
    expect(detectSensitiveContent('SIM PUK=99887766').hasSensitive).toBe(true);
    expect(detectSensitiveContent('SMS body: please send money now').hasSensitive).toBe(true);
    expect(detectSensitiveContent('Call me at +91 9876543210 or test@example.org').hasSensitive).toBe(true);
    expect(detectSensitiveContent('Aadhaar 1234 5678 9012').hasSensitive).toBe(true);
    expect(detectSensitiveContent('Official link returns 404 since yesterday.').hasSensitive).toBe(false);

    const redacted = redactForLocalDraft(
      'password=TopSecret99 OTP 123456 email user@example.org <script>alert(1)</script>'
    );
    expect(redacted).not.toContain('TopSecret99');
    expect(redacted).not.toContain('123456');
    expect(redacted).not.toContain('user@example.org');
    expect(redacted).not.toContain('<script');
  });

  it('neutralizes CSV formula injection (CWE-1236) and blocks private export records', () => {
    expect(escapeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(escapeCsvCell('  +SUM(A1:A2)')).toBe('"\'+SUM(A1:A2)"');
    expect(escapeCsvCell('-1+1')).toBe('"\'-1+1"');
    expect(escapeCsvCell('@IMPORTXML()')).toBe('"\'@IMPORTXML()"');
    expect(escapeCsvCell('Safe value')).toBe('"Safe value"');

    expect(() =>
      toPublicSourceRecord({
        id: 'x',
        title: 'Private',
        isPublicView: false,
        sourceUrl: 'https://www.dot.gov.in/',
      })
    ).toThrow(/Non-public/);

    expect(() =>
      toPublicSourceRecord({
        id: 'y',
        title: 'Bad host',
        isPublicView: true,
        sourceUrl: 'https://unofficial.example/',
      })
    ).toThrow(/allowlist/);
  });
});

describe('outage freshness, operator conflicts, alternatives, and Wi-Fi rules', () => {
  const dataset = createDefaultDataset();

  it('classifies current, aging, stale, missing_timestamp, unavailable, and superseded outage notices', () => {
    expect(
      evaluateNoticeFreshness({ lastVerifiedAt: '2026-12-30T10:00:00Z', reportedStatus: 'active_confirmed' }, REF_DATE).state
    ).toBe(NOTICE_FRESHNESS_STATES.CURRENT);
    expect(
      evaluateNoticeFreshness({ lastVerifiedAt: '2026-12-28T20:00:00Z', reportedStatus: 'active_confirmed' }, REF_DATE).state
    ).toBe(NOTICE_FRESHNESS_STATES.AGING);
    expect(
      evaluateNoticeFreshness({ lastVerifiedAt: '2026-12-20T09:00:00Z', reportedStatus: 'active_confirmed' }, REF_DATE).state
    ).toBe(NOTICE_FRESHNESS_STATES.STALE);
    expect(
      evaluateNoticeFreshness({ lastVerifiedAt: null, reportedStatus: 'partial_disruption' }, REF_DATE).state
    ).toBe(NOTICE_FRESHNESS_STATES.MISSING_TIMESTAMP);
    expect(
      evaluateNoticeFreshness({ sourceStatus: 'unavailable', reportedStatus: 'unavailable' }, REF_DATE).state
    ).toBe(NOTICE_FRESHNESS_STATES.UNAVAILABLE);
    expect(
      evaluateNoticeFreshness({ supersededById: 'newer-1', lastVerifiedAt: '2026-12-30T09:00:00Z' }, REF_DATE).state
    ).toBe(NOTICE_FRESHNESS_STATES.SUPERSEDED);
  });

  it('detects conflicting operator updates in the same district without flagging distinct districts', () => {
    const conflictResult = detectOperatorConflicts(dataset.illustrativeNotices);
    expect(conflictResult.conflicts).toHaveLength(1);
    expect(conflictResult.conflicts[0].districtId).toBe('demo-coastal-district');
    expect(conflictResult.conflictingNoticeIds.has('demo-notice-conflict-a')).toBe(true);
    expect(conflictResult.conflictingNoticeIds.has('demo-notice-conflict-b')).toBe(true);
    expect(conflictResult.conflictingNoticeIds.has('demo-notice-fresh-01')).toBe(false);
  });

  it('never implies alternative communication channels work without fresh confirmation', () => {
    expect(
      evaluateAlternativeStatus({ reportedStatus: 'unconfirmed', lastConfirmedAt: '2026-12-30T10:00:00Z' }, REF_DATE)
    ).toMatchObject({ state: CHANNEL_STATUS_STATES.UNCONFIRMED, isConfirmedWorking: false });
    expect(
      evaluateAlternativeStatus({ reportedStatus: 'confirmed', lastConfirmedAt: null }, REF_DATE)
    ).toMatchObject({ state: CHANNEL_STATUS_STATES.UNCONFIRMED, isConfirmedWorking: false });
    expect(
      evaluateAlternativeStatus({ reportedStatus: 'confirmed', lastConfirmedAt: '2026-12-18T10:00:00Z' }, REF_DATE)
    ).toMatchObject({ state: CHANNEL_STATUS_STATES.STALE_CONFIRMATION, isConfirmedWorking: false });
    expect(
      evaluateAlternativeStatus({ reportedStatus: 'unavailable', lastConfirmedAt: '2026-12-30T10:00:00Z' }, REF_DATE)
    ).toMatchObject({ state: CHANNEL_STATUS_STATES.UNAVAILABLE, isConfirmedWorking: false });
    expect(
      evaluateAlternativeStatus({ reportedStatus: 'confirmed', lastConfirmedAt: '2026-12-29T12:00:00Z' }, REF_DATE)
    ).toMatchObject({ state: CHANNEL_STATUS_STATES.CONFIRMED_CURRENT, isConfirmedWorking: true });
  });

  it('excludes non-authority Wi-Fi hotspots and never marks registry pointers or stale points as active', () => {
    expect(
      evaluateWifiPointStatus({ publishedByAuthority: false, reportedStatus: 'confirmed', lastConfirmedAt: REF_DATE }, REF_DATE)
    ).toMatchObject({ state: WIFI_STATUS_STATES.REJECTED_UNVERIFIED, isConfirmedWorking: false });
    expect(
      evaluateWifiPointStatus({ publishedByAuthority: true, isDirectoryPointerOnly: true, reportedStatus: 'unavailable' }, REF_DATE)
    ).toMatchObject({ state: WIFI_STATUS_STATES.UNAVAILABLE, isConfirmedWorking: false });
    expect(
      evaluateWifiPointStatus({ publishedByAuthority: true, reportedStatus: 'confirmed', lastConfirmedAt: '2026-12-18T08:00:00Z' }, REF_DATE)
    ).toMatchObject({ state: WIFI_STATUS_STATES.STALE_CONFIRMATION, isConfirmedWorking: false });
    expect(
      evaluateWifiPointStatus({ publishedByAuthority: true, reportedStatus: 'confirmed', lastConfirmedAt: '2026-12-30T09:00:00Z', isSyntheticExample: true }, REF_DATE)
    ).toMatchObject({ state: WIFI_STATUS_STATES.CONFIRMED_ACTIVE_RECENT, isConfirmedWorking: false });
  });

  it('marks official source entries accurately including TRAI conflict and missing live district feed', () => {
    const view = resolveDirectoryView(dataset, { includeExamples: false }, REF_DATE);
    expect(view.notices).toHaveLength(0);
    expect(view.metrics.confirmedChannelCount).toBe(0);
    const conflictSource = view.officialSources.find((s) => s.id === 'src-trai-faq-conflict');
    expect(conflictSource.freshness.state).toBe('conflicting');
    const gapSource = view.officialSources.find((s) => s.id === 'src-district-live-feed-gap');
    expect(evaluateSourceFreshness(gapSource, REF_DATE).state).toBe('unavailable');
    for (const src of view.officialSources) {
      if (src.sourceUrl) expect(safeOfficialHttpsUrl(src.sourceUrl)).not.toBe('');
    }
  });
});

describe('offline contact card, CSV export, and correction draft', () => {
  const dataset = createDefaultDataset();

  it('builds a plain-text offline contact card with official contacts, timestamps, and no credentials', () => {
    const view = resolveDirectoryView(dataset, { stateCode: 'OD', includeExamples: true }, REF_DATE);
    const stateProfile = dataset.states.find((s) => s.code === 'OD');
    const card = buildOfflineContactCard({
      stateProfile,
      districtLabel: 'Coastal Sample District (Illustrative)',
      alternativeChannels: view.alternativeChannels,
      wifiPoints: view.wifiPoints,
      referenceDate: REF_DATE,
      includeExamples: true,
    });
    expect(card).toContain('OFFLINE EMERGENCY COMMUNICATION CARD');
    expect(card).toContain('Odisha');
    expect(card).toContain('112');
    expect(card).toContain('1070');
    expect(card).toContain('1077');
    expect(card).toContain('https://www.osdma.org/emergency-contacts/');
    expect(card).toContain('Do NOT write passwords, Wi-Fi keys, OTPs');
    expect(card).not.toContain('demo-alt-unavailable-line');
    expect(card).not.toContain('Unverified Social-Media Hotspot Post');
  });

  it('exports public official sources cleanly as CSV', () => {
    const view = resolveDirectoryView(dataset, {}, REF_DATE);
    const csv = exportPublicSourcesCsv(view.officialSources);
    expect(csv).toContain('"sourceUrl"');
    expect(csv).toContain('https://www.dot.gov.in/');
    expect(csv).toContain('https://sachet.ndma.gov.in/');
  });

  it('blocks credentials/private messages and non-allowlisted URLs in local correction drafts', () => {
    const blocked = validateCorrectionDraft({
      sourceId: 'src-dot-home',
      issueType: 'stale_outage_notice',
      proposedOfficialUrl: 'https://evil.example/notice',
      description: 'My router password: secret123 and OTP 999888 failed',
    });
    expect(blocked.valid).toBe(false);
    expect(blocked.errors.proposedOfficialUrl).toBeTruthy();
    expect(blocked.errors.description).toContain('Blocked sensitive content');

    const ok = validateCorrectionDraft({
      sourceId: 'src-dot-home',
      issueType: 'stale_outage_notice',
      observedDate: '2026-12-30',
      proposedOfficialUrl: 'https://www.dot.gov.in/',
      description: 'The posted advisory appears older than 48 hours and lacks a newer link.',
    });
    expect(ok.valid).toBe(true);
    expect(ok.draft.isPublicView).toBe(false);
    expect(ok.draft.summary).toContain('older than 48 hours');
  });
});

describe('storage adapter', () => {
  it('stays memory-only by default, persists only opt-in preferences, and recovers from errors', () => {
    const storage = createMemoryStorage();
    expect(loadPersistedState(storage).state.consentToStoreLocally).toBe(false);

    const noSave = savePersistedState(
      { consentToStoreLocally: false, preferences: { stateCode: 'OD', districtId: 'ALL', includeExamples: true } },
      storage
    );
    expect(noSave.saved).toBe(false);
    expect(storage.store.has(STORAGE_KEY)).toBe(false);

    const yesSave = savePersistedState(
      { consentToStoreLocally: true, preferences: { stateCode: 'HP', districtId: 'demo-hill-district', includeExamples: true } },
      storage
    );
    expect(yesSave.saved).toBe(true);
    expect(loadPersistedState(storage).state.preferences.stateCode).toBe('HP');

    clearPersistedState(storage);
    expect(storage.store.has(STORAGE_KEY)).toBe(false);

    const corrupt = createMemoryStorage({ [STORAGE_KEY]: '{broken-json' });
    expect(loadPersistedState(corrupt).notice).toContain('could not be read');

    const wrongSchema = createMemoryStorage({
      [STORAGE_KEY]: JSON.stringify({ schemaVersion: 99, consentToStoreLocally: true }),
    });
    expect(loadPersistedState(wrongSchema).notice).toContain('older format');

    const blocked = createMemoryStorage({}, { throwOnGet: true });
    expect(loadPersistedState(blocked).storageAvailable).toBe(false);

    const full = createMemoryStorage({}, { throwQuotaOnSet: true });
    const quotaRes = savePersistedState(
      { consentToStoreLocally: true, preferences: { stateCode: 'OD' } },
      full
    );
    expect(quotaRes.saved).toBe(false);
    expect(quotaRes.notice).toContain('quota exceeded');
  });
});
