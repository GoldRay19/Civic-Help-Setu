import { describe, expect, it } from 'vitest';
import {
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  buildChecklistSummaryText,
  buildCorrectionIssueMarkdown,
  buildWorkflowGuidance,
  computeChecklistReadiness,
  evaluateSourceFreshness,
  exportPublicSourcesCsv,
  exportPublicSourcesJson,
  filterPublicSources,
  getPublicCatalogSources,
} from './engine.js';
import {
  detectSensitiveData,
  escapeCsvCell,
  isAllowedOfficialUrl,
  maskReferenceId,
  projectPublicSource,
  redactSensitiveText,
  sanitizeCorrectionDraft,
  sanitizePrivateNote,
} from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  DEFAULT_WORKFLOW_INPUT,
  SCHEMA_VERSION,
  STORAGE_KEY,
  isValidIsoDate,
  validateWorkflowInput,
} from './schema.js';
import {
  clearLocalState,
  createEmptyState,
  loadLocalState,
  saveLocalState,
} from './storage.js';

function createMemoryStorage(seed = {}) {
  const store = new Map(Object.entries(seed));
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => {
      store.set(key, String(value));
    },
    removeItem: (key) => {
      store.delete(key);
    },
    has: (key) => store.has(key),
    size: () => store.size,
  };
}

describe('catalog integrity (#6893)', () => {
  it('has unique sourceIds, required metadata, and strictly allowlisted HTTPS URLs', () => {
    const ids = OFFICIAL_SOURCES.map((s) => s.sourceId);
    expect(new Set(ids).size).toBe(ids.length);

    for (const source of OFFICIAL_SOURCES) {
      expect(source.issuingAuthority).toBeTruthy();
      expect(source.applicableGeography).toBeTruthy();
      expect(source.ruleOrNoticeVersion).toBeTruthy();
      expect(source.verificationProvenance).toBeTruthy();
      expect(['central', 'state', 'district', 'local_body']).toContain(source.authorityTier);

      if (source.verificationStatus === 'unavailable') {
        expect(source.sourceUrl).toBeNull();
        expect(source.lastVerifiedDate).toBeNull();
      } else {
        expect(isAllowedOfficialUrl(source.sourceUrl)).toBe(true);
        expect(isValidIsoDate(source.lastVerifiedDate)).toBe(true);
      }

      if (source.publicationDate !== null) {
        expect(isValidIsoDate(source.publicationDate)).toBe(true);
      }
    }
  });

  it('links every jurisdiction profile exclusively to known sourceIds and includes OTHER fallback', () => {
    const sourceIds = new Set(OFFICIAL_SOURCES.map((s) => s.sourceId));
    const codes = JURISDICTION_PROFILES.map((j) => j.code);
    expect(new Set(codes).size).toBe(codes.length);
    expect(codes).toContain('OTHER');
    expect(codes.length).toBeGreaterThanOrEqual(16);

    for (const profile of JURISDICTION_PROFILES) {
      expect(profile.sourceIds.length).toBeGreaterThan(0);
      for (const sid of profile.sourceIds) {
        expect(sourceIds.has(sid)).toBe(true);
      }
    }
  });
});

describe('schema & date validation (#6893)', () => {
  it('rejects impossible calendar dates and accepts valid leap-day / ISO dates', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('30-12-2026')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
  });

  it('validates workflow inputs and catches noticeDate earlier than applicationDate', () => {
    const codes = JURISDICTION_PROFILES.map((j) => j.code);
    const bad = validateWorkflowInput(
      {
        ...DEFAULT_WORKFLOW_INPUT,
        stateCode: 'ZZ',
        applicationDate: '2026-12-20',
        noticeDate: '2026-12-10',
      },
      codes,
    );
    expect(bad.valid).toBe(false);
    expect(bad.errors.stateCode).toBeTruthy();
    expect(bad.errors.noticeDate).toBeTruthy();

    const good = validateWorkflowInput(
      {
        ...DEFAULT_WORKFLOW_INPUT,
        applicationDate: '2026-12-10',
        noticeDate: '2026-12-20',
      },
      codes,
    );
    expect(good.valid).toBe(true);
    expect(good.errors).toEqual({});
  });
});

