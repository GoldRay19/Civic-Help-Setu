import { describe, expect, it } from 'vitest';
import {
  computeRecordDiff,
  evaluateChallanReviewPlan,
  evaluateRecordFreshness,
  generateChallanSummary,
  getChallanCatalog,
  ingestChallanCatalog,
  mapChallanToAuthorities,
  scanForSensitiveInput,
  searchChallanRecords,
  validateCorrectionPayload,
  validateCorrectionResolution,
  validateReviewTransition,
  validateSourceRecord,
} from './trafficChallanReviewEngine.js';
import { CHALLAN_SOURCE_CATALOG } from '../data/trafficChallanReviewCatalog.js';
import {
  FIXTURE_ACTIVE_CONFLICTING_STATUS,
  FIXTURE_CONFLICTING_PAIR,
  FIXTURE_FUTURE_VERIFIED_DATE,
  FIXTURE_INVALID_CALENDAR_DATE,
  FIXTURE_MISSING_FIELDS,
  FIXTURE_STALE_SOURCE,
  FIXTURE_UNAVAILABLE_AUTHORITY,
  FIXTURE_UNSAFE_URL,
  VALID_SYNTHETIC_RECORD,
} from '../data/trafficChallanReviewFixtures.js';

describe('trafficChallanReviewEngine (#4299)', () => {
  it('validates bundled catalog, collapses exact duplicates, and rejects invalid/conflicting records', () => {
    const ingested = ingestChallanCatalog([...CHALLAN_SOURCE_CATALOG, CHALLAN_SOURCE_CATALOG[0]]);
    expect(ingested.length).toBe(CHALLAN_SOURCE_CATALOG.length);

    expect(validateSourceRecord(VALID_SYNTHETIC_RECORD).valid).toBe(true);
    expect(validateSourceRecord(FIXTURE_MISSING_FIELDS).valid).toBe(false);
    expect(validateSourceRecord(FIXTURE_INVALID_CALENDAR_DATE).valid).toBe(false);
    expect(validateSourceRecord(FIXTURE_UNSAFE_URL).valid).toBe(false);

    expect(() => ingestChallanCatalog(FIXTURE_CONFLICTING_PAIR)).toThrow(/Conflicting duplicate/);
  });

  it('enforces configurable freshness thresholds and blocks stale/future/non-verified claims', () => {
    const refDate = new Date('2026-12-28T00:00:00Z');

    const fresh = evaluateRecordFreshness(VALID_SYNTHETIC_RECORD, { referenceDate: refDate });
    expect(fresh.isStale).toBe(false);
    expect(fresh.canPresentAsCurrentVerified).toBe(true);

    const stale = evaluateRecordFreshness(FIXTURE_STALE_SOURCE, { referenceDate: refDate });
    expect(stale.isStale).toBe(true);
    expect(stale.canPresentAsCurrentVerified).toBe(false);

    // Custom tighter freshness interval overrides default
    const strict = evaluateRecordFreshness(VALID_SYNTHETIC_RECORD, {
      referenceDate: refDate,
      freshnessMaxAgeDays: { grievance_channel: 5 },
    });
    expect(strict.isStale).toBe(true);
    expect(strict.canPresentAsCurrentVerified).toBe(false);

    const future = evaluateRecordFreshness(FIXTURE_FUTURE_VERIFIED_DATE, {
      referenceDate: refDate,
    });
    expect(future.isFutureDated).toBe(true);
    expect(future.canPresentAsCurrentVerified).toBe(false);

    const conflicting = evaluateRecordFreshness(FIXTURE_ACTIVE_CONFLICTING_STATUS, {
      referenceDate: refDate,
    });
    expect(conflicting.canPresentAsCurrentVerified).toBe(false);

    const unavailable = evaluateRecordFreshness(FIXTURE_UNAVAILABLE_AUTHORITY, {
      referenceDate: refDate,
    });
    expect(unavailable.canPresentAsCurrentVerified).toBe(false);
  });

  it('separates all 5 jurisdiction tiers and avoids substituting unlisted states', () => {
    const catalog = getChallanCatalog({ referenceDate: new Date('2026-12-28T00:00:00Z') });

    const delhiMap = mapChallanToAuthorities(
      {
        state: 'Delhi',
        issuerTier: 'state_traffic_police',
        issueType: 'signage_or_location_context',
        signageVisibility: 'Signage obscured, faded, or missing',
      },
      catalog
    );
    expect(delhiMap.tiers.map((t) => t.level)).toEqual([
      'central',
      'state',
      'district',
      'municipal',
      'institutional',
    ]);
    expect(delhiMap.tiers.find((t) => t.level === 'state').appliesNow).toBe(true);
    expect(delhiMap.tiers.find((t) => t.level === 'municipal').appliesNow).toBe(true);
    expect(delhiMap.tiers.find((t) => t.level === 'district').availability).toBe('missing');

    const unlisted = mapChallanToAuthorities(
      { state: 'Other / Unlisted State or UT', issuerTier: 'state_traffic_police' },
      catalog
    );
    expect(unlisted.isKnownState).toBe(false);
    expect(unlisted.primaryGuidance).toMatch(/not bundled/i);
  });

  it('performs deterministic multi-filter search with plain-language synonyms and ranking explanations', () => {
    const catalog = getChallanCatalog({ referenceDate: new Date('2026-12-28T00:00:00Z') });

    const paymentSearch = searchChallanRecords(catalog, {
      query: 'pending payment duplicate',
      authorityLevel: 'central',
      sortBy: 'relevance',
    });
    expect(paymentSearch.items[0].id).toBe('ECR-IN-PAYM-002');
    expect(paymentSearch.rankingExplanation).toContain('Ordered deterministically');

    const tierSorted = searchChallanRecords(catalog, { sortBy: 'authority_tier' });
    expect(tierSorted.items[0].authorityLevel).toBe('central');
    expect(tierSorted.items[tierSorted.items.length - 1].authorityLevel).toBe('institutional');

    const byId = searchChallanRecords(catalog, {
      state: 'Maharashtra',
      recordId: 'ECR-MH-BMC',
      sortBy: 'id_asc',
    });
    expect(byId.items.map((r) => r.id)).toEqual(['ECR-MH-BMC-016']);
  });

  it('evaluates dates, payment discrepancies, signage/ownership branches, and blocks PII', () => {
    const res = evaluateChallanReviewPlan(
      {
        issuerTier: 'state_traffic_police',
        issueType: 'wrong_vehicle_or_cloned_plate',
        ownershipComparison: 'Sold / transferred prior to notice date',
        signageVisibility: 'Signage obscured, faded, or missing',
        paymentStatus: 'Unpaid — reviewing before payment or contest',
        courtReferral: 'Listed on Virtual Courts (vcourts.gov.in)',
        incidentDate: '2026-12-10',
        noticeDate: '2026-12-08',
        paymentDate: '2026-12-05',
      },
      { referenceDate: new Date('2026-12-28T00:00:00Z') }
    );
    expect(res.valid).toBe(true);
    const joined = res.findings.join(' ');
    expect(joined).toContain('Notice date precedes the incident date');
    expect(joined).toContain('Payment records conflict');
    expect(joined).toContain('Virtual Courts');
    expect(joined).toContain('Vahan transfer records');

    const badDate = evaluateChallanReviewPlan(
      { incidentDate: '2026-02-29' },
      { referenceDate: new Date('2026-12-28T00:00:00Z') }
    );
    expect(badDate.valid).toBe(false);

    const pii = scanForSensitiveInput('My Aadhaar 1234 5678 9012 and OTP is 445566');
    expect(pii.hasSensitive).toBe(true);
  });

  it('generates structured summaries excluding stale/unverified records and enforces non-evasion framing', () => {
    const catalog = getChallanCatalog({
      records: [...CHALLAN_SOURCE_CATALOG, FIXTURE_STALE_SOURCE],
      referenceDate: new Date('2026-12-28T00:00:00Z'),
    });
    const form = {
      state: 'Maharashtra',
      issuerTier: 'state_traffic_police',
      issueType: 'payment_pending_or_duplicate',
      paymentStatus: 'Pending verification on portal',
      incidentDate: '2026-12-15',
      noticeDate: '2026-12-16',
    };
    const summary = generateChallanSummary({
      caseForm: form,
      authorityMap: mapChallanToAuthorities(form, catalog),
      catalog,
      generatedDate: '2026-12-28',
    });

    expect(summary).toContain('TRAFFIC E-CHALLAN EVIDENCE REVIEW & PREPARATION SUMMARY');
    expect(summary).toContain('ECR-MH-NXTG-010');
    expect(summary).not.toContain('ECR-MH-STALE-905');
    expect(summary).toContain('never advises evading lawful traffic penalties');
    expect(summary).toContain('does NOT submit any e-challan grievance');
  });

  it('validates public appeals, maintainer transitions, optimistic concurrency, and field diffs', () => {
    expect(
      validateCorrectionPayload({
        submissionKind: 'classification_appeal',
        appealTarget: 'authority_mapping',
        reason: 'wrong_jurisdiction_mapping',
        note: 'This notice is from an airport campus estate rather than city traffic police.',
      }).valid
    ).toBe(true);

    expect(
      validateCorrectionPayload({
        submissionKind: 'source_correction',
        recordId: 'ECR-DL-DTP-008',
        reason: 'broken_official_link',
        note: 'Call me on 9876543210 for updated portal URL.',
      }).valid
    ).toBe(false);

    const t1 = validateReviewTransition(
      null,
      {
        recordId: 'ECR-DL-DTP-008',
        action: 'correct',
        reason: 'Confirmed updated Delhi Traffic Police URL',
        expectedRevision: 0,
        correctedUrl: 'https://traffic.delhipolice.gov.in/',
        correctedLastVerifiedDate: '2026-12-28',
      },
      '2026-12-28T05:00:00Z'
    );
    expect(t1.valid).toBe(true);
    expect(t1.nextOverlay.revision).toBe(1);

    const conflict = validateReviewTransition(t1.nextOverlay, {
      recordId: 'ECR-DL-DTP-008',
      action: 'approve',
      reason: 'Stale revision attempt',
      expectedRevision: 0,
    });
    expect(conflict.conflict).toBe(true);

    const diff = computeRecordDiff(
      { statusOverride: 'partial', correctedLastVerifiedDate: '2026-12-20' },
      t1.nextOverlay
    );
    expect(diff.some((d) => d.field === 'verificationStatus')).toBe(true);

    expect(
      validateCorrectionResolution({
        receiptCode: 'ECR-COR-1A2B-3C4D',
        resolution: 'resolved',
        resolutionReason: 'Verified official URL and updated catalog.',
      }).valid
    ).toBe(true);
  });
});
