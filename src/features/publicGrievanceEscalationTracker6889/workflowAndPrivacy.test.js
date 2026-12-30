import { describe, expect, it } from 'vitest';
import {
  DEFAULT_GUIDE_INPUT,
  DEFAULT_REFERENCE_DATE,
  SCHEMA_VERSION,
  STORAGE_KEY,
  isValidIsoDate,
  pickPersistableState,
  validateCorrectionDraft,
  validateGuideInput,
  validateTimelineInput,
} from './schema.js';
import {
  ALLOWED_OFFICIAL_HOSTS,
  buildPublicCatalogCsv,
  inspectAndRedactText,
  neutralizeCsvCell,
  toPublicSourceRecord,
  validateOfficialUrl,
} from './privacy.js';
import { OFFICIAL_SOURCES, getLocalSource, getStateSource } from './sources.js';
import {
  clearLocalPreferences,
  loadLocalPreferences,
  saveLocalPreferences,
} from './storage.js';
import {
  buildCorrectionReportDraft,
  buildPrivatePreparationPacket,
  calculateTimelineWindows,
  evaluateSourceFreshness,
  filterSources,
  filterStatusExplanations,
  resolveGrievanceWorkflow,
} from './workflowEngine.js';

function createMemoryStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
    _map: store,
  };
}

describe('schema validation', () => {
  it('validates ISO dates strictly and rejects impossible calendar dates', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('30-12-2026')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
  });

  it('rejects missing/invalid guide input fields and falls back safely', () => {
    const res = validateGuideInput({ authorityTier: 'invalid', stateCode: '', areaType: 'mars' });
    expect(res.valid).toBe(false);
    expect(res.errors.authorityTier).toBeTruthy();
    expect(res.errors.stateCode).toBeTruthy();
    expect(res.errors.areaType).toBeTruthy();
    expect(res.input.stateCode).toBe('OTHER');
  });

  it('rejects invalid timeline dates, closure before filing, and out-of-range holiday buffers', () => {
    expect(validateTimelineInput({}).valid).toBe(false);
    expect(
      validateTimelineInput({ filingDate: '2026-12-20', closureDate: '2026-12-10' }).errors.closureDate
    ).toBeTruthy();
    expect(
      validateTimelineInput({ filingDate: '2026-12-01', holidayBufferDays: 90 }).errors.holidayBufferDays
    ).toBeTruthy();
    expect(
      validateTimelineInput({ filingDate: '2026-12-01', holidayBufferDays: 2.5 }).errors.holidayBufferDays
    ).toBeTruthy();
  });

  it('validates correction drafts and enforces minimum non-sensitive description length', () => {
    expect(validateCorrectionDraft({ sourceId: 'central-cpgrams-2024', category: 'outdated_timeline', description: 'too short' }).valid).toBe(false);
    expect(
      validateCorrectionDraft({
        sourceId: 'central-cpgrams-2024',
        category: 'outdated_timeline',
        observedDate: '2026-12-30',
        description: 'Ministry FAQ still cites legacy 30-day timeline instead of 21 days.',
      }).valid
    ).toBe(true);
  });
});

