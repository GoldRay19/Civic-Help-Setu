import { describe, expect, it } from 'vitest';
import {
  IMMEDIATE_SAFETY_STEPS,
  POST_INCIDENT_STEPS,
  SEPARATION_MATRIX,
  SOURCE_CATALOG,
} from './catalog.js';
import {
  buildCorrectionDraft,
  buildPrintableCardText,
  buildPublicCatalogCsv,
  evaluateSourceFreshness,
  resolveGasLeakGuidance,
} from './navigatorEngine.js';
import {
  escapeCsvCell,
  maskReferenceId,
  redactGasLeakText,
  safeDialableTelHref,
  safeOfficialUrl,
  toPublicSourceExportRow,
} from './privacy.js';
import { SCHEMA_VERSION, STORAGE_KEY, validateLookupInput } from './schema.js';
import {
  clearNavigatorState,
  loadNavigatorState,
  saveNavigatorState,
} from './storage.js';

const REF_DATE = '2026-12-30';

describe('Issue #8034 navigatorEngine & safety invariants', () => {
  it('separates active gas leak emergencies from routine billing complaints', () => {
    const emergency = resolveGasLeakGuidance(
      {
        gasType: 'lpg_cylinder',
        situation: 'active_smell_or_sound',
        jurisdictionId: 'other_india',
      },
      REF_DATE
    );
    expect(emergency.isEmergencyMode).toBe(true);
    expect(emergency.isBillingMode).toBe(false);
    expect(emergency.primaryChannels.map((c) => c.id)).toContain('src-erss-112');
    expect(emergency.primaryChannels.map((c) => c.id)).toContain('src-lpg-1906');
    expect(emergency.primaryChannels.map((c) => c.id)).not.toContain('src-nch-1915');
    expect(emergency.primaryChannels.map((c) => c.id)).not.toContain('src-cpgrams');

    const billing = resolveGasLeakGuidance(
      {
        gasType: 'png_cgd',
        situation: 'routine_billing_or_meter',
        jurisdictionId: 'pune_pimpri_mngl',
      },
      REF_DATE
    );
    expect(billing.isBillingMode).toBe(true);
    expect(billing.primaryChannels.map((c) => c.id)).toContain('src-nch-1915');
    expect(billing.primaryChannels.map((c) => c.id)).toContain('src-cpgrams');
    expect(billing.primaryChannels.map((c) => c.id)).not.toContain('src-erss-112');
    expect(billing.primaryChannels.map((c) => c.id)).not.toContain('src-lpg-1906');
  });

  it('routes jurisdiction-specific authorized CGD operators and flags provider ambiguity', () => {
    const pune = resolveGasLeakGuidance(
      {
        gasType: 'png_cgd',
        situation: 'active_smell_or_sound',
        jurisdictionId: 'pune_pimpri_mngl',
      },
      REF_DATE
    );
    expect(pune.isAmbiguousProvider).toBe(false);
    const mngl = pune.primaryChannels.find((c) => c.id === 'src-mngl-pune');
    expect(mngl).toBeTruthy();
    expect(mngl.telHref).toBe('tel:9011676767');

    const ambiguous = resolveGasLeakGuidance(
      {
        gasType: 'png_cgd',
        situation: 'active_smell_or_sound',
        jurisdictionId: 'ambiguous_border',
      },
      REF_DATE
    );
    expect(ambiguous.isAmbiguousProvider).toBe(true);
    expect(ambiguous.ambiguityReasons.length).toBeGreaterThan(0);
    expect(ambiguous.primaryChannels.map((c) => c.id)).toContain('src-erss-112');
    expect(ambiguous.primaryChannels.map((c) => c.id)).toContain('src-pngrb-directory');
    expect(ambiguous.warningChannels.map((c) => c.id)).toContain('src-unavailable-local-control');

    const atgl = resolveGasLeakGuidance(
      {
        gasType: 'png_cgd',
        situation: 'active_smell_or_sound',
        jurisdictionId: 'multi_state_atgl',
      },
      REF_DATE
    );
    expect(atgl.isAmbiguousProvider).toBe(true);
    const atglEntry = atgl.primaryChannels.find((c) => c.id === 'src-atgl-multi');
    expect(atglEntry.telHref).toBe('');
  });

  it('detects fresh, aging, stale, outdated, and unavailable sources honestly', () => {
    expect(
      evaluateSourceFreshness(
        { category: 'cgd_utility', sourceUrl: 'https://www.mngl.in/', lastVerifiedDate: '2026-12-25', verificationStatus: 'verified' },
        REF_DATE
      ).level
    ).toBe('fresh');

    expect(
      evaluateSourceFreshness(
        { category: 'cgd_utility', sourceUrl: 'https://www.mngl.in/', lastVerifiedDate: '2026-11-01', verificationStatus: 'verified' },
        REF_DATE
      ).level
    ).toBe('aging');

    const staleSnap = SOURCE_CATALOG.find((s) => s.id === 'src-stale-regional-snapshot');
    expect(evaluateSourceFreshness(staleSnap, REF_DATE).level).toBe('outdated');

    const stale95 = evaluateSourceFreshness(
      { category: 'cgd_utility', sourceUrl: 'https://www.mngl.in/', lastVerifiedDate: '2026-09-20', verificationStatus: 'verified' },
      REF_DATE
    );
    expect(stale95.level).toBe('stale');

    const unavailable = SOURCE_CATALOG.find((s) => s.id === 'src-unavailable-local-control');
    expect(evaluateSourceFreshness(unavailable, REF_DATE).level).toBe('unavailable');

    const outdatedWarning = SOURCE_CATALOG.find((s) => s.id === 'src-outdated-ggl-thirdparty');
    expect(evaluateSourceFreshness(outdatedWarning, REF_DATE).level).toBe('outdated');
    expect(safeDialableTelHref(outdatedWarning)).toBe('');
  });

  it('validates lookup inputs safely and falls back to defaults on invalid input', () => {
    const bad = validateLookupInput({
      gasType: 'bogus',
      situation: 'hack',
      jurisdictionId: 'mars',
      searchQuery: 'hello\nworld',
    });
    expect(bad.valid).toBe(false);
    expect(bad.normalized.gasType).toBe('unknown');
    expect(bad.normalized.situation).toBe('active_smell_or_sound');
    expect(bad.normalized.jurisdictionId).toBe('other_india');
    expect(bad.normalized.searchQuery).toBe('hello world');
  });

  it('keeps zero technical repair, inspection, or leak-testing instructions anywhere in guidance', () => {
    const resolved = resolveGasLeakGuidance(
      { gasType: 'unknown', situation: 'active_smell_or_sound', jurisdictionId: 'other_india' },
      REF_DATE
    );
    const combinedText = [
      ...IMMEDIATE_SAFETY_STEPS.map((s) => `${s.text} ${s.plain}`),
      ...POST_INCIDENT_STEPS.map((s) => `${s.title} ${s.detail}`),
      ...SEPARATION_MATRIX.map((r) => `${r.emergency} ${r.billing}`),
      buildPrintableCardText(resolved),
    ]
      .join(' ')
      .toLowerCase();

    const forbiddenPatterns = [
      /soap(?:y)?\s*water/,
      /bubble\s*test/,
      /wrench|spanner/,
      /tighten\s+(?:the\s+)?(?:valve|regulator|nut|pipe)/,
      /replace\s+(?:the\s+)?(?:hose|o-ring|gasket|tube)/,
      /apply\s+(?:sealant|tape|putty)/,
      /relight\s+(?:the\s+)?pilot/,
      /pressure\s*test/,
      /dismantle\s+(?:the\s+)?(?:valve|regulator|stove)/,
    ];
    for (const re of forbiddenPatterns) {
      expect(combinedText).not.toMatch(re);
    }
  });
});

