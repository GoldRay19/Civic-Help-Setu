import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PATHWAY_INPUT,
  DEFAULT_REFERENCE_DATE,
  STATE_OPTIONS,
  STORAGE_KEY,
  isValidIsoDate,
  validateCorrectionDraft,
  validatePathwayInput,
} from './schema.js';
import {
  buildCorrectionReportDraft,
  buildPrivatePreparationPacket,
  detectSensitivePatterns,
  neutralizeCsvCell,
  redactUserText,
  safeOfficialUrl,
  toPublicSourceRecord,
} from './privacy.js';
import {
  KNOWN_SCHEME_IDS,
  evaluateJurisdictionPair,
  evaluateSourceFreshness,
  exportPublicSourcesCsv,
  resolvePathwayWorkflow,
} from './pathwayEngine.js';
import { OFFICIAL_SOURCES, SCHEME_CATALOG } from './sources.js';
import {
  clearLocalPreferences,
  loadLocalPreferences,
  pickPersistableState,
  saveLocalPreferences,
} from './storage.js';

function createMemoryStorage(overrides = {}) {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    _dump: () => Object.fromEntries(store.entries()),
    ...overrides,
  };
}

describe('schema validation', () => {
  it('validates strict calendar dates', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2026-02-31')).toBe(false);
    expect(isValidIsoDate('1800-01-01')).toBe(false);
    expect(isValidIsoDate('30-12-2026')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
  });

  it('flags invalid state/local body/unknown scheme IDs and warns on incomplete profiles', () => {
    const bad = validatePathwayInput(
      {
        stateCode: 'XX',
        localBodyType: 'invalid',
        situationMode: 'nope',
        selectedSchemeIds: ['unknown-scheme'],
      },
      KNOWN_SCHEME_IDS
    );
    expect(bad.valid).toBe(false);
    expect(bad.errors.stateCode).toBeTruthy();
    expect(bad.errors.localBodyType).toBeTruthy();
    expect(bad.errors.situationMode).toBeTruthy();
    expect(bad.errors.selectedSchemeIds).toBeTruthy();

    const incomplete = validatePathwayInput(
      {
        stateCode: 'OTHER',
        localBodyType: 'unsure',
        applicantProfile: 'unsure',
        situationMode: 'exploring_new',
        selectedSchemeIds: ['pmjay'],
      },
      KNOWN_SCHEME_IDS
    );
    expect(incomplete.valid).toBe(true);
    expect(incomplete.warnings.length).toBeGreaterThanOrEqual(4);
  });

  it('validates correction drafts including URL allowlist and observed date', () => {
    const invalid = validateCorrectionDraft(
      {
        category: 'broken_or_wrong_url',
        details: 'too short',
        observedDate: '2026-02-30',
        suggestedUrl: 'http://evil.example.com/phish',
      },
      safeOfficialUrl
    );
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.details).toBeTruthy();
    expect(invalid.errors.observedDate).toBeTruthy();
    expect(invalid.errors.suggestedUrl).toBeTruthy();

    const valid = validateCorrectionDraft(
      {
        category: 'outdated_notice',
        details: 'The district circular date changed on the official state portal.',
        observedDate: '2026-12-30',
        suggestedUrl: 'https://www.myscheme.gov.in/?secret=1#frag',
      },
      safeOfficialUrl
    );
    expect(valid.valid).toBe(true);
  });
});

