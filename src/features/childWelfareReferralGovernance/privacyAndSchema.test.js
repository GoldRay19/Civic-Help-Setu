import { describe, expect, it } from 'vitest';
import {
  GOVERNANCE_ROLES,
  JURISDICTION_TIERS,
  WORKFLOW_STAGES,
  isIsoDateString,
  validateDirectoryRecordSchema,
  validateJurisdictionConfig,
  validateTransitionRequest,
} from './schema.js';
import {
  containsCredentialRequestPrompt,
  detectMinorIdentityRisk,
  neutralizeCsvCell,
  redactSensitiveText,
  validateMaskedHandle,
  validateOfficialSourceUrl,
} from './privacy.js';
import { createInitialRecords } from './catalog.js';

describe('privacy & Section 74 JJ Act safeguards', () => {
  it('accepts valid allowlisted HTTPS official child welfare URLs and subdomains', () => {
    expect(validateOfficialSourceUrl('https://missionvatsalya.wcd.gov.in/').valid).toBe(true);
    expect(validateOfficialSourceUrl('https://cara.wcd.gov.in/').valid).toBe(true);
    expect(validateOfficialSourceUrl('https://ncpcr.gov.in/ebaalnidan/').valid).toBe(true);
    expect(validateOfficialSourceUrl('https://sub.wcd.gov.in/circular.pdf').valid).toBe(true);
  });

  it('rejects http, embedded credentials, shorteners, IP literals, localhost, and spoofed suffixes', () => {
    expect(validateOfficialSourceUrl('http://wcd.gov.in/').valid).toBe(false);
    expect(validateOfficialSourceUrl('https://user:pass@wcd.gov.in/').valid).toBe(false);
    expect(validateOfficialSourceUrl('https://wcd.gov.in.evil.example/').valid).toBe(false);
    expect(validateOfficialSourceUrl('https://bit.ly/childline').valid).toBe(false);
    expect(validateOfficialSourceUrl('https://127.0.0.1/').valid).toBe(false);
    expect(validateOfficialSourceUrl('https://localhost:5173/').valid).toBe(false);
    expect(validateOfficialSourceUrl('javascript:alert(1)').valid).toBe(false);
  });

  it('blocks credential/OTP collection prompts', () => {
    expect(containsCredentialRequestPrompt('Please enter your password to continue')).toBe(true);
    expect(containsCredentialRequestPrompt('Share OTP for verification')).toBe(true);
    expect(containsCredentialRequestPrompt('Call 1098 for child protection assistance')).toBe(false);
  });

  it('detects and redacts minor-identifying details under Section 74 JJ Act', () => {
    expect(detectMinorIdentityRisk('child name: Aarav Sharma').flagged).toBe(true);
    expect(detectMinorIdentityRisk('Please upload a missing child photo here').flagged).toBe(true);
    expect(detectMinorIdentityRisk('school name: Model Public School').flagged).toBe(true);
    expect(detectMinorIdentityRisk('POCSO case: 44/2026').flagged).toBe(true);

    const redacted = redactSensitiveText(
      'Child name: Aarav, phone 9876543210, email test@example.com, Aadhaar 1234 5678 9012, coords 12.97159,77.59456',
    );
    expect(redacted.modified).toBe(true);
    expect(redacted.sanitized).toContain('[REDACTED-MINOR-NAME]');
    expect(redacted.sanitized).toContain('[REDACTED-PHONE]');
    expect(redacted.sanitized).toContain('[REDACTED-EMAIL]');
    expect(redacted.sanitized).toContain('[REDACTED-ID]');
    expect(redacted.sanitized).toContain('[REDACTED-COORDS]');
  });

  it('validates masked role handles and rejects personal emails/names', () => {
    expect(validateMaskedHandle('cw-src-03')).toMatchObject({
      valid: true,
      normalized: 'CW-SRC-03',
    });
    expect(validateMaskedHandle('john.doe@example.com').valid).toBe(false);
    expect(validateMaskedHandle('Raj Patil').valid).toBe(false);
  });

  it('neutralizes spreadsheet formulas for CWE-1236 CSV export protection', () => {
    expect(neutralizeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(neutralizeCsvCell('+1+1')).toBe('"\'+1+1"');
    expect(neutralizeCsvCell('-10')).toBe('"\'-10"');
    expect(neutralizeCsvCell('@SUM(A1)')).toBe('"\'@SUM(A1)"');
    expect(neutralizeCsvCell('Safe note')).toBe('"Safe note"');
  });
});

describe('schema, jurisdiction config & transition validation', () => {
  it('validates every seed record in catalog.js', () => {
    const records = createInitialRecords();
    expect(records.length).toBeGreaterThanOrEqual(8);
    for (const record of records) {
      const check = validateDirectoryRecordSchema(record);
      expect(check.valid, `${record.id}: ${check.errors.join('; ')}`).toBe(true);
      expect(record.officiallyConfirmed).toBe(false);
    }
  });

  it('enforces ISO dates strictly', () => {
    expect(isIsoDateString('2026-12-29')).toBe(true);
    expect(isIsoDateString('2026-02-30')).toBe(false);
    expect(isIsoDateString('29-12-2026')).toBe(false);
  });

  it('rejects out-of-bounds jurisdiction configurations', () => {
    expect(
      validateJurisdictionConfig({
        tier: JURISDICTION_TIERS.DISTRICT,
        reviewCadenceDays: 60,
        minDistinctReviewers: 2,
        requireEmergencyCheck: true,
        requireOfflineFallback: true,
      }).valid,
    ).toBe(true);
    expect(
      validateJurisdictionConfig({
        tier: JURISDICTION_TIERS.DISTRICT,
        reviewCadenceDays: 5,
        minDistinctReviewers: 2,
        requireEmergencyCheck: true,
        requireOfflineFallback: true,
      }).valid,
    ).toBe(false);
    expect(
      validateJurisdictionConfig({
        tier: JURISDICTION_TIERS.DISTRICT,
        reviewCadenceDays: 60,
        minDistinctReviewers: 6,
        requireEmergencyCheck: true,
        requireOfflineFallback: true,
      }).valid,
    ).toBe(false);
  });

  it('enforces allowed stage transitions and role permissions', () => {
    const record = createInitialRecords().find((r) => r.id === 'CW-NAT-NCPC');
    expect(
      validateTransitionRequest(
        record,
        WORKFLOW_STAGES.IN_SAFEGUARDING_REVIEW,
        GOVERNANCE_ROLES.SOURCE_VERIFIER,
        'CW-SRC-03',
      ).valid,
    ).toBe(true);
    // Drafter cannot skip directly to published
    expect(
      validateTransitionRequest(
        record,
        WORKFLOW_STAGES.PUBLISHED,
        GOVERNANCE_ROLES.DRAFTER,
        'CW-DFT-01',
      ).valid,
    ).toBe(false);
    // Wrong role cannot approve source gate
    expect(
      validateTransitionRequest(
        record,
        WORKFLOW_STAGES.IN_SAFEGUARDING_REVIEW,
        GOVERNANCE_ROLES.DRAFTER,
        'CW-DFT-01',
      ).valid,
    ).toBe(false);
  });

  it('rejects records trying to set officiallyConfirmed=true', () => {
    const bad = { ...createInitialRecords()[0], officiallyConfirmed: true };
    expect(validateDirectoryRecordSchema(bad).valid).toBe(false);
  });
});
