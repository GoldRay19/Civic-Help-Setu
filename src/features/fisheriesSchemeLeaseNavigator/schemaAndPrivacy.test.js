import { describe, expect, it } from 'vitest';
import {
  BENEFICIARY_TYPES,
  DEPARTMENT_TRACKS,
  LOCALITY_TIERS,
  SERVICE_VARIATIONS,
  SOURCE_DATA_STATUSES,
  WATERBODY_TYPES,
  isValidIsoDate,
  validateAreaHectares,
  validateDraftCaseInput,
  validateLeaseYears,
  validateOfficialSource,
} from './schema.js';
import {
  cleanShareableUrl,
  detectSensitiveInput,
  escapeCsvCell,
  maskReferenceId,
  redactFisheriesText,
  safeHttpsGovUrl,
  sanitizeCaseRecord,
} from './privacy.js';
import { OFFICIAL_SOURCES, STATE_PROFILES } from './catalog.js';

describe('schema validation', () => {
  it('validates strict ISO calendar dates and rejects impossible dates', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
  });

  it('validates waterbody area in hectares and lease tenure years', () => {
    expect(validateAreaHectares('').valid).toBe(true);
    expect(validateAreaHectares('1.564')).toEqual({ valid: true, value: 1.56, error: '' });
    expect(validateAreaHectares('1.566')).toEqual({ valid: true, value: 1.57, error: '' });
    expect(validateAreaHectares('-2').valid).toBe(false);
    expect(validateAreaHectares('0').valid).toBe(false);
    expect(validateAreaHectares('15000').valid).toBe(false);

    expect(validateLeaseYears('').valid).toBe(true);
    expect(validateLeaseYears('10')).toEqual({ valid: true, value: 10, error: '' });
    expect(validateLeaseYears('0').valid).toBe(false);
    expect(validateLeaseYears('31').valid).toBe(false);
    expect(validateLeaseYears('2.5').valid).toBe(false);
  });

  it('validates every catalog official source shape', () => {
    for (const source of OFFICIAL_SOURCES) {
      const check = validateOfficialSource(source);
      expect(check.valid, `${source.id}: ${check.errors.join(', ')}`).toBe(true);
    }

    expect(
      validateOfficialSource({
        id: 'bad-http',
        title: 'Insecure',
        authority: 'Test',
        jurisdiction: 'Test',
        dataStatus: SOURCE_DATA_STATUSES.ACTIVE,
        lastVerifiedDate: '2026-12-29',
        url: 'http://example.gov.in/',
      }).valid,
    ).toBe(false);
  });

  it('validates draft case inputs with helpful error messages', () => {
    const allowedStates = STATE_PROFILES.map((s) => s.id);
    const bad = validateDraftCaseInput(
      {
        title: 'ab',
        stateId: 'invalid_state',
        serviceVariation: 'bad_service',
        beneficiaryType: BENEFICIARY_TYPES.ALL,
        waterbodyType: WATERBODY_TYPES.ALL,
        localityTier: 'bad_tier',
        departmentTrack: 'bad_dept',
        targetDeadline: '2026-02-30',
        areaHectares: '-1',
        leaseYears: '99',
      },
      allowedStates,
    );
    expect(bad.valid).toBe(false);
    expect(bad.errors.title).toBeTruthy();
    expect(bad.errors.stateId).toBeTruthy();
    expect(bad.errors.serviceVariation).toBeTruthy();
    expect(bad.errors.beneficiaryType).toBeTruthy();
    expect(bad.errors.waterbodyType).toBeTruthy();
    expect(bad.errors.targetDeadline).toBeTruthy();
    expect(bad.errors.areaHectares).toBeTruthy();
    expect(bad.errors.leaseYears).toBeTruthy();

    const ok = validateDraftCaseInput(
      {
        title: 'Block pond lease notice checklist',
        stateId: 'up',
        serviceVariation: SERVICE_VARIATIONS.POND_LEASE_BID,
        beneficiaryType: BENEFICIARY_TYPES.COOPERATIVE_SOCIETY,
        waterbodyType: WATERBODY_TYPES.GRAM_PANCHAYAT_POND,
        localityTier: LOCALITY_TIERS.GRAM_PANCHAYAT,
        departmentTrack: DEPARTMENT_TRACKS.PANCHAYATI_RAJ,
        targetDeadline: '2027-01-15',
        areaHectares: '2.4',
        leaseYears: '10',
      },
      allowedStates,
    );
    expect(ok.valid).toBe(true);
    expect(ok.normalizedAreaHectares).toBe(2.4);
    expect(ok.normalizedLeaseYears).toBe(10);
  });
});

