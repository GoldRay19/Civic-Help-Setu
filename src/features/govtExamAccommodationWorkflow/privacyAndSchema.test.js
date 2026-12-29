// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import {
  containsCredentialOrCertificatePrompt,
  neutralizeCsvCell,
  redactSensitiveContent,
  safeHttpsOfficialUrl,
  scanSensitiveContent,
  validateMaskedCaseRef,
} from './privacy.js';
import {
  isValidIsoDate,
  validateAccommodationCaseSchema,
  validateJurisdictionConfigOverride,
} from './schema.js';
import { ILLUSTRATIVE_SAMPLE_CASES } from './catalog.js';
import {
  STORAGE_KEY,
  clearWorkflowState,
  loadWorkflowState,
  resetMemoryFallbackForTests,
  saveWorkflowState,
} from './storage.js';

describe('privacy, schema, and storage safeguards', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetMemoryFallbackForTests();
  });

  it('allows only HTTPS official government/public-body URLs', () => {
    expect(safeHttpsOfficialUrl('https://upsc.gov.in/examinations')).toBe(
      'https://upsc.gov.in/examinations',
    );
    expect(safeHttpsOfficialUrl('https://www.indiacode.nic.in/')).toBe(
      'https://www.indiacode.nic.in/',
    );
    expect(safeHttpsOfficialUrl('http://upsc.gov.in/')).toBeNull();
    expect(safeHttpsOfficialUrl('https://user:pass@upsc.gov.in/')).toBeNull();
    expect(safeHttpsOfficialUrl('https://localhost:3000/')).toBeNull();
    expect(safeHttpsOfficialUrl('https://127.0.0.1/')).toBeNull();
    expect(safeHttpsOfficialUrl('https://bit.ly/fakegov')).toBeNull();
    expect(safeHttpsOfficialUrl('https://not-official.example.com/')).toBeNull();
    expect(safeHttpsOfficialUrl('javascript:alert(1)')).toBeNull();
  });

  it('detects and redacts credentials, PII, UDID, medical diagnoses, and names', () => {
    const sample =
      'password=secret123 email a@b.co phone 9876543210 aadhaar 1234 5678 9012 pan ABCDE1234F udid MH12202600123456 epilepsy 60% disability candidate: Rohan Das';
    const findings = scanSensitiveContent(sample);
    expect(findings.length).toBeGreaterThanOrEqual(6);

    const { sanitized, redactedCount } = redactSensitiveContent(sample);
    expect(redactedCount).toBeGreaterThanOrEqual(6);
    expect(sanitized).toContain('[REDACTED-CREDENTIAL]');
    expect(sanitized).toContain('[REDACTED-EMAIL]');
    expect(sanitized).toContain('[REDACTED-PHONE]');
    expect(sanitized).toContain('[REDACTED-AADHAAR]');
    expect(sanitized).toContain('[REDACTED-PAN]');
    expect(sanitized).toContain('[REDACTED-UDID]');
    expect(sanitized).toContain('[REDACTED-HEALTH-DETAIL]');
    expect(sanitized).toContain('[REDACTED-NAME]');
  });

  it('blocks credential and medical certificate upload prompts', () => {
    expect(containsCredentialOrCertificatePrompt('Please enter your password')).toBe(true);
    expect(containsCredentialOrCertificatePrompt('Upload your medical certificate here')).toBe(true);
    expect(containsCredentialOrCertificatePrompt('Request ground-floor seating')).toBe(false);
  });

  it('validates masked case refs and rejects Aadhaar, PAN, and UDID patterns', () => {
    expect(validateMaskedCaseRef('EXA-UPSC-2026-01').valid).toBe(true);
    expect(validateMaskedCaseRef('9876543210').valid).toBe(false);
    expect(validateMaskedCaseRef('ABCDE1234F').valid).toBe(false);
    expect(validateMaskedCaseRef('MH12202600123456').valid).toBe(false);
    expect(validateMaskedCaseRef('').valid).toBe(false);
  });

  it('neutralizes CSV formula injection characters (CWE-1236)', () => {
    expect(neutralizeCsvCell('=1+1')).toBe('"\'=1+1"');
    expect(neutralizeCsvCell('+SUM(A1)')).toBe('"\'+SUM(A1)"');
    expect(neutralizeCsvCell('@HYPERLINK("x")')).toBe('"\'@HYPERLINK(""x"")"');
    expect(neutralizeCsvCell('Safe value')).toBe('"Safe value"');
  });

  it('validates all illustrative sample cases against schema and enforces officiallyConfirmed=false', () => {
    for (const item of ILLUSTRATIVE_SAMPLE_CASES) {
      expect(validateAccommodationCaseSchema(item).valid).toBe(true);
      expect(item.officiallyConfirmed).toBe(false);
    }
    const tampered = { ...ILLUSTRATIVE_SAMPLE_CASES[0], officiallyConfirmed: true };
    expect(validateAccommodationCaseSchema(tampered).valid).toBe(false);
  });

  it('validates ISO dates and jurisdiction config override bounds', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(
      validateJurisdictionConfigOverride({
        jurisdictionId: 'central_upsc_ssc',
        freshnessWindowDays: 90,
        advanceNoticeDays: 14,
      }).valid,
    ).toBe(true);
    expect(
      validateJurisdictionConfigOverride({
        jurisdictionId: 'central_upsc_ssc',
        freshnessWindowDays: 5,
      }).valid,
    ).toBe(false);
  });

  it('recovers cleanly from corrupt localStorage and strips prototype-pollution keys', () => {
    window.localStorage.setItem(STORAGE_KEY, '{corrupt json');
    const recovered = loadWorkflowState();
    expect(recovered.cases.length).toBe(ILLUSTRATIVE_SAMPLE_CASES.length);

    saveWorkflowState({
      ...recovered,
      configOverrides: JSON.parse(
        '{"__proto__":{"polluted":true},"central_upsc_ssc":{"jurisdictionId":"central_upsc_ssc","freshnessWindowDays":90}}',
      ),
    });
    const reloaded = loadWorkflowState();
    expect(Object.prototype.hasOwnProperty.call(reloaded.configOverrides, '__proto__')).toBe(false);
    expect(reloaded.configOverrides.central_upsc_ssc.freshnessWindowDays).toBe(90);

    const cleared = clearWorkflowState();
    expect(Object.keys(cleared.configOverrides)).toHaveLength(0);
  });
});
