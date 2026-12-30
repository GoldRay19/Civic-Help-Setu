import { describe, it, expect, beforeEach } from 'vitest';
import {
  daysBetweenDates,
  detectUnverifiedSafetyClaimText,
  isValidIsoTimestamp,
  parseStrictCalendarDate,
  safeOfficialUrl,
  validateResidentReportInvariants,
} from './schema.js';
import {
  computeDuplicateFingerprint,
  detectSensitiveCategories,
  maskComplaintReference,
  neutralizeCsvCell,
  scrubPersonalInfo,
  stripForbiddenAndPrivateFields,
} from './privacy.js';
import {
  STORAGE_KEY,
  clearSavedState,
  loadSavedState,
  saveStateIfConsented,
} from './storage.js';
import {
  COMPLAINT_AND_TESTING_CONTACTS,
  OFFICIAL_TANKER_SCHEDULES,
  WATER_QUALITY_ADVISORIES,
} from './catalog.js';

describe('schema & official URL validation (#8101)', () => {
  it('validates strict calendar dates and rejects impossible dates', () => {
    expect(parseStrictCalendarDate('2026-12-30')).not.toBeNull();
    expect(parseStrictCalendarDate('2026-02-30')).toBeNull();
    expect(parseStrictCalendarDate('2026-13-01')).toBeNull();
    expect(parseStrictCalendarDate('not-a-date')).toBeNull();
    expect(daysBetweenDates('2026-12-20', '2026-12-30')).toBe(10);
    expect(daysBetweenDates('2027-01-02', '2026-12-30')).toBe(-3);
  });

  it('validates timezone-aware ISO timestamps', () => {
    expect(isValidIsoTimestamp('2026-12-28T09:30:00+05:30')).toBe(true);
    expect(isValidIsoTimestamp('2026-12-28T09:30:00Z')).toBe(true);
    expect(isValidIsoTimestamp('2026-12-28 09:30')).toBe(false);
    expect(isValidIsoTimestamp('2026-02-30T09:30:00Z')).toBe(false);
  });

  it('allows only HTTPS .gov.in, .nic.in, or exact NABL hosts without credentials', () => {
    expect(safeOfficialUrl('https://delhijalboard.delhi.gov.in/water-tanker-booking')).toBe(
      'https://delhijalboard.delhi.gov.in/water-tanker-booking',
    );
    expect(safeOfficialUrl('https://cpcb.nic.in/water-quality-data/')).toBe(
      'https://cpcb.nic.in/water-quality-data/',
    );
    expect(safeOfficialUrl('https://nabl-india.org/')).toBe('https://nabl-india.org/');

    expect(safeOfficialUrl('http://delhijalboard.delhi.gov.in/')).toBeNull();
    expect(safeOfficialUrl('https://user:pass@delhijalboard.delhi.gov.in/')).toBeNull();
    expect(safeOfficialUrl('https://evil-gov.in/fake')).toBeNull();
    expect(safeOfficialUrl('https://example.invalid/tankers')).toBeNull();
    expect(safeOfficialUrl('javascript:alert(1)')).toBeNull();
  });

  it('keeps all catalog advisory and contact URLs on approved official domains', () => {
    for (const adv of WATER_QUALITY_ADVISORIES) {
      expect(safeOfficialUrl(adv.sourceUrl)).not.toBeNull();
    }
    for (const contact of COMPLAINT_AND_TESTING_CONTACTS) {
      expect(safeOfficialUrl(contact.portalUrl)).not.toBeNull();
      expect(safeOfficialUrl(contact.escalationUrl)).not.toBeNull();
    }
    const unavailable = OFFICIAL_TANKER_SCHEDULES.find((s) => s.id === 'sch-other-unavailable');
    expect(safeOfficialUrl(unavailable.sourceUrl)).toBeNull();
  });

  it('flags unverified safety/certification wording and enforces report invariants', () => {
    expect(detectUnverifiedSafetyClaimText('Driver said it is lab-certified safe')).toBe(true);
    expect(detectUnverifiedSafetyClaimText('Water smelled slightly earthy')).toBe(false);

    const invalid = validateResidentReportInvariants({
      layer: 'official',
      verifiedOfficial: true,
      isLaboratoryResult: true,
      category: 'missed_tanker',
      status: 'submitted_locally',
      observedDate: '2026-12-30',
      serviceZone: 'Ward 78',
    });
    expect(invalid.length).toBeGreaterThanOrEqual(3);
  });
});

