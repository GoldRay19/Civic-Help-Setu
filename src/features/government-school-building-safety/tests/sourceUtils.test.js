import { describe, it, expect } from 'vitest';
import {
  GOV_SCHOOL_AUDIT_SCHEMA_VERSION,
  GOV_SCHOOL_AUDIT_CATALOG_SCHEMA_VERSION,
  validateSourceRecord,
  checkSourceCompatibility,
  migrateAuditRecordToV110,
  rollbackAuditRecordToV100,
} from '../schemas/governmentSchoolBuildingSafetySchema.js';
import {
  INITIAL_SAFETY_SOURCE_CATALOG,
} from '../data/governmentSchoolBuildingSources.js';
import {
  generateRecordId,
  isDuplicateSource,
  ingestSourceRecords,
  mapJurisdictionToAuthority,
  evaluateSourceFreshnessPolicy,
  searchAndFilterSources,
} from '../utils/sourceUtils.js';
import {
  VALID_OFFICIAL_SOURCE,
  VALID_UNVERIFIED_SOURCE,
  SOURCE_MISSING_FIELDS,
  SOURCE_INVALID_DATE,
  SOURCE_FUTURE_VERIFIED_DATE,
  SOURCE_INVALID_URL,
  SOURCE_CONFLICTING_RECORD,
  SOURCE_STALE_400_DAYS,
  SOURCE_UNAVAILABLE_AUTHORITY,
  LEGACY_AUDIT_RECORD_V100,
} from './fixtures/sourceFixtures.js';

