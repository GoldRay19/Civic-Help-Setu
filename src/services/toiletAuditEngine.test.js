import { describe, it, expect } from 'vitest';
import { TOILET_AUDIT_CATALOG } from '../data/toiletAuditCatalog.js';
import { SEED_PUBLIC_TOILETS } from '../data/publicToilets.js';
import {
  FIXTURE_CONFLICTING_RECORD,
  FIXTURE_DUPLICATE_ID,
  FIXTURE_FUTURE_VERIFIED_DATE,
  FIXTURE_INVALID_CALENDAR_DATE,
  FIXTURE_INVALID_URL_AND_JURISDICTION,
  FIXTURE_MISSING_FIELDS,
  FIXTURE_NEAR_DUPLICATE_FACILITY,
  FIXTURE_PII_PAYLOADS,
  FIXTURE_PUB_AFTER_VERIFIED,
  FIXTURE_STALE_RECORD,
  FIXTURE_UNAVAILABLE_AUTHORITY_QUERY,
  FIXTURE_VALID_RECORD,
} from '../data/toiletAuditFixtures.js';
import {
  AUDIT_DIMENSIONS,
  FRESHNESS_TIERS,
  REVIEW_ACTIONS,
  SORT_OPTIONS,
  VERIFICATION_STATUS,
} from '../constants/toiletAuditSchema.js';
import {
  applyReviewOverlay,
  buildEditableSummary,
  deduplicateAndImportBatch,
  detectSensitiveContent,
  evaluateFreshness,
  migrateV1ToV2Candidate,
  parseStrictIsoDate,
  projectPublicRecord,
  resolveAuthorityMapping,
  searchAndFilterRecords,
  validateCorrectionRequest,
  validateRecord,
  validateReviewAction,
} from './toiletAuditEngine.js';

const NOW = new Date('2026-12-24T12:00:00.000Z');

