import { describe, it, expect } from 'vitest';
import {
  OFFICIAL_SOURCES,
  SEED_AUDIT_REPORTS,
  SHELTERS,
} from './catalog.js';
import {
  applyApproximateLocation,
  detectRedactions,
  maskReferenceId,
  redactAuditText,
  safeOfficialUrl,
} from './privacy.js';
import {
  isValidIsoDate,
  validateAuditDataset,
  validateAuditDraft,
  validateFollowUpUpdate,
} from './schema.js';

describe('privacy helpers', () => {
  it('redacts phones, emails, Aadhaar, UDID, reference IDs, GPS coordinates, and house numbers', () => {
    const raw =
      'Call 9876543210 or reach desk@example.org. UDID: OD123456789, ref DDMA-2026-4411, at 20.49123, 86.92341, 20°29\'31"N, Flat 302, OTP 482910.';
    const out = redactAuditText(raw);
    expect(out).not.toContain('9876543210');
    expect(out).not.toContain('desk@example.org');
    expect(out).not.toContain('OD123456789');
    expect(out).not.toContain('DDMA-2026-4411');
    expect(out).not.toContain('20.49123');
    expect(out).not.toContain("20°29'31\"N");
    expect(out).not.toContain('Flat 302');
    expect(out).not.toContain('482910');
    expect(detectRedactions(raw).changed).toBe(true);
  });

  it('coarsens approximate locations and strips coordinates', () => {
    const res = applyApproximateLocation('West ramp near 20.5123, 86.8891 House No. 14', 'block_landmark');
    expect(res.precision).toBe('block_landmark');
    expect(res.wasCoarsened).toBe(true);
    expect(res.approximateArea).not.toContain('20.5123');
    expect(res.approximateArea).not.toContain('House No. 14');
  });

  it('masks external reference codes and strips URL query/fragments', () => {
    expect(maskReferenceId('CPGRAMS-2026-9912')).toBe('••••9912');
    expect(maskReferenceId('123')).toBe('••••');
    expect(safeOfficialUrl('https://pgportal.gov.in/Home?token=secret#frag')).toBe(
      'https://pgportal.gov.in/Home',
    );
    expect(safeOfficialUrl('javascript:alert(1)')).toBe('');
  });
});

describe('schema validation', () => {
  it('validates the full curated dataset cleanly', () => {
    const res = validateAuditDataset({
      sources: OFFICIAL_SOURCES,
      shelters: SHELTERS,
      reports: SEED_AUDIT_REPORTS,
    });
    expect(res.valid).toBe(true);
    expect(res.sourceErrors).toEqual([]);
    expect(res.shelterErrors).toEqual([]);
    expect(res.reportErrors).toEqual([]);
  });

  it('checks strict calendar ISO dates', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('30-12-2026')).toBe(false);
  });

  it('returns plain-language inline errors for invalid barrier drafts and follow-up updates', () => {
    const draftRes = validateAuditDraft({
      shelterId: '',
      barrierCategory: 'invalid',
      claimType: 'bad',
      severity: 'bad',
      observedDate: '2026-99-99',
      locationPrecision: 'bad',
      approximateArea: 'ab',
      summary: 'too short',
      evidenceUrl: 'javascript:alert(1)',
      privacyConfirmed: false,
    });
    expect(draftRes.valid).toBe(false);
    expect(Object.keys(draftRes.fieldErrors).length).toBeGreaterThanOrEqual(8);

    const fuRes = validateFollowUpUpdate({
      status: 'bogus',
      updateDate: 'not-a-date',
      note: 'short',
    });
    expect(fuRes.valid).toBe(false);
    expect(fuRes.fieldErrors.status).toBeTruthy();
    expect(fuRes.fieldErrors.updateDate).toBeTruthy();
    expect(fuRes.fieldErrors.note).toBeTruthy();
  });
});
