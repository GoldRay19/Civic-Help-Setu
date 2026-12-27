import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  INITIAL_DIRECTORY_RECORDS,
  JURISDICTION_LEVELS,
} from '../data/streetFoodHygieneData.js';
import {
  detectSensitiveData,
  redactSensitiveText,
  isSafeHttpUrl,
  evaluateRecordFreshness,
  deriveReviewFlags,
  validateDirectoryRecord,
  detectDuplicates,
  filterDirectoryRecords,
  groupByJurisdiction,
  computeChecklistProgress,
  createStreetFoodHygieneGovernanceEngine,
  verifyAuditChain,
  buildPrintableSummary,
  USER_NOTE_LABEL,
} from './streetFoodHygieneService.js';
import { setCurrentActor, PermissionDeniedError } from './accessControl.js';

const ADMIN = { id: 'admin-test-1', role: 'admin', username: 'Reviewer' };
const CITIZEN = { id: 'citizen-test-1', role: 'citizen', username: 'Vendor' };

beforeEach(() => setCurrentActor(null));
afterEach(() => setCurrentActor(null));

describe('streetFoodHygieneService validation & safety', () => {
  it('validates all seed records without errors or real PII', () => {
    for (const rec of INITIAL_DIRECTORY_RECORDS) {
      const result = validateDirectoryRecord(rec);
      expect(result.valid, `${rec.id}: ${result.errors.join('; ')}`).toBe(true);
      const pii = detectSensitiveData(rec);
      expect(pii.hasSensitiveData, rec.id).toBe(false);
    }
  });

  it('rejects incomplete or invalid records and unsafe URLs', () => {
    const res = validateDirectoryRecord({
      title: 'ab',
      issuingAuthority: '',
      jurisdictionLevel: 'planet',
      jurisdictionName: '',
      category: 'unknown',
      sourceUrl: 'javascript:alert(1)',
      verificationStatus: 'maybe',
      plainSummary: 'short',
    });
    expect(res.valid).toBe(false);
    expect(res.errors.length).toBeGreaterThanOrEqual(7);
    expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpUrl('https://fssai.gov.in/')).toBe(true);
  });

  it('detects and redacts sensitive personal values and credentials', () => {
    const syntheticAadhaar = ['1234', '5678', '9012'].join(' ');
    const syntheticPan = ['ABCDE', '1234', 'F'].join('');
    const syntheticPhone = ['98765', '43210'].join('');
    const syntheticEmail = ['vendor', 'example.invalid'].join('@');
    const syntheticOtp = 'OTP: ' + '482910';
    const syntheticPwd = 'password=' + 'demoOnly';
    const input = `ID ${syntheticAadhaar} PAN ${syntheticPan} ph ${syntheticPhone} mail ${syntheticEmail} ${syntheticOtp} ${syntheticPwd}`;

    const detected = detectSensitiveData(input);
    expect(detected.hasSensitiveData).toBe(true);
    expect(detected.matches.map((m) => m.id)).toEqual(
      expect.arrayContaining(['AADHAAR_NUMBER', 'PAN_NUMBER', 'PHONE_NUMBER', 'EMAIL_ADDRESS', 'OTP_CODE', 'PASSWORD_FIELD'])
    );

    const redacted = redactSensitiveText(input);
    for (const secret of [syntheticAadhaar, syntheticPan, syntheticPhone, syntheticEmail, '482910', 'demoOnly']) {
      expect(redacted).not.toContain(secret);
    }
  });

  it('blocks saving records containing prohibited sensitive data', () => {
    const syntheticPhone = ['98765', '43210'].join('');
    const res = validateDirectoryRecord({
      title: 'Municipal Hygiene Camp Listing',
      issuingAuthority: 'Municipal Health Dept',
      jurisdictionLevel: 'municipal',
      jurisdictionName: 'Sample City',
      category: 'hygiene_training',
      sourceUrl: 'https://fssai.gov.in/',
      verificationStatus: 'unverified',
      plainSummary: `Call desk at ${syntheticPhone} for training slots.`,
    });
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes('prohibited sensitive data'))).toBe(true);
  });
});