describe('toiletAuditEngine (#4317)', () => {
  it('validates every catalog record cleanly with unique stable IDs and zero PII', () => {
    const ids = new Set();
    expect(TOILET_AUDIT_CATALOG.length).toBeGreaterThanOrEqual(10);
    for (const rec of TOILET_AUDIT_CATALOG) {
      expect(ids.has(rec.id), `duplicate ID ${rec.id}`).toBe(false);
      ids.add(rec.id);
      const res = validateRecord(rec, { now: NOW });
      expect(res.errors, `record ${rec.id} failed validation`).toEqual([]);
      expect(res.valid).toBe(true);
    }
  });

  it('parses strict calendar dates and rejects invalid, future, or inverted dates', () => {
    expect(parseStrictIsoDate('2026-12-24')).not.toBeNull();
    expect(parseStrictIsoDate('2026-02-30')).toBeNull();
    expect(parseStrictIsoDate('2026-13-45')).toBeNull();
    expect(parseStrictIsoDate('24-12-2026')).toBeNull();

    expect(validateRecord(FIXTURE_VALID_RECORD, { now: NOW }).valid).toBe(true);
    expect(validateRecord(FIXTURE_MISSING_FIELDS, { now: NOW }).valid).toBe(false);
    expect(validateRecord(FIXTURE_INVALID_CALENDAR_DATE, { now: NOW }).valid).toBe(false);
    expect(validateRecord(FIXTURE_FUTURE_VERIFIED_DATE, { now: NOW }).valid).toBe(false);
    expect(validateRecord(FIXTURE_PUB_AFTER_VERIFIED, { now: NOW }).valid).toBe(false);
    expect(validateRecord(FIXTURE_INVALID_URL_AND_JURISDICTION, { now: NOW }).valid).toBe(false);
  });

  it('detects prohibited PII across all sensitive fixture payloads', () => {
    for (const sample of FIXTURE_PII_PAYLOADS) {
      expect(detectSensitiveContent(sample).length, sample).toBeGreaterThan(0);
    }
    expect(detectSensitiveContent('Tap in accessible stall had low water pressure at 10:15 AM.')).toEqual([]);
  });

  it('blocks stale, future-dated, conflicting, and unverified records from current verified facts', () => {
    const staleEval = evaluateFreshness(FIXTURE_STALE_RECORD, { now: NOW });
    expect(staleEval.isStale).toBe(true);
    expect(staleEval.canPresentAsCurrentVerified).toBe(false);

    const conflictEval = evaluateFreshness(FIXTURE_CONFLICTING_RECORD, { now: NOW });
    expect(conflictEval.canPresentAsCurrentVerified).toBe(false);

    const futureEval = evaluateFreshness(FIXTURE_FUTURE_VERIFIED_DATE, { now: NOW });
    expect(futureEval.isFutureDated).toBe(true);
    expect(futureEval.canPresentAsCurrentVerified).toBe(false);

    // Configurable volatility threshold override
    const tightened = evaluateFreshness(FIXTURE_VALID_RECORD, {
      now: NOW,
      intervalsDays: { [FRESHNESS_TIERS.MUNICIPAL_DIRECTORY]: 5 },
    });
    expect(tightened.isStale).toBe(true);
    expect(tightened.canPresentAsCurrentVerified).toBe(false);
  });

  it('strips private internal fields when projecting public records', () => {
    const projected = projectPublicRecord({
      ...FIXTURE_VALID_RECORD,
      privateStaffContacts: 'secret',
      reporterPhone: '9876543210',
      userLocationHistory: [{ lat: 12.9, lng: 77.6 }],
      internalNotes: 'internal only',
      rawBytes: new Uint8Array([1, 2, 3]),
    }, { now: NOW });
    expect(projected.privateStaffContacts).toBeUndefined();
    expect(projected.reporterPhone).toBeUndefined();
    expect(projected.userLocationHistory).toBeUndefined();
    expect(projected.internalNotes).toBeUndefined();
    expect(projected.rawBytes).toBeUndefined();
    expect(projected.freshness).toBeDefined();
  });

  it('prevents duplicate IDs and near-duplicate facilities during import and starts imports unverified', () => {
    const batch = deduplicateAndImportBatch(
      TOILET_AUDIT_CATALOG,
      [
        FIXTURE_VALID_RECORD,
        FIXTURE_DUPLICATE_ID,
        FIXTURE_NEAR_DUPLICATE_FACILITY,
        { ...FIXTURE_VALID_RECORD, id: 'PTA-KA-BBMP-910', linkedFacilityId: 'pt-blr-ward150-001', title: 'Distinct Name Same V1 Link' },
        FIXTURE_MISSING_FIELDS,
      ],
      { now: NOW },
    );
    expect(batch.accepted).toHaveLength(1);
    expect(batch.accepted[0].id).toBe(FIXTURE_VALID_RECORD.id);
    expect(batch.accepted[0].verificationStatus).toBe(VERIFICATION_STATUS.NEEDS_VERIFICATION);

    const reasons = new Map(batch.rejected.map((item) => [item.id, item.reason]));
    expect(reasons.get(FIXTURE_DUPLICATE_ID.id)).toBe('duplicate_id');
    expect(reasons.get(FIXTURE_NEAR_DUPLICATE_FACILITY.id)).toBe('near_duplicate_facility');
    expect(reasons.get('PTA-KA-BBMP-910')).toBe('duplicate_linked_facility');
    expect(reasons.get(FIXTURE_MISSING_FIELDS.id)).toBe('validation_failed');
  });

  it('migrates v1 seed facilities to valid v2 candidates flagged needs_verification', () => {
    for (const v1 of SEED_PUBLIC_TOILETS) {
      const candidate = migrateV1ToV2Candidate(v1);
      expect(candidate.linkedFacilityId).toBe(v1.id);
      expect(candidate.verificationStatus).toBe(VERIFICATION_STATUS.NEEDS_VERIFICATION);
      expect(validateRecord(candidate, { now: NOW }).valid, `${v1.id} migration`).toBe(true);
    }
  });

  it('maps workflow steps across all five authority levels and highlights active dimension', () => {
    const mapped = resolveAuthorityMapping(AUDIT_DIMENSIONS.ACCESSIBILITY);
    expect(mapped.length).toBe(6);
    const levels = new Set(mapped.map((s) => s.level));
    expect(levels.has('central')).toBe(true);
    expect(levels.has('state')).toBe(true);
    expect(levels.has('district')).toBe(true);
    expect(levels.has('municipal')).toBe(true);
    expect(levels.has('institutional')).toBe(true);
    expect(mapped.some((s) => s.highlighted)).toBe(true);
  });

  it('supports combined search/filters, predictable sorting, match explanation, and unavailable authority', () => {
    const catalog = applyReviewOverlay({ records: TOILET_AUDIT_CATALOG, now: NOW });

    const byId = searchAndFilterRecords(catalog, { query: 'PTA-IN-MOHUA-001' });
    expect(byId[0].record.id).toBe('PTA-IN-MOHUA-001');
    expect(byId[0].matchedFields).toContain('exact record ID');
    expect(byId[0].matchDisclaimer).toContain('does not confirm');

    const currentOnly = searchAndFilterRecords(catalog, { freshnessFilter: 'current_verified' });
    expect(currentOnly.some((r) => r.record.id === 'PTA-MH-BMC-001')).toBe(false);
    expect(currentOnly.some((r) => r.record.id === 'PTA-KA-BBMP-001')).toBe(false);

    const staleOnly = searchAndFilterRecords(catalog, { freshnessFilter: 'flagged_stale' });
    expect(staleOnly.some((r) => r.record.id === 'PTA-MH-BMC-001')).toBe(true);

    const unavailable = searchAndFilterRecords(catalog, {
      query: FIXTURE_UNAVAILABLE_AUTHORITY_QUERY.query,
    });
    expect(unavailable).toHaveLength(0);

    const byIdAsc = searchAndFilterRecords(catalog, { sortBy: SORT_OPTIONS.ID_ASC });
    for (let i = 1; i < byIdAsc.length; i += 1) {
      expect(byIdAsc[i - 1].record.id.localeCompare(byIdAsc[i].record.id)).toBeLessThanOrEqual(0);
    }

    const byTitleAsc = searchAndFilterRecords(catalog, { sortBy: SORT_OPTIONS.TITLE_ASC });
    expect(byTitleAsc.length).toBe(catalog.length);
  });

  it('validates zero-PII corrections, review transitions, injected clock, and editable summary', () => {
    expect(validateCorrectionRequest({
      recordId: 'PTA-KA-BBMP-001',
      reasonCode: 'conflicting_official_circular',
      summary: 'Portal notice shows updated municipal complaint destination link.',
      referenceUrl: 'https://bbmp.gov.in/',
    }).valid).toBe(true);

    expect(validateCorrectionRequest({
      recordId: 'PTA-KA-BBMP-001',
      reasonCode: 'stale_source_url',
      summary: 'Call 9876543210 for updated portal details please.',
    }).valid).toBe(false);

    expect(validateCorrectionRequest({
      recordId: 'PTA-KA-BBMP-001',
      reasonCode: 'stale_source_url',
      summary: 'Valid factual summary text here',
      website_trap: 'spam',
    }).valid).toBe(false);

    expect(validateCorrectionRequest({
      recordId: 'PTA-DOES-NOT-EXIST-999',
      reasonCode: 'stale_source_url',
      summary: 'Valid factual summary text here',
    }).valid).toBe(false);

    expect(validateReviewAction({
      currentStatus: VERIFICATION_STATUS.VERIFIED,
      action: REVIEW_ACTIONS.APPROVE,
      reason: 'Cannot re-approve an already verified record.',
      now: NOW,
    }).valid).toBe(false);

    expect(validateReviewAction({
      currentStatus: VERIFICATION_STATUS.CONFLICTING,
      action: REVIEW_ACTIONS.APPROVE,
      reason: 'Confirmed active portal URL directly on official circular.',
      lastVerifiedDate: '2026-12-20',
      now: NOW,
    }).nextStatus).toBe(VERIFICATION_STATUS.VERIFIED);

    expect(validateReviewAction({
      currentStatus: VERIFICATION_STATUS.CONFLICTING,
      action: REVIEW_ACTIONS.APPROVE,
      reason: 'Testing injected clock future-date rejection.',
      lastVerifiedDate: '2026-12-25',
      now: NOW,
    }).valid).toBe(false);

    expect(validateReviewAction({
      currentStatus: VERIFICATION_STATUS.RETIRED,
      action: REVIEW_ACTIONS.REOPEN,
      reason: 'Facility reopened after renovation work completed.',
      now: NOW,
    }).nextStatus).toBe(VERIFICATION_STATUS.NEEDS_VERIFICATION);

    const catalog = applyReviewOverlay({ records: TOILET_AUDIT_CATALOG, now: NOW });
    const summary = buildEditableSummary({
      record: catalog.find((r) => r.id === 'PTA-IN-MOHUA-001'),
      issueCategory: AUDIT_DIMENSIONS.WATER,
      observationDate: '2026-12-24',
      checkedItems: ['chk-water-running'],
      observationNotes: 'Tap in stall 1 had low pressure at 10:00 AM.',
      evidenceInventory: [{
        sanitizedName: 'sanitized-evidence.jpg',
        mimeType: 'image/jpeg',
        byteLength: 2048,
        metadataNotice: 'EXIF stripped locally.',
      }],
      now: NOW,
    });
    expect(summary).toContain('NOT been submitted');
    expect(summary).toContain('PTA-IN-MOHUA-001');
    expect(summary).toContain('https://sbmurban.org/');
    expect(summary).toContain('sanitized-evidence.jpg');
    expect(summary).toContain('Water & handwashing');
  });
});
