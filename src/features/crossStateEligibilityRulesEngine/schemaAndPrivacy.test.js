import { describe, expect, it } from 'vitest';
import {
  isOfficialUrl,
  isValidIsoDate,
  validateApplicantInput,
  validatePolicyField,
  validateRuleLayer,
  validateSourceRecord,
} from './schema.js';
import {
  detectSensitiveData,
  redactText,
  sanitizeExportPayload,
} from './privacy.js';

describe('schema validators', () => {
  it('validates real calendar dates and rejects impossible or malformed dates', () => {
    expect(isValidIsoDate('2026-12-28')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true); // leap year
    expect(isValidIsoDate('2026-02-29')).toBe(false); // non-leap year
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('28-12-2026')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
    expect(isValidIsoDate(null)).toBe(false);
  });

  it('allows only HTTPS official government domains', () => {
    expect(isOfficialUrl('https://pmvishwakarma.gov.in/')).toBe(true);
    expect(isOfficialUrl('https://edistrict.delhigovt.nic.in/')).toBe(true);
    expect(isOfficialUrl('https://sansad.in/')).toBe(true);
    expect(isOfficialUrl('http://pmvishwakarma.gov.in/')).toBe(false);
    expect(isOfficialUrl('https://gov.in.evil.example.com/')).toBe(false);
    expect(isOfficialUrl('https://example.com/scheme')).toBe(false);
    expect(isOfficialUrl('not-a-url')).toBe(false);
  });

  it('rejects invalid source records and reversed effective date windows', () => {
    expect(
      validateSourceRecord({
        id: 'ok_src',
        title: 'Official Portal',
        authority: 'MSME',
        url: 'https://pmvishwakarma.gov.in/',
        lastVerifiedAt: '2026-12-07',
        status: 'verified',
        effectiveFrom: '2026-01-01',
        effectiveTo: '2026-12-31',
      }).ok
    ).toBe(true);

    const bad = validateSourceRecord({
      id: 'bad src',
      title: '',
      authority: '',
      url: 'http://example.com',
      lastVerifiedAt: '2026-02-30',
      status: 'bogus',
      effectiveFrom: '2026-12-31',
      effectiveTo: '2026-01-01',
    });
    expect(bad.ok).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(5);
  });

  it('prevents inventing values for missing/unavailable policy fields and enforces competing claims on conflicts', () => {
    const sources = new Set(['src_1']);
    expect(
      validatePolicyField(
        { value: 500, status: 'missing', sourceId: 'src_1', note: 'Should not invent fee.' },
        'fee',
        sources
      ).ok
    ).toBe(false);

    expect(
      validatePolicyField(
        { value: null, status: 'unavailable', sourceId: 'src_1', note: 'Not indexed locally.' },
        'deadline',
        sources
      ).ok
    ).toBe(true);

    expect(
      validatePolicyField(
        {
          value: null,
          status: 'conflicting',
          sourceId: 'src_1',
          note: 'Sources disagree.',
          competingClaims: [{ claim: 'Only one claim', sourceId: 'src_1' }],
        },
        'portal',
        sources
      ).ok
    ).toBe(false);
  });

  it('blocks forbidden national-id/biometric fields and unlinked criteria in rule layers', () => {
    const sources = new Set(['src_1']);
    const badLayer = validateRuleLayer(
      {
        id: 'bad_layer',
        serviceId: 'svc',
        scope: 'national',
        title: 'Bad Layer',
        jurisdiction: { level: 'national', states: [], districts: [], localBody: '' },
        effectiveFrom: '2026-01-01',
        sourceId: 'src_1',
        ruleSet: {
          id: 'rs-1',
          service: 'svc',
          version: 1,
          effectiveFrom: '2026-01-01',
          title: 'Forbidden field rule',
          rule: {
            all: [{ id: 'c1', field: 'aadhaar', op: 'exists', text: 'Should be blocked.' }],
          },
        },
        criterionSources: {},
      },
      sources
    );
    expect(badLayer.ok).toBe(false);
    expect(badLayer.errors.some((e) => e.includes('forbidden'))).toBe(true);

    const missingCitation = validateRuleLayer(
      {
        id: 'uncited_layer',
        serviceId: 'svc',
        scope: 'state',
        title: 'Uncited Layer',
        jurisdiction: { level: 'state', states: ['Maharashtra'], districts: [], localBody: '' },
        effectiveFrom: '2026-01-01',
        sourceId: 'src_1',
        ruleSet: {
          id: 'rs-2',
          service: 'svc',
          version: 1,
          effectiveFrom: '2026-01-01',
          title: 'Age check',
          rule: {
            all: [{ id: 'age_check', field: 'age', op: 'gte', value: 18, text: 'Age 18+' }],
          },
        },
        criterionSources: {},
      },
      sources
    );
    expect(missingCitation.ok).toBe(false);
    expect(missingCitation.errors.some((e) => e.includes('age_check'))).toBe(true);
  });

  it('validates applicant inputs and blocks forbidden keys', () => {
    const specs = [
      { field: 'age', kind: 'number', min: 0, max: 120, label: 'Age' },
      { field: 'active', kind: 'boolean', label: 'Active' },
      {
        field: 'tier',
        kind: 'choice',
        label: 'Tier',
        options: [{ value: 'a', label: 'A' }],
      },
    ];
    const invalid = validateApplicantInput(
      { age: 150, active: 'maybe', tier: 'z', aadhaarNumber: '123456789012' },
      specs
    );
    expect(invalid.ok).toBe(false);
    expect(invalid.fieldErrors.age).toBeDefined();
    expect(invalid.fieldErrors.active).toBeDefined();
    expect(invalid.fieldErrors.tier).toBeDefined();
    expect(invalid.fieldErrors.aadhaarNumber).toBeDefined();

    const partial = validateApplicantInput({ age: '25' }, specs);
    expect(partial.ok).toBe(true);
    expect(partial.sanitized).toEqual({ age: 25 });
  });
});

describe('privacy safeguards', () => {
  it('detects and redacts sensitive personal identifiers', () => {
    const sample = 'Call 9876543210 or mail user@example.com PAN ABCDE1234F Aadhaar 1234 5678 9012 OTP: 999999';
    const check = detectSensitiveData(sample);
    expect(check.hasSensitive).toBe(true);
    const types = check.findings.map((f) => f.type);
    expect(types).toContain('phone_in');
    expect(types).toContain('email');
    expect(types).toContain('pan_like');
    expect(types).toContain('aadhaar_like');
    expect(types).toContain('secret_keyword');

    const redacted = redactText(sample);
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('user@example.com');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).toContain('[REDACTED]');
  });

  it('strips forbidden keys from exported payloads', () => {
    const clean = sanitizeExportPayload({
      service: 'demo',
      aadhaar: '123412341234',
      note: 'Email me at citizen@example.com',
    });
    expect(clean.aadhaar).toBeUndefined();
    expect(clean.note).toContain('[REDACTED]');
  });
});