describe('privacy & URL allowlist safeguards (#6893)', () => {
  it('accepts only credential-free HTTPS allowlisted .gov.in/.nic.in URLs', () => {
    expect(isAllowedOfficialUrl('https://dolr.gov.in/')).toBe(true);
    expect(isAllowedOfficialUrl('https://meebhoomi.ap.gov.in/')).toBe(true);
    expect(isAllowedOfficialUrl('https://bhulekh.ori.nic.in/')).toBe(true);
    expect(isAllowedOfficialUrl('http://dolr.gov.in/')).toBe(false);
    expect(isAllowedOfficialUrl('https://user:pass@dolr.gov.in/')).toBe(false);
    expect(isAllowedOfficialUrl('https://dolr.gov.in:8443/')).toBe(false);
    expect(isAllowedOfficialUrl('https://dolr.gov.in.evil.example/')).toBe(false);
    expect(isAllowedOfficialUrl('javascript:alert(1)')).toBe(false);
    expect(isAllowedOfficialUrl('https://random-blog.example.com/')).toBe(false);
    expect(isAllowedOfficialUrl('https://dolr.gov.in/\npath')).toBe(false);
  });

  it('redacts Aadhaar, PAN, IFSC, UPI, email, phone, bank account, OTP/password, and preserves dates/plot IDs', () => {
    const sample =
      'Plot 142/3 dated 2026-12-29 Aadhaar 1234 5678 9012 PAN ABCDE1234F IFSC SBIN0001234 UPI ramesh@oksbi mail test@example.com phone 9876543210 acct: 123456789012 OTP: 482910\u0007';
    const result = redactSensitiveText(sample);
    expect(result.wasRedacted).toBe(true);
    expect(result.redacted).toContain('142/3');
    expect(result.redacted).toContain('2026-12-29');
    expect(result.redacted).not.toContain('1234 5678 9012');
    expect(result.redacted).not.toContain('ABCDE1234F');
    expect(result.redacted).not.toContain('SBIN0001234');
    expect(result.redacted).not.toContain('ramesh@oksbi');
    expect(result.redacted).not.toContain('test@example.com');
    expect(result.redacted).not.toContain('9876543210');
    expect(result.redacted).not.toContain('123456789012');
    expect(result.redacted).not.toContain('482910');
    expect(result.redacted).not.toContain('\u0007');
    expect(detectSensitiveData('Plot 142/3 verified 2026-12-29')).toEqual([]);
  });

  it('masks case references and hard-locks non-public flags on private notes and drafts', () => {
    expect(maskReferenceId('MUT-2026-987654')).toBe('****7654');
    expect(maskReferenceId('****7654')).toBe('****7654');
    expect(maskReferenceId('123')).toBe('****');
    expect(maskReferenceId('****')).toBe('****');
    expect(maskReferenceId('')).toBe('');

    const { note, warnings } = sanitizePrivateNote({
      title: 'Note for 9876543210',
      referenceId: 'CASE20269912',
      noteText: 'Called office regarding OTP 123456',
      isPublicView: true,
      officiallyConfirmed: true,
      submittedToGovernment: true,
    });
    expect(warnings.length).toBeGreaterThan(0);
    expect(note.referenceId).toBe('****9912');
    expect(note.isPublicView).toBe(false);
    expect(note.officiallyConfirmed).toBe(false);
    expect(note.submittedToGovernment).toBe(false);

    const { draft, urlRejected } = sanitizeCorrectionDraft({
      sourceId: 'mh-bhulekh',
      category: 'broken_link',
      description: 'Email me at user@example.com',
      officialSourceUrl: 'https://phishing.example.com/',
      isPublicView: true,
      submittedToServer: true,
    });
    expect(urlRejected).toBe(true);
    expect(draft.officialSourceUrl).toBe('');
    expect(draft.description).not.toContain('user@example.com');
    expect(draft.isPublicView).toBe(false);
    expect(draft.submittedToServer).toBe(false);
    expect(draft.officiallyVerified).toBe(false);
  });

  it('neutralizes CSV formula injection (CWE-1236) and drops private/citizen records from public projection', () => {
    expect(escapeCsvCell('=SUM(A1:A2)')).toBe('"\'=SUM(A1:A2)"');
    expect(escapeCsvCell('  +cmd')).toBe('"\'  +cmd"');
    expect(escapeCsvCell('@IMPORTXML("x")')).toBe('"\'@IMPORTXML(""x"")"');
    expect(escapeCsvCell('-1+2')).toBe('"\'-1+2"');

    expect(
      projectPublicSource({
        ...OFFICIAL_SOURCES[0],
        isPublicView: false,
      }),
    ).toBeNull();
    expect(
      projectPublicSource({
        ...OFFICIAL_SOURCES[0],
        isCitizenSubmission: true,
      }),
    ).toBeNull();
    expect(
      projectPublicSource({
        ...OFFICIAL_SOURCES[0],
        sourceUrl: 'https://evil.example.com/',
      }),
    ).toBeNull();

    const json = exportPublicSourcesJson(
      [
        OFFICIAL_SOURCES[0],
        { ...OFFICIAL_SOURCES[1], isPublicView: false, title: 'SECRET PRIVATE NOTE' },
      ],
      DEFAULT_REFERENCE_DATE,
    );
    expect(json).not.toContain('SECRET PRIVATE NOTE');
    expect(JSON.parse(json).containsPersonalData).toBe(false);

    const csv = exportPublicSourcesCsv(
      [
        {
          ...OFFICIAL_SOURCES[0],
          title: '=HYPERLINK("https://evil.example")',
        },
        { ...OFFICIAL_SOURCES[1], submittedByUser: true, title: 'USER LEAK' },
      ],
      DEFAULT_REFERENCE_DATE,
    );
    expect(csv).not.toContain('USER LEAK');
    expect(csv).toContain('"\'=HYPERLINK');
  });
});

