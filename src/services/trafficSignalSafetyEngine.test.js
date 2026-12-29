import { describe, expect, it } from 'vitest';
import { SIGNAL_SAFETY_SOURCE_CATALOG } from '../data/trafficSignalSafetyCatalog.js';
import {
  FIXTURE_ACTIVE_CONFLICTING_STATUS,
  FIXTURE_CONFLICTING_PAIR,
  FIXTURE_FUTURE_VERIFIED_DATE,
  FIXTURE_INVALID_CALENDAR_DATE,
  FIXTURE_MISSING_FIELDS,
  FIXTURE_STALE_SOURCE,
  FIXTURE_UNAVAILABLE_AUTHORITY,
  FIXTURE_UNSAFE_URL,
  VALID_SYNTHETIC_SIGNAL_RECORD,
} from '../data/trafficSignalSafetyFixtures.js';
import {
  computeRecordDiff,
  evaluateJunctionSafetyIncident,
  evaluateRecordFreshness,
  generateSignalSafetySummary,
  getSignalSafetyCatalog,
  getSignalSafetyLocalAreas,
  ingestSignalSafetyCatalog,
  mapJunctionIssueToAuthorities,
  parseStrictIsoDate,
  scanForSensitiveInput,
  searchSignalSafetyRecords,
  validateCorrectionPayload,
  validateReviewTransition,
  validateSourceRecord,
} from './trafficSignalSafetyEngine.js';

