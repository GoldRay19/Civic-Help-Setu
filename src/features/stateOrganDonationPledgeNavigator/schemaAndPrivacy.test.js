import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES, SYNTHETIC_EDGE_CASE_SOURCES } from './catalog.js';
import {
  buildSanitizedReferenceRecord,
  detectSensitiveContent,
  detectsMedicalEligibilityRequest,
  maskReferenceCode,
  redactSensitiveText,
  sanitizeCsvCell,
  stripForbiddenKeys,
} from './privacy.js';
import {
  FRESHNESS_STATUS,
  HOST_TRUST_TIER,
  SOURCE_AVAILABILITY,
  classifySourceUrl,
  diffDaysUtc,
  evaluateSourceRecord,
  isValidIsoDate,
  validateReferenceEntryInput,
  validateSourceRecord,
} from './schema.js';

describe('schema: dates, URL trust tiers, and source validation', () => {
  it('validates ISO dates and rejects invalid calendar dates', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
    expect(diffDaysUtc('2026-12-01', '2026-12-29')).toBe(28);
    expect(diffDaysUtc('bad', '2026-12-29')).toBeNull();
  });

  it('classifies HTTPS .gov.in/.nic.in, institutional partner hosts, and rejects untrusted/HTTP URLs', () => {
    expect(classifySourceUrl('https://notto.abdm.gov.in/').hostTier).toBe(
      HOST_TRUST_TIER.OFFICIAL_GOV_NIC
    );
    expect(classifySourceUrl('https://sotto.nic.in/').isSafeClickable).toBe(true);

    const partner = classifySourceUrl('https://sottoupdoha.in/');
    expect(partner.hostTier).toBe(HOST_TRUST_TIER.RECOGNIZED_INSTITUTIONAL_PARTNER);
    expect(partner.isSafeClickable).toBe(true);
    expect(partner.isOfficialGovDomain).toBe(false);

    const httpUrl = classifySourceUrl('http://notto.mohfw.gov.in/');
    expect(httpUrl.hostTier).toBe(HOST_TRUST_TIER.UNTRUSTED_OR_INVALID);
    expect(httpUrl.isSafeClickable).toBe(false);

    const untrusted = classifySourceUrl('https://fake-donor-portal.example/form7');
    expect(untrusted.hostTier).toBe(HOST_TRUST_TIER.UNTRUSTED_OR_INVALID);
    expect(untrusted.isSafeClickable).toBe(false);

    const credsUrl = classifySourceUrl('https://user:pass@notto.mohfw.gov.in/');
    expect(credsUrl.isSafeClickable).toBe(false);

    expect(classifySourceUrl('not-a-url').isSafeClickable).toBe(false);
    expect(classifySourceUrl('').isSafeClickable).toBe(false);
  });

  it('evaluates freshness in fail-safe precedence order', () => {
    const base = {
      id: 't1',
      title: 'Test Source',
      authority: 'MoHFW',
      jurisdictionCode: 'NATIONAL',
      departmentId: 'central_mohfw_notto',
      serviceIds: ['new_pledge_online'],
      url: 'https://notto.mohfw.gov.in/',
      availability: SOURCE_AVAILABILITY.ACTIVE,
      completeness: 'complete',
      lastVerifiedDate: '2026-12-20',
    };

    expect(evaluateSourceRecord(base, '2026-12-29').freshnessStatus).toBe(
      FRESHNESS_STATUS.VERIFIED
    );
    expect(
      evaluateSourceRecord({ ...base, lastVerifiedDate: '2026-10-15' }, '2026-12-29')
        .freshnessStatus
    ).toBe(FRESHNESS_STATUS.REVIEW_DUE_SOON);
    expect(
      evaluateSourceRecord({ ...base, lastVerifiedDate: '2027-01-05' }, '2026-12-29')
        .freshnessStatus
    ).toBe(FRESHNESS_STATUS.REVIEW_DUE_SOON);
    expect(
      evaluateSourceRecord({ ...base, lastVerifiedDate: '2026-08-01' }, '2026-12-29')
        .freshnessStatus
    ).toBe(FRESHNESS_STATUS.STALE);
    expect(
      evaluateSourceRecord({ ...base, completeness: 'partial' }, '2026-12-29')
        .freshnessStatus
    ).toBe(FRESHNESS_STATUS.INCOMPLETE);
    expect(
      evaluateSourceRecord(
        { ...base, lastVerifiedDate: '2026-08-01', conflictGroupId: 'c1' },
        '2026-12-29'
      ).freshnessStatus
    ).toBe(FRESHNESS_STATUS.CONFLICTING);
    expect(
      evaluateSourceRecord(
        { ...base, lastVerifiedDate: '', conflictGroupId: 'c1' },
        '2026-12-29'
      ).freshnessStatus
    ).toBe(FRESHNESS_STATUS.MISSING_DATE);

    const unavailable = evaluateSourceRecord(
      { ...base, availability: SOURCE_AVAILABILITY.UNAVAILABLE, lastVerifiedDate: '' },
      '2026-12-29'
    );
    expect(unavailable.freshnessStatus).toBe(FRESHNESS_STATUS.UNAVAILABLE);
    expect(unavailable.isClickable).toBe(false);

    const blockedHost = evaluateSourceRecord(
      { ...base, url: 'https://third-party.test/' },
      '2026-12-29'
    );
    expect(blockedHost.freshnessStatus).toBe(FRESHNESS_STATUS.UNAVAILABLE);
    expect(blockedHost.isClickable).toBe(false);
  });

  it('validates all catalog sources and synthetic edge cases with zero forbidden keys', () => {
    for (const src of [...OFFICIAL_SOURCES, ...SYNTHETIC_EDGE_CASE_SOURCES]) {
      const result = validateSourceRecord(src);
      expect(result.valid, `Source ${src.id} failed: ${result.errors.join('; ')}`).toBe(
        true
      );
    }

    const bad = validateSourceRecord({
      id: 'bad',
      title: 'Bad',
      authority: 'X',
      jurisdictionCode: 'DL',
      departmentId: 'central_mohfw_notto',
      serviceIds: ['new_pledge_online'],
      aadhaarNumber: '123456789012',
      bloodGroup: 'O+',
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.some((e) => e.includes('Forbidden'))).toBe(true);
  });

  it('validates reference entry inputs including custom fallback state', () => {
    expect(
      validateReferenceEntryInput({
        stateCode: 'other_state_ut',
        customStateName: '',
        referenceLabel: 'ab',
        referenceCode: 'X'.repeat(50),
        note: 'N'.repeat(401),
      }).valid
    ).toBe(false);

    const ok = validateReferenceEntryInput({
      stateCode: 'other_state_ut',
      customStateName: 'Assam',
      district: 'Kamrup',
      referenceLabel: 'Saved Form 7 folder',
      referenceCode: 'NOTTO-2026-4821',
      note: 'Told spouse where PDF is kept.',
    });
    expect(ok.valid).toBe(true);
  });
});

