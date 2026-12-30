import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES, STATION_DIRECTORY } from './catalog.js';
import {
  buildEmergencyCardText,
  buildGapReportDraft,
  daysBetweenIsoDates,
  evaluateAccessibilityDetails,
  evaluateSourceFreshness,
  evaluateStationRecord,
  exportStationsToCsv,
  getDisruptionActionPlan,
  searchStations,
} from './engine.js';
import { validateSourceRecord, validateStationRecord } from './schema.js';

const REF_DATE = '2026-12-30';

describe('catalog integrity', () => {
  it('validates every official source record and station record without live-staff claims', () => {
    for (const source of OFFICIAL_SOURCES) {
      const result = validateSourceRecord(source);
      expect(result, `source ${source.id}`).toEqual({ valid: true, errors: [] });
    }
    for (const station of STATION_DIRECTORY) {
      const result = validateStationRecord(station);
      expect(result, `station ${station.id}`).toEqual({ valid: true, errors: [] });
      expect(station.claimsLiveAvailability).toBe(false);
      expect(station.claimsStaffAvailable).toBe(false);
    }
  });
});

describe('date & source freshness evaluation', () => {
  it('calculates day differences accurately and rejects invalid dates', () => {
    expect(daysBetweenIsoDates('2026-12-01', '2026-12-30')).toBe(29);
    expect(daysBetweenIsoDates('2026-12-31', '2026-12-30')).toBe(-1);
    expect(daysBetweenIsoDates('2026-02-30', '2026-12-30')).toBeNull();
  });

  it('classifies verified, review_due, stale, outdated, unavailable, missing_date, and future_date', () => {
    expect(
      evaluateSourceFreshness(
        { sourceStatus: 'verified', url: 'https://indianrailways.gov.in/', lastVerifiedDate: '2026-12-20' },
        REF_DATE,
      ).status,
    ).toBe('verified');

    expect(
      evaluateSourceFreshness(
        { sourceStatus: 'verified', url: 'https://indianrailways.gov.in/', lastVerifiedDate: '2026-09-01' },
        REF_DATE,
      ).status,
    ).toBe('review_due');

    expect(
      evaluateSourceFreshness(
        { sourceStatus: 'verified', url: 'https://indianrailways.gov.in/', lastVerifiedDate: '2026-05-01' },
        REF_DATE,
      ).status,
    ).toBe('stale');

    expect(
      evaluateSourceFreshness(
        { sourceStatus: 'verified', url: 'https://indianrailways.gov.in/', lastVerifiedDate: '2027-02-01' },
        REF_DATE,
      ).status,
    ).toBe('future_date');

    expect(
      evaluateSourceFreshness(
        { sourceStatus: 'incomplete', url: 'https://indianrailways.gov.in/', lastVerifiedDate: '' },
        REF_DATE,
      ).status,
    ).toBe('missing_date');

    expect(
      evaluateSourceFreshness(
        { sourceStatus: 'unavailable', url: '', lastVerifiedDate: '2026-06-01' },
        REF_DATE,
      ).isUnavailable,
    ).toBe(true);
  });
});

