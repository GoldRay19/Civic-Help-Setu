import { describe, it, expect } from 'vitest';
import {
  classifyRecordHealth,
  computeParkingRecordDiff,
  createChronologyEntry,
  detectDuplicateEvidenceEntry,
  detectDuplicateRecords,
  evaluateParkingReceiptDiscrepancy,
  evaluateSourceFreshness,
  explainSearchRanking,
  generateDisputeSummary,
  getParkingCatalog,
  groupRecordsByRuleTier,
  importTariffBatch,
  isValidHttpsUrl,
  isValidIsoDate,
  mapIssueToAuthorities,
  reconcileReceiptAgainstSchedule,
  redactSensitiveText,
  resolveRuleTier,
  scanForSensitiveInput,
  searchParkingRecords,
  validateCorrectionPayload,
  validateCorrectionResolution,
  validateEvidenceMetadata,
  validateParkingRecord,
  validateReviewTransition,
} from './parkingDisputeEngine.js';
import { PARKING_TARIFF_CATALOG } from '../data/parkingTariffCatalog.js';
import {
  PARKING_FIXTURE_CONFLICTING,
  PARKING_FIXTURE_DUPLICATE_BATCH,
  PARKING_FIXTURE_INCOMPLETE_RECORD,
  PARKING_FIXTURE_INVALID_DATES_AND_URL,
  PARKING_FIXTURE_MISSING_FIELDS,
  PARKING_FIXTURE_RECEIPT_DUPLICATES,
  PARKING_FIXTURE_SENSITIVE_TEXT,
  PARKING_FIXTURE_STALE_SOURCE,
  PARKING_FIXTURE_SUPERSEDED,
  PARKING_FIXTURE_UNAVAILABLE_AUTHORITY,
  PARKING_FIXTURE_UNAVAILABLE_RECORD,
} from '../data/parkingTariffFixtures.js';

describe('parkingDisputeEngine — catalog & validation', () => {
  it('validates every record in the bundled authoritative catalog with zero duplicates', () => {
    expect(PARKING_TARIFF_CATALOG.length).toBeGreaterThanOrEqual(10);
    PARKING_TARIFF_CATALOG.forEach((rec) => {
      const res = validateParkingRecord(rec);
      expect(res.errors, rec.id).toEqual([]);
      expect(res.valid, rec.id).toBe(true);
    });
    expect(detectDuplicateRecords(PARKING_TARIFF_CATALOG)).toEqual([]);
  });

  it('rejects missing required fields fixture', () => {
    const res = validateParkingRecord(PARKING_FIXTURE_MISSING_FIELDS);
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes('title:'))).toBe(true);
    expect(res.errors.some((e) => e.includes('issuingAuthority:'))).toBe(true);
    expect(res.errors.some((e) => e.includes('source.url:'))).toBe(true);
    expect(res.errors.some((e) => e.includes('source.lastVerifiedDate:'))).toBe(true);
  });

  it('rejects invalid dates, javascript URLs, bad enumerations, and negative tariffs', () => {
    const res = validateParkingRecord(PARKING_FIXTURE_INVALID_DATES_AND_URL);
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes('authorityLevel:'))).toBe(true);
    expect(res.errors.some((e) => e.includes('category:'))).toBe(true);
    expect(res.errors.some((e) => e.includes('source.url:'))).toBe(true);
    expect(res.errors.some((e) => e.includes('source.publicationDate:'))).toBe(true);
    expect(res.errors.some((e) => e.includes('source.lastVerifiedDate:'))).toBe(true);
    expect(res.errors.some((e) => e.includes('hourlyRateInr:'))).toBe(true);
    expect(res.errors.some((e) => e.includes('grievanceDestinations[0].url:'))).toBe(true);
  });

  it('validates ISO dates strictly and blocks impossible calendar dates', () => {
    expect(isValidIsoDate('2026-12-24')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('24-12-2026')).toBe(false);
  });

  it('validates HTTPS URLs strictly and rejects embedded credentials or control chars', () => {
    expect(isValidHttpsUrl('https://ndmc.gov.in')).toBe(true);
    expect(isValidHttpsUrl('http://ndmc.gov.in')).toBe(false);
    expect(isValidHttpsUrl('https://user:pass@ndmc.gov.in')).toBe(false);
    expect(isValidHttpsUrl('javascript:alert(1)')).toBe(false);
  });

  it('prevents duplicate record identifiers during imports and refreshes', () => {
    const batch = importTariffBatch(
      [...PARKING_FIXTURE_DUPLICATE_BATCH, PARKING_FIXTURE_MISSING_FIELDS],
      PARKING_TARIFF_CATALOG
    );
    expect(batch.summary).toEqual({
      total: 4,
      acceptedCount: 2,
      rejectedCount: 1,
      duplicateCount: 1,
    });
    expect(batch.duplicates[0].id).toBe('PRK-DEL-DUP-001');
  });
});

