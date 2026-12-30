import { describe, expect, it } from 'vitest';
import {
  ILLUSTRATIVE_ADVISORIES,
  OFFICIAL_PUBLIC_INSTRUCTIONS,
  OFFICIAL_SOURCES,
  STATE_PROFILES,
} from './catalog.js';
import {
  buildAuthoritySummaryText,
  buildPublicSourceCsv,
  evaluateAdvisoryState,
  evaluateFreshness,
  evaluateSourceRecord,
  filterAdvisories,
  resolveDistrictContactState,
  resolveHubView,
  validateCorrectionDraft,
} from './advisoryEngine.js';
import {
  detectProhibitedHandlingTerms,
  escapeCsvCell,
  getSafeEmergencyTelHref,
  redactSensitiveText,
  toPublicSourceRecord,
  validateOfficialUrl,
} from './privacy.js';
import {
  validateAdvisoryRecord,
  validateSourceRecord,
} from './schema.js';
import {
  clearPreferences,
  createDefaultPreferences,
  loadPreferences,
  savePreferences,
} from './storage.js';
import { HUB_COPY, HUB_LANGUAGES } from './translations.js';

const REF_DATE = '2026-12-30';

function createMemoryStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    _store: store,
  };
}

describe('catalog integrity and safety guardrails', () => {
  it('validates every official source record and allowlists every non-null URL', () => {
    for (const source of OFFICIAL_SOURCES) {
      const schemaCheck = validateSourceRecord(source);
      expect(schemaCheck.valid, `${source.id}: ${schemaCheck.errors.join(', ')}`).toBe(true);
      if (source.url !== null) {
        const urlCheck = validateOfficialUrl(source.url);
        expect(urlCheck.valid, `${source.id}: ${urlCheck.reason}`).toBe(true);
      } else {
        expect(source.verificationStatus).toBe('unavailable');
      }
    }
  });

  it('validates every illustrative advisory lifecycle record', () => {
    for (const advisory of ILLUSTRATIVE_ADVISORIES) {
      const check = validateAdvisoryRecord(advisory);
      expect(check.valid, `${advisory.id}: ${check.errors.join(', ')}`).toBe(true);
      expect(advisory.isIllustrative).toBe(true);
    }
  });

  it('contains zero chemical-handling, neutralisation, or site-entry instructions anywhere in catalog or copy', () => {
    const texts = [
      ...OFFICIAL_PUBLIC_INSTRUCTIONS.dos,
      ...OFFICIAL_PUBLIC_INSTRUCTIONS.donts,
      ...OFFICIAL_SOURCES.map((s) => `${s.title} ${s.notes} ${s.conflictOrGapNote || ''}`),
      ...ILLUSTRATIVE_ADVISORIES.map(
        (a) =>
          `${a.title} ${a.plainLanguageSummary} ${a.technicalSummary} ${a.affectedAreaSummary} ${a.withdrawalReason || ''}`
      ),
      ...STATE_PROFILES.map((p) => p.districtNote),
      buildAuthoritySummaryText({ stateCode: 'MH', referenceDate: REF_DATE }),
    ];

    for (const text of texts) {
      expect(detectProhibitedHandlingTerms(text), `Flagged text: ${text}`).toEqual([]);
    }
  });

  it('catches prohibited chemical-handling and site-entry instructions when present', () => {
    expect(detectProhibitedHandlingTerms('Neutralise the acid spill with lime')).not.toEqual([]);
    expect(detectProhibitedHandlingTerms('Pour bleach over the chemical leak')).not.toEqual([]);
    expect(detectProhibitedHandlingTerms('Enter the factory to check the cylinder')).not.toEqual([]);
    expect(detectProhibitedHandlingTerms('Close the ammonia valve carefully')).not.toEqual([]);
    expect(detectProhibitedHandlingTerms('Administer an antidote immediately')).not.toEqual([]);
  });
});

