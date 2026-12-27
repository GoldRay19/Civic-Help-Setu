import { describe, expect, it } from 'vitest';
import {
  JURISDICTION_LEVELS,
  PERMISSIONS,
  ROLES,
  appendAuditEntry,
  checkJurisdictionSeparation,
  computeDaysSinceVerified,
  createReviewerNote,
  detectSensitiveContent,
  evaluateRecordHealth,
  findDuplicateRecords,
  hasPermission,
  isValidIsoDate,
  isValidOfficialUrl,
  redactSensitiveText,
  resolveRole,
  sanitizeLogPayload,
  validateEvidenceEntry,
  validateRuleRecord,
} from './schemas.js';

const VALID_RECORD = {
  id: 'test-rule-1',
  title: 'Example University Migration Notice',
  issuingAuthority: 'Example State University Registrar',
  jurisdictionLevel: 'agency_specific',
  jurisdictionName: 'Example State — Example University',
  certificateType: 'migration_certificate',
  programmeScope: 'UG/PG',
  sourceUrl: 'https://www.ugc.gov.in/',
  sourceTier: 'verified_official',
  effectiveDate: '2026-06-01',
  lastVerifiedAt: '2026-10-01',
  verificationStatus: 'verified',
  summary: 'Published reference notice.',
};

