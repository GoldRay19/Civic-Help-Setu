/**
 * @file workflowAndPrivacy.test.js
 * @description Unit tests covering jurisdiction routing, source freshness, edge cases,
 * Section 59(1) appeal math, privacy redaction, public/private isolation, CWE-1236 CSV
 * protection, and local-storage error recovery for Issue #6891.
 */

import { describe, expect, it } from 'vitest';
import {
  CATALOG_AS_OF_DATE,
  SCHEMA_VERSION,
  STORAGE_KEY,
  isValidIsoDate,
  validateGuideInput,
  validateSourceRecord,
} from './schema.js';
import { OFFICIAL_SOURCES, STATE_PROFILES } from './sources.js';
import {
  detectSensitiveData,
  escapeCsvCell,
  getSafeOfficialUrl,
  isAllowedOfficialHttpsUrl,
  maskReferenceId,
  redactSensitiveText,
  toPublicCatalogRecord,
} from './privacy.js';
import {
  clearStoredState,
  cloneDefaultState,
  loadStoredState,
  saveStoredState,
} from './storage.js';
import {
  ALLOWED_STATE_CODES,
  buildCorrectionDraft,
  buildPreparationPacket,
  buildPublicSourcesCsv,
  calculateAppealWindow,
  evaluateSourceFreshness,
  filterSourcesCatalog,
  getApplicableChecklist,
  resolveJurisdictionWorkflow,
  searchStatusExplanations,
} from './workflowEngine.js';

function createMemoryStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
    _dump: () => Object.fromEntries(store.entries()),
  };
}

describe('schema & source catalog integrity (#6891)', () => {
  it('validates every official source record and enforces allowlisted HTTPS URLs', () => {
    expect(OFFICIAL_SOURCES.length).toBeGreaterThanOrEqual(25);
    for (const source of OFFICIAL_SOURCES) {
      expect(validateSourceRecord(source)).toEqual([]);
      if (source.url) {
        expect(isAllowedOfficialHttpsUrl(source.url)).toBe(true);
      }
    }
  });

  it('validates calendar dates strictly and rejects impossible dates', () => {
    expect(isValidIsoDate('2026-11-19')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('19/11/2026')).toBe(false);
  });

  it('validates guided inputs including cross-state destination and rejection date', () => {
    const valid = validateGuideInput(
      {
        track: 'profile_correction_portability',
        stateCode: 'MH',
        moveToDifferentState: true,
        destinationStateCode: 'KA',
        geography: 'urban',
        cardStatus: 'udid_permanent',
        percentageBand: 'band_40_to_79',
        rejectionDate: '',
      },
      ALLOWED_STATE_CODES
    );
    expect(valid.valid).toBe(true);

    const invalid = validateGuideInput(
      {
        track: 'invalid_track',
        stateCode: 'ZZ',
        moveToDifferentState: true,
        destinationStateCode: '',
        geography: 'mars',
        cardStatus: 'bad',
        percentageBand: 'bad',
        rejectionDate: '2026-02-31',
      },
      ALLOWED_STATE_CODES
    );
    expect(invalid.valid).toBe(false);
    expect(Object.keys(invalid.errors)).toEqual(
      expect.arrayContaining([
        'track',
        'stateCode',
        'destinationStateCode',
        'geography',
        'cardStatus',
        'percentageBand',
        'rejectionDate',
      ])
    );
  });
});

