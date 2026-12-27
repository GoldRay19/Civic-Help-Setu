import { describe, expect, it } from 'vitest';
import {
  SAMPLE_SCENARIOS,
  SOURCE_RECORDS,
  getCasebookLabel,
} from './catalog.js';
import {
  applyRecordAmendment,
  buildCasebookExportCsv,
  buildCasebookExportJson,
  buildCasebookExportText,
  buildEvidenceChronology,
  buildFollowUpDraft,
  canPerformAction,
  computeChecklistProgress,
  detectDuplicateEvidence,
  detectDuplicateRecords,
  evaluateSourceFreshness,
  filterRecordsByJurisdiction,
  isValidIsoDate,
  validateCaseForm,
  validateEvidenceEntry,
  validateJurisdictionBoundary,
  validatePublicRecord,
} from './casebookEngine.js';

describe('employmentExchangeCasebook engine', () => {
  it('evaluates fresh, stale, superseded, conflicting, unavailable, and incomplete source flags', () => {
    const refDate = '2026-12-27';

    const ncs = SOURCE_RECORDS.find((r) => r.id === 'nat-ncs-portal');
    const ncsFreshness = evaluateSourceFreshness(ncs, refDate);
    expect(ncsFreshness.isFreshVerified).toBe(true);
    expect(ncsFreshness.effectiveStatus).toBe('verified');

    const stateRec = SOURCE_RECORDS.find((r) => r.id === 'state-renewal-window-template');
    const stateFreshness = evaluateSourceFreshness(stateRec, refDate);
    expect(stateFreshness.needsReview).toBe(true);
    expect(stateFreshness.flags).toContain('stale');
    expect(stateFreshness.flags).toContain('incomplete');
    expect(stateFreshness.flags).toContain('conflicting');

    const archived = SOURCE_RECORDS.find((r) => r.id === 'nat-services-discovery-v1');
    expect(evaluateSourceFreshness(archived, refDate).effectiveStatus).toBe('superseded');

    const unavailable = SOURCE_RECORDS.find((r) => r.id === 'municipal-assisted-kiosk');
    expect(evaluateSourceFreshness(unavailable, refDate).flags).toContain('unavailable');
  });

  it('flags records whose verification timestamp expires beyond 180 days or is in the future', () => {
    const expired = evaluateSourceFreshness(
      {
        verificationStatus: 'verified',
        lastVerifiedAt: '2026-01-01',
        completeness: 'complete',
      },
      '2026-12-27',
    );
    expect(expired.flags).toContain('stale');
    expect(expired.effectiveStatus).toBe('stale');

    const future = evaluateSourceFreshness(
      {
        verificationStatus: 'verified',
        lastVerifiedAt: '2027-06-01',
        completeness: 'complete',
      },
      '2026-12-27',
    );
    expect(future.flags).toContain('unverified');
  });

  it('keeps national, state, district, municipal, and agency jurisdictions separated', () => {
    expect(filterRecordsByJurisdiction(SOURCE_RECORDS, 'national').every((r) => r.jurisdictionLevel === 'national')).toBe(true);
    expect(filterRecordsByJurisdiction(SOURCE_RECORDS, 'state').every((r) => r.jurisdictionLevel === 'state')).toBe(true);
    expect(filterRecordsByJurisdiction(SOURCE_RECORDS, 'district').every((r) => r.jurisdictionLevel === 'district')).toBe(true);
    expect(filterRecordsByJurisdiction(SOURCE_RECORDS, 'municipal').every((r) => r.jurisdictionLevel === 'municipal')).toBe(true);
    expect(filterRecordsByJurisdiction(SOURCE_RECORDS, 'agency').every((r) => r.jurisdictionLevel === 'agency')).toBe(true);

    const natRec = SOURCE_RECORDS.find((r) => r.jurisdictionLevel === 'national');
    const boundary = validateJurisdictionBoundary(natRec, 'state');
    expect(boundary.matches).toBe(false);
    expect(boundary.warning).toMatch(/jurisdiction boundary/i);
  });

  it('validates dates, public records, case form, and evidence entries', () => {
    expect(isValidIsoDate('2026-02-28')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('invalid-date')).toBe(false);

    const badPublic = validatePublicRecord({
      title: '',
      issuingAuthority: '',
      jurisdictionLevel: 'planet',
      sourceUrl: 'http://insecure.example',
      publicationDate: '2026-05-01',
      effectiveDate: '2026-04-01',
      verificationStatus: 'bogus',
      sourceVersion: '',
    });
    expect(badPublic.valid).toBe(false);
    expect(badPublic.errors.title).toBeTruthy();
    expect(badPublic.errors.jurisdictionLevel).toBeTruthy();
    expect(badPublic.errors.sourceUrl).toBeTruthy();
    expect(badPublic.errors.effectiveDate).toBeTruthy();
    expect(badPublic.errors.verificationStatus).toBeTruthy();

    const goodPublic = validatePublicRecord(SOURCE_RECORDS[0]);
    expect(goodPublic.valid).toBe(true);

    const badForm = validateCaseForm({
      'Last acknowledgement date': '2026-10-10',
      'Follow-up date': '2026-09-01',
      'Profile detail to update': 'Aadhaar 2345 6789 0123',
    });
    expect(badForm.valid).toBe(false);
    expect(badForm.errors['Follow-up date']).toBeTruthy();
    expect(badForm.hasSensitiveWarnings).toBe(true);

    const badEvidence = validateEvidenceEntry({
      date: '2026-12-20',
      documentType: 'Slip',
      summary: 'Tried to claim official approval',
      sourceOrigin: 'official_confirmed',
    });
    expect(badEvidence.valid).toBe(false);
    expect(badEvidence.errors.sourceOrigin).toMatch(/user_entered/i);
  });

  it('detects duplicate public records and duplicate citizen evidence entries', () => {
    const existing = SOURCE_RECORDS[0];
    const dupByTitle = detectDuplicateRecords(SOURCE_RECORDS, {
      id: 'new-dup-1',
      title: existing.title,
      issuingAuthority: existing.issuingAuthority,
      jurisdictionLevel: existing.jurisdictionLevel,
      sourceUrl: 'https://other.gov.in/',
      sourceVersion: 'v9.9',
    });
    expect(dupByTitle.isDuplicate).toBe(true);

    const dupByUrlVer = detectDuplicateRecords(SOURCE_RECORDS, {
      id: 'new-dup-2',
      title: 'Different Title',
      issuingAuthority: 'Different Body',
      jurisdictionLevel: 'state',
      sourceUrl: existing.sourceUrl,
      sourceVersion: existing.sourceVersion,
    });
    expect(dupByUrlVer.isDuplicate).toBe(true);

    const evList = SAMPLE_SCENARIOS[0].evidence;
    const dupEv = detectDuplicateEvidence(evList, {
      id: 'ev-dup',
      date: evList[0].date,
      documentType: evList[0].documentType,
      maskedRef: evList[0].maskedRef,
      summary: 'Different summary text',
    });
    expect(dupEv.isDuplicate).toBe(true);
  });

  it('enforces role permissions and preserves amendment history & audit log', () => {
    expect(canPerformAction('citizen', 'canAmendPublicRecord')).toBe(false);
    expect(canPerformAction('citizen', 'canVerifyPublicRecord')).toBe(false);
    expect(canPerformAction('citizen', 'canMarkOfficiallyConfirmed')).toBe(false);
    expect(canPerformAction('reviewer', 'canAmendPublicRecord')).toBe(true);

    const target = SOURCE_RECORDS.find((r) => r.id === 'state-renewal-window-template');

    const denied = applyRecordAmendment({
      record: target,
      actorRole: 'citizen',
      reviewerNote: 'Attempted unauthorized change to record status.',
      newStatus: 'verified',
      newVersion: 'v1.5',
      verifiedDate: '2026-12-27',
      existingRecords: SOURCE_RECORDS,
    });
    expect(denied.ok).toBe(false);
    expect(denied.error).toMatch(/permission denied/i);

    const shortNote = applyRecordAmendment({
      record: target,
      actorRole: 'reviewer',
      reviewerNote: 'Too short',
      newStatus: 'verified',
      verifiedDate: '2026-12-27',
      existingRecords: SOURCE_RECORDS,
    });
    expect(shortNote.ok).toBe(false);

    const sensitiveNote = applyRecordAmendment({
      record: target,
      actorRole: 'reviewer',
      reviewerNote: 'Verified with OTP 456789 from test account.',
      newStatus: 'verified',
      verifiedDate: '2026-12-27',
      existingRecords: SOURCE_RECORDS,
    });
    expect(sensitiveNote.ok).toBe(false);
    expect(sensitiveNote.error).toMatch(/sensitive data/i);

    const allowed = applyRecordAmendment({
      record: target,
      actorRole: 'reviewer',
      reviewerNote: 'Checked State directory listing on 2026-12-27; still awaiting per-State extracts.',
      newStatus: 'incomplete',
      newVersion: 'v1.5',
      verifiedDate: '2026-12-27',
      existingRecords: SOURCE_RECORDS,
    });
    expect(allowed.ok).toBe(true);
    expect(allowed.updatedRecord.amendmentHistory.length).toBe(target.amendmentHistory.length + 1);
    expect(allowed.auditEntry.actorRole).toBe('reviewer');
    expect(allowed.auditEntry.fieldChanges.sourceVersion).toEqual({ from: 'v1.4', to: 'v1.5' });
  });

  it('tracks checklist progress and keeps backwards-compatible 1/8 = 13%', () => {
    const progress = computeChecklistProgress({ 0: true });
    expect(progress.total).toBe(8);
    expect(progress.percent).toBe(13);
    expect(progress.requiredTotal).toBe(5);
    expect(progress.optionalTotal).toBe(3);
  });

  it('builds chronologically sorted, redacted exports that never claim official status', () => {
    const evidence = [
      {
        id: 'ev-a',
        date: '2026-12-01',
        documentType: 'Portal check',
        maskedRef: 'REF-123456',
        summary: 'Checked portal; accidental email test@example.com',
        sourceOrigin: 'official_confirmed',
      },
      {
        id: 'ev-b',
        date: '2026-12-20',
        documentType: '=Office note',
        maskedRef: 'ACK-9999',
        summary: 'Saved slip with phone 9876543210',
      },
    ];

    const chrono = buildEvidenceChronology(evidence);
    expect(chrono[0].date).toBe('2026-12-20');
    expect(chrono.every((e) => e.sourceOrigin === 'user_entered')).toBe(true);
    expect(chrono[0].summary).not.toContain('9876543210');
    expect(chrono[1].summary).not.toContain('test@example.com');
    expect(chrono[1].maskedRef).toBe('XXXX-3456');

    const textExport = buildCasebookExportText({
      form: { 'State or UT': 'Example State', 'Profile detail to update': 'PAN ABCDE1234F' },
      checked: { 0: true },
      evidence,
      notes: 'OTP 112233 must be redacted',
      records: SOURCE_RECORDS,
      referenceDate: '2026-12-27',
    });
    expect(textExport).toContain('NOT AN OFFICIAL APPLICATION');
    expect(textExport).not.toContain('ABCDE1234F');
    expect(textExport).not.toContain('112233');

    const jsonExport = JSON.parse(
      buildCasebookExportJson({
        form: { 'State or UT': 'Example State' },
        evidence,
        notes: 'Aadhaar 2345 6789 0123',
        records: SOURCE_RECORDS,
        referenceDate: '2026-12-27',
      }),
    );
    expect(jsonExport.isOfficialStatus).toBe(false);
    expect(jsonExport.officialGuarantee).toBe(false);
    expect(jsonExport.notes).not.toContain('2345 6789 0123');

    const csvExport = buildCasebookExportCsv(evidence);
    expect(csvExport).toContain('"\'=Office note"');
    expect(csvExport).not.toContain('9876543210');

    const draft = buildFollowUpDraft({ 'State or UT': 'Example State', 'Profile detail to update': 'user@example.com' });
    expect(draft).not.toContain('user@example.com');
    expect(draft).toContain('independent platform');
  });

  it('provides multilingual labels with English fallback', () => {
    expect(getCasebookLabel('hi', 'userEnteredBadge')).toContain('उपयोगकर्ता');
    expect(getCasebookLabel('fr', 'userEnteredBadge')).toBe('User-entered (not official status)');
  });
});