describe('URL allowlist and privacy protections', () => {
  it('rejects non-HTTPS, lookalike hosts, embedded credentials, and unsafe schemes', () => {
    expect(validateOfficialUrl('http://cpcb.gov.in/').valid).toBe(false);
    expect(validateOfficialUrl('https://cpcb.gov.in.evil.example/').valid).toBe(false);
    expect(validateOfficialUrl('https://user:pass@cpcb.gov.in/').valid).toBe(false);
    expect(validateOfficialUrl('javascript:alert(1)').valid).toBe(false);
    expect(validateOfficialUrl('data:text/html,hi').valid).toBe(false);
    expect(validateOfficialUrl('https://sachet.ndma.gov.in/').valid).toBe(true);
  });

  it('restricts emergency tel links strictly to statutory shortcodes', () => {
    expect(getSafeEmergencyTelHref('112')).toBe('tel:112');
    expect(getSafeEmergencyTelHref('101')).toBe('tel:101');
    expect(getSafeEmergencyTelHref('108')).toBe('tel:108');
    expect(getSafeEmergencyTelHref('9876543210')).toBe('');
    expect(getSafeEmergencyTelHref('022-22694725')).toBe('');
  });

  it('redacts PII and secrets and neutralizes spreadsheet formula injection', () => {
    const { redacted, findings, changed } = redactSensitiveText(
      'My name is Asha Rao, phone 9876543210, email a@b.org, Aadhaar 1234 5678 9012, FIR: 123/2026'
    );
    expect(changed).toBe(true);
    expect(findings.length).toBeGreaterThan(0);
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('a@b.org');
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('Asha Rao');

    expect(escapeCsvCell('=CMD|"/C calc"!A0')).toBe('"\'=CMD|""/C calc""!A0"');
    expect(escapeCsvCell('  +SUM(A1:A2)')).toBe('"\'+SUM(A1:A2)"');
    expect(escapeCsvCell('-1+2')).toBe('"\'-1+2"');
    expect(escapeCsvCell('@malicious')).toBe('"\'@malicious"');
  });

  it('isolates public catalog exports from private or non-allowlisted records', () => {
    expect(toPublicSourceRecord({ ...OFFICIAL_SOURCES[0], isPublicView: false })).toBeNull();
    expect(toPublicSourceRecord({ ...OFFICIAL_SOURCES[0], userSubmitted: true })).toBeNull();
    expect(toPublicSourceRecord({ ...OFFICIAL_SOURCES[0], userNotes: 'private note' })).toBeNull();
    expect(toPublicSourceRecord({ ...OFFICIAL_SOURCES[0], url: 'https://evil.example/' })).toBeNull();
    expect(
      toPublicSourceRecord({ ...OFFICIAL_SOURCES[0], notes: 'Contact 9876543210 directly' })
    ).toBeNull();
    const csv = buildPublicSourceCsv(OFFICIAL_SOURCES, REF_DATE);
    expect(csv).toContain('sachet.ndma.gov.in');
    expect(csv).toContain('mp-sdma-unavailable');
  });
});

