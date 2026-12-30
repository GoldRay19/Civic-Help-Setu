import { describe, expect, it } from 'vitest';
import routeEntries from '../../learn/routes/disability-certificate-udid-cross-department-service-navigator-6911.js';
import {
  STORAGE_KEY,
  validateGuideInput,
  validateSourceRecord,
} from './schema.js';
import {
  detectSensitiveData,
  escapeCsvCell,
  getSafeOfficialUrl,
  isAllowedOfficialHttpsUrl,
  maskReferenceId,
  redactSensitiveText,
  toPublicCatalogRecord,
} from './privacy.js';
import { OFFICIAL_SOURCES, STATE_PROFILES } from './sources.js';
import {
  clearStoredState,
  cloneDefaultState,
  loadStoredState,
  saveStoredState,
} from './storage.js';
import {
  ALLOWED_STATE_CODES,
  buildCorrectionDraft,
  buildPrivatePacket,
  buildPublicCatalogCsv,
  calculateSection59Window,
  evaluateSourceFreshness,
  filterSources,
  filterStatuses,
  resolveJurisdictionWorkflow,
} from './workflowEngine.js';

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
    _map: map,
  };
}

describe('schema and source catalog integrity (#6911)', () => {
  it('validates every catalog source record and allows every non-empty URL', () => {
    expect(OFFICIAL_SOURCES.length).toBeGreaterThanOrEqual(25);
    for (const source of OFFICIAL_SOURCES) {
      expect(validateSourceRecord(source)).toEqual([]);
      if (source.url) {
        expect(isAllowedOfficialHttpsUrl(source.url)).toBe(true);
      }
      expect(toPublicCatalogRecord(source)).not.toBeNull();
    }
  });

  it('exposes a valid auto-discovered Learn route entry without a leading slash', () => {
    expect(Array.isArray(routeEntries)).toBe(true);
    expect(routeEntries.length).toBe(1);
    const [entry] = routeEntries;
    expect(entry.path).toBe('disability-certificate-udid-cross-department-service-navigator-6911');
    expect(entry.path.startsWith('/')).toBe(false);
    expect(typeof entry.title).toBe('string');
    expect(typeof entry.load).toBe('function');
  });

  it('references a valid sourceId in every state profile', () => {
    const sourceIds = new Set(OFFICIAL_SOURCES.map((s) => s.id));
    for (const profile of STATE_PROFILES) {
      expect(sourceIds.has(profile.sourceId)).toBe(true);
    }
  });

  it('rejects invalid guide inputs and malformed calendar dates', () => {
    const res = validateGuideInput(
      {
        track: 'unknown_track',
        stateCode: 'ZZ',
        moveToDifferentState: true,
        destinationStateCode: 'YY',
        geography: 'invalid',
        cardStatus: 'invalid',
        percentageBand: 'invalid',
        rejectionDate: '2026-02-30',
      },
      ALLOWED_STATE_CODES
    );
    expect(res.valid).toBe(false);
    expect(res.errors.track).toBeTruthy();
    expect(res.errors.stateCode).toBeTruthy();
    expect(res.errors.destinationStateCode).toBeTruthy();
    expect(res.errors.geography).toBeTruthy();
    expect(res.errors.cardStatus).toBeTruthy();
    expect(res.errors.percentageBand).toBeTruthy();
    expect(res.errors.rejectionDate).toBeTruthy();
  });
});

