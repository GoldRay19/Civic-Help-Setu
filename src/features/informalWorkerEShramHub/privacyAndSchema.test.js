// @vitest-environment jsdom
import { describe, expect, it, beforeEach } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  buildSafeCsv,
  detectSensitiveCategories,
  escapeCsvCell,
  redactForCitizenHub,
  safeOfficialUrl,
  stripDisallowedFields,
} from './privacy.js';
import {
  createDefaultHubState,
  isValidIsoDate,
  isValidOfficialUrl,
  validateAdminOverrideInput,
  validateFollowUpDraft,
  validateSourceRecord,
} from './schema.js';
import {
  STORAGE_KEY,
  clearHubStorage,
  loadHubState,
  saveHubState,
} from './storage.js';

beforeEach(() => {
  window.localStorage.clear();
  clearHubStorage();
});

describe('schema validation', () => {
  it('validates real calendar ISO dates and rejects invalid ones', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
  });

  it('enforces strict HTTPS official authority allowlist', () => {
    expect(isValidOfficialUrl('https://eshram.gov.in/')).toBe(true);
    expect(isValidOfficialUrl('https://www.tnuwwb.tn.gov.in/')).toBe(true);
    expect(isValidOfficialUrl('http://eshram.gov.in/')).toBe(false);
    expect(isValidOfficialUrl('https://eshram.gov.in.evil.example/')).toBe(false);
    expect(isValidOfficialUrl('javascript:alert(1)')).toBe(false);
    expect(isValidOfficialUrl('https://user:pass@eshram.gov.in/')).toBe(false);
    expect(safeOfficialUrl('https://register.eshram.gov.in/?token=secret#frag')).toBe(
      'https://register.eshram.gov.in/'
    );
    expect(safeOfficialUrl('http://register.eshram.gov.in/')).toBe('');
  });

  it('validates every record in OFFICIAL_SOURCES', () => {
    expect(OFFICIAL_SOURCES.length).toBeGreaterThan(25);
    for (const src of OFFICIAL_SOURCES) {
      const result = validateSourceRecord(src);
      expect(result.errors, `Source ${src.id} failed validation`).toEqual([]);
      expect(result.valid).toBe(true);
    }
  });

  it('rejects invalid follow-up drafts and admin overrides', () => {
    const badFu = validateFollowUpDraft({
      label: 'ab',
      channelId: 'bad_channel',
      trackId: 'profile_correction',
      status: 'prepared_local',
      actionDate: '2026-12-20',
      nextCheckDate: '2026-12-10',
    });
    expect(badFu.valid).toBe(false);
    expect(badFu.errors.length).toBeGreaterThanOrEqual(3);

    const badAdmin = validateAdminOverrideInput({
      sourceId: 'src_eshram_home',
      freshnessState: 'verified',
      lastVerifiedDate: '2026-12-29',
      expiresOn: '2026-12-01',
      sourceUrl: 'http://insecure.example/',
      reviewerNote: 'short',
    });
    expect(badAdmin.valid).toBe(false);
    expect(badAdmin.errors.length).toBeGreaterThanOrEqual(3);
  });
});

describe('privacy & data minimization', () => {
  it('detects and redacts Aadhaar/UAN, OTP, bank, IFSC, UPI, mobile, email, PAN, and names', () => {
    const sample =
      'Name: Ramesh Kumar Aadhaar 1234 5678 9012 OTP: 482910 PAN ABCDE1234F Mobile 9876543210 Email ramesh@example.org A/C 1234567890123 IFSC SBIN0001234 UPI ramesh@okicici Ref GMS-2026-9988';
    const categories = detectSensitiveCategories(sample);
    expect(categories.length).toBeGreaterThanOrEqual(6);

    const redacted = redactForCitizenHub(sample);
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('482910');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('ramesh@example.org');
    expect(redacted).not.toContain('1234567890123');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('ramesh@okicici');
    expect(redacted).not.toContain('GMS-2026-9988');
  });

  it('strips disallowed sensitive and file-upload keys recursively', () => {
    const cleaned = stripDisallowedFields({
      trackId: 'mobile_update',
      aadhaar: '123456789012',
      uan: '999988887777',
      otp: '123456',
      fileUpload: { data: 'secret' },
      nested: {
        bankAccount: '12345678901234',
        note: 'Call 9876543210 later',
      },
    });
    expect(cleaned.aadhaar).toBeUndefined();
    expect(cleaned.uan).toBeUndefined();
    expect(cleaned.otp).toBeUndefined();
    expect(cleaned.fileUpload).toBeUndefined();
    expect(cleaned.nested.bankAccount).toBeUndefined();
    expect(cleaned.nested.note).not.toContain('9876543210');
  });

  it('neutralizes formula injection per OWASP CWE-1236 in CSV cells', () => {
    expect(escapeCsvCell('=SUM(A1:A2)')).toBe('"\'=SUM(A1:A2)"');
    expect(escapeCsvCell('+cmd|calc')).toBe('"\'+cmd|calc"');
    expect(escapeCsvCell('@evil')).toBe('"\'@evil"');
    expect(escapeCsvCell('-1+1')).toBe('"\'-1+1"');

    const csv = buildSafeCsv(
      [{ key: 'a', label: 'ColA' }],
      [{ a: '=HYPERLINK("https://evil.test")' }]
    );
    expect(csv).toContain('"\'=HYPERLINK(""https://evil.test"")"');
  });
});

describe('consent-gated storage', () => {
  it('writes zero bytes to localStorage when consent is false', () => {
    const state = createDefaultHubState();
    const res = saveHubState(state);
    expect(res.saved).toBe(false);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('persists redacted state only with explicit consent and clears on wipe', () => {
    const state = {
      ...createDefaultHubState(),
      consentToPersist: true,
      trackId: 'bank_npci_update',
      followUps: [
        {
          id: 'fu_1',
          label: 'Bank visit 9876543210',
          channelId: 'bank_branch',
          trackId: 'bank_npci_update',
          status: 'prepared_local',
          actionDate: '2026-12-29',
          note: 'Check IFSC SBIN0001234',
        },
      ],
    };
    const res = saveHubState(state);
    expect(res.saved).toBe(true);
    const raw = window.localStorage.getItem(STORAGE_KEY);
    expect(raw).not.toBeNull();
    expect(raw).not.toContain('9876543210');
    expect(raw).not.toContain('SBIN0001234');

    const loaded = loadHubState();
    expect(loaded.trackId).toBe('bank_npci_update');

    clearHubStorage();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});
