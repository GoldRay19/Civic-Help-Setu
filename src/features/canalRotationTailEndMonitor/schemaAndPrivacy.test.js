import { describe, expect, it } from 'vitest';
import {
  MAINTENANCE_CLOSURES,
  OFFICIAL_SOURCES,
  OUTLET_NOTICES,
  ROTATION_SCHEDULES,
  SAMPLE_COMPLAINTS,
} from './catalog.js';
import {
  assertNoForbiddenClaims,
  detectSensitiveKinds,
  escapeCsvCell,
  getSafeHref,
  isSafeOfficialGovUrl,
  maskReferenceId,
  redactSensitiveText,
  sanitizeComplaintForStorage,
} from './privacy.js';
import {
  diffDaysBetweenIso,
  isValidIsoDate,
  validateComplaintInput,
  validateScheduleRecord,
  validateSourceRecord,
} from './schema.js';

describe('schema validation (#6447)', () => {
  it('validates ISO dates and rejects invalid calendar dates', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
    expect(diffDaysBetweenIso('2026-12-01', '2026-12-29')).toBe(28);
    expect(diffDaysBetweenIso('bad', '2026-12-29')).toBeNull();
  });

  it('validates every catalog official source and schedule record', () => {
    for (const source of OFFICIAL_SOURCES) {
      expect(validateSourceRecord(source)).toEqual({ valid: true, errors: [] });
    }
    for (const schedule of ROTATION_SCHEDULES) {
      expect(validateScheduleRecord(schedule)).toEqual({ valid: true, errors: [] });
    }
  });

  it('rejects invalid complaint inputs and accepts complete factual inputs', () => {
    const bad = validateComplaintInput({
      stateCode: '',
      commandAreaLabel: 'ab',
      outletRef: 'x',
      categoryId: 'invalid',
      observationDate: '2026-13-40',
      summary: 'too short',
    });
    expect(bad.valid).toBe(false);
    expect(Object.keys(bad.errors)).toEqual(
      expect.arrayContaining([
        'stateCode',
        'commandAreaLabel',
        'outletRef',
        'categoryId',
        'observationDate',
        'summary',
      ])
    );

    const good = validateComplaintInput({
      stateCode: 'MH',
      commandAreaLabel: 'Distributary D-12',
      outletRef: 'Outlet 44',
      categoryId: 'tail_end_no_water',
      observationDate: '2026-12-28',
      summary: 'Scheduled tail-end turn passed with dry channel and no posted notice.',
    });
    expect(good.valid).toBe(true);
  });

  it('rejects schedule records with inverted effective date windows', () => {
    const res = validateScheduleRecord({
      id: 'bad-sch',
      commandAreaId: 'cmd-1',
      stateCode: 'MH',
      season: 'rabi',
      sourceId: 'src-mh-wrd',
      title: 'Inverted schedule',
      effectiveFrom: '2027-02-01',
      effectiveTo: '2027-01-01',
      reachWindows: [{ reach: 'tail', outletRange: '1-2', window: 'Mon' }],
    });
    expect(res.valid).toBe(false);
    expect(res.errors).toContain('effectiveTo cannot precede effectiveFrom.');
  });
});

