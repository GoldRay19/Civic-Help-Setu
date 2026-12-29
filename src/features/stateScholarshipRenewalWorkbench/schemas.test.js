import { describe, expect, it } from 'vitest';
import { SCHEME_CATALOG } from './catalog.js';
import {
  isValidIsoDate,
  normalizeDraftShape,
  validateAttendanceInputs,
  validateCatalog,
  validateChronologyEvent,
  validateSchemeRecord,
  validateSourceRecord,
} from './schemas.js';

describe('schemas (#6440)', () => {
  it('validates the entire SCHEME_CATALOG with zero errors', () => {
    const result = validateCatalog(SCHEME_CATALOG);
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it('rejects impossible or malformed ISO dates', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
  });

  it('rejects non-HTTPS and non-official source URLs', () => {
    const httpRes = validateSourceRecord({
      id: 'bad-http',
      label: 'HTTP Portal',
      authority: 'Dept',
      jurisdiction: 'State',
      url: 'http://scholarships.gov.in/',
      lastVerifiedAt: '2026-12-29',
      status: 'current',
    });
    expect(httpRes.valid).toBe(false);

    const unofficialRes = validateSourceRecord({
      id: 'bad-domain',
      label: 'Blog',
      authority: 'Blog',
      jurisdiction: 'National',
      url: 'https://random-scholarship-blog.example.com/',
      lastVerifiedAt: '2026-12-29',
      status: 'current',
    });
    expect(unofficialRes.valid).toBe(false);
  });

  it('rejects duplicate scheme IDs and incomplete scheme records', () => {
    const dup = validateCatalog([SCHEME_CATALOG[0], SCHEME_CATALOG[0]]);
    expect(dup.valid).toBe(false);
    expect(dup.errors.some((e) => e.includes('Duplicate scheme id'))).toBe(true);

    const broken = validateSchemeRecord({ id: 'x', version: 0 });
    expect(broken.valid).toBe(false);
    expect(broken.errors.length).toBeGreaterThan(3);
  });

  it('validates attendance calculator inputs and boundary conditions', () => {
    expect(validateAttendanceInputs({ attendedClasses: '', totalClasses: '' }).empty).toBe(true);
    expect(
      validateAttendanceInputs({ attendedClasses: 120, totalClasses: 150, requiredPercent: 75 }).valid
    ).toBe(true);
    expect(
      validateAttendanceInputs({ attendedClasses: 160, totalClasses: 150, requiredPercent: 75 }).valid
    ).toBe(false);
    expect(
      validateAttendanceInputs({ attendedClasses: -2, totalClasses: 150, requiredPercent: 75 }).valid
    ).toBe(false);
    expect(
      validateAttendanceInputs({ attendedClasses: 10.5, totalClasses: 150, requiredPercent: 75 }).valid
    ).toBe(false);
    expect(
      validateAttendanceInputs({ attendedClasses: 100, totalClasses: 0, requiredPercent: 75 }).valid
    ).toBe(false);
    expect(
      validateAttendanceInputs({ attendedClasses: 100, totalClasses: 150, requiredPercent: 120 }).valid
    ).toBe(false);
  });

  it('validates chronology events and blocks raw PII references', () => {
    expect(
      validateChronologyEvent({
        date: '2026-11-01',
        stage: 'renewal_deadlines',
        summary: 'Verified notice',
        referenceAlias: 'TKT-MASK-01',
      }).valid
    ).toBe(true);

    const piiEvent = validateChronologyEvent({
      date: '2026-11-01',
      stage: 'bank_validation',
      summary: 'Checked bank',
      referenceAlias: '1234 5678 9012',
    });
    expect(piiEvent.valid).toBe(false);

    const badDate = validateChronologyEvent({
      date: '2026-99-99',
      stage: 'renewal_deadlines',
      summary: 'Note',
    });
    expect(badDate.valid).toBe(false);
  });

  it('normalizes malformed draft payloads safely', () => {
    expect(normalizeDraftShape(null)).toBeNull();
    const normalized = normalizeDraftShape({
      checkedIds: ['a', 123, null, 'b'],
      activeTrack: 'unknown_track',
      notes: 'x'.repeat(800),
      chronology: 'not-an-array',
    });
    expect(normalized.checkedIds).toEqual(['a', 'b']);
    expect(normalized.activeTrack).toBe('renewal_deadlines');
    expect(normalized.notes.length).toBe(500);
    expect(normalized.chronology).toEqual([]);
  });
});
