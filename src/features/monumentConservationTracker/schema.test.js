import { describe, expect, it } from 'vitest';
import {
  ACCESS_STATUSES,
  DATA_LAYERS,
  JURISDICTIONS,
  SOURCE_STATUSES,
  WORK_CATEGORIES,
  detectSensitiveSecurityDetails,
  diffCalendarDays,
  evaluateEffectiveWindow,
  evaluateFreshness,
  formatNoticeDate,
  parseIsoDateMs,
  parseNoticeRecord,
  redactPersonalInfo,
  validateConservationNotice,
  validateSourceUrl,
} from './schema.js';

describe('schema: date parsing & boundary checks', () => {
  it('parses valid ISO dates in UTC and rejects impossible calendar dates', () => {
    expect(parseIsoDateMs('2026-12-27')).toBe(Date.UTC(2026, 11, 27));
    expect(parseIsoDateMs('2026-02-30')).toBeNull();
    expect(parseIsoDateMs('2026-13-01')).toBeNull();
    expect(parseIsoDateMs('27/12/2026')).toBeNull();
    expect(parseIsoDateMs(null)).toBeNull();
  });

  it('computes exact calendar day differences across month/year boundaries', () => {
    expect(diffCalendarDays('2026-12-27', '2026-12-27')).toBe(0);
    expect(diffCalendarDays('2026-12-20', '2026-12-27')).toBe(7);
    expect(diffCalendarDays('2026-12-31', '2027-01-01')).toBe(1);
    expect(diffCalendarDays('invalid', '2026-12-27')).toBeNull();
  });

  it('formats dates cleanly and returns explicit fallback when unpublished', () => {
    expect(formatNoticeDate('2026-12-27')).toBe('27/12/2026');
    expect(formatNoticeDate(null)).toBe('Not officially published');
    expect(formatNoticeDate('2026-02-30', 'Unknown')).toBe('Unknown');
  });

  it('evaluates upcoming, active, boundary, expired, withdrawn, and superseded windows', () => {
    const base = { accessStatus: ACCESS_STATUSES.PARTIAL_RESTRICTION, effectiveDate: '2026-12-10', expectedReopeningDate: '2026-12-20' };
    expect(evaluateEffectiveWindow(base, '2026-12-09').state).toBe('upcoming');
    expect(evaluateEffectiveWindow(base, '2026-12-09').daysUntilEffective).toBe(1);
    expect(evaluateEffectiveWindow(base, '2026-12-10').state).toBe('active');
    expect(evaluateEffectiveWindow(base, '2026-12-20').state).toBe('active');
    expect(evaluateEffectiveWindow(base, '2026-12-20').daysRemaining).toBe(0);
    expect(evaluateEffectiveWindow(base, '2026-12-21').state).toBe('past_expected_date');
    expect(evaluateEffectiveWindow({ ...base, accessStatus: ACCESS_STATUSES.WITHDRAWN }, '2026-12-12').state).toBe('withdrawn');
    expect(evaluateEffectiveWindow({ ...base, accessStatus: ACCESS_STATUSES.SUPERSEDED }, '2026-12-12').state).toBe('superseded');
    expect(evaluateEffectiveWindow({ ...base, effectiveDate: null }, '2026-12-12').state).toBe('unconfirmed_dates');
  });
});

describe('schema: jurisdiction-specific freshness boundaries', () => {
  it('applies 90-day threshold for ASI routine, 60-day for municipal, and 30-day for emergency advisories', () => {
    const asiRoutine = {
      jurisdiction: JURISDICTIONS.ASI_CENTRAL,
      workCategory: WORK_CATEGORIES.ROUTINE_CONSERVATION,
      sourceStatus: SOURCE_STATUSES.AVAILABLE,
      lastVerifiedDate: '2026-09-28', // exactly 90 days before 2026-12-27
    };
    expect(evaluateFreshness(asiRoutine, '2026-12-27').isStale).toBe(false);
    expect(evaluateFreshness({ ...asiRoutine, lastVerifiedDate: '2026-09-27' }, '2026-12-27').isStale).toBe(true);

    const municipal = {
      jurisdiction: JURISDICTIONS.MUNICIPAL_HERITAGE,
      workCategory: WORK_CATEGORIES.ROUTINE_CONSERVATION,
      sourceStatus: SOURCE_STATUSES.AVAILABLE,
      lastVerifiedDate: '2026-10-28', // exactly 60 days before 2026-12-27
    };
    expect(evaluateFreshness(municipal, '2026-12-27').isStale).toBe(false);
    expect(evaluateFreshness({ ...municipal, lastVerifiedDate: '2026-10-27' }, '2026-12-27').isStale).toBe(true);

    const emergency = {
      jurisdiction: JURISDICTIONS.ASI_CENTRAL,
      workCategory: WORK_CATEGORIES.EMERGENCY_STRUCTURAL_ADVISORY,
      sourceStatus: SOURCE_STATUSES.AVAILABLE,
      lastVerifiedDate: '2026-11-27', // exactly 30 days before 2026-12-27
    };
    expect(evaluateFreshness(emergency, '2026-12-27').isStale).toBe(false);
    expect(evaluateFreshness({ ...emergency, lastVerifiedDate: '2026-11-26' }, '2026-12-27').isStale).toBe(true);
  });

  it('flags missing, unavailable, and future verification dates explicitly', () => {
    expect(
      evaluateFreshness({ sourceStatus: SOURCE_STATUSES.UNAVAILABLE, lastVerifiedDate: '2026-12-20' }, '2026-12-27').status,
    ).toBe(SOURCE_STATUSES.UNAVAILABLE);
    expect(
      evaluateFreshness({ jurisdiction: JURISDICTIONS.ASI_CENTRAL, sourceStatus: SOURCE_STATUSES.AVAILABLE, lastVerifiedDate: null }, '2026-12-27').isStale,
    ).toBe(true);
    expect(
      evaluateFreshness({ jurisdiction: JURISDICTIONS.ASI_CENTRAL, sourceStatus: SOURCE_STATUSES.AVAILABLE, lastVerifiedDate: '2026-12-30' }, '2026-12-27').isStale,
    ).toBe(true);
  });
});