describe('source freshness & edge cases (#6891)', () => {
  it('flags conflicting, outdated, unavailable, unverified, stale, missing, and future dates', () => {
    const so6289 = OFFICIAL_SOURCES.find((s) => s.id === 'src-so-6289-2026');
    expect(evaluateSourceFreshness(so6289, CATALOG_AS_OF_DATE).freshnessState).toBe('conflicting');

    const so1338 = OFFICIAL_SOURCES.find((s) => s.id === 'src-so-1338-2024-legacy');
    expect(evaluateSourceFreshness(so1338, CATALOG_AS_OF_DATE).freshnessState).toBe('outdated');

    const bihar = OFFICIAL_SOURCES.find((s) => s.id === 'src-state-bi');
    const biFresh = evaluateSourceFreshness(bihar, CATALOG_AS_OF_DATE);
    expect(biFresh.freshnessState).toBe('unverified');
    expect(biFresh.hasSafeUrl).toBe(false);

    const mp = OFFICIAL_SOURCES.find((s) => s.id === 'src-state-mp');
    const mpFresh = evaluateSourceFreshness(mp, CATALOG_AS_OF_DATE);
    expect(mpFresh.freshnessState).toBe('unavailable');
    expect(mpFresh.hasSafeUrl).toBe(false);

    const up = OFFICIAL_SOURCES.find((s) => s.id === 'src-state-up');
    const upFresh = evaluateSourceFreshness(up, CATALOG_AS_OF_DATE);
    expect(upFresh.freshnessState).toBe('conflicting');
    expect(upFresh.isStale).toBe(true);
    expect(upFresh.ageDays).toBeGreaterThan(120);

    const missingDate = evaluateSourceFreshness(
      { ...so6289, verificationStatus: 'verified', lastVerifiedDate: null },
      CATALOG_AS_OF_DATE
    );
    expect(missingDate.freshnessState).toBe('missing_date');

    const futureDate = evaluateSourceFreshness(
      { ...so6289, verificationStatus: 'verified', lastVerifiedDate: '2027-02-01' },
      CATALOG_AS_OF_DATE
    );
    expect(futureDate.freshnessState).toBe('future_date');
  });

  it('filters catalog accurately including needs_attention and empty matches', () => {
    const attention = filterSourcesCatalog(OFFICIAL_SOURCES, {
      status: 'needs_attention',
      asOfDate: CATALOG_AS_OF_DATE,
    });
    expect(attention.some((s) => s.id === 'src-state-up')).toBe(true);
    expect(attention.some((s) => s.id === 'src-state-bi')).toBe(true);
    expect(attention.some((s) => s.id === 'src-so-1338-2024-legacy')).toBe(true);

    const none = filterSourcesCatalog(OFFICIAL_SOURCES, {
      query: 'nonexistent-xyz-portal',
      asOfDate: CATALOG_AS_OF_DATE,
    });
    expect(none).toEqual([]);
  });
});

describe('jurisdiction variations & Section 59(1) calculator (#6891)', () => {
  it('routes urban, rural, and cantonment/UT tiers accurately across State profiles', () => {
    expect(STATE_PROFILES.length).toBeGreaterThanOrEqual(16);

    const ruralKL = resolveJurisdictionWorkflow(
      {
        track: 'pension_social_security',
        stateCode: 'KL',
        moveToDifferentState: false,
        destinationStateCode: 'KL',
        geography: 'rural',
        cardStatus: 'udid_permanent',
        percentageBand: 'band_80_plus',
        isMinor: false,
        rejectionDate: '',
      },
      CATALOG_AS_OF_DATE
    );
    expect(ruralKL.localBodyAuthority).toMatch(/Gram Panchayat/i);
    expect(ruralKL.warnings.some((w) => /nsap\.dord\.gov\.in/i.test(w))).toBe(true);

    const railMove = resolveJurisdictionWorkflow(
      {
        track: 'railway_concession',
        stateCode: 'MH',
        moveToDifferentState: true,
        destinationStateCode: 'UP',
        geography: 'cantonment_or_ut',
        cardStatus: 'udid_temporary_expired',
        percentageBand: 'below_40',
        isMinor: true,
        rejectionDate: '',
      },
      CATALOG_AS_OF_DATE
    );
    expect(railMove.localBodyAuthority).toMatch(/Cantonment/i);
    expect(railMove.warnings.some((w) => /Railways concession/i.test(w))).toBe(true);
    expect(railMove.warnings.some((w) => /Section 58\(3\)/i.test(w))).toBe(true);
    expect(railMove.warnings.some((w) => /Expired temporary/i.test(w))).toBe(true);
    expect(railMove.warnings.some((w) => /Minor applicant/i.test(w))).toBe(true);
    expect(railMove.warnings.some((w) => /Below 40%/i.test(w))).toBe(true);
    expect(railMove.relevantSources.some((s) => s.id === 'src-railways-divyangjan')).toBe(true);
    expect(railMove.relevantSources.some((s) => s.id === 'src-state-up')).toBe(true);
  });

  it('includes minor checklist item only when applicant is under 18', () => {
    const adultList = getApplicableChecklist({ track: 'initial_certification', isMinor: false });
    const minorList = getApplicableChecklist({ track: 'initial_certification', isMinor: true });
    expect(adultList.some((i) => i.id === 'chk-guardian')).toBe(false);
    expect(minorList.some((i) => i.id === 'chk-guardian')).toBe(true);
  });

  it('handles Section 59(1) 90-day appeal window edge cases accurately', () => {
    expect(calculateAppealWindow('', '2026-12-30').status).toBe('none');
    expect(calculateAppealWindow('bad-date', '2026-12-30').status).toBe('invalid');
    expect(calculateAppealWindow('2027-01-10', '2026-12-30').status).toBe('future');
    expect(calculateAppealWindow('2026-08-01', '2026-12-30').status).toBe('expired');
    expect(calculateAppealWindow('2026-10-10', '2026-12-30').status).toBe('urgent');
    expect(calculateAppealWindow('2026-12-01', '2026-12-30').status).toBe('within_window');
  });

  it('returns matching and empty status explanations', () => {
    expect(searchStatusExplanations('Form-VIII').length).toBeGreaterThan(0);
    expect(searchStatusExplanations('zzz-no-match-zzz')).toEqual([]);
  });
});

