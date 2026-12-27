import { describe, expect, it } from 'vitest';
import {
  CHECKLIST_STEPS,
  DEFAULT_REFERENCE_DATE,
  REVIEW_ACTIONS,
  SEED_USER_REPORTS,
  VERIFICATION_STATUSES,
  WARD_FACILITY_RECORDS,
  WATER_STATES,
} from './catalog.js';
import {
  applyReviewDecision,
  buildChecklistForScope,
  buildUserObservationRecord,
  calculateChecklistProgress,
  checkFreshness,
  checkJurisdictionBoundary,
  computeRecordChecksum,
  deriveDisplayStatus,
  detectSensitiveContent,
  escapeCsvCell,
  filterCatalogRecords,
  formatReportsCsv,
  isNoticeExpired,
  validateRecord,
  validateUserReport,
} from './auditEngine.js';

describe('wardToiletAudit catalog & provenance (#6090)', () => {
  it('contains valid unique records with deterministic checksums and zero sensitive data', () => {
    const ids = WARD_FACILITY_RECORDS.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);

    for (const record of WARD_FACILITY_RECORDS) {
      const check = validateRecord(record, DEFAULT_REFERENCE_DATE);
      expect(check.valid, `${record.id}: ${check.errors.join('; ')}`).toBe(true);
      expect(record.sourceUrl.startsWith('https://')).toBe(true);
      expect(record.sourceChecksum).toBe(computeRecordChecksum(record));
    }
  });

  it('rejects invalid records (http URL, future date, missing authority, PII)', () => {
    const bad = {
      id: 'BAD-1',
      facilityName: 'Toilet near flat 12B MG Road 9876543210',
      issuingAuthority: '',
      jurisdiction: { level: 'unknown', code: '' },
      sourceUrl: 'http://example.com/insecure',
      verificationStatus: 'verified',
      lastVerifiedAt: '2030-01-01',
    };
    const res = validateRecord(bad, DEFAULT_REFERENCE_DATE);
    expect(res.valid).toBe(false);
    expect(res.errors.join(' ')).toContain('issuingAuthority');
    expect(res.errors.join(' ')).toContain('https://');
    expect(res.errors.join(' ')).toContain('future');
    expect(res.errors.join(' ')).toContain('Sensitive content');
  });
});

describe('freshness, expiry & status integrity', () => {
  it('marks stale, superseded, conflicting, incomplete, and unavailable records non-verified', () => {
    const byId = Object.fromEntries(WARD_FACILITY_RECORDS.map((r) => [r.id, r]));

    expect(deriveDisplayStatus(byId['WTW-MH-BMC-GS-005'], DEFAULT_REFERENCE_DATE).canPresentAsCurrentVerified).toBe(true);
    expect(deriveDisplayStatus(byId['WTW-DL-NDMC-007'], DEFAULT_REFERENCE_DATE).status).toBe('stale');
    expect(deriveDisplayStatus(byId['WTW-MH-BMC-GS-004-OLD'], DEFAULT_REFERENCE_DATE).status).toBe('superseded');
    expect(deriveDisplayStatus(byId['WTW-KA-BBMP-110-006'], DEFAULT_REFERENCE_DATE).status).toBe('conflicting');
    expect(deriveDisplayStatus(byId['WTW-MH-PUNE-DIST-004'], DEFAULT_REFERENCE_DATE).status).toBe('incomplete');
    expect(deriveDisplayStatus(byId['WTW-TR-RAIL-008'], DEFAULT_REFERENCE_DATE).status).toBe('unavailable');

    const freshOnly = filterCatalogRecords(
      WARD_FACILITY_RECORDS,
      { verifiedFreshOnly: true },
      DEFAULT_REFERENCE_DATE
    );
    expect(freshOnly.every((r) => deriveDisplayStatus(r, DEFAULT_REFERENCE_DATE).canPresentAsCurrentVerified)).toBe(true);
    expect(freshOnly.map((r) => r.id)).not.toContain('WTW-DL-NDMC-007');
    expect(freshOnly.map((r) => r.id)).not.toContain('WTW-KA-BBMP-110-006');
  });

  it('detects future, invalid, missing dates and expired notices', () => {
    expect(checkFreshness({ lastVerifiedAt: '2027-01-10', freshnessCategory: 'ward_directory' }, DEFAULT_REFERENCE_DATE).freshnessState).toBe('future');
    expect(checkFreshness({ lastVerifiedAt: '2026-02-30', freshnessCategory: 'ward_directory' }, DEFAULT_REFERENCE_DATE).freshnessState).toBe('invalid');
    expect(checkFreshness({ lastVerifiedAt: null, freshnessCategory: 'ward_directory' }, DEFAULT_REFERENCE_DATE).freshnessState).toBe('missing');
    expect(isNoticeExpired({ expiryDate: '2026-09-30' }, DEFAULT_REFERENCE_DATE)).toBe(true);
    expect(isNoticeExpired({ expiryDate: '2027-03-31' }, DEFAULT_REFERENCE_DATE)).toBe(false);
  });
});

describe('jurisdiction boundaries & checklist progress', () => {
  it('isolates checklist steps strictly to the chosen jurisdiction level', () => {
    const municipal = buildChecklistForScope(CHECKLIST_STEPS, 'municipal');
    expect(municipal.items.length).toBeGreaterThan(0);
    expect(municipal.items.every((s) => s.jurisdictionLevel === 'municipal')).toBe(true);
    expect(municipal.boundary.excludedCount).toBeGreaterThan(0);

    const mixed = checkJurisdictionBoundary('all', CHECKLIST_STEPS);
    expect(mixed.mixed).toBe(true);
    expect(mixed.warnings[0]).toContain('Never combine rules');
  });

  it('tracks total and required-evidence progress', () => {
    const municipal = buildChecklistForScope(CHECKLIST_STEPS, 'municipal');
    const prog = calculateChecklistProgress(municipal.items, ['chk-mun-1']);
    expect(prog.completed).toBe(1);
    expect(prog.requiredCompleted).toBe(1);
    expect(prog.requiredTotal).toBeGreaterThanOrEqual(1);
  });
});