describe('privacy & security guards', () => {
  it('redacts personal info, banking details, OTPs, NFDP IDs, and labeled lease refs', () => {
    const raw =
      'Call 9876543210 or mail fish@example.org. Aadhaar 1234 5678 9012, PAN ABCDE1234F, IFSC SBIN0001234, UPI testuser@oksbi, OTP: 482910, Account No: 123456789012, NFDP-ID: NFDP99887766AB, Lease No: UP2026LSE44, FCS REG: COOP9912Z.';
    expect(detectSensitiveInput(raw)).toBe(true);
    const cleaned = redactFisheriesText(raw);

    expect(cleaned).not.toContain('9876543210');
    expect(cleaned).not.toContain('fish@example.org');
    expect(cleaned).not.toContain('1234 5678 9012');
    expect(cleaned).not.toContain('ABCDE1234F');
    expect(cleaned).not.toContain('SBIN0001234');
    expect(cleaned).not.toContain('testuser@oksbi');
    expect(cleaned).not.toContain('482910');
    expect(cleaned).not.toContain('123456789012');
    expect(cleaned).not.toContain('NFDP99887766AB');
    expect(cleaned).not.toContain('UP2026LSE44');
    expect(cleaned).not.toContain('COOP9912Z');

    expect(cleaned).toContain('[REDACTED_PHONE]');
    expect(cleaned).toContain('[REDACTED_EMAIL]');
    expect(cleaned).toContain('[REDACTED_AADHAAR]');
    expect(cleaned).toContain('[REDACTED_PAN]');
    expect(cleaned).toContain('[REDACTED_IFSC]');
    expect(cleaned).toContain('[REDACTED_UPI]');
    expect(cleaned).toContain('[REDACTED_OTP]');
    expect(cleaned).toContain('[MASKED_REF:**AB]');
    expect(cleaned).toContain('[MASKED_REF:**44]');
    expect(cleaned).toContain('[MASKED_REF:**2Z]');
  });

  it('masks standalone references and strips unsafe HTML', () => {
    expect(maskReferenceId('PATTA-2026-00987K')).toBe('[MASKED_REF:**7K]');
    expect(maskReferenceId('[MASKED_REF:**4B]')).toBe('[MASKED_REF:**4B]');
    expect(redactFisheriesText('<script>alert(1)</script>Check pond notice')).toBe('Check pond notice');
  });

  it('enforces HTTPS-only government URLs and strips query strings for sharing', () => {
    expect(safeHttpsGovUrl('https://dof.gov.in/')).toBe('https://dof.gov.in/');
    expect(safeHttpsGovUrl('http://dof.gov.in/')).toBe('');
    expect(safeHttpsGovUrl('javascript:alert(1)')).toBe('');
    expect(safeHttpsGovUrl('data:text/html,hi')).toBe('');
    expect(cleanShareableUrl('https://dof.gov.in/notices?id=123#top')).toBe('https://dof.gov.in/notices');
  });

  it('neutralizes CSV formula injection payloads', () => {
    expect(escapeCsvCell('=CMD|"/C calc"!A0')).toBe('"\'=CMD|""/C calc""!A0"');
    expect(escapeCsvCell('+1234')).toBe('"\'+1234"');
    expect(escapeCsvCell('-sum(A1:A2)')).toBe('"\'-sum(A1:A2)"');
    expect(escapeCsvCell('@evil')).toBe('"\'@evil"');
    expect(escapeCsvCell('Normal text')).toBe('"Normal text"');
  });

  it('sanitizes full case records including timeline events', () => {
    const out = sanitizeCaseRecord({
      id: 'draft-1',
      title: 'Check phone 9876543210 notice',
      maskedRef: 'APP-2026-7781Q',
      notes: 'Contact fish@example.org',
      timeline: [{ id: 'e1', date: '2026-12-29', stage: 'authority_check', note: 'OTP 556677' }],
    });
    expect(out.title).toContain('[REDACTED_PHONE]');
    expect(out.maskedRef).toBe('[MASKED_REF:**1Q]');
    expect(out.notes).toContain('[REDACTED_EMAIL]');
    expect(out.timeline[0].note).toContain('[REDACTED_OTP]');
  });
});