describe('privacy safeguards, allowlisting & CWE-1236 (#6891)', () => {
  it('detects and redacts sensitive personal, medical, and secret values', () => {
    const sample =
      'Call +91 9876543210, email user@example.com, Aadhaar 2345 6789 0123, UDID: MH12345678901234, ABHA 12-3456-7890-1234, IFSC SBIN0001234, UPI test@oksbi, OTP 987654, <script>alert(1)</script>';
    const detection = detectSensitiveData(sample);
    expect(detection.hasSensitiveData).toBe(true);

    const scrubbed = redactSensitiveText(sample);
    expect(scrubbed).not.toContain('9876543210');
    expect(scrubbed).not.toContain('user@example.com');
    expect(scrubbed).not.toContain('2345 6789 0123');
    expect(scrubbed).not.toContain('MH12345678901234');
    expect(scrubbed).not.toContain('SBIN0001234');
    expect(scrubbed).not.toContain('test@oksbi');
    expect(scrubbed).not.toContain('987654');
    expect(scrubbed).not.toContain('<script>');
  });

  it('masks tracking references to the last 4 characters', () => {
    expect(maskReferenceId('APP-2026-9876')).toBe('****9876');
    expect(maskReferenceId('123')).toBe('****');
    expect(maskReferenceId('')).toBe('');
  });

  it('allows only allowlisted HTTPS official domains and strips query strings', () => {
    expect(isAllowedOfficialHttpsUrl('https://www.swavlambancard.gov.in/')).toBe(true);
    expect(isAllowedOfficialHttpsUrl('http://socialjustice.mp.gov.in/')).toBe(false);
    expect(isAllowedOfficialHttpsUrl('https://www.scdisabilities.com/')).toBe(false);
    expect(isAllowedOfficialHttpsUrl('javascript:alert(1)')).toBe(false);
    expect(getSafeOfficialUrl('https://www.swavlambancard.gov.in/apply?token=secret#frag')).toBe(
      'https://www.swavlambancard.gov.in/apply'
    );
  });

  it('neutralizes CSV formula injection (CWE-1236) and isolates private records', () => {
    expect(escapeCsvCell('=CMD("calc")')).toBe(`"'=CMD(""calc"")"`);
    expect(escapeCsvCell('  +1+1')).toBe("'  +1+1");
    expect(escapeCsvCell('@SUM(A1)')).toBe("'@SUM(A1)");

    expect(
      toPublicCatalogRecord({ ...OFFICIAL_SOURCES[0], isPublicView: false })
    ).toBeNull();
    expect(
      toPublicCatalogRecord({ ...OFFICIAL_SOURCES[0], personalNotes: 'secret note' })
    ).toBeNull();
    expect(
      toPublicCatalogRecord({ ...OFFICIAL_SOURCES[0], url: 'https://evil.example.com/' })
    ).toBeNull();

    const csv = buildPublicSourcesCsv([
      OFFICIAL_SOURCES[0],
      { ...OFFICIAL_SOURCES[1], isUserSubmitted: true },
    ]);
    expect(csv).toContain('src-udid-portal');
    expect(csv).not.toContain('src-depwd');

    // Ensure zero false positives drop real catalog entries, and prose like "OTP delivery" stays allowed
    expect(detectSensitiveData('Live login, OTP delivery, and slot scheduling.').hasSensitiveData).toBe(false);
    expect(detectSensitiveData('password=secretVal1').hasSensitiveData).toBe(true);
    for (const src of OFFICIAL_SOURCES) {
      expect(toPublicCatalogRecord(src)).not.toBeNull();
    }
  });

  it('rejects non-allowlisted URLs in correction drafts and flags private packets', () => {
    const badDraft = buildCorrectionDraft({
      sourceId: 'src-state-bi',
      category: 'broken_link',
      suggestedUrl: 'https://untrusted-lookalike.com/',
      description: 'Found another URL claiming to be Bihar commissioner portal.',
    });
    expect(badDraft.valid).toBe(false);
    expect(badDraft.errors.suggestedUrl).toBeTruthy();

    const goodDraft = buildCorrectionDraft({
      sourceId: 'src-state-up',
      category: 'conflicting_circular',
      suggestedUrl: 'https://cmsdivyangjan.up.gov.in/',
      description: 'Notice lists OTP 112233 and dual portal link.',
    });
    expect(goodDraft.valid).toBe(true);
    expect(goodDraft.draft.isPublicView).toBe(false);
    expect(goodDraft.draft.hadSensitiveData).toBe(true);
    expect(goodDraft.draft.text).not.toContain('112233');

    const state = cloneDefaultState();
    state.form.maskedReference = 'APP-2026-4321';
    state.form.privateNotes = 'Call 9876543210 on Tuesday.';
    const routing = resolveJurisdictionWorkflow(state.form, CATALOG_AS_OF_DATE);
    const packet = buildPreparationPacket(state, routing, CATALOG_AS_OF_DATE);
    expect(packet.isPublicView).toBe(false);
    expect(packet.text).toContain('****4321');
    expect(packet.text).not.toContain('9876543210');
  });
});

