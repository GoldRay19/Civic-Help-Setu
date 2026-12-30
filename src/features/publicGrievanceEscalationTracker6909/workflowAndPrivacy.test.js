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
import { OFFICIAL_SOURCES, getSourceById } from './sources.js';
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
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
    removeItem(key) {
      store.delete(key);
    },
    dump() {
      return Object.fromEntries(store.entries());
    },
  };
}

describe('schema validation & ISO dates (#6909)', () => {
  it('validates real calendar dates and rejects impossible ones', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('30-12-2026')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
  });

  it('returns field-level errors for missing or invalid triage input', () => {
    const res = validateGuideInput({
      authorityTier: 'invalid',
      stateCode: '',
      areaType: 'space',
      grievanceCategory: '',
      currentStage: '',
    });
    expect(res.valid).toBe(false);
    expect(Object.keys(res.errors)).toEqual(
      expect.arrayContaining([
        'authorityTier',
        'stateCode',
        'areaType',
        'grievanceCategory',
        'currentStage',
      ])
    );
  });

  it('validates timeline input rules including closure before filing and holiday bounds', () => {
    expect(validateTimelineInput({}).valid).toBe(false);
    expect(
      validateTimelineInput({
        filingDate: '2026-12-20',
        closureDate: '2026-12-10',
        referenceDate: '2026-12-30',
      }).errors.closureDate
    ).toBeTruthy();
    expect(
      validateTimelineInput({
        filingDate: '2026-12-01',
        holidayBufferDays: 75,
        referenceDate: '2026-12-30',
      }).errors.holidayBufferDays
    ).toBeTruthy();
  });

  it('validates correction draft minimum fields', () => {
    const bad = validateCorrectionDraft({ sourceId: '', category: 'bad', description: 'short' });
    expect(bad.valid).toBe(false);
    expect(bad.errors.sourceId).toBeTruthy();
    expect(bad.errors.category).toBeTruthy();
    expect(bad.errors.description).toBeTruthy();
  });
});

describe('official source catalog integrity & freshness (#6909)', () => {
  it('contains unique IDs and only allowlisted HTTPS URLs (or explicit null)', () => {
    const ids = OFFICIAL_SOURCES.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);

    for (const source of OFFICIAL_SOURCES) {
      expect(source.issuingAuthority).toBeTruthy();
      expect(source.geography).toBeTruthy();
      expect(source.ruleOrNoticeVersion).toBeTruthy();
      expect(isValidIsoDate(source.lastVerifiedDate)).toBe(true);
      if (source.sourceUrl !== null) {
        const check = validateOfficialUrl(source.sourceUrl);
        expect(check.valid).toBe(true);
        const host = new URL(check.url).hostname;
        expect(ALLOWED_OFFICIAL_HOSTS).toContain(host);
      }
    }
  });

  it('marks Haryana HTTPS link unavailable, legacy CPGRAMS outdated, and District unindexed', () => {
    const hr = getSourceById('state-hr-cmwindow');
    expect(hr.sourceUrl).toBeNull();
    expect(hr.verificationStatus).toBe('unavailable');

    const legacy = getSourceById('central-cpgrams-legacy-30d');
    expect(legacy.verificationStatus).toBe('outdated');
    expect(evaluateSourceFreshness(legacy, DEFAULT_REFERENCE_DATE).level).toBe('outdated');

    const district = getSourceById('district-live-notice-gap');
    expect(district.sourceUrl).toBeNull();
    expect(district.verificationStatus).toBe('unavailable');
  });

  it('evaluates fresh, aging, outdated, and unknown (missing/future) freshness accurately', () => {
    const stateSrc = getSourceById('state-mh-aaple-sarkar');
    expect(evaluateSourceFreshness(stateSrc, '2026-12-30').level).toBe('fresh');
    expect(evaluateSourceFreshness(stateSrc, '2027-02-20').level).toBe('aging');
    expect(evaluateSourceFreshness(stateSrc, '2027-05-01').level).toBe('outdated');
    expect(evaluateSourceFreshness(stateSrc, '2026-12-01').level).toBe('unknown');
    expect(evaluateSourceFreshness({ ...stateSrc, lastVerifiedDate: '' }, '2026-12-30').level).toBe('unknown');
  });
});

