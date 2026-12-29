// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  isValidIsoDate,
  isAllowedOfficialUrl,
  validateSourceRecord,
  validateGuideState,
} from './schema.js';
import {
  stripDisallowedKeys,
  redactSensitiveText,
  containsSensitiveData,
  neutralizeCsvCell,
  stripSensitiveUrlParts,
} from './privacy.js';
import {
  STORAGE_KEY,
  saveGuideState,
  loadGuideState,
  clearGuideState,
} from './storage.js';
import { buildCorrectionReportDraft } from './engine.js';

describe('schema validation', () => {
  it('validates calendar ISO dates and rejects impossible dates', () => {
    expect(isValidIsoDate('2026-12-28')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('28-12-2026')).toBe(false);
  });

  it('allows only allowlisted HTTPS official authority URLs', () => {
    expect(isAllowedOfficialUrl('https://www.apprenticeshipindia.gov.in/')).toBe(true);
    expect(isAllowedOfficialUrl('https://nats.education.gov.in/')).toBe(true);
    expect(isAllowedOfficialUrl('https://boatnr.org/')).toBe(true);
    expect(isAllowedOfficialUrl('http://dgt.gov.in/')).toBe(false);
    expect(isAllowedOfficialUrl('https://evil.example.com/')).toBe(false);
    expect(isAllowedOfficialUrl('javascript:alert(1)')).toBe(false);
    expect(isAllowedOfficialUrl('https://user:pass@dgt.gov.in/')).toBe(false);
  });

  it('ensures every catalog OFFICIAL_SOURCES entry passes validateSourceRecord', () => {
    for (const src of OFFICIAL_SOURCES) {
      const res = validateSourceRecord(src);
      expect(res.valid, `${src.id}: ${res.errors.join('; ')}`).toBe(true);
    }
  });

  it('normalizes invalid state inputs and reports warnings', () => {
    const res = validateGuideState({
      stateId: 'unknown_state',
      reportedStipendInr: 999999,
      monthsDelayed: -3,
    });
    expect(res.valid).toBe(false);
    expect(res.normalized.stateId).toBe('maharashtra');
    expect(res.normalized.reportedStipendInr).toBe('');
    expect(res.normalized.monthsDelayed).toBe('');
    expect(res.warnings.length).toBe(3);
  });
});

describe('privacy & redaction', () => {
  it('recursively strips disallowed upload, credential, and ID keys', () => {
    const input = {
      stateId: 'maharashtra',
      aadhaar: '123456789012',
      bankAccount: '12345678901',
      ifsc: 'SBIN0001234',
      uploads: [{ file: 'secret.pdf' }],
      nested: { otp: '123456', contractNumber: 'CN12345678', ok: true },
    };
    const clean = stripDisallowedKeys(input);
    expect(clean.stateId).toBe('maharashtra');
    expect(clean.nested.ok).toBe(true);
    expect('aadhaar' in clean).toBe(false);
    expect('bankAccount' in clean).toBe(false);
    expect('ifsc' in clean).toBe(false);
    expect('uploads' in clean).toBe(false);
    expect('otp' in clean.nested).toBe(false);
    expect('contractNumber' in clean.nested).toBe(false);
  });

  it('redacts general and apprenticeship-specific PII/secrets', () => {
    const raw =
      'Name: Rahul Sharma, phone 9876543210, email user@example.org, Aadhaar 1234 5678 9012, PAN ABCDE1234F, IFSC SBIN0001234, UPI rahul@okaxis, OTP: 482910, ref NAPS-2026-998877, coords 19.0760, 72.8777';
    const out = redactSensitiveText(raw);
    expect(out).not.toContain('Rahul Sharma');
    expect(out).not.toContain('9876543210');
    expect(out).not.toContain('user@example.org');
    expect(out).not.toContain('1234 5678 9012');
    expect(out).not.toContain('ABCDE1234F');
    expect(out).not.toContain('SBIN0001234');
    expect(out).not.toContain('rahul@okaxis');
    expect(out).not.toContain('482910');
    expect(out).not.toContain('NAPS-2026-998877');
    expect(out).not.toContain('19.0760');
  });

  it('neutralizes CSV formula injection and strips URL query/fragment', () => {
    expect(neutralizeCsvCell('=CMD|"/C calc"!A0')).toBe('"\'=CMD|""/C calc""!A0"');
    expect(stripSensitiveUrlParts('https://dgt.gov.in/path?token=abc#frag')).toBe(
      'https://dgt.gov.in/path'
    );
  });

  it('blocks correction drafts containing PII without echoing raw values', () => {
    expect(containsSensitiveData('Reach me at 9876543210')).toBe(true);
    const blocked = buildCorrectionReportDraft({
      issueType: 'broken_or_moved_url',
      scope: 'Maharashtra NAPS desk',
      officialUrl: 'https://dgt.gov.in/',
      summary: 'The link failed; please contact me at 9876543210 or user@example.org.',
    });
    expect(blocked.ok).toBe(false);
    expect(blocked.blockedForPrivacy).toBe(true);
    expect(blocked.draft).toBeNull();
    const msg = blocked.errors.join(' ');
    expect(msg).not.toContain('9876543210');
    expect(msg).not.toContain('user@example.org');

    const valid = buildCorrectionReportDraft({
      issueType: 'outdated_stipend_rule',
      scope: 'Central Rule 11 stipend summary',
      officialUrl: 'https://egazette.gov.in/?ref=stripme',
      summary: 'Updated Gazette circular supersedes an older qualification stipend band note.',
    });
    expect(valid.ok).toBe(true);
    expect(valid.draft.sent).toBe(false);
    expect(valid.draft.officialUrl).toBe('https://egazette.gov.in/');
  });
});

describe('consent-gated storage', () => {
  beforeEach(() => {
    clearGuideState();
    window.localStorage.clear();
  });

  it('writes ZERO data without explicit consent and clears immediately on withdrawal', () => {
    const noConsent = saveGuideState({ stateId: 'karnataka', notes: 'test' }, { consent: false });
    expect(noConsent.saved).toBe(false);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(loadGuideState({ consent: false })).toBeNull();

    const withConsent = saveGuideState(
      { stateId: 'karnataka', notes: 'phone 9876543210', aadhaar: '123456789012' },
      { consent: true }
    );
    expect(withConsent.saved).toBe(true);
    const stored = window.localStorage.getItem(STORAGE_KEY);
    expect(stored).not.toBeNull();
    expect(stored).not.toContain('9876543210');
    expect(stored).not.toContain('123456789012');

    clearGuideState();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(loadGuideState({ consent: true })).toBeNull();
  });

  it('falls back safely to in-memory storage when localStorage throws', () => {
    const setSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    const res = saveGuideState({ stateId: 'tamil_nadu' }, { consent: true });
    expect(res.saved).toBe(true);
    expect(res.backend).toBe('memory');
    setSpy.mockRestore();
  });
});
