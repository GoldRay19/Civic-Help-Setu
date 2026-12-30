// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_GUIDE_INPUT,
  SCHEMA_VERSION,
  STORAGE_KEY,
  isValidIsoDate,
  validateCorrectionDraftInput,
  validateGuideInput,
} from './schema.js';
import {
  ALLOWED_OFFICIAL_HOSTS,
  detectSensitiveKinds,
  escapeCsvCell,
  hasSensitiveData,
  maskReference,
  redactDisasterReliefText,
  sanitizeOfficialUrl,
  toPublicSourceRecord,
} from './privacy.js';
import { OFFICIAL_SOURCES } from './sources.js';
import {
  clearPersistedState,
  loadPersistedState,
  savePersistedState,
} from './storage.js';
import {
  buildCorrectionDraft,
  buildPrivatePreparationPacket,
  buildPublicCatalogCsv,
  calculateReadinessSummary,
  evaluateSourceFreshness,
  filterSources,
  filterStatuses,
  resolveReliefWorkflow,
} from './workflowEngine.js';
import { STATUS_EXPLANATIONS } from './schema.js';

function createMemoryStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
    _dump: () => Object.fromEntries(store.entries()),
  };
}

describe('Issue #6890 source catalog integrity', () => {
  it('contains unique IDs, valid provenance metadata, and only allowlisted HTTPS URLs', () => {
    const ids = new Set();
    for (const src of OFFICIAL_SOURCES) {
      expect(ids.has(src.id)).toBe(false);
      ids.add(src.id);
      expect(src.isPublicView).toBe(true);
      expect(src.issuingAuthority.length).toBeGreaterThan(3);
      expect(src.applicableGeography.length).toBeGreaterThan(2);
      expect(src.ruleOrNoticeVersion.length).toBeGreaterThan(3);

      if (src.publicationDate !== null) {
        expect(isValidIsoDate(src.publicationDate)).toBe(true);
      }
      if (src.lastVerifiedDate !== null) {
        expect(isValidIsoDate(src.lastVerifiedDate)).toBe(true);
      }
      if (src.sourceUrl !== null) {
        const sanitized = sanitizeOfficialUrl(src.sourceUrl);
        expect(sanitized).not.toBe('');
        const parsed = new URL(sanitized);
        expect(parsed.protocol).toBe('https:');
        expect(parsed.username).toBe('');
        expect(parsed.password).toBe('');
        expect(ALLOWED_OFFICIAL_HOSTS).toContain(parsed.hostname.toLowerCase());
      }
    }
  });
});

describe('Issue #6890 validation & date handling', () => {
  it('validates strict calendar dates and rejects impossible dates', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2025-02-29')).toBe(false);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('30-12-2026')).toBe(false);
    expect(isValidIsoDate(null)).toBe(false);
  });

  it('rejects invalid state codes, empty loss categories, and normalizes defaults safely', () => {
    const res = validateGuideInput({
      stateCode: 'XX',
      localBodyType: 'invalid_local',
      hazardType: 'meteor',
      claimStage: 'bogus_stage',
      lossCategories: [],
    });
    expect(res.valid).toBe(false);
    expect(res.errors.stateCode).toBeTruthy();
    expect(res.errors.localBodyType).toBeTruthy();
    expect(res.errors.hazardType).toBeTruthy();
    expect(res.errors.claimStage).toBeTruthy();
    expect(res.errors.lossCategories).toBeTruthy();
    expect(res.normalized.stateCode).toBe(DEFAULT_GUIDE_INPUT.stateCode);
    expect(res.normalized.lossCategories.length).toBeGreaterThan(0);
  });

  it('validates correction-draft inputs strictly', () => {
    const ids = new Set(OFFICIAL_SOURCES.map((s) => s.id));
    const bad = validateCorrectionDraftInput(
      { sourceId: 'missing', category: 'invalid', description: 'too short', observedDate: '2026-02-30' },
      ids
    );
    expect(bad.valid).toBe(false);
    expect(bad.errors.sourceId).toBeTruthy();
    expect(bad.errors.category).toBeTruthy();
    expect(bad.errors.description).toBeTruthy();
    expect(bad.errors.observedDate).toBeTruthy();
  });
});

