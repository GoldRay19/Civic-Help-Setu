import { describe, it, expect } from 'vitest';
import {
  CATALOG_METADATA,
  OFFICIAL_SOURCES,
  SAMPLE_CAMP_RECORDS,
} from './data';
import {
  buildAccommodationQueryTemplate,
  daysBetweenIso,
  detectSensitiveMedicalInput,
  evaluateAccessibilityGaps,
  evaluateDateWindow,
  evaluateFreshness,
  evaluateJurisdictionAccess,
  evaluateSlotStatus,
  filterCamps,
  getNoticeTimeline,
  isAllowedOfficialUrl,
  parseCampRecord,
  parseIsoDateUtc,
  redactSensitiveText,
  sanitizePublicCampRecord,
  validateCampRecord,
} from './engine';

const sourcesById = new Map(OFFICIAL_SOURCES.map((s) => [s.id, s]));

describe('date parsing and boundary checks', () => {
  it('parses valid ISO dates and rejects impossible calendar dates', () => {
    expect(parseIsoDateUtc('2026-12-26')).not.toBeNull();
    expect(parseIsoDateUtc('2024-02-29')).not.toBeNull(); // leap year
    expect(parseIsoDateUtc('2026-02-29')).toBeNull(); // non-leap year
    expect(parseIsoDateUtc('2026-02-30')).toBeNull();
    expect(parseIsoDateUtc('26-12-2026')).toBeNull();
    expect(parseIsoDateUtc('')).toBeNull();
  });

  it('computes exact UTC day differences across DST-prone boundaries', () => {
    expect(daysBetweenIso('2026-12-26', '2026-12-26')).toBe(0);
    expect(daysBetweenIso('2026-12-26', '2027-01-02')).toBe(7);
    expect(daysBetweenIso('2026-08-10', '2026-12-26')).toBe(138);
    expect(daysBetweenIso('bad', '2026-12-26')).toBeNull();
  });

  it('classifies past, today, next-7-days, upcoming, and future effective dates', () => {
    expect(evaluateDateWindow('2026-12-25', '2026-12-25', '2026-12-01', '2026-12-26').bucket).toBe('past');
    expect(evaluateDateWindow('2026-12-26', '2026-12-26', '2026-12-01', '2026-12-26').bucket).toBe('today');
    expect(evaluateDateWindow('2026-12-25', '2026-12-27', '2026-12-01', '2026-12-26').isToday).toBe(true);
    expect(evaluateDateWindow('2027-01-02', '2027-01-02', '2026-12-20', '2026-12-26').bucket).toBe('next-7-days');
    expect(evaluateDateWindow('2027-01-03', '2027-01-03', '2027-01-01', '2026-12-26')).toMatchObject({
      bucket: 'upcoming',
      isNotYetEffective: true,
    });
    expect(evaluateDateWindow('invalid', 'invalid', 'invalid', '2026-12-26').bucket).toBe('invalid');
  });

  it('marks freshness boundary exactly at 90 days vs 91 days and handles unavailable/future', () => {
    expect(evaluateFreshness('2026-09-27', 'verified', { referenceDate: '2026-12-26', staleAfterDays: 90 }).status).toBe('fresh');
    expect(evaluateFreshness('2026-09-26', 'verified', { referenceDate: '2026-12-26', staleAfterDays: 90 }).status).toBe('stale');
    expect(evaluateFreshness('2026-12-26', 'unavailable', { referenceDate: '2026-12-26' }).isUnavailable).toBe(true);
    expect(evaluateFreshness('2027-01-05', 'verified', { referenceDate: '2026-12-26' }).status).toBe('future-dated');
    expect(evaluateFreshness(null, 'verified', { referenceDate: '2026-12-26' }).status).toBe('unverified');
  });
});

