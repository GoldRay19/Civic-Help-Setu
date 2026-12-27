import { describe, expect, it } from 'vitest';
import { STORAGE_INVENTORY_ALLOWLIST } from '../../services/sensitiveStorageGuardService.js';
import {
  DEFAULT_REFERENCE_DATE,
  FAILURE_CATEGORIES,
  JURISDICTION_LEVELS,
  SOURCE_RECORDS,
} from './catalog.js';
import {
  applyReviewDecision,
  buildPrintableExceptionSummary,
  canReviewPublicRecords,
  createUserTimelineEntry,
  detectDuplicateRecords,
  evaluateCatalog,
  evaluateSourceRecord,
  filterSourceRecords,
  getEscalationForCategory,
  separateByJurisdiction,
  splitEvidenceForCategory,
  validateSourceRecord,
} from './engine.js';
import { detectSensitiveData, redactSensitiveText, safeOfficialUrl } from './privacy.js';
import {
  RATION_EXCEPTION_STORAGE_KEY,
  clearDraft,
  loadDraft,
  saveDraft,
} from './storage.js';

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
  };
}

describe('rationPortabilityException — data model, provenance & privacy', () => {
  it('validates the bundled catalog with zero schema errors and zero duplicates', () => {
    for (const record of SOURCE_RECORDS) {
      const validation = validateSourceRecord(record);
      expect(validation.valid, `${record.id}: ${validation.errors.join('; ')}`).toBe(true);
    }
    const evaluated = evaluateCatalog(SOURCE_RECORDS, DEFAULT_REFERENCE_DATE);
    expect(evaluated.duplicates.hasDuplicates).toBe(false);
    expect(evaluated.summary.total).toBe(SOURCE_RECORDS.length);
    expect(evaluated.summary.stale).toBeGreaterThanOrEqual(1);
    expect(evaluated.summary.superseded).toBeGreaterThanOrEqual(1);
    expect(evaluated.summary.conflicting).toBeGreaterThanOrEqual(1);
    expect(evaluated.summary.incomplete).toBeGreaterThanOrEqual(1);
    expect(evaluated.summary.unavailable).toBeGreaterThanOrEqual(1);
  });

  it('rejects invalid, incomplete, non-official URL, and PII-containing records', () => {
    const invalid = validateSourceRecord({
      id: 'bad id!',
      title: 'Hi',
      issuingAuthority: '',
      jurisdiction: 'planet',
      sourceUrl: 'https://unofficial-example.com/ration',
      verificationStatus: 'maybe',
      version: 0,
      lastVerifiedAt: '2026-99-99',
      officialStatement: 'Contact 9876543210 or Aadhaar 1234 5678 9012',
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.length).toBeGreaterThanOrEqual(6);
    expect(safeOfficialUrl('javascript:alert(1)')).toBe('');
    expect(safeOfficialUrl('http://nfsa.gov.in/')).toBe('');
    expect(safeOfficialUrl('https://evil.example.com/nfsa.gov.in')).toBe('');
    expect(safeOfficialUrl('https://impds.nic.in/')).toBe('https://impds.nic.in/');
  });

  it('flags expired sources, future verification dates, superseded, conflicting, and unavailable entries', () => {
    const base = { ...SOURCE_RECORDS[0], freshnessWindowDays: 30, lastVerifiedAt: '2026-10-01' };
    const stale = evaluateSourceRecord(base, '2026-12-27');
    expect(stale.isExpired).toBe(true);
    expect(stale.effectiveStatus).toBe('stale');
    expect(stale.canPresentAsCurrentVerified).toBe(false);
    expect(stale.flagReasons).toContain('stale_source');

    const future = evaluateSourceRecord({ ...base, lastVerifiedAt: '2027-02-01' }, '2026-12-27');
    expect(future.isFutureDate).toBe(true);
    expect(future.effectiveStatus).toBe('stale');
    expect(future.flagReasons).toContain('future_verification_date');

    const superseded = evaluateSourceRecord(
      SOURCE_RECORDS.find((r) => r.id === 'RPE-NAT-IMPDS-001-OLD'),
      DEFAULT_REFERENCE_DATE
    );
    expect(superseded.effectiveStatus).toBe('superseded');
    expect(superseded.canPresentAsCurrentVerified).toBe(false);
  });

  it('detects duplicate IDs and normalized metadata fingerprint collisions', () => {
    const first = SOURCE_RECORDS[0];
    const dupId = { ...first };
    const dupFingerprint = { ...first, id: 'RPE-NAT-DUP-999' };
    const report = detectDuplicateRecords([first, dupId, dupFingerprint]);
    expect(report.hasDuplicates).toBe(true);
    expect(report.duplicateIds).toHaveLength(1);
    expect(report.duplicateFingerprints).toHaveLength(1);
  });

  it('strictly separates national, state, district, municipal, and agency records', () => {
    const evaluated = evaluateCatalog(SOURCE_RECORDS, DEFAULT_REFERENCE_DATE).records;
    const grouped = separateByJurisdiction(evaluated);
    for (const level of JURISDICTION_LEVELS) {
      expect(grouped[level].length).toBeGreaterThan(0);
      expect(grouped[level].every((rec) => rec.jurisdiction === level)).toBe(true);
    }
    const districtOnly = filterSourceRecords(evaluated, { jurisdiction: 'district' });
    expect(districtOnly.every((rec) => rec.jurisdiction === 'district')).toBe(true);
    const flaggedOnly = filterSourceRecords(evaluated, { onlyFlagged: true });
    expect(flaggedOnly.every((rec) => rec.requiresReview)).toBe(true);
  });

  it('enforces reviewer permissions using Clerk publicMetadata only and records immutable audit trail', () => {
    const citizenWithAdminEmail = {
      id: 'u-1',
      email: 'admin@dfpd.gov.in',
      publicMetadata: { role: 'citizen' },
    };
    const verifiedAdmin = {
      id: 'admin-1',
      email: 'reviewer@example.org',
      publicMetadata: { role: 'admin' },
    };

    expect(canReviewPublicRecords(null)).toBe(false);
    expect(canReviewPublicRecords(citizenWithAdminEmail)).toBe(false);
    expect(canReviewPublicRecords(verifiedAdmin)).toBe(true);

    const denied = applyReviewDecision({
      records: SOURCE_RECORDS,
      recordId: 'RPE-NAT-ANNA-003',
      expectedRevision: 1,
      decisionStatus: 'verified',
      reviewerNote: 'Checked portal status today.',
      actor: citizenWithAdminEmail,
    });
    expect(denied.ok).toBe(false);
    expect(denied.code).toBe('FORBIDDEN');

    const conflict = applyReviewDecision({
      records: SOURCE_RECORDS,
      recordId: 'RPE-NAT-ANNA-003',
      expectedRevision: 99,
      decisionStatus: 'verified',
      reviewerNote: 'Checked portal status today.',
      actor: verifiedAdmin,
    });
    expect(conflict.ok).toBe(false);
    expect(conflict.code).toBe('CONFLICT');

    const ok = applyReviewDecision({
      records: SOURCE_RECORDS,
      recordId: 'RPE-NAT-ANNA-003',
      expectedRevision: 1,
      decisionStatus: 'verified',
      reviewerNote: 'Checked portal; removed personal phone 9876543210 before logging.',
      actor: verifiedAdmin,
      reviewedAt: '2026-12-27',
    });
    expect(ok.ok).toBe(true);
    expect(ok.record.version).toBe(2);
    expect(ok.record.revision).toBe(2);
    expect(ok.auditEntry.note).toContain('[REDACTED_PHONE]');
    expect(ok.auditEntry.note).not.toContain('9876543210');
    expect(ok.record.amendmentHistory).toHaveLength(2);
  });

  it('detects and redacts sensitive personal data and credentials', () => {
    const sample =
      'Aadhaar 1234 5678 9012, RC No: MH1234567890, OTP is 456789, password: secret, IFSC SBIN0001234, bank account 123456789012, UPI user@oksbi, PAN ABCDE1234F, phone 9876543210, mail a@b.co';
    const detected = detectSensitiveData(sample);
    expect(detected.safe).toBe(false);
    expect(detected.codes).toEqual(
      expect.arrayContaining([
        'AADHAAR',
        'RATION_CARD_NUMBER',
        'OTP_OR_PIN',
        'PASSWORD_OR_SECRET',
        'IFSC_CODE',
        'BANK_ACCOUNT_NUMBER',
        'UPI_ID',
        'PAN',
        'PHONE_NUMBER',
        'EMAIL_ADDRESS',
      ])
    );

    const redacted = redactSensitiveText(sample);
    expect(redacted.redacted).toBe(true);
    expect(redacted.text).not.toContain('1234 5678 9012');
    expect(redacted.text).not.toContain('456789');
    expect(redacted.text).not.toContain('SBIN0001234');
    expect(redacted.text).not.toContain('9876543210');
  });

  it('separates user-entered chronology entries, rejects duplicates, and splits required vs optional evidence', () => {
    const first = createUserTimelineEntry({
      text: 'Visited FPS; OTP 123456 was not shared.',
      date: '2026-12-20',
      existingEntries: [],
    });
    expect(first.ok).toBe(true);
    expect(first.entry.origin).toBe('user_entered');
    expect(first.entry.text).not.toContain('123456');

    const dup = createUserTimelineEntry({
      text: first.entry.text,
      date: '2026-12-20',
      existingEntries: first.entries,
    });
    expect(dup.ok).toBe(false);
    expect(dup.duplicate).toBe(true);

    const evidence = splitEvidenceForCategory(FAILURE_CATEGORIES[0].id);
    expect(evidence.required.every((item) => item.required)).toBe(true);
    expect(evidence.optional.every((item) => !item.required)).toBe(true);

    const { category, steps } = getEscalationForCategory(FAILURE_CATEGORIES[0].id);
    const evaluated = evaluateCatalog(SOURCE_RECORDS, DEFAULT_REFERENCE_DATE).records;
    const summary = buildPrintableExceptionSummary({
      category,
      homeState: 'Bihar',
      destinationState: 'Maharashtra',
      evidenceNotes: { ev_error_wording: 'Timeout error; Aadhaar 1234 5678 9012' },
      checkedEvidence: { ev_visit_date: true },
      timeline: first.entries,
      escalationSteps: steps,
      evaluatedSources: evaluated,
    });
    expect(summary).toContain('NOT an official application');
    expect(summary).toContain('USER-ENTERED CHRONOLOGY (NOT OFFICIALLY CONFIRMED)');
    expect(summary).toContain('VERIFIED OFFICIAL SOURCE REFERENCES');
    expect(summary).toContain('FLAGGED / STALE / CONFLICTING / UNAVAILABLE REFERENCES');
    expect(summary).not.toContain('1234 5678 9012');
  });

  it('registers allowlisted consent-gated storage, blocks sensitive writes, and recovers from corrupt JSON', () => {
    expect(STORAGE_INVENTORY_ALLOWLIST[RATION_EXCEPTION_STORAGE_KEY]).toMatchObject({
      consentRequired: true,
      storageType: 'localStorage',
    });

    const storage = memoryStorage();
    expect(saveDraft({ consentGranted: false, homeState: 'Bihar' }, storage).ok).toBe(false);
    expect(
      saveDraft(
        { consentGranted: true, homeState: 'Bihar', evidenceNotes: { a: '1234 5678 9012' } },
        storage
      ).ok
    ).toBe(false);

    const saved = saveDraft(
      {
        consentGranted: true,
        selectedCategoryId: 'epos_connectivity_outage',
        homeState: 'Bihar',
        destinationState: 'Maharashtra',
        checkedEvidence: { ev_visit_date: true },
        evidenceNotes: { ev_visit_date: '2026-12-20 morning' },
        timeline: [],
      },
      storage
    );
    expect(saved.ok).toBe(true);
    const loaded = loadDraft(storage);
    expect(loaded.recovered).toBe(true);
    expect(loaded.draft.homeState).toBe('Bihar');

    clearDraft(storage);
    expect(loadDraft(storage).recovered).toBe(false);

    storage.setItem(RATION_EXCEPTION_STORAGE_KEY, '{corrupt json');
    const corrupt = loadDraft(storage);
    expect(corrupt.ok).toBe(false);
    expect(corrupt.corrupt).toBe(true);
  });
});