describe('universityMigrationChecklist schemas (#6097)', () => {
  it('validates complete provenance records and rejects missing/invalid fields', () => {
    expect(validateRuleRecord(VALID_RECORD).valid).toBe(true);

    const missing = validateRuleRecord({ id: 'x' });
    expect(missing.valid).toBe(false);
    expect(missing.errors.some((e) => e.includes('issuing authority'))).toBe(true);
    expect(missing.errors.some((e) => e.includes('jurisdiction level'))).toBe(true);
    expect(missing.errors.some((e) => e.includes('source URL'))).toBe(true);

    const reversedDates = validateRuleRecord({
      ...VALID_RECORD,
      effectiveDate: '2026-10-10',
      lastVerifiedAt: '2026-09-01',
    });
    expect(reversedDates.valid).toBe(false);
    expect(reversedDates.errors.some((e) => e.includes('cannot precede'))).toBe(true);

    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-12-27')).toBe(true);
    expect(isValidOfficialUrl('http://example.gov.in/')).toBe(false);
    expect(isValidOfficialUrl('javascript:alert(1)')).toBe(false);
    expect(isValidOfficialUrl('https://www.digilocker.gov.in/')).toBe(true);
  });

  it('rejects and redacts sensitive personal data and credentials', () => {
    const sample = 'My Aadhaar 1234 5678 9012, OTP is 456789, PAN ABCDE1234F, email test@example.com, mobile 9876543210';
    const detected = detectSensitiveContent(sample);
    expect(detected).toContain('aadhaar');
    expect(detected).toContain('otp_password');
    expect(detected).toContain('pan');
    expect(detected).toContain('email');
    expect(detected).toContain('phone');

    const redacted = redactSensitiveText(sample);
    expect(redacted.redacted).toBe(true);
    expect(redacted.text).not.toContain('1234 5678 9012');
    expect(redacted.text).not.toContain('456789');
    expect(redacted.text).not.toContain('ABCDE1234F');
    expect(redacted.text).not.toContain('9876543210');

    const recordWithPii = validateRuleRecord({ ...VALID_RECORD, summary: 'Contact 9876543210 now' });
    expect(recordWithPii.valid).toBe(false);

    const sanitized = sanitizeLogPayload({
      password: 'secret-value',
      note: 'Aadhaar 1234-5678-9012 submitted',
    });
    expect(sanitized.password).toBe('[REDACTED_KEY]');
    expect(sanitized.note).toContain('[REDACTED:AADHAAR]');
  });

  it('detects stale, conflicting, incomplete, unavailable, and superseded health states', () => {
    const now = new Date('2026-12-27T00:00:00Z');
    expect(computeDaysSinceVerified('2026-04-01', now)).toBeGreaterThan(180);

    expect(evaluateRecordHealth(VALID_RECORD, now).effectiveStatus).toBe('verified');
    expect(
      evaluateRecordHealth({ ...VALID_RECORD, lastVerifiedAt: '2026-01-01' }, now).flags
    ).toContain('stale');
    expect(
      evaluateRecordHealth({ ...VALID_RECORD, conflictsWithIds: ['other'] }, now).effectiveStatus
    ).toBe('conflicting');
    expect(
      evaluateRecordHealth({ ...VALID_RECORD, sourceUrl: '', verificationStatus: 'incomplete' }, now).effectiveStatus
    ).toBe('incomplete');
    expect(
      evaluateRecordHealth({ ...VALID_RECORD, verificationStatus: 'unavailable' }, now).effectiveStatus
    ).toBe('unavailable');
    expect(
      evaluateRecordHealth({ ...VALID_RECORD, supersededById: 'v2' }, now).effectiveStatus
    ).toBe('superseded');
  });

  it('detects exact and near-duplicate records within the same jurisdiction', () => {
    const exactDup = { ...VALID_RECORD, id: 'test-rule-2' };
    const dupMatches = findDuplicateRecords(exactDup, [VALID_RECORD]);
    expect(dupMatches).toHaveLength(1);
    expect(dupMatches[0].recordId).toBe('test-rule-1');

    const distinctState = {
      ...VALID_RECORD,
      id: 'test-rule-3',
      jurisdictionName: 'Different State',
      sourceUrl: 'https://www.du.ac.in/',
      title: 'Different university transfer procedure',
    };
    expect(findDuplicateRecords(distinctState, [VALID_RECORD])).toHaveLength(0);
  });

  it('keeps all 5 jurisdiction tiers separate and alerts on cross-state mixes', () => {
    expect(JURISDICTION_LEVELS).toEqual([
      'national',
      'state',
      'district',
      'municipal',
      'agency_specific',
    ]);
    const separation = checkJurisdictionSeparation([
      { ...VALID_RECORD, id: 'n1', jurisdictionLevel: 'national', jurisdictionName: 'India' },
      { ...VALID_RECORD, id: 's1', jurisdictionLevel: 'state', jurisdictionName: 'Maharashtra' },
      { ...VALID_RECORD, id: 's2', jurisdictionLevel: 'state', jurisdictionName: 'Tamil Nadu' },
      { ...VALID_RECORD, id: 'd1', jurisdictionLevel: 'district', jurisdictionName: 'District X' },
      { ...VALID_RECORD, id: 'm1', jurisdictionLevel: 'municipal', jurisdictionName: 'City Y' },
    ]);
    expect(separation.buckets.national).toHaveLength(1);
    expect(separation.buckets.state).toHaveLength(2);
    expect(separation.buckets.district).toHaveLength(1);
    expect(separation.buckets.municipal).toHaveLength(1);
    expect(separation.crossStateAlerts).toHaveLength(1);
  });

  it('enforces least-privilege permissions and fail-closed role resolution', () => {
    expect(resolveRole('unknown-role')).toBe(ROLES.PUBLIC_VIEWER);
    expect(resolveRole(undefined)).toBe(ROLES.PUBLIC_VIEWER);
    expect(hasPermission(ROLES.PUBLIC_VIEWER, PERMISSIONS.AMEND_PUBLIC_RECORD)).toBe(false);
    expect(hasPermission(ROLES.REVIEWER, PERMISSIONS.ADD_REVIEWER_NOTE)).toBe(true);
    expect(hasPermission(ROLES.REVIEWER, PERMISSIONS.AMEND_PUBLIC_RECORD)).toBe(false);
    expect(hasPermission(ROLES.EDITOR, PERMISSIONS.AMEND_PUBLIC_RECORD)).toBe(true);

    const noteResult = createReviewerNote({
      role: 'invalid_role',
      note: 'Check official notice, ignore OTP 999999',
    });
    expect(noteResult.ok).toBe(true);
    expect(noteResult.note.actorRole).toBe(ROLES.PUBLIC_VIEWER);
    expect(noteResult.note.wasRedacted).toBe(true);

    const audit = appendAuditEntry([], {
      actorRole: ROLES.EDITOR,
      action: 'amended',
      recordId: 'test-rule-1',
      summary: 'Updated note; phone 9876543210 removed',
      after: { aadhaarNumber: '123456789012' },
    });
    expect(audit[0].summary).not.toContain('9876543210');
    expect(audit[0].after.aadhaarNumber).toBe('[REDACTED_KEY]');
  });

  it('validates and redacts citizen-entered evidence chronology entries', () => {
    expect(validateEvidenceEntry({ summary: '' }).valid).toBe(false);
    expect(validateEvidenceEntry({ summary: 'Valid note', date: '2026-99-99' }).valid).toBe(false);
    const cleaned = validateEvidenceEntry({
      summary: 'Spoke with clerk; avoid saving 1234 5678 9012',
      date: '2026-12-20',
    });
    expect(cleaned.valid).toBe(true);
    expect(cleaned.wasRedacted).toBe(true);
    expect(cleaned.sanitizedSummary).not.toContain('1234 5678 9012');
  });
});
