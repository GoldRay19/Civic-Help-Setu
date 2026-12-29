import { describe, expect, it } from 'vitest';
import {
  escapeCsvCell,
  inspectPrivacyRisks,
  isSafeHttpsUrl,
  redactStudentAndPersonalData,
  sanitizeText,
} from './privacy.js';
import {
  isValidIsoDate,
  validateAdminSourceUpdate,
  validateCorrectionReport,
  validateFollowUpEntry,
  validateRoutingInput,
} from './schema.js';

describe('privacy & URL safety', () => {
  it('accepts valid https URLs and rejects http, javascript, data, and credentials', () => {
    expect(isSafeHttpsUrl('https://www.cbse.gov.in')).toBe(true);
    expect(isSafeHttpsUrl('http://www.cbse.gov.in')).toBe(false);
    expect(isSafeHttpsUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpsUrl('data:text/html,hi')).toBe(false);
    expect(isSafeHttpsUrl('https://user:pass@example.com')).toBe(false);
    expect(isSafeHttpsUrl('')).toBe(false);
  });

  it('strips HTML tags and redacts student identifiers, contacts, secrets, and medical notes', () => {
    const raw =
      '<script>alert(1)</script> Roll No: 42A, Admission No: ADM-2026-99, UDID: MH1234567890123456, Aadhaar 1234 5678 9012, email parent@example.org, OTP: 458921, IFSC SBIN0001234, diagnosis: autism spectrum.';
    const cleaned = redactStudentAndPersonalData(raw);
    expect(cleaned).not.toContain('<script>');
    expect(cleaned).not.toContain('42A');
    expect(cleaned).not.toContain('MH1234567890123456');
    expect(cleaned).not.toContain('1234 5678 9012');
    expect(cleaned).not.toContain('parent@example.org');
    expect(cleaned).not.toContain('458921');
    expect(cleaned).not.toContain('SBIN0001234');
    expect(cleaned).not.toContain('autism spectrum');
  });

  it('inspects privacy risks for free-text warnings', () => {
    const risky = inspectPrivacyRisks('My child phone is 9876543210');
    expect(risky.hasRisk).toBe(true);
    expect(risky.flags.length).toBeGreaterThan(0);

    const safe = inspectPrivacyRisks('Prefer ground-floor classroom and large-print handouts.');
    expect(safe.hasRisk).toBe(false);
  });

  it('escapes HTML via sanitizeText and neutralizes CSV formula prefixes', () => {
    expect(sanitizeText('<b>Hello</b>')).toBe('Hello');
    expect(escapeCsvCell('=SUM(A1:A2)')).toBe(`"'=SUM(A1:A2)"`);
    expect(escapeCsvCell('plain "text"')).toBe('"plain ""text"""');
  });
});

describe('schema validation', () => {
  it('validates real ISO calendar dates strictly', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
  });

  it('rejects invalid routing selections', () => {
    const bad = validateRoutingInput({
      stateCode: '',
      schoolSystem: 'unknown',
      supportDomain: 'unknown',
      studentStage: 'unknown',
      urgency: 'unknown',
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.length).toBe(5);
  });

  it('validates follow-up entries including date ordering', () => {
    const invalidOrder = validateFollowUpEntry({
      date: '2026-12-29',
      nextFollowUpDate: '2026-12-01',
      stage: 'submitted_to_school',
      officeContacted: 'Principal office',
      summary: 'Submitted request letter',
    });
    expect(invalidOrder.valid).toBe(false);
    expect(invalidOrder.errors.some((e) => e.includes('earlier'))).toBe(true);

    const valid = validateFollowUpEntry({
      date: '2026-12-29',
      nextFollowUpDate: '2027-01-10',
      stage: 'submitted_to_school',
      officeContacted: 'Principal office',
      summary: 'Submitted request for large-print books.',
    });
    expect(valid.valid).toBe(true);
  });

  it('validates correction reports and blocks unsafe URLs', () => {
    const bad = validateCorrectionReport({
      issueType: 'broken_or_moved_link',
      description: 'short',
      officialUrl: 'http://insecure.example.com',
      reportedDate: '2026-99-99',
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.length).toBe(3);
  });

  it('requires verification note when admin marks source non-verified', () => {
    const bad = validateAdminSourceUpdate({
      dataStatus: 'conflicting',
      lastVerifiedDate: '2026-12-29',
      verificationNote: 'too',
      url: 'https://example.gov.in',
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.some((e) => e.includes('note'))).toBe(true);

    const ok = validateAdminSourceUpdate({
      dataStatus: 'conflicting',
      lastVerifiedDate: '2026-12-29',
      verificationNote: 'School memo differs from active board circular.',
      url: 'https://example.gov.in',
    });
    expect(ok.valid).toBe(true);
  });
});
