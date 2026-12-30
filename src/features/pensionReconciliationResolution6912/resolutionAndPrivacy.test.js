import { describe, expect, it } from 'vitest';
import {
  buildCorrectionReportDraft6912,
  buildEscalationPacketDraft6912,
  buildJurisdictionMatrix,
  clearStoredState,
  DEFAULT_SESSION_STATE,
  detectSensitiveData,
  evaluateSourceFreshness,
  exportPrivateSummaryJson6912,
  exportPublicSourcesCsv,
  FEATURE_ID,
  filterStatusExplainers,
  ISSUE_NUMBER,
  listPublicSources,
  loadStoredState,
  maskReferenceLast4,
  neutralizeCsvCell,
  redactSensitiveText,
  resolvePensionRoute,
  sanitizeOfficialUrl,
  saveStoredState,
  SOURCE_MAP,
  STORAGE_KEY,
  summarizeReconciliation,
  SYNTHETIC_SAMPLE_CYCLES,
  toPublicCatalogRecord,
  validateReconciliationCycle,
} from './adapter.js';

function createMemoryStorage(seed = {}) {
  const map = new Map(Object.entries(seed));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
    dump: () => Object.fromEntries(map.entries()),
  };
}

describe('Issue #6912 identity and jurisdiction routing', () => {
  it('uses isolated #6912 feature ID and storage key', () => {
    expect(ISSUE_NUMBER).toBe(6912);
    expect(FEATURE_ID).toBe('pension-disbursement-reconciliation-resolution-6912');
    expect(STORAGE_KEY).toBe('chs_pension_reconciliation_6912_v1');
  });

  it('builds a 4-tier Central/State/District/Local-Body matrix', () => {
    const matrix = buildJurisdictionMatrix(
      { track: 'social_welfare', stateCode: 'KL', setting: 'rural', subScheme: 'old_age' },
      '2026-12-30',
    );
    expect(matrix.map((row) => row.level)).toEqual(['central', 'state', 'district', 'local_body']);
    expect(matrix[0].sourceCount).toBeGreaterThan(0);
    expect(matrix[1].geography).toContain('Kerala');
    expect(matrix[2].responsibility.toLowerCase()).toContain('district');
    expect(matrix[3].responsibility.toLowerCase()).toContain('grama panchayat');
  });

  it('handles Delhi split-department routing and NDMC local-body check', () => {
    const widow = resolvePensionRoute(
      { track: 'social_welfare', stateCode: 'DL', subScheme: 'widow', ndmcArea: 'yes' },
      '2026-12-30',
    );
    expect(widow.primarySources.some((s) => s.id === 'dl-wcd')).toBe(true);
    expect(widow.secondarySources.some((s) => s.id === 'ndmc-local-pension')).toBe(true);
    expect(widow.warnings.join(' ')).toContain('WCD Delhi');

    const oldAge = resolvePensionRoute(
      { track: 'social_welfare', stateCode: 'DL', subScheme: 'old_age', ndmcArea: 'no' },
      '2026-12-30',
    );
    expect(oldAge.primarySources.some((s) => s.id === 'dl-social-welfare')).toBe(true);
  });

  it('surfaces Defence SPARSH, Railways ARPAN, EPFO, and NPS migration/split caveats', () => {
    const sparsh = resolvePensionRoute(
      { track: 'defence_sparsh', sparshMigrated: 'unsure' },
      '2026-12-30',
    );
    expect(sparsh.warnings.join(' ')).toContain('Migration split');

    const arpan = resolvePensionRoute({ track: 'railways_arpan' }, '2026-12-30');
    expect(arpan.warnings.join(' ')).toContain('Decentralized');

    const epfo = resolvePensionRoute({ track: 'epfo_eps95' }, '2026-12-30');
    expect(epfo.primarySources.some((s) => s.id === 'epfigms-grievance')).toBe(true);

    const nps = resolvePensionRoute({ track: 'nps_pfrda' }, '2026-12-30');
    expect(nps.warnings.join(' ')).toContain('Protean');
  });

  it('flags UP quarterly cycle, RJ physical verification, TN migration, WB outage, TG HTTP gap, and OTHER fallback', () => {
    expect(
      resolvePensionRoute({ track: 'social_welfare', stateCode: 'UP' }, '2026-12-30').warnings.join(' '),
    ).toContain('quarterly');
    expect(
      resolvePensionRoute({ track: 'social_welfare', stateCode: 'RJ' }, '2026-12-30').warnings.join(' '),
    ).toContain('physical verification');
    expect(
      resolvePensionRoute({ track: 'state_employee', stateCode: 'TN' }, '2026-12-30').warnings.join(' '),
    ).toContain('cag.gov.in/ae/tamil-nadu/en');
    expect(
      resolvePensionRoute({ track: 'social_welfare', stateCode: 'WB' }, '2026-12-30').warnings.join(' '),
    ).toContain('Jai Bangla');
    expect(
      resolvePensionRoute({ track: 'social_welfare', stateCode: 'TG' }, '2026-12-30').warnings.join(' '),
    ).toContain('plain HTTP');
    expect(
      resolvePensionRoute({ track: 'social_welfare', stateCode: 'OTHER' }, '2026-12-30').warnings.join(' '),
    ).toContain('No dedicated State welfare portal');
  });
});