describe('freshness evaluation & jurisdiction engine (#6893)', () => {
  it('handles verified, aging, outdated, conflicting, partial, unavailable, out_of_scope, invalid_date, and future_date', () => {
    expect(evaluateSourceFreshness(OFFICIAL_SOURCES.find((s) => s.sourceId === 'ap-meebhoomi'), '2026-12-30').state).toBe('verified');
    expect(evaluateSourceFreshness(OFFICIAL_SOURCES.find((s) => s.sourceId === 'ap-meebhoomi'), '2027-02-05').state).toBe('aging');
    expect(evaluateSourceFreshness(OFFICIAL_SOURCES.find((s) => s.sourceId === 'mh-mahabhumi'), '2026-12-30').state).toBe('outdated');
    expect(evaluateSourceFreshness(OFFICIAL_SOURCES.find((s) => s.sourceId === 'rj-apnakhata-gov'), '2026-12-30').state).toBe('conflicting');
    expect(evaluateSourceFreshness(OFFICIAL_SOURCES.find((s) => s.sourceId === 'dl-dlrc'), '2026-12-30').state).toBe('partial');
    expect(evaluateSourceFreshness(OFFICIAL_SOURCES.find((s) => s.sourceId === 'gap-district-notices'), '2026-12-30').state).toBe('unavailable');
    expect(evaluateSourceFreshness(OFFICIAL_SOURCES.find((s) => s.sourceId === 'central-cpgrams-scope'), '2026-12-30').state).toBe('out_of_scope');
    expect(evaluateSourceFreshness({ ...OFFICIAL_SOURCES[0], lastVerifiedDate: '2026-02-30' }, '2026-12-30').state).toBe('invalid_date');
    expect(evaluateSourceFreshness({ ...OFFICIAL_SOURCES[0], lastVerifiedDate: '2027-01-15' }, '2026-12-30').state).toBe('future_date');
  });

  it('routes OTHER fallback without substituting another state and flags conflicts/disputes/urban context', () => {
    const other = buildWorkflowGuidance({ ...DEFAULT_WORKFLOW_INPUT, stateCode: 'OTHER' }, '2026-12-30');
    expect(other.jurisdiction.code).toBe('OTHER');
    expect(other.alerts.some((a) => a.title.includes('Unlisted State'))).toBe(true);
    expect(other.stateSources.map((s) => s.sourceId)).toContain('central-igod');

    const contested = buildWorkflowGuidance(
      {
        ...DEFAULT_WORKFLOW_INPUT,
        stateCode: 'KL',
        landContext: 'forest_tribal_scheduled',
        matterType: 'inheritance_contested_or_will',
        caseStatus: 'objection_filed',
        isCoOwnerDisputed: 'yes',
        applicationDate: '2026-12-01',
      },
      '2026-12-30',
    );
    expect(contested.alerts.some((a) => a.title.includes('fiscal mutation vs legal title'))).toBe(true);
    expect(contested.alerts.some((a) => a.title.includes('Special statutory land protections'))).toBe(true);
    expect(contested.alerts.some((a) => a.title.includes('Conflicting'))).toBe(true);
    expect(contested.summary.elapsedDays).toBe(29);
    expect(contested.tailoredDocuments.some((d) => d.docId === 'will-probate-succession')).toBe(true);
    expect(contested.tailoredDocuments.some((d) => d.docId === 'scheduled-land-permission')).toBe(true);
    expect(contested.appealLadder.some((s) => s.label.includes('CPGRAMS'))).toBe(true);

    const unregisteredSale = buildWorkflowGuidance(
      {
        ...DEFAULT_WORKFLOW_INPUT,
        stateCode: 'UP',
        matterType: 'registered_sale_deed',
        hasRegisteredDeedOrOrder: 'no',
      },
      '2026-12-30',
    );
    expect(unregisteredSale.alerts.some((a) => a.title.includes('Unregistered sale'))).toBe(true);
  });

  it('computes checklist readiness, summary text, public source filtering, and issue markdown', () => {
    const guidance = buildWorkflowGuidance(
      { ...DEFAULT_WORKFLOW_INPUT, stateCode: 'KA', landContext: 'urban_municipal' },
      '2026-12-30',
    );
    const readiness = computeChecklistReadiness(guidance.tailoredDocuments, ['municipal-tax-receipt']);
    expect(readiness.totalDone).toBe(1);
    expect(readiness.requiredDone).toBeGreaterThanOrEqual(1);

    const summaryText = buildChecklistSummaryText(guidance, ['municipal-tax-receipt']);
    expect(summaryText).toContain('Karnataka');
    expect(summaryText).toContain('Information and navigation aid only');

    const flagged = filterPublicSources(OFFICIAL_SOURCES, { freshnessFilter: 'flagged' }, '2026-12-30');
    expect(flagged.length).toBeGreaterThanOrEqual(8);
    expect(getPublicCatalogSources('2026-12-30').length).toBe(OFFICIAL_SOURCES.length);

    const none = filterPublicSources(OFFICIAL_SOURCES, { query: 'zzz-no-match-999' }, '2026-12-30');
    expect(none).toEqual([]);

    const report = buildCorrectionIssueMarkdown({
      sourceId: 'rj-apnakhata-gov',
      category: 'conflicting_portal',
      description: 'Dual portal notice updated; contact 9876543210',
      officialSourceUrl: 'https://apnakhata.rajasthan.gov.in/',
    });
    expect(report.markdown).toContain('**Service Name**');
    expect(report.markdown).not.toContain('9876543210');
    expect(report.draft.isPublicView).toBe(false);
  });
});