describe('schema: URL safety, validation, parsing & layer separation', () => {
  it('accepts official HTTPS urls and rejects HTTP, javascript:, and non-gov warnings', () => {
    expect(validateSourceUrl('https://asi.nic.in/notice/1', { requireOfficialDomain: true }).valid).toBe(true);
    expect(validateSourceUrl('http://asi.nic.in/notice/1').valid).toBe(false);
    expect(validateSourceUrl('javascript:alert(1)').valid).toBe(false);
    expect(validateSourceUrl('https://example.org/notice', { requireOfficialDomain: true }).valid).toBe(false);
  });

  it('validates explicit fields, date ordering, ASI circle code, and rejects security-sensitive text', () => {
    const valid = validateConservationNotice(
      {
        id: 'N1',
        monumentId: 'ASI-KA-1',
        jurisdiction: JURISDICTIONS.ASI_CENTRAL,
        authorityId: 'asi-bengaluru',
        circleCode: 'BNG-CIR',
        documentRef: 'ASI/2026/1',
        workCategory: WORK_CATEGORIES.ROUTINE_CONSERVATION,
        accessStatus: ACCESS_STATUSES.PARTIAL_RESTRICTION,
        sourceUrl: 'https://asi.nic.in/n1',
        publicationDate: '2026-12-01',
        effectiveDate: '2026-12-05',
        expectedReopeningDate: '2026-12-20',
        lastVerifiedDate: '2026-12-15',
        title: 'Routine lime pointing',
      },
      { referenceDate: '2026-12-27' },
    );
    expect(valid.valid).toBe(true);
    expect(valid.errors).toHaveLength(0);

    const invalid = validateConservationNotice({
      id: 'N2',
      jurisdiction: JURISDICTIONS.ASI_CENTRAL,
      workCategory: WORK_CATEGORIES.ROUTINE_CONSERVATION,
      accessStatus: ACCESS_STATUSES.CLOSED,
      effectiveDate: '2026-12-20',
      expectedReopeningDate: '2026-12-10',
      title: 'CCTV blind spot near artifact vault',
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.warnings.some((w) => w.includes('Circle code'))).toBe(true);
    expect(invalid.errors.some((e) => e.includes('cannot precede'))).toBe(true);
    expect(invalid.errors.some((e) => e.includes('Security guard'))).toBe(true);
  });

  it('separates officialRecord and editorialExplanation strictly during parsing', () => {
    const parsed = parseNoticeRecord({
      id: 'N3',
      monumentId: 'ASI-KA-104',
      jurisdiction: JURISDICTIONS.ASI_CENTRAL,
      officialSummary: 'Official wording only',
      editorialExplanation: 'Plain language helper',
      sourceUrl: 'https://asi.nic.in/n3',
      expectedReopeningDate: '',
    });
    expect(parsed.officialRecord.layer).toBe(DATA_LAYERS.OFFICIAL_RECORD);
    expect(parsed.officialRecord.summary).toBe('Official wording only');
    expect(parsed.editorialExplanation.layer).toBe(DATA_LAYERS.EDITORIAL_EXPLANATION);
    expect(parsed.editorialExplanation.plainSummary).toBe('Plain language helper');
    expect(parsed.expectedReopeningDate).toBeNull();
  });
});

describe('schema: monument security & PII privacy guards', () => {
  it('blocks surveillance gaps, alarm codes, guard rosters, vault locations, and exact GPS coordinates', () => {
    expect(detectSensitiveSecurityDetails('CCTV blind spot near north wall').blocked).toBe(true);
    expect(detectSensitiveSecurityDetails('Master key location behind desk').blocked).toBe(true);
    expect(detectSensitiveSecurityDetails('Guard patrol time is midnight').blocked).toBe(true);
    expect(detectSensitiveSecurityDetails('Artifact vault door unlatched').blocked).toBe(true);
    expect(detectSensitiveSecurityDetails('Loose relic at 12.97159, 77.59456').blocked).toBe(true);
    expect(detectSensitiveSecurityDetails('Diversion sign at East Public Gate faded').blocked).toBe(false);
  });

  it('redacts Aadhaar, PAN, email, mobile number, and flat/house numbers', () => {
    const res = redactPersonalInfo(
      'Call 9876543210 or mail user@example.com, Aadhaar 1234 5678 9012, PAN ABCDE1234F, Flat No 12B.',
    );
    expect(res.sanitized).not.toContain('9876543210');
    expect(res.sanitized).not.toContain('user@example.com');
    expect(res.sanitized).not.toContain('1234 5678 9012');
    expect(res.sanitized).not.toContain('ABCDE1234F');
    expect(res.redactions).toEqual(expect.arrayContaining(['aadhaar', 'pan', 'email', 'phone', 'houseNumber']));
  });
});