describe('official URL allowlist & privacy safeguards (#6447)', () => {
  it('enforces HTTPS on approved .gov.in/.nic.in/.res.in hosts only', () => {
    expect(isSafeOfficialGovUrl('https://wrd.maharashtra.gov.in/')).toBe(true);
    expect(isSafeOfficialGovUrl('https://erode.nic.in/')).toBe(true);
    expect(isSafeOfficialGovUrl('https://sambalpur.odisha.gov.in/')).toBe(true);
    expect(isSafeOfficialGovUrl('http://wrd.maharashtra.gov.in/')).toBe(false);
    expect(isSafeOfficialGovUrl('https://fake-gov.in.evil.example/')).toBe(false);
    expect(isSafeOfficialGovUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeOfficialGovUrl('https://user:pass@jalshakti.gov.in/')).toBe(false);
    expect(getSafeHref({ url: 'https://jalshakti.gov.in/', dataStatus: 'unavailable' })).toBe('');
  });

  it('redacts Aadhaar, PAN, phone, email, IFSC, GPS, and labeled plot/account IDs', () => {
    const sample =
      'Call 9876543210 or mail test@example.org, Aadhaar 1234 5678 9012, PAN ABCDE1234F, IFSC SBIN0001234, GPS 18.5204, 73.8567, Khasra No 442/2, Account No 998877665544.';
    const result = redactSensitiveText(sample);
    expect(result.redactedCount).toBeGreaterThanOrEqual(7);
    expect(result.sanitized).not.toContain('9876543210');
    expect(result.sanitized).not.toContain('test@example.org');
    expect(result.sanitized).not.toContain('1234 5678 9012');
    expect(result.sanitized).not.toContain('ABCDE1234F');
    expect(result.sanitized).not.toContain('SBIN0001234');
    expect(result.sanitized).not.toContain('18.5204, 73.8567');
    expect(result.sanitized).not.toContain('442/2');
    expect(result.sanitized).not.toContain('998877665544');
    expect(result.redactedKinds).toEqual(
      expect.arrayContaining(['aadhaar', 'pan', 'ifsc', 'email', 'phone', 'gps', 'labeled_account_or_plot'])
    );
    expect(detectSensitiveKinds('Left Bank Canal strengthening and Right Bank Minor')).toEqual([]);
  });

  it('masks user-entered receipt references while preserving synthetic demo prefixes', () => {
    expect(maskReferenceId('DIV-2026-1094')).toBe('[MASKED_REF:**094]');
    expect(maskReferenceId('ab')).toBe('[MASKED_REF:***]');
    expect(maskReferenceId('SYNTH-TE-2026-01')).toBe('SYNTH-TE-2026-01');
    expect(maskReferenceId('[MASKED_REF:**094]')).toBe('[MASKED_REF:**094]');
    expect(maskReferenceId('')).toBe('');
  });

  it('sanitizes full complaint entries before local storage', () => {
    const { sanitizedEntry, redactedCount } = sanitizeComplaintForStorage({
      commandAreaLabel: 'Minor 3',
      outletRef: 'Outlet 12',
      district: 'Pune',
      receiptRef: 'WRD/2026/88412',
      summary: 'Dry channel reported by 9876543210 near Khasra No 128/4.',
    });
    expect(redactedCount).toBe(2);
    expect(sanitizedEntry.receiptRef).toBe('[MASKED_REF:**412]');
    expect(sanitizedEntry.summary).toContain('[REDACTED_PHONE]');
  });

  it('neutralizes spreadsheet formula-injection cells in CSV export', () => {
    expect(escapeCsvCell('=CMD|calc')).toBe('"\'=CMD|calc"');
    expect(escapeCsvCell('+1+1')).toBe('"\'+1+1"');
    expect(escapeCsvCell('-10')).toBe('"\'-10"');
    expect(escapeCsvCell('@SUM(A1)')).toBe('"\'@SUM(A1)"');
    expect(escapeCsvCell('Safe "quoted" text')).toBe('"Safe ""quoted"" text"');
  });

  it('flags forbidden official-submission or eligibility claims', () => {
    expect(assertNoForbiddenClaims('Independent guide only.').ok).toBe(true);
    expect(assertNoForbiddenClaims('We have submitted your complaint to WRD.').ok).toBe(false);
    expect(assertNoForbiddenClaims('Legal water entitlement verified.').ok).toBe(false);
    expect(assertNoForbiddenClaims('Water delivery guaranteed for tail-end.').ok).toBe(false);
  });

  it('ensures sample catalog data contains zero personal identifiers', () => {
    const allTexts = [
      ...SAMPLE_COMPLAINTS.map((c) => `${c.commandAreaLabel} ${c.outletRef} ${c.summary} ${c.receiptRef}`),
      ...OUTLET_NOTICES.map((n) => `${n.title} ${n.summary}`),
      ...MAINTENANCE_CLOSURES.map((c) => `${c.title} ${c.contingencyNote}`),
      ...ROTATION_SCHEDULES.map((s) => `${s.title} ${s.notes}`),
    ];
    for (const text of allTexts) {
      expect(detectSensitiveKinds(text)).toEqual([]);
      expect(assertNoForbiddenClaims(text).ok).toBe(true);
    }
  });
});
