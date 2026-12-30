import { describe, expect, it } from 'vitest';
import { JURISDICTIONS, OFFICIAL_SOURCES } from './catalog.js';
import {
  buildWorkflowGuidance,
  evaluateFreshness,
  exportChecklistText,
  exportPublicSourcesCsv,
  exportPublicSourcesJson,
  filterSources,
  formatCorrectionMarkdown,
  getPublicCatalogSources,
  summarizeSourceFreshness,
} from './engine.js';
import {
  detectSensitiveData,
  escapeCsvCell,
  isOfficialAllowedUrl,
  maskReference,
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
  createInitialPersistedState,
  parseIsoCalendarDate,
  validateWorkflowDates,
} from './schema.js';
import { clearLocalState, loadLocalState, saveLocalState } from './storage.js';

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    },
    removeItem: (k) => {
      map.delete(k);
    },
    _dump: () => Object.fromEntries(map.entries()),
  };
}

describe('catalog integrity (#6913)', () => {
  it('has unique source IDs, covers all 4 authority tiers, and uses only allowlisted HTTPS URLs', () => {
    const ids = OFFICIAL_SOURCES.map((s) => s.sourceId);
    expect(new Set(ids).size).toBe(ids.length);

    const tiers = new Set(OFFICIAL_SOURCES.map((s) => s.authorityTier));
    expect(tiers.has('central')).toBe(true);
    expect(tiers.has('state')).toBe(true);
    expect(tiers.has('district')).toBe(true);
    expect(tiers.has('local_body')).toBe(true);

    for (const src of OFFICIAL_SOURCES) {
      expect(src.issuingAuthority).toBeTruthy();
      expect(src.applicableGeography).toBeTruthy();
      expect(src.ruleOrNoticeVersion).toBeTruthy();
      expect(src.publicationDate).toBeNull();
      if (src.sourceUrl !== null) {
        expect(isOfficialAllowedUrl(src.sourceUrl)).toBe(true);
      }
    }
  });

  it('transparently exposes conflicting, outdated, partial, unavailable, and out_of_scope statuses', () => {
    const statuses = new Set(OFFICIAL_SOURCES.map((s) => s.verificationStatus));
    expect(statuses.has('verified')).toBe(true);
    expect(statuses.has('conflicting')).toBe(true);
    expect(statuses.has('outdated')).toBe(true);
    expect(statuses.has('partial')).toBe(true);
    expect(statuses.has('unavailable')).toBe(true);
    expect(statuses.has('out_of_scope')).toBe(true);
  });
});

describe('schema & date validation (#6913)', () => {
  it('rejects impossible calendar dates, future dates, and inverted ranges', () => {
    expect(parseIsoCalendarDate('2026-02-30')).toBeNull();
    expect(parseIsoCalendarDate('2026-13-01')).toBeNull();
    expect(parseIsoCalendarDate('2026-12-29')).not.toBeNull();

    const invalid = validateWorkflowDates(
      { applicationDate: '2026-02-30', orderDate: '2027-01-15' },
      DEFAULT_REFERENCE_DATE,
    );
    expect(invalid.isValid).toBe(false);
    expect(invalid.errors.applicationDate).toBeTruthy();
    expect(invalid.errors.orderDate).toBeTruthy();

    const inverted = validateWorkflowDates(
      { applicationDate: '2026-12-10', orderDate: '2026-12-01' },
      DEFAULT_REFERENCE_DATE,
    );
    expect(inverted.isValid).toBe(false);
    expect(inverted.errors.orderDate).toContain('earlier');

    const agingOrder = validateWorkflowDates(
      { applicationDate: '2026-10-01', orderDate: '2026-11-01' },
      DEFAULT_REFERENCE_DATE,
    );
    expect(agingOrder.isValid).toBe(true);
    expect(agingOrder.warnings.length).toBeGreaterThan(0);
  });
});