describe('Issue #8034 privacy, export safety, and correction drafts', () => {
  it('enforces credential-free HTTPS allowlisted URLs and safe dialable tel hrefs', () => {
    expect(safeOfficialUrl('https://112.gov.in/path?secret=1#frag')).toBe('https://112.gov.in/path');
    expect(safeOfficialUrl('http://112.gov.in/')).toBe('');
    expect(safeOfficialUrl('https://user:pass@112.gov.in/')).toBe('');
    expect(safeOfficialUrl('https://random-aggregator.example.com/')).toBe('');
    expect(safeOfficialUrl('javascript:alert(1)')).toBe('');

    expect(safeDialableTelHref({ number: '112', isDialable: true, verificationStatus: 'verified' })).toBe('tel:112');
    expect(safeDialableTelHref({ number: '1800-233-3000', isDialable: false, verificationStatus: 'outdated' })).toBe('');
    expect(safeDialableTelHref({ number: '1800-233-3000', isDialable: true, verificationStatus: 'outdated' })).toBe('');
    expect(safeDialableTelHref({ number: '112', isDialable: true, verificationStatus: 'unavailable' })).toBe('');
  });

  it('redacts personal data while preserving trusted public emergency helplines', () => {
    const sample =
      'Call 112 or 1906 or 9011 676767 or 1800-123-6000. My mobile is 9876543210, email test@example.org, consumer id BP99887766, flat no 12B, name: Ravi Kumar, Aadhaar 1234 5678 9012, <script>alert(1)</script>.';
    const res = redactGasLeakText(sample);
    expect(res.sanitized).toContain('112');
    expect(res.sanitized).toContain('1906');
    expect(res.sanitized).toContain('9011 676767');
    expect(res.sanitized).toContain('1800-123-6000');
    expect(res.sanitized).not.toContain('9876543210');
    expect(res.sanitized).not.toContain('test@example.org');
    expect(res.sanitized).not.toContain('BP99887766');
    expect(res.sanitized).not.toContain('1234 5678 9012');
    expect(res.sanitized).not.toContain('Ravi Kumar');
    expect(res.sanitized).not.toContain('<script>');
    expect(res.redactedCount).toBeGreaterThanOrEqual(5);
  });

  it('masks complaint references and guards CSV/public exports against CWE-1236 & leakage', () => {
    expect(maskReferenceId('CMP-2026-98421')).toBe('****8421');
    expect(maskReferenceId('12')).toBe('****');
    expect(maskReferenceId('')).toBe('');

    expect(escapeCsvCell('=cmd|"/C calc"!A0')).toBe('"\'=cmd|""/C calc""!A0"');
    expect(escapeCsvCell('  +SUM(A1:A2)')).toBe('"\'  +SUM(A1:A2)"');

    expect(toPublicSourceExportRow({ id: 'x', isPublicView: false, title: 'Private' })).toBeNull();
    expect(toPublicSourceExportRow({ id: 'x', userSubmitted: true, title: 'User' })).toBeNull();
    expect(toPublicSourceExportRow({ id: 'x', userNote: 'hi', title: 'Note' })).toBeNull();
    expect(
      toPublicSourceExportRow({ id: 'x', title: 'Bad URL', sourceUrl: 'https://evil.example/' })
    ).toBeNull();

    const csv = buildPublicCatalogCsv(SOURCE_CATALOG);
    expect(csv).toContain('https://112.gov.in/');
    expect(csv).toContain('https://www.pmuy.gov.in/');
  });

  it('validates and redacts client-side correction drafts', () => {
    const bad = buildCorrectionDraft({
      sourceId: 'nope',
      category: 'invalid',
      observedDate: '2026-13-45',
      officialUrl: 'http://example.com',
      description: 'short',
    });
    expect(bad.ok).toBe(false);
    expect(Object.keys(bad.errors)).toHaveLength(5);

    const good = buildCorrectionDraft({
      sourceId: 'src-igl-delhi-ncr',
      category: 'wrong_number',
      observedDate: REF_DATE,
      officialUrl: 'https://www.iglonline.net/?tracking=abc',
      description: 'Updated toll-free listed for Noida; call 9876543210 was NOT official.',
    });
    expect(good.ok).toBe(true);
    expect(good.draft.isPublicView).toBe(false);
    expect(good.draft.officialUrl).toBe('https://www.iglonline.net/');
    expect(good.draft.redactedDescription).not.toContain('9876543210');
  });
});