describe('jurisdiction routing, decision checkpoints & timeline calculator (#6909)', () => {
  it('routes Central, State, District, and Local-Body tiers accurately with specialized tracks', () => {
    const central = resolveGrievanceWorkflow({ ...DEFAULT_GUIDE_INPUT, authorityTier: 'central' });
    expect(central.primarySource.id).toBe('central-cpgrams-2024');
    expect(central.alerts.some((a) => a.id === 'alert-conflicting-info')).toBe(true);

    const stateBr = resolveGrievanceWorkflow({
      ...DEFAULT_GUIDE_INPUT,
      authorityTier: 'state',
      stateCode: 'BR',
    });
    expect(stateBr.primarySource.id).toBe('state-br-lokshikayat');
    expect(stateBr.primarySource.dayCountBasis).toBe('working_days');

    const stateDl = resolveGrievanceWorkflow({
      ...DEFAULT_GUIDE_INPUT,
      authorityTier: 'state',
      stateCode: 'DL',
    });
    expect(stateDl.alerts.some((a) => a.id === 'alert-delhi-split')).toBe(true);

    const stateOther = resolveGrievanceWorkflow({
      ...DEFAULT_GUIDE_INPUT,
      authorityTier: 'state',
      stateCode: 'OTHER',
    });
    expect(stateOther.primarySource.verificationStatus).toBe('unavailable');

    const localCant = resolveGrievanceWorkflow({
      ...DEFAULT_GUIDE_INPUT,
      authorityTier: 'local',
      areaType: 'cantonment_ut',
    });
    expect(localCant.primarySource.id).toBe('local-cantonment-ut');
    expect(localCant.alerts.some((a) => a.id === 'alert-cantonment-split')).toBe(true);

    const rti = resolveGrievanceWorkflow({
      ...DEFAULT_GUIDE_INPUT,
      grievanceCategory: 'rti_information',
    });
    expect(rti.primarySource.id).toBe('central-rti-online');
    expect(rti.checklist.some((i) => i.id === 'doc-rti-fee-proof')).toBe(true);

    const bank = resolveGrievanceWorkflow({
      ...DEFAULT_GUIDE_INPUT,
      grievanceCategory: 'banking_financial',
      priorEntityComplaintDone: false,
    });
    expect(bank.primarySource.id).toBe('central-rbi-cms');
    expect(bank.decision.actionCode).toBe('bank_prerequisite');
    expect(bank.alerts.some((a) => a.id === 'alert-rbi-prerequisite')).toBe(true);
  });

  it('produces emergency decision checkpoint and lost-acknowledgement checklist fallback', () => {
    const wf = resolveGrievanceWorkflow({
      ...DEFAULT_GUIDE_INPUT,
      isUrgentOrSafetyRisk: true,
      currentStage: 'overdue_no_reply',
      hasAcknowledgement: false,
      portalShowsConflictingInfo: true,
    });
    expect(wf.decision.actionCode).toBe('emergency_help');
    expect(wf.alerts.some((a) => a.id === 'alert-emergency')).toBe(true);
    expect(wf.alerts.some((a) => a.id === 'alert-missing-ack')).toBe(true);
    expect(wf.checklist.some((i) => i.id === 'doc-lost-ack-fallback')).toBe(true);
    expect(wf.checklist.some((i) => i.id === 'doc-conflict-screenshots')).toBe(true);
  });

  it('computes calendar SLA/appeal windows and flags working-day clocks transparently', () => {
    const cpgrams = getSourceById('central-cpgrams-2024');
    const overdue = calculateTimelineWindows(
      {
        filingDate: '2026-12-01',
        closureDate: '',
        referenceDate: '2026-12-30',
        holidayBufferDays: 2,
      },
      cpgrams
    );
    expect(overdue.ok).toBe(true);
    expect(overdue.isBindingLegalDate).toBe(false);
    expect(overdue.slaWindow.dueDate).toBe('2026-12-24');
    expect(overdue.slaWindow.status).toBe('overdue');

    const appealOpen = calculateTimelineWindows(
      {
        filingDate: '2026-11-20',
        closureDate: '2026-12-10',
        referenceDate: '2026-12-30',
        holidayBufferDays: 0,
      },
      cpgrams
    );
    expect(appealOpen.appealWindow.deadlineDate).toBe('2027-01-09');
    expect(appealOpen.appealWindow.status).toBe('open');

    const br = getSourceById('state-br-lokshikayat');
    const brRes = calculateTimelineWindows(
      { filingDate: '2026-12-01', referenceDate: '2026-12-30', holidayBufferDays: 0 },
      br
    );
    expect(brRes.warnings.some((w) => /working days/i.test(w))).toBe(true);
  });

  it('filters status explanations and catalog sources cleanly', () => {
    expect(filterStatusExplanations('does not pertain').length).toBeGreaterThanOrEqual(1);
    expect(filterStatusExplanations('zzznomatch')).toEqual([]);
    expect(filterSources(OFFICIAL_SOURCES, { query: 'Haryana', status: 'unavailable' }).length).toBe(1);
  });
});

