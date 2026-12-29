import { describe, expect, it } from 'vitest';
import {
  containsCredentialRequestPrompt,
  detectSensitiveCaseDetails,
  isValidMaskedHandle,
  neutralizeCsvCell,
  redactSensitiveText,
  validateIntakePrivacy,
  validateOfficialSourceUrl,
} from './privacy.js';
import {
  GOVERNANCE_ROLES,
  JURISDICTION_TIERS,
  WORKFLOW_STAGES,
  isValidIsoDate,
  validateCoordinationRecord,
  validatePolicyConfig,
  validateStoreState,
} from './schema.js';
import { DEFAULT_JURISDICTION_POLICIES, SEED_RECORDS } from './catalog.js';
import { createSeedState } from './storage.js';

describe('official source URL allowlist', () => {
  it('accepts allowlisted HTTPS .gov.in and .nic.in domains and subdomains', () => {
    expect(validateOfficialSourceUrl('https://elderline.dosje.gov.in/').valid).toBe(true);
    expect(validateOfficialSourceUrl('https://nsap.nic.in/portal').valid).toBe(true);
    expect(validateOfficialSourceUrl('https://sub.socialjustice.gov.in/schemes').valid).toBe(true);
  });

  it('rejects HTTP, lookalike suffix domains, shorteners, IPs, localhost, and embedded creds', () => {
    expect(validateOfficialSourceUrl('http://nsap.nic.in/').valid).toBe(false);
    expect(validateOfficialSourceUrl('https://nsap.nic.in.evil.example/').valid).toBe(false);
    expect(validateOfficialSourceUrl('https://fakegov.in/').valid).toBe(false);
    expect(validateOfficialSourceUrl('https://bit.ly/3abc').valid).toBe(false);
    expect(validateOfficialSourceUrl('https://127.0.0.1/status').valid).toBe(false);
    expect(validateOfficialSourceUrl('https://localhost:3000/').valid).toBe(false);
    expect(validateOfficialSourceUrl('https://user:pass@nsap.nic.in/').valid).toBe(false);
    expect(validateOfficialSourceUrl('not-a-url').valid).toBe(false);
    expect(validateOfficialSourceUrl('').valid).toBe(false);
  });
});

describe('privacy-by-design guards', () => {
  it('blocks credential requests and sensitive upload prompts', () => {
    expect(containsCredentialRequestPrompt('Please enter your OTP to check pension status')).toBe(true);
    expect(containsCredentialRequestPrompt('Share your password and MPIN')).toBe(true);
    expect(containsCredentialRequestPrompt('Upload your medical report here')).toBe(true);
    expect(containsCredentialRequestPrompt('Visit the DSWO counter with acknowledgment receipt')).toBe(false);
  });

  it('detects sensitive senior case identifiers and PII', () => {
    const risk = detectSensitiveCaseDetails(
      'Senior name: Ramesh Rao, PPO No: ABC12345, Diagnosis: diabetes, Aadhaar 1234 5678 9012',
    );
    expect(risk.hasRisk).toBe(true);
    const codes = risk.findings.map((f) => f.code);
    expect(codes).toContain('SENIOR_NAME_LABEL');
    expect(codes).toContain('TRIBUNAL_CASE_REF');
    expect(codes).toContain('MEDICAL_DETAIL');
    expect(codes).toContain('AADHAAR_REF');
  });

  it('redacts emails, phones, UPI, Aadhaar, PAN, IFSC, secrets, and labeled case details', () => {
    const raw =
      'Mail a@b.in or 9876543210, pay test@upi, ID 1234 5678 9012, PAN ABCDE1234F, IFSC SBIN0001234, sk_test_1234567890, Patient name: Asha Verma';
    const cleaned = redactSensitiveText(raw);
    expect(cleaned).toContain('[REDACTED_EMAIL]');
    expect(cleaned).toContain('[REDACTED_PHONE]');
    expect(cleaned).toContain('[REDACTED_UPI]');
    expect(cleaned).toContain('[REDACTED_ID]');
    expect(cleaned).toContain('[REDACTED_PAN]');
    expect(cleaned).toContain('[REDACTED_IFSC]');
    expect(cleaned).toContain('[REDACTED_SECRET]');
    expect(cleaned).toContain('[REDACTED_NAME]');
  });

  it('validates masked handles and rejects personal names or emails', () => {
    expect(isValidMaskedHandle('SC-SRC-01')).toBe(true);
    expect(isValidMaskedHandle('SC-APP-12')).toBe(true);
    expect(isValidMaskedHandle('raj.patil@example.com')).toBe(false);
    expect(isValidMaskedHandle('Ramesh Kumar')).toBe(false);
  });

  it('neutralizes CSV formula injection payloads (CWE-1236)', () => {
    expect(neutralizeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(neutralizeCsvCell('+1+2')).toBe('"\'+1+2"');
    expect(neutralizeCsvCell('@SUM(A1)')).toBe('"\'@SUM(A1)"');
    expect(neutralizeCsvCell('safe text')).toBe('"safe text"');
  });

  it('blocks intake submissions containing spoofed URLs, OTP prompts, or sensitive details', () => {
    const result = validateIntakePrivacy({
      title: 'Pension Guide',
      summary: 'Enter your OTP and beneficiary name: Mohan Lal',
      sourceUrl: 'https://nsap.nic.in.fake.example/',
      offlineFallback: 'Call 14567',
    });
    expect(result.allowed).toBe(false);
    expect(result.errors.length).toBeGreaterThanOrEqual(3);
  });
});

describe('schema and seed integrity', () => {
  it('validates ISO dates strictly', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
  });

  it('validates every default jurisdiction policy and rejects out-of-bounds configs', () => {
    Object.values(JURISDICTION_TIERS).forEach((tier) => {
      expect(validatePolicyConfig(DEFAULT_JURISDICTION_POLICIES[tier]).valid).toBe(true);
    });
    expect(
      validatePolicyConfig({
        ...DEFAULT_JURISDICTION_POLICIES[JURISDICTION_TIERS.NATIONAL],
        reviewCadenceDays: 5,
      }).valid,
    ).toBe(false);
  });

  it('validates all seed records and full seed state', () => {
    SEED_RECORDS.forEach((record) => {
      expect(validateCoordinationRecord(record).valid).toBe(true);
    });
    expect(validateStoreState(createSeedState()).valid).toBe(true);
    expect(SEED_RECORDS.some((r) => r.stage === WORKFLOW_STAGES.AMBIGUITY_HOLD)).toBe(true);
    expect(Object.keys(GOVERNANCE_ROLES)).toHaveLength(6);
  });
});
