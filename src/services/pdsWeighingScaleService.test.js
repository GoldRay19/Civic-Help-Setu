import { describe, it, expect, afterEach } from 'vitest';
import { setCurrentActor } from './accessControl.js';
import {
  DEFAULT_REFERENCE_DATE,
  INITIAL_CHANGE_LOG,
  JURISDICTION_LEVELS,
  OFFICIAL_SOURCE_RECORDS,
  RECORD_PROVENANCE,
  SOURCE_SCHEMA_VERSION,
  VERIFICATION_STATUSES,
  buildPrintableSummary,
  checkNeutralLanguage,
  compareReceiptVsScale,
  createChangeLogEntry,
  detectDuplicateSources,
  detectSensitiveData,
  evaluateSourceFreshness,
  exportAuditLogForReviewer,
  filterAndGroupSources,
  redactSensitiveInput,
  reviewPublicSourceRecord,
  submitPublicSourceProposal,
  validateChronologyEntry,
  validateSourceRecord,
  verifyChangeLogIntegrity,
} from './pdsWeighingScaleService.js';

describe('pdsWeighingScaleService (#6122)', () => {
  afterEach(() => {
    setCurrentActor(null);
  });

  it('validates every seeded catalog record and enforces HTTPS on available URLs', () => {
    expect(OFFICIAL_SOURCE_RECORDS.length).toBeGreaterThanOrEqual(15);
    for (const record of OFFICIAL_SOURCE_RECORDS) {
      const result = validateSourceRecord(record);
      expect(result.isValid, `${record.id}: ${result.errors.join('; ')}`).toBe(true);
      if (record.url) {
        expect(record.url.startsWith('https://'), record.id).toBe(true);
      }
      expect(record.amendmentHistory.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('rejects invalid, incomplete, unsafe-URL, and PII-containing source records', () => {
    const bad = validateSourceRecord({
      id: 'X',
      schemaVersion: 'wrong/v99',
      title: '',
      issuingAuthority: '',
      jurisdictionLevel: 'planet',
      jurisdiction: '',
      url: 'javascript:alert(1)',
      lastVerifiedAt: 'not-a-date',
      summary: 'Contact 9876543210 or user@example.org aadhaar 1234 5678 9012',
    });
    expect(bad.isValid).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(6);
    expect(bad.errors.some((e) => e.includes('https://'))).toBe(true);
    expect(bad.errors.some((e) => e.includes('Sensitive personal data'))).toBe(true);
  });

  it('flags stale, superseded, conflicting, incomplete, unavailable, and unverified records', () => {
    const staleEntry = OFFICIAL_SOURCE_RECORDS.find((r) => r.id === 'src-nat-dfpd-tpds');
    expect(evaluateSourceFreshness(staleEntry, DEFAULT_REFERENCE_DATE).effectiveStatus).toBe(VERIFICATION_STATUSES.STALE);

    const agedVerified = {
      ...OFFICIAL_SOURCE_RECORDS.find((r) => r.id === 'src-nat-nfsa-portal'),
      lastVerifiedAt: '2026-01-01',
    };
    const agedCheck = evaluateSourceFreshness(agedVerified, DEFAULT_REFERENCE_DATE);
    expect(agedCheck.isStale).toBe(true);
    expect(agedCheck.effectiveStatus).toBe(VERIFICATION_STATUSES.STALE);
    expect(agedCheck.needsReview).toBe(true);

    expect(evaluateSourceFreshness(OFFICIAL_SOURCE_RECORDS.find((r) => r.id === 'src-state-up-lm-conflict'), DEFAULT_REFERENCE_DATE).effectiveStatus).toBe(VERIFICATION_STATUSES.CONFLICTING);
    expect(evaluateSourceFreshness(OFFICIAL_SOURCE_RECORDS.find((r) => r.id === 'src-dist-lmo-directory-unavailable'), DEFAULT_REFERENCE_DATE).effectiveStatus).toBe(VERIFICATION_STATUSES.UNAVAILABLE);
    expect(evaluateSourceFreshness(OFFICIAL_SOURCE_RECORDS.find((r) => r.id === 'src-state-br-epos'), DEFAULT_REFERENCE_DATE).effectiveStatus).toBe(VERIFICATION_STATUSES.INCOMPLETE);
    expect(evaluateSourceFreshness(OFFICIAL_SOURCE_RECORDS.find((r) => r.id === 'src-nat-consumeraffairs-lm-v1'), DEFAULT_REFERENCE_DATE).effectiveStatus).toBe(VERIFICATION_STATUSES.SUPERSEDED);
  });

  it('keeps national, state, district, municipal, and agency jurisdictions strictly separate', () => {
    const allGrouped = filterAndGroupSources(OFFICIAL_SOURCE_RECORDS, { includeSuperseded: false });
    for (const lvl of JURISDICTION_LEVELS) {
      expect(allGrouped.grouped[lvl.id].length).toBeGreaterThanOrEqual(1);
      for (const rec of allGrouped.grouped[lvl.id]) {
        expect(rec.jurisdictionLevel).toBe(lvl.id);
      }
    }

    const delhiOnly = filterAndGroupSources(OFFICIAL_SOURCE_RECORDS, { stateScope: 'Delhi' });
    expect(delhiOnly.grouped.state.every((r) => r.stateScope === 'Delhi')).toBe(true);
    expect(delhiOnly.grouped.state.some((r) => r.stateScope === 'Maharashtra')).toBe(false);
  });

  it('detects duplicate public source proposals and forces unverified provenance', () => {
    const dup = detectDuplicateSources({
      id: 'new-dup-id',
      title: 'National Food Security Portal (NFSA) — Entitlement & Grievance Directory',
      jurisdictionLevel: 'national',
      jurisdiction: 'All India',
      stateScope: 'All',
      url: 'https://nfsa.gov.in/',
    });
    expect(dup.isDuplicate).toBe(true);

    const rejected = submitPublicSourceProposal({
      title: 'National Food Security Portal (NFSA) — Entitlement & Grievance Directory',
      issuingAuthority: 'DFPD',
      jurisdictionLevel: 'national',
      jurisdiction: 'All India',
      url: 'https://nfsa.gov.in/',
    });
    expect(rejected.ok).toBe(false);
    expect(rejected.errors[0]).toContain('Duplicate');

    const accepted = submitPublicSourceProposal({
      title: 'Example State Legal Metrology Circular Notice',
      issuingAuthority: 'State Legal Metrology Department',
      jurisdictionLevel: 'state',
      jurisdiction: 'Maharashtra',
      url: 'https://example.gov.in/lm-notice',
      summary: 'Reference notice for periodic stamping.',
    });
    expect(accepted.ok).toBe(true);
    expect(accepted.record.schemaVersion).toBe(SOURCE_SCHEMA_VERSION);
    expect(accepted.record.verificationStatus).toBe(VERIFICATION_STATUSES.UNVERIFIED);
    expect(accepted.record.provenance).toBe(RECORD_PROVENANCE.UNVERIFIED_SUBMISSION);
    expect(verifyChangeLogIntegrity(accepted.changeLog).valid).toBe(true);
  });

  it('enforces RBAC permissions, reviewer notes, version bump, and hash-chain integrity', () => {
    const proposed = submitPublicSourceProposal({
      title: 'State FPS Scale Inspection Circular',
      issuingAuthority: 'Department of Civil Supplies',
      jurisdictionLevel: 'state',
      jurisdiction: 'Karnataka',
      url: 'https://ahara.karnataka.gov.in/circular-check',
      summary: 'Example notice.',
    });
    expect(proposed.ok).toBe(true);

    // Unauthenticated denied
    expect(() =>
      reviewPublicSourceRecord({
        recordId: proposed.record.id,
        decision: VERIFICATION_STATUSES.VERIFIED,
        reviewerNote: 'Checked primary notification.',
        records: proposed.records,
        changeLog: proposed.changeLog,
      })
    ).toThrow();

    // Citizen denied
    setCurrentActor({ id: 'cit-1', role: 'citizen' });
    expect(() =>
      reviewPublicSourceRecord({
        recordId: proposed.record.id,
        decision: VERIFICATION_STATUSES.VERIFIED,
        reviewerNote: 'Checked primary notification.',
        records: proposed.records,
        changeLog: proposed.changeLog,
      })
    ).toThrow();

    // Admin requires reviewer note >= 8 chars
    setCurrentActor({ id: 'adm-1', role: 'admin' });
    const missingNote = reviewPublicSourceRecord({
      recordId: proposed.record.id,
      decision: VERIFICATION_STATUSES.VERIFIED,
      reviewerNote: 'ok',
      records: proposed.records,
      changeLog: proposed.changeLog,
    });
    expect(missingNote.ok).toBe(false);

    const approved = reviewPublicSourceRecord({
      recordId: proposed.record.id,
      decision: VERIFICATION_STATUSES.VERIFIED,
      reviewerNote: 'Verified HTTPS government portal notice on review.',
      records: proposed.records,
      changeLog: proposed.changeLog,
    });
    expect(approved.ok).toBe(true);
    expect(approved.record.recordVersion).toBe(2);
    expect(approved.record.amendmentHistory).toHaveLength(2);
    expect(approved.record.verificationStatus).toBe(VERIFICATION_STATUSES.VERIFIED);
    expect(verifyChangeLogIntegrity(approved.changeLog).valid).toBe(true);

    // Detect tampered change log
    const tampered = approved.changeLog.map((e, i) => (i === 1 ? { ...e, note: 'Tampered note' } : e));
    expect(verifyChangeLogIntegrity(tampered).valid).toBe(false);

    // Audit export requires pdsWeighingScale.audit (admin)
    setCurrentActor({ id: 'cit-1', role: 'citizen' });
    expect(() => exportAuditLogForReviewer(approved.changeLog)).toThrow();
    setCurrentActor({ id: 'adm-1', role: 'admin' });
    const exported = exportAuditLogForReviewer(approved.changeLog);
    expect(exported.integrity.valid).toBe(true);
    expect(exported.entries.length).toBeGreaterThanOrEqual(3);

    const nextEntry = createChangeLogEntry({
      action: 'TEST_NOTE',
      targetId: 'x',
      note: 'otp=123456 email test@example.org',
      previousLog: INITIAL_CHANGE_LOG,
    });
    expect(nextEntry.note).not.toContain('123456');
    expect(nextEntry.note).not.toContain('test@example.org');
  });

  it('computes advisory-only receipt vs scale comparison and validates chronology', () => {
    expect(compareReceiptVsScale({}).status).toBe('incomplete');
    expect(compareReceiptVsScale({ receiptKg: -1, scaleKg: 5 }).status).toBe('invalid');

    const diff = compareReceiptVsScale({ receiptKg: 5, scaleKg: 4.8, tareZeroed: 'no', commodity: 'Wheat' });
    expect(diff.status).toBe('difference_noted');
    expect(diff.differenceKg).toBe(0.2);
    expect(diff.percentDifference).toBe(4);
    expect(diff.advisoryNote).toContain('tare');
    expect(diff.disclaimer).toContain('Maximum Permissible Error');

    const okEntry = validateChronologyEntry({
      date: '2026-12-20',
      title: 'Observed receipt weight',
      detail: 'Receipt listed 5 kg wheat; scale display read 4.8 kg.',
    }, []);
    expect(okEntry.isValid).toBe(true);
    expect(okEntry.normalized.provenance).toBe(RECORD_PROVENANCE.USER_ENTERED);
    expect(okEntry.normalized.officialConfirmation).toBe(false);

    const dupEntry = validateChronologyEntry({
      date: '2026-12-20',
      title: 'Observed receipt weight',
      detail: 'Receipt listed 5 kg wheat; scale display read 4.8 kg.',
    }, [okEntry.normalized]);
    expect(dupEntry.isValid).toBe(false);
    expect(dupEntry.errors[0]).toContain('Duplicate');

    const piiEntry = validateChronologyEntry({
      date: '2026-12-20',
      title: 'Call note',
      detail: 'Called 9876543210 with otp=4321 and RC-1234567890',
    }, []);
    expect(piiEntry.isValid).toBe(false);
    expect(checkNeutralLanguage('Dealer is a fraud and cheated').length).toBeGreaterThanOrEqual(2);
    expect(detectSensitiveData('password: secretvalue')).toContain('OTP / password / PIN');
    expect(redactSensitiveInput('IFSC SBIN0001234 mail a@b.com otp=9999')).not.toContain('SBIN0001234');
  });

  it('builds a redacted printable summary keeping user-entered notes distinct from official sources', () => {
    const summary = buildPrintableSummary({
      state: 'Delhi',
      district: 'Central',
      shopArea: 'Ward 5 test@example.org',
      visitDate: '2026-12-20',
      commodity: 'Rice',
      receiptKg: '5',
      scaleKg: '4.7',
      checkedEvidence: { fps_jurisdiction: true, receipt_details: true },
      chronology: [{ date: '2026-12-20', title: 'Receipt saved', detail: 'Phone 9876543210 noted' }],
    });
    expect(summary.text).toContain('NOT official status');
    expect(summary.text).toContain('[user-entered, unverified]');
    expect(summary.text).toContain('https://weights.delhi.gov.in/');
    expect(summary.text).not.toContain('test@example.org');
    expect(summary.text).not.toContain('9876543210');
    expect(summary.completedRequired).toBe(2);
    expect(summary.totalRequired).toBe(5);
  });
});