describe('jurisdiction variations, freshness, and edge cases (#6911)', () => {
  const AS_OF = '2026-12-30';

  it('resolves Central, State, District, and Local Body tiers for urban, rural, and UT settings', () => {
    const urban = resolveJurisdictionWorkflow(
      {
        track: 'initial_certification',
        stateCode: 'MH',
        geography: 'urban',
        cardStatus: 'none',
        percentageBand: 'unknown',
      },
      AS_OF
    );
    expect(urban.authorityChain.map((t) => t.tier)).toEqual([
      'Central',
      'State / UT',
      'District',
      'Local Body',
    ]);
    expect(urban.authorityChain[3].authority).toContain('Municipal Corporation');
    expect(urban.sources.some((s) => s.id === 'src-so-6289-2026')).toBe(true);

    const rural = resolveJurisdictionWorkflow(
      {
        track: 'pension_social_security',
        stateCode: 'KA',
        geography: 'rural',
        cardStatus: 'udid_permanent',
        percentageBand: 'band_80_plus',
      },
      AS_OF
    );
    expect(rural.authorityChain[3].authority).toContain('Gram Panchayat');
    expect(rural.sources.some((s) => s.id === 'src-nsap-dord')).toBe(true);
    expect(rural.sources.some((s) => s.id === 'src-nsap-legacy')).toBe(true);

    const ut = resolveJurisdictionWorkflow(
      {
        track: 'initial_certification',
        stateCode: 'DL',
        geography: 'cantonment_or_ut',
        cardStatus: 'none',
        percentageBand: 'unknown',
      },
      AS_OF
    );
    expect(ut.authorityChain[3].authority).toContain('Cantonment Board / UT');
  });

  it('surfaces cross-state portability, Railways split, UP stale conflict, BI/MP URL gaps, and OTHER fallback', () => {
    const move = resolveJurisdictionWorkflow(
      {
        track: 'profile_correction_portability',
        stateCode: 'MH',
        moveToDifferentState: true,
        destinationStateCode: 'UP',
        geography: 'urban',
        cardStatus: 'udid_temporary_active',
        percentageBand: 'band_40_to_79',
      },
      AS_OF
    );
    expect(move.advisories.some((a) => a.title.includes('Section 58(3)'))).toBe(true);
    const upSource = move.sources.find((s) => s.id === 'src-state-up');
    expect(upSource.freshness.state).toBe('stale');
    expect(upSource.verificationStatus).toBe('conflicting');

    const rail = resolveJurisdictionWorkflow(
      {
        track: 'railway_concession',
        stateCode: 'TN',
        geography: 'urban',
        cardStatus: 'udid_permanent',
        percentageBand: 'band_40_to_79',
      },
      AS_OF
    );
    expect(rail.escalationLadder[2].level).toBe('Central Statutory Body');
    expect(rail.sources.some((s) => s.id === 'src-railways-divyangjan')).toBe(true);

    const bihar = resolveJurisdictionWorkflow(
      {
        track: 'initial_certification',
        stateCode: 'BI',
        geography: 'rural',
        cardStatus: 'none',
        percentageBand: 'unknown',
      },
      AS_OF
    );
    expect(bihar.sources.find((s) => s.id === 'src-state-bi').safeUrl).toBe('');

    const mp = resolveJurisdictionWorkflow(
      {
        track: 'initial_certification',
        stateCode: 'MP',
        geography: 'urban',
        cardStatus: 'none',
        percentageBand: 'unknown',
      },
      AS_OF
    );
    expect(mp.sources.find((s) => s.id === 'src-state-mp').safeUrl).toBe('');
    expect(mp.sources.find((s) => s.id === 'src-state-mp').verificationStatus).toBe('unavailable');

    const other = resolveJurisdictionWorkflow(
      {
        track: 'aids_livelihood_legal',
        stateCode: 'UNKNOWN_CODE',
        geography: 'urban',
        cardStatus: 'none',
        percentageBand: 'unknown',
      },
      AS_OF
    );
    expect(other.originProfile.code).toBe('OTHER');
  });

  it('includes minor checklist item only when isMinor is true', () => {
    const adult = resolveJurisdictionWorkflow(
      {
        track: 'initial_certification',
        stateCode: 'MH',
        geography: 'urban',
        cardStatus: 'none',
        percentageBand: 'unknown',
        isMinor: false,
      },
      AS_OF
    );
    const minor = resolveJurisdictionWorkflow(
      {
        track: 'initial_certification',
        stateCode: 'MH',
        geography: 'urban',
        cardStatus: 'none',
        percentageBand: 'unknown',
        isMinor: true,
      },
      AS_OF
    );
    expect(adult.checklist.some((i) => i.id === 'chk-guardian')).toBe(false);
    expect(minor.checklist.some((i) => i.id === 'chk-guardian')).toBe(true);
  });

  it('evaluates freshness states accurately including aging, stale, missing, and future dates', () => {
    const base = { sourceKind: 'state_portal' };
    expect(evaluateSourceFreshness({ ...base, lastVerifiedDate: '2026-12-20' }, AS_OF).state).toBe('fresh');
    expect(evaluateSourceFreshness({ ...base, lastVerifiedDate: '2026-10-01' }, AS_OF).state).toBe('aging');
    expect(evaluateSourceFreshness({ ...base, lastVerifiedDate: '2026-04-02' }, AS_OF).state).toBe('stale');
    expect(evaluateSourceFreshness({ ...base, lastVerifiedDate: null }, AS_OF).state).toBe('missing');
    expect(evaluateSourceFreshness({ ...base, lastVerifiedDate: '2027-01-10' }, AS_OF).state).toBe('future');
  });

  it('calculates Section 59(1) 90-day appeal windows for all edge cases', () => {
    expect(calculateSection59Window('', AS_OF).status).toBe('missing');
    expect(calculateSection59Window('2026-02-31', AS_OF).status).toBe('invalid');
    expect(calculateSection59Window('2027-01-05', AS_OF).status).toBe('future');
    expect(calculateSection59Window('2026-12-01', AS_OF).status).toBe('open');
    expect(calculateSection59Window('2026-10-10', AS_OF).status).toBe('urgent');
    expect(calculateSection59Window('2026-08-01', AS_OF).status).toBe('expired');
  });

  it('filters sources and statuses cleanly including empty states', () => {
    expect(filterSources({ query: 'bihar' }, AS_OF).map((s) => s.id)).toEqual(['src-state-bi']);
    expect(filterSources({ status: 'stale' }, AS_OF).some((s) => s.id === 'src-state-up')).toBe(true);
    expect(filterSources({ query: 'zzz-no-such-source' }, AS_OF)).toEqual([]);
    expect(filterStatuses({ query: 'Form-VIII' }).length).toBeGreaterThanOrEqual(1);
    expect(filterStatuses({ query: 'zzz-no-such-status' })).toEqual([]);
  });
});