describe('Issue #6890 privacy, security & public-view isolation', () => {
  it('blocks http, javascript, credentialed, control-char, and non-allowlisted URLs', () => {
    expect(sanitizeOfficialUrl('https://ndmindia.mha.gov.in/?token=secret#frag')).toBe(
      'https://ndmindia.mha.gov.in/'
    );
    expect(sanitizeOfficialUrl('http://ndmindia.mha.gov.in/')).toBe('');
    expect(sanitizeOfficialUrl('http://mpsdma.mp.gov.in/')).toBe('');
    expect(sanitizeOfficialUrl('javascript:alert(1)')).toBe('');
    expect(sanitizeOfficialUrl('https://user:pass@ndma.gov.in/')).toBe('');
    expect(sanitizeOfficialUrl('https://ndma.gov.in/\r\nX-Injected: 1')).toBe('');
    expect(sanitizeOfficialUrl('https://evil.example.com/relief')).toBe('');
  });

  it('detects and redacts Aadhaar/VID, PAN, IFSC, bank acct, UPI, phone, email, OTP, claim IDs, coordinates, and HTML', () => {
    const sample =
      'Applicant: Ravi Kumar, Aadhaar 1234 5678 9012, VID 1234-5678-9012-3456, PAN ABCDE1234F, ' +
      'IFSC SBIN0001234, Acct: 12345678901234, UPI ravi@okaxis, phone +91 9876543210, ' +
      'email ravi@example.com, OTP: 482910, PMFBY: POL1234567, ABHA: 12-3456-7890-1234, ' +
      '20.2961, 85.8245 <script>alert(1)</script>\u0007';

    const kinds = detectSensitiveKinds(sample);
    expect(kinds.length).toBeGreaterThanOrEqual(8);
    expect(hasSensitiveData(sample)).toBe(true);

    const { text, wasRedacted } = redactDisasterReliefText(sample);
    expect(wasRedacted).toBe(true);
    expect(text).not.toContain('1234 5678 9012');
    expect(text).not.toContain('ABCDE1234F');
    expect(text).not.toContain('SBIN0001234');
    expect(text).not.toContain('12345678901234');
    expect(text).not.toContain('ravi@okaxis');
    expect(text).not.toContain('9876543210');
    expect(text).not.toContain('ravi@example.com');
    expect(text).not.toContain('482910');
    expect(text).not.toContain('POL1234567');
    expect(text).not.toContain('20.2961, 85.8245');
    expect(text).not.toContain('<script>');
  });

  it('masks tracking references to last 4 alphanumeric characters', () => {
    expect(maskReference('ODR-2026-AB9876')).toBe('****9876');
    expect(maskReference('ab1')).toBe('****');
    expect(maskReference('   ---   ')).toBe('');
  });

  it('neutralizes CSV spreadsheet formula injection (CWE-1236) including leading whitespace/tabs/CR', () => {
    expect(escapeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(escapeCsvCell('  +1+1')).toBe('"\'  +1+1"');
    expect(escapeCsvCell('-2+3')).toBe('"\'-2+3"');
    expect(escapeCsvCell('@SUM(A1:A2)')).toBe('"\'@SUM(A1:A2)"');
    expect(escapeCsvCell('\t=1+1')).toBe('"\' \t=1+1"'.replace(' ', ''));
    expect(escapeCsvCell('Safe text')).toBe('"Safe text"');
  });

  it('isolates public views from private, user-submitted, sensitive, and non-allowlisted records', () => {
    expect(toPublicSourceRecord({ id: 'a', isPublicView: false, title: 'Private' })).toBeNull();
    expect(toPublicSourceRecord({ id: 'b', isPublicView: true, userSubmitted: true, title: 'User' })).toBeNull();
    expect(toPublicSourceRecord({ id: 'c', isPublicView: true, userNotes: 'hi', title: 'Notes' })).toBeNull();
    expect(toPublicSourceRecord({ id: 'd', isPublicView: true, sourceUrl: 'https://evil.example.org' })).toBeNull();
    expect(toPublicSourceRecord({ id: 'e', isPublicView: true, title: 'Call 9876543210 now', sourceUrl: 'https://ndma.gov.in/' })).toBeNull();

    const ok = toPublicSourceRecord(OFFICIAL_SOURCES[0]);
    expect(ok).not.toBeNull();
    expect(ok.isPublicView).toBe(true);
  });
});

describe('Issue #6890 consent-gated storage recovery', () => {
  it('defaults to memory-only and refuses writes without consent', () => {
    const storage = createMemoryStorage();
    const loaded = loadPersistedState(storage);
    expect(loaded.state.consentToStoreLocally).toBe(false);
    const saveRes = savePersistedState(
      { consentToStoreLocally: false, guideInput: DEFAULT_GUIDE_INPUT, checkedDocIds: ['a'] },
      storage
    );
    expect(saveRes.saved).toBe(false);
    expect(storage._dump()).toEqual({});
  });

  it('writes only non-sensitive allowlisted fields when opted in and deletes on opt-out', () => {
    const storage = createMemoryStorage();
    const res = savePersistedState(
      {
        consentToStoreLocally: true,
        guideInput: { ...DEFAULT_GUIDE_INPUT, stateCode: 'KL' },
        checkedDocIds: ['official_event_notice'],
        notesInput: 'SECRET_NOTE_SHOULD_NOT_SAVE',
        referenceInput: 'RAW-99999999',
      },
      storage
    );
    expect(res.saved).toBe(true);
    const savedRaw = storage.getItem(STORAGE_KEY);
    expect(savedRaw).toContain('"stateCode":"KL"');
    expect(savedRaw).not.toContain('SECRET_NOTE_SHOULD_NOT_SAVE');
    expect(savedRaw).not.toContain('RAW-99999999');

    clearPersistedState(storage);
    expect(storage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('recovers cleanly from corrupted JSON, schema mismatch, blocked storage, and quota errors', () => {
    const corrupted = createMemoryStorage({ [STORAGE_KEY]: '{not-json' });
    const r1 = loadPersistedState(corrupted);
    expect(r1.state.consentToStoreLocally).toBe(false);
    expect(r1.notice).toMatch(/corrupted/i);
    expect(corrupted.getItem(STORAGE_KEY)).toBeNull();

    const oldSchema = createMemoryStorage({
      [STORAGE_KEY]: JSON.stringify({ schemaVersion: '0.1.0', consentToStoreLocally: true }),
    });
    const r2 = loadPersistedState(oldSchema);
    expect(r2.state.consentToStoreLocally).toBe(false);
    expect(r2.notice).toMatch(/older schema/i);

    const quotaStorage = {
      getItem: () => null,
      setItem: () => {
        const err = new Error('QuotaExceededError');
        err.name = 'QuotaExceededError';
        throw err;
      },
      removeItem: () => {},
    };
    const r3 = savePersistedState(
      { consentToStoreLocally: true, guideInput: DEFAULT_GUIDE_INPUT, checkedDocIds: [] },
      quotaStorage
    );
    expect(r3.saved).toBe(false);
    expect(r3.notice).toMatch(/quota/i);

    const blockedStorage = {
      getItem: () => {
        throw new Error('SecurityError');
      },
    };
    const r4 = loadPersistedState(blockedStorage);
    expect(r4.storageAvailable).toBe(false);
    expect(r4.notice).toMatch(/blocked/i);

    const nullRes = loadPersistedState(null);
    expect(nullRes.storageAvailable).toBe(false);
    expect(SCHEMA_VERSION).toBe('1.0.0');
  });
});

describe('Issue #6890 freshness evaluator & jurisdiction workflow engine', () => {
  it('evaluates verified, aging, outdated, conflicting, unavailable, partial, out_of_scope, and unverified states', () => {
    const base = {
      sourceType: 'benefit_portal',
      sourceUrl: 'https://ndma.gov.in/',
      verificationStatus: 'verified',
    };
    expect(evaluateSourceFreshness({ ...base, lastVerifiedDate: '2026-12-20' }, '2026-12-30').status).toBe('verified');
    expect(evaluateSourceFreshness({ ...base, lastVerifiedDate: '2026-11-01' }, '2026-12-30').status).toBe('aging');
    expect(evaluateSourceFreshness({ ...base, lastVerifiedDate: '2026-08-01' }, '2026-12-30').status).toBe('outdated');
    expect(evaluateSourceFreshness({ ...base, lastVerifiedDate: '2027-01-10' }, '2026-12-30').status).toBe('unverified');
    expect(evaluateSourceFreshness({ ...base, lastVerifiedDate: null }, '2026-12-30').status).toBe('unverified');
    expect(evaluateSourceFreshness({ ...base, verificationStatus: 'conflicting', lastVerifiedDate: '2026-12-30' }, '2026-12-30').status).toBe('conflicting');
    expect(evaluateSourceFreshness({ ...base, verificationStatus: 'unavailable', sourceUrl: null, lastVerifiedDate: '2026-12-30' }, '2026-12-30').status).toBe('unavailable');
    expect(evaluateSourceFreshness({ ...base, verificationStatus: 'partial', lastVerifiedDate: '2026-12-30' }, '2026-12-30').status).toBe('partial');
    expect(evaluateSourceFreshness({ ...base, verificationStatus: 'out_of_scope', lastVerifiedDate: '2026-12-30' }, '2026-12-30').status).toBe('out_of_scope');
    expect(evaluateSourceFreshness({ ...base, sourceUrl: 'http://ndma.gov.in/', lastVerifiedDate: '2026-12-30' }, '2026-12-30').status).toBe('unverified');
  });

  it('handles jurisdiction variations: Delhi NCT UDMA exclusion, MP unavailable HTTPS, Odisha dual portals, OTHER fallback', () => {
    const dl = resolveReliefWorkflow({ ...DEFAULT_GUIDE_INPUT, stateCode: 'DL', localBodyType: 'urban_municipal' }, '2026-12-30');
    expect(dl.stateProfile.udmaNote).toMatch(/excluded from Section 41A/i);
    expect(dl.transparencyAlerts.some((a) => a.id === 'delhi-udma-note')).toBe(true);
    expect(dl.tierAuthorities.find((t) => t.tier === 'local').sources[0].id).toBe('local-urban-ulb');

    const mp = resolveReliefWorkflow({ ...DEFAULT_GUIDE_INPUT, stateCode: 'MP' }, '2026-12-30');
    const mpStateSource = mp.tierAuthorities.find((t) => t.tier === 'state').sources[0];
    expect(mpStateSource.freshness.status).toBe('unavailable');
    expect(mpStateSource.freshness.safeUrl).toBeNull();

    const od = resolveReliefWorkflow({ ...DEFAULT_GUIDE_INPUT, stateCode: 'OD' }, '2026-12-30');
    const odStateIds = od.tierAuthorities.find((t) => t.tier === 'state').sources.map((s) => s.id);
    expect(odStateIds).toContain('state-od-osdma');
    expect(odStateIds).toContain('state-od-revenue');

    const other = resolveReliefWorkflow({ ...DEFAULT_GUIDE_INPUT, stateCode: 'OTHER', localBodyType: 'cantonment_ut' }, '2026-12-30');
    expect(other.transparencyAlerts.some((a) => a.id === 'incomplete-state')).toBe(true);
    expect(other.tierAuthorities.find((t) => t.tier === 'local').sources[0].id).toBe('local-cantonment-ut');
  });

  it('builds multi-agency overlap warnings and tailored missing-document fallback items', () => {
    const resolved = resolveReliefWorkflow(
      {
        ...DEFAULT_GUIDE_INPUT,
        lossCategories: ['crop_agri', 'ex_gratia_injury', 'house_shelter', 'docs_banking'],
        householdFlags: ['documents_lost', 'tenant_non_titleholder', 'crop_insured_pmfby', 'pwd_elderly', 'migrant_displaced'],
        disasterNotified: 'no',
        surveyCompleted: 'disputed',
        dbtIssue: 'failed',
      },
      '2026-12-30'
    );

    const crop = resolved.coordinationMatrix.find((t) => t.lossId === 'crop_agri');
    expect(crop.hasConflict).toBe(true);
    expect(crop.overlapConflictWarning).toMatch(/PMFBY/i);

    const docs = resolved.checklist.map((c) => c.id);
    expect(docs).toContain('pmfby_intimation_proof');
    expect(docs).toContain('pwd_accessibility_request');
    expect(docs).toContain('migrant_portability_record');
    expect(resolved.checklist.find((c) => c.id === 'identity_residency_proof').missingDocFallback).toMatch(/PRIORITY FALLBACK/i);
    expect(resolved.decisionGuidance.some((d) => d.id === 'decision-not-notified')).toBe(true);
    expect(resolved.decisionGuidance.some((d) => d.id === 'decision-survey-disputed')).toBe(true);
    expect(resolved.decisionGuidance.some((d) => d.id === 'decision-dbt-failed')).toBe(true);

    const readiness = calculateReadinessSummary(resolved.checklist, ['official_event_notice']);
    expect(readiness.completed).toBe(1);
    expect(readiness.disclaimer).toMatch(/not determine eligibility/i);
  });

  it('exports safe private packet (isPublicView: false), CWE-1236-safe public CSV, and redacted correction draft', () => {
    const resolved = resolveReliefWorkflow(DEFAULT_GUIDE_INPUT, '2026-12-30');
    const packet = buildPrivatePreparationPacket({
      resolved,
      checkedIds: ['official_event_notice'],
      referenceInput: 'REL-2026-9988',
      notesInput: 'Call me at 9876543210, Aadhaar 1234 5678 9012',
    });
    expect(packet.isPublicView).toBe(false);
    expect(packet.maskedReference).toBe('****9988');
    expect(packet.notesWereRedacted).toBe(true);
    expect(packet.redactedNotes).not.toContain('9876543210');
    expect(packet.redactedNotes).not.toContain('1234 5678 9012');

    const csv = buildPublicCatalogCsv(
      [
        ...resolved.allSources,
        { id: 'private-leak', isPublicView: false, title: 'LEAK_SECRET', sourceUrl: 'https://ndma.gov.in/' },
        { id: 'formula-test', isPublicView: true, issuingAuthority: '=EVIL()', title: 'Test', applicableGeography: 'IN', ruleOrNoticeVersion: 'v1', sourceType: 'benefit_portal', sourceUrl: 'https://ndma.gov.in/', publicationDate: null, lastVerifiedDate: '2026-12-30', verificationStatus: 'verified', conflictOrGapNote: '' },
      ],
      '2026-12-30'
    );
    expect(csv).not.toContain('LEAK_SECRET');
    expect(csv).toContain('"\'=EVIL()"');

    const blockedDraft = buildCorrectionDraft({
      sourceId: 'mha-dm-sdrf-norms',
      category: 'broken_or_moved_url',
      officialReferenceUrl: 'https://unofficial.example.com/fake',
      description: 'Official link moved to a new portal page recently.',
    });
    expect(blockedDraft.valid).toBe(false);
    expect(blockedDraft.errors.officialReferenceUrl).toBeTruthy();

    const okDraft = buildCorrectionDraft({
      sourceId: 'mha-dm-sdrf-norms',
      category: 'outdated_rule_version',
      observedDate: '2026-12-30',
      officialReferenceUrl: 'https://ndmindia.mha.gov.in/?ref=123',
      description: 'Newer circular noticed; contact 9876543210 for copy of order.',
    });
    expect(okDraft.valid).toBe(true);
    expect(okDraft.draft.isPublicView).toBe(false);
    expect(okDraft.draft.officialReferenceUrl).toBe('https://ndmindia.mha.gov.in/');
    expect(okDraft.draft.markdown).not.toContain('9876543210');
  });

  it('filters sources and status explanations cleanly', () => {
    const resolved = resolveReliefWorkflow(DEFAULT_GUIDE_INPUT, '2026-12-30');
    expect(filterSources(resolved.allSources, { query: 'no-such-xyz-term' })).toEqual([]);
    expect(filterSources(resolved.allSources, { status: 'conflicting' }).length).toBeGreaterThanOrEqual(3);
    expect(filterSources(resolved.allSources, { tier: 'state', stateCode: 'OD' }).length).toBe(2);
    expect(filterStatuses(STATUS_EXPLANATIONS, { query: 'PFMS' }).length).toBeGreaterThanOrEqual(1);
    expect(filterStatuses(STATUS_EXPLANATIONS, { query: 'zzz-none' })).toEqual([]);
  });
});
