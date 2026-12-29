// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { detectSensitiveData, escapeCsvCell, redactCivicText, safeHttpsUrl } from './privacy.js';
import {
  daysBetweenIsoDates,
  isStrictHttpsUrl,
  isValidIsoDate,
  validateAdminMappingRule,
  validateComplaintIntake,
  validateFollowUpEntry,
} from './schema.js';
import {
  ADMIN_STORAGE_KEY,
  CITIZEN_STORAGE_KEY,
  loadAdminMappingState,
  loadCitizenState,
} from './storage.js';

describe('schema, privacy, and storage safeguards (#7307)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('validates strict ISO dates and day differences', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
    expect(daysBetweenIsoDates('2026-12-01', '2026-12-29')).toBe(28);
    expect(daysBetweenIsoDates('bad', '2026-12-29')).toBeNull();
  });

  it('allows only credential-free HTTPS URLs', () => {
    expect(isStrictHttpsUrl('https://pgportal.gov.in/')).toBe(true);
    expect(isStrictHttpsUrl('http://pgportal.gov.in/')).toBe(false);
    expect(isStrictHttpsUrl('javascript:alert(1)')).toBe(false);
    expect(isStrictHttpsUrl('https://user:pass@pgportal.gov.in/')).toBe(false);
    expect(safeHttpsUrl('https://pgportal.gov.in/path')).toBe('https://pgportal.gov.in/path');
    expect(safeHttpsUrl('http://example.com')).toBe('');
  });

  it('validates complaint intake and follow-up inputs', () => {
    expect(
      validateComplaintIntake({
        stateId: 'maharashtra',
        localityType: 'urban_ulb',
        categoryId: 'water_supply',
        daysSinceFiled: '10',
      }).valid,
    ).toBe(true);

    const badIntake = validateComplaintIntake({
      stateId: '',
      localityType: 'unknown',
      categoryId: '',
      daysSinceFiled: '-5',
    });
    expect(badIntake.valid).toBe(false);
    expect(badIntake.errors.stateId).toBeTruthy();
    expect(badIntake.errors.daysSinceFiled).toBeTruthy();

    expect(
      validateFollowUpEntry({ title: 'Filed', date: '2026-12-29', stage: 'submitted_official_portal' }).valid,
    ).toBe(true);
    expect(
      validateFollowUpEntry({ title: '', date: '2026-02-31', stage: 'bad' }).valid,
    ).toBe(false);
  });

  it('blocks unverified admin rules claiming verified status', () => {
    const res = validateAdminMappingRule({
      id: 'BAD ID',
      categoryId: '',
      stateId: '',
      localityTypes: [],
      department: 'A',
      localAuthority: 'B',
      jurisdiction: 'C',
      dataStatus: 'verified',
      portalUrl: 'ftp://example.com',
      sourceUrl: '',
      lastVerifiedDate: '',
      changeNote: 'short',
      expectedVersion: 'v-bad',
    });
    expect(res.valid).toBe(false);
    expect(res.errors.id).toBeTruthy();
    expect(res.errors.localityTypes).toBeTruthy();
    expect(res.errors.portalUrl).toBeTruthy();
    expect(res.errors.sourceUrl).toBeTruthy();
    expect(res.errors.lastVerifiedDate).toBeTruthy();
    expect(res.errors.expectedVersion).toBeTruthy();
  });

  it('redacts PII, credentials, complaint refs, and markup', () => {
    const sample =
      '<script>alert(1)</script> Contact test@example.com phone 9876543210 PAN ABCDE1234F OTP 456789 CPGRAMS-2026-12345';
    const cleaned = redactCivicText(sample);
    expect(cleaned).not.toContain('<script>');
    expect(cleaned).not.toContain('test@example.com');
    expect(cleaned).not.toContain('9876543210');
    expect(cleaned).not.toContain('ABCDE1234F');
    expect(cleaned).not.toContain('456789');
    expect(cleaned).not.toContain('CPGRAMS-2026-12345');

    const detected = detectSensitiveData(sample);
    expect(detected.length).toBeGreaterThanOrEqual(4);
    expect(escapeCsvCell('=1+1')).toBe('"\'=1+1"');
  });

  it('recovers gracefully from corrupted localStorage', () => {
    window.localStorage.setItem(CITIZEN_STORAGE_KEY, '{not-json');
    window.localStorage.setItem(ADMIN_STORAGE_KEY, '{bad-json');
    const citizen = loadCitizenState();
    const admin = loadAdminMappingState();
    expect(citizen.warnings.length).toBeGreaterThan(0);
    expect(admin.warnings.length).toBeGreaterThan(0);
    expect(admin.rules.length).toBeGreaterThan(5);
  });
});
