import { describe, expect, it } from 'vitest';
import { PDS_EPOS_SOURCE_CATALOG } from '../data/pdsEposSourceCatalog.js';
import { PDS_EPOS_EDGE_FIXTURES } from '../data/pdsEposSourceFixtures.js';
import {
  evaluateRationDiscrepancy,
  evaluateSourceFreshness,
  generateCaseSummary,
  getPdsEposCatalog,
  importPdsEposSourceBatch,
  mapCaseToAuthorities,
  scanForSensitiveInput,
  searchPdsEposRecords,
  validateCorrectionPayload,
  validateEvidenceMetadata,
  validatePdsEposRecord,
  validateReviewTransition,
} from './pdsEposCaseEngine.js';
import { DEFAULT_CHECKLIST_TEMPLATE } from '../constants/pdsEposCase.js';

describe('pdsEposCaseEngine', () => {
  const REF_DATE = new Date('2026-12-25T12:00:00Z');

  it('validates every record in the bundled catalog with unique stable IDs', () => {
    const ids = new Set();
    for (const record of PDS_EPOS_SOURCE_CATALOG) {
      const result = validatePdsEposRecord(record);
      expect(result.errors, `Record ${record.id}`).toEqual([]);
      expect(result.valid).toBe(true);
      expect(ids.has(record.id)).toBe(false);
      ids.add(record.id);
    }
    expect(PDS_EPOS_SOURCE_CATALOG.length).toBeGreaterThanOrEqual(15);
  });

  it('rejects fixtures with missing fields, invalid dates, and unsafe URLs', () => {
    expect(validatePdsEposRecord(PDS_EPOS_EDGE_FIXTURES.missingFields).valid).toBe(false);
    expect(validatePdsEposRecord(PDS_EPOS_EDGE_FIXTURES.invalidDate).valid).toBe(false);
    expect(validatePdsEposRecord(PDS_EPOS_EDGE_FIXTURES.unsafeUrl).valid).toBe(false);
    expect(validatePdsEposRecord(PDS_EPOS_EDGE_FIXTURES.validMinimal).valid).toBe(true);
  });

  it('prevents duplicate record IDs and invalid records during batch import', () => {
    const res = importPdsEposSourceBatch(
      PDS_EPOS_SOURCE_CATALOG,
      [
        ...PDS_EPOS_EDGE_FIXTURES.duplicateBatch,
        PDS_EPOS_EDGE_FIXTURES.missingFields,
      ]
    );
    expect(res.acceptedCount).toBe(1);
    expect(res.rejectedCount).toBe(2);
    expect(res.rejected.map((r) => r.reason)).toEqual(['duplicate_id', 'validation_failed']);
    expect(res.records.length).toBe(PDS_EPOS_SOURCE_CATALOG.length + 1);
  });

  it('evaluates configurable freshness tiers and blocks stale/conflicting/future records as current verified facts', () => {
    const stale = evaluateSourceFreshness(PDS_EPOS_EDGE_FIXTURES.staleSource, REF_DATE);
    expect(stale.isStale).toBe(true);
    expect(stale.freshnessState).toBe('stale');
    expect(stale.canPresentAsCurrentVerified).toBe(false);

    const future = evaluateSourceFreshness(PDS_EPOS_EDGE_FIXTURES.futureVerifiedDate, REF_DATE);
    expect(future.isStale).toBe(true);
    expect(future.freshnessState).toBe('future_date');
    expect(future.canPresentAsCurrentVerified).toBe(false);

    const badDate = evaluateSourceFreshness(PDS_EPOS_EDGE_FIXTURES.invalidDate, REF_DATE);
    expect(badDate.freshnessState).toBe('invalid_date');
    expect(badDate.canPresentAsCurrentVerified).toBe(false);

    const conflict = evaluateSourceFreshness(PDS_EPOS_EDGE_FIXTURES.conflictingRecord, REF_DATE);
    expect(conflict.isStale).toBe(false);
    expect(conflict.canPresentAsCurrentVerified).toBe(false);

    const freshVerified = evaluateSourceFreshness(PDS_EPOS_EDGE_FIXTURES.validMinimal, REF_DATE);
    expect(freshVerified.isStale).toBe(false);
    expect(freshVerified.canPresentAsCurrentVerified).toBe(true);
  });

  it('supports multi-filter search with predictable sorting and match explanations', () => {
    const catalog = getPdsEposCatalog({ referenceDate: REF_DATE });
    const res = searchPdsEposRecords(catalog, {
      query: 'ONORC',
      authorityLevel: 'central',
      sortBy: 'id_asc',
    });
    expect(res.totalCount).toBeGreaterThanOrEqual(1);
    expect(res.items[0].id).toBe('PDS-IN-HELP-007');
    expect(res.activeFilters.length).toBe(2);
    expect(res.items[0].matchExplanation).toContain('Matched on:');
    expect(res.items[0].matchExplanation).toContain('does NOT imply');
  });

  it('maps workflow steps across authority levels and handles unavailable state portals explicitly', () => {
    const catalog = getPdsEposCatalog({ referenceDate: REF_DATE });
    const delhiPort = mapCaseToAuthorities({
      issueType: 'portability_onorc_failure',
      state: 'Delhi',
      portabilityScope: 'inter_state',
      records: catalog,
    });
    expect(delhiPort.hasStateSpecificPortal).toBe(true);
    expect(delhiPort.steps.some((s) => s.authorityLevel === 'institutional')).toBe(true);
    expect(delhiPort.steps.some((s) => s.authorityLevel === 'central')).toBe(true);
    expect(delhiPort.steps.some((s) => s.authorityLevel === 'state')).toBe(true);
    expect(delhiPort.steps.some((s) => s.authorityLevel === 'district')).toBe(true);

    const unlisted = mapCaseToAuthorities({
      issueType: 'quantity_shortfall_or_weighment',
      state: PDS_EPOS_EDGE_FIXTURES.unavailableAuthorityState,
      portabilityScope: 'same_fps',
      records: catalog,
    });
    expect(unlisted.hasStateSpecificPortal).toBe(false);
    expect(unlisted.unavailableNotice).toContain('Lakshadweep');
    expect(unlisted.steps.some((s) => s.authorityLevel === 'municipal')).toBe(true);

    const rti = mapCaseToAuthorities({
      issueType: 'request_epos_or_stock_records',
      state: 'Maharashtra',
      records: catalog,
    });
    expect(rti.steps.some((s) => s.record?.id === 'PDS-IN-RTI-009')).toBe(true);
  });

  it('never routes ration denials to unsupported consumer helpline', () => {
    const catalog = getPdsEposCatalog({ referenceDate: REF_DATE });
    const mapped = mapCaseToAuthorities({
      issueType: 'overcharge_above_applicable_price',
      state: 'Uttar Pradesh',
      records: catalog,
    });
    expect(mapped.steps.some((s) => s.record?.id === 'PDS-IN-NCH-010')).toBe(false);
  });

  it('produces neutral reported observations without asserting legal findings', () => {
    const obs = evaluateRationDiscrepancy({
      issueType: 'biometric_auth_failure',
      cardCategory: 'PHH',
      authFailureMode: 'fingerprint_mismatch',
      fallbackOffered: 'no_fallback_offered',
      receiptIssued: 'no',
      portabilityScope: 'inter_state',
      expectedKg: '20',
      receivedKg: '15',
      expectedAmount: '0',
      chargedAmount: '40',
    });
    expect(obs.classification).toBe('reported_observation');
    expect(obs.deficitKg).toBe(5);
    expect(obs.priceDiff).toBe(40);
    expect(obs.flags.quantityDiscrepancyObserved).toBe(true);
    expect(obs.flags.priceDiscrepancyObserved).toBe(true);
    expect(obs.flags.fallbackGapObserved).toBe(true);
    expect(obs.flags.missingReceiptObserved).toBe(true);
    expect(obs.flags.portabilityCheckRequired).toBe(true);
    expect(obs.caveats.join(' ')).toContain('NOT verified legal findings');
  });

  it('detects sensitive PII patterns and rejects PII in correction payloads', () => {
    const scan = scanForSensitiveInput(PDS_EPOS_EDGE_FIXTURES.piiContaminatedText);
    expect(scan.hasSensitiveData).toBe(true);
    expect(scan.findings.length).toBeGreaterThanOrEqual(4);

    const badCor = validateCorrectionPayload({
      recordId: 'PDS-IN-NFSA-001',
      reason: 'other_factual_error',
      note: 'Call me on 9876543210 about my ration card',
    });
    expect(badCor.valid).toBe(false);

    const goodCor = validateCorrectionPayload({
      recordId: 'PDS-IN-NFSA-001',
      reason: 'broken_or_redirected_url',
      note: 'The state directory link redirects to an expired page path.',
      suggestedUrl: 'https://nfsa.gov.in/',
    });
    expect(goodCor.valid).toBe(true);
  });

  it('enforces maintainer review transition rules including optimistic concurrency and jurisdiction scope', () => {
    const record = PDS_EPOS_SOURCE_CATALOG[0];
    expect(
      validateReviewTransition({
        record,
        action: 'approve',
        reason: 'Verified link',
        isJurisdictionAllowed: false,
      }).status
    ).toBe(403);

    expect(
      validateReviewTransition({
        record,
        currentReview: { revision: 2 },
        action: 'approve',
        reason: 'Verified link',
        expectedRevision: 1,
      }).status
    ).toBe(409);

    expect(
      validateReviewTransition({
        record,
        action: 'retire',
        reason: 'no',
      }).status
    ).toBe(400);

    const ok = validateReviewTransition({
      record,
      currentReview: { revision: 2 },
      action: 'correct',
      reason: 'Portal transitioned URL structure',
      expectedRevision: 2,
    });
    expect(ok.valid).toBe(true);
    expect(ok.nextStatus).toBe('conflicting');
    expect(ok.nextRevision).toBe(3);
  });

  it('validates evidence file metadata and generates summary preserving source context', () => {
    expect(validateEvidenceMetadata({ name: 'malware.exe', type: 'application/octet-stream', size: 100 }).valid).toBe(false);
    expect(validateEvidenceMetadata({ name: 'huge.png', type: 'image/png', size: 10 * 1024 * 1024 }).valid).toBe(false);
    expect(validateEvidenceMetadata({ name: 'slip.jpg', type: 'image/jpeg', size: 2048 }).valid).toBe(true);

    const catalog = getPdsEposCatalog({ referenceDate: REF_DATE });
    const authorityMap = mapCaseToAuthorities({ state: 'Delhi', records: catalog });
    const summary = generateCaseSummary({
      caseForm: { issueType: 'biometric_auth_failure', state: 'Delhi', incidentDate: '2026-12-20' },
      observation: evaluateRationDiscrepancy({ issueType: 'biometric_auth_failure' }),
      authorityMap,
      checklistItems: DEFAULT_CHECKLIST_TEMPLATE,
      checkedIds: { chk_date_time: true },
      evidenceItems: [{ name: 'slip.jpg', mimeType: 'image/jpeg', size: 2048, sizeLabel: '2.0 KB', metadataStripped: true }],
      generatedAt: '2026-12-25',
    });
    expect(summary).toContain('REPORTED OBSERVATION (NOT A VERIFIED FINDING)');
    expect(summary).toContain('does NOT submit grievances');
    expect(summary).toContain('leaves Civic Help Setu');
    expect(summary).toContain('Last verified: 2026-12-25');
    expect(summary).toContain('[x] [Timeline]');
  });
});