describe('parkingDisputeEngine — freshness & stale gating', () => {
  it('marks stale dynamic tariff records and blocks them from current verified status', () => {
    const freshness = evaluateSourceFreshness(PARKING_FIXTURE_STALE_SOURCE, {
      referenceDate: new Date('2026-12-24T00:00:00Z'),
    });
    expect(freshness.isStale).toBe(true);
    expect(freshness.status).toBe('stale');
    expect(freshness.canPresentAsCurrentVerified).toBe(false);
  });

  it('supports configurable freshness intervals', () => {
    const ndmc = PARKING_TARIFF_CATALOG.find((r) => r.id === 'PRK-DEL-NDMC-001');
    const fresh = evaluateSourceFreshness(ndmc, {
      referenceDate: new Date('2027-01-10T00:00:00Z'),
      customIntervals: { dynamic_tariff: 30 },
    });
    expect(fresh.isStale).toBe(false);
    expect(fresh.canPresentAsCurrentVerified).toBe(true);

    const stale = evaluateSourceFreshness(ndmc, {
      referenceDate: new Date('2027-01-10T00:00:00Z'),
      customIntervals: { dynamic_tariff: 7 },
    });
    expect(stale.isStale).toBe(true);
    expect(stale.canPresentAsCurrentVerified).toBe(false);
  });

  it('flags future verification dates as stale/unverified', () => {
    const futureRec = {
      ...PARKING_FIXTURE_STALE_SOURCE,
      source: { ...PARKING_FIXTURE_STALE_SOURCE.source, lastVerifiedDate: '2029-01-01' },
    };
    const res = evaluateSourceFreshness(futureRec, { referenceDate: new Date('2026-12-24T00:00:00Z') });
    expect(res.status).toBe('future_date');
    expect(res.canPresentAsCurrentVerified).toBe(false);
  });
});

