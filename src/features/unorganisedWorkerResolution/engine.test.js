import { describe, expect, it } from 'vitest';
import { EVIDENCE_ITEMS, RULE_RECORDS } from './catalog.js';
import {
  applyRuleReviewAction,
  buildChronologyEntry,
  buildPrintableSummary,
  canPerformRoleAction,
  computeJourneyProgress,
  detectDuplicateProfiles,
  detectDuplicateRules,
  evaluateEligibilityReadiness,
  evaluateRecordFreshness,
  filterRulesByJurisdiction,
  groupRulesByJurisdiction,
  validateProfileCandidate,
  validateRuleRecord,
} from './engine.js';

describe('unorganisedWorkerResolution engine', () => {
  it('validates all catalog records without sensitive data leaks', () => {
    for (const record of RULE_RECORDS) {
      const result = validateRuleRecord(record);
      expect(result.valid, `Record ${record.id}: ${result.errors.join(', ')}`).toBe(true);
    }
  });

  it('rejects incomplete, unsafe-URL, and PII-bearing rule records', () => {
    expect(validateRuleRecord({ id: 'bad' }).valid).toBe(false);
    expect(validateRuleRecord({
      id: 'bad-url',
      title: 'Test Rule Record',
      issuingAuthority: 'Test Authority',
      jurisdiction: 'national',
      verificationStatus: 'verified',
      sourceUrl: 'javascript:alert(1)',
    }).valid).toBe(false);
    expect(validateRuleRecord({
      id: 'bad-pii',
      title: 'Record for 9876543210',
      issuingAuthority: 'Test Authority',
      jurisdiction: 'national',
      verificationStatus: 'verified',
      sourceUrl: 'https://eshram.gov.in/',
    }).valid).toBe(false);
  });

  it('flags stale, superseded, conflicting, incomplete, unavailable, and future-dated records', () => {
    expect(evaluateRecordFreshness({
      issuingAuthority: 'MoLE',
      jurisdiction: 'national',
      sourceUrl: 'https://eshram.gov.in/',
      lastVerifiedAt: '2025-01-01',
      reviewIntervalDays: 90,
      verificationStatus: 'verified',
    }, new Date('2026-12-27T00:00:00Z')).status).toBe('stale');

    expect(evaluateRecordFreshness({
      issuingAuthority: 'MoLE',
      jurisdiction: 'national',
      sourceUrl: 'https://eshram.gov.in/',
      lastVerifiedAt: '2028-01-01',
      verificationStatus: 'verified',
    }, new Date('2026-12-27T00:00:00Z')).status).toBe('unverified');

    expect(evaluateRecordFreshness({ verificationStatus: 'superseded' }).status).toBe('superseded');
    expect(evaluateRecordFreshness({ verificationStatus: 'conflicting' }).status).toBe('conflicting');
    expect(evaluateRecordFreshness({ verificationStatus: 'unavailable' }).status).toBe('unavailable');
    expect(evaluateRecordFreshness({ verificationStatus: 'incomplete' }).status).toBe('incomplete');
  });

  it('keeps national, state, district, municipal, and agency jurisdictions separated', () => {
    const grouped = groupRulesByJurisdiction(RULE_RECORDS);
    expect(Object.keys(grouped).sort()).toEqual(['agency', 'district', 'municipal', 'national', 'state']);
    expect(grouped.national.every((r) => r.jurisdiction === 'national')).toBe(true);
    expect(filterRulesByJurisdiction(RULE_RECORDS, 'district').length).toBeGreaterThanOrEqual(1);
    expect(filterRulesByJurisdiction(RULE_RECORDS, 'unknown')).toEqual([]);
  });

  it('detects duplicate active public-record entries and ignores superseded ones', () => {
    const findings = detectDuplicateRules([
      {
        id: 'r1',
        title: 'e-Shram Portal Rule',
        issuingAuthority: 'MoLE',
        jurisdiction: 'national',
        sourceUrl: 'https://eshram.gov.in/',
        verificationStatus: 'verified',
      },
      {
        id: 'r2',
        title: 'e-Shram Portal Rule',
        issuingAuthority: 'MoLE',
        jurisdiction: 'national',
        sourceUrl: 'https://eshram.gov.in',
        verificationStatus: 'verified',
      },
      {
        id: 'r3',
        title: 'e-Shram Portal Rule',
        issuingAuthority: 'MoLE',
        jurisdiction: 'national',
        sourceUrl: 'https://eshram.gov.in/',
        verificationStatus: 'superseded',
      },
    ]);
    expect(findings.length).toBe(2);
    expect(findings.every((f) => !f.recordIds.includes('r3'))).toBe(true);
  });

  it('detects duplicate worker profile candidates safely without full identifiers', () => {
    expect(validateProfileCandidate({
      portal: 'eshram',
      stateOrUt: 'Maharashtra',
      occupation: 'construction',
      maskedRefLast4: '123456789012',
    }).valid).toBe(false);

    expect(validateProfileCandidate({
      portal: 'eshram',
      stateOrUt: 'Maharashtra',
      occupation: 'construction',
      note: 'otp is 4321',
    }).valid).toBe(false);

    const matches = detectDuplicateProfiles([
      { id: 'p1', label: 'Attempt 1', portal: 'eshram', stateOrUt: 'Maharashtra', occupation: 'construction', approxYear: '2025', maskedRefLast4: '4821' },
      { id: 'p2', label: 'Attempt 2', portal: 'eshram', stateOrUt: 'Maharashtra', occupation: 'construction', approxYear: '2025', maskedRefLast4: '4821' },
      { id: 'p3', label: 'Moved state', portal: 'eshram', stateOrUt: 'Karnataka', occupation: 'construction', approxYear: '2026', maskedRefLast4: '' },
    ]);
    expect(matches.some((m) => m.confidence === 'likely')).toBe(true);
    expect(matches.some((m) => m.confidence === 'needs_official_check')).toBe(true);
    expect(matches.every((m) => m.officialDecision === false)).toBe(true);
  });

  it('never presents readiness checks or user chronology notes as official determinations', () => {
    const readiness = evaluateEligibilityReadiness({
      stateOrUt: 'Kerala',
      priorState: 'Tamil Nadu',
      occupation: 'domestic',
      epfoOrEsicMember: 'yes',
      incomeTaxPayee: 'yes',
      hasExistingRegistration: 'yes',
    });
    expect(readiness.isOfficialDetermination).toBe(false);
    expect(readiness.checks.some((c) => c.id === 'epfo-esic-exclusion')).toBe(true);
    expect(readiness.checks.some((c) => c.id === 'interstate-boundary')).toBe(true);

    const entry = buildChronologyEntry({
      label: 'Visited CSC',
      detail: 'Do not keep 9876543210 here',
      date: '2026-12-20',
      origin: 'user_entered',
    });
    expect(entry.valid).toBe(true);
    expect(entry.entry.isOfficialStatus).toBe(false);
    expect(entry.entry.detail).not.toContain('9876543210');
  });

  it('enforces role permissions and records versioned amendment history + audit entry', () => {
    expect(canPerformRoleAction('citizen', 'check_duplicates')).toBe(true);
    expect(canPerformRoleAction('citizen', 'amend_record_status')).toBe(false);
    expect(canPerformRoleAction('reviewer', 'amend_record_status')).toBe(true);

    const denied = applyRuleReviewAction({
      record: RULE_RECORDS[0],
      action: 'amend_status',
      nextStatus: 'stale',
      note: 'Needs refresh against latest circular',
      role: 'citizen',
    });
    expect(denied.ok).toBe(false);

    const allowed = applyRuleReviewAction({
      record: RULE_RECORDS[0],
      action: 'amend_status',
      nextStatus: 'stale',
      note: 'Flagged after review; contact redacted 9876543210',
      role: 'reviewer',
      now: new Date('2026-12-27T00:00:00Z'),
    });
    expect(allowed.ok).toBe(true);
    expect(allowed.record.verificationStatus).toBe('stale');
    expect(allowed.record.amendmentHistory.length).toBe(RULE_RECORDS[0].amendmentHistory.length + 1);
    expect(allowed.auditEntry.redactionCount).toBeGreaterThanOrEqual(1);
    expect(allowed.auditEntry.summary).not.toContain('9876543210');
  });

  it('calculates required-vs-optional evidence progress and builds a redacted printable summary', () => {
    const requiredId = EVIDENCE_ITEMS.find((item) => item.requirement === 'required').id;
    const progress = computeJourneyProgress([requiredId]);
    expect(progress.requiredDone).toBe(1);
    expect(progress.optionalDone).toBe(0);
    expect(progress.totalCount).toBe(EVIDENCE_ITEMS.length);

    const summary = buildPrintableSummary({
      readinessInput: { stateOrUt: 'Bihar', occupation: 'construction' },
      profiles: [{ id: 'p1', label: 'Entry 9876543210', portal: 'eshram', stateOrUt: 'Bihar', maskedRefLast4: '123456789' }],
      checkedEvidenceIds: [requiredId],
      chronology: [{ date: '2026-12-26', origin: 'user_entered', label: 'Asked helpdesk', detail: 'otp=123456' }],
      rules: RULE_RECORDS,
    });
    expect(summary).toContain('NOT an official application');
    expect(summary).toContain('Last-4 ref: 6789');
    expect(summary).not.toContain('9876543210');
    expect(summary).not.toContain('123456');
  });
});
