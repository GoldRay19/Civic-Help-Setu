import { describe, it, expect } from 'vitest';
import {
  DEMO_DEFECT_REPORTS,
  DEMO_DOCK_STATIONS,
  JURISDICTION_RULES,
  OFFICIAL_SOURCE_REFERENCES,
} from './catalog.js';
import {
  detectSensitiveData,
  isSafeHttpUrl,
  redactSensitiveText,
  sanitizeDefectDraft,
} from './privacy.js';
import {
  parseIsoDateStrict,
  validateDefectDraft,
  validateDockRecord,
  validateRuleRecord,
} from './schema.js';

describe('privacy & redaction helpers', () => {
  it('redacts OTP, password, bank account, IFSC, UPI, email, phone, Aadhaar, PAN, and tokens', () => {
    const sample =
      'Call 9876543210 or mail user.test@example.org with OTP 482913, password=mySecret99, account no: 123456789012, IFSC SBIN0001234, demo@oksbi, Aadhaar 2345 6789 0123, PAN ABCDE1234F, and Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig';
    const result = redactSensitiveText(sample);

    expect(result.hadSensitiveData).toBe(true);
    expect(result.text).not.toContain('9876543210');
    expect(result.text).not.toContain('user.test@example.org');
    expect(result.text).not.toContain('482913');
    expect(result.text).not.toContain('mySecret99');
    expect(result.text).not.toContain('123456789012');
    expect(result.text).not.toContain('SBIN0001234');
    expect(result.text).not.toContain('demo@oksbi');
    expect(result.text).not.toContain('ABCDE1234F');
    expect(result.text).not.toContain('eyJhbGciOiJIUzI1NiJ9');
    expect(result.redactedKinds.length).toBeGreaterThanOrEqual(5);
  });

  it('keeps clean plain-language dock descriptions intact', () => {
    const clean = 'Dock bay 4 locking latch stuck near the east library ramp.';
    const res = redactSensitiveText(clean);
    expect(res.hadSensitiveData).toBe(false);
    expect(res.text).toBe(clean);
  });

  it('strips script tags and rejects unsafe URLs', () => {
    const cleaned = redactSensitiveText('Ramp blocked <script>alert(1)</script> today');
    expect(cleaned.text).toBe('Ramp blocked  today');

    expect(isSafeHttpUrl('https://mohua.gov.in')).toBe(true);
    expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpUrl('data:text/html,<script>1</script>')).toBe(false);
    expect(isSafeHttpUrl('https://user:pass@example.com')).toBe(false);
    expect(isSafeHttpUrl('')).toBe(false);
  });

  it('sanitizes defect draft fields and reports findings', () => {
    const res = sanitizeDefectDraft({
      summary: 'Broken brake; reach me at 9123456780',
      operatorRefNote: 'OTP 556677',
    });
    expect(res.hadSensitiveData).toBe(true);
    expect(res.draft.summary).not.toContain('9123456780');
    expect(res.draft.operatorRefNote).not.toContain('556677');
  });

  it('ensures no real personal data or credentials exist in committed fixtures', () => {
    const fixtureBlob = JSON.stringify({
      OFFICIAL_SOURCE_REFERENCES,
      JURISDICTION_RULES,
      DEMO_DOCK_STATIONS,
      DEMO_DEFECT_REPORTS,
    });
    expect(detectSensitiveData(fixtureBlob).safe).toBe(true);
  });
});

describe('schema validation', () => {
  it('validates all shipped official sources, rules, and demo docks with zero fatal errors', () => {
    for (const ref of OFFICIAL_SOURCE_REFERENCES) {
      expect(isSafeHttpUrl(ref.sourceUrl)).toBe(true);
      expect(parseIsoDateStrict(ref.lastVerifiedAt)).not.toBeNull();
    }
    for (const rule of JURISDICTION_RULES) {
      const check = validateRuleRecord(rule);
      expect(check.valid).toBe(true);
      expect(check.errors).toEqual([]);
    }
    for (const dock of DEMO_DOCK_STATIONS) {
      const check = validateDockRecord(dock);
      expect(check.valid).toBe(true);
      expect(check.errors).toEqual([]);
    }
  });

  it('rejects impossible calendar dates', () => {
    expect(parseIsoDateStrict('2026-02-30')).toBeNull();
    expect(parseIsoDateStrict('2026-13-01')).toBeNull();
    expect(parseIsoDateStrict('2026-12-27')).not.toBeNull();
  });

  it('rejects invalid dock records including fabricated live feeds and unsafe URLs', () => {
    const bad = validateDockRecord({
      id: 'bad-1',
      dockCode: '',
      name: '',
      issuingAuthority: '',
      jurisdiction: 'planet',
      verificationStatus: 'verified',
      sourceUrl: 'javascript:void(0)',
      liveFeedStatus: 'live_estimated',
      publishedCapacity: -5,
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(5);
  });

  it('flags missing publishedCapacity as incomplete', () => {
    const res = validateDockRecord({
      id: 'dock-inc',
      dockCode: 'PBS-99',
      name: 'Test Dock',
      issuingAuthority: 'Demo Authority',
      jurisdiction: 'municipal',
      verificationStatus: 'verified',
      sourceUrl: 'https://mohua.gov.in',
      publicationDate: '2026-01-01',
      effectiveDate: '2026-01-02',
      lastVerifiedAt: '2026-12-01',
      liveFeedStatus: 'not_connected',
      publishedCapacity: null,
    });
    expect(res.valid).toBe(true);
    expect(res.incomplete).toBe(true);
  });

  it('rejects defect drafts that are too short or spoof official status', () => {
    const bad = validateDefectDraft({
      dockId: '',
      dockCode: '',
      observedAt: '2026-02-30',
      categoryId: 'invalid',
      severity: 'invalid',
      summary: 'short',
      officialStatus: 'resolved_by_operator',
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(5);
  });

  it('warns when a valid defect draft includes sensitive text', () => {
    const res = validateDefectDraft({
      dockId: 'dock-d01',
      dockCode: 'PBS-DEMO-01',
      observedAt: '2026-12-26',
      categoryId: 'brake_or_steering',
      severity: 'critical_safety',
      summary: 'Loose handlebar on bay 2; contact 9876543210 if needed.',
      officialStatus: 'not_confirmed_by_authority',
    });
    expect(res.valid).toBe(true);
    expect(res.warnings.some((w) => w.includes('redacted'))).toBe(true);
  });
});
