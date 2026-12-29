import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  cleanDisplayUrl,
  csvEscapeCell,
  detectSensitivePatterns,
  generalizeCoordinate,
  redactSafetyNote,
  safeHttpsUrl,
} from './privacy.js';
import {
  daysBetweenIso,
  isValidIsoDate,
  validateCoordinates,
  validateCorrectionInput,
  validateOfficialSource,
  validateReportInput,
  validateStatusEventInput,
} from './schema.js';

describe('schema validation', () => {
  it('validates strict ISO calendar dates and computes day deltas', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
    expect(daysBetweenIso('2026-03-10', '2026-12-29')).toBe(294);
    expect(daysBetweenIso('invalid', '2026-12-29')).toBeNull();
  });

  it('validates optional coordinates and rejects half-pairs, NaN, or out-of-bounds', () => {
    expect(validateCoordinates('', '')).toEqual({
      valid: true,
      provided: false,
      lat: null,
      lng: null,
      errors: [],
    });
    expect(validateCoordinates('18.52', '').valid).toBe(false);
    expect(validateCoordinates('abc', '73.85').valid).toBe(false);
    expect(validateCoordinates('73.85', '18.52').valid).toBe(false); // swapped outside India grid
    const ok = validateCoordinates('18.520', '73.856');
    expect(ok.valid).toBe(true);
    expect(ok.lat).toBe(18.52);
    expect(ok.lng).toBe(73.856);
  });

  it('validates every official source record in catalog.js', () => {
    for (const src of OFFICIAL_SOURCES) {
      const res = validateOfficialSource(src);
      expect(res.valid, `${src.id}: ${res.errors.join('; ')}`).toBe(true);
    }
  });

  it('rejects incomplete or invalid report inputs', () => {
    const res = validateReportInput({
      stateId: '',
      roadClass: 'bad',
      issueType: 'bad',
      locationLabel: 'abc',
      description: 'short',
      observedDate: '2026-02-30',
      lat: '18.52',
      lng: '',
      recurringCount: -1,
    });
    expect(res.valid).toBe(false);
    expect(res.errors.stateId).toBeTruthy();
    expect(res.errors.roadClass).toBeTruthy();
    expect(res.errors.issueType).toBeTruthy();
    expect(res.errors.locationLabel).toBeTruthy();
    expect(res.errors.description).toBeTruthy();
    expect(res.errors.observedDate).toBeTruthy();
    expect(res.errors.coordinates).toBeTruthy();
    expect(res.errors.recurringCount).toBeTruthy();
  });

  it('validates status events and correction drafts', () => {
    expect(
      validateStatusEventInput({
        status: 'agency_identified',
        entryRole: 'citizen_observation',
        date: '2026-12-29',
        note: 'Verified NHAI stretch',
        evidenceUrl: 'http://insecure.example.com',
      }).valid
    ).toBe(false);

    expect(
      validateCorrectionInput({
        issueKind: 'stale_link',
        summary: 'short',
        suggestedUrl: 'http://example.com',
      }).valid
    ).toBe(false);
  });
});

describe('privacy & content safety', () => {
  it('redacts personal identifiers, vehicle plates, FIR/RTI IDs, OTPs, and HTML tags', () => {
    const dirty =
      '<script>alert(1)</script> Call +91 9876543210, email user@example.com, car MH 12 AB 1234, FIR/2026/001234, OTP: 482910';
    const clean = redactSafetyNote(dirty);
    expect(clean).not.toContain('<script>');
    expect(clean).not.toContain('9876543210');
    expect(clean).not.toContain('user@example.com');
    expect(clean).not.toContain('MH 12 AB 1234');
    expect(clean).not.toContain('FIR/2026/001234');
    expect(clean).not.toContain('482910');

    const findings = detectSensitivePatterns(dirty);
    expect(findings.length).toBeGreaterThanOrEqual(4);
  });

  it('generalizes coordinates safely and enforces HTTPS-only URLs without query tokens', () => {
    expect(generalizeCoordinate(18.52389, 3)).toBe(18.524);
    expect(generalizeCoordinate('not-a-number', 3)).toBeNull();
    expect(safeHttpsUrl('javascript:alert(1)')).toBe('');
    expect(safeHttpsUrl('http://morth.nic.in/')).toBe('');
    expect(cleanDisplayUrl('https://morth.nic.in/path?token=secret#frag')).toBe(
      'https://morth.nic.in/path'
    );
  });

  it('neutralizes CSV formula injection', () => {
    expect(csvEscapeCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(csvEscapeCell('+1+1')).toBe('"\'+1+1"');
    expect(csvEscapeCell('Safe text')).toBe('"Safe text"');
  });
});