describe('consent-gated storage (#6893)', () => {
  it('stays memory-only until opted in, deletes immediately on opt-out, and clears cleanly', () => {
    const storage = createMemoryStorage();
    const state = createEmptyState();
    expect(saveLocalState(state, storage).saved).toBe(false);
    expect(storage.size()).toBe(0);

    const optedIn = {
      ...state,
      consentToStoreLocally: true,
      privateNotes: [{ title: 'Check order', referenceId: 'ABC123456', noteText: 'PAN ABCDE1234F' }],
    };
    const saved = saveLocalState(optedIn, storage);
    expect(saved.saved).toBe(true);
    expect(storage.has(STORAGE_KEY)).toBe(true);

    const loaded = loadLocalState(storage);
    expect(loaded.status).toBe('loaded');
    expect(loaded.state.privateNotes[0].referenceId).toBe('****3456');
    expect(loaded.state.privateNotes[0].noteText).not.toContain('ABCDE1234F');
    expect(loaded.state.privateNotes[0].isPublicView).toBe(false);

    saveLocalState({ ...optedIn, consentToStoreLocally: false }, storage);
    expect(storage.has(STORAGE_KEY)).toBe(false);

    saveLocalState(optedIn, storage);
    expect(clearLocalState(storage).cleared).toBe(true);
    expect(storage.has(STORAGE_KEY)).toBe(false);
  });

  it('recovers gracefully from corrupted JSON, outdated schemaVersion, and quota/blocked errors', () => {
    const corrupt = createMemoryStorage({ [STORAGE_KEY]: '{not-json' });
    const corruptRes = loadLocalState(corrupt);
    expect(corruptRes.status).toBe('corrupted_recovered');
    expect(corrupt.has(STORAGE_KEY)).toBe(false);

    const mismatch = createMemoryStorage({
      [STORAGE_KEY]: JSON.stringify({ schemaVersion: '0.1.0', consentToStoreLocally: true }),
    });
    const mismatchRes = loadLocalState(mismatch);
    expect(mismatchRes.status).toBe('schema_mismatch');
    expect(mismatch.has(STORAGE_KEY)).toBe(false);

    const validSchemaNoConsent = createMemoryStorage({
      [STORAGE_KEY]: JSON.stringify({ schemaVersion: SCHEMA_VERSION, consentToStoreLocally: false }),
    });
    expect(loadLocalState(validSchemaNoConsent).status).toBe('consent_absent');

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
    expect(loadLocalState(blocked).status).toBe('storage_unavailable');
    expect(saveLocalState({ ...createEmptyState(), consentToStoreLocally: true }, blocked).status).toBe('quota_or_blocked');
  });
});