describe('outdated station contacts, missing accessibility, unavailable source & scope', () => {
  it('flags outdated station contacts (>180 days) and suppresses trusted contact claims', () => {
    const outdated = STATION_DIRECTORY.find((item) => item.code === 'EX-OUT');
    const evaluation = evaluateStationRecord(outdated, REF_DATE);
    expect(evaluation.freshness.status).toBe('outdated');
    expect(evaluation.freshness.isOutdatedContact).toBe(true);
    expect(evaluation.freshness.ageDays).toBeGreaterThan(180);
    expect(evaluation.warnings.some((w) => w.code === 'OUTDATED_CONTACT')).toBe(true);
    const plan = getDisruptionActionPlan({ stationEvaluation: evaluation });
    expect(plan.caveats.some((c) => /outdated/i.test(c))).toBe(true);
  });

  it('flags missing accessibility details honestly instead of assuming facilities exist', () => {
    const missing = STATION_DIRECTORY.find((item) => item.code === 'EX-MIS');
    const accessibility = evaluateAccessibilityDetails(missing);
    expect(accessibility.status).toBe('missing');
    expect(accessibility.missingCount).toBe(7);
    expect(accessibility.hasMissingDetails).toBe(true);

    const evaluation = evaluateStationRecord(missing, REF_DATE);
    expect(evaluation.warnings.some((w) => w.code === 'MISSING_ACCESSIBILITY_DETAILS')).toBe(true);
    const plan = getDisruptionActionPlan({ stationEvaluation: evaluation, passengerGroup: 'persons_with_disabilities' });
    expect(plan.caveats.some((c) => /missing/i.test(c))).toBe(true);
  });

  it('flags unavailable official sources and directs users to national fallbacks', () => {
    const unavailable = STATION_DIRECTORY.find((item) => item.code === 'EX-UAV');
    const evaluation = evaluateStationRecord(unavailable, REF_DATE);
    expect(evaluation.freshness.isUnavailable).toBe(true);
    expect(evaluation.safeSourceUrl).toBe('');
    expect(evaluation.warnings.some((w) => w.code === 'SOURCE_UNAVAILABLE')).toBe(true);
    const plan = getDisruptionActionPlan({ stationEvaluation: evaluation });
    expect(plan.caveats.some((c) => /unavailable/i.test(c))).toBe(true);
  });

  it('flags missing verification dates and out-of-scope metro stations', () => {
    const undated = STATION_DIRECTORY.find((item) => item.code === 'EX-NDT');
    const undatedEval = evaluateStationRecord(undated, REF_DATE);
    expect(undatedEval.freshness.isMissingDate).toBe(true);
    expect(undatedEval.warnings.some((w) => w.code === 'INVALID_SOURCE_DATE')).toBe(true);

    const metro = STATION_DIRECTORY.find((item) => item.code === 'EX-MTR');
    const metroEval = evaluateStationRecord(metro, REF_DATE);
    expect(metroEval.warnings.some((w) => w.code === 'OUT_OF_SCOPE')).toBe(true);
    const plan = getDisruptionActionPlan({ stationEvaluation: metroEval });
    expect(plan.caveats.some((c) => /outside Indian Railways/i.test(c))).toBe(true);
  });
});

describe('search, action plan, emergency card, CSV, and gap draft', () => {
  it('filters stations accurately across query, zone, status, and example toggle', () => {
    expect(searchStations(STATION_DIRECTORY, { query: 'ndls' }, REF_DATE).map((r) => r.station.code)).toEqual(['NDLS']);
    expect(searchStations(STATION_DIRECTORY, { zoneCode: 'WR' }, REF_DATE).map((r) => r.station.code)).toEqual(['MMCT']);
    expect(searchStations(STATION_DIRECTORY, { statusFilter: 'unavailable' }, REF_DATE).map((r) => r.station.code)).toEqual(['EX-UAV']);
    expect(searchStations(STATION_DIRECTORY, { statusFilter: 'out_of_scope' }, REF_DATE).map((r) => r.station.code)).toEqual(['EX-MTR']);
    expect(searchStations(STATION_DIRECTORY, { includeExamples: false }, REF_DATE)).toHaveLength(6);
    expect(searchStations(STATION_DIRECTORY, { query: 'zzzz-unknown-station' }, REF_DATE)).toEqual([]);
  });

  it('builds redacted emergency cards, formula-safe CSV, and redacted gap reports', () => {
    const ndls = evaluateStationRecord(STATION_DIRECTORY[0], REF_DATE);
    const card = buildEmergencyCardText({
      stationEvaluation: ndls,
      passengerGroup: 'families',
      disruptionType: 'cancellation',
      meetingPointNote: 'Meet near board. PNR 1234567890 phone 9876543210 diagnosis: asthma',
      referenceDate: REF_DATE,
    });
    expect(card).toContain('NDLS');
    expect(card).toContain('139');
    expect(card).toContain('1098');
    expect(card).not.toContain('1234567890');
    expect(card).not.toContain('9876543210');
    expect(card).not.toContain('asthma');

    const csv = exportStationsToCsv([
      {
        ...ndls,
        station: { ...ndls.station, name: '=HYPERLINK("https://evil.example")' },
      },
    ]);
    expect(csv).toContain(`"'=HYPERLINK`);

    const draft = buildGapReportDraft({
      stationCode: 'MAS',
      issueCategory: 'outdated_contact',
      officialUrl: 'http://insecure.example.com/?token=abc',
      description: 'Old contact for passenger: Test Name email test@example.org',
    }, REF_DATE);
    expect(draft).toContain('Official HTTPS reference: Not provided');
    expect(draft).not.toContain('Test Name');
    expect(draft).not.toContain('test@example.org');
  });
});