describe('Government School Building Safety — Schema, Ingestion, Freshness & Search (#4290)', () => {
  const refDate = new Date('2026-12-27T00:00:00Z');

  it('preserves schema version 1.0.0 compatibility while supporting 1.1.0 catalog migration & rollback', () => {
    expect(GOV_SCHOOL_AUDIT_SCHEMA_VERSION).toBe('1.0.0');
    expect(GOV_SCHOOL_AUDIT_CATALOG_SCHEMA_VERSION).toBe('1.1.0');

    const upgraded = migrateAuditRecordToV110(LEGACY_AUDIT_RECORD_V100);
    expect(upgraded.schemaVersion).toBe('1.1.0');
    expect(upgraded.migratedFromVersion).toBe('1.0.0');
    expect(upgraded.inspectionDimensions.ramps).toBe(30);

    const rolledBack = rollbackAuditRecordToV100(upgraded);
    expect(rolledBack.schemaVersion).toBe('1.0.0');
    expect(rolledBack.inspectionDimensions.ramps).toBe(30);
    expect(rolledBack.statusHistory).toHaveLength(2);
  });

  it('validates every bundled catalog record cleanly at ingestion time', () => {
    for (const record of INITIAL_SAFETY_SOURCE_CATALOG) {
      const res = validateSourceRecord(record, refDate);
      expect(res.valid, `${record.id}: ${res.errors.join('; ')}`).toBe(true);
    }
  });

  it('rejects missing fields, invalid calendar dates, future verification dates, and non-HTTPS URLs', () => {
    expect(validateSourceRecord(SOURCE_MISSING_FIELDS, refDate).valid).toBe(false);
    expect(validateSourceRecord(SOURCE_INVALID_DATE, refDate).valid).toBe(false);
    expect(validateSourceRecord(SOURCE_FUTURE_VERIFIED_DATE, refDate).valid).toBe(false);
    expect(validateSourceRecord(SOURCE_INVALID_URL, refDate).valid).toBe(false);
    expect(validateSourceRecord(VALID_UNVERIFIED_SOURCE, refDate).valid).toBe(true);
    expect(validateSourceRecord(SOURCE_UNAVAILABLE_AUTHORITY, refDate).valid).toBe(true);
  });

  it('generates deterministic IDs and prevents duplicates across imports/refreshes', () => {
    const idA = generateRecordId({ title: 'Test Notice', jurisdiction: 'Delhi', effectiveDate: '2026-04-01' });
    const idB = generateRecordId({ title: 'Test Notice', jurisdiction: 'Delhi', effectiveDate: '2026-04-01' });
    expect(idA).toBe(idB);

    expect(isDuplicateSource(VALID_OFFICIAL_SOURCE, [VALID_OFFICIAL_SOURCE])).toBe(true);
    const sameContentDifferentId = { ...VALID_OFFICIAL_SOURCE, id: 'SRC-DIFF-ID' };
    expect(isDuplicateSource(sameContentDifferentId, [VALID_OFFICIAL_SOURCE])).toBe(true);

    const ingestion = ingestSourceRecords(
      [VALID_OFFICIAL_SOURCE, sameContentDifferentId, SOURCE_INVALID_DATE, SOURCE_INVALID_URL],
      [],
      refDate
    );
    expect(ingestion.accepted).toHaveLength(1);
    expect(ingestion.duplicates).toHaveLength(1);
    expect(ingestion.rejected).toHaveLength(2);
  });

  it('distinguishes central, state, district, municipal, and institutional jurisdictions', () => {
    expect(mapJurisdictionToAuthority('Ministry of Education, All India')).toBe('central');
    expect(mapJurisdictionToAuthority('Maharashtra State PWD')).toBe('state');
    expect(mapJurisdictionToAuthority('District Education Officer / BEO')).toBe('district');
    expect(mapJurisdictionToAuthority('Municipal Corporation / Gram Panchayat VWSC')).toBe('municipal');
    expect(mapJurisdictionToAuthority('School Management Committee (SMC)')).toBe('institutional');
  });

  it('enforces configurable volatility freshness intervals and blocks stale/conflicting/unavailable sources from appearing verified', () => {
    const freshCheck = evaluateSourceFreshnessPolicy(VALID_OFFICIAL_SOURCE, refDate);
    expect(freshCheck.canPresentAsCurrentVerified).toBe(true);

    const staleCheck = evaluateSourceFreshnessPolicy(SOURCE_STALE_400_DAYS, refDate);
    expect(staleCheck.isStale).toBe(true);
    expect(staleCheck.canPresentAsCurrentVerified).toBe(false);

    // Custom tighter interval (e.g., 10 days) forces a 17-day-old verified record into stale state
    const tightenedCheck = evaluateSourceFreshnessPolicy(VALID_OFFICIAL_SOURCE, refDate, { statutory_norm: 10 });
    expect(tightenedCheck.isStale).toBe(true);
    expect(tightenedCheck.canPresentAsCurrentVerified).toBe(false);

    const conflictCheck = evaluateSourceFreshnessPolicy(SOURCE_CONFLICTING_RECORD, refDate);
    expect(conflictCheck.canPresentAsCurrentVerified).toBe(false);
    expect(conflictCheck.flags).toContain('CONFLICTING_SOURCE');

    const unavailableCheck = evaluateSourceFreshnessPolicy(SOURCE_UNAVAILABLE_AUTHORITY, refDate);
    expect(unavailableCheck.canPresentAsCurrentVerified).toBe(false);
    expect(unavailableCheck.flags).toContain('UNAVAILABLE_SOURCE');
  });

  it('detects compatibility conflicts on jurisdiction mismatch and stale reviews', () => {
    const compat = checkSourceCompatibility(SOURCE_STALE_400_DAYS, VALID_OFFICIAL_SOURCE);
    expect(compat.compatible).toBe(false);
    expect(compat.warnings.some((w) => w.type === 'jurisdiction_mismatch')).toBe(true);
    expect(compat.warnings.some((w) => w.type === 'stale_source')).toBe(true);
  });

  it('performs deterministic multi-filter search with explainable ranking and tie-breaking', () => {
    const exactId = searchAndFilterSources(INITIAL_SAFETY_SOURCE_CATALOG, {
      query: 'SRC-DL-DOE-INSPECTION',
      referenceDate: refDate,
    });
    expect(exactId.items[0].id).toBe('SRC-DL-DOE-INSPECTION');
    expect(exactId.items[0].rankExplanation.reasons[0]).toContain('Exact record ID');

    const filtered = searchAndFilterSources(INITIAL_SAFETY_SOURCE_CATALOG, {
      stateCode: 'UP',
      category: 'drinkingWater',
      localAuthority: 'BSA',
      referenceDate: refDate,
    });
    expect(filtered.items.map((i) => i.id)).toContain('SRC-UP-BASIC-JANSUNWAI');

    // Run twice to assert deterministic ordering
    const runA = searchAndFilterSources(INITIAL_SAFETY_SOURCE_CATALOG, { query: 'ramps', referenceDate: refDate });
    const runB = searchAndFilterSources(INITIAL_SAFETY_SOURCE_CATALOG, { query: 'ramps', referenceDate: refDate });
    expect(runA.items.map((i) => i.id)).toEqual(runB.items.map((i) => i.id));
  });
});