describe('privacy redaction, duplicate detection & user observation validation', () => {
  it('blocks passwords, OTPs, bank accounts, IFSC, Aadhaar, phones, and emails', () => {
    const res = detectSensitiveContent(
      'otp: 482910 password=secret123 A/C No 12345678901234 SBIN0001234 test@example.com 9876543210 1234 5678 9012'
    );
    expect(res.hasSensitive).toBe(true);
    expect(res.findings).toContain('otp');
    expect(res.findings).toContain('secret_or_credential');
    expect(res.findings).toContain('ifsc');
    expect(res.findings).toContain('bank_account');
    expect(res.findings).toContain('personal_identifier');
    expect(res.redacted).not.toContain('482910');
    expect(res.redacted).not.toContain('secret123');
    expect(res.redacted).not.toContain('12345678901234');
    expect(res.redacted).not.toContain('SBIN0001234');
    expect(res.redacted).not.toContain('test@example.com');
  });

  it('rejects incomplete, future-dated, or PII-containing user reports and warns on duplicates', () => {
    const invalid = validateUserReport(
      {
        recordId: 'WTW-MH-BMC-GS-005',
        reportCategory: 'water_availability',
        waterState: WATER_STATES.OUTAGE,
        observedAt: '2027-01-01',
        summary: 'short',
        evidenceNote: 'call 9876543210',
      },
      SEED_USER_REPORTS,
      WARD_FACILITY_RECORDS,
      DEFAULT_REFERENCE_DATE
    );
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.summary).toBeTruthy();
    expect(invalid.errors.observedAt).toBeTruthy();
    expect(invalid.errors.privacy).toBeTruthy();

    const dup = validateUserReport(
      {
        recordId: 'WTW-MH-BMC-GS-005',
        reportCategory: 'water_availability',
        waterState: WATER_STATES.INTERMITTENT,
        observedAt: '2026-12-26',
        summary: 'Same intermittent tap pressure observed near public washbasin.',
        evidenceNote: '',
      },
      SEED_USER_REPORTS,
      WARD_FACILITY_RECORDS,
      DEFAULT_REFERENCE_DATE
    );
    expect(dup.valid).toBe(true);
    expect(dup.duplicateMatches.length).toBeGreaterThanOrEqual(1);
    expect(dup.warnings.join(' ')).toContain('Possible duplicate');

    const built = buildUserObservationRecord(
      {
        recordId: 'WTW-MH-BMC-GS-005',
        reportCategory: 'water_availability',
        waterState: WATER_STATES.INTERMITTENT,
        observedAt: '2026-12-26',
        summary: 'Tap pressure low at entrance washbasin.',
      },
      dup.matchedRecord,
      SEED_USER_REPORTS.length,
      DEFAULT_REFERENCE_DATE
    );
    expect(built.sourceKind).toBe('user_observation');
    expect(built.isOfficialStatus).toBe(false);
  });
});

describe('review controls, permissions & CSV escaping', () => {
  it('denies citizen role, requires reviewer note for flags, and keeps user notes non-official', () => {
    const target = SEED_USER_REPORTS[0];
    const denied = applyReviewDecision({
      report: target,
      action: REVIEW_ACTIONS.APPROVE_FOR_LOG,
      reviewerNote: 'looks fine',
      reviewerRole: 'citizen',
      referenceDate: DEFAULT_REFERENCE_DATE,
    });
    expect(denied.ok).toBe(false);
    expect(denied.error).toContain('Permission denied');

    const shortNote = applyReviewDecision({
      report: target,
      action: REVIEW_ACTIONS.FLAG_CONFLICTING,
      reviewerNote: 'no',
      reviewerRole: 'reviewer',
      referenceDate: DEFAULT_REFERENCE_DATE,
    });
    expect(shortNote.ok).toBe(false);

    const sensitiveNote = applyReviewDecision({
      report: target,
      action: REVIEW_ACTIONS.FLAG_NEEDS_VERIFICATION,
      reviewerNote: 'call 9876543210 for update',
      reviewerRole: 'admin',
      referenceDate: DEFAULT_REFERENCE_DATE,
    });
    expect(sensitiveNote.ok).toBe(false);

    const ok = applyReviewDecision({
      report: target,
      action: REVIEW_ACTIONS.APPROVE_FOR_LOG,
      reviewerNote: 'Neutral observation verified for local log only.',
      reviewerRole: 'reviewer',
      referenceDate: DEFAULT_REFERENCE_DATE,
    });
    expect(ok.ok).toBe(true);
    expect(ok.updatedReport.sourceKind).toBe('user_observation');
    expect(ok.updatedReport.isOfficialStatus).toBe(false);
    expect(ok.auditEntry.reviewerId.startsWith('rev-')).toBe(true);
    expect(VERIFICATION_STATUSES.VERIFIED).toBe('verified');
  });

  it('escapes CSV formula injection prefixes cleanly', () => {
    expect(escapeCsvCell('=SUM(A1:A2)')).toBe('"\'=SUM(A1:A2)"');
    expect(escapeCsvCell('+1+2')).toBe('"\'+1+2"');
    const csv = formatReportsCsv([
      { ...SEED_USER_REPORTS[0], summary: '@cmd|calc' },
    ]);
    expect(csv).toContain('"\'@cmd|calc"');
    expect(csv).toContain('"false"');
  });
});