describe('privacy: PII redaction, masking, eligibility guard, and CSV safety', () => {
  it('strips forbidden PII, health, and fake-submission keys recursively', () => {
    const cleaned = stripForbiddenKeys({
      stateCode: 'MH',
      aadhaar: '123456789012',
      nested: {
        ok: true,
        bloodGroup: 'B+',
        medicalEligibilityResult: 'eligible',
        items: [{ abhaId: '12-3456-7890-1234', label: 'note' }],
      },
    });
    expect(cleaned).toEqual({
      stateCode: 'MH',
      nested: { ok: true, items: [{ label: 'note' }] },
    });
  });

  it('detects and redacts Aadhaar, ABHA, PAN, email, mobile, OTP, UPI, DL, address, and health details', () => {
    const sample =
      'Aadhaar 2345 6789 0123 ABHA 12-3456-7890-1234 PAN ABCDE1234F email user@example.org phone 9876543210 OTP 482910 UPI demo@okaxis DL MH1220201234567 Flat 402 blood group O+ diagnosed with diabetes';
    const check = detectSensitiveContent(sample);
    expect(check.hasSensitive).toBe(true);
    expect(check.categories.length).toBeGreaterThanOrEqual(8);

    const { sanitizedText, redactedCategories } = redactSensitiveText(sample);
    expect(sanitizedText).not.toContain('2345 6789 0123');
    expect(sanitizedText).not.toContain('12-3456-7890-1234');
    expect(sanitizedText).not.toContain('ABCDE1234F');
    expect(sanitizedText).not.toContain('user@example.org');
    expect(sanitizedText).not.toContain('9876543210');
    expect(sanitizedText).not.toContain('482910');
    expect(sanitizedText).not.toContain('demo@okaxis');
    expect(sanitizedText).not.toContain('MH1220201234567');
    expect(sanitizedText).not.toContain('O+');
    expect(sanitizedText).not.toContain('diabetes');
    expect(redactedCategories.length).toBeGreaterThanOrEqual(8);
  });

  it('masks reference codes down to trailing 4 characters', () => {
    expect(maskReferenceCode('NOTTO-2026-4821')).toBe('[MASKED_REF:***4821]');
    expect(maskReferenceCode('AB')).toBe('[MASKED_REF:***AB]');
    expect(maskReferenceCode('---')).toBe('');
  });

  it('flags medical eligibility screening prompts', () => {
    expect(
      detectsMedicalEligibilityRequest('Am I eligible to donate organs if I have diabetes?')
        .requested
    ).toBe(true);
    expect(
      detectsMedicalEligibilityRequest('Where do I download official Form 7?').requested
    ).toBe(false);
  });

  it('neutralizes spreadsheet formula prefixes in CSV cells', () => {
    expect(sanitizeCsvCell('=cmd|"/C calc"!A0')).toBe('"\'=cmd|""/C calc""!A0"');
    expect(sanitizeCsvCell('+1+1')).toBe('"\'+1+1"');
    expect(sanitizeCsvCell('normal text')).toBe('"normal text"');
  });

  it('sanitizes full reference records and marks local non-official layer', () => {
    const rec = buildSanitizedReferenceRecord(
      {
        stateCode: 'KA',
        district: 'Mysuru',
        referenceLabel: 'Reminder phone 9876543210',
        referenceCode: 'ACK-9999-1234',
        note: 'Blood group A+, saved PDF copy.',
        bloodGroup: 'A+',
      },
      '2026-12-29'
    );
    expect(rec.layer).toBe('local_note');
    expect(rec.verifiedOfficial).toBe(false);
    expect(rec.maskedReference).toBe('[MASKED_REF:***1234]');
    expect(rec.referenceLabel).toContain('[REDACTED-PHONE]');
    expect(rec.note).toContain('[REDACTED-HEALTH-DETAIL]');
    expect(Object.prototype.hasOwnProperty.call(rec, 'bloodGroup')).toBe(false);
    expect(rec.medicalEligibilityFlagged).toBe(true);
  });
});