describe('Issue #8034 consent-gated storage recovery', () => {
  const createMemoryStorage = (initial = {}) => {
    const map = new Map(Object.entries(initial));
    return {
      getItem: (k) => (map.has(k) ? map.get(k) : null),
      setItem: (k, v) => map.set(k, String(v)),
      removeItem: (k) => map.delete(k),
      _dump: () => Object.fromEntries(map.entries()),
    };
  };

  it('defaults to memory-only and omits searchQuery when opted in', () => {
    const store = createMemoryStorage();
    expect(
      saveNavigatorState(
        {
          consentToStoreLocally: false,
          lookupInput: { gasType: 'lpg_cylinder', situation: 'active_smell_or_sound', jurisdictionId: 'other_india', searchQuery: 'Flat 12B' },
          checkedFollowupIds: ['pi-clearance'],
          language: 'en',
        },
        store
      ).saved
    ).toBe(false);
    expect(store.getItem(STORAGE_KEY)).toBeNull();

    saveNavigatorState(
      {
        consentToStoreLocally: true,
        lookupInput: { gasType: 'lpg_cylinder', situation: 'active_smell_or_sound', jurisdictionId: 'pune_pimpri_mngl', searchQuery: 'Private Street 9' },
        checkedFollowupIds: ['pi-clearance'],
        language: 'hi',
      },
      store
    );
    const savedRaw = store.getItem(STORAGE_KEY);
    expect(savedRaw).not.toContain('Private Street 9');
    const loaded = loadNavigatorState(store);
    expect(loaded.state.consentToStoreLocally).toBe(true);
    expect(loaded.state.lookupInput.gasType).toBe('lpg_cylinder');
    expect(loaded.state.language).toBe('hi');

    clearNavigatorState(store);
    expect(store.getItem(STORAGE_KEY)).toBeNull();
  });

  it('recovers gracefully from corrupt JSON, wrong schema, and blocked/quota storage', () => {
    const corrupt = createMemoryStorage({ [STORAGE_KEY]: '{not-json' });
    const cRes = loadNavigatorState(corrupt);
    expect(cRes.state.consentToStoreLocally).toBe(false);
    expect(cRes.notice).toMatch(/corrupted/i);
    expect(corrupt.getItem(STORAGE_KEY)).toBeNull();

    const oldSchema = createMemoryStorage({
      [STORAGE_KEY]: JSON.stringify({ schemaVersion: SCHEMA_VERSION + 99, consentToStoreLocally: true }),
    });
    expect(loadNavigatorState(oldSchema).notice).toMatch(/older schema/i);

    const throwing = {
      getItem: () => {
        throw new Error('Blocked');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {
        throw new Error('Blocked');
      },
    };
    expect(loadNavigatorState(throwing).storageAvailable).toBe(false);
    expect(
      saveNavigatorState(
        { consentToStoreLocally: true, lookupInput: {}, checkedFollowupIds: [] },
        throwing
      ).saved
    ).toBe(false);
  });
});