describe('source catalog integrity & freshness', () => {
  it('ensures every non-null source URL passes safeOfficialUrl allowlist', () => {
    OFFICIAL_SOURCES.forEach((src) => {
      if (src.sourceUrl !== null) {
        expect(safeOfficialUrl(src.sourceUrl), src.id).toMatch(/^https:\/\//);
      }
      expect(src.issuingAuthority.length).toBeGreaterThan(3);
      expect(src.applicableGeography.length).toBeGreaterThan(2);
      expect(src.ruleOrNoticeVersion.length).toBeGreaterThan(3);
      expect(isValidIsoDate(src.lastVerifiedDate)).toBe(true);
    });
  });

  it('computes fresh, aging, outdated, and unknown (future/invalid) freshness accurately', () => {
    const freshSrc = { category: 'state_portal', lastVerifiedDate: '2026-12-20', verificationStatus: 'verified' };
    const agingSrc = { category: 'state_portal', lastVerifiedDate: '2026-11-01', verificationStatus: 'verified' };
    const oldSrc = { category: 'state_portal', lastVerifiedDate: '2026-09-01', verificationStatus: 'verified' };
    const supersededSrc = { category: 'central_scheme_portal', lastVerifiedDate: '2026-12-29', verificationStatus: 'outdated' };
    const futureSrc = { category: 'state_portal', lastVerifiedDate: '2027-01-10', verificationStatus: 'verified' };
    const badDateSrc = { category: 'state_portal', lastVerifiedDate: 'not-a-date', verificationStatus: 'verified' };

    expect(evaluateSourceFreshness(freshSrc, '2026-12-30').status).toBe('fresh');
    expect(evaluateSourceFreshness(agingSrc, '2026-12-30').status).toBe('aging');
    expect(evaluateSourceFreshness(oldSrc, '2026-12-30').status).toBe('outdated');
    expect(evaluateSourceFreshness(supersededSrc, '2026-12-30').status).toBe('outdated');
    expect(evaluateSourceFreshness(futureSrc, '2026-12-30').status).toBe('unknown');
    expect(evaluateSourceFreshness(badDateSrc, '2026-12-30').status).toBe('unknown');
  });

  it('resolves every STATE_OPTIONS entry cleanly across central/state/district/local tiers', () => {
    STATE_OPTIONS.forEach((st) => {
      const res = resolvePathwayWorkflow(
        { ...DEFAULT_PATHWAY_INPUT, stateCode: st.code },
        DEFAULT_REFERENCE_DATE
      );
      expect(res.authorityMatrix.map((t) => t.tier)).toEqual([
        'central',
        'state',
        'district',
        'local',
      ]);
      expect(res.authorityMatrix[1].entries).toHaveLength(1);
      expect(res.authorityMatrix[2].entries[0].verificationStatus).toBe('unavailable');
    });

    // Unconfirmed HTTPS states transparently report unavailable/null URL
    const hr = resolvePathwayWorkflow({ ...DEFAULT_PATHWAY_INPUT, stateCode: 'HR' }, DEFAULT_REFERENCE_DATE);
    expect(hr.authorityMatrix[1].entries[0].sourceUrl).toBeNull();
    expect(hr.authorityMatrix[1].entries[0].verificationStatus).toBe('unavailable');
    expect(hr.alerts.some((a) => a.title.includes('Haryana'))).toBe(true);

    // Dynamic State/UT binding: state-level schemes must NOT leak Maharashtra URLs into other states
    const hrStateSchemes = resolvePathwayWorkflow(
      { ...DEFAULT_PATHWAY_INPUT, stateCode: 'HR', selectedSchemeIds: ['state-farmer-topup', 'state-scholarship'] },
      DEFAULT_REFERENCE_DATE
    );
    hrStateSchemes.selectedSchemes.forEach((scheme) => {
      expect(scheme.source.id).toBe('state-hr');
      expect(scheme.source.sourceUrl).toBeNull();
    });

    const dl = resolvePathwayWorkflow(
      { ...DEFAULT_PATHWAY_INPUT, stateCode: 'DL', isOfflineVerifiedPending: true },
      DEFAULT_REFERENCE_DATE
    );
    expect(dl.alerts.some((a) => a.title.includes('Multi-agency or conflicting'))).toBe(true);
    expect(dl.alerts.some((a) => a.title.includes('Offline / in-person verification pending'))).toBe(true);

    // Outdated state portal metadata alert triggers when referenceDate exceeds threshold
    const staleMh = resolvePathwayWorkflow(
      { ...DEFAULT_PATHWAY_INPUT, stateCode: 'MH' },
      '2027-06-01'
    );
    expect(staleMh.alerts.some((a) => a.title.includes('metadata outdated'))).toBe(true);

    // Local body variations
    const rural = resolvePathwayWorkflow({ ...DEFAULT_PATHWAY_INPUT, localBodyType: 'rural_panchayat' });
    const urban = resolvePathwayWorkflow({ ...DEFAULT_PATHWAY_INPUT, localBodyType: 'urban_ulb' });
    const special = resolvePathwayWorkflow({ ...DEFAULT_PATHWAY_INPUT, localBodyType: 'cantonment_ut' });
    const unsure = resolvePathwayWorkflow({ ...DEFAULT_PATHWAY_INPUT, localBodyType: 'unsure' });

    expect(rural.authorityMatrix[3].entries[0].id).toBe('local-rural-panchayat');
    expect(urban.authorityMatrix[3].entries[0].id).toBe('local-urban-ulb');
    expect(special.authorityMatrix[3].entries[0].id).toBe('local-cantonment-ut');
    expect(unsure.authorityMatrix[3].entries).toHaveLength(2);
  });
});

describe('convergence rules, sequencing & document deduplication', () => {
  it('detects RESTRICTED, CONDITIONAL, CONFLICTING, COMPLEMENTARY, and silence->UNKNOWN accurately', () => {
    const byId = Object.fromEntries(SCHEME_CATALOG.map((s) => [s.id, s]));

    expect(evaluateJurisdictionPair(byId['pmay-g'], byId['pmay-u'], 'MH').status).toBe('RESTRICTED');
    expect(evaluateJurisdictionPair(byId['pmay-g'], byId.mgnrega, 'MH').status).toBe('CONDITIONAL');
    expect(evaluateJurisdictionPair(byId['nsp-central'], byId['state-scholarship'], 'MH').status).toBe('RESTRICTED');
    expect(evaluateJurisdictionPair(byId.pmjay, byId['state-health-topup'], 'DL').status).toBe('CONFLICTING');
    expect(evaluateJurisdictionPair(byId.pmjay, byId['state-health-topup'], 'MH').status).toBe('CONDITIONAL');
    expect(evaluateJurisdictionPair(byId.eshram, byId['pm-svanidhi'], 'MH').status).toBe('COMPLEMENTARY');

    // Same benefit type with NO rule must strictly resolve to UNKNOWN (never excluded from silence!)
    const syntheticA = { id: 'synth-cash-a', shortName: 'A', name: 'Scheme A', benefitType: 'CASH_TRANSFER' };
    const syntheticB = { id: 'synth-cash-b', shortName: 'B', name: 'Scheme B', benefitType: 'CASH_TRANSFER' };
    const silent = evaluateJurisdictionPair(syntheticA, syntheticB, 'MH');
    expect(silent.status).toBe('UNKNOWN');
    expect(silent.silentUnknown).toBe(true);
    expect(silent.summary).toContain('Silence does NOT mean exclusion');
  });

  it('orders foundational registries before dependent schemes and deduplicates shared documents', () => {
    const res = resolvePathwayWorkflow({
      stateCode: 'MH',
      localBodyType: 'rural_panchayat',
      applicantProfile: 'farmer_landholder',
      situationMode: 'exploring_new',
      selectedSchemeIds: ['state-farmer-topup', 'pm-kisan', 'nfsa-pds', 'pm-svanidhi'],
    });

    expect(res.applicationSequence[0].id).toBe('nfsa-pds');
    expect(res.applicationSequence[res.applicationSequence.length - 1].id).toBe('state-farmer-topup');
    // Rural user picking urban PM SVANidhi gets geography mismatch warning
    expect(res.alerts.some((a) => a.title.includes('mismatch'))).toBe(true);

    const aadhaarDoc = res.documentChecklist.find((d) => d.id === 'aadhaar_ekyc');
    expect(aadhaarDoc.sharedAcross.length).toBe(4);
    expect(new Set(res.documentChecklist.map((d) => d.id)).size).toBe(res.documentChecklist.length);
  });

  it('handles 0 and 1 selected scheme cleanly', () => {
    const zero = resolvePathwayWorkflow({ ...DEFAULT_PATHWAY_INPUT, selectedSchemeIds: [] });
    expect(zero.convergencePairs).toHaveLength(0);
    expect(zero.documentChecklist).toHaveLength(0);

    const one = resolvePathwayWorkflow({ ...DEFAULT_PATHWAY_INPUT, selectedSchemeIds: ['pmjay'] });
    expect(one.convergencePairs).toHaveLength(0);
    expect(one.applicationSequence).toHaveLength(1);
    expect(one.documentChecklist.length).toBeGreaterThan(0);
  });
});

describe('privacy safeguards, XSS, URL allowlist & CWE-1236 CSV', () => {
  it('blocks non-https, javascript:, embedded credentials, and non-government domains', () => {
    expect(safeOfficialUrl('http://www.myscheme.gov.in/')).toBe('');
    expect(safeOfficialUrl('javascript:alert(1)')).toBe('');
    expect(safeOfficialUrl('https://user:pass@www.myscheme.gov.in/')).toBe('');
    expect(safeOfficialUrl('https://evil.gov.in/fake')).toBe('');
    expect(safeOfficialUrl('https://www.myscheme.gov.in/schemes?aadhaar=1234#top')).toBe(
      'https://www.myscheme.gov.in/schemes'
    );
  });

  it('detects and redacts PII, credentials, bank/IFSC, UPI, scheme IDs, OTPs, and exact amounts', () => {
    const sample =
      'Call +91 9876543210, email citizen@example.com, Aadhaar 2345 6789 0123, PAN ABCDE1234F, IFSC SBIN0001234, account 123456789012, UPI ram@okicici, ration card MH12345678, OTP 482910, income ₹1,50,000 <script>alert(1)</script>';
    const flags = detectSensitivePatterns(sample);
    expect(flags.length).toBeGreaterThanOrEqual(6);

    const { redacted, wasRedacted } = redactUserText(sample);
    expect(wasRedacted).toBe(true);
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('citizen@example.com');
    expect(redacted).not.toContain('2345 6789 0123');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('123456789012');
    expect(redacted).not.toContain('ram@okicici');
    expect(redacted).not.toContain('482910');
    expect(redacted).not.toContain('1,50,000');
    expect(redacted).not.toContain('<script>');
  });

  it('marks private packets and correction drafts as non-public and non-official', () => {
    const pathway = resolvePathwayWorkflow(DEFAULT_PATHWAY_INPUT);
    const packet = buildPrivatePreparationPacket({
      pathway,
      checkedDocIds: ['aadhaar_ekyc'],
      userNotes: 'My phone 9876543210 and IFSC HDFC0000123',
      referenceHint: 'GRV-2026-123456',
      referenceDate: DEFAULT_REFERENCE_DATE,
    });
    expect(packet.isPublicView).toBe(false);
    expect(packet.officialSubmission).toBe(false);
    expect(packet.wasRedacted).toBe(true);
    expect(packet.text).not.toContain('9876543210');
    expect(packet.text).not.toContain('HDFC0000123');
    expect(packet.text).not.toContain('GRV-2026-123456');

    const draft = buildCorrectionReportDraft({
      sourceId: 'central-pmjay',
      sourceTitle: 'PM-JAY',
      category: 'broken_or_wrong_url',
      observedDate: '2026-12-30',
      suggestedUrl: 'https://evil.example.com',
      details: 'URL redirected elsewhere, contact test@example.org',
    });
    expect(draft.isPublicView).toBe(false);
    expect(draft.officialSubmission).toBe(false);
    expect(draft.markdown).not.toContain('evil.example.com');
    expect(draft.markdown).not.toContain('test@example.org');
  });

  it('neutralizes CSV spreadsheet formula injection (CWE-1236) and omits private fields', () => {
    expect(neutralizeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(neutralizeCsvCell('+1+1')).toBe('"\'+1+1"');
    expect(neutralizeCsvCell('-10')).toBe('"\'-10"');
    expect(neutralizeCsvCell('@SUM(A1)')).toBe('"\'@SUM(A1)"');
    const pub = toPublicSourceRecord(
      { id: 'x', title: '=BAD', tier: 'central', sourceUrl: 'https://evil.com', secretUserNote: 'leak' },
      { status: 'fresh', ageDays: 1 }
    );
    expect(pub.sourceUrl).toBe('');
    expect('secretUserNote' in pub).toBe(false);

    const csv = exportPublicSourcesCsv([
      { ...OFFICIAL_SOURCES[0], title: '=SUM(1,2)' },
    ]);
    expect(csv).toContain('"\'=SUM(1,2)"');
  });
});

describe('memory-only default & resilient local storage', () => {
  it('stays memory-only unless opted in and strips non-allowlisted keys', () => {
    const storage = createMemoryStorage();
    const initial = loadLocalPreferences(storage);
    expect(initial.consentToStoreLocally).toBe(false);

    saveLocalPreferences(
      {
        consentToStoreLocally: false,
        pathwayInput: DEFAULT_PATHWAY_INPUT,
        checkedDocIds: ['aadhaar_ekyc'],
      },
      storage
    );
    expect(storage.getItem(STORAGE_KEY)).toBeNull();

    const picked = pickPersistableState({
      consentToStoreLocally: true,
      userNotes: 'MUST_NOT_SAVE',
      referenceHint: 'MUST_NOT_SAVE',
      pathwayInput: {
        ...DEFAULT_PATHWAY_INPUT,
        selectedSchemeIds: ['pmjay', 'bogus-id'],
      },
      checkedDocIds: ['aadhaar_ekyc', 'bogus-doc'],
    });
    expect('userNotes' in picked).toBe(false);
    expect(picked.pathwayInput.selectedSchemeIds).toEqual(['pmjay']);
    expect(picked.checkedDocIds).toEqual(['aadhaar_ekyc']);

    saveLocalPreferences(picked, storage);
    expect(JSON.parse(storage.getItem(STORAGE_KEY)).consentToStoreLocally).toBe(true);

    clearLocalPreferences(storage);
    expect(storage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('recovers cleanly from corrupted JSON, schema mismatch, blocked storage, and QuotaExceededError', () => {
    const corrupt = createMemoryStorage();
    corrupt.setItem(STORAGE_KEY, '{not-json');
    expect(loadLocalPreferences(corrupt).consentToStoreLocally).toBe(false);
    expect(corrupt.getItem(STORAGE_KEY)).toBeNull();

    const oldSchema = createMemoryStorage();
    oldSchema.setItem(STORAGE_KEY, JSON.stringify({ schemaVersion: 99, consentToStoreLocally: true }));
    expect(loadLocalPreferences(oldSchema).consentToStoreLocally).toBe(false);

    const blocked = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {
        throw new Error('SecurityError');
      },
    };
    expect(loadLocalPreferences(blocked).storageNotice).toContain('blocked');
    expect(
      saveLocalPreferences({ consentToStoreLocally: true, pathwayInput: DEFAULT_PATHWAY_INPUT }, blocked).ok
    ).toBe(false);
    expect(clearLocalPreferences(blocked).ok).toBe(false);
  });
});
