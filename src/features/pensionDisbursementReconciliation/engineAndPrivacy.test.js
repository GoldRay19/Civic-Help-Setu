import { describe, it, expect } from 'vitest';
import {
  CATALOG_AS_OF_DATE,
  SCHEMA_VERSION,
  STORAGE_KEY,
  isValidIsoDate,
  isValidMonthKey,
  validateDiscrepancyReportDraft,
  validateJurisdictionProfile,
  validateReconciliationEntry,
  validateSourceRecord,
} from './schema.js';
import {
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
  SYNTHETIC_SAMPLE_ENTRIES,
} from './catalog.js';
import {
  ALLOWED_OFFICIAL_HOSTS,
  detectSensitiveData,
  isSafeOfficialUrl,
  maskReference,
  neutralizeCsvCell,
  projectPublicSourceRecord,
  redactSensitiveText,
} from './privacy.js';
import {
  buildCorrectionDraft,
  buildDocumentChecklist,
  buildEscalationLadder,
  buildProcessStages,
  computeJurisdictionRoute,
  evaluateSourceFreshness,
  exportPrivateSummaryJson,
  exportPublicCatalogCsv,
  reconcilePaymentLedger,
} from './engine.js';
import {
  clearStoredState,
  loadStoredState,
  saveStoredState,
} from './storage.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
    size: () => map.size,
  };
}

