import { describe, expect, it } from 'vitest';
import {
  FIXTURE_ACTIVE_CONFLICTING_STATUS,
  FIXTURE_CONFLICTING_PAIR,
  FIXTURE_FUTURE_VERIFIED_DATE,
  FIXTURE_INVALID_CALENDAR_DATE,
  FIXTURE_MISSING_FIELDS,
  FIXTURE_STALE_SOURCE,
  FIXTURE_UNAVAILABLE_AUTHORITY,
  FIXTURE_UNSAFE_URL,
  VALID_SYNTHETIC_HOSPITAL_RECORD,
} from '../data/hospitalQueueNavigatorFixtures.js';
import { HOSPITAL_QUEUE_SOURCE_CATALOG } from '../data/hospitalQueueNavigatorCatalog.js';
import {
  computeRecordDiff,
  evaluateHospitalAccessPlan,
  evaluateRecordFreshness,
  generateHospitalAccessSummary,
  getHospitalQueueCatalog,
  ingestHospitalQueueCatalog,
  mapHospitalAccessToAuthorities,
  scanForSensitiveInput,
  searchHospitalQueueRecords,
  validateCorrectionPayload,
  validateReviewTransition,
  validateSourceRecord,
} from './hospitalQueueNavigatorEngine.js';

describe('hospitalQueueNavigatorEngine (#4301)', () => {
  it('validates the bundled multi-state catalog and collapses exact duplicate IDs while rejecting conflicts', () => {
    const ingested = ingestHospitalQueueCatalog(HOSPITAL_QUEUE_SOURCE_CATALOG);
    expect(ingested.length).toBeGreaterThanOrEqual(20);

    const withDup = ingestHospitalQueueCatalog([
      VALID_SYNTHETIC_HOSPITAL_RECORD,
      structuredClone(VALID_SYNTHETIC_HOSPITAL_RECORD),
    ]);
    expect(withDup).toHaveLength(1);

    expect(() => ingestHospitalQueueCatalog(FIXTURE_CONFLICTING_PAIR)).toThrow(
      /Conflicting duplicate record/i
    );
  });

  it('rejects missing fields, invalid calendar dates, and unsafe URLs at ingestion time', () => {
    expect(validateSourceRecord(FIXTURE_MISSING_FIELDS).valid).toBe(false);
    expect(validateSourceRecord(FIXTURE_INVALID_CALENDAR_DATE).valid).toBe(false);
    expect(validateSourceRecord(FIXTURE_UNSAFE_URL).valid).toBe(false);
    expect(validateSourceRecord(FIXTURE_UNAVAILABLE_AUTHORITY).valid).toBe(true);
  });

  it('enforces configurable freshness thresholds and blocks stale, future-dated, or conflicting records from verified presentation', () => {
    const refDate = '2026-12-28';

    const stale = evaluateRecordFreshness(FIXTURE_STALE_SOURCE, { referenceDate: refDate });
    expect(stale.isStale).toBe(true);
    expect(stale.canPresentAsCurrentVerified).toBe(false);

    const customStrict = evaluateRecordFreshness(VALID_SYNTHETIC_HOSPITAL_RECORD, {
      referenceDate: refDate,
      freshnessMaxAgeDays: { appointment_channel_helpline: 5 },
    });
    expect(customStrict.isStale).toBe(true);
    expect(customStrict.canPresentAsCurrentVerified).toBe(false);

    const future = evaluateRecordFreshness(FIXTURE_FUTURE_VERIFIED_DATE, { referenceDate: refDate });
    expect(future.isFutureDated).toBe(true);
    expect(future.canPresentAsCurrentVerified).toBe(false);

    const conflict = evaluateRecordFreshness(FIXTURE_ACTIVE_CONFLICTING_STATUS, { referenceDate: refDate });
    expect(conflict.canPresentAsCurrentVerified).toBe(false);
  });

  it('performs deterministic search, combinable filters, and explains ranking fields', () => {
    const catalog = getHospitalQueueCatalog({ referenceDate: '2026-12-28' });

    const orsSearch = searchHospitalQueueRecords(catalog, { query: 'ORS appointment' });
    expect(orsSearch.items[0].id).toBe('HQN-IN-ORSP-001');
    expect(orsSearch.rankingExplanation).toContain('Ordered deterministically');

    const tnMunicipal = searchHospitalQueueRecords(catalog, {
      state: 'Tamil Nadu',
      authorityLevel: 'municipal',
      sortBy: 'id_asc',
    });
    expect(tnMunicipal.items.map((r) => r.id)).toEqual(['HQN-TN-GCCM-015']);

    const staleOnly = searchHospitalQueueRecords(catalog, { freshnessState: 'stale_only' });
    expect(staleOnly.items.some((r) => r.id === 'HQN-MH-STAL-023')).toBe(true);
  });

  it('separates 5-tier jurisdictions cleanly and marks unlisted states or missing district directories honestly', () => {
    const catalog = getHospitalQueueCatalog({ referenceDate: '2026-12-28' });

    const delhiAiims = mapHospitalAccessToAuthorities(
      {
        state: 'Delhi',
        facilityCustodian: 'central_autonomous_institute',
        appointmentChannel: 'online_ors_portal',
        issueCategory: 'appointment_booking_barrier',
      },
      catalog
    );
    expect(delhiAiims.tiers.map((t) => t.level)).toEqual([
      'institutional',
      'municipal',
      'district',
      'state',
      'central',
    ]);
    expect(delhiAiims.tiers.find((t) => t.level === 'institutional').appliesNow).toBe(true);
    expect(delhiAiims.tiers.find((t) => t.level === 'institutional').linkedRecord.id).toBe('HQN-IN-AIIM-009');
    expect(delhiAiims.tiers.find((t) => t.level === 'district').availability).toBe('missing');

    const unlisted = mapHospitalAccessToAuthorities(
      { state: 'Other / Unlisted State or UT', facilityCustodian: 'municipal_hospital' },
      catalog
    );
    expect(unlisted.isKnownState).toBe(false);
    expect(unlisted.primaryGuidance).toContain('unavailable in this directory');
  });

  it('blocks patient PII (Aadhaar, ABHA, MRN/UHID, phones, emails) and excludes stale citations from summaries', () => {
    expect(scanForSensitiveInput('Patient ABHA 12-3456-7890-1234 and UHID: HOSP-9921').hasSensitive).toBe(
      true
    );
    expect(scanForSensitiveInput('Aadhaar 2345 6789 0123 and phone 9876543210').hasSensitive).toBe(
      true
    );

    const badPlan = evaluateHospitalAccessPlan(
      {
        facilityCustodian: 'district_hospital',
        appointmentChannel: 'walk_in_counter_token',
        observationDate: '2026-12-26',
        userNotes: 'OPD MRN: 441920 and phone 9876543210',
      },
      { referenceDate: '2026-12-28' }
    );
    expect(badPlan.valid).toBe(false);

    const catalog = getHospitalQueueCatalog({ referenceDate: '2026-12-28' });
    const summary = generateHospitalAccessSummary({
      caseForm: {
        state: 'Maharashtra',
        facilityCustodian: 'municipal_hospital',
        appointmentChannel: 'online_ors_portal',
        issueCategory: 'token_cutoff_or_queue_opacity',
        observationDate: '2026-12-26',
        facilityLabel: 'Civic Hospital OPD Block A',
      },
      catalog,
      generatedDate: '2026-12-28',
    });
    expect(summary).toContain('HQN-IN-ORSP-001');
    expect(summary).not.toContain('[HQN-MH-STAL-023]');
    expect(summary).toContain('never books hospital appointments');
  });

  it('validates zero-PII corrections, review transitions, optimistic revisions, and audit diffs', () => {
    expect(
      validateCorrectionPayload({
        submissionKind: 'source_correction',
        recordId: 'HQN-IN-ORSP-001',
        reason: 'broken_official_link',
        note: 'Call me on 9876543210 for update',
      }).valid
    ).toBe(false);

    const okCorrection = validateCorrectionPayload({
      submissionKind: 'classification_appeal',
      appealTarget: 'authority_mapping',
      reason: 'wrong_jurisdiction_mapping',
      note: 'This facility is a central institute rather than a municipal dispensary.',
    });
    expect(okCorrection.valid).toBe(true);

    const t1 = validateReviewTransition(
      null,
      {
        recordId: 'HQN-MH-MCGM-012',
        action: 'correct',
        reason: 'Verified updated MCGM portal URL and verification date.',
        expectedRevision: 0,
        correctedUrl: 'https://portal.mcgm.gov.in/',
        correctedLastVerifiedDate: '2026-12-28',
      },
      '2026-12-28T10:00:00Z'
    );
    expect(t1.valid).toBe(true);
    expect(t1.nextOverlay.statusOverride).toBe('verified');
    expect(t1.nextOverlay.revision).toBe(1);

    const diff = computeRecordDiff(
      { statusOverride: 'partial', correctedLastVerifiedDate: '2026-12-25' },
      t1.nextOverlay
    );
    expect(diff.length).toBeGreaterThanOrEqual(2);

    const conflict = validateReviewTransition(
      t1.nextOverlay,
      {
        recordId: 'HQN-MH-MCGM-012',
        action: 'retire',
        reason: 'Outdated revision test',
        expectedRevision: 0,
      },
      '2026-12-28T10:05:00Z'
    );
    expect(conflict.conflict).toBe(true);
  });
});
