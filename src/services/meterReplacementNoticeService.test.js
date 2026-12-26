import { describe, it, expect } from 'vitest';
import {
  DEFAULT_REFERENCE_DATE,
  ENTRY_ORIGINS,
  JURISDICTION_LEVELS,
  REPLACEMENT_AUTHORITATIVE_SOURCES,
  REPLACEMENT_EVIDENCE_CHECKLIST,
  VERIFICATION_STATUSES,
  analyzeReplacementAndConsumptionContinuity,
  buildReplacementDisputePrintSummary,
  calculateDisputeReadinessProgress,
  evaluateReplacementSourceStatus,
  filterReplacementSourcesByJurisdiction,
  redactSensitiveUtilityText,
  validateMeterReplacementNotice,
  validateMeterTestRequest,
} from './meterReplacementNoticeService.js';
import {
  migrateUtilityMeterState,
  rollbackUtilityMeterState,
} from './utilityMeterEvidenceService.js';

describe('meterReplacementNoticeService (#6124)', () => {
  it('validates a complete meter replacement notice and rejects duplicates', () => {
    const validInput = {
      noticeType: 'scheduled_smart_meter',
      issuingAuthority: 'Sample Local DISCOM Sub-Division',
      jurisdiction: 'Delhi',
      noticeDate: '2026-11-01',
      replacementDate: '2026-11-10',
      noticeRefMasked: 'NTC-XXXX-104',
      oldMeterSerialMasked: 'OLD-XXXX-41',
      newMeterSerialMasked: 'NEW-XXXX-89',
      oldFinalReading: '4512',
      newOpeningReading: '0',
      multiplyingFactor: '1',
      sealingMemoReceived: true,
      sealingMemoRefMasked: 'MEMO-XXXX-22',
      advanceNoticeReceived: true,
      entryOrigin: ENTRY_ORIGINS.OFFICIALLY_CONFIRMED_REF,
      notes: 'Old meter removed intact with technician slip.',
    };

    const first = validateMeterReplacementNotice(validInput, []);
    expect(first.ok).toBe(true);
    expect(first.normalized.id).toMatch(/^mrn-/);
    expect(first.normalized.oldFinalReading).toBe(4512);
    expect(first.normalized.entryOrigin).toBe(ENTRY_ORIGINS.OFFICIALLY_CONFIRMED_REF);

    const dup = validateMeterReplacementNotice(validInput, [first.normalized]);
    expect(dup.ok).toBe(false);
    expect(dup.code).toBe('DUPLICATE_NOTICE');
  });

  it('rejects invalid/incomplete notices, bad date order, identical serials, and PII', () => {
    const invalid = validateMeterReplacementNotice({
      noticeType: 'invalid_type',
      issuingAuthority: 'A',
      jurisdiction: '',
      noticeDate: '2026-12-10',
      replacementDate: '2026-12-01',
      oldMeterSerialMasked: 'SAME-1',
      newMeterSerialMasked: 'SAME-1',
      oldFinalReading: '-5',
      multiplyingFactor: '0',
    });
    expect(invalid.ok).toBe(false);
    expect(invalid.errors.length).toBeGreaterThanOrEqual(5);

    const withAadhaar = validateMeterReplacementNotice({
      noticeType: 'defective_or_fast_meter',
      issuingAuthority: 'Sample DISCOM',
      jurisdiction: 'Delhi',
      noticeDate: '2026-11-01',
      noticeRefMasked: '1234 5678 9012',
    });
    expect(withAadhaar.ok).toBe(false);
    expect(withAadhaar.code).toBe('FORBIDDEN_PII');

    const withPhone = validateMeterReplacementNotice({
      noticeType: 'defective_or_fast_meter',
      issuingAuthority: 'Sample DISCOM',
      jurisdiction: 'Delhi',
      noticeDate: '2026-11-01',
      notes: 'Call me at 9876543210 or email citizen@example.com',
    });
    expect(withPhone.ok).toBe(false);
    expect(withPhone.code).toBe('FORBIDDEN_PII');
  });

  it('validates meter test requests, rejects duplicates and prohibited credentials', () => {
    const first = validateMeterTestRequest({
      testType: 'nabl_accredited_lab',
      requestDate: '2026-12-01',
      status: 'requested',
      authorityOrLabName: 'Sample Accredited Meter Lab',
      receiptRefMasked: 'RCPT-XXXX-311',
      witnessedRequested: true,
      reportedErrorPct: '6.5',
      entryOrigin: ENTRY_ORIGINS.USER_ENTERED,
    });
    expect(first.ok).toBe(true);
    expect(first.normalized.id).toMatch(/^mtr-/);
    expect(first.normalized.entryOrigin).toBe(ENTRY_ORIGINS.USER_ENTERED);

    const dup = validateMeterTestRequest(
      {
        testType: 'nabl_accredited_lab',
        requestDate: '2026-12-01',
        status: 'requested',
        authorityOrLabName: 'Sample Accredited Meter Lab',
        receiptRefMasked: 'RCPT-XXXX-311',
      },
      [first.normalized]
    );
    expect(dup.ok).toBe(false);
    expect(dup.code).toBe('DUPLICATE_TEST_REQUEST');

    const withOtp = validateMeterTestRequest({
      testType: 'discom_lab_test',
      requestDate: '2026-12-01',
      authorityOrLabName: 'Sample Lab',
      notes: 'otp: 482910',
    });
    expect(withOtp.ok).toBe(false);
    expect(withOtp.code).toBe('FORBIDDEN_PII');
  });

  it('detects sealing memo gaps, non-zero opening reading, unlinked drops, and post-swap consumption spikes', () => {
    const notice = validateMeterReplacementNotice({
      noticeType: 'scheduled_smart_meter',
      issuingAuthority: 'Sample DISCOM',
      jurisdiction: 'Delhi',
      noticeDate: '2026-10-15',
      replacementDate: '2026-11-01',
      noticeRefMasked: 'NTC-XXXX-01',
      oldMeterSerialMasked: 'OLD-XXXX-01',
      newMeterSerialMasked: 'NEW-XXXX-02',
      oldFinalReading: 3200,
      newOpeningReading: 120,
      multiplyingFactor: 2,
      sealingMemoReceived: false,
      advanceNoticeReceived: false,
    }).normalized;

    const readings = [
      { id: 'r1', readingDate: '2026-09-01', meterValue: 3000, billedUnits: 180, billNumberMasked: 'B-1', readingBasis: 'actual_reading' },
      { id: 'r2', readingDate: '2026-10-01', meterValue: 2500, billedUnits: 200, billNumberMasked: 'B-2', readingBasis: 'actual_reading' },
      { id: 'r3', readingDate: '2026-12-01', meterValue: 600, billedUnits: 420, billNumberMasked: 'B-3', readingBasis: 'actual_reading' },
    ];

    const testReq = validateMeterTestRequest({
      testType: 'check_meter_onsite',
      requestDate: '2026-12-05',
      authorityOrLabName: 'Sample Lab',
      receiptRefMasked: 'RCPT-XXXX-9',
      reportedErrorPct: 8.2,
    }).normalized;

    const analysis = analyzeReplacementAndConsumptionContinuity({
      notices: [notice],
      readings,
      testRequests: [testReq],
    });

    const codes = analysis.findings.map((f) => f.code);
    expect(codes).toContain('missing_sealing_memo');
    expect(codes).toContain('no_advance_notice');
    expect(codes).toContain('nonzero_opening_reading');
    expect(codes).toContain('non_unit_multiplying_factor');
    expect(codes).toContain('unlinked_reading_drop');
    expect(codes).toContain('post_replacement_consumption_jump');
    expect(codes).toContain('reported_meter_error_margin');

    expect(analysis.preAverageUnits).toBe(190);
    expect(analysis.postAverageUnits).toBe(420);
    expect(analysis.consumptionRatio).toBe(2.21);
    expect(analysis.chronology).toHaveLength(5);
    expect(analysis.chronology.every((c) => c.entryOrigin === ENTRY_ORIGINS.USER_ENTERED)).toBe(true);
  });

  it('flags stale, conflicting, incomplete, unavailable, and superseded sources with version history', () => {
    const stale = evaluateReplacementSourceStatus(
      REPLACEMENT_AUTHORITATIVE_SOURCES.find((s) => s.id === 'mrn-src-merc-supply-code-stale'),
      DEFAULT_REFERENCE_DATE
    );
    expect(stale.isStale).toBe(true);
    expect(stale.effectiveStatus).toBe(VERIFICATION_STATUSES.STALE);

    const conflict = evaluateReplacementSourceStatus(
      REPLACEMENT_AUTHORITATIVE_SOURCES.find((s) => s.id === 'mrn-src-uperc-conflict'),
      DEFAULT_REFERENCE_DATE
    );
    expect(conflict.hasConflict).toBe(true);
    expect(conflict.effectiveStatus).toBe(VERIFICATION_STATUSES.CONFLICTING);

    const superseded = evaluateReplacementSourceStatus(
      REPLACEMENT_AUTHORITATIVE_SOURCES.find((s) => s.id === 'mrn-src-uperc-old-draft-superseded'),
      DEFAULT_REFERENCE_DATE
    );
    expect(superseded.isSuperseded).toBe(true);
    expect(superseded.effectiveStatus).toBe(VERIFICATION_STATUSES.SUPERSEDED);

    const unavailable = evaluateReplacementSourceStatus(
      REPLACEMENT_AUTHORITATIVE_SOURCES.find((s) => s.id === 'mrn-src-municipal-boundary-note'),
      DEFAULT_REFERENCE_DATE
    );
    expect(unavailable.isUnavailable).toBe(true);
    expect(unavailable.effectiveStatus).toBe(VERIFICATION_STATUSES.UNAVAILABLE);

    const incomplete = evaluateReplacementSourceStatus(
      REPLACEMENT_AUTHORITATIVE_SOURCES.find((s) => s.id === 'mrn-src-cgrf-district-guidance'),
      DEFAULT_REFERENCE_DATE
    );
    expect(incomplete.isIncomplete).toBe(true);
    expect(incomplete.missingFields).toContain('districtOfficeAddressList');

    // Every source preserves versionHistory array
    for (const src of REPLACEMENT_AUTHORITATIVE_SOURCES) {
      expect(Array.isArray(src.versionHistory)).toBe(true);
      expect(src.versionHistory.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('keeps national, state, district, municipal, and agency rules strictly separate', () => {
    expect(JURISDICTION_LEVELS.map((l) => l.id)).toEqual([
      'national',
      'state',
      'district',
      'municipal',
      'agency',
    ]);

    const delhi = filterReplacementSourcesByJurisdiction(REPLACEMENT_AUTHORITATIVE_SOURCES, {
      jurisdiction: 'Delhi',
      includeSuperseded: false,
      asOfDate: DEFAULT_REFERENCE_DATE,
    });
    expect(delhi.filtered.some((s) => s.jurisdiction === 'Delhi')).toBe(true);
    expect(delhi.filtered.some((s) => s.jurisdiction === 'Maharashtra')).toBe(false);
    expect(delhi.filtered.some((s) => s.jurisdiction === 'Uttar Pradesh')).toBe(false);
    expect(delhi.filtered.some((s) => s.statusMeta.isSuperseded)).toBe(false);

    const withSuperseded = filterReplacementSourcesByJurisdiction(REPLACEMENT_AUTHORITATIVE_SOURCES, {
      jurisdiction: 'Uttar Pradesh',
      includeSuperseded: true,
      asOfDate: DEFAULT_REFERENCE_DATE,
    });
    expect(withSuperseded.filtered.some((s) => s.statusMeta.isSuperseded)).toBe(true);
  });

  it('redacts sensitive identifiers and computes readiness progress accurately', () => {
    const dirty = 'Aadhaar 1234 5678 9012, PAN ABCDE1234F, email a@b.co, mobile 9876543210, acct 123456789012, otp=123456';
    const clean = redactSensitiveUtilityText(dirty);
    expect(clean).not.toContain('1234 5678 9012');
    expect(clean).not.toContain('ABCDE1234F');
    expect(clean).not.toContain('a@b.co');
    expect(clean).not.toContain('9876543210');
    expect(clean).not.toContain('123456789012');
    expect(clean).not.toContain('123456');

    const requiredIds = REPLACEMENT_EVIDENCE_CHECKLIST.filter((i) => i.required).map((i) => i.id);
    const prog = calculateDisputeReadinessProgress({
      checkedEvidenceIds: requiredIds.slice(0, 2),
      notices: [],
      readings: [],
      testRequests: [],
    });
    expect(prog.requiredTotal).toBe(5);
    expect(prog.requiredDone).toBe(2);
    expect(prog.percent).toBe(40);

    const summary = buildReplacementDisputePrintSummary({
      intake: { jurisdiction: 'Delhi', maskedConsumerRef: '987654321012' },
      notices: [],
      testRequests: [],
      sources: REPLACEMENT_AUTHORITATIVE_SOURCES.slice(0, 2),
      asOfDate: DEFAULT_REFERENCE_DATE,
    });
    expect(summary).toContain('NOT OFFICIAL LIVE STATUS');
    expect(summary).toContain('Independent Civic Information Only');
    expect(summary).not.toContain('987654321012');
    expect(summary).toContain('[REDACTED-ID]');

    expect(redactSensitiveUtilityText('acct 98765432101')).toContain('[REDACTED-ACCOUNT]');
  });

  it('preserves replacement fields across migrateUtilityMeterState without breaking v0 rollback', () => {
    const legacyV0 = {
      utilityType: 'electricity',
      jurisdiction: 'Delhi',
      maskedConsumerRef: 'XXXX-4821',
      consentGranted: true,
      readings: [],
    };
    const migrated = migrateUtilityMeterState(legacyV0);
    expect(migrated.replacementNotices).toEqual([]);
    expect(migrated.testRequests).toEqual([]);
    expect(migrated.replacementCheckedIds).toEqual([]);
    expect(rollbackUtilityMeterState(migrated)).toEqual(legacyV0);
  });
});