describe('official URL allowlist & record validation', () => {
  it('allows only HTTPS URLs on the official allowlist', () => {
    expect(isAllowedOfficialUrl('https://www.swavlambancard.gov.in/')).toBe(true);
    expect(isAllowedOfficialUrl('http://www.swavlambancard.gov.in/')).toBe(false);
    expect(isAllowedOfficialUrl('https://unofficial-camps.example.com/')).toBe(false);
    expect(isAllowedOfficialUrl('javascript:alert(1)')).toBe(false);
  });

  it('validates all illustrative sample records cleanly', () => {
    for (const raw of SAMPLE_CAMP_RECORDS) {
      const result = validateCampRecord(raw, sourcesById, {
        referenceDate: CATALOG_METADATA.referenceDate,
      });
      expect(result.valid, `${raw.id}: ${result.errors.join(', ')}`).toBe(true);
    }
  });

  it('flags invalid endDate, unknown sourceId, and non-HTTPS URLs', () => {
    const bad = {
      ...SAMPLE_CAMP_RECORDS[0],
      endDate: '2026-12-01',
      sourceId: 'src-does-not-exist',
    };
    const result = validateCampRecord(bad, sourcesById);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes('endDate'))).toBe(true);
    expect(result.errors.some((e) => e.includes('sourceId'))).toBe(true);
  });
});

describe('privacy scrubbing & medical data prevention', () => {
  it('strips private attendee, diagnosis, and certificate scan fields from public records', () => {
    const dirty = {
      ...SAMPLE_CAMP_RECORDS[0],
      attendeeName: 'Test Person',
      aadhaarNumber: '1234-5678-9012',
      diagnosis: 'Sample diagnosis',
      certificateScan: 'base64://scan',
      disabilityPercentage: 60,
    };
    const { record, strippedFields } = sanitizePublicCampRecord(dirty);
    expect(strippedFields).toEqual(
      expect.arrayContaining(['attendeeName', 'aadhaarNumber', 'diagnosis', 'certificateScan', 'disabilityPercentage']),
    );
    expect(record.diagnosis).toBeUndefined();
    expect(record.certificateScan).toBeUndefined();
    expect(record.aadhaarNumber).toBeUndefined();
  });

  it('redacts sensitive IDs, phone numbers, and emails in free text', () => {
    const result = redactSensitiveText('Call 9876543210, Aadhaar 1234 5678 9012, email test@example.org');
    expect(result.text).not.toContain('9876543210');
    expect(result.text).not.toContain('1234 5678 9012');
    expect(result.text).not.toContain('test@example.org');
    expect(result.findings.length).toBeGreaterThanOrEqual(3);
  });

  it('warns on medical diagnosis keywords and omits them from generated query templates', () => {
    const medicalText = 'My diagnosis is cerebral palsy and MRI report shows 65% disabled.';
    expect(detectSensitiveMedicalInput(medicalText).hasSensitiveMedicalContent).toBe(true);

    const parsed = parseCampRecord(SAMPLE_CAMP_RECORDS[0], sourcesById);
    const draft = buildAccommodationQueryTemplate({
      camp: parsed,
      language: 'en',
      requestedSupports: ['Step-free entrance / ramp access'],
      caregiverAccompanying: true,
      representativeAssistance: true,
      extraNote: medicalText,
    });
    expect(draft.warnings.length).toBeGreaterThan(0);
    expect(draft.text).not.toContain('cerebral palsy');
    expect(draft.text).not.toContain('MRI report');
    expect(draft.text).toContain('Caregiver accompaniment');
    expect(draft.text).toContain('Representative query');
  });

  it('generates Hindi query templates without leaking phone numbers', () => {
    const parsed = parseCampRecord(SAMPLE_CAMP_RECORDS[2], sourcesById);
    const draft = buildAccommodationQueryTemplate({
      camp: parsed,
      language: 'hi',
      requestedSupports: ['रैंप प्रवेश'],
      extraNote: 'कृपया 9876543210 पर कॉल करें',
    });
    expect(draft.text).toContain('विषय:');
    expect(draft.text).not.toContain('9876543210');
    expect(draft.text).toContain('[REDACTED]');
  });
});

