import { describe, expect, it } from 'vitest';
import {
  INITIAL_CONTENT_RECORDS,
  JURISDICTION_CONFIG_DEFAULTS,
} from './catalog.js';
import {
  isIsoDate,
  isValidSemver,
  isValidServiceCode,
  validateContentRecordSchema,
  validateJurisdictionConfig,
  validateSourceRecord,
} from './schema.js';
import {
  containsCredentialRequestPrompt,
  neutralizeCsvCell,
  redactSensitiveText,
  safeHttpsUrl,
  sanitizePlainLine,
  scanSensitiveText,
  validateMaskedHandle,
  validateOfficialUrl,
} from './privacy.js';
import {
  STORAGE_KEY,
  clearWorkflowState,
  loadWorkflowState,
  resetMemoryFallbackForTests,
  saveWorkflowState,
} from './storage.js';

describe('schema validation (#7509)', () => {
  it('validates all catalog records and default jurisdiction configs', () => {
    INITIAL_CONTENT_RECORDS.forEach((rec) => {
      const check = validateContentRecordSchema(rec);
      expect(check.errors).toEqual([]);
      expect(check.valid).toBe(true);
      expect(rec.informationalOnly).toBe(true);
      expect(rec.isOfficialGovernmentRecord).toBe(false);
    });

    JURISDICTION_CONFIG_DEFAULTS.forEach((cfg) => {
      expect(validateJurisdictionConfig(cfg).valid).toBe(true);
    });
  });

  it('rejects malformed dates, service codes, semver, and non-informational records', () => {
    expect(isIsoDate('2026-12-29')).toBe(true);
    expect(isIsoDate('2026-02-30')).toBe(false);
    expect(isValidServiceCode('CEN-CPG-101')).toBe(true);
    expect(isValidServiceCode('bad code')).toBe(false);
    expect(isValidSemver('2.1.0')).toBe(true);
    expect(isValidSemver('v2')).toBe(false);

    const invalid = {
      ...INITIAL_CONTENT_RECORDS[0],
      informationalOnly: false,
      isOfficialGovernmentRecord: true,
      serviceCode: 'nope',
    };
    const res = validateContentRecordSchema(invalid);
    expect(res.valid).toBe(false);
    expect(res.errors.length).toBeGreaterThanOrEqual(3);

    expect(
      validateSourceRecord({
        id: 'x',
        title: 'Bad',
        authority: 'Dept',
        sourceUrl: 'http://pgportal.gov.in/',
        tier: 'central',
        publishedDate: 'invalid',
        effectiveDate: null,
        lastVerifiedDate: null,
        fallbackChannel: '',
      }).valid,
    ).toBe(false);
  });

  it('rejects out-of-range jurisdiction configuration values', () => {
    expect(
      validateJurisdictionConfig({
        tier: 'state',
        reviewCadenceDays: 5,
        minIndependentReviewers: 1,
        requireBilingualCheck: true,
        requireOfflineFallback: true,
      }).valid,
    ).toBe(false);
  });
});

describe('privacy-by-design safeguards (#7509)', () => {
  it('enforces HTTPS allowlisted official URLs and blocks unsafe targets', () => {
    expect(safeHttpsUrl('https://pgportal.gov.in/')).toBe('https://pgportal.gov.in/');
    expect(safeHttpsUrl('https://sub.darpg.gov.in/docs')).toBe('https://sub.darpg.gov.in/docs');

    expect(validateOfficialUrl('http://pgportal.gov.in/').valid).toBe(false);
    expect(validateOfficialUrl('https://user:pass@pgportal.gov.in/').valid).toBe(false);
    expect(validateOfficialUrl('https://localhost/admin').valid).toBe(false);
    expect(validateOfficialUrl('https://127.0.0.1/').valid).toBe(false);
    expect(validateOfficialUrl('https://[::1]/').valid).toBe(false);
    expect(validateOfficialUrl('https://bit.ly/civic').valid).toBe(false);
    expect(validateOfficialUrl('https://example.com/fake-gov').valid).toBe(false);
    expect(validateOfficialUrl('javascript:alert(1)').valid).toBe(false);
  });

  it('detects and redacts PII, credentials, bank/IFSC, GPS, case IDs, and labeled names', () => {
    const sample =
      'Aadhaar 1234 5678 9012, PAN ABCDE1234F, email user@example.org, UPI test@oksbi, phone +91 9876543210, GPS 19.07609, 72.87743, password=Secret123, api_key=XYZ999, IFSC SBIN0001234, case id: APP-2026-00012345, reviewer: Rahul Sharma noted issue.';
    const findings = scanSensitiveText(sample);
    expect(findings.length).toBeGreaterThanOrEqual(8);

    const { sanitized, changed } = redactSensitiveText(sample);
    expect(changed).toBe(true);
    expect(sanitized).toContain('[REDACTED-AADHAAR]');
    expect(sanitized).toContain('[REDACTED-PAN]');
    expect(sanitized).toContain('[REDACTED-EMAIL]');
    expect(sanitized).toContain('[REDACTED-UPI]');
    expect(sanitized).toContain('[REDACTED-PHONE]');
    expect(sanitized).toContain('[REDACTED-COORDS]');
    expect(sanitized).toContain('[REDACTED-CREDENTIAL]');
    expect(sanitized).toContain('[REDACTED-BANK]');
    expect(sanitized).toContain('[REDACTED-CASE-ID]');
    expect(sanitized).toContain('[REDACTED-NAME]');
    expect(sanitized).not.toContain('Secret123');
    expect(sanitized).not.toContain('Rahul Sharma');
  });

  it('blocks credential-request prompts and validates masked handles', () => {
    expect(containsCredentialRequestPrompt('Please enter your password to continue')).toBe(true);
    expect(containsCredentialRequestPrompt('Share your OTP with the helpdesk')).toBe(true);
    expect(containsCredentialRequestPrompt('Never share passwords or OTPs online.')).toBe(false);

    expect(validateMaskedHandle('REV-SRC-03').valid).toBe(true);
    expect(validateMaskedHandle('person@example.org').valid).toBe(false);
    expect(validateMaskedHandle('bad handle').valid).toBe(false);
  });

  it('neutralizes spreadsheet formula prefixes and control characters', () => {
    expect(neutralizeCsvCell('=HYPERLINK("http://evil.example")')).toBe('"\'=HYPERLINK(""http://evil.example"")"');
    expect(neutralizeCsvCell('+1+1')).toBe('"\'+1+1"');
    expect(neutralizeCsvCell('@SUM(A1)')).toBe('"\'@SUM(A1)"');
    expect(sanitizePlainLine('Hello\u0000\nWorld\u0007')).toBe('Hello World');
  });
});

describe('storage persistence and corrupt-payload recovery (#7509)', () => {
  it('falls back safely when localStorage is unavailable or corrupt', () => {
    resetMemoryFallbackForTests();
    clearWorkflowState();
    const state = loadWorkflowState();
    expect(state.records.length).toBe(INITIAL_CONTENT_RECORDS.length);

    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, '{corrupt-json');
      const recovered = loadWorkflowState();
      expect(recovered.records.length).toBe(INITIAL_CONTENT_RECORDS.length);
    }

    const saved = saveWorkflowState({ ...state, activeRole: 'publishing_approver' });
    expect(saved.state.activeRole).toBe('publishing_approver');
    clearWorkflowState();
  });
});