describe('freshness & jurisdiction routing (#6913)', () => {
  it('classifies verified, aging, outdated, invalid_date, future_date, and special statuses', () => {
    expect(
      evaluateFreshness(
        { sourceType: 'ror_mutation_portal', verificationStatus: 'verified', lastVerifiedDate: '2026-12-20' },
        '2026-12-30',
      ).state,
    ).toBe('verified');
    expect(
      evaluateFreshness(
        { sourceType: 'ror_mutation_portal', verificationStatus: 'verified', lastVerifiedDate: '2026-11-15' },
        '2026-12-30',
      ).state,
    ).toBe('aging');
    expect(
      evaluateFreshness(
        { sourceType: 'ror_mutation_portal', verificationStatus: 'verified', lastVerifiedDate: '2026-10-01' },
        '2026-12-30',
      ).state,
    ).toBe('outdated');
    expect(
      evaluateFreshness(
        { sourceType: 'ror_mutation_portal', verificationStatus: 'verified', lastVerifiedDate: '2027-01-05' },
        '2026-12-30',
      ).state,
    ).toBe('future_date');
    expect(
      evaluateFreshness(
        { sourceType: 'ror_mutation_portal', verificationStatus: 'verified', lastVerifiedDate: 'bad-date' },
        '2026-12-30',
      ).state,
    ).toBe('invalid_date');
    expect(
      evaluateFreshness({ verificationStatus: 'unavailable' }, '2026-12-30').state,
    ).toBe('unavailable');
    expect(
      evaluateFreshness({ verificationStatus: 'conflicting' }, '2026-12-30').state,
    ).toBe('conflicting');
  });

  it('handles jurisdiction differences and refuses to substitute rules for OTHER fallback', () => {
    const rj = buildWorkflowGuidance({ ...DEFAULT_WORKFLOW_INPUT, stateCode: 'RJ' });
    expect(rj.disclosures.some((d) => d.includes('Dual official domain'))).toBe(true);

    const dl = buildWorkflowGuidance({ ...DEFAULT_WORKFLOW_INPUT, stateCode: 'DL' });
    expect(dl.disclosures.some((d) => d.includes('Partial coverage'))).toBe(true);

    const ts = buildWorkflowGuidance({ ...DEFAULT_WORKFLOW_INPUT, stateCode: 'TS' });
    expect(ts.disclosures.some((d) => d.includes('Dharani'))).toBe(true);

    const other = buildWorkflowGuidance({ ...DEFAULT_WORKFLOW_INPUT, stateCode: 'OTHER' });
    expect(other.jurisdiction.code).toBe('OTHER');
    expect(other.stateSources).toHaveLength(0);
    expect(other.disclosures.some((d) => d.includes('refuses to substitute'))).toBe(true);

    expect(JURISDICTIONS.length).toBeGreaterThanOrEqual(15);
  });

  it('tailors checklist, escalation ladder, and disclosures for special contexts and rejections', () => {
    const tribal = buildWorkflowGuidance({
      ...DEFAULT_WORKFLOW_INPUT,
      landContext: 'forest_tribal_scheduled',
      matterType: 'inheritance_contested_or_will',
      hasWillOrMinorHeir: true,
      caseStatus: 'rejected_or_returned',
      isEncumberedOrMortgaged: true,
    });
    expect(tribal.escalationLadder[0].level).toContain('Special Statutory Safeguard');
    expect(tribal.checklist.some((i) => i.id === 'doc-will')).toBe(true);
    expect(tribal.checklist.some((i) => i.id === 'doc-guardian')).toBe(true);
    expect(tribal.checklist.some((i) => i.id === 'doc-ec')).toBe(true);
    expect(tribal.checklist.some((i) => i.id === 'doc-order')).toBe(true);
    expect(tribal.disclosures.some((d) => d.includes('CPGRAMS'))).toBe(true);

    const checklistText = exportChecklistText(tribal, ['doc-ror']);
    expect(checklistText).toContain('[x] Current RoR');
    expect(checklistText).toContain('Not a government application');
  });

  it('filters and summarizes sources cleanly', () => {
    const all = getPublicCatalogSources(DEFAULT_REFERENCE_DATE);
    const summary = summarizeSourceFreshness(all);
    expect(summary.total).toBe(all.length);
    expect(summary.conflicting).toBeGreaterThan(0);
    expect(filterSources(all, { query: 'no-match-xyz-999' })).toHaveLength(0);
    expect(filterSources(all, { tier: 'district' }).every((s) => s.authorityTier === 'district')).toBe(true);
  });
});