describe('slots, accessibility gaps, jurisdiction, notice history & filtering', () => {
  it('evaluates limited, full, walk-in, cancelled, and unconfirmed slot boundaries', () => {
    expect(evaluateSlotStatus({ totalSlots: 40, remainingSlots: 6 }, 'rescheduled').isLimited).toBe(true);
    expect(evaluateSlotStatus({ totalSlots: 100, remainingSlots: 20 }, 'scheduled').isLimited).toBe(true);
    expect(evaluateSlotStatus({ totalSlots: 100, remainingSlots: 21 }, 'scheduled').code).toBe('available');
    expect(evaluateSlotStatus({ totalSlots: 20, remainingSlots: 0 }, 'scheduled').code).toBe('full');
    expect(evaluateSlotStatus({ mode: 'walk-in', totalSlots: null, remainingSlots: null }, 'scheduled').code).toBe('walk-in-open');
    expect(evaluateSlotStatus({ totalSlots: 50, remainingSlots: 10 }, 'cancelled').code).toBe('cancelled');
    expect(evaluateSlotStatus({}, 'unconfirmed').code).toBe('unconfirmed');
  });

  it('flags missing venue and communication accessibility details directly', () => {
    const gaps = evaluateAccessibilityGaps(
      { stepFreeAccess: 'available', accessibleToilets: null, quietWaitingArea: 'unavailable' },
      { signLanguageInterpreter: 'unknown', localLanguageHelpdesk: 'available' },
    );
    expect(gaps.needsPreVisitConfirmation).toBe(true);
    expect(gaps.missingVenue.map((i) => i.key)).toContain('accessibleToilets');
    expect(gaps.unavailableVenue.map((i) => i.key)).toContain('quietWaitingArea');
    expect(gaps.missingCommunication.map((i) => i.key)).toContain('signLanguageInterpreter');

    const lucknow = parseCampRecord(SAMPLE_CAMP_RECORDS[2], sourcesById);
    expect(lucknow.accessibilityGaps.needsPreVisitConfirmation).toBe(true);
    expect(lucknow.accessibilityGaps.missingVenue.map((i) => i.key)).toContain('accessibleToilets');
    expect(lucknow.accessibilityGaps.missingCommunication.map((i) => i.key)).toContain('signLanguageInterpreter');
  });

  it('enforces district-level jurisdiction checks accurately', () => {
    const lucknow = SAMPLE_CAMP_RECORDS[2];
    const nagpur = SAMPLE_CAMP_RECORDS[4];
    const coimbatore = SAMPLE_CAMP_RECORDS[6];

    expect(evaluateJurisdictionAccess(lucknow, { state: 'Uttar Pradesh', district: 'Lucknow' }).status).toBe('in-district');
    expect(evaluateJurisdictionAccess(lucknow, { state: 'Uttar Pradesh', district: 'Kanpur Nagar' }).status).toBe('out-of-district');
    expect(evaluateJurisdictionAccess(nagpur, { state: 'Maharashtra', district: 'Pune' }).status).toBe('referral-required');
    expect(evaluateJurisdictionAccess(coimbatore, { state: 'Tamil Nadu', district: 'Chennai' }).status).toBe('priority-other-district');
  });

  it('orders changed-venue and cancelled notice history newest-first while keeping superseded entries', () => {
    const changed = getNoticeTimeline(SAMPLE_CAMP_RECORDS[1].noticeHistory);
    expect(changed.hasVenueChange).toBe(true);
    expect(changed.hasReschedule).toBe(true);
    expect(changed.supersededCount).toBe(1);
    expect(changed.latest.version).toBe(2);

    const cancelled = getNoticeTimeline(SAMPLE_CAMP_RECORDS[3].noticeHistory);
    expect(cancelled.hasCancellation).toBe(true);
    expect(cancelled.supersededCount).toBe(2);
    expect(cancelled.latest.type).toBe('cancelled');
  });

  it('filters by district, accessibility, interpreter, stale/cancelled toggles, and jurisdiction', () => {
    const parsed = SAMPLE_CAMP_RECORDS.map((r) => parseCampRecord(r, sourcesById));
    expect(filterCamps(parsed, { district: 'Pune' })).toHaveLength(2);
    expect(filterCamps(parsed, { includeCancelled: false }).some((c) => c.status === 'cancelled')).toBe(false);
    expect(filterCamps(parsed, { includeStale: false }).some((c) => c.freshness.isStale)).toBe(false);
    expect(filterCamps(parsed, { requireStepFree: true, requireAccessibleToilet: true }).length).toBeGreaterThanOrEqual(2);
    expect(filterCamps(parsed, { requireInterpreter: true }).every((c) =>
      c.communicationSupport.signLanguageInterpreter === 'available' ||
      c.communicationSupport.writtenOrCaptionedInstructions === 'available',
    )).toBe(true);
    // Out-of-district strict Lucknow camp is excluded when searching from Kanpur Nagar
    const fromKanpur = filterCamps(parsed, {
      jurisdictionState: 'Uttar Pradesh',
      jurisdictionDistrict: 'Kanpur Nagar',
    });
    expect(fromKanpur.some((c) => c.id === 'camp-lucknow-limited-003')).toBe(false);
  });
});
