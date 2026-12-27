import { describe, expect, it } from 'vitest';
import {
  assertSingleJurisdictionScope,
  createAmendedRecord,
  createAuditEntry,
  detectSensitiveData,
  evaluateRecordHealth,
  findDuplicateRecords,
  hasPermission,
  isValidHttpsUrl,
  redactSensitiveText,
  USER_ROLES,
  validateAuthorityRecord,
} from './schemas.js';
import { SEEDED_AUTHORITY_RECORDS } from './catalog.js';

const BASE_RECORD = {
  title: 'Example State Board 2026 Revaluation Circular',
  issuingAuthority: 'Example State Examination Board',
  jurisdictionTier: 'state',
  jurisdictionCode: 'IN-EX-BOARD',
  sourceUrl: 'https://example-board.gov.in/revaluation-2026',
  publicationDate: '2026-05-10',
  effectiveDate: '2026-05-12',
  lastVerifiedAt: '2026-12-01',
  verificationStatus: 'unverified',
  processTypes: ['scrutiny', 'revaluation'],
  summary: 'Official circular outlining eligibility, timeline, and fee instructions for example session.',
};

describe('examRevaluationPlanner schemas', () => {
  it('validates HTTPS URLs strictly', () => {
    expect(isValidHttpsUrl('https://www.cbse.gov.in/')).toBe(true);
    expect(isValidHttpsUrl('http://www.cbse.gov.in/')).toBe(false);
    expect(isValidHttpsUrl('javascript:alert(1)')).toBe(false);
    expect(isValidHttpsUrl('not-a-url')).toBe(false);
  });

  it('accepts a valid provenance record and warns when effective date precedes publication', () => {
    const valid = validateAuthorityRecord(BASE_RECORD);
    expect(valid.valid).toBe(true);
    expect(valid.errors).toEqual([]);

    const retro = validateAuthorityRecord({
      ...BASE_RECORD,
      publicationDate: '2026-06-10',
      effectiveDate: '2026-06-01',
    });
    expect(retro.valid).toBe(true);
    expect(retro.warnings.some((w) => /precedes publication/i.test(w))).toBe(true);
  });

  it('rejects incomplete or invalid records', () => {
    const res = validateAuthorityRecord({
      title: 'Hi',
      issuingAuthority: '',
      jurisdictionTier: 'invalid_tier',
      jurisdictionCode: '',
      sourceUrl: 'http://insecure.example.com',
      publicationDate: 'bad-date',
      verificationStatus: 'unknown',
      processTypes: [],
      summary: 'Too short',
    });
    expect(res.valid).toBe(false);
    expect(res.errors.length).toBeGreaterThanOrEqual(7);
  });

  it('detects and redacts sensitive personal data and credentials', () => {
    const sampleId = ['1234', '5678', '9012'].join(' ');
    const sampleOtp = ['otp', ':', '482910'].join(' ');
    const samplePhone = ['98765', '43210'].join('');
    const sampleEmail = ['student.demo', '@example.test'].join('');
    const text = `ID ${sampleId} ${sampleOtp} phone ${samplePhone} mail ${sampleEmail}`;

    const findings = detectSensitiveData(text);
    expect(findings.length).toBeGreaterThanOrEqual(3);

    const redacted = redactSensitiveText(text);
    expect(redacted).not.toContain(sampleId);
    expect(redacted).not.toContain('482910');
    expect(redacted).not.toContain(samplePhone);
    expect(redacted).not.toContain(sampleEmail);
    expect(redacted).toContain('[REDACTED:');
  });

  it('blocks saving records containing sensitive data', () => {
    const sampleId = ['1111', '2222', '3333'].join('-');
    const res = validateAuthorityRecord({
      ...BASE_RECORD,
      summary: `Contains sensitive identifier ${sampleId} that must be blocked.`,
    });
    expect(res.valid).toBe(false);
    expect(res.errors.some((err) => /sensitive information/i.test(err))).toBe(true);
  });

  it('detects duplicate records by normalized URL or matching title+jurisdiction', () => {
    const existing = SEEDED_AUTHORITY_RECORDS;
    const dupUrl = findDuplicateRecords(
      {
        title: 'Different title for CBSE portal',
        issuingAuthority: 'Central Board of Secondary Education (CBSE)',
        jurisdictionCode: 'IN-CENTRAL-CBSE',
        sourceUrl: 'https://www.cbse.gov.in',
      },
      existing
    );
    expect(dupUrl.length).toBe(1);
    expect(dupUrl[0].id).toBe('rec-cbse-national');

    const unique = findDuplicateRecords(BASE_RECORD, existing);
    expect(unique).toEqual([]);
  });

  it('flags stale, expired, conflicting, superseded, unavailable, and incomplete records', () => {
    const now = new Date('2026-12-27T00:00:00.000Z');
    const tnRecord = SEEDED_AUTHORITY_RECORDS.find((r) => r.id === 'rec-dge-tn-state');
    const tnHealth = evaluateRecordHealth(tnRecord, { now });
    expect(tnHealth.effectiveStatus).toBe('stale');
    expect(tnHealth.flags).toContain('stale');
    expect(tnHealth.flags).toContain('expired');
    expect(tnHealth.needsReview).toBe(true);

    const wbRecord = SEEDED_AUTHORITY_RECORDS.find((r) => r.id === 'rec-wbchse-state');
    expect(evaluateRecordHealth(wbRecord, { now }).effectiveStatus).toBe('conflicting');

    const ignou = SEEDED_AUTHORITY_RECORDS.find((r) => r.id === 'rec-ignou-agency');
    expect(evaluateRecordHealth(ignou, { now }).effectiveStatus).toBe('incomplete');

    const regional = SEEDED_AUTHORITY_RECORDS.find((r) => r.id === 'rec-district-office-boundary');
    expect(evaluateRecordHealth(regional, { now }).effectiveStatus).toBe('unavailable');
  });

  it('preserves previous snapshot inside amendmentHistory instead of overwriting', () => {
    const updated = createAmendedRecord(
      { ...BASE_RECORD, id: 'rec-1', version: 1, amendmentHistory: [] },
      { verificationStatus: 'verified', summary: 'Updated verified notice for the active cycle.' },
      { role: USER_ROLES.REVIEWER, reason: 'Annual notice verified', timestamp: '2026-12-20T00:00:00.000Z' }
    );
    expect(updated.version).toBe(2);
    expect(updated.amendmentHistory).toHaveLength(1);
    expect(updated.amendmentHistory[0].version).toBe(1);
    expect(updated.amendmentHistory[0].verificationStatus).toBe('unverified');
    expect(updated.amendmentHistory[0].changeReason).toBe('Annual notice verified');
  });

  it('enforces least-privilege role permissions and single-jurisdiction boundary checks', () => {
    expect(hasPermission(USER_ROLES.VIEWER, 'canCreateRecord')).toBe(false);
    expect(hasPermission(USER_ROLES.CONTRIBUTOR, 'canCreateRecord')).toBe(true);
    expect(hasPermission(USER_ROLES.CONTRIBUTOR, 'canChangeVerificationStatus')).toBe(false);
    expect(hasPermission(USER_ROLES.REVIEWER, 'canChangeVerificationStatus')).toBe(true);

    const mixed = assertSingleJurisdictionScope([
      { jurisdictionCode: 'IN-CENTRAL-CBSE' },
      { jurisdictionCode: 'IN-MH-MSBSHSE' },
    ]);
    expect(mixed.isSingleBoundary).toBe(false);

    const single = assertSingleJurisdictionScope([
      { jurisdictionCode: 'IN-CENTRAL-CBSE' },
      { jurisdictionCode: 'IN-CENTRAL-CBSE' },
    ]);
    expect(single.isSingleBoundary).toBe(true);
  });

  it('redacts sensitive data in audit log entries', () => {
    const samplePhone = ['91234', '56789'].join('');
    const entry = createAuditEntry({
      action: 'note_added',
      recordId: 'rec-1',
      actorRole: USER_ROLES.REVIEWER,
      summary: `Contacted desk ${samplePhone}`,
    });
    expect(entry.summary).not.toContain(samplePhone);
    expect(entry.summary).toContain('[REDACTED:phone]');
  });

  it('ensures seeded catalog contains no sensitive personal identifiers or emails', () => {
    for (const rec of SEEDED_AUTHORITY_RECORDS) {
      const text = [rec.title, rec.summary, rec.feePolicyNote, rec.deadlinePolicyNote, rec.reviewerNotes].join(' ');
      expect(detectSensitiveData(text)).toEqual([]);
      expect(isValidHttpsUrl(rec.sourceUrl)).toBe(true);
    }
  });
});