describe('parkingDisputeEngine — authority mapping & discrepancy checks', () => {
  it('maps NDMC overcharge complaints across municipal, operator, central, and district tiers', () => {
    const mapped = mapIssueToAuthorities('overcharge_above_posted', { state: 'Delhi', municipality: 'NDMC' });
    const levels = mapped.steps.map((s) => s.level);
    expect(levels).toContain('municipal');
    expect(levels).toContain('institutional');
    expect(levels).toContain('central');
    expect(levels).toContain('district');
  });

  it('maps unavailable municipalities cleanly without inventing a fake portal', () => {
    const mapped = mapIssueToAuthorities('unposted_rate_board', {
      state: PARKING_FIXTURE_UNAVAILABLE_AUTHORITY.jurisdiction.state,
      municipality: PARKING_FIXTURE_UNAVAILABLE_AUTHORITY.jurisdiction.municipality,
    });
    expect(mapped.steps[0].recordId).toBeNull();
    expect(mapped.steps[0].authority).toContain('verify official portal');
  });

  it('computes neutral discrepancy observation for valid fresh NDMC base rate', () => {
    const ndmc = PARKING_TARIFF_CATALOG.find((r) => r.id === 'PRK-DEL-NDMC-001');
    const res = evaluateParkingReceiptDiscrepancy(
      { amountPaidInr: 80, durationHours: 2, vehicleType: 'four_wheeler', receiptMode: 'digital_qr_or_app' },
      ndmc,
      { referenceDate: new Date('2026-12-25T00:00:00Z') }
    );
    expect(res.status).toBe('reported_above_reference');
    expect(res.expectedAmountInr).toBe(40);
    expect(res.differenceInr).toBe(40);
    expect(res.isReportedObservationOnly).toBe(true);
    expect(res.label).toContain('observation only');
  });

  it('applies daily cap on NDMC base surface parking', () => {
    const ndmc = PARKING_TARIFF_CATALOG.find((r) => r.id === 'PRK-DEL-NDMC-001');
    const res = evaluateParkingReceiptDiscrepancy(
      { amountPaidInr: 100, durationHours: 8, vehicleType: 'four_wheeler' },
      ndmc,
      { referenceDate: new Date('2026-12-25T00:00:00Z') }
    );
    expect(res.expectedAmountInr).toBe(100);
    expect(res.status).toBe('matches_reference');
  });

  it('refuses confident comparison when source is stale, conflicting, or GRAP surge is active', () => {
    const staleRes = evaluateParkingReceiptDiscrepancy(
      { amountPaidInr: 100, durationHours: 2, vehicleType: 'four_wheeler' },
      PARKING_FIXTURE_STALE_SOURCE,
      { referenceDate: new Date('2026-12-25T00:00:00Z') }
    );
    expect(staleRes.status).toBe('unverified_no_rate');
    expect(staleRes.warnings.some((w) => w.includes('stale'))).toBe(true);

    const conflictRes = evaluateParkingReceiptDiscrepancy(
      { amountPaidInr: 100, durationHours: 2, vehicleType: 'four_wheeler' },
      PARKING_FIXTURE_CONFLICTING,
      { referenceDate: new Date('2026-12-25T00:00:00Z') }
    );
    expect(conflictRes.status).toBe('unverified_no_rate');
    expect(conflictRes.warnings.some((w) => w.includes('conflicting'))).toBe(true);

    const ndmc = PARKING_TARIFF_CATALOG.find((r) => r.id === 'PRK-DEL-NDMC-001');
    const grapRes = evaluateParkingReceiptDiscrepancy(
      { amountPaidInr: 80, durationHours: 2, vehicleType: 'four_wheeler', grapActiveConfirmed: true },
      ndmc,
      { referenceDate: new Date('2026-12-25T00:00:00Z') }
    );
    expect(grapRes.status).toBe('unverified_no_rate');
    expect(grapRes.warnings.some((w) => w.includes('GRAP'))).toBe(true);
  });

  it('falls back to user-entered posted rate when lot tariff is variable_by_lot', () => {
    const mcd = PARKING_TARIFF_CATALOG.find((r) => r.id === 'PRK-DEL-MCD-001');
    const res = evaluateParkingReceiptDiscrepancy(
      { amountPaidInr: 60, durationHours: 1.5, postedHourlyRateInr: 20, vehicleType: 'four_wheeler' },
      mcd,
      { referenceDate: new Date('2026-12-25T00:00:00Z') }
    );
    expect(res.comparisonBasis).toBe('user_entered_posted_board');
    expect(res.expectedAmountInr).toBe(40);
    expect(res.differenceInr).toBe(20);
  });

  it('rejects negative amounts and invalid durations cleanly', () => {
    expect(evaluateParkingReceiptDiscrepancy({ amountPaidInr: -5, durationHours: 2 }).status).toBe('invalid_input');
    expect(evaluateParkingReceiptDiscrepancy({ amountPaidInr: 50, durationHours: 0 }).status).toBe('invalid_input');
  });
});