describe('privacy, security, exports, and storage (#6911)', () => {
  it('detects and redacts sensitive personal, medical, and secret values without corrupting normal prose', () => {
    const sample =
      'Aadhaar 1234 5678 9012, ABHA 12-3456-7890-1234, UDID MH1234567890123456, MRN: HOSP99887, ' +
      'call 9876543210, mail user@example.com, PAN ABCDE1234F, IFSC SBIN0001234, UPI test@oksbi, ' +
      'OTP: 482910, acct 12345678901234 <script>alert(1)</script>';
    const detected = detectSensitiveData(sample);
    expect(detected.hasSensitiveData).toBe(true);
    expect(detected.findings.length).toBeGreaterThanOrEqual(8);

    const redacted = redactSensitiveText(sample);
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('MH1234567890123456');
    expect(redacted).not.toContain('HOSP99887');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('user@example.com');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('test@oksbi');
    expect(redacted).not.toContain('482910');
    expect(redacted).not.toContain('<script>');

    const prose = 'OTP delivery and udid-portal login depend on government servers.';
    expect(detectSensitiveData(prose).hasSensitiveData).toBe(false);
    expect(maskReferenceId('APP-2026-4321')).toBe('****4321');
    expect(maskReferenceId('12')).toBe('****');
  });

  it('enforces official HTTPS allowlist and strips query strings/fragments', () => {
    expect(getSafeOfficialUrl('https://www.swavlambancard.gov.in/path?token=secret#frag')).toBe(
      'https://www.swavlambancard.gov.in/path'
    );
    expect(isAllowedOfficialHttpsUrl('http://socialjustice.mp.gov.in/')).toBe(false);
    expect(isAllowedOfficialHttpsUrl('https://evil.example.com/')).toBe(false);
    expect(isAllowedOfficialHttpsUrl('https://user:pass@www.swavlambancard.gov.in/')).toBe(false);
    expect(isAllowedOfficialHttpsUrl('javascript:alert(1)')).toBe(false);
  });

  it('neutralizes CSV formula injection (CWE-1236) and isolates public vs private records', () => {
    expect(escapeCsvCell('=cmd|"/C calc"!A0')).toBe('"\'=cmd|""/C calc""!A0"');
    expect(escapeCsvCell(' +SUM(A1:A2)')).toBe("' +SUM(A1:A2)");
    expect(escapeCsvCell('@RISK')).toBe("'@RISK");

    expect(toPublicCatalogRecord({ id: 'x', isPublicView: false })).toBeNull();
    expect(toPublicCatalogRecord({ id: 'x', isUserSubmitted: true })).toBeNull();
    expect(toPublicCatalogRecord({ id: 'x', notes: 'private note' })).toBeNull();
    expect(toPublicCatalogRecord({ id: 'x', url: 'https://evil.example.com' })).toBeNull();
    expect(
      toPublicCatalogRecord({
        id: 'x',
        title: 'Bad',
        authority: 'Auth',
        jurisdictionLevel: 'State',
        geography: 'India',
        sourceKind: 'state_portal',
        ruleOrNoticeVersion: 'v1',
        verificationStatus: 'partial',
        summary: 'Email leak user@example.com',
      })
    ).toBeNull();

    const csv = buildPublicCatalogCsv('2026-12-30');
    expect(csv.split('\n').length).toBe(OFFICIAL_SOURCES.length + 1);
    expect(csv).toContain('src-udid-portal');
  });

  it('keeps storage memory-only by default, strips notes on opt-in, and recovers from errors', () => {
    const adapter = createMemoryStorage();
    const state = cloneDefaultState();
    state.form.privateNotes = 'Call 9876543210 tomorrow';
    expect(saveStoredState(state, adapter).saved).toBe(false);
    expect(adapter._map.has(STORAGE_KEY)).toBe(false);

    state.consentToStoreLocally = true;
    const saved = saveStoredState(state, adapter);
    expect(saved.saved).toBe(true);
    expect(saved.warning).toContain('excluded from browser storage');
    const persisted = JSON.parse(adapter._map.get(STORAGE_KEY));
    expect(persisted.form.privateNotes).toBe('');

    const loaded = loadStoredState(adapter);
    expect(loaded.state.consentToStoreLocally).toBe(true);

    clearStoredState(adapter);
    expect(adapter._map.has(STORAGE_KEY)).toBe(false);

    // Corrupted JSON recovery
    const corrupt = createMemoryStorage({ [STORAGE_KEY]: '{not-json' });
    expect(loadStoredState(corrupt).warning).toContain('corrupted JSON');

    // Incompatible schema version recovery
    const oldSchema = createMemoryStorage({
      [STORAGE_KEY]: JSON.stringify({ schemaVersion: 99, consentToStoreLocally: true }),
    });
    expect(loadStoredState(oldSchema).warning).toContain('incompatible schema version');
    expect(oldSchema._map.has(STORAGE_KEY)).toBe(false);

    // Quota / blocked storage fallback
    const failing = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {
        throw new Error('Blocked');
      },
    };
    const fallback = saveStoredState({ ...state, consentToStoreLocally: true }, failing);
    expect(fallback.saved).toBe(false);
    expect(fallback.mode).toBe('memory-only');
  });

  it('marks private packets and correction drafts as private and validates replacement URLs', () => {
    const state = cloneDefaultState();
    state.form.maskedReference = 'APP-2026-9876';
    state.form.privateNotes = 'Aadhaar 1234 5678 9012 reminder';
    const routing = resolveJurisdictionWorkflow(state.form, '2026-12-30');
    const packet = buildPrivatePacket(state, routing, '2026-12-30');
    expect(packet.isPublicView).toBe(false);
    expect(packet.selections.maskedReference).toBe('****9876');
    expect(packet.redactedPrivateNotes).not.toContain('1234 5678 9012');

    const invalid = buildCorrectionDraft({
      sourceId: 'src-state-up',
      category: 'broken_link',
      proposedUrl: 'http://insecure.example.com',
      description: 'short',
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.proposedUrl).toBeTruthy();
    expect(invalid.errors.description).toBeTruthy();

    const valid = buildCorrectionDraft(
      {
        sourceId: 'src-state-up',
        category: 'outdated_info',
        proposedUrl: 'https://www.scd.up.gov.in/?utm=1',
        description: 'Portal domain updated; contact user@example.com for details.',
      },
      '2026-12-30'
    );
    expect(valid.valid).toBe(true);
    expect(valid.draft.isPublicView).toBe(false);
    expect(valid.draft.proposedUrl).toBe('https://www.scd.up.gov.in/');
    expect(valid.draft.markdown).not.toContain('user@example.com');
    expect(valid.detectedFindings).toContain('email address');
  });
});
