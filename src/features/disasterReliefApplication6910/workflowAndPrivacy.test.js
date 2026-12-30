// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_GUIDE_INPUT,
  SCHEMA_VERSION,
  STORAGE_KEY,
  isValidIsoDate,
  validateGuideInput,
} from './schema.js';
import {
  detectSensitiveKinds,
  escapeCsvCell,
  maskReference,
  redactDisasterReliefText,
  sanitizeOfficialUrl,
  toPublicSourceRecord,
} from './privacy.js';
import {
  clearPersistedState,
  loadPersistedState,
  savePersistedState,
} from './storage.js';
import { OFFICIAL_SOURCES } from './sources.js';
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
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    _dump: () => Object.fromEntries(map.entries()),
  };
}

describe('Issue #6910 schema and jurisdiction routing', () => {
  it('validates strict calendar dates and rejects impossible dates', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('30-12-2026')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
  });

  it('returns validation errors for missing loss categories and invalid state', () => {
    const res = validateGuideInput({
      stateCode: 'ZZ',
      localBodyType: 'bad',
      hazardType: 'bad',
      claimStage: 'bad',
      lossCategories: [],
    });
    expect(res.valid).toBe(false);
    expect(res.errors.stateCode).toBeTruthy();
    expect(res.errors.localBodyType).toBeTruthy();
    expect(res.errors.hazardType).toBeTruthy();
    expect(res.errors.claimStage).toBeTruthy();
    expect(res.errors.lossCategories).toBeTruthy();
  });

  it('models Delhi NCT exclusion from Section 41A UDMA', () => {
    const resolved = resolveReliefWorkflow(
      { ...DEFAULT_GUIDE_INPUT, stateCode: 'DL', localBodyType: 'urban_municipal' },
      '2026-12-30'
    );
    expect(resolved.stateProfile.udmaNote).toContain('excluded from Section 41A');
    expect(resolved.gapAlerts.some((a) => a.id === 'gap-dl-udma')).toBe(true);
    expect(resolved.authorityTiers.local.map((s) => s.id)).toEqual(['local-urban-ulb']);
  });

  it('keeps Madhya Pradesh HTTPS portal marked unavailable with null URL', () => {
    const resolved = resolveReliefWorkflow(
      { ...DEFAULT_GUIDE_INPUT, stateCode: 'MP' },
      '2026-12-30'
    );
    const mp = resolved.authorityTiers.state[0];
    expect(mp.sourceUrl).toBeNull();
    expect(mp.freshness.status).toBe('unavailable');
    expect(mp.freshness.safeUrl).toBeNull();
    expect(resolved.gapAlerts.some((a) => a.id === 'gap-mp-https')).toBe(true);
  });

  it('triggers explicit fallback gap alert for OTHER state/UT and switches local body desks', () => {
    const rural = resolveReliefWorkflow(
      { ...DEFAULT_GUIDE_INPUT, stateCode: 'OTHER', localBodyType: 'rural_panchayat' },
      '2026-12-30'
    );
    const ut = resolveReliefWorkflow(
      { ...DEFAULT_GUIDE_INPUT, stateCode: 'OTHER', localBodyType: 'cantonment_ut' },
      '2026-12-30'
    );
    expect(rural.gapAlerts.some((a) => a.id === 'gap-other-state')).toBe(true);
    expect(rural.authorityTiers.local[0].id).toBe('local-rural-panchayat');
    expect(ut.authorityTiers.local[0].id).toBe('local-cantonment-ut');
  });

  it('generates branching decision guidance for notified, survey, prior claim, and DBT states', () => {
    const resolved = resolveReliefWorkflow(
      {
        ...DEFAULT_GUIDE_INPUT,
        disasterNotified: 'no',
        surveyCompleted: 'disputed',
        priorBenefitFiled: 'yes',
        dbtIssue: 'failed',
        lossCategories: ['crop_agri', 'ex_gratia_injury', 'docs_banking'],
        householdFlags: ['crop_insured_pmfby', 'documents_lost'],
      },
      '2026-12-30'
    );
    const ids = resolved.decisionGuidance.map((d) => d.id);
    expect(ids).toContain('dec-not-notified');
    expect(ids).toContain('dec-survey-disputed');
    expect(ids).toContain('dec-overlap-check');
    expect(ids).toContain('dec-dbt-failed');

    const conflictCategories = resolved.coordinationMatrix.filter((m) => m.hasConflict).map((m) => m.lossCategoryId);
    expect(conflictCategories).toEqual(['crop_agri', 'ex_gratia_injury', 'docs_banking']);

    const docIds = resolved.documents.map((d) => d.id);
    expect(docIds).toContain('doc-pmfby-note');
    expect(docIds).toContain('doc-loss-affidavit');
    expect(docIds).toContain('doc-dbt-rejection');
  });

  it('evaluates source freshness across verified, aging, outdated, conflicting, unavailable, out_of_scope, clock skew, and blocked URL', () => {
    const base = {
      sourceType: 'state_sdma',
      sourceUrl: 'https://www.osdma.org/',
      lastVerifiedDate: '2026-12-01',
      verificationStatus: 'verified',
      conflictOrGapNote: '',
    };
    expect(evaluateSourceFreshness(base, '2026-12-30').status).toBe('verified');
    expect(evaluateSourceFreshness(base, '2027-01-25').status).toBe('aging');
    expect(evaluateSourceFreshness(base, '2027-04-01').status).toBe('outdated');
    expect(evaluateSourceFreshness(base, '2026-11-01').status).toBe('unverified');
    expect(
      evaluateSourceFreshness({ ...base, sourceUrl: 'https://evil.example.com/' }, '2026-12-30').status
    ).toBe('unverified');
    expect(
      evaluateSourceFreshness({ ...base, verificationStatus: 'conflicting' }, '2026-12-30').status
    ).toBe('conflicting');
    expect(
      evaluateSourceFreshness({ ...base, verificationStatus: 'unavailable' }, '2026-12-30').status
    ).toBe('unavailable');
    expect(
      evaluateSourceFreshness({ ...base, verificationStatus: 'out_of_scope' }, '2026-12-30').status
    ).toBe('out_of_scope');
  });

  it('enforces that every non-null official catalog URL passes strict HTTPS allowlist checks', () => {
    for (const source of OFFICIAL_SOURCES) {
      if (source.sourceUrl !== null) {
        expect(sanitizeOfficialUrl(source.sourceUrl)).not.toBe('');
      }
      expect(source.isPublicView).toBe(true);
    }
    const legacy = OFFICIAL_SOURCES.find((s) => s.id === 'legacy-sdrf-norms-2015-20');
    expect(legacy.verificationStatus).toBe('outdated');
    expect(evaluateSourceFreshness(legacy, '2026-12-30').status).toBe('outdated');
  });

  it('filters sources and statuses accurately and calculates readiness percentage', () => {
    const resolved = resolveReliefWorkflow(DEFAULT_GUIDE_INPUT, '2026-12-30');
    expect(filterSources(resolved.allSources, { query: 'no-such-match-xyz' })).toHaveLength(0);
    expect(filterSources(resolved.allSources, { tier: 'district' })).toHaveLength(1);
    expect(filterStatuses(STATUS_EXPLANATIONS, { query: 'pfms' }).length).toBeGreaterThan(0);
    expect(filterStatuses(STATUS_EXPLANATIONS, { query: 'no-such-status' })).toHaveLength(0);

    const summary = calculateReadinessSummary(resolved.documents, [resolved.documents[0].id]);
    expect(summary.completedTotal).toBe(1);
    expect(summary.percentComplete).toBeGreaterThan(0);
  });
});