describe('parkingDisputeEngine — search, PII scanning, summary & payloads', () => {
  it('searches by record ID, authority, city, and phrase with match explanations', () => {
    const catalog = getParkingCatalog({ referenceDate: new Date('2026-12-25T00:00:00Z') });
    const byId = searchParkingRecords(catalog, { query: 'PRK-IN-NCH-001' });
    expect(byId[0].record.id).toBe('PRK-IN-NCH-001');
    expect(byId[0].matchExplanation).toContain('Record ID');
    expect(byId[0].matchExplanation).toContain('does not establish eligibility');

    const filtered = searchParkingRecords(catalog, {
      authorityLevel: 'municipal',
      state: 'Delhi',
      sortBy: 'id_asc',
    });
    expect(filtered.map((x) => x.record.id)).toEqual(['PRK-DEL-MCD-001', 'PRK-DEL-NDMC-001']);
  });

  it('excludes retired records by default', () => {
    const catalog = getParkingCatalog({
      reviewOverlay: { 'PRK-DEL-NDMC-001': { state: 'retired', revision: 1 } },
      referenceDate: new Date('2026-12-25T00:00:00Z'),
    });
    const res = searchParkingRecords(catalog, { query: 'NDMC' });
    expect(res).toHaveLength(0);
    const withRetired = searchParkingRecords(catalog, { query: 'NDMC', includeRetired: true });
    expect(withRetired).toHaveLength(1);
  });

  it('blocks credentials/PII and warns on vehicle plates', () => {
    const bad = scanForSensitiveInput('Call 9876543210, OTP: 123456, Aadhaar 2345 6789 0123, mail a@b.com, Flat 12A');
    expect(bad.ok).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(4);

    const plateOnly = scanForSensitiveInput('Observed near gate with plate DL01AB1234');
    expect(plateOnly.ok).toBe(true);
    expect(plateOnly.warnings.length).toBe(1);
  });

  it('generates neutral draft summary preserving source context and review gate', () => {
    const catalog = getParkingCatalog({ referenceDate: new Date('2026-12-25T00:00:00Z') });
    const authorities = mapIssueToAuthorities('overcharge_above_posted', { state: 'Delhi', municipality: 'NDMC' });
    const summary = generateDisputeSummary({
      issueType: 'overcharge_above_posted',
      incidentDate: '2026-12-20',
      locationLabel: 'Outer Circle Block B',
      municipality: 'NDMC',
      state: 'Delhi',
      durationHours: '2',
      amountPaidInr: '80',
      evidenceItems: [{ name: 'receipt.jpg', mimeType: 'image/jpeg', sizeLabel: '120 KB', metadataStripped: true }],
      authorities,
      catalogRecords: catalog,
    });
    expect(summary.requiresUserReview).toBe(true);
    expect(summary.isSubmitted).toBe(false);
    expect(summary.text).toContain('DRAFT — NOT SUBMITTED');
    expect(summary.text).toContain('PRK-DEL-NDMC-001');
    expect(summary.text).toContain('https://ndmc.gov.in');
    expect(summary.text).toContain('metadata stripped: yes');
  });

  it('validates correction and review payloads strictly', () => {
    expect(validateCorrectionPayload({
      recordId: 'PRK-DEL-NDMC-001',
      reason: 'outdated_tariff_rate',
      details: 'Official notice on portal shows revised seasonal slab.',
      officialSourceUrl: 'https://ndmc.gov.in',
    }).valid).toBe(true);

    expect(validateCorrectionPayload({
      recordId: 'PRK-DEL-NDMC-001',
      reason: 'outdated_tariff_rate',
      details: 'Call me at 9876543210 for details.',
      extraRole: 'admin',
    }).valid).toBe(false);

    expect(validateReviewTransition({
      recordId: 'PRK-DEL-NDMC-001',
      action: 'retire',
      revision: 0,
      reason: 'Superseded by verified replacement notice.',
    }).valid).toBe(true);

    expect(validateReviewTransition({
      recordId: 'PRK-DEL-NDMC-001',
      action: 'delete',
      revision: -1,
      reason: 'no',
    }).valid).toBe(false);
  });

  it('validates evidence file metadata', () => {
    expect(validateEvidenceMetadata({ name: 'slip.jpg', type: 'image/jpeg', size: 2048 }).valid).toBe(true);
    expect(validateEvidenceMetadata({ name: 'script.svg', type: 'image/svg+xml', size: 512 }).valid).toBe(false);
    expect(validateEvidenceMetadata({ name: 'huge.pdf', type: 'application/pdf', size: 6 * 1024 * 1024 }).valid).toBe(false);
  });
});

