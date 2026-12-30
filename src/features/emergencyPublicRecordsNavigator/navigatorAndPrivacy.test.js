// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_GUIDE_INPUT,
  DOCUMENT_DOMAINS,
  SCHEMA_VERSION,
  STORAGE_KEY,
  UNREDACTED_ID_WARNING,
  validateGuideInput,
} from './schema.js';
import {
  DOCUMENT_AUTHORITIES,
  LEGAL_AID_PATHWAYS,
  OFFICIAL_SOURCES,
  SCAM_PREVENTION_RULES,
  STATE_VARIATIONS,
} from './sources.js';
import {
  checkOfficialDomain,
  detectSensitiveData,
  escapeCsvCell,
  maskReferenceHint,
  redactFreeText,
  toPublicSourceRecord,
  validateOfficialUrl,
} from './privacy.js';
import {
  buildCorrectionReportDraft,
  buildPrivatePreparationPacket,
  evaluateSourceFreshness,
  exportPublicSourcesCsv,
  resolveNavigatorPlan,
} from './navigatorEngine.js';
import {
  clearPersistedState,
  loadPersistedState,
  savePersistedState,
} from './storage.js';

function createMockStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => {
      map.set(key, String(value));
    },
    removeItem: (key) => {
      map.delete(key);
    },
    _dump: () => Object.fromEntries(map.entries()),
  };
}