describe('privacy safeguards & URL allowlist', () => {
  it('ensures every non-null catalog sourceUrl is credential-free HTTPS on ALLOWED_OFFICIAL_HOSTS', () => {
    const hostSet = new Set(ALLOWED_OFFICIAL_HOSTS);
    for (const source of OFFICIAL_SOURCES) {
      if (source.sourceUrl === null) continue;
      const check = validateOfficialUrl(source.sourceUrl);
      expect(check.valid, `${source.id}: ${source.sourceUrl} -> ${check.reason}`).toBe(true);
      expect(hostSet.has(new URL(check.url).hostname)).toBe(true);
    }
  });

  it('rejects HTTP, javascript:, embedded credentials, control chars, and non-allowlisted domains', () => {
    expect(validateOfficialUrl('http://pgportal.gov.in/').valid).toBe(false);
    expect(validateOfficialUrl('javascript:alert(1)').valid).toBe(false);
    expect(validateOfficialUrl('https://user:pass@pgportal.gov.in/').valid).toBe(false);
    expect(validateOfficialUrl('https://example.com/fake-gov').valid).toBe(false);
    expect(validateOfficialUrl('https://pgportal.gov.in/\tpath').valid).toBe(false);
    const stripped = validateOfficialUrl('https://pgportal.gov.in/status?token=secret#frag');
    expect(stripped.valid).toBe(true);
    expect(stripped.url).toBe('https://pgportal.gov.in/status');
  });

  it('detects and redacts sensitive identifiers, portal codes, UPI, IFSC, OTPs, and HTML tags', () => {
    const sample =
      '<script>alert(1)</script> Name: Ravi Kumar, Aadhaar 1234 5678 9012, Phone +91 9876543210, ' +
      'email ravi@example.com, PAN ABCDE1234F, OTP: 482910, UPI ravi@oksbi, IFSC SBIN0001234, ' +
      'Ref: GRV-2026-991122, CPGRAMS DARPG/E/2026/0012345, account: 123456789012, coords 19.0760, 72.8777';
    const result = inspectAndRedactText(sample);
    expect(result.hadRedactions).toBe(true);
    expect(result.text).not.toContain('<script>');
    expect(result.text).not.toContain('Ravi Kumar');
    expect(result.text).not.toContain('1234 5678 9012');
    expect(result.text).not.toContain('9876543210');
    expect(result.text).not.toContain('ravi@example.com');
    expect(result.text).not.toContain('ABCDE1234F');
    expect(result.text).not.toContain('482910');
    expect(result.text).not.toContain('ravi@oksbi');
    expect(result.text).not.toContain('SBIN0001234');
    expect(result.text).not.toContain('GRV-2026-991122');
    expect(result.text).not.toContain('DARPG/E/2026/0012345');
    expect(result.text).not.toContain('123456789012');
    expect(result.text).not.toContain('19.0760');
  });

  it('neutralizes CSV formula injection (CWE-1236) and omits private user fields', () => {
    expect(neutralizeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(neutralizeCsvCell('+1+1')).toBe('"\'+1+1"');
    expect(neutralizeCsvCell('-10')).toBe('"\'-10"');
    expect(neutralizeCsvCell('@SUM(A1)')).toBe('"\'@SUM(A1)"');

    const projected = toPublicSourceRecord({
      ...OFFICIAL_SOURCES[0],
      caseNote: 'SECRET PRIVATE NOTE',
      aadhaar: '123456789012',
    });
    expect(projected.caseNote).toBeUndefined();
    expect(projected.aadhaar).toBeUndefined();

    const csv = buildPublicCatalogCsv([
      { ...OFFICIAL_SOURCES[0], title: '=HYPERLINK("https://evil.test")', caseNote: 'PRIVATE_LEAK' },
    ]);
    expect(csv).not.toContain('PRIVATE_LEAK');
    expect(csv).toContain('"\'=HYPERLINK');
  });
});

describe('storage privacy & graceful recovery', () => {
  it('defaults to memory-only and persists strictly allowlisted fields on explicit opt-in', () => {
    const storage = createMemoryStorage();
    expect(loadLocalPreferences(storage).consentToStoreLocally).toBe(false);

    const saveRes = saveLocalPreferences(
      {
        consentToStoreLocally: true,
        guideInput: { ...DEFAULT_GUIDE_INPUT, stateCode: 'BR' },
        checkedDocIds: ['doc-authority-notice', 'bad id with spaces'],
        caseNote: 'NEVER_SAVE_THIS',
        referenceHint: 'GRV-999999',
      },
      storage
    );
    expect(saveRes.ok).toBe(true);
    const rawSaved = storage._map.get(STORAGE_KEY);
    expect(rawSaved).toBeTruthy();
    expect(rawSaved).not.toContain('NEVER_SAVE_THIS');
    expect(rawSaved).not.toContain('GRV-999999');
    expect(rawSaved).not.toContain('bad id with spaces');

    const loaded = loadLocalPreferences(storage);
    expect(loaded.consentToStoreLocally).toBe(true);
    expect(loaded.guideInput.stateCode).toBe('BR');
    expect(loaded.checkedDocIds).toEqual(['doc-authority-notice']);

    const picked = pickPersistableState({ consentToStoreLocally: true, note: 'hidden' });
    expect(picked.schemaVersion).toBe(SCHEMA_VERSION);
    expect(picked.note).toBeUndefined();

    clearLocalPreferences(storage);
    expect(storage._map.has(STORAGE_KEY)).toBe(false);
  });

  it('recovers cleanly from corrupted JSON, schema mismatch, blocked storage, and QuotaExceededError', () => {
    const corrupt = createMemoryStorage({ [STORAGE_KEY]: '{not-valid-json' });
    const loadedCorrupt = loadLocalPreferences(corrupt);
    expect(loadedCorrupt.storageError).toBe(true);
    expect(loadedCorrupt.consentToStoreLocally).toBe(false);
    expect(corrupt._map.has(STORAGE_KEY)).toBe(false);

    const oldSchema = createMemoryStorage({
      [STORAGE_KEY]: JSON.stringify({ schemaVersion: '0.0.1', consentToStoreLocally: true }),
    });
    expect(loadLocalPreferences(oldSchema).storageError).toBe(true);

    const blocked = {
      getItem: () => {
        throw new Error('Blocked');
      },
      setItem: () => {
        const err = new Error('Quota');
        err.name = 'QuotaExceededError';
        throw err;
      },
      removeItem: () => {
        throw new Error('Blocked');
      },
    };
    expect(loadLocalPreferences(blocked).storageError).toBe(true);
    const quotaRes = saveLocalPreferences({ consentToStoreLocally: true, guideInput: DEFAULT_GUIDE_INPUT }, blocked);
    expect(quotaRes.ok).toBe(false);
    expect(quotaRes.notice.toLowerCase()).toContain('quota');
  });
});

describe('workflow engine: jurisdictions, edge cases, freshness, timelines, and drafts', () => {
  it('routes central, state, district, and local-body variations accurately', () => {
    const central = resolveGrievanceWorkflow({ authorityTier: 'central', stateCode: 'MH' });
    expect(central.primarySource.id).toBe('central-cpgrams-2024');
    expect(central.primarySource.verificationStatus).toBe('conflicting');
    expect(central.alerts.some((a) => a.id === 'alert-conflicting-info')).toBe(true);

    const bihar = resolveGrievanceWorkflow({ authorityTier: 'state', stateCode: 'BR' });
    expect(bihar.primarySource.id).toBe('state-br-lokshikayat');
    expect(bihar.primarySource.slaDays).toBe(60);

    const haryana = resolveGrievanceWorkflow({ authorityTier: 'state', stateCode: 'HR' });
    expect(haryana.primarySource.sourceUrl).toBeNull();
    expect(haryana.primarySource.safeSourceUrl).toBeNull();
    expect(haryana.primarySource.verificationStatus).toBe('unavailable');

    const delhi = resolveGrievanceWorkflow({ authorityTier: 'state', stateCode: 'DL' });
    expect(delhi.alerts.some((a) => a.id === 'alert-delhi-split')).toBe(true);

    const cantonment = resolveGrievanceWorkflow({
      authorityTier: 'local',
      stateCode: 'MH',
      areaType: 'cantonment_ut',
    });
    expect(cantonment.primarySource.id).toBe('local-cantonment-ut');
    expect(cantonment.alerts.some((a) => a.id === 'alert-cantonment-split')).toBe(true);

    const other = resolveGrievanceWorkflow({ authorityTier: 'state', stateCode: 'OTHER' });
    expect(other.primarySource.id).toBe('state-other-fallback');
    expect(getStateSource('UNKNOWN').id).toBe('state-other-fallback');
    expect(getLocalSource('rural').id).toBe('local-rural-panchayat');
  });

  it('triggers specialized statutory/sector tracks and safety alerts', () => {
    const urgent = resolveGrievanceWorkflow({ isUrgentOrSafetyRisk: true });
    expect(urgent.alerts.some((a) => a.severity === 'critical' && a.body.includes('112'))).toBe(true);

    const bank = resolveGrievanceWorkflow({
      grievanceCategory: 'banking_financial',
      priorEntityComplaintDone: false,
    });
    expect(bank.primarySource.id).toBe('central-rbi-cms');
    expect(bank.alerts.some((a) => a.id === 'alert-rbi-prerequisite')).toBe(true);

    const rti = resolveGrievanceWorkflow({ grievanceCategory: 'rti_information' });
    expect(rti.primarySource.id).toBe('central-rti-online');

    const missingAck = resolveGrievanceWorkflow({
      currentStage: 'overdue_no_reply',
      hasAcknowledgement: false,
    });
    expect(missingAck.checklist.some((item) => item.id === 'doc-lost-ack-fallback')).toBe(true);
    expect(missingAck.alerts.some((a) => a.id === 'alert-missing-ack')).toBe(true);
  });

  it('evaluates source freshness across fresh, aging, outdated, superseded, and future dates', () => {
    const cpgrams = OFFICIAL_SOURCES.find((s) => s.id === 'central-cpgrams-2024');
    expect(evaluateSourceFreshness(cpgrams, '2026-12-30').level).toBe('fresh');
    expect(evaluateSourceFreshness(cpgrams, '2027-03-15').level).toBe('aging');
    expect(evaluateSourceFreshness(cpgrams, '2027-06-01').level).toBe('outdated');
    expect(evaluateSourceFreshness(cpgrams, '2026-12-01').level).toBe('unknown');

    const legacy = OFFICIAL_SOURCES.find((s) => s.id === 'central-cpgrams-legacy-30d');
    expect(evaluateSourceFreshness(legacy, DEFAULT_REFERENCE_DATE).level).toBe('outdated');

    expect(evaluateSourceFreshness({ category: 'state_portal', lastVerifiedDate: null }).level).toBe('unknown');
  });

  it('calculates illustrative SLA and appeal windows honestly across edge cases', () => {
    const cpgrams = resolveGrievanceWorkflow({ authorityTier: 'central' }).primarySource;

    const overdue = calculateTimelineWindows(
      { filingDate: '2026-12-01', referenceDate: '2026-12-30', holidayBufferDays: 2 },
      cpgrams
    );
    expect(overdue.ok).toBe(true);
    expect(overdue.isBindingLegalDate).toBe(false);
    expect(overdue.slaWindow.dueDate).toBe('2026-12-24');
    expect(overdue.slaWindow.status).toBe('overdue');

    const expiredAppeal = calculateTimelineWindows(
      { closureDate: '2026-11-15', referenceDate: '2026-12-30', holidayBufferDays: 0 },
      cpgrams
    );
    expect(expiredAppeal.appealWindow.status).toBe('expired');

    const unmapped = resolveGrievanceWorkflow({ authorityTier: 'district' }).primarySource;
    const gapCalc = calculateTimelineWindows(
      { filingDate: '2026-12-10', referenceDate: '2026-12-30' },
      unmapped
    );
    expect(gapCalc.ok).toBe(true);
    expect(gapCalc.slaWindow.status).toBe('rule_unavailable');
  });

  it('marks private packets and correction drafts as non-public and redacts PII', () => {
    const wf = resolveGrievanceWorkflow({ authorityTier: 'central' });
    const packet = buildPrivatePreparationPacket({
      workflow: wf,
      checkedDocIds: ['doc-authority-notice'],
      referenceHint: 'GRV-2026-123456',
      caseNote: 'My phone is 9876543210 and Aadhaar 1234 5678 9012.',
    });
    expect(packet.isPublicView).toBe(false);
    expect(packet.transmittedToServer).toBe(false);
    expect(packet.officialSubmission).toBe(false);
    expect(packet.hadRedactions).toBe(true);
    expect(packet.text).not.toContain('9876543210');
    expect(packet.text).not.toContain('1234 5678 9012');

    const badDraft = buildCorrectionReportDraft({
      sourceId: 'central-cpgrams-2024',
      category: 'broken_or_changed_url',
      proposedUrl: 'https://unofficial-helper.example.org/claim',
      description: 'URL moved to another official site recently.',
    });
    expect(badDraft.ok).toBe(false);
    expect(badDraft.errors.proposedUrl).toBeTruthy();

    const goodDraft = buildCorrectionReportDraft({
      sourceId: 'central-cpgrams-2024',
      category: 'outdated_timeline',
      observedDate: '2026-12-30',
      proposedUrl: 'https://pgportal.gov.in/',
      description: 'Observed mismatch; call me on 9876543210 for details.',
    });
    expect(goodDraft.ok).toBe(true);
    expect(goodDraft.draft.isPublicView).toBe(false);
    expect(goodDraft.draft.hadRedactions).toBe(true);
    expect(goodDraft.draft.markdown).not.toContain('9876543210');
  });

  it('filters catalog sources and status explanations cleanly including empty matches', () => {
    expect(filterSources(OFFICIAL_SOURCES, { query: 'zzz-no-match' })).toEqual([]);
    expect(filterSources(OFFICIAL_SOURCES, { status: 'unavailable' }).map((s) => s.id)).toContain('state-hr-cmwindow');
    expect(filterSources(OFFICIAL_SOURCES, { status: 'outdated' }).map((s) => s.id)).toContain('central-cpgrams-legacy-30d');
    expect(filterStatusExplanations('does not pertain').length).toBe(1);
    expect(filterStatusExplanations('nonexistent-xyz')).toEqual([]);
  });
});