describe('Source freshness and edge cases', () => {
  it('classifies fresh, aging, outdated, conflicting, unavailable, out_of_scope, missing date, and future clock', () => {
    const base = { sourceKind: 'disbursement_portal', verificationStatus: 'verified', lastVerifiedDate: '2026-12-01' };
    expect(evaluateSourceFreshness(base, '2026-12-15').state).toBe('fresh');
    expect(evaluateSourceFreshness(base, '2027-01-10').state).toBe('aging');
    expect(evaluateSourceFreshness(base, '2027-03-01').state).toBe('outdated');
    expect(evaluateSourceFreshness({ ...base, verificationStatus: 'conflicting' }, '2026-12-15').state).toBe('conflicting');
    expect(evaluateSourceFreshness({ ...base, verificationStatus: 'unavailable' }, '2026-12-15').state).toBe('unavailable');
    expect(evaluateSourceFreshness({ ...base, verificationStatus: 'out_of_scope' }, '2026-12-15').state).toBe('out_of_scope');
    expect(evaluateSourceFreshness({ ...base, lastVerifiedDate: null }, '2026-12-15').state).toBe('unavailable');
    expect(evaluateSourceFreshness({ ...base, lastVerifiedDate: '2027-05-01' }, '2026-12-15').state).toBe('aging');
  });

  it('validates reconciliation cycles and computes paise-safe totals', () => {
    expect(validateReconciliationCycle({ month: '2026-13', expectedRupees: '0', receivedRupees: '-1', status: 'bad' }).ok).toBe(false);
    expect(validateReconciliationCycle({ month: '2026-10', expectedRupees: '2500', receivedRupees: '100', status: 'missing' }).ok).toBe(false);
    expect(validateReconciliationCycle({ month: '2026-10', expectedRupees: '2500', receivedRupees: '2000', status: 'overpaid' }).ok).toBe(false);

    const valid = validateReconciliationCycle({
      month: '2026-10',
      expectedRupees: '1000.10',
      receivedRupees: '400.05',
      status: 'short',
      referenceHint: 'PPO-99887766-1234',
    });
    expect(valid.ok).toBe(true);
    expect(valid.entry.referenceHint).toBe('****1234');
    expect(valid.entry.isPublicView).toBe(false);

    const summary = summarizeReconciliation(SYNTHETIC_SAMPLE_CYCLES);
    expect(summary.totalExpected).toBe(12500);
    expect(summary.totalReceived).toBe(4000);
    expect(summary.netShortfall).toBe(8500);
    expect(summary.hasSynthetic).toBe(true);
  });

  it('filters status explainers by exact category and query', () => {
    const bankRows = filterStatusExplainers('npci', 'Bank / DBT');
    expect(bankRows.length).toBeGreaterThan(0);
    expect(filterStatusExplainers('nonexistent-xyz-term', 'all')).toEqual([]);
  });
});

