import { describe, expect, it } from 'vitest';
import {
  DEFAULT_REFERENCE_DATE,
  EXTENDED_CONVERGENCE_STATUS,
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

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

describe('Issue #6908 schema & catalog integrity', () => {
  it('validates strict ISO dates and rejects impossible or malformed dates', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2026-02-28')).toBe(true);
    expect(isValidIsoDate('2026-02-31')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('30-12-2026')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
    expect(isValidIsoDate(null)).toBe(false);
  });

  it('ensures every catalog source with a URL uses an allowlisted HTTPS official host', () => {
    OFFICIAL_SOURCES.forEach((src) => {
      if (src.sourceUrl !== null) {
        expect(src.sourceUrl.startsWith('https://')).toBe(true);
        expect(safeOfficialUrl(src.sourceUrl)).not.toBe('');
      } else {
        expect(['unavailable', 'conflicting']).toContain(src.verificationStatus);
      }
      expect(isValidIsoDate(src.lastVerifiedDate)).toBe(true);
    });
  });

  it('validates pathway input and flags incomplete or invalid selections', () => {
    expect(
      validatePathwayInput({
        stateCode: 'INVALID',
        localBodyType: 'bad',
        situationMode: 'bad',
        selectedSchemeIds: ['unknown-scheme'],
      }, KNOWN_SCHEME_IDS).valid
    ).toBe(false);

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
    expect(incomplete.warnings.length).toBeGreaterThanOrEqual(3);
  });

  it('validates correction draft fields including URL allowlist and observed date', () => {
    const bad = validateCorrectionDraft(
      {
        category: 'invalid',
        details: 'too short',
        observedDate: '2026-02-30',
        suggestedUrl: 'http://myscheme.gov.in/',
      },
      safeOfficialUrl
    );
    expect(bad.valid).toBe(false);
    expect(bad.errors.category).toBeTruthy();
    expect(bad.errors.details).toBeTruthy();
    expect(bad.errors.observedDate).toBeTruthy();
    expect(bad.errors.suggestedUrl).toBeTruthy();

    const good = validateCorrectionDraft(
      {
        category: 'outdated_notice',
        details: 'Updated deadline published on the official state portal circular.',
        observedDate: '2026-12-30',
        suggestedUrl: 'https://www.myscheme.gov.in/',
      },
      safeOfficialUrl
    );
    expect(good.valid).toBe(true);
  });
});

describe('Issue #6908 freshness evaluation', () => {
  it('computes fresh, aging, outdated, and unknown (missing/invalid/future) accurately', () => {
    const centralFresh = { category: 'central_scheme_portal', verificationStatus: 'verified', lastVerifiedDate: '2026-12-20' };
    expect(evaluateSourceFreshness(centralFresh, DEFAULT_REFERENCE_DATE).status).toBe('fresh');

    const centralAging = { category: 'central_scheme_portal', verificationStatus: 'verified', lastVerifiedDate: '2026-10-15' };
    expect(evaluateSourceFreshness(centralAging, DEFAULT_REFERENCE_DATE).status).toBe('aging');

    const centralOld = { category: 'central_scheme_portal', verificationStatus: 'verified', lastVerifiedDate: '2026-06-01' };
    expect(evaluateSourceFreshness(centralOld, DEFAULT_REFERENCE_DATE).status).toBe('outdated');

    const explicitlyOutdated = { category: 'central_scheme_portal', verificationStatus: 'outdated', lastVerifiedDate: '2026-12-29' };
    expect(evaluateSourceFreshness(explicitlyOutdated, DEFAULT_REFERENCE_DATE).status).toBe('outdated');

    // Strictly future, missing, or malformed dates MUST return unknown
    expect(evaluateSourceFreshness({ category: 'central_scheme_portal', lastVerifiedDate: '2027-01-01' }, DEFAULT_REFERENCE_DATE).status).toBe('unknown');
    expect(evaluateSourceFreshness({ category: 'central_scheme_portal', lastVerifiedDate: '' }, DEFAULT_REFERENCE_DATE).status).toBe('unknown');
    expect(evaluateSourceFreshness({ category: 'central_scheme_portal', lastVerifiedDate: '2026-02-31' }, DEFAULT_REFERENCE_DATE).status).toBe('unknown');
    expect(evaluateSourceFreshness(null, DEFAULT_REFERENCE_DATE).status).toBe('unknown');
  });
});

describe('Issue #6908 jurisdiction variations & convergence rules', () => {
  it('binds dynamic state-level schemes directly to the selected State/UT source', () => {
    const mh = resolvePathwayWorkflow({
      stateCode: 'MH',
      localBodyType: 'rural_panchayat',
      selectedSchemeIds: ['pmjay', 'state-health-topup'],
    });
    const mhStateHealth = mh.selectedSchemes.find((s) => s.id === 'state-health-topup');
    expect(mhStateHealth.source.id).toBe('state-mh');
    expect(mhStateHealth.source.safeUrl).toContain('aaplesarkar.maharashtra.gov.in');
    expect(mh.escalationLadder[2].source.id).toBe('state-mh');

    const hr = resolvePathwayWorkflow({
      stateCode: 'HR',
      localBodyType: 'rural_panchayat',
      selectedSchemeIds: ['pmjay', 'state-health-topup'],
    });
    const hrStateHealth = hr.selectedSchemes.find((s) => s.id === 'state-health-topup');
    expect(hrStateHealth.source.id).toBe('state-hr');
    expect(hrStateHealth.source.safeUrl).toBe('');
    expect(hr.alerts.some((a) => /Haryana/i.test(a.title))).toBe(true);
    expect(hr.alerts.some((a) => /State portal metadata outdated for Haryana/i.test(a.title))).toBe(
      true
    );

    const dl = resolvePathwayWorkflow({
      stateCode: 'DL',
      localBodyType: 'cantonment_ut',
      selectedSchemeIds: ['pmjay', 'state-health-topup'],
    });
    expect(
      dl.alerts.some((a) =>
        /Multi-agency or conflicting state portal variance for Delhi/i.test(a.title)
      )
    ).toBe(true);
    expect(dl.alerts.some((a) => /State portal metadata outdated for Delhi/i.test(a.title))).toBe(
      false
    );
  });

  it('routes local body tiers cleanly (rural, urban, cantonment/UT, unsure)', () => {
    const rural = resolvePathwayWorkflow({ stateCode: 'MH', localBodyType: 'rural_panchayat', selectedSchemeIds: ['pmay-u'] });
    expect(rural.authorityMatrix.find((g) => g.tier === 'local').entries.map((e) => e.id)).toEqual(['local-rural-panchayat']);
    expect(rural.alerts.some((a) => /geography mismatch/i.test(a.title))).toBe(true);

    const urban = resolvePathwayWorkflow({ stateCode: 'MH', localBodyType: 'urban_ulb', selectedSchemeIds: ['pmay-g'] });
    expect(urban.authorityMatrix.find((g) => g.tier === 'local').entries.map((e) => e.id)).toEqual(['local-urban-ulb']);
    expect(urban.alerts.some((a) => /geography mismatch/i.test(a.title))).toBe(true);

    const cantonment = resolvePathwayWorkflow({ stateCode: 'DL', localBodyType: 'cantonment_ut', selectedSchemeIds: ['pmjay', 'state-health-topup'] });
    expect(cantonment.authorityMatrix.find((g) => g.tier === 'local').entries.map((e) => e.id)).toEqual(['local-cantonment-ut']);

    const unsure = resolvePathwayWorkflow({ stateCode: 'OTHER', localBodyType: 'unsure', selectedSchemeIds: [] });
    expect(unsure.authorityMatrix.find((g) => g.tier === 'local').entries.map((e) => e.id)).toEqual([
      'local-rural-panchayat',
      'local-urban-ulb',
    ]);
    expect(unsure.alerts.some((a) => /Incomplete profile/i.test(a.title))).toBe(true);
  });

  it('evaluates RESTRICTED, CONFLICTING, CONDITIONAL, COMPLEMENTARY, and silent UNKNOWN accurately', () => {
    const byId = new Map(SCHEME_CATALOG.map((s) => [s.id, s]));

    expect(evaluateJurisdictionPair(byId.get('pmay-g'), byId.get('pmay-u'), 'MH').status).toBe(
      EXTENDED_CONVERGENCE_STATUS.RESTRICTED
    );
    expect(evaluateJurisdictionPair(byId.get('nsp-central'), byId.get('state-scholarship'), 'UP').status).toBe(
      EXTENDED_CONVERGENCE_STATUS.RESTRICTED
    );
    expect(evaluateJurisdictionPair(byId.get('pmjay'), byId.get('state-health-topup'), 'DL').status).toBe(
      EXTENDED_CONVERGENCE_STATUS.CONFLICTING
    );
    expect(evaluateJurisdictionPair(byId.get('pmjay'), byId.get('state-health-topup'), 'MH').status).toBe(
      EXTENDED_CONVERGENCE_STATUS.CONDITIONAL
    );
    expect(evaluateJurisdictionPair(byId.get('pmay-g'), byId.get('mgnrega'), 'MH').status).toBe(
      EXTENDED_CONVERGENCE_STATUS.CONDITIONAL
    );
    expect(evaluateJurisdictionPair(byId.get('nfsa-pds'), byId.get('pmjay'), 'MH').status).toBe(
      EXTENDED_CONVERGENCE_STATUS.COMPLEMENTARY
    );

    // Silence in same benefit sector MUST resolve to UNKNOWN (never excluded)
    const silentPair = evaluateJurisdictionPair(
      { id: 'unlisted-a', name: 'Scheme A', level: 'STATE', benefitType: 'HOUSING_SUBSIDY' },
      { id: 'unlisted-b', name: 'Scheme B', level: 'LOCAL', benefitType: 'HOUSING_SUBSIDY' },
      'MH'
    );
    expect(silentPair.status).toBe(EXTENDED_CONVERGENCE_STATUS.UNKNOWN);
    expect(silentPair.silentUnknown).toBe(true);
    expect(silentPair.summary).toMatch(/Silence does NOT mean exclusion/i);
  });

  it('orders foundational registries before dependent schemes, deduplicates documents, and flags offline mode', () => {
    const workflow = resolvePathwayWorkflow({
      stateCode: 'MH',
      localBodyType: 'rural_panchayat',
      selectedSchemeIds: ['state-health-topup', 'pmjay', 'nfsa-pds'],
      isOfflineVerifiedPending: true,
    });

    expect(workflow.applicationSequence[0].id).toBe('nfsa-pds');
    expect(workflow.applicationSequence[1].id).toBe('pmjay');
    expect(workflow.applicationSequence[2].id).toBe('state-health-topup');

    const aadhaarDoc = workflow.documentChecklist.find((d) => d.id === 'aadhaar_ekyc');
    expect(aadhaarDoc.sharedAcross).toHaveLength(3);
    expect(workflow.alerts.some((a) => /Offline \/ paper-only/i.test(a.title))).toBe(true);
  });
});

describe('Issue #6908 privacy, URL allowlist, CSV neutralization & storage', () => {
  it('accepts only allowlisted HTTPS URLs without credentials and strips query strings', () => {
    expect(safeOfficialUrl('https://www.myscheme.gov.in/schemes?ref=abc#top')).toBe(
      'https://www.myscheme.gov.in/schemes'
    );
    expect(safeOfficialUrl('http://www.myscheme.gov.in/')).toBe('');
    expect(safeOfficialUrl('https://evil.example.com/myscheme.gov.in')).toBe('');
    expect(safeOfficialUrl('https://user:pass@www.myscheme.gov.in/')).toBe('');
    expect(safeOfficialUrl('javascript:alert(1)')).toBe('');
  });

  it('detects and redacts PII, secrets, IFSC, UPI, scheme IDs, amounts, and OTPs', () => {
    const sample =
      'Email test@example.com phone 9876543210 Aadhaar 2345 6789 0123 PAN ABCDE1234F IFSC SBIN0001234 UPI user@upi OTP 482910 Rs 50000 SRV-2026-9988';
    const flags = detectSensitivePatterns(sample);
    expect(flags).toContain('email address');
    expect(flags).toContain('phone number');
    expect(flags).toContain('Aadhaar-like 12-digit number');
    expect(flags).toContain('PAN-like identifier');
    expect(flags).toContain('bank IFSC code');
    expect(flags).toContain('exact monetary/income amount');
    expect(flags).toContain('OTP code');

    const { redacted, wasRedacted } = redactUserText(sample);
    expect(wasRedacted).toBe(true);
    expect(redacted).not.toContain('test@example.com');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('2345 6789 0123');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('482910');
    expect(redacted).not.toContain('50000');
  });

  it('keeps private packets and correction drafts marked non-public and redacted', () => {
    const pathway = resolvePathwayWorkflow({ stateCode: 'MH', localBodyType: 'rural_panchayat' });
    const packet = buildPrivatePreparationPacket({
      pathway,
      userNotes: 'Call 9876543210 regarding account 123456789012',
      referenceHint: 'PAN ABCDE1234F',
      referenceDate: DEFAULT_REFERENCE_DATE,
    });
    expect(packet.isPublicView).toBe(false);
    expect(packet.officialSubmission).toBe(false);
    expect(packet.wasRedacted).toBe(true);
    expect(packet.text).not.toContain('9876543210');
    expect(packet.text).not.toContain('ABCDE1234F');

    const draft = buildCorrectionReportDraft({
      sourceId: 'central-pmjay',
      sourceTitle: 'PM-JAY',
      category: 'broken_or_wrong_url',
      observedDate: '2026-12-30',
      suggestedUrl: 'http://evil.example.com/',
      details: 'Broken link reported by email foo@bar.com on 2026-12-30',
    });
    expect(draft.isPublicView).toBe(false);
    expect(draft.officialSubmission).toBe(false);
    expect(draft.markdown).not.toContain('foo@bar.com');
    expect(draft.markdown).not.toContain('evil.example.com');
  });

  it('neutralizes CSV formula injection (CWE-1236) and exports public catalog metadata only', () => {
    expect(neutralizeCsvCell('=cmd|"/c calc"!A0')).toBe('"\'=cmd|""/c calc""!A0"');
    expect(neutralizeCsvCell('+SUM(A1:A2)')).toBe('"\'+SUM(A1:A2)"');
    expect(neutralizeCsvCell('@HYPERLINK("http://x")')).toBe('"\'@HYPERLINK(""http://x"")"');
    expect(neutralizeCsvCell('  -1+2')).toBe('"\'-1+2"');

    const pub = toPublicSourceRecord(
      { ...OFFICIAL_SOURCES[0], secretUserNote: 'should-not-leak' },
      { status: 'fresh', ageDays: 2 }
    );
    expect(pub.secretUserNote).toBeUndefined();

    const csv = exportPublicSourcesCsv(OFFICIAL_SOURCES, DEFAULT_REFERENCE_DATE);
    expect(csv.split('\n')).toHaveLength(OFFICIAL_SOURCES.length + 1);
    expect(csv).toContain('"sourceId"');
    expect(csv).not.toContain('userNotes');
  });

  it('handles storage opt-in, allowlist filtering, corruption, blocked access, quota, and revoke', () => {
    // Missing storage
    expect(loadLocalPreferences(null).consentToStoreLocally).toBe(false);
    expect(saveLocalPreferences({ consentToStoreLocally: true }, null).ok).toBe(false);

    // Blocked storage
    const blocked = {
      getItem: () => { throw new Error('SecurityError'); },
      setItem: () => { throw new Error('SecurityError'); },
      removeItem: () => { throw new Error('SecurityError'); },
    };
    expect(loadLocalPreferences(blocked).storageNotice).toMatch(/blocked/i);
    expect(saveLocalPreferences({ consentToStoreLocally: true }, blocked).ok).toBe(false);

    // Corrupted JSON & old schema reset cleanly
    const mem = createMemoryStorage();
    mem.setItem(STORAGE_KEY, '{bad-json');
    expect(loadLocalPreferences(mem).storageNotice).toMatch(/corrupted/i);
    expect(mem.getItem(STORAGE_KEY)).toBeNull();

    mem.setItem(STORAGE_KEY, JSON.stringify({ schemaVersion: 999, consentToStoreLocally: true }));
    expect(loadLocalPreferences(mem).storageNotice).toMatch(/older format/i);
    expect(mem.getItem(STORAGE_KEY)).toBeNull();

    // Allowlist strips unexpected free text
    const safe = pickPersistableState({
      consentToStoreLocally: true,
      userNotes: 'private text',
      pathwayInput: {
        stateCode: 'KA',
        localBodyType: 'urban_ulb',
        selectedSchemeIds: ['pmjay', 'fake-id'],
        isOfflineVerifiedPending: true,
      },
      checkedDocIds: ['aadhaar_ekyc', 'fake-doc'],
    });
    expect(safe.userNotes).toBeUndefined();
    expect(safe.pathwayInput.selectedSchemeIds).toEqual(['pmjay']);
    expect(safe.checkedDocIds).toEqual(['aadhaar_ekyc']);
    expect(safe.pathwayInput.isOfflineVerifiedPending).toBe(true);

    // Save -> load -> clear round-trip
    expect(saveLocalPreferences(safe, mem).ok).toBe(true);
    expect(loadLocalPreferences(mem).pathwayInput.stateCode).toBe('KA');
    expect(clearLocalPreferences(mem).ok).toBe(true);
    expect(mem.getItem(STORAGE_KEY)).toBeNull();
  });
});