describe('freshness, flags, duplicates & jurisdiction separation', () => {
  it('flags expired/stale, superseded, conflicting, and unavailable records accurately', () => {
    const refDate = new Date('2026-12-26T00:00:00.000Z');

    const fresh = evaluateRecordFreshness(
      { lastVerifiedAt: '2026-12-10T00:00:00.000Z', freshnessDaysThreshold: 180, verificationStatus: 'verified' },
      refDate
    );
    expect(fresh.freshnessState).toBe('fresh');
    expect(fresh.isStale).toBe(false);

    const expired = evaluateRecordFreshness(
      { lastVerifiedAt: '2025-01-01T00:00:00.000Z', freshnessDaysThreshold: 180, verificationStatus: 'verified' },
      refDate
    );
    expect(expired.freshnessState).toBe('stale');
    expect(expired.isStale).toBe(true);

    const superseded = evaluateRecordFreshness({ verificationStatus: 'superseded' }, refDate);
    expect(superseded.freshnessState).toBe('superseded');

    const unavailable = evaluateRecordFreshness({ verificationStatus: 'unavailable', lastVerifiedAt: null }, refDate);
    expect(unavailable.freshnessState).toBe('unavailable');

    const conflicting = evaluateRecordFreshness({ verificationStatus: 'conflicting', lastVerifiedAt: '2026-12-01T00:00:00.000Z' }, refDate);
    expect(conflicting.freshnessState).toBe('conflicting');

    const flags = deriveReviewFlags(
      {
        issuingAuthority: '',
        sourceUrl: '',
        lastVerifiedAt: null,
        verificationStatus: 'stale',
        contentType: 'general_guidance',
      },
      refDate
    );
    expect(flags).toEqual(
      expect.arrayContaining(['stale_verification', 'incomplete_metadata', 'missing_last_verified', 'general_guidance_only'])
    );
  });

  it('detects duplicate titles and same-URL entries within the same jurisdiction', () => {
    const dup = detectDuplicates({
      title: 'FoSTaC Food Safety & Hygiene Training Portal (Street Food Track)',
      issuingAuthority: 'FSSAI',
      jurisdictionLevel: 'national',
      jurisdictionName: 'India (All States / UTs)',
      sourceUrl: 'https://fostac.fssai.gov.in/',
    });
    expect(dup.hasPotentialDuplicate).toBe(true);
    expect(dup.matches[0].existingId).toBe('sfh-nat-fostac-training');

    const unique = detectDuplicates({
      title: 'Unique Ward Potable Water Kiosk Verification Notice',
      issuingAuthority: 'Sample Nagar Nigam Water Wing',
      jurisdictionLevel: 'municipal',
      jurisdictionName: 'Unique Sample City',
      sourceUrl: 'https://water.example.gov.in/kiosk-notice',
    });
    expect(unique.hasPotentialDuplicate).toBe(false);
  });

  it('keeps national, state, district, municipal, and agency levels strictly separated', () => {
    const grouped = groupByJurisdiction(INITIAL_DIRECTORY_RECORDS);
    for (const lvl of JURISDICTION_LEVELS) {
      expect(Array.isArray(grouped[lvl.id])).toBe(true);
      expect(grouped[lvl.id].length).toBeGreaterThan(0);
      for (const rec of grouped[lvl.id]) {
        expect(rec.jurisdictionLevel).toBe(lvl.id);
      }
    }

    const municipalOnly = filterDirectoryRecords(INITIAL_DIRECTORY_RECORDS, { jurisdictionLevel: 'municipal' });
    expect(municipalOnly.every((r) => r.jurisdictionLevel === 'municipal')).toBe(true);

    const reviewOnly = filterDirectoryRecords(INITIAL_DIRECTORY_RECORDS, { onlyNeedsReview: true });
    expect(reviewOnly.length).toBeGreaterThanOrEqual(4);
    expect(reviewOnly.every((r) => r.needsReview)).toBe(true);
  });
});

