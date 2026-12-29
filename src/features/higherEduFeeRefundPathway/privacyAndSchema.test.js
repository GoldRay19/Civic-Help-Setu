import { describe, expect, it } from 'vitest';
import {
  INITIAL_COMMUNITY_REPORTS,
  INITIAL_DEMO_CASES,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  detectBlockedCredentialOrUpload,
  isAllowedOfficialUrl,
  neutralizeCsvCell,
  redactPii,
  safeJsonParse,
  sanitizeFreeTextInput,
  validateMaskedCaseRef,
} from './privacy.js';
import {
  ROLE_IDS,
  checkRolePermission,
  isAllowedStageTransition,
  isValidIsoDate,
  validateCaseRecord,
  validateCommunityReport,
} from './schema.js';

describe('privacy helpers', () => {
  it('allows only HTTPS URLs on official allowlisted hosts', () => {
    expect(isAllowedOfficialUrl('https://www.ugc.gov.in/').allowed).toBe(true);
    expect(isAllowedOfficialUrl('https://samadhaan.ugc.ac.in/').allowed).toBe(true);
    expect(isAllowedOfficialUrl('http://www.ugc.gov.in/').allowed).toBe(false);
    expect(isAllowedOfficialUrl('javascript:alert(1)').allowed).toBe(false);
    expect(isAllowedOfficialUrl('https://user:pass@www.ugc.gov.in/').allowed).toBe(false);
    expect(isAllowedOfficialUrl('https://example.com/fake-refund').allowed).toBe(false);
  });

  it('ensures every catalog official source URL passes the allowlist', () => {
    for (const source of OFFICIAL_SOURCES) {
      const check = isAllowedOfficialUrl(source.url);
      expect(check.allowed, `Source ${source.id} URL failed: ${check.reason}`).toBe(true);
    }
  });

  it('blocks credential secrets and document-upload prompts', () => {
    expect(detectBlockedCredentialOrUpload('Please enter your netbanking password').blocked).toBe(true);
    expect(detectBlockedCredentialOrUpload('Share OTP for refund verification').blocked).toBe(true);
    expect(detectBlockedCredentialOrUpload('Upload Aadhaar scan here').blocked).toBe(true);
    expect(detectBlockedCredentialOrUpload('Submitted written withdrawal email').blocked).toBe(false);
  });

  it('redacts Aadhaar, PAN, phone, email, IFSC, bank refs, enrollment IDs, and DOB', () => {
    const sample =
      'Call 9876543210 or mail student@example.org Aadhaar 2345 6789 0123 PAN ABCDE1234F IFSC SBIN0001234 Account: 123456789012 Roll No: 2026CS014 DOB: 12/05/2004';
    const result = redactPii(sample);
    expect(result.hadRedaction).toBe(true);
    expect(result.sanitized).not.toContain('9876543210');
    expect(result.sanitized).not.toContain('student@example.org');
    expect(result.sanitized).not.toContain('2345 6789 0123');
    expect(result.sanitized).not.toContain('ABCDE1234F');
    expect(result.sanitized).not.toContain('SBIN0001234');
    expect(result.sanitized).not.toContain('2026CS014');
    expect(result.sanitized).toContain('[REDACTED-PHONE]');
    expect(result.sanitized).toContain('[REDACTED-EMAIL]');
    expect(result.sanitized).toContain('[REDACTED-AADHAAR]');
    expect(result.sanitized).toContain('[REDACTED-PAN]');
    expect(result.sanitized).toContain('[REDACTED-IFSC]');
  });

  it('validates masked case references and strips prototype-pollution keys', () => {
    expect(validateMaskedCaseRef('hfr-ugc-2026-01').valid).toBe(true);
    expect(validateMaskedCaseRef('ROLL-9876543210').valid).toBe(false);

    const parsed = safeJsonParse('{"ok":true,"__proto__":{"polluted":true},"nested":{"constructor":"bad","safe":1}}');
    expect(parsed.ok).toBe(true);
    expect(Object.prototype.hasOwnProperty.call(parsed.value, '__proto__')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(parsed.value.nested, 'constructor')).toBe(false);
    expect(parsed.value.nested.safe).toBe(1);
  });

  it('neutralizes CSV formula injection (CWE-1236)', () => {
    expect(neutralizeCsvCell('=CMD|"/C calc"!A0')).toBe('"\'=CMD|""/C calc""!A0"');
    expect(neutralizeCsvCell('  +SUM(A1:A2)')).toBe('"\'  +SUM(A1:A2)"');
    expect(neutralizeCsvCell('@malicious')).toBe('"\'@malicious"');
    expect(neutralizeCsvCell('Safe text')).toBe('"Safe text"');
  });

  it('rejects blocked secrets in sanitizeFreeTextInput and redacts PII otherwise', () => {
    expect(sanitizeFreeTextInput('My OTP is 123456').ok).toBe(false);
    const cleaned = sanitizeFreeTextInput('Contact 9876543210 for acknowledgement');
    expect(cleaned.ok).toBe(true);
    expect(cleaned.hadRedaction).toBe(true);
    expect(cleaned.value).toContain('[REDACTED-PHONE]');
  });
});

describe('schema and governance invariants', () => {
  it('forbids every role from issuing an official refund or regulator decision', () => {
    for (const roleId of ROLE_IDS) {
      const perm = checkRolePermission(roleId, 'canIssueOfficialDecision');
      expect(perm.allowed).toBe(false);
    }
    expect(checkRolePermission('unknown_role', 'canCreateDraft').allowed).toBe(false);
  });

  it('validates all seeded demo cases and enforces officiallyConfirmed === false', () => {
    for (const record of INITIAL_DEMO_CASES) {
      expect(validateCaseRecord(record).valid).toBe(true);
      expect(record.officiallyConfirmed).toBe(false);
    }
    const tampered = { ...INITIAL_DEMO_CASES[0], officiallyConfirmed: true };
    expect(validateCaseRecord(tampered).valid).toBe(false);
  });

  it('validates all seeded community reports and enforces strict unverified flags', () => {
    for (const report of INITIAL_COMMUNITY_REPORTS) {
      expect(validateCommunityReport(report).valid).toBe(true);
      expect(report.isOfficial).toBe(false);
      expect(report.officiallyConfirmed).toBe(false);
      expect(report.verificationStatus).toBe('unverified_community_report');
    }
    expect(validateCommunityReport({ ...INITIAL_COMMUNITY_REPORTS[0], isOfficial: true }).valid).toBe(false);
  });

  it('checks ISO dates and allowed workflow transitions', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isAllowedStageTransition('intake_draft', 'eligibility_review')).toBe(true);
    expect(isAllowedStageTransition('intake_draft', 'escalation_ready')).toBe(false);
  });
});