describe('parkingDisputeEngine — #6107 reconciliation, provenance health, redaction & chronology', () => {
  it('validates sourceVersions and effectiveDate fields and preserves baseline history', () => {
    const ndmc = PARKING_TARIFF_CATALOG.find((r) => r.id === 'PRK-DEL-NDMC-001');
    expect(Array.isArray(ndmc.sourceVersions)).toBe(true);
    expect(ndmc.sourceVersions.length).toBeGreaterThanOrEqual(1);
    expect(Array.isArray(ndmc.amendmentHistory)).toBe(true);
    expect(ndmc.source.effectiveDate).toBeNull();

    const bad = {
      ...ndmc,
      source: { ...ndmc.source, effectiveDate: '2026-02-30' },
      sourceVersions: [{ version: 0, sourceUrl: 'http://insecure.example' }],
    };
    const res = validateParkingRecord(bad);
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes('source.effectiveDate'))).toBe(true);
    expect(res.errors.some((e) => e.includes('sourceVersions[0].version'))).toBe(true);
    expect(res.errors.some((e) => e.includes('sourceVersions[0].sourceUrl'))).toBe(true);
  });

  it('flags superseded, conflicting, incomplete, unavailable, and stale records for review', () => {
    const ref = new Date('2026-12-25T00:00:00Z');
    const sup = classifyRecordHealth(PARKING_FIXTURE_SUPERSEDED, { referenceDate: ref });
    expect(sup.isSuperseded).toBe(true);
    expect(sup.healthFlags).toContain('superseded');
    expect(sup.requiresReview).toBe(true);

    const inc = classifyRecordHealth(PARKING_FIXTURE_INCOMPLETE_RECORD, { referenceDate: ref });
    expect(inc.isIncomplete).toBe(true);
    expect(inc.healthFlags).toContain('incomplete');

    const unav = classifyRecordHealth(PARKING_FIXTURE_UNAVAILABLE_RECORD, { referenceDate: ref });
    expect(unav.isUnavailable).toBe(true);
    expect(unav.healthFlags).toContain('unavailable');

    const conf = classifyRecordHealth(PARKING_FIXTURE_CONFLICTING, { referenceDate: ref });
    expect(conf.isConflicting).toBe(true);

    const stale = classifyRecordHealth(PARKING_FIXTURE_STALE_SOURCE, { referenceDate: ref });
    expect(stale.isStale).toBe(true);
  });

  it('separates National, State, District, Municipal, and Agency-specific rules clearly', () => {
    const groups = groupRecordsByRuleTier(PARKING_TARIFF_CATALOG);
    expect(groups.map((g) => g.tier)).toEqual(['national', 'state', 'district', 'municipal', 'agency']);
    const caqm = PARKING_TARIFF_CATALOG.find((r) => r.id === 'PRK-NCR-CAQM-001');
    expect(resolveRuleTier(caqm)).toBe('agency');
    const byTier = Object.fromEntries(groups.map((g) => [g.tier, g.count]));
    expect(byTier.national).toBeGreaterThanOrEqual(1);
    expect(byTier.state).toBeGreaterThanOrEqual(1);
    expect(byTier.district).toBeGreaterThanOrEqual(1);
    expect(byTier.municipal).toBeGreaterThanOrEqual(1);
    expect(byTier.agency).toBeGreaterThanOrEqual(1);
  });

  it('redacts sensitive personal identifiers and credentials cleanly', () => {
    const redacted = redactSensitiveText(PARKING_FIXTURE_SENSITIVE_TEXT);
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('citizen@example.com');
    expect(redacted).not.toContain('2345 6789 0123');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('4111 2222 3333 4444');
    expect(redacted).not.toContain('654321');
    expect(redacted).not.toContain('DL01AB1234');
    expect(redacted).toContain('[REDACTED_PHONE]');
    expect(redacted).toContain('[REDACTED_EMAIL]');
    expect(redacted).toContain('[REDACTED_ID]');
    expect(redacted).toContain('[REDACTED_PAN]');
    expect(redacted).toContain('[REDACTED_CARD]');
    expect(redacted).toContain('[REDACTED_CREDENTIAL]');
    expect(redacted).toContain('[REDACTED_VEHICLE_PLATE]');
  });

  it('detects duplicate evidence chronology entries and stamps user-entered origin', () => {
    const dupCheck = detectDuplicateEvidenceEntry(
      PARKING_FIXTURE_RECEIPT_DUPLICATES[1],
      [PARKING_FIXTURE_RECEIPT_DUPLICATES[0]]
    );
    expect(dupCheck.isDuplicate).toBe(true);
    expect(dupCheck.duplicateOfId).toBe('chr-1');

    const added = createChronologyEntry(
      {
        eventDate: '2026-12-20',
        eventType: 'receipt_recorded',
        amountInr: 80,
        lotLandmark: 'Outer Circle Block B',
        receiptRef: 'RCP-001',
        summary: 'Paid ₹80, contact 9876543210 if needed.',
      },
      []
    );
    expect(added.ok).toBe(true);
    expect(added.redacted).toBe(true);
    expect(added.entry.origin).toBe('user_entered');
    expect(added.entry.verifiedByAuthority).toBe(false);
    expect(added.entry.summary).not.toContain('9876543210');

    const rejectedDup = createChronologyEntry(
      {
        eventDate: '2026-12-20',
        eventType: 'receipt_recorded',
        amountInr: 80,
        lotLandmark: 'outer circle block b',
        receiptRef: 'rcp-001',
        summary: 'Duplicate slip entry attempt.',
      },
      [added.entry]
    );
    expect(rejectedDup.ok).toBe(false);
    expect(rejectedDup.isDuplicate).toBe(true);
  });

  it('reconciles receipt against schedule with jurisdiction boundary and health checks', () => {
    const ndmc = PARKING_TARIFF_CATALOG.find((r) => r.id === 'PRK-DEL-NDMC-001');
    const ref = new Date('2026-12-25T00:00:00Z');

    const matched = reconcileReceiptAgainstSchedule(
      {
        incidentDate: '2026-12-20',
        state: 'Delhi',
        municipality: 'NDMC',
        locationLabel: 'Outer Circle Block B',
        vehicleType: 'four_wheeler',
        receiptMode: 'digital_qr_or_app',
        durationHours: 2,
        amountPaidInr: 80,
      },
      ndmc,
      { referenceDate: ref }
    );
    expect(matched.overallStatus).toBe('discrepancy_observed');
    expect(matched.rows.find((r) => r.id === 'jurisdiction').status).toBe('matched');
    expect(matched.rows.find((r) => r.id === 'fee-comparison').status).toBe('mismatch');
    expect(matched.requiredPresent).toBe(4);

    const wrongJurisdiction = reconcileReceiptAgainstSchedule(
      {
        incidentDate: '2026-12-20',
        state: 'Maharashtra',
        municipality: 'BMC',
        vehicleType: 'four_wheeler',
        durationHours: 2,
        amountPaidInr: 40,
      },
      ndmc,
      { referenceDate: ref }
    );
    expect(wrongJurisdiction.rows.find((r) => r.id === 'jurisdiction').status).toBe('mismatch');

    const supersededCheck = reconcileReceiptAgainstSchedule(
      {
        incidentDate: '2026-12-20',
        state: 'Delhi',
        municipality: 'SampleULB',
        vehicleType: 'four_wheeler',
        durationHours: 2,
        amountPaidInr: 80,
      },
      PARKING_FIXTURE_SUPERSEDED,
      { referenceDate: ref }
    );
    expect(supersededCheck.rows.find((r) => r.id === 'source-health').status).toBe('needs_review');
    expect(supersededCheck.comparison.status).toBe('unverified_no_rate');
  });

  it('includes checklist, reconciliation, and redacted user-entered chronology in summary', () => {
    const catalog = getParkingCatalog({ referenceDate: new Date('2026-12-25T00:00:00Z') });
    const ndmc = catalog.find((r) => r.id === 'PRK-DEL-NDMC-001');
    const reconciliation = reconcileReceiptAgainstSchedule(
      { state: 'Delhi', municipality: 'NDMC', incidentDate: '2026-12-20', locationLabel: 'Block B', durationHours: 2, amountPaidInr: 80, vehicleType: 'four_wheeler' },
      ndmc,
      { referenceDate: new Date('2026-12-25T00:00:00Z') }
    );
    const summary = generateDisputeSummary({
      issueType: 'overcharge_above_posted',
      incidentDate: '2026-12-20',
      locationLabel: 'Block B',
      municipality: 'NDMC',
      state: 'Delhi',
      durationHours: '2',
      amountPaidInr: '80',
      comparison: reconciliation.comparison,
      reconciliation,
      checklistChecked: { 'ev-receipt-copy': true },
      chronologyItems: [{ eventDate: '2026-12-20', summary: 'Receipt taken, phone 9876543210', amountInr: 80 }],
      catalogRecords: catalog,
    });
    expect(summary.text).toContain('Line-by-Line Schedule Reconciliation');
    expect(summary.text).toContain('Required vs Optional Evidence Checklist');
    expect(summary.text).toContain('[x] (REQUIRED) Receipt copy');
    expect(summary.text).toContain('[USER-ENTERED — NOT OFFICIAL STATUS]');
    expect(summary.text).not.toContain('9876543210');
    expect(summary.text).toContain('[REDACTED_PHONE]');
  });
});

