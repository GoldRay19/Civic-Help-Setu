import { describe, expect, it } from 'vitest';
import { AUTHORITATIVE_SOURCES, STATE_PROFILES } from './catalog.js';
import {
  detectSensitiveData,
  maskReferenceCode,
  redactSensitiveText,
  safeCsvCell,
  sanitizeDraftNote,
} from './privacy.js';
import {
  isAllowedOfficialHost,
  parseIsoDate,
  validateAdminDraft,
  validateOfficialUrl,
  validateSelection,
  validateSourceRecord,
  validateWageDelayInput,
  validateWorkDemandInput,
} from './schema.js';
import { clearLocalState, loadLocalState, saveLocalState, STORAGE_KEY } from './storage.js';

function createMemoryStorage({ throwOnSet = false, initial = {} } = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      if (throwOnSet) throw new Error('QuotaExceededError');
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

describe('schema & official URL validation', () => {
  it('validates every record in AUTHORITATIVE_SOURCES', () => {
    expect(AUTHORITATIVE_SOURCES.length).toBeGreaterThanOrEqual(10);
    for (const src of AUTHORITATIVE_SOURCES) {
      const check = validateSourceRecord(src);
      expect(check.errors, `source ${src.id}`).toEqual([]);
      expect(check.valid).toBe(true);
    }
  });

  it('enforces strict HTTPS allowlist for official URLs', () => {
    expect(isAllowedOfficialHost('nrega.dord.gov.in')).toBe(true);
    expect(isAllowedOfficialHost('www.socialaudit.kerala.gov.in')).toBe(true);
    expect(isAllowedOfficialHost('example.com')).toBe(false);
    expect(isAllowedOfficialHost('evil-nrega.dord.gov.in.attacker.com')).toBe(false);

    expect(validateOfficialUrl('https://nrega.dord.gov.in/')).toBe('https://nrega.dord.gov.in/');
    expect(validateOfficialUrl('http://nrega.dord.gov.in/')).toBeNull();
    expect(validateOfficialUrl('https://user:pass@nrega.dord.gov.in/')).toBeNull();
    expect(validateOfficialUrl('javascript:alert(1)')).toBeNull();
    expect(validateOfficialUrl('https://mahaegs.in/')).toBeNull();
  });

  it('parses valid ISO dates and rejects invalid calendar dates', () => {
    expect(parseIsoDate('2026-07-01')).not.toBeNull();
    expect(parseIsoDate('2026-02-30')).toBeNull();
    expect(parseIsoDate('2026-13-01')).toBeNull();
    expect(parseIsoDate('01-07-2026')).toBeNull();
    expect(parseIsoDate('')).toBeNull();
  });

  it('validates selection inputs including invalid state and track', () => {
    const validIds = new Set(STATE_PROFILES.map((s) => s.id));
    const ok = validateSelection(
      {
        stateId: 'kerala',
        localBodyType: 'gram_panchayat',
        track: 'wage_delay',
        householdCategory: 'sc_st_household',
        issueReason: 'wage_unpaid_past_15_days',
      },
      validIds
    );
    expect(ok.valid).toBe(true);

    const bad = validateSelection(
      {
        stateId: 'mars',
        localBodyType: 'unknown',
        track: 'bad_track',
        householdCategory: 'none',
        issueReason: 'invalid',
      },
      validIds
    );
    expect(bad.valid).toBe(false);
    expect(bad.errors).toHaveLength(5);
  });

  it('rejects invalid work demand, wage delay, and admin draft inputs', () => {
    expect(validateWorkDemandInput({ applicationDate: '2027-01-10' }, '2026-12-29').valid).toBe(false);
    expect(validateWorkDemandInput({ applicationDate: '' }, '2026-12-29').valid).toBe(false);

    expect(
      validateWageDelayInput(
        { mrClosureDate: '2026-11-20', paymentDate: '2026-11-10', unpaidAmount: '4000' },
        '2026-12-29'
      ).valid
    ).toBe(false);
    expect(
      validateWageDelayInput(
        { mrClosureDate: '2026-11-20', paymentDate: '', unpaidAmount: '-500' },
        '2026-12-29'
      ).valid
    ).toBe(false);
    expect(
      validateWageDelayInput(
        { mrClosureDate: '2026-11-20', paymentDate: '', unpaidAmount: '900000' },
        '2026-12-29'
      ).valid
    ).toBe(false);

    const badDraft = validateAdminDraft({
      sourceId: 'src-nrega-dord-portal',
      category: 'broken_link',
      reviewStatus: 'flagged_conflict',
      suggestedUrl: 'https://example.org/fake',
      verifiedDate: '2026-02-31',
      description: 'too short',
    });
    expect(badDraft.valid).toBe(false);
    expect(badDraft.errors.suggestedUrl).toBeTruthy();
    expect(badDraft.errors.verifiedDate).toBeTruthy();
    expect(badDraft.errors.description).toBeTruthy();

    const goodDraft = validateAdminDraft({
      sourceId: 'src-ombudsperson-guidelines',
      category: 'statutory_transition',
      reviewStatus: 'verified_pending_publish',
      suggestedUrl: 'https://nrega.dord.gov.in/',
      verifiedDate: '2026-12-29',
      description: 'Confirmed updated district ombudsperson portal link and award rules.',
    });
    expect(goodDraft.valid).toBe(true);
  });
});

describe('privacy & storage safeguards', () => {
  it('detects and redacts Aadhaar, PAN, phone, email, IFSC, UPI, Job Card ID, OTP, and name cues', () => {
    const raw =
      'Applicant name: Ramesh Kumar, phone 9876543210, email test@example.com, Aadhaar 1234 5678 9012, PAN ABCDE1234F, IFSC SBIN0001234, UPI ram@ybl, JC MH-01-002-003-004/123, OTP: 482910';
    const findings = detectSensitiveData(raw);
    expect(findings.length).toBeGreaterThanOrEqual(6);

    const { redacted, hasRedactions } = sanitizeDraftNote(raw);
    expect(hasRedactions).toBe(true);
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('MH-01-002-003-004/123');
    expect(redacted).not.toContain('482910');
    expect(redacted).not.toContain('Ramesh Kumar');
    expect(redactSensitiveText('<script>alert(1)</script>safe note')).toBe('safe note');
  });

  it('masks references and neutralizes CSV formula injection', () => {
    expect(maskReferenceCode('MH-01-002-003-004/9876')).toMatch(/^\*+9876$/);
    expect(maskReferenceCode('1234')).toBe('****');
    expect(safeCsvCell('=cmd|calc')).toBe(`"'=cmd|calc"`);
    expect(safeCsvCell('+SUM(A1:A2)')).toBe(`"'+SUM(A1:A2)"`);
    expect(safeCsvCell('@HYPERLINK("x")')).toBe(`"'@HYPERLINK(""x"")"`);
  });

  it('persists, recovers from corrupt JSON, falls back on quota error, and clears storage', () => {
    const store = createMemoryStorage();
    const saveRes = saveLocalState(
      {
        stateId: 'kerala',
        personalNotes: 'Call 9876543210 at GP office',
        adminReviewMap: {
          'src-ombudsperson-guidelines': {
            status: 'flagged_conflict',
            note: 'Contact test@example.com for circular',
            updatedAt: '2026-12-29',
          },
        },
      },
      store
    );
    expect(saveRes.saved).toBe(true);

    const loaded = loadLocalState(store);
    expect(loaded.state.stateId).toBe('kerala');
    expect(loaded.state.personalNotes).not.toContain('9876543210');
    expect(loaded.state.adminReviewMap['src-ombudsperson-guidelines'].note).not.toContain(
      'test@example.com'
    );

    const corrupt = createMemoryStorage({ initial: { [STORAGE_KEY]: '{not-json' } });
    const recovered = loadLocalState(corrupt);
    expect(recovered.warning).toBeTruthy();
    expect(recovered.state.stateId).toBe('central_default');

    const fullStore = createMemoryStorage({ throwOnSet: true });
    const fallbackRes = saveLocalState({ stateId: 'odisha' }, fullStore);
    expect(fallbackRes.mode).toBe('memory');
    expect(fallbackRes.warning).toBeTruthy();

    expect(clearLocalState(store).cleared).toBe(true);
    expect(loadLocalState(store).state.stateId).toBe('central_default');
  });
});