describe('governance permissions, audit chain & printable summary', () => {
  it('denies anonymous and citizen roles from mutating records or reading audit logs', () => {
    const engine = createStreetFoodHygieneGovernanceEngine();

    expect(() =>
      engine.reviewRecord({ recordId: 'sfh-nat-fostac-training', nextStatus: 'stale', reason: 'Unauth test' })
    ).toThrow(PermissionDeniedError);
    expect(() => engine.getAuditLog()).toThrow(PermissionDeniedError);

    setCurrentActor(CITIZEN);
    expect(() =>
      engine.reviewRecord({ recordId: 'sfh-nat-fostac-training', nextStatus: 'stale', reason: 'Citizen test' })
    ).toThrow(PermissionDeniedError);
    expect(() => engine.getAuditLog()).toThrow(PermissionDeniedError);
  });

  it('allows admin to add unique validated records, review statuses, preserve amendments, and verify audit chain', () => {
    setCurrentActor(ADMIN);
    const engine = createStreetFoodHygieneGovernanceEngine();

    const added = engine.proposeOrAddRecord({
      title: 'Pune Zone Clean Water Handwashing Guidance',
      issuingAuthority: 'Municipal Water & Health Desk (Sample)',
      jurisdictionLevel: 'municipal',
      jurisdictionName: 'Pune Municipal Area (Sample)',
      category: 'water_access',
      contentType: 'official_source',
      sourceUrl: 'https://sbmurban.org/sample-guidance',
      verificationStatus: 'unverified',
      plainSummary: 'Sample validated municipal record showing workflow checks without real contact details.',
      reviewerNotes: 'Pending local officer confirmation.',
    });
    expect(added.ok).toBe(true);

    const duplicateAttempt = engine.proposeOrAddRecord({
      title: 'Pune Zone Clean Water Handwashing Guidance',
      issuingAuthority: 'Municipal Water & Health Desk (Sample)',
      jurisdictionLevel: 'municipal',
      jurisdictionName: 'Pune Municipal Area (Sample)',
      category: 'water_access',
      contentType: 'official_source',
      sourceUrl: 'https://sbmurban.org/sample-guidance',
      verificationStatus: 'unverified',
      plainSummary: 'Duplicate entry test to ensure duplicate detection stops insertion.',
    });
    expect(duplicateAttempt.ok).toBe(false);
    expect(duplicateAttempt.duplicates.length).toBeGreaterThan(0);

    const reviewed = engine.reviewRecord({
      recordId: added.record.id,
      nextStatus: 'verified',
      reason: 'Confirmed source link and scope disclaimer.',
    });
    expect(reviewed.verificationStatus).toBe('verified');
    expect(reviewed.amendmentHistory.length).toBe(2);

    const log = engine.getAuditLog();
    expect(log.length).toBe(2);
    expect(verifyAuditChain(log).intact).toBe(true);

    const tampered = log.map((entry, idx) => (idx === 0 ? { ...entry, reason: 'tampered' } : entry));
    expect(verifyAuditChain(tampered).intact).toBe(false);
  });

  it('computes checklist progress and keeps user notes labelled non-official in printable summary', () => {
    const progress = computeChecklistProgress(['ev-jurisdiction-note', 'ev-food-category', 'ev-existing-ref-check']);
    expect(progress.requiredDone).toBe(2);
    expect(progress.optionalDone).toBe(1);
    expect(progress.totalDone).toBe(3);

    const summary = buildPrintableSummary({
      selectedJurisdiction: 'national',
      checkedIds: ['ev-jurisdiction-note'],
      userNotes: [{ id: 'n1', createdAt: '2026-12-26T00:00:00.000Z', text: 'Ask about next FoSTaC session' }],
      filteredRecords: INITIAL_DIRECTORY_RECORDS.slice(0, 2),
    });
    expect(summary.userEnteredNotes[0].label).toBe(USER_NOTE_LABEL);
    expect(summary.includedOfficialAndGuidanceRecords).toHaveLength(2);
    expect(summary.uncheckedRequiredEvidence.length).toBe(4);
  });
});