describe('privacy, allowlist, isolation & CSV safety (#6913)', () => {
  it('detects and redacts sensitive identifiers while keeping dates and short survey numbers', () => {
    const sample =
      'Survey 142/3 dated 2026-12-10; Aadhaar 1234 5678 9012, phone 9876543210, email test@example.com, PAN ABCDE1234F, IFSC SBIN0001234, OTP 445566, UPI ramesh@oksbi, acct 123456789012';
    const detected = detectSensitiveData(sample);
    expect(detected.length).toBeGreaterThanOrEqual(7);

    const redacted = redactSensitiveText(sample);
    expect(redacted.wasRedacted).toBe(true);
    expect(redacted.text).toContain('142/3');
    expect(redacted.text).toContain('2026-12-10');
    expect(redacted.text).not.toContain('1234 5678 9012');
    expect(redacted.text).not.toContain('9876543210');
    expect(redacted.text).not.toContain('test@example.com');
    expect(redacted.text).not.toContain('ABCDE1234F');
    expect(redacted.text).not.toContain('SBIN0001234');
    expect(redacted.text).not.toContain('445566');
    expect(redacted.text).not.toContain('ramesh@oksbi');
  });

  it('masks case references and strips control chars', () => {
    expect(maskReference('MUT-2026-987654')).toBe('****7654');
    expect(maskReference('AB12')).toBe('****AB12');
    expect(maskReference('')).toBe('');
    const { note } = sanitizePrivateNote({
      title: 'Note\u0000Title',
      caseRef: 'REQ-998877',
      body: 'Call 9876543210 later',
    });
    expect(note.title).toBe('NoteTitle');
    expect(note.maskedRef).toBe('****8877');
    expect(note.isPublicView).toBe(false);
    expect(note.submittedToGovernment).toBe(false);
    expect(note.body).not.toContain('9876543210');
  });

  it('enforces strict official HTTPS hostname allowlist', () => {
    expect(isOfficialAllowedUrl('https://mahabhumi.gov.in/')).toBe(true);
    expect(isOfficialAllowedUrl('http://mahabhumi.gov.in/')).toBe(false);
    expect(isOfficialAllowedUrl('https://user:pass@mahabhumi.gov.in/')).toBe(false);
    expect(isOfficialAllowedUrl('https://mahabhumi.gov.in:8443/')).toBe(false);
    expect(isOfficialAllowedUrl('https://mahabhumi.gov.in.evil.example/')).toBe(false);
    expect(isOfficialAllowedUrl('javascript:alert(1)')).toBe(false);
    expect(isOfficialAllowedUrl('https://example.com/')).toBe(false);
  });

  it('isolates public projections and neutralizes CSV formula injection (CWE-1236)', () => {
    expect(projectPublicSource({ sourceId: 'x', isPublicView: false, sourceUrl: 'https://dolr.gov.in/' })).toBeNull();
    expect(projectPublicSource({ sourceId: 'x', citizenSubmitted: true, sourceUrl: 'https://dolr.gov.in/' })).toBeNull();
    expect(projectPublicSource({ sourceId: 'x', isPrivate: true, sourceUrl: 'https://dolr.gov.in/' })).toBeNull();
    expect(projectPublicSource({ sourceId: 'x', sourceUrl: 'https://evil.example/' })).toBeNull();

    expect(escapeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(escapeCsvCell('+1+1')).toBe('"\'+1+1"');
    expect(escapeCsvCell('-2')).toBe('"\'-2"');
    expect(escapeCsvCell('@SUM(A1)')).toBe('"\'@SUM(A1)"');
    expect(escapeCsvCell('  =1+1')).toBe('"\'  =1+1"');

    const csv = exportPublicSourcesCsv([
      {
        sourceId: 'test',
        title: '=HYPERLINK("https://evil.example")',
        issuingAuthority: 'Auth',
        authorityTier: 'central',
        sourceUrl: 'https://dolr.gov.in/',
        lastVerifiedDate: '2026-12-29',
        applicableGeography: 'India',
        ruleOrNoticeVersion: 'v1',
        freshness: { state: 'verified' },
      },
      { sourceId: 'leak', citizenSubmitted: true, title: 'PRIVATE' },
    ]);
    expect(csv).not.toContain('PRIVATE');
    expect(csv).toContain("'=HYPERLINK");

    const json = JSON.parse(exportPublicSourcesJson([{ sourceId: 'leak', isPublicView: false }]));
    expect(json.publicOnly).toBe(true);
    expect(json.records).toHaveLength(0);
  });

  it('validates correction drafts and generates non-submitted Markdown', () => {
    const allowed = new Set(['mh-eferfar']);
    const bad = sanitizeCorrectionDraft(
      { sourceId: 'mh-eferfar', description: 'too short', suggestedOfficialUrl: 'http://bad.example' },
      allowed,
    );
    expect(bad.isValid).toBe(false);
    expect(bad.errors.description).toBeTruthy();
    expect(bad.errors.suggestedOfficialUrl).toBeTruthy();

    const good = sanitizeCorrectionDraft(
      {
        sourceId: 'mh-eferfar',
        category: 'broken_link',
        description: 'Official link redirected improperly; test contact 9876543210 removed.',
        suggestedOfficialUrl: 'https://eferfar.maharashtra.gov.in/',
      },
      allowed,
    );
    expect(good.isValid).toBe(true);
    expect(good.draft.submittedToServer).toBe(false);
    expect(good.draft.description).not.toContain('9876543210');

    const md = formatCorrectionMarkdown(good.draft, 'e-Ferfar');
    expect(md).toContain('- [x] Broken link');
    expect(md).toContain('Not submitted to any server');
  });
});

describe('consent-gated storage (#6913)', () => {
  it('stays in memory until consent is enabled and removes data on opt-out/clear', () => {
    const mem = createMemoryStorage();
    const state = createInitialPersistedState();
    expect(state.consentToStoreLocally).toBe(false);

    expect(saveLocalState(state, mem).saved).toBe(false);
    expect(mem.getItem(STORAGE_KEY)).toBeNull();

    const optedIn = { ...state, consentToStoreLocally: true };
    expect(saveLocalState(optedIn, mem).saved).toBe(true);
    expect(mem.getItem(STORAGE_KEY)).toContain(SCHEMA_VERSION);

    const loaded = loadLocalState(mem);
    expect(loaded.recovered).toBe(false);
    expect(loaded.state.consentToStoreLocally).toBe(true);

    clearLocalState(mem);
    expect(mem.getItem(STORAGE_KEY)).toBeNull();
  });

  it('recovers gracefully from corrupt JSON, schema mismatch, null storage, SecurityError, and quota error', () => {
    const corrupt = createMemoryStorage({ [STORAGE_KEY]: '{not-json' });
    const r1 = loadLocalState(corrupt);
    expect(r1.recovered).toBe(true);
    expect(corrupt.getItem(STORAGE_KEY)).toBeNull();

    const mismatch = createMemoryStorage({
      [STORAGE_KEY]: JSON.stringify({ ...createInitialPersistedState(), schemaVersion: '0.0.1' }),
    });
    const r2 = loadLocalState(mismatch);
    expect(r2.recovered).toBe(true);
    expect(r2.notice).toContain('older schema');

    expect(loadLocalState(null).recovered).toBe(false);

    const blocked = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        const err = new Error('Quota');
        err.name = 'QuotaExceededError';
        throw err;
      },
      removeItem: () => {},
    };
    expect(loadLocalState(blocked).recovered).toBe(true);
    const saveErr = saveLocalState({ ...createInitialPersistedState(), consentToStoreLocally: true }, blocked);
    expect(saveErr.saved).toBe(false);
    expect(saveErr.notice).toContain('quota');
  });
});
