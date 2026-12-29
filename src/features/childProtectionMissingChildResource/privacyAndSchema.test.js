import { describe, expect, it } from 'vitest';
import {
  DEFAULT_QUICK_EXIT_URL,
  detectSensitiveData,
  findDisallowedKeys,
  isOfficialIndianGovUrl,
  redactChildSafeText,
  safeQuickExitUrl,
  sanitizeHelplineHref,
  sanitizeOfficialUrl,
  stripDisallowedAndRedact,
} from './privacy.js';
import {
  daysBetweenIsoDates,
  isValidIsoDate,
  validateRoutingInput,
  validateSourceDraft,
} from './schema.js';

describe('schema validation', () => {
  it('validates real calendar ISO dates and rejects impossible dates', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
    expect(daysBetweenIsoDates('2026-03-10', '2026-12-29')).toBeGreaterThan(180);
    expect(daysBetweenIsoDates('invalid', '2026-12-29')).toBeNull();
  });

  it('rejects invalid routing inputs and accepts valid non-identifying ones', () => {
    const bad = validateRoutingInput({
      situation: 'unknown',
      urgency: 'whenever',
      reporterRole: 'hacker',
      stateId: 'mars',
    }, ['maharashtra', 'kerala']);
    expect(bad.ok).toBe(false);
    expect(Object.keys(bad.errors)).toEqual(
      expect.arrayContaining(['situation', 'urgency', 'reporterRole', 'stateId'])
    );

    const good = validateRoutingInput({
      situation: 'missing_child_urgent',
      urgency: 'immediate_danger',
      reporterRole: 'parent_or_guardian',
      stateId: 'maharashtra',
    }, ['maharashtra', 'kerala']);
    expect(good.ok).toBe(true);
  });

  it('enforces official URLs and dated verification for verified source drafts', () => {
    const bad = validateSourceDraft({
      id: 'BAD ID',
      title: 'Test',
      authority: 'Auth',
      jurisdiction: 'India',
      category: 'state_department',
      dataStatus: 'verified',
      url: 'http://example.com/fake',
      lastVerifiedDate: '',
      summary: 'Summary',
    }, { isOfficialUrl: isOfficialIndianGovUrl });
    expect(bad.ok).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(3);

    const good = validateSourceDraft({
      id: 'src-valid-state',
      title: 'Valid State Portal',
      authority: 'State WCD',
      jurisdiction: 'Maharashtra',
      category: 'state_department',
      dataStatus: 'verified',
      url: 'https://womenchild.maharashtra.gov.in/',
      helpline: '1098',
      lastVerifiedDate: '2026-12-29',
      summary: 'Verified portal entry.',
    }, { isOfficialUrl: isOfficialIndianGovUrl });
    expect(good.ok).toBe(true);
  });
});

describe('privacy and Section 74 child-safety guards', () => {
  it('allowlists only HTTPS .gov.in and .nic.in domains for official links', () => {
    expect(isOfficialIndianGovUrl('https://missionvatsalya.wcd.gov.in/')).toBe(true);
    expect(isOfficialIndianGovUrl('https://www.indiacode.nic.in/')).toBe(true);
    expect(isOfficialIndianGovUrl('http://wcd.gov.in/')).toBe(false);
    expect(isOfficialIndianGovUrl('https://fake-gov.in.evil.com/')).toBe(false);
    expect(isOfficialIndianGovUrl('javascript:alert(1)')).toBe(false);
    expect(sanitizeOfficialUrl('https://112.gov.in/?token=secret#frag')).toBe('https://112.gov.in/');
    expect(sanitizeOfficialUrl('https://evil.example/')).toBe('');
  });

  it('validates Quick-Exit neutral HTTPS URLs and safe tel: links', () => {
    expect(safeQuickExitUrl('https://www.google.com/')).toBe('https://www.google.com/');
    expect(safeQuickExitUrl('https://evil.example/')).toBe(DEFAULT_QUICK_EXIT_URL);
    expect(safeQuickExitUrl('javascript:alert(1)')).toBe(DEFAULT_QUICK_EXIT_URL);
    expect(sanitizeHelplineHref('1098')).toBe('tel:1098');
    expect(sanitizeHelplineHref('javascript:1098')).toBe('');
  });

  it('strips disallowed child-identifying keys and redacts PII / secrets', () => {
    const raw = {
      stateId: 'maharashtra',
      childName: 'SHOULD_DROP',
      photo: 'data:image/png;base64,abc',
      schoolName: 'SHOULD_DROP',
      nested: { aadhaar: '1234 5678 9012', note: 'Call 9876543210 or mail a@b.co FIR No. 12/2026' },
    };
    expect(findDisallowedKeys(raw)).toEqual(
      expect.arrayContaining(['childName', 'photo', 'schoolName', 'nested.aadhaar'])
    );
    const clean = stripDisallowedAndRedact(raw);
    expect(clean.childName).toBeUndefined();
    expect(clean.photo).toBeUndefined();
    expect(clean.schoolName).toBeUndefined();
    expect(clean.nested.aadhaar).toBeUndefined();
    expect(clean.nested.note).not.toContain('9876543210');
    expect(clean.nested.note).not.toContain('a@b.co');
    expect(clean.nested.note).not.toContain('12/2026');
  });

  it('detects PII patterns in free text', () => {
    const result = detectSensitiveData('Contact user@example.org, 9876543210, SBIN0001234, abc@okaxis, 12.9716, 77.5946');
    expect(result.hasPii).toBe(true);
    expect(result.findings.length).toBeGreaterThanOrEqual(4);
    expect(redactChildSafeText('<script>alert(1)</script> safe text')).toBe('safe text');
  });
});