describe('schema and catalog integrity', () => {
  it('validates every official source record in catalog.js', () => {
    expect(OFFICIAL_SOURCES.length).toBeGreaterThanOrEqual(20);
    const ids = new Set();
    for (const source of OFFICIAL_SOURCES) {
      expect(ids.has(source.id)).toBe(false);
      ids.add(source.id);
      const result = validateSourceRecord(source);
      expect(result, `source ${source.id}`).toEqual({ valid: true, errors: [] });
      expect(isSafeOfficialUrl(source.url, ALLOWED_OFFICIAL_HOSTS), `URL ${source.url}`).toBe(true);
    }
  });

  it('validates every jurisdiction profile and linked sourceIds', () => {
    const validIds = new Set(OFFICIAL_SOURCES.map((s) => s.id));
    for (const profile of JURISDICTION_PROFILES) {
      const ids = profile.sourceIds || profile.defaultSourceIds || [];
      const check = validateJurisdictionProfile({ ...profile, sourceIds: ids });
      expect(check, `profile ${profile.id}`).toEqual({ valid: true, errors: [] });
      for (const sid of ids) {
        expect(validIds.has(sid), `profile ${profile.id} -> ${sid}`).toBe(true);
      }
    }
  });

  it('rejects invalid calendar dates, month keys, and incomplete status records', () => {
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidMonthKey('2026-13')).toBe(false);
    expect(isValidMonthKey('2026-09')).toBe(true);

    const bad = validateSourceRecord({
      id: 'x',
      title: 'Test',
      authority: 'Auth',
      applicableGeography: 'India',
      ruleOrNoticeVersion: 'v1',
      whatItCovers: 'Coverage',
      limitations: 'Limits',
      jurisdictionLevel: 'state',
      sourceKind: 'disbursement_portal',
      verificationStatus: 'conflicting',
      lastVerifiedDate: '2026-12-29',
      publicationDate: null,
      url: 'http://example.com',
      isPublicView: false,
      conflictOrGapNote: '',
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(3);
  });

  it('validates ledger entries and discrepancy report drafts strictly', () => {
    expect(
      validateReconciliationEntry({
        month: '2026-11',
        expectedAmount: 2500,
        creditedAmount: 0,
        status: 'missing',
        referenceHint: 'PPO-1234',
        note: 'No credit received.',
      }).valid,
    ).toBe(true);

    const missingWithCredit = validateReconciliationEntry({
      month: '2026-11',
      expectedAmount: 2500,
      creditedAmount: 500,
      status: 'missing',
    });
    expect(missingWithCredit.valid).toBe(false);
    expect(missingWithCredit.errors.creditedAmount).toBeTruthy();

    const fullShort = validateReconciliationEntry({
      month: '2026-11',
      expectedAmount: 2500,
      creditedAmount: 2000,
      status: 'credited',
    });
    expect(fullShort.valid).toBe(false);

    const badDraft = validateDiscrepancyReportDraft({
      sourceId: '',
      category: 'invalid',
      description: 'too short',
    });
    expect(badDraft.valid).toBe(false);
  });
});

describe('freshness and jurisdiction routing engine', () => {
  it('classifies fresh, aging, outdated, unavailable, and invalid dates accurately', () => {
    const freshSrc = {
      sourceKind: 'disbursement_portal',
      verificationStatus: 'verified',
      lastVerifiedDate: '2026-12-20',
    };
    expect(evaluateSourceFreshness(freshSrc, '2026-12-29').state).toBe('fresh');

    const agingSrc = {
      sourceKind: 'disbursement_portal',
      verificationStatus: 'verified',
      lastVerifiedDate: '2026-11-15',
    };
    expect(evaluateSourceFreshness(agingSrc, '2026-12-29').state).toBe('aging');

    const staleSrc = {
      sourceKind: 'district_notice',
      verificationStatus: 'partial',
      lastVerifiedDate: '2026-11-01',
    };
    expect(evaluateSourceFreshness(staleSrc, '2026-12-29').state).toBe('outdated');

    const futureSrc = {
      sourceKind: 'scheme_portal',
      verificationStatus: 'verified',
      lastVerifiedDate: '2027-01-15',
    };
    expect(evaluateSourceFreshness(futureSrc, '2026-12-29').state).toBe('invalid');

    const wb = OFFICIAL_SOURCES.find((s) => s.id === 'wb-jaibangla');
    expect(evaluateSourceFreshness(wb, CATALOG_AS_OF_DATE).state).toBe('unavailable');
  });

  it('routes Delhi old-age vs widow pensions to distinct authorities', () => {
    const oldAge = computeJurisdictionRoute({
      pensionTrack: 'social_nsap',
      jurisdictionId: 'delhi_nct',
      socialSubtype: 'old_age',
      settingType: 'urban',
    });
    const widow = computeJurisdictionRoute({
      pensionTrack: 'social_nsap',
      jurisdictionId: 'delhi_nct',
      socialSubtype: 'widow',
      settingType: 'urban',
    });
    expect(oldAge.authorities.some((a) => a.source.id === 'dl-social-welfare')).toBe(true);
    expect(oldAge.authorities.some((a) => a.source.id === 'dl-wcd')).toBe(false);
    expect(widow.authorities.some((a) => a.source.id === 'dl-wcd')).toBe(true);
    expect(widow.authorities.some((a) => a.source.id === 'dl-social-welfare')).toBe(false);
    expect(oldAge.authorities.some((a) => a.source.id === 'local-ndmc-pension')).toBe(true);
  });

  it('handles Central, Defence SPARSH, EPFO, Tamil Nadu migrated URL, West Bengal outage, and rural boundaries', () => {
    const defence = computeJurisdictionRoute({
      pensionTrack: 'defence_sparsh',
      jurisdictionId: 'central_generic',
      scenario: 'life_cert_hold',
    });
    expect(defence.authorities[0].source.id).toBe('sparsh-defence');
    expect(defence.authorities.some((a) => a.source.id === 'jeevan-pramaan')).toBe(true);

    const epfo = computeJurisdictionRoute({
      pensionTrack: 'epfo_eps95',
      jurisdictionId: 'maharashtra',
      scenario: 'missing_monthly',
    });
    expect(epfo.authorities.some((a) => a.source.id === 'epfigms-grievance')).toBe(true);
    expect(epfo.authorities.some((a) => a.source.id === 'mh-sjsa')).toBe(false);

    const tnEmployee = computeJurisdictionRoute({
      pensionTrack: 'state_employee',
      jurisdictionId: 'tamil_nadu',
    });
    expect(tnEmployee.authorities.some((a) => a.source.id === 'tn-agae-cag')).toBe(true);
    expect(tnEmployee.authorities.some((a) => a.source.id === 'tn-agae-legacy')).toBe(true);
    expect(tnEmployee.hasUnavailableOrConflicting).toBe(true);

    const wbRural = computeJurisdictionRoute({
      pensionTrack: 'social_nsap',
      jurisdictionId: 'west_bengal',
      settingType: 'rural',
    });
    expect(wbRural.authorities.some((a) => a.source.id === 'wb-jaibangla')).toBe(true);
    expect(wbRural.authorities.some((a) => a.source.id === 'local-gram-panchayat-bdo')).toBe(true);
    expect(wbRural.warnings.some((w) => w.includes('unconfirmed'))).toBe(true);

    const rjDocs = buildDocumentChecklist({
      pensionTrack: 'social_nsap',
      jurisdictionId: 'rajasthan',
      settingType: 'rural',
      scenario: 'life_cert_hold',
    });
    expect(rjDocs.some((d) => d.id === 'rj-physical-verif')).toBe(true);
    expect(rjDocs.some((d) => d.id === 'rural-bdo-forward')).toBe(true);

    expect(buildProcessStages({ pensionTrack: 'epfo_eps95' }).length).toBe(5);
    expect(buildEscalationLadder({ pensionTrack: 'central_civil' }).length).toBe(4);
  });
});

describe('payment ledger reconciliation edge cases', () => {
  it('returns safe empty summary with no entries', () => {
    const empty = reconcilePaymentLedger([]);
    expect(empty.totalMonths).toBe(0);
    expect(empty.totalShortfall).toBe(0);
    expect(empty.isOfficialDetermination).toBe(false);
    expect(empty.likelyPattern).toBe('no_entries');
  });

  it('computes shortfall, duplicate months, and pattern priority accurately', () => {
    const summary = reconcilePaymentLedger(SYNTHETIC_SAMPLE_ENTRIES);
    expect(summary.totalMonths).toBe(5);
    expect(summary.totalExpected).toBe(12500);
    expect(summary.totalCredited).toBe(3500);
    expect(summary.totalShortfall).toBe(9000);
    expect(summary.returnedCount).toBe(1);
    expect(summary.partialCount).toBe(1);
    expect(summary.missingCount).toBe(1);
    expect(summary.pendingCount).toBe(1);
    expect(summary.likelyPattern).toBe('bank_return');
    expect(summary.isOfficialDetermination).toBe(false);

    const dup = reconcilePaymentLedger([
      { month: '2026-10', expectedAmount: 1000, creditedAmount: 1000, status: 'credited' },
      { month: '2026-10', expectedAmount: 1000, creditedAmount: 0, status: 'reversed' },
    ]);
    expect(dup.duplicateMonths).toEqual(['2026-10']);
    expect(dup.likelyPattern).toBe('reversal_or_recovery');
  });
});

describe('privacy, redaction, public isolation, and CSV safety', () => {
  it('allows only credential-free HTTPS allowlisted government/regulator URLs', () => {
    expect(isSafeOfficialUrl('https://pfms.gov.in/SitePages/KnowYourPayment_Dw_NewNew.aspx')).toBe(true);
    expect(isSafeOfficialUrl('http://pfms.gov.in/')).toBe(false);
    expect(isSafeOfficialUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeOfficialUrl('https://user:pass@pfms.gov.in/')).toBe(false);
    expect(isSafeOfficialUrl('https://pfms.gov.in:8443/')).toBe(false);
    expect(isSafeOfficialUrl('https://evil-pension-helper.example.com/')).toBe(false);
  });

  it('detects and redacts Aadhaar, PAN, IFSC, UPI, email, phone, account, and OTP secrets', () => {
    const sample =
      'Call 9876543210, mail a@b.in, upi rahul@oksbi, PAN ABCDE1234F, IFSC SBIN0001234, UID 1234 5678 9012, AC 12345678901234, OTP: 482910\u0000';
    const findings = detectSensitiveData(sample);
    expect(findings.length).toBeGreaterThanOrEqual(7);

    const cleaned = redactSensitiveText(sample);
    expect(cleaned).not.toContain('9876543210');
    expect(cleaned).not.toContain('a@b.in');
    expect(cleaned).not.toContain('rahul@oksbi');
    expect(cleaned).not.toContain('ABCDE1234F');
    expect(cleaned).not.toContain('SBIN0001234');
    expect(cleaned).not.toContain('1234 5678 9012');
    expect(cleaned).not.toContain('12345678901234');
    expect(cleaned).not.toContain('482910');
    expect(cleaned).not.toContain('\u0000');

    expect(maskReference('PPO-MH-2026-987654')).toBe('****7654');
  });

  it('neutralizes CSV formulas (CWE-1236) and blocks private records from public exports', () => {
    expect(neutralizeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(neutralizeCsvCell('  +SUM(A1:A2)')).toBe('"\'  +SUM(A1:A2)"');

    const privateRecord = {
      ...OFFICIAL_SOURCES[0],
      isCitizenSubmission: true,
      privateNote: 'do not leak',
    };
    expect(projectPublicSourceRecord(privateRecord)).toBeNull();
    expect(projectPublicSourceRecord({ ...OFFICIAL_SOURCES[0], isPublicView: false })).toBeNull();

    const csv = exportPublicCatalogCsv([OFFICIAL_SOURCES[0], privateRecord]);
    expect(csv).toContain('cpao-central-civil');
    expect(csv).not.toContain('do not leak');

    const draft = buildCorrectionDraft({
      sourceId: 'pfms-gov-portal',
      category: 'outdated_rule_or_version',
      suggestedUrl: 'https://phishing.example.com/fake',
      description: 'My email is test@example.com and old URL redirects unexpectedly.',
    });
    expect(draft.suggestedUrlAccepted).toBe(false);
    expect(draft.markdown).not.toContain('test@example.com');
    expect(draft.markdown).toContain('[BLOCKED:');
    expect(draft.isPublicView).toBe(false);

    const summaryJson = JSON.parse(
      exportPrivateSummaryJson({
        entries: [{ month: '2026-10', expectedAmount: 2000, creditedAmount: 0, status: 'missing', referenceHint: 'PPO987654', note: 'Call 9876543210' }],
        privateNotes: 'UPI rahul@ybl',
      }),
    );
    expect(summaryJson.isPublicView).toBe(false);
    expect(summaryJson.entries[0].referenceHint).toBe('****7654');
    expect(summaryJson.entries[0].note).not.toContain('9876543210');
    expect(summaryJson.privateNotes).not.toContain('rahul@ybl');
  });
});

describe('consent-gated storage adapter', () => {
  it('never writes without explicit consent and clears immediately on opt-out', () => {
    const store = createMemoryStorage();
    const res1 = saveStoredState({ consentToStoreLocally: false, privateNotes: 'secret' }, store);
    expect(res1.saved).toBe(false);
    expect(store.size()).toBe(0);

    const res2 = saveStoredState(
      {
        consentToStoreLocally: true,
        privateNotes: 'PAN ABCDE1234F note',
        entries: [{ id: '1', month: '2026-11', expectedAmount: 1000, creditedAmount: 0, status: 'missing', referenceHint: 'ABC123456', note: '' }],
      },
      store,
    );
    expect(res2.saved).toBe(true);
    expect(store.getItem(STORAGE_KEY)).not.toContain('ABCDE1234F');
    expect(store.getItem(STORAGE_KEY)).toContain('****3456');

    const loaded = loadStoredState(store);
    expect(loaded.state.consentToStoreLocally).toBe(true);
    expect(loaded.state.entries.length).toBe(1);

    saveStoredState({ consentToStoreLocally: false }, store);
    expect(store.size()).toBe(0);
  });

  it('recovers gracefully from corrupt JSON, wrong schemaVersion, and quota errors', () => {
    const store = createMemoryStorage();
    store.setItem(STORAGE_KEY, '{not-json');
    expect(loadStoredState(store).warning).toMatch(/corrupted/i);

    store.setItem(STORAGE_KEY, JSON.stringify({ schemaVersion: SCHEMA_VERSION + 99, consentToStoreLocally: true }));
    expect(loadStoredState(store).warning).toMatch(/older format/i);

    const throwingStore = {
      getItem: () => null,
      setItem: () => { throw new Error('QuotaExceededError'); },
      removeItem: () => {},
    };
    expect(saveStoredState({ consentToStoreLocally: true }, throwingStore).saved).toBe(false);
    expect(clearStoredState(store)).toBe(true);
  });
});
