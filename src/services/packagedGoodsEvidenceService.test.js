import { describe, expect, it } from 'vitest';
import {
  ENTRY_ORIGINS,
  INITIAL_SOURCE_RECORDS,
  JURISDICTION_LEVELS,
  REVIEW_DECISIONS,
  VERIFICATION_STATUSES,
  assessSourceRecordFlags,
  buildPrintableSummaryText,
  computeJourneyProgress,
  createChronologyEntry,
  createPackagedGoodsGovernanceEngine,
  detectDuplicateSources,
  detectRestrictedInput,
  evaluatePackagedGoodsDraft,
  querySourceRecords,
  redactSensitiveInput,
  sortChronology,
  validateSourceRecord,
} from './packagedGoodsEvidenceService.js';
import {
  SYNTHETIC_ADMIN_ACTOR,
  SYNTHETIC_CITIZEN_ACTOR,
  SYNTHETIC_DPCO_MEDICINE_INPUT,
  SYNTHETIC_DUPLICATE_SOURCE_RECORD,
  SYNTHETIC_ECOMMERCE_INPUT,
  SYNTHETIC_INVALID_SOURCE_RECORD,
  SYNTHETIC_OVERCHARGE_INPUT,
  SYNTHETIC_REFERENCE_DATE,
  SYNTHETIC_SENSITIVE_TEXT,
  SYNTHETIC_SHORT_WEIGHT_INPUT,
  SYNTHETIC_VALID_SOURCE_RECORD,
} from '../data/__fixtures__/packagedGoodsFixtures.js';
import { PermissionDeniedError } from './accessControl.js';