describe('privacy, redaction, URL allowlisting & CSV safety (#6909)', () => {
  it('redacts domain-specific PII, credentials, financial IDs, refs, and scripts', () => {
    const sample = [
      'Name: Priya Rao',
      'Email: priya@example.org',
      'Phone: +91 9876543210',
      'Aadhaar: 1234 5678 9012',
      'VID: 1234-5678-9012-3456',
      'PAN: ABCDE1234F',
      'OTP: 482910',
      'UPI: priya@oksbi',
      'IFSC: SBIN0001234',
      'Account: 12345678901234',
      'CPGRAMS: DARPG/E/2026/12345',
      'Ref: GRV-998877',
      'Coords: 19.0760, 72.8777',
      '<script>alert(1)</script>',
    ].join('\n');

    const result = inspectAndRedactText(sample);
    expect(result.hadRedactions).toBe(true);
    expect(result.text).not.toContain('Priya Rao');
    expect(result.text).not.toContain('priya@example.org');
    expect(result.text).not.toContain('9876543210');
    expect(result.text).not.toContain('1234 5678 9012');
    expect(result.text).not.toContain('1234-5678-9012-3456');
    expect(result.text).not.toContain('ABCDE1234F');
    expect(result.text).not.toContain('482910');
    expect(result.text).not.toContain('priya@oksbi');
    expect(result.text).not.toContain('SBIN0001234');
    expect(result.text).not.toContain('12345678901234');
    expect(result.text).not.toContain('DARPG/E/2026/12345');
    expect(result.text).not.toContain('GRV-998877');
    expect(result.text).not.toContain('19.0760');
    expect(result.text).not.toContain('<script>');
  });

  it('allows only credential-free HTTPS allowlisted URLs and strips query/fragment', () => {
    const ok = validateOfficialUrl('https://pgportal.gov.in/Status?ticket=secret#top');
    expect(ok).toEqual({ valid: true, url: 'https://pgportal.gov.in/Status', reason: '' });

    expect(validateOfficialUrl('http://pgportal.gov.in/').valid).toBe(false);
    expect(validateOfficialUrl('https://user:pass@pgportal.gov.in/').valid).toBe(false);
    expect(validateOfficialUrl('https://example.com/').valid).toBe(false);
    expect(validateOfficialUrl('javascript:alert(1)').valid).toBe(false);
  });

  it('neutralizes CSV formulas (CWE-1236) and omits private user fields from public exports', () => {
    expect(neutralizeCsvCell('=CMD|"/c calc"!A0')).toBe('"\'=CMD|""/c calc""!A0"');
    expect(neutralizeCsvCell('+12345')).toBe('"\'+12345"');
    expect(neutralizeCsvCell('@SUM(A1:A2)')).toBe('"\'@SUM(A1:A2)"');

    const rec = toPublicSourceRecord({
      ...getSourceById('central-cpgrams-2024'),
      caseNote: 'PRIVATE_NOTE',
      referenceHint: 'SECRET_REF',
    });
    expect(rec).not.toHaveProperty('caseNote');
    expect(rec).not.toHaveProperty('referenceHint');
    expect(rec.dayCountBasis).toBe('calendar_days');

    const csv = buildPublicCatalogCsv([getSourceById('central-cpgrams-2024')]);
    expect(csv).toContain('"dayCountBasis"');
    expect(csv).not.toContain('PRIVATE_NOTE');
  });

  it('marks private packet & correction draft as non-public and non-transmitted', () => {
    const wf = resolveGrievanceWorkflow(DEFAULT_GUIDE_INPUT);
    const packet = buildPrivatePreparationPacket({
      workflow: wf,
      checkedDocIds: ['doc-authority-notice'],
      referenceHint: 'Ticket: ABC-12345',
      caseNote: 'Call me at 9876543210 about DARPG/E/2026/12345',
    });
    expect(packet.isPublicView).toBe(false);
    expect(packet.transmittedToServer).toBe(false);
    expect(packet.officialSubmission).toBe(false);
    expect(packet.hadRedactions).toBe(true);
    expect(packet.text).not.toContain('9876543210');
    expect(packet.text).not.toContain('DARPG/E/2026/12345');

    const badUrl = buildCorrectionReportDraft({
      sourceId: 'central-cpgrams-2024',
      category: 'broken_or_changed_url',
      observedDate: '2026-12-30',
      proposedUrl: 'https://evil.example.org/phish',
      description: 'Portal link moved to a new endpoint yesterday.',
    });
    expect(badUrl.ok).toBe(false);
    expect(badUrl.errors.proposedUrl).toBeTruthy();

    const goodDraft = buildCorrectionReportDraft({
      sourceId: 'central-cpgrams-2024',
      category: 'outdated_timeline',
      observedDate: '2026-12-30',
      proposedUrl: 'https://pgportal.gov.in/?ref=123',
      description: 'Notice updated; ignore email test@example.org please.',
    });
    expect(goodDraft.ok).toBe(true);
    expect(goodDraft.draft.isPublicView).toBe(false);
    expect(goodDraft.draft.proposedUrl).toBe('https://pgportal.gov.in/');
    expect(goodDraft.draft.markdown).not.toContain('test@example.org');
  });
});