describe('privacy, redaction, fingerprinting & consent storage (#8101)', () => {
  beforeEach(() => {
    clearSavedState();
  });

  it('detects and scrubs Aadhaar, PAN, email, phone, UPI, OTP, consumer ID, and door numbers', () => {
    const sample =
      'Call 9876543210 or mail test@example.org Aadhaar 1234 5678 9012 PAN ABCDE1234F UPI user@upi OTP 482910 K-No 12345678 Flat 402B';
    const categories = detectSensitiveCategories(sample);
    expect(categories).toEqual(
      expect.arrayContaining([
        'phone',
        'email',
        'aadhaar',
        'pan',
        'bank_or_upi',
        'otp_or_secret',
        'consumer_id',
        'house_number',
      ]),
    );

    const { text } = scrubPersonalInfo(sample);
    expect(text).not.toContain('9876543210');
    expect(text).not.toContain('test@example.org');
    expect(text).not.toContain('1234 5678 9012');
    expect(text).not.toContain('ABCDE1234F');
    expect(text).not.toContain('user@upi');
    expect(text).not.toContain('482910');
    expect(text).not.toContain('12345678');
    expect(text).not.toContain('402B');
  });

  it('masks complaint references consistently with 3 asterisks and tail characters', () => {
    expect(maskComplaintReference('DJB-2026-4821')).toBe('[MASKED_REF:***4821]');
    expect(maskComplaintReference('[MASKED_REF:***4821]')).toBe('[MASKED_REF:***4821]');
    expect(maskComplaintReference('12')).toBe('');
    expect(maskComplaintReference('')).toBe('');
  });

  it('recursively strips forbidden safety-certification, lab-result, telemetry, and PII keys', () => {
    const dirty = {
      id: 'REP-1',
      waterSafeCertified: true,
      potabilityCertified: true,
      isOfficialLabResult: true,
      liveGps: { lat: 28.6, lng: 77.2 },
      driverPersonalPhone: '9999999999',
      nested: {
        labResultVerified: true,
        exactHouseNo: '12A',
        keepMe: 'ok',
      },
    };
    const cleaned = stripForbiddenAndPrivateFields(dirty);
    expect(cleaned).toEqual({ id: 'REP-1', nested: { keepMe: 'ok' } });
  });

  it('computes deterministic non-reversible duplicate fingerprints', () => {
    const a = computeDuplicateFingerprint({
      stateCode: 'DL',
      serviceZone: 'Central Zone · Ward 78 - Karol Bagh',
      targetId: 'sch-dl-central-w78',
      category: 'missed_tanker',
      observedDate: '2026-12-30',
    });
    const b = computeDuplicateFingerprint({
      stateCode: 'dl',
      serviceZone: 'central zone ward 78 karol bagh',
      targetId: 'sch-dl-central-w78',
      category: 'missed_tanker',
      observedDate: '2026-12-30',
    });
    const c = computeDuplicateFingerprint({
      stateCode: 'KA',
      serviceZone: 'Jayanagar',
      targetId: 'sch-ka-south-jayanagar',
      category: 'missed_tanker',
      observedDate: '2026-12-30',
    });
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a).toMatch(/^dup_[0-9a-f]{8}$/);
  });

  it('neutralizes CSV formula-injection characters', () => {
    expect(neutralizeCsvCell('=CMD|"/C calc"!A0')).toBe('"\'=CMD|""/C calc""!A0"');
    expect(neutralizeCsvCell('+1+2')).toBe('"\'+1+2"');
    expect(neutralizeCsvCell('-10')).toBe('"\'-10"');
    expect(neutralizeCsvCell('@SUM(A1)')).toBe('"\'@SUM(A1)"');
    expect(neutralizeCsvCell('safe text')).toBe('"safe text"');
  });

  it('persists only when consentGiven is true and strips forbidden fields', () => {
    expect(saveStateIfConsented({ consentGiven: false, localReports: [{ id: 'R1' }] })).toEqual({
      persisted: false,
      reason: 'consent_not_given',
    });

    const saved = saveStateIfConsented({
      consentGiven: true,
      localReports: [
        {
          id: 'R1',
          verifiedOfficial: true,
          isLaboratoryResult: true,
          waterSafeCertified: true,
          serviceZone: 'Ward 78',
        },
      ],
    });
    expect(saved.persisted).toBe(true);
    const loaded = loadSavedState();
    expect(loaded.consentGiven).toBe(true);
    expect(loaded.localReports[0].verifiedOfficial).toBe(false);
    expect(loaded.localReports[0].isLaboratoryResult).toBe(false);
    expect(loaded.localReports[0].waterSafeCertified).toBeUndefined();

    clearSavedState();
    expect(loadSavedState().consentGiven).toBe(false);
    expect(loadSavedState().localReports).toEqual([]);
    expect(STORAGE_KEY).toBe('chs_emergency_water_tanker_verification_v1');
  });
});