describe('packagedGoodsEvidenceService (#6123)', () => {
  it('separates all 5 jurisdiction levels clearly and keeps unverified/flagged entries visible', () => {
    expect(JURISDICTION_LEVELS.map((j) => j.id)).toEqual([
      'national',
      'state',
      'district',
      'municipal',
      'agency',
    ]);

    for (const level of ['national', 'state', 'district', 'municipal', 'agency']) {
      const results = querySourceRecords(INITIAL_SOURCE_RECORDS, {
        jurisdictionLevel: level,
        referenceDate: SYNTHETIC_REFERENCE_DATE,
      });
      expect(results.length).toBeGreaterThanOrEqual(1);
      expect(results.every((r) => r.jurisdictionLevel === level)).toBe(true);
    }

    const flagged = querySourceRecords(INITIAL_SOURCE_RECORDS, {
      flaggedOnly: true,
      referenceDate: SYNTHETIC_REFERENCE_DATE,
    });
    const codes = new Set(flagged.flatMap((r) => r.assessment.flags.map((f) => f.code)));
    expect(codes.has('superseded')).toBe(true);
    expect(codes.has('conflicting')).toBe(true);
    expect(codes.has('stale')).toBe(true);
    expect(codes.has('incomplete')).toBe(true);
    expect(codes.has('unavailable')).toBe(true);
  });

  it('flags source expiry and staleness accurately relative to reference date', () => {
    const freshRecord = INITIAL_SOURCE_RECORDS.find((r) => r.id === 'src-nat-lm-act-2009');
    const freshAssess = assessSourceRecordFlags(freshRecord, '2026-12-26');
    expect(freshAssess.freshness.status).toBe('fresh');
    expect(freshAssess.needsReview).toBe(false);

    const agingAssess = assessSourceRecordFlags(freshRecord, '2027-04-20');
    expect(agingAssess.freshness.status).toBe('aging');

    const staleAssess = assessSourceRecordFlags(freshRecord, '2027-08-01');
    expect(staleAssess.freshness.status).toBe('stale');
    expect(staleAssess.needsReview).toBe(true);
    expect(staleAssess.flags.some((f) => f.code === 'stale')).toBe(true);
  });

  it('validates source records and rejects invalid, insecure, or incomplete entries', () => {
    const valid = validateSourceRecord(SYNTHETIC_VALID_SOURCE_RECORD);
    expect(valid.valid).toBe(true);
    expect(valid.errors).toHaveLength(0);

    const invalid = validateSourceRecord(SYNTHETIC_INVALID_SOURCE_RECORD);
    expect(invalid.valid).toBe(false);
    const errorFields = new Set(invalid.errors.map((e) => e.field));
    expect(errorFields.has('title')).toBe(true);
    expect(errorFields.has('issuingAuthority')).toBe(true);
    expect(errorFields.has('jurisdictionLevel')).toBe(true);
    expect(errorFields.has('sourceUrl')).toBe(true);
    expect(errorFields.has('publicationDate')).toBe(true);
    expect(errorFields.has('lastVerified')).toBe(true);
    expect(errorFields.has('verificationStatus')).toBe(true);

    const piiSource = validateSourceRecord({
      ...SYNTHETIC_VALID_SOURCE_RECORD,
      reviewerNotes: 'Contact 9876500001 otp 123456',
    });
    expect(piiSource.valid).toBe(false);
    expect(piiSource.errors.some((e) => e.field === 'privacy')).toBe(true);
  });

  it('detects duplicate sources even when tracking query parameters differ', () => {
    const duplicates = detectDuplicateSources(SYNTHETIC_DUPLICATE_SOURCE_RECORD, INITIAL_SOURCE_RECORDS);
    expect(duplicates.length).toBe(1);
    expect(duplicates[0].id).toBe('src-nat-nch-1915');
  });

  it('reuses #3323 rule engine for overcharge, short weight, e-commerce, and DPCO medicine flows', () => {
    const overcharge = evaluatePackagedGoodsDraft(SYNTHETIC_OVERCHARGE_INPUT, {
      referenceDate: SYNTHETIC_REFERENCE_DATE,
    });
    expect(overcharge.ok).toBe(true);
    expect(overcharge.report.isVerifiedViolation).toBe(false);
    expect(overcharge.report.classificationResult.classification).toBe('suspected_mrp_overcharge');
    expect(overcharge.priceCheck.overchargeAmount).toBe(10);

    const shortWeight = evaluatePackagedGoodsDraft(SYNTHETIC_SHORT_WEIGHT_INPUT, {
      referenceDate: SYNTHETIC_REFERENCE_DATE,
    });
    expect(shortWeight.ok).toBe(true);
    expect(shortWeight.report.isVerifiedViolation).toBe(false);
    expect(shortWeight.report.classificationResult.classification).toBe('suspected_net_quantity_shortfall');

    const ecom = evaluatePackagedGoodsDraft(SYNTHETIC_ECOMMERCE_INPUT, {
      referenceDate: SYNTHETIC_REFERENCE_DATE,
    });
    expect(ecom.ok).toBe(true);
    expect(ecom.report.classificationResult.classification).toBe('suspected_ecommerce_listing_gap');

    const dpco = evaluatePackagedGoodsDraft(SYNTHETIC_DPCO_MEDICINE_INPUT, {
      referenceDate: SYNTHETIC_REFERENCE_DATE,
    });
    expect(dpco.ok).toBe(true);
    expect(dpco.report.classificationResult.recommendedChannelId).toBe('nppa-jan-samadhan');

    const invalidDraft = evaluatePackagedGoodsDraft({
      printedMrp: -5,
      billedAmount: -1,
      netQuantityValue: 0,
      purchaseDate: '2026-02-29',
    });
    expect(invalidDraft.ok).toBe(false);
    expect(invalidDraft.errors.length).toBeGreaterThanOrEqual(4);
  });

  it('redacts sensitive personal data, passwords, OTPs, and bank/UPI identifiers', () => {
    const detected = detectRestrictedInput(SYNTHETIC_SENSITIVE_TEXT);
    expect(detected.length).toBeGreaterThanOrEqual(5);

    const redacted = redactSensitiveInput(SYNTHETIC_SENSITIVE_TEXT, 600);
    expect(redacted).not.toContain('9876500001');
    expect(redacted).not.toContain('synthetic.user@example.invalid');
    expect(redacted).not.toContain('DemoPass123');
    expect(redacted).not.toContain('482910');
    expect(redacted).not.toContain('0000 1111 2222');
    expect(redacted).not.toContain('ABCDE0000F');
    expect(redacted).not.toContain('demo@okicici');
    expect(redacted).not.toContain('12345678901234');
  });

  it('separates user-entered chronology entries from official records and blocks duplicates', () => {
    const userRes = createChronologyEntry({
      eventDate: '2026-12-20',
      eventType: 'observation',
      entryOrigin: ENTRY_ORIGINS.USER_ENTERED,
      summary: 'Seller billed above printed MRP. Looks like fraud.',
      evidenceRef: 'Receipt-1',
    });
    expect(userRes.ok).toBe(true);
    expect(userRes.entry.entryOrigin).toBe(ENTRY_ORIGINS.USER_ENTERED);
    expect(userRes.entry.isOfficialCaseStatus).toBe(false);
    expect(userRes.entry.statusLabel).toContain('not official case status');
    expect(userRes.entry.summary.toLowerCase()).not.toContain('fraud');

    const dupRes = createChronologyEntry(
      {
        eventDate: '2026-12-20',
        eventType: 'observation',
        entryOrigin: ENTRY_ORIGINS.USER_ENTERED,
        summary: userRes.entry.summary,
      },
      [userRes.entry]
    );
    expect(dupRes.ok).toBe(false);
    expect(dupRes.errors.some((e) => e.field === 'duplicate')).toBe(true);

    const officialWithoutRef = createChronologyEntry({
      eventDate: '2026-12-21',
      eventType: 'official_update',
      entryOrigin: ENTRY_ORIGINS.OFFICIAL_RECORD,
      summary: 'Officer note received.',
    });
    expect(officialWithoutRef.ok).toBe(false);
    expect(officialWithoutRef.errors.some((e) => e.field === 'officialReference')).toBe(true);

    const officialWithRef = createChronologyEntry({
      eventDate: '2026-12-21',
      eventType: 'official_update',
      entryOrigin: ENTRY_ORIGINS.OFFICIAL_RECORD,
      officialReference: 'DEMO-MEMO-01',
      summary: 'Inspection memo logged on state portal.',
    });
    expect(officialWithRef.ok).toBe(true);
    expect(officialWithRef.entry.entryOrigin).toBe(ENTRY_ORIGINS.OFFICIAL_RECORD);

    const ordered = sortChronology([officialWithRef.entry, userRes.entry]);
    expect(ordered[0].eventDate).toBe('2026-12-20');

    const evalRes = evaluatePackagedGoodsDraft(SYNTHETIC_OVERCHARGE_INPUT, {
      referenceDate: SYNTHETIC_REFERENCE_DATE,
    });
    const printable = buildPrintableSummaryText({
      report: evalRes.report,
      chronology: ordered,
      referenceDate: SYNTHETIC_REFERENCE_DATE,
    });
    expect(printable).toContain('NOT a government authority');
    expect(printable).toContain('[USER-ENTERED NOTE — NOT OFFICIAL CASE STATUS]');
    expect(printable).toContain('[OFFICIAL RECORD REF: DEMO-MEMO-01 — VERIFY ON PORTAL]');
  });

  it('enforces RBAC permissions, duplicate ingestion prevention, amendment history, and audit logging', () => {
    const engine = createPackagedGoodsGovernanceEngine({ enforceClientPermission: true });

    // Unauthenticated & citizen cannot access review queue, ingest, moderate, or audit log
    expect(() => engine.getReviewQueue(null)).toThrow(PermissionDeniedError);
    expect(() => engine.getReviewQueue(SYNTHETIC_CITIZEN_ACTOR)).toThrow(PermissionDeniedError);
    expect(() => engine.ingestSource(SYNTHETIC_CITIZEN_ACTOR, SYNTHETIC_VALID_SOURCE_RECORD)).toThrow(
      PermissionDeniedError
    );
    expect(() => engine.getAuditLog(SYNTHETIC_CITIZEN_ACTOR)).toThrow(PermissionDeniedError);

    // Residents CAN submit unverified flags (with duplicate check)
    const flagRes = engine.submitSourceFlag({
      sourceId: 'src-nat-emaap',
      flagType: VERIFICATION_STATUSES.UNAVAILABLE,
      note: 'Portal link did not respond during testing.',
      submittedBy: 'Synthetic Resident',
    });
    expect(flagRes.ok).toBe(true);
    expect(flagRes.submission.isOfficialStatus).toBe(false);

    const dupFlag = engine.submitSourceFlag({
      sourceId: 'src-nat-emaap',
      flagType: VERIFICATION_STATUSES.UNAVAILABLE,
      note: 'Portal link did not respond during testing.',
    });
    expect(dupFlag.ok).toBe(false);

    // Admin can ingest new valid source and supersede an older one
    const ingestDup = engine.ingestSource(SYNTHETIC_ADMIN_ACTOR, SYNTHETIC_DUPLICATE_SOURCE_RECORD);
    expect(ingestDup.ok).toBe(false);

    const ingestOk = engine.ingestSource(SYNTHETIC_ADMIN_ACTOR, {
      ...SYNTHETIC_VALID_SOURCE_RECORD,
      supersedesId: 'src-state-stale-archive-notice',
    });
    expect(ingestOk.ok).toBe(true);

    const superseded = engine
      .getSources({ referenceDate: SYNTHETIC_REFERENCE_DATE })
      .find((s) => s.id === 'src-state-stale-archive-notice');
    expect(superseded.verificationStatus).toBe(VERIFICATION_STATUSES.SUPERSEDED);
    expect(superseded.supersededById).toBe(SYNTHETIC_VALID_SOURCE_RECORD.id);

    // Moderation requires reviewer note
    const badMod = engine.moderateItem(SYNTHETIC_ADMIN_ACTOR, {
      targetKind: 'submission',
      targetId: flagRes.submission.id,
      decision: REVIEW_DECISIONS.APPROVED,
      reason: 'ok',
    });
    expect(badMod.ok).toBe(false);

    const goodMod = engine.moderateItem(SYNTHETIC_ADMIN_ACTOR, {
      targetKind: 'submission',
      targetId: flagRes.submission.id,
      decision: REVIEW_DECISIONS.APPROVED,
      reason: 'Confirmed temporary downtime on official portal check.',
    });
    expect(goodMod.ok).toBe(true);

    const audit = engine.getAuditLog(SYNTHETIC_ADMIN_ACTOR);
    expect(audit.length).toBeGreaterThanOrEqual(3);
    expect(audit.some((a) => a.action === 'source_ingested')).toBe(true);
    expect(audit.some((a) => a.action === 'submission_moderated')).toBe(true);
  });

  it('computes guided journey progress accurately', () => {
    const empty = computeJourneyProgress();
    expect(empty.percent).toBe(0);

    const full = computeJourneyProgress({
      hasPackageDetails: true,
      checklist: { readyForSubmission: true },
      chronologyCount: 2,
      selectedStateCode: 'MH',
      hasSummary: true,
    });
    expect(full.percent).toBe(100);
    expect(full.completedCount).toBe(5);
  });
});