describe('freshness, withdrawn, conflicting, and unavailable states', () => {
  it('classifies freshness accurately against category thresholds', () => {
    expect(
      evaluateFreshness({ category: 'affected_area_notice', lastVerifiedDate: '2026-12-29' }, REF_DATE).state
    ).toBe('fresh');
    expect(
      evaluateFreshness({ category: 'affected_area_notice', lastVerifiedDate: '2026-12-20' }, REF_DATE).state
    ).toBe('aging');
    expect(
      evaluateFreshness({ category: 'affected_area_notice', lastVerifiedDate: '2026-10-20' }, REF_DATE).state
    ).toBe('stale');
    expect(
      evaluateFreshness({ category: 'affected_area_notice', lastVerifiedDate: null }, REF_DATE).state
    ).toBe('unknown');
  });

  it('keeps older repo-verified safety directorate records honestly marked stale/outdated', () => {
    const mhDish = OFFICIAL_SOURCES.find((s) => s.id === 'ma-dish');
    const evaluated = evaluateSourceRecord(mhDish, REF_DATE);
    expect(evaluated.effectiveStatus).toBe('outdated');
    expect(evaluated.freshness.state).toBe('stale');
  });

  it('handles withdrawn alerts transparently and supports hiding them via filter', () => {
    const withdrawn = ILLUSTRATIVE_ADVISORIES.find((a) => a.id === 'demo-withdrawn-002');
    const evaluated = evaluateAdvisoryState(withdrawn, REF_DATE);
    expect(evaluated.displayStatus).toBe('withdrawn');
    expect(evaluated.flags.isWithdrawn).toBe(true);
    expect(evaluated.resolutionGuidance).toContain('withdrawn');

    const withWithdrawn = filterAdvisories(ILLUSTRATIVE_ADVISORIES, { includeWithdrawn: true }, REF_DATE);
    const withoutWithdrawn = filterAdvisories(ILLUSTRATIVE_ADVISORIES, { includeWithdrawn: false }, REF_DATE);
    expect(withWithdrawn.some((a) => a.id === 'demo-withdrawn-002')).toBe(true);
    expect(withoutWithdrawn.some((a) => a.id === 'demo-withdrawn-002')).toBe(false);
  });

  it('surfaces conflicting updates side-by-side without picking a winner silently', () => {
    const conflict = ILLUSTRATIVE_ADVISORIES.find((a) => a.id === 'demo-conflicting-003');
    const evaluated = evaluateAdvisoryState(conflict, REF_DATE);
    expect(evaluated.displayStatus).toBe('conflicting');
    expect(evaluated.flags.hasConflict).toBe(true);
    expect(evaluated.conflictingUpdates).toHaveLength(2);
    expect(evaluated.resolutionGuidance).toContain('SACHET');
  });

  it('reports unavailable district contacts and unavailable sources without inventing details', () => {
    const district = resolveDistrictContactState('MP', REF_DATE);
    expect(district.status).toBe('unavailable');
    expect(district.directPhone).toBeNull();
    expect(district.directEmail).toBeNull();
    expect(district.operatingHours).toBeNull();
    expect(district.responseTimeline).toBeNull();
    expect(district.fallbackSources[0].safeUrl).toBe('https://igod.gov.in/');

    const unavailAdv = ILLUSTRATIVE_ADVISORIES.find((a) => a.id === 'demo-unavailable-005');
    const evaluated = evaluateAdvisoryState(unavailAdv, REF_DATE);
    expect(evaluated.displayStatus).toBe('unavailable');
    expect(evaluated.source.safeUrl).toBe('');
  });

  it('resolves loading, error, empty, stale, and unavailable-source hub view states', () => {
    expect(resolveHubView({ forceState: 'loading', referenceDate: REF_DATE }).viewState).toBe('loading');
    expect(resolveHubView({ forceState: 'error', referenceDate: REF_DATE }).viewState).toBe('error');
    expect(resolveHubView({ forceState: 'empty', referenceDate: REF_DATE }).viewState).toBe('empty');
    expect(resolveHubView({ forceState: 'stale', referenceDate: REF_DATE }).hasStale).toBe(true);
    expect(
      resolveHubView({ forceState: 'unavailable-source', referenceDate: REF_DATE }).hasUnavailable
    ).toBe(true);
    expect(
      resolveHubView({ filters: { includeDemoRecords: false }, referenceDate: REF_DATE }).viewState
    ).toBe('empty');
  });
});