describe('Privacy, URL safety, CSV neutralization, and consent-gated storage', () => {
  it('detects and redacts sensitive personal identifiers and control bytes', () => {
    const raw = 'OTP: 482910 mail test@example.com upi ravi@okaxis PAN ABCDE1234F IFSC SBIN0001234 Aadhaar 1234 5678 9012 Acct 987654321012 Phone 9876543210\u0007';
    expect(detectSensitiveData(raw).length).toBeGreaterThanOrEqual(7);
    const cleaned = redactSensitiveText(raw, 600);
    expect(cleaned).not.toContain('482910');
    expect(cleaned).not.toContain('test@example.com');
    expect(cleaned).not.toContain('ravi@okaxis');
    expect(cleaned).not.toContain('ABCDE1234F');
    expect(cleaned).not.toContain('SBIN0001234');
    expect(cleaned).not.toContain('1234 5678 9012');
    expect(cleaned).not.toContain('987654321012');
    expect(cleaned).not.toContain('9876543210');
    expect(cleaned).not.toContain('\u0007');
    expect(maskReferenceLast4('AB/1234-9988')).toBe('****9988');
  });

  it('enforces official HTTPS host allowlist and CWE-1236 CSV neutralization', () => {
    expect(sanitizeOfficialUrl('https://pfms.gov.in/')).toBe('https://pfms.gov.in/');
    expect(sanitizeOfficialUrl('http://pfms.gov.in/')).toBeNull();
    expect(sanitizeOfficialUrl('https://user:pass@pfms.gov.in/')).toBeNull();
    expect(sanitizeOfficialUrl('https://evil.example.com/')).toBeNull();
    expect(neutralizeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(neutralizeCsvCell('+1+1')).toBe("'+1+1");
  });

  it('isolates public catalog exports and stamps #6912 on drafts and JSON export', () => {
    expect(toPublicCatalogRecord({ isPublicView: false, title: 'Private' })).toBeNull();
    expect(toPublicCatalogRecord({ isPublicView: true, userSubmitted: true, title: 'User' })).toBeNull();
    expect(toPublicCatalogRecord({ isPublicView: true, url: 'https://evil.example.com/' })).toBeNull();

    const csv = exportPublicSourcesCsv('2026-12-30');
    expect(csv).toContain('issuingAuthority');
    expect(csv).not.toContain('privateNotes');

    const packet = buildEscalationPacketDraft6912(
      { track: 'central_civil', stateCode: 'MH' },
      SYNTHETIC_SAMPLE_CYCLES,
      ['ppo-sanction-copy'],
      'Call me at 9876543210',
      '2026-12-30',
    );
    expect(packet.text).toContain('ISSUE #6912');
    expect(packet.text).not.toContain('9876543210');
    expect(packet.isPublicView).toBe(false);

    const report = buildCorrectionReportDraft6912(
      {
        sourceId: Object.keys(SOURCE_MAP)[0],
        category: 'broken_or_moved_url',
        officialUrl: 'https://pensionersportal.gov.in/',
        description: 'Notice updated after circular check. Contact ravi@example.com for details.',
      },
      '2026-12-30',
    );
    expect(report.ok).toBe(true);
    expect(report.draft.text).toContain('Issue #6912');
    expect(report.draft.text).not.toContain('ravi@example.com');

    const badReport = buildCorrectionReportDraft6912(
      {
        sourceId: Object.keys(SOURCE_MAP)[0],
        category: 'broken_or_moved_url',
        officialUrl: 'https://phishing.example.com/',
        description: 'Short',
      },
      '2026-12-30',
    );
    expect(badReport.ok).toBe(false);
    expect(badReport.fieldErrors.officialUrl).toBeTruthy();
    expect(badReport.fieldErrors.description).toBeTruthy();

    const exported = JSON.parse(
      exportPrivateSummaryJson6912(
        { ...DEFAULT_SESSION_STATE, privateNotes: 'PAN ABCDE1234F', entries: SYNTHETIC_SAMPLE_CYCLES },
        '2026-12-30',
      ),
    );
    expect(exported.issueNumber).toBe(6912);
    expect(exported.feature).toBe(FEATURE_ID);
    expect(exported.isPublicView).toBe(false);
    expect(exported.privateNotes).not.toContain('ABCDE1234F');
  });

  it('defaults to memory-only storage and recovers cleanly from corrupted, outdated, or failing storage', () => {
    const store = createMemoryStorage();
    expect(saveStoredState(DEFAULT_SESSION_STATE, store).saved).toBe(false);
    expect(store.dump()).toEqual({});

    const saved = saveStoredState(
      { ...DEFAULT_SESSION_STATE, consentToStoreLocally: true, privateNotes: 'Aadhaar 1234 5678 9012' },
      store,
    );
    expect(saved.saved).toBe(true);
    expect(store.dump()[STORAGE_KEY]).not.toContain('1234 5678 9012');

    clearStoredState(store);
    expect(store.dump()[STORAGE_KEY]).toBeUndefined();

    const corrupt = createMemoryStorage({ [STORAGE_KEY]: '{not-json' });
    const corruptLoaded = loadStoredState(corrupt);
    expect(corruptLoaded.warning).toContain('corrupted');
    expect(corrupt.dump()[STORAGE_KEY]).toBeUndefined();

    const outdated = createMemoryStorage({ [STORAGE_KEY]: JSON.stringify({ schemaVersion: 99 }) });
    expect(loadStoredState(outdated).warning).toContain('outdated schema');

    const brokenStore = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('quota');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
    };
    expect(loadStoredState(brokenStore).warning).toContain('unavailable');
    expect(
      saveStoredState({ ...DEFAULT_SESSION_STATE, consentToStoreLocally: true }, brokenStore).error,
    ).toContain('Could not save');
  });

  it('lists only allowlisted public sources', () => {
    const sources = listPublicSources('2026-12-30', { level: 'central' });
    expect(sources.length).toBeGreaterThan(0);
    for (const src of sources) {
      expect(src.isPublicView).toBe(true);
      if (src.url) expect(sanitizeOfficialUrl(src.url)).toBeTruthy();
    }
  });
});