describe('schema and catalog integrity (#8131)', () => {
  it('maps all five required document domains to authorities, alternatives, and fee/deadline sources', () => {
    const requiredDomains = ['land', 'education', 'identity', 'pension', 'civil'];
    expect(DOCUMENT_DOMAINS.map((d) => d.id)).toEqual(requiredDomains);

    const sourceIds = new Set(OFFICIAL_SOURCES.map((s) => s.id));
    for (const domainId of requiredDomains) {
      const entries = DOCUMENT_AUTHORITIES.filter((item) => item.domainId === domainId);
      expect(entries.length).toBeGreaterThanOrEqual(2);
      for (const entry of entries) {
        expect(entry.responsibleAuthority.length).toBeGreaterThan(10);
        expect(entry.acceptableAlternatives.length).toBeGreaterThanOrEqual(2);
        expect(entry.feeDeadlineSourceNote.length).toBeGreaterThan(20);
        expect(entry.sourceIds.length).toBeGreaterThanOrEqual(1);
        for (const sid of entry.sourceIds) {
          expect(sourceIds.has(sid)).toBe(true);
        }
      }
    }
  });

  it('stores only credential-free allowlisted HTTPS URLs across all sources and state records', () => {
    for (const src of OFFICIAL_SOURCES) {
      if (src.sourceUrl !== null) {
        expect(validateOfficialUrl(src.sourceUrl), src.id).not.toBe('');
      }
      expect(src.lastVerifiedDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(src.isPublicView).toBe(true);
    }

    for (const state of STATE_VARIATIONS) {
      if (state.disasterPortalUrl) {
        expect(validateOfficialUrl(state.disasterPortalUrl), state.code).not.toBe('');
      }
      if (state.extraUrl) {
        expect(validateOfficialUrl(state.extraUrl), state.code).not.toBe('');
      }
    }

    expect(STATE_VARIATIONS.some((s) => s.code === 'OTHER')).toBe(true);
    expect(STATE_VARIATIONS.find((s) => s.code === 'TS').verificationStatus).toBe('conflicting');
    expect(STATE_VARIATIONS.find((s) => s.code === 'MP').disasterPortalUrl).toBeNull();
    expect(LEGAL_AID_PATHWAYS.some((p) => p.helpline === '15100')).toBe(true);
    expect(SCAM_PREVENTION_RULES.length).toBeGreaterThanOrEqual(5);
  });

  it('validates and normalizes malformed guide inputs safely', () => {
    const res = validateGuideInput({
      stateCode: 'INVALID',
      selectedDomains: [],
      lossScenario: 'nope',
      digitalAccess: 123,
      disputeStatus: 'bad',
    });
    expect(res.valid).toBe(false);
    expect(res.errors.length).toBe(5);
    expect(res.normalized.stateCode).toBe(DEFAULT_GUIDE_INPUT.stateCode);
    expect(res.normalized.selectedDomains).toEqual([...DEFAULT_GUIDE_INPUT.selectedDomains]);
  });
});

describe('privacy, scam domain verifier, and CWE-1236 safety', () => {
  it('flags spoofed, insecure HTTP, credentialed, and unlisted domains in checkOfficialDomain', () => {
    expect(checkOfficialDomain('https://myaadhaar.uidai.gov.in/').status).toBe('verified_official');
    expect(checkOfficialDomain('https://digilocker.gov.in.evil.example/login').status).toBe('suspicious_spoof');
    expect(checkOfficialDomain('https://uidai-instant-card.example/').status).toBe('suspicious_spoof');
    expect(checkOfficialDomain('http://myaadhaar.uidai.gov.in/').status).toBe('insecure_http');
    expect(checkOfficialDomain('https://user:pass@myaadhaar.uidai.gov.in/').status).toBe('invalid');
    expect(checkOfficialDomain('https://random-broker.example/apply').status).toBe('unlisted');
    expect(checkOfficialDomain('javascript:alert(1)').status).toBe('invalid');
  });

  it('detects and redacts sensitive identity/financial data and HTML tags', () => {
    const sample =
      'Name: Test Resident, Aadhaar 2345 6789 0123, PAN ABCDE1234F, Mobile 9876543210, email user@example.org, UPI test@oksbi, IFSC SBIN0001234, OTP: 482910, PPO: 123456789012, <script>alert(1)</script>';
    const detected = detectSensitiveData(sample);
    expect(detected.length).toBeGreaterThanOrEqual(7);

    const redacted = redactFreeText(sample);
    expect(redacted.wasRedacted).toBe(true);
    expect(redacted.text).not.toContain('2345 6789 0123');
    expect(redacted.text).not.toContain('ABCDE1234F');
    expect(redacted.text).not.toContain('9876543210');
    expect(redacted.text).not.toContain('user@example.org');
    expect(redacted.text).not.toContain('test@oksbi');
    expect(redacted.text).not.toContain('SBIN0001234');
    expect(redacted.text).not.toContain('482910');
    expect(redacted.text).not.toContain('<script>');
  });

  it('masks reference hints and neutralizes spreadsheet formulas (CWE-1236)', () => {
    expect(maskReferenceHint('NCR-2026-987654')).toBe('****7654');
    expect(maskReferenceHint('12')).toBe('****');
    expect(escapeCsvCell('=cmd|"/c calc"!A0')).toBe('"\'=cmd|""/c calc""!A0"');
    expect(escapeCsvCell('  +1+1')).toBe("'+1+1");
    expect(escapeCsvCell('\t=SUM(A1)')).toBe("'=SUM(A1)");
    expect(escapeCsvCell('-SUM(A1)')).toBe("'-SUM(A1)");
    expect(escapeCsvCell('@RISK')).toBe("'@RISK");
  });

  it('does not false-positive on kebab-case slugs while still catching labeled numeric IDs', () => {
    expect(detectSensitiveData('passport-seva')).toEqual([]);
    expect(detectSensitiveData('protean-pan-reprint')).toEqual([]);
    expect(detectSensitiveData('state-dl-dlrc')).toEqual([]);
    expect(detectSensitiveData('pan-India')).toEqual([]);
    expect(detectSensitiveData('FIR-2026-1234').length).toBeGreaterThanOrEqual(1);
    expect(detectSensitiveData('PPO no. 123456').length).toBeGreaterThanOrEqual(1);
  });

  it('isolates public source records from private or untrusted data', () => {
    expect(toPublicSourceRecord(OFFICIAL_SOURCES[0])).not.toBeNull();
    expect(
      toPublicSourceRecord({ ...OFFICIAL_SOURCES[0], isPublicView: false })
    ).toBeNull();
    expect(
      toPublicSourceRecord({ ...OFFICIAL_SOURCES[0], userSubmitted: true })
    ).toBeNull();
    expect(
      toPublicSourceRecord({ ...OFFICIAL_SOURCES[0], sourceUrl: 'https://evil.example/' })
    ).toBeNull();
    expect(
      toPublicSourceRecord({ ...OFFICIAL_SOURCES[0], title: 'Call 9876543210 now' })
    ).toBeNull();
  });
});

describe('navigatorEngine freshness, planning, exports, and drafts', () => {
  it('evaluates source freshness across verified, aging, outdated, conflicting, and unavailable states', () => {
    const src = OFFICIAL_SOURCES.find((s) => s.id === 'uidai-myaadhaar');
    expect(evaluateSourceFreshness(src, '2026-12-30').status).toBe('verified');
    expect(evaluateSourceFreshness(src, '2027-02-15').status).toBe('aging');
    expect(evaluateSourceFreshness(src, '2027-04-30').status).toBe('outdated');
    expect(evaluateSourceFreshness(src, '2026-11-01').status).toBe('unverified');

    const ts = OFFICIAL_SOURCES.find((s) => s.id === 'state-ts-bhubharati');
    expect(evaluateSourceFreshness(ts, '2026-12-30').status).toBe('conflicting');

    const dist = OFFICIAL_SOURCES.find((s) => s.id === 'district-notice-placeholder');
    expect(evaluateSourceFreshness(dist, '2026-12-30').status).toBe('unavailable');
  });

  it('recommends legal aid when records are disputed and exports safe CSV/JSON', () => {
    const plan = resolveNavigatorPlan(
      {
        stateCode: 'TN',
        selectedDomains: ['land', 'civil', 'pension'],
        lossScenario: 'stolen_misuse_risk',
        digitalAccess: 'no_mobile_access',
        disputeStatus: 'ownership_or_benefit_dispute',
      },
      '2026-12-30'
    );
    expect(plan.legalAidRecommended).toBe(true);
    expect(plan.state.code).toBe('TN');
    expect(plan.authorities.some((a) => a.stateNote.includes('crstn.org'))).toBe(true);
    expect(plan.checklist.some((i) => i.id === 'chk-legal-aid')).toBe(true);

    const csv = exportPublicSourcesCsv('2026-12-30');
    expect(csv.split('\n').length).toBe(OFFICIAL_SOURCES.length + 1);
    expect(csv).toContain('uidai-myaadhaar');
    expect(csv).toContain('passport-seva');
    expect(csv).toContain('protean-pan-reprint');

    const packet = buildPrivatePreparationPacket({
      resolvedPlan: plan,
      checkedItemIds: ['chk-redact-safety'],
      optionalNote: 'Call 9876543210 about Aadhaar 2345 6789 0123',
      referenceHint: 'FIR-2026-112233',
    });
    expect(packet.isPublicView).toBe(false);
    expect(packet.unredactedIdWarning).toBe(UNREDACTED_ID_WARNING);
    expect(packet.maskedReferenceHint).toBe('****2233');
    expect(packet.redactedPersonalNote).not.toContain('9876543210');
    expect(packet.redactedPersonalNote).not.toContain('2345 6789 0123');
    expect(packet.redactionsApplied.length).toBeGreaterThanOrEqual(2);

    const draft = buildCorrectionReportDraft({
      sourceId: 'uidai-myaadhaar',
      issueType: 'fee_or_deadline_changed',
      observedDate: '2026-12-30',
      proposedUrl: 'https://fake-uidai.example/fee',
      description: 'My PAN ABCDE1234F saw fee update',
    });
    expect(draft.isPublicView).toBe(false);
    expect(draft.proposedOfficialUrl).toBeNull();
    expect(draft.rejectedUrlReason).toContain('official-domain allowlist');
    expect(draft.redactedDescription).not.toContain('ABCDE1234F');
  });
});

describe('consent-gated storage recovery', () => {
  it('defaults to memory-only and only persists when consent is explicitly active', () => {
    const store = createMockStorage();
    expect(loadPersistedState(store).state.consentToStoreLocally).toBe(false);

    const noSave = savePersistedState(
      {
        consentToStoreLocally: false,
        guideInput: DEFAULT_GUIDE_INPUT,
        checkedItemIds: ['chk-redact-safety'],
      },
      store
    );
    expect(noSave.saved).toBe(false);
    expect(store.getItem(STORAGE_KEY)).toBeNull();

    const saved = savePersistedState(
      {
        consentToStoreLocally: true,
        guideInput: { ...DEFAULT_GUIDE_INPUT, stateCode: 'KL' },
        checkedItemIds: ['chk-redact-safety'],
        privateNotes: 'MUST NOT BE SAVED',
      },
      store
    );
    expect(saved.saved).toBe(true);
    const raw = store.getItem(STORAGE_KEY);
    expect(raw).not.toContain('MUST NOT BE SAVED');
    expect(JSON.parse(raw).guideInput.stateCode).toBe('KL');

    const loaded = loadPersistedState(store);
    expect(loaded.state.consentToStoreLocally).toBe(true);
    expect(loaded.state.guideInput.stateCode).toBe('KL');

    clearPersistedState(store);
    expect(store.getItem(STORAGE_KEY)).toBeNull();
  });

  it('recovers cleanly from corrupted JSON, outdated schema, blocked storage, and quota errors', () => {
    const store = createMockStorage();
    store.setItem(STORAGE_KEY, '{not-json');
    expect(loadPersistedState(store).notice).toContain('could not be read');
    expect(store.getItem(STORAGE_KEY)).toBeNull();

    store.setItem(STORAGE_KEY, JSON.stringify({ schemaVersion: '0.0.1', consentToStoreLocally: true }));
    expect(loadPersistedState(store).notice).toContain('older schema version');

    const blocked = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('SecurityError');
      },
      removeItem: () => {
        throw new Error('SecurityError');
      },
    };
    expect(loadPersistedState(blocked).storageAvailable).toBe(false);

    const quotaFull = {
      getItem: () => null,
      setItem: () => {
        const err = new Error('Full');
        err.name = 'QuotaExceededError';
        throw err;
      },
      removeItem: () => {},
    };
    const qRes = savePersistedState(
      {
        consentToStoreLocally: true,
        guideInput: { ...DEFAULT_GUIDE_INPUT, stateCode: 'OD', schemaVersion: SCHEMA_VERSION },
        checkedItemIds: [],
      },
      quotaFull
    );
    expect(qRes.saved).toBe(false);
    expect(qRes.notice).toContain('quota is full');
  });
});