describe('correction draft validation', () => {
  it('rejects unofficial URLs, bad dates, short notes, and prohibited handling steps', () => {
    const badUrl = validateCorrectionDraft({
      sourceId: 'cpcb-main',
      category: 'broken_or_moved_url',
      replacementUrl: 'https://unofficial.example.com/cpcb',
      notes: 'Portal link moved to a different address.',
    });
    expect(badUrl.valid).toBe(false);
    expect(badUrl.errors.replacementUrl).toBeTruthy();

    const badDate = validateCorrectionDraft({
      sourceId: 'cpcb-main',
      category: 'broken_or_moved_url',
      observedDate: '2026-02-31',
      notes: 'Observed broken redirect on official page.',
    });
    expect(badDate.valid).toBe(false);
    expect(badDate.errors.observedDate).toBeTruthy();

    const prohibited = validateCorrectionDraft({
      sourceId: 'cpcb-main',
      category: 'safety_scope_concern',
      notes: 'Please add steps to neutralise the spill using baking soda.',
    });
    expect(prohibited.valid).toBe(false);
    expect(prohibited.errors.notes).toContain('chemical-handling');
  });

  it('produces a local redacted non-public draft for valid input', () => {
    const result = validateCorrectionDraft({
      sourceId: 'ndma-sachet',
      category: 'outdated_jurisdiction_or_contact',
      observedDate: '2026-12-29',
      replacementUrl: 'https://sachet.ndma.gov.in/',
      notes: 'Verified redirect on portal. Call 9876543210 was printed wrongly.',
    });
    expect(result.valid).toBe(true);
    expect(result.draftRecord.isPublicView).toBe(false);
    expect(result.draftRecord.submittedToServer).toBe(false);
    expect(result.draftRecord.notes).not.toContain('9876543210');
  });
});

describe('storage privacy defaults and recovery', () => {
  it('stays memory-only unless opted in and clears on revoke', () => {
    const storage = createMemoryStorage();
    const initial = loadPreferences(storage);
    expect(initial.state.consentToStoreLocally).toBe(false);

    const noConsentSave = savePreferences({ ...createDefaultPreferences(), language: 'hi' }, storage);
    expect(noConsentSave.saved).toBe(false);
    expect(storage._store.size).toBe(0);

    const optedInSave = savePreferences(
      { ...createDefaultPreferences(), consentToStoreLocally: true, language: 'ta', lowBandwidthMode: true },
      storage
    );
    expect(optedInSave.saved).toBe(true);
    const reloaded = loadPreferences(storage);
    expect(reloaded.state.language).toBe('ta');
    expect(reloaded.state.lowBandwidthMode).toBe(true);

    clearPreferences(storage);
    expect(storage._store.size).toBe(0);
  });

  it('recovers cleanly from corrupted JSON, schema mismatch, and throwing storage', () => {
    const badJson = createMemoryStorage({ chs_industrial_incident_hub_8033_v1: '{broken' });
    expect(loadPreferences(badJson).notice).toContain('could not be read');

    const badSchema = createMemoryStorage({
      chs_industrial_incident_hub_8033_v1: JSON.stringify({ schemaVersion: 99, consentToStoreLocally: true }),
    });
    expect(loadPreferences(badSchema).notice).toContain('outdated');

    const throwingStorage = {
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
    expect(loadPreferences(throwingStorage).state.consentToStoreLocally).toBe(false);
    expect(
      savePreferences({ ...createDefaultPreferences(), consentToStoreLocally: true }, throwingStorage).saved
    ).toBe(false);
  });
});

describe('multilingual parity', () => {
  function keyPaths(obj, prefix = '') {
    return Object.entries(obj).flatMap(([k, v]) =>
      v && typeof v === 'object' ? keyPaths(v, `${prefix}${k}.`) : [`${prefix}${k}`]
    );
  }

  it('provides matching UI translation keys across en, hi, bn, and ta', () => {
    const baseKeys = keyPaths(HUB_COPY.en).sort();
    for (const lang of HUB_LANGUAGES) {
      expect(HUB_COPY[lang.code], `Missing language ${lang.code}`).toBeTruthy();
      expect(keyPaths(HUB_COPY[lang.code]).sort(), `Key mismatch for ${lang.code}`).toEqual(baseKeys);
    }
  });
});