describe('memory-only default & resilient storage (#6891)', () => {
  it('stays memory-only until explicit opt-in and strips privateNotes on save', () => {
    const storage = createMemoryStorage();
    const state = cloneDefaultState();
    state.form.privateNotes = 'Private narrative';
    const noConsent = saveStoredState(state, storage);
    expect(noConsent.saved).toBe(false);
    expect(storage.getItem(STORAGE_KEY)).toBeNull();

    state.consentToStoreLocally = true;
    const optedIn = saveStoredState(state, storage);
    expect(optedIn.saved).toBe(true);
    const savedRaw = JSON.parse(storage.getItem(STORAGE_KEY));
    expect(savedRaw.schemaVersion).toBe(SCHEMA_VERSION);
    expect(savedRaw.form.privateNotes).toBe('');

    clearStoredState(storage);
    expect(storage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('recovers gracefully from corrupted JSON, schema mismatch, and quota errors', () => {
    const corrupt = createMemoryStorage({ [STORAGE_KEY]: '{not-valid-json' });
    const loadedCorrupt = loadStoredState(corrupt);
    expect(loadedCorrupt.state.consentToStoreLocally).toBe(false);
    expect(loadedCorrupt.warning).toMatch(/could not be read/i);

    const oldSchema = createMemoryStorage({
      [STORAGE_KEY]: JSON.stringify({ schemaVersion: 99, consentToStoreLocally: true }),
    });
    const loadedOld = loadStoredState(oldSchema);
    expect(loadedOld.warning).toMatch(/incompatible format/i);

    const quotaStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {},
    };
    const state = cloneDefaultState();
    state.consentToStoreLocally = true;
    const res = saveStoredState(state, quotaStorage);
    expect(res.saved).toBe(false);
    expect(res.warning).toMatch(/quota exceeded/i);
  });
});