describe('Issue #6910 privacy, redaction, CSV safety, and storage', () => {
  it('allows only credential-free HTTPS allowlisted official URLs and strips query/fragment', () => {
    expect(sanitizeOfficialUrl('https://ndmindia.mha.gov.in/path?token=abc#sec')).toBe(
      'https://ndmindia.mha.gov.in/path'
    );
    expect(sanitizeOfficialUrl('http://ndmindia.mha.gov.in/')).toBe('');
    expect(sanitizeOfficialUrl('https://user:pass@ndmindia.mha.gov.in/')).toBe('');
    expect(sanitizeOfficialUrl('https://phishing.example.org/')).toBe('');
    expect(sanitizeOfficialUrl('javascript:alert(1)')).toBe('');
    expect(sanitizeOfficialUrl('https://ndmindia.mha.gov.in/\nfoo')).toBe('');
  });

  it('detects and redacts sensitive disaster-relief PII, credentials, IDs, GPS, names, and HTML', () => {
    const sample =
      '<b>Applicant: Asha Rao</b>, otp=482910, UPI: user@okaxis, IFSC SBIN0001234, ' +
      'Aadhaar 2345 6789 0123, ABHA 12-3456-7890-1234, claim: CLM-998877, ' +
      'acct 12345678901234, phone +91 9876543210, test@example.com, PAN ABCDE1234F, 20.2961, 85.8245';
    const kinds = detectSensitiveKinds(sample);
    expect(kinds.length).toBeGreaterThanOrEqual(8);

    const redacted = redactDisasterReliefText(sample);
    expect(redacted.wasRedacted).toBe(true);
    expect(redacted.text).not.toContain('<b>');
    expect(redacted.text).not.toContain('482910');
    expect(redacted.text).not.toContain('user@okaxis');
    expect(redacted.text).not.toContain('SBIN0001234');
    expect(redacted.text).not.toContain('2345 6789 0123');
    expect(redacted.text).not.toContain('12-3456-7890-1234');
    expect(redacted.text).not.toContain('CLM-998877');
    expect(redacted.text).not.toContain('12345678901234');
    expect(redacted.text).not.toContain('9876543210');
    expect(redacted.text).not.toContain('test@example.com');
    expect(redacted.text).not.toContain('ABCDE1234F');
    expect(redacted.text).not.toContain('20.2961');
    expect(redacted.text).not.toContain('Asha Rao');
  });

  it('masks tracking references to the last 4 alphanumeric characters', () => {
    expect(maskReference('ACK-2026-9876')).toBe('****9876');
    expect(maskReference('ab1')).toBe('****');
    expect(maskReference('---')).toBe('');
  });

  it('neutralizes CSV spreadsheet formula injection (CWE-1236)', () => {
    expect(escapeCsvCell('=cmd|"/C calc"!A0')).toBe('"\'=cmd|""/C calc""!A0"');
    expect(escapeCsvCell('  +SUM(A1:A2)')).toBe('"\'  +SUM(A1:A2)"');
    expect(escapeCsvCell('-1+1')).toBe('"\'-1+1"');
    expect(escapeCsvCell('@evil')).toBe('"\'@evil"');
    expect(escapeCsvCell('\t=1+1')).toBe('"\'\t=1+1"');
    expect(escapeCsvCell('Odisha')).toBe('"Odisha"');
  });

  it('isolates public catalog exports from private/user-submitted/sensitive records', () => {
    const valid = OFFICIAL_SOURCES[0];
    expect(toPublicSourceRecord(valid)?.id).toBe(valid.id);
    expect(toPublicSourceRecord({ ...valid, isPublicView: false })).toBeNull();
    expect(toPublicSourceRecord({ ...valid, userSubmitted: true })).toBeNull();
    expect(toPublicSourceRecord({ ...valid, userNotes: 'private note' })).toBeNull();
    expect(toPublicSourceRecord({ ...valid, sourceUrl: 'https://unofficial.example.com/' })).toBeNull();
    expect(toPublicSourceRecord({ ...valid, title: 'Contact 9876543210' })).toBeNull();

    const csv = buildPublicCatalogCsv([
      valid,
      { ...valid, id: 'private-leak', isPublicView: false, title: '=HACK()' },
    ]);
    expect(csv).toContain(valid.id);
    expect(csv).not.toContain('private-leak');
    expect(csv).not.toContain('HACK');
  });

  it('keeps private preparation packets isolated and redacted', () => {
    const resolved = resolveReliefWorkflow(DEFAULT_GUIDE_INPUT, '2026-12-30');
    const packet = buildPrivatePreparationPacket({
      resolved,
      checkedDocIds: [resolved.documents[0].id],
      personalNotes: 'Called officer; Aadhaar 2345 6789 0123 and otp=123456',
      referenceHint: 'DRF-2026-4455',
    });
    expect(packet.isPublicView).toBe(false);
    expect(packet.maskedReference).toBe('****4455');
    expect(packet.redactedNotes).not.toContain('2345 6789 0123');
    expect(packet.redactedNotes).not.toContain('123456');
  });

  it('builds redacted correction drafts and rejects unofficial/HTTP URLs', () => {
    const bad = buildCorrectionDraft(
      {
        sourceId: 'mha-dm-sdrf-norms',
        category: 'broken_or_moved_url',
        observedDate: '2026-02-30',
        officialReferenceUrl: 'http://ndmindia.mha.gov.in/',
        description: 'short',
      },
      OFFICIAL_SOURCES,
      '2026-12-30'
    );
    expect(bad.valid).toBe(false);
    expect(bad.errors.observedDate).toBeTruthy();
    expect(bad.errors.officialReferenceUrl).toBeTruthy();
    expect(bad.errors.description).toBeTruthy();

    const good = buildCorrectionDraft(
      {
        sourceId: 'mha-dm-sdrf-norms',
        category: 'outdated_rule_version',
        observedDate: '2026-12-30',
        officialReferenceUrl: 'https://ndmindia.mha.gov.in/?ref=test',
        description: 'Updated circular observed; remove personal contact 9876543210 from notes.',
      },
      OFFICIAL_SOURCES,
      '2026-12-30'
    );
    expect(good.valid).toBe(true);
    expect(good.draft.isPublicView).toBe(false);
    expect(good.draft.officialReferenceUrl).toBe('https://ndmindia.mha.gov.in/');
    expect(good.draft.redactedDescription).not.toContain('9876543210');
  });

  it('defaults to memory-only storage, saves only allowlisted fields on opt-in, and recovers cleanly', () => {
    const storage = createMemoryStorage();
    const initial = loadPersistedState(storage);
    expect(initial.state.consentToStoreLocally).toBe(false);
    expect(savePersistedState({ ...initial.state, consentToStoreLocally: false }, storage).saved).toBe(false);
    expect(storage.getItem(STORAGE_KEY)).toBeNull();

    savePersistedState(
      {
        consentToStoreLocally: true,
        guideInput: { ...DEFAULT_GUIDE_INPUT, stateCode: 'KL' },
        checkedDocIds: ['doc-event-notice'],
        personalNotes: 'NEVER SAVE ME',
        referenceHint: 'SECRET-1234',
      },
      storage
    );
    const rawSaved = storage.getItem(STORAGE_KEY);
    expect(rawSaved).toContain('"stateCode":"KL"');
    expect(rawSaved).not.toContain('NEVER SAVE ME');
    expect(rawSaved).not.toContain('SECRET-1234');

    const reloaded = loadPersistedState(storage);
    expect(reloaded.state.guideInput.stateCode).toBe('KL');

    clearPersistedState(storage);
    expect(storage.getItem(STORAGE_KEY)).toBeNull();

    // Corrupt JSON recovery
    const corrupt = createMemoryStorage({ [STORAGE_KEY]: '{not-json' });
    const rec1 = loadPersistedState(corrupt);
    expect(rec1.notice).toContain('corrupted');
    expect(corrupt.getItem(STORAGE_KEY)).toBeNull();

    // Schema mismatch recovery
    const oldSchema = createMemoryStorage({
      [STORAGE_KEY]: JSON.stringify({ schemaVersion: '0.0.1', consentToStoreLocally: true }),
    });
    const rec2 = loadPersistedState(oldSchema);
    expect(rec2.notice).toContain('older schema');
    expect(oldSchema.getItem(STORAGE_KEY)).toBeNull();

    // Blocked storage & QuotaExceededError
    const blocked = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
    };
    expect(loadPersistedState(blocked).storageAvailable).toBe(false);

    const quotaStorage = {
      getItem: () => null,
      setItem: () => {
        const err = new Error('quota');
        err.name = 'QuotaExceededError';
        throw err;
      },
      removeItem: () => {},
    };
    const quotaRes = savePersistedState(
      { consentToStoreLocally: true, guideInput: DEFAULT_GUIDE_INPUT, checkedDocIds: [] },
      quotaStorage
    );
    expect(quotaRes.saved).toBe(false);
    expect(quotaRes.notice).toContain('quota');

    expect(SCHEMA_VERSION).toBe('1.0.0');
  });
});