describe('memory-only default & resilient localStorage (#6909)', () => {
  it('excludes sensitive keys from allowlisted persistence payload', () => {
    const picked = pickPersistableState({
      consentToStoreLocally: true,
      guideInput: { ...DEFAULT_GUIDE_INPUT, stateCode: 'KA' },
      checkedDocIds: ['doc-authority-notice', 'bad id with spaces'],
      caseNote: 'MUST_NOT_SAVE',
      referenceHint: 'MUST_NOT_SAVE',
      filingDate: '2026-12-01',
    });
    expect(picked.schemaVersion).toBe(SCHEMA_VERSION);
    expect(picked.checkedDocIds).toEqual(['doc-authority-notice']);
    expect(picked).not.toHaveProperty('caseNote');
    expect(picked).not.toHaveProperty('referenceHint');
    expect(picked).not.toHaveProperty('filingDate');
  });

  it('saves only when opted in, clears on opt-out, and recovers from corrupt/blocked/quota errors', () => {
    const storage = createMemoryStorage();
    saveLocalPreferences({ consentToStoreLocally: false, guideInput: DEFAULT_GUIDE_INPUT }, storage);
    expect(storage.getItem(STORAGE_KEY)).toBeNull();

    saveLocalPreferences(
      {
        consentToStoreLocally: true,
        guideInput: { ...DEFAULT_GUIDE_INPUT, stateCode: 'OD' },
        checkedDocIds: ['doc-authority-notice'],
        caseNote: 'NEVER_SAVED',
      },
      storage
    );
    expect(storage.getItem(STORAGE_KEY)).not.toContain('NEVER_SAVED');

    const loaded = loadLocalPreferences(storage);
    expect(loaded.consentToStoreLocally).toBe(true);
    expect(loaded.guideInput.stateCode).toBe('OD');

    clearLocalPreferences(storage);
    expect(storage.getItem(STORAGE_KEY)).toBeNull();

    storage.setItem(STORAGE_KEY, '{broken json');
    expect(loadLocalPreferences(storage).storageError).toBe(true);
    expect(storage.getItem(STORAGE_KEY)).toBeNull();

    storage.setItem(STORAGE_KEY, JSON.stringify({ schemaVersion: '0.0.1', consentToStoreLocally: true }));
    expect(loadLocalPreferences(storage).storageError).toBe(true);

    const quotaStorage = {
      getItem: () => null,
      setItem: () => {
        const err = new Error('quota');
        err.name = 'QuotaExceededError';
        throw err;
      },
      removeItem: () => {},
    };
    const quotaRes = saveLocalPreferences(
      { consentToStoreLocally: true, guideInput: DEFAULT_GUIDE_INPUT },
      quotaStorage
    );
    expect(quotaRes.ok).toBe(false);
    expect(quotaRes.notice).toMatch(/quota/i);

    const blockedStorage = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {},
      removeItem: () => {},
    };
    expect(loadLocalPreferences(blockedStorage).storageError).toBe(true);
  });
});