describe('parkingDisputeEngine — #4298 ranking explanation, 5-tier breakdown, appeals & diffs', () => {
  it('explains deterministic search ranking fields and searches helpline numbers cleanly', () => {
    expect(explainSearchRanking('relevance')).toContain('Record ID (6)');
    expect(explainSearchRanking('relevance')).toContain('Last Verified Date');
    expect(explainSearchRanking('authority_asc')).toContain('Issuing Authority');
    expect(explainSearchRanking('verified_desc')).toContain('Last Verified Date');
    expect(explainSearchRanking('id_asc')).toContain('Record ID');

    const catalog = getParkingCatalog({ referenceDate: new Date('2026-12-25T00:00:00Z') });
    const helplineHit = searchParkingRecords(catalog, { query: '1800-11-4000' });
    expect(helplineHit.some((h) => h.record.id === 'PRK-IN-NCH-001')).toBe(true);
  });

  it('distinguishes all 5 authority tiers in mapIssueToAuthorities without inventing unlisted portals', () => {
    const delhi = mapIssueToAuthorities('overcharge_above_posted', { state: 'Delhi', municipality: 'NDMC' });
    expect(delhi.tierResponsibilities.map((t) => t.level)).toEqual([
      'municipal',
      'institutional',
      'state',
      'district',
      'central',
    ]);
    expect(delhi.tierResponsibilities.find((t) => t.level === 'state').recordId).toBe('PRK-DEL-TRN-001');

    const unlisted = mapIssueToAuthorities('overcharge_above_posted', { state: 'Assam', municipality: 'Tezpur ULB' });
    expect(unlisted.tierResponsibilities).toHaveLength(5);
    expect(unlisted.tierResponsibilities.find((t) => t.level === 'state').status).toBe('unverified_state_portal');
    expect(unlisted.tierResponsibilities.find((t) => t.level === 'municipal').status).toBe('unlisted_verify_portal');
  });

  it('validates classification appeals, maintainer correction decisions, and field diffs', () => {
    expect(
      validateCorrectionPayload({
        submissionKind: 'classification_appeal',
        appealTarget: 'authority_mapping',
        recordId: 'CASE-CLASSIFICATION',
        reason: 'wrong_authority_mapping',
        details: 'This lot is inside a central university campus rather than a municipal road.',
      }).valid
    ).toBe(true);

    expect(
      validateCorrectionPayload({
        submissionKind: 'classification_appeal',
        appealTarget: 'unknown_target',
        recordId: 'CASE-CLASSIFICATION',
        reason: 'wrong_authority_mapping',
        details: 'Invalid appeal target check.',
      }).valid
    ).toBe(false);

    expect(
      validateCorrectionResolution({
        receiptCode: 'PRK-COR-1A2B-3C4D',
        resolution: 'resolve',
        resolutionReason: 'Verified revised municipal circular and updated catalog mapping.',
      }).valid
    ).toBe(true);

    expect(
      validateCorrectionResolution({
        receiptCode: 'bad-code',
        resolution: 'delete',
        resolutionReason: 'no',
      }).valid
    ).toBe(false);

    const diff = computeParkingRecordDiff(
      { state: 'approved', revision: 0, lastReason: null, lastReviewedBy: null },
      { state: 'needs_correction', revision: 1, lastReason: 'Circular amended', lastReviewedBy: 'adm-1' }
    );
    expect(diff).toEqual([
      { field: 'state', before: 'approved', after: 'needs_correction' },
      { field: 'revision', before: 0, after: 1 },
      { field: 'lastReason', before: null, after: 'Circular amended' },
      { field: 'lastReviewedBy', before: null, after: 'adm-1' },
    ]);
  });
});