describe('trafficSignalSafetyEngine (#4300)', () => {
  it('does not present an invalid or cross-authority stored URL override as verified', () => {
    const id = 'TSJ-KA-BBMP-015';
    for (const correctedUrl of ['https://example.com/', 'https://pwd.delhi.gov.in/']) {
      const record = getSignalSafetyCatalog({
        reviewOverlays: { [id]: { statusOverride: 'verified', correctedUrl } },
      }).find((row) => row.id === id);
      expect(record.verificationStatus).toBe('unverified');
      expect(record.freshness.canPresentAsCurrentVerified).toBe(false);
    }
  });
  it('validates and ingests the entire bundled multi-state catalog cleanly without duplicates', () => {
    const ingested = ingestSignalSafetyCatalog(SIGNAL_SAFETY_SOURCE_CATALOG);
    expect(ingested.length).toBeGreaterThanOrEqual(22);

    const deduped = ingestSignalSafetyCatalog([
      VALID_SYNTHETIC_SIGNAL_RECORD,
      structuredClone(VALID_SYNTHETIC_SIGNAL_RECORD),
    ]);
    expect(deduped).toHaveLength(1);
    expect(deduped[0].id).toBe(VALID_SYNTHETIC_SIGNAL_RECORD.id);
  });

  it('rejects missing fields, conflicting duplicates, invalid calendar dates, and unsafe URLs', () => {
    expect(validateSourceRecord(FIXTURE_MISSING_FIELDS).valid).toBe(false);
    expect(validateSourceRecord(FIXTURE_INVALID_CALENDAR_DATE).valid).toBe(false);
    expect(validateSourceRecord(FIXTURE_UNSAFE_URL).valid).toBe(false);
    expect(parseStrictIsoDate('2026-02-29')).toBeNull();
    expect(parseStrictIsoDate('2024-02-29')).not.toBeNull();

    expect(() => ingestSignalSafetyCatalog(FIXTURE_CONFLICTING_PAIR)).toThrow(
      /Conflicting duplicate record/i
    );
  });

  it('enforces configurable volatility-based freshness and blocks stale, future-dated, conflicting, or unavailable records from verified presentation', () => {
    const refDate = '2026-12-27';

    const staleEval = evaluateRecordFreshness(FIXTURE_STALE_SOURCE, { referenceDate: refDate });
    expect(staleEval.isStale).toBe(true);
    expect(staleEval.canPresentAsCurrentVerified).toBe(false);

    // Configurable review interval override allows testing custom volatility thresholds
    const tightened = evaluateRecordFreshness(VALID_SYNTHETIC_SIGNAL_RECORD, {
      referenceDate: refDate,
      freshnessMaxAgeDays: { grievance_helpline: 3 },
    });
    expect(tightened.isStale).toBe(true);
    expect(tightened.canPresentAsCurrentVerified).toBe(false);

    const futureEval = evaluateRecordFreshness(FIXTURE_FUTURE_VERIFIED_DATE, {
      referenceDate: refDate,
    });
    expect(futureEval.isFutureDated).toBe(true);
    expect(futureEval.canPresentAsCurrentVerified).toBe(false);

    const conflictEval = evaluateRecordFreshness(FIXTURE_ACTIVE_CONFLICTING_STATUS, {
      referenceDate: refDate,
    });
    expect(conflictEval.canPresentAsCurrentVerified).toBe(false);

    const missingEval = evaluateRecordFreshness(FIXTURE_UNAVAILABLE_AUTHORITY, {
      referenceDate: refDate,
    });
    expect(missingEval.canPresentAsCurrentVerified).toBe(false);
  });

  it('searches deterministically across phrases, IDs, states, authorities, and explains ranking', () => {
    const catalog = getSignalSafetyCatalog({ referenceDate: '2026-12-27' });

    const byPhrase = searchSignalSafetyRecords(catalog, { query: '1913' });
    expect(byPhrase.items.some((r) => r.id === 'TSJ-TN-GCCP-012')).toBe(true);
    expect(byPhrase.rankingExplanation).toContain('Ordered deterministically');

    const byEmergency = searchSignalSafetyRecords(catalog, { query: '112' });
    expect(byEmergency.items.some((r) => r.id === 'TSJ-IN-ERSS-001')).toBe(true);

    const byTier = searchSignalSafetyRecords(catalog, { sortBy: 'authority_tier' });
    expect(byTier.items[0].authorityLevel).toBe('municipal');

    const staleOnly = searchSignalSafetyRecords(catalog, { freshnessState: 'stale_only' });
    expect(staleOnly.items.some((r) => r.id === 'TSJ-MH-STAL-023')).toBe(true);
  });

  it('separates Central, State, District, Municipal, and Institutional tiers and flags unlisted states', () => {
    const catalog = getSignalSafetyCatalog({ referenceDate: '2026-12-27' });

    const nhMapping = mapJunctionIssueToAuthorities(
      {
        state: 'Maharashtra',
        roadOwner: 'national_highway',
        incidentCategory: 'signal_blackout',
      },
      catalog
    );
    expect(nhMapping.tiers.map((t) => t.level)).toEqual([
      'municipal',
      'district',
      'state',
      'central',
      'institutional',
    ]);
    expect(nhMapping.tiers.find((t) => t.level === 'central').appliesNow).toBe(true);
    expect(nhMapping.tiers.find((t) => t.level === 'municipal').appliesNow).toBe(false);

    const unlisted = mapJunctionIssueToAuthorities(
      { state: 'Other / Unlisted State or UT', roadOwner: 'municipal' },
      catalog
    );
    expect(unlisted.isKnownState).toBe(false);
    expect(unlisted.tiers.find((t) => t.level === 'municipal').availability).toBe('unlisted_state');
  });

  it('requires an exact local authority before routing municipal reports', () => {
    const catalog = getSignalSafetyCatalog({ referenceDate: '2026-12-27' });
    const form = { state: 'Maharashtra', roadOwner: 'municipal' };
    expect(mapJunctionIssueToAuthorities(form, catalog).tiers.find((t) => t.level === 'municipal').linkedRecord).toBeNull();
    const areas = getSignalSafetyLocalAreas('Maharashtra', catalog, 'Mumbai');
    expect(areas.districts).toContain('Mumbai');
    const municipality = areas.municipalities[0];
    const mapped = mapJunctionIssueToAuthorities({ ...form, district: 'Mumbai', municipality }, catalog);
    expect(mapped.tiers.find((t) => t.level === 'municipal').linkedRecord?.jurisdiction.municipality).toBe(municipality);
    const mismatch = mapJunctionIssueToAuthorities({ ...form, district: 'Pune', municipality }, catalog);
    expect(mismatch.tiers.find((t) => t.level === 'municipal').linkedRecord).toBeNull();
  });

  it('does not infer conflicting phases from one arm or a normal pedestrian signal', () => {
    const single = { north: 'Showing green simultaneously', pedestrian: 'Operating normally' };
    expect(evaluateJunctionSafetyIncident(single).hasConflictingDirections).toBe(false);
    expect(mapJunctionIssueToAuthorities(single).isImmediateDanger).toBe(false);
    const conflicting = { ...single, east: 'Showing green simultaneously' };
    expect(evaluateJunctionSafetyIncident(conflicting).hasConflictingDirections).toBe(true);
    expect(mapJunctionIssueToAuthorities(conflicting).isImmediateDanger).toBe(true);
  });

  it('evaluates time-bounded observations, detects simultaneous conflicting traffic directions, and blocks PII/vehicle plates', () => {
    const conflictEval = evaluateJunctionSafetyIncident(
      {
        roadOwner: 'municipal',
        incidentCategory: 'conflicting_signal_phases',
        timeWindow: 'evening_peak',
        north: 'Showing green simultaneously',
        east: 'Showing green simultaneously',
        observationDate: '2026-12-26',
        progress: 'Emergency 112 flagged (immediate danger only)',
        reportedDate: '2026-12-26',
      },
      { referenceDate: '2026-12-27' }
    );
    expect(conflictEval.valid).toBe(true);
    expect(conflictEval.hasConflictingDirections).toBe(true);
    expect(conflictEval.simultaneousOrthogonalGreens).toBe(true);
    expect(conflictEval.escalationBoundary).toBe('immediate_112_candidate');
    expect(conflictEval.isUnverifiedObservation).toBe(true);

    const oldObservation = evaluateJunctionSafetyIncident(
      {
        observationDate: '2026-11-20',
      },
      { referenceDate: '2026-12-27' }
    );
    expect(oldObservation.isOutsideActiveTimeBound).toBe(true);

    const futureDateEval = evaluateJunctionSafetyIncident(
      {
        observationDate: '2027-01-15',
      },
      { referenceDate: '2026-12-27' }
    );
    expect(futureDateEval.valid).toBe(false);

    const piiCheck = scanForSensitiveInput('Vehicle MH12AB1234 and phone 9876543210');
    expect(piiCheck.hasSensitive).toBe(true);
    expect(piiCheck.hits.some((h) => h.type === 'vehicle_plate')).toBe(true);
    expect(piiCheck.hits.some((h) => h.type === 'phone')).toBe(true);

    const idSafe = scanForSensitiveInput('Refer to TSJ-MH-MCGM-009 and TSJ-COR-1234-ABCD');
    expect(idSafe.hasSensitive).toBe(false);
  });

  it('generates structured summaries excluding stale/unverified records and enforces review transitions & diffs', () => {
    const catalog = getSignalSafetyCatalog({ referenceDate: '2026-12-27' });
    const summary = generateSignalSafetySummary({
      caseForm: {
        state: 'Maharashtra',
        district: 'Mumbai',
        municipality: 'Brihanmumbai Municipal Corporation (BMC)',
        roadOwner: 'municipal',
        incidentCategory: 'signal_blackout',
        timeWindow: 'morning_peak',
        corridorNote: 'Station Road × Hospital Gate',
        observationDate: '2026-12-26',
        progress: 'Preparing observation',
      },
      catalog,
      generatedDate: '2026-12-27',
    });

    expect(summary).toContain('TSJ-MH-MCGM-009');
    expect(summary).not.toContain('TSJ-MH-STAL-023');
    expect(summary).not.toContain('TSJ-IN-RTIO-008');
    expect(summary).toContain('does NOT submit reports');

    const badCorr = validateCorrectionPayload({
      submissionKind: 'source_correction',
      recordId: 'TSJ-MH-MCGM-009',
      reason: 'broken_official_link',
      note: 'Call 9876543210 for update',
    });
    expect(badCorr.valid).toBe(false);

    const transition = validateReviewTransition(
      { revision: 0, statusOverride: 'unverified' },
      {
        recordId: 'TSJ-KA-BBMP-015',
        action: 'correct',
        reason: 'Confirmed updated BBMP portal URL.',
        expectedRevision: 0,
        correctedUrl: 'https://bbmp.gov.in/',
        correctedLastVerifiedDate: '2026-12-27',
      },
      '2026-12-27T10:00:00Z'
    );
    expect(transition.valid).toBe(true);
    expect(transition.nextOverlay.revision).toBe(1);

    const review = { recordId: 'TSJ-KA-BBMP-015', action: 'correct', reason: 'Checked official source.', expectedRevision: 0 };
    expect(validateReviewTransition(null, { ...review, correctedUrl: 'https://example.com/' }).valid).toBe(false);
    expect(validateReviewTransition(null, { ...review, correctedUrl: 'https://pwd.delhi.gov.in/' }).valid).toBe(false);
    expect(validateReviewTransition(null, { ...review, correctedUrl: 'https://bbmp.gov.in/' }).valid).toBe(false);
    expect(validateReviewTransition(null, { ...review, expectedRevision: undefined }).valid).toBe(false);

    const diffs = computeRecordDiff(
      { statusOverride: 'unverified', correctedLastVerifiedDate: '2026-12-25' },
      transition.nextOverlay
    );
    expect(diffs.some((d) => d.field === 'verificationStatus')).toBe(true);
    expect(diffs.some((d) => d.field === 'source.lastVerifiedDate')).toBe(true);

    const conflict = validateReviewTransition(
      { revision: 2, statusOverride: 'retired' },
      {
        recordId: 'TSJ-KA-BBMP-015',
        action: 'approve',
        reason: 'Should fail on retired',
        expectedRevision: 2,
      },
      '2026-12-27T10:00:00Z'
    );
    expect(conflict.valid).toBe(false);
    expect(conflict.conflict).toBe(true);
  });
});
