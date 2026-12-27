import { describe, expect, it } from 'vitest';
import {
  JURISDICTION_LEVELS,
  detectSensitiveData,
  hasRolePermission,
  isValidIsoDate,
  redactUserText,
  safeSourceUrl,
  validateCitizenSubmission,
  validateSourceRecord,
} from './schemas.js';

describe('ferry verification schemas & safeguards', () => {
  it('enforces all five distinct jurisdiction tiers', () => {
    expect(JURISDICTION_LEVELS).toEqual(['national', 'state', 'district', 'municipal', 'agency']);
  });

  it('allows only http/https source URLs without credentials', () => {
    expect(safeSourceUrl('https://iwai.nic.in')).toBe('https://iwai.nic.in/');
    expect(safeSourceUrl('javascript:alert(1)')).toBe('');
    expect(safeSourceUrl('data:text/html,hi')).toBe('');
    expect(safeSourceUrl('ftp://ports.example.gov.in')).toBe('');
    expect(safeSourceUrl('https://user:pass@example.gov.in')).toBe('');
  });

  it('validates ISO calendar dates accurately', () => {
    expect(isValidIsoDate('2026-12-27')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('27-12-2026')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
  });

  it('enforces role permission boundaries between citizen and reviewer', () => {
    expect(hasRolePermission('citizen', 'manage_local_draft')).toBe(true);
    expect(hasRolePermission('citizen', 'add_reviewer_note')).toBe(false);
    expect(hasRolePermission('citizen', 'add_public_record')).toBe(false);
    expect(hasRolePermission('reviewer', 'add_reviewer_note')).toBe(true);
    expect(hasRolePermission('reviewer', 'add_public_record')).toBe(true);
  });

  it('detects and redacts sensitive personal data, OTPs, and bank info', () => {
    const sample =
      'Reach test@example.org or 9876543210, Aadhaar 1234 5678 9012, PAN ABCDE1234F, OTP: 458912, IFSC SBIN0001234, A/C 123456789012';
    const hits = detectSensitiveData(sample);
    expect(hits.length).toBeGreaterThanOrEqual(5);

    const redacted = redactUserText(sample);
    expect(redacted).not.toContain('test@example.org');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('458912');
    expect(redacted).not.toContain('SBIN0001234');
  });

  it('accepts a complete valid source record', () => {
    const result = validateSourceRecord({
      id: 'route-valid-1',
      title: 'Test Crossing',
      issuingAuthority: 'IWAI',
      jurisdiction: 'national',
      sourceUrl: 'https://iwai.nic.in',
      publicationDate: '2026-11-01',
      effectiveDate: '2026-11-05',
      lastVerifiedAt: '2026-12-20',
      verificationStatus: 'verified',
      dataKind: 'official_reference',
    });
    expect(result.valid).toBe(true);
    expect(result.isIncomplete).toBe(false);
    expect(result.errors).toEqual([]);
  });

  it('rejects incomplete, unsafe, user_note, and PII-bearing public records', () => {
    const bad = validateSourceRecord({
      id: '',
      title: 'Bad route',
      issuingAuthority: 'Unknown',
      jurisdiction: 'planet',
      sourceUrl: 'javascript:evil()',
      publicationDate: '2026-12-20',
      effectiveDate: '2026-12-01',
      lastVerifiedAt: '',
      verificationStatus: 'verified',
      dataKind: 'user_note',
      summary: 'Call 9876543210 for tickets',
    });
    expect(bad.valid).toBe(false);
    expect(bad.isIncomplete).toBe(true);
    expect(bad.errors.length).toBeGreaterThanOrEqual(5);
    expect(bad.warnings.some((w) => w.includes('earlier than'))).toBe(true);
  });

  it('allows unavailable records without source URL while flagging them incomplete', () => {
    const unavailable = validateSourceRecord({
      id: 'route-down-1',
      title: 'Unavailable Route',
      issuingAuthority: 'State Port Office',
      jurisdiction: 'state',
      sourceUrl: '',
      publicationDate: '',
      effectiveDate: '',
      lastVerifiedAt: '2026-12-01',
      verificationStatus: 'unavailable',
      dataKind: 'illustrative_demo',
    });
    expect(unavailable.valid).toBe(true);
    expect(unavailable.isIncomplete).toBe(true);
    expect(unavailable.warnings.length).toBeGreaterThanOrEqual(1);
  });

  it('prevents citizen notes from claiming official or verified status', () => {
    const blocked = validateCitizenSubmission({
      routeLabel: 'Jetty A - Jetty B',
      note: 'Boat delayed',
      dataKind: 'official_reference',
      verificationStatus: 'verified',
    });
    expect(blocked.valid).toBe(false);
    expect(blocked.errors.some((e) => e.includes('cannot be marked'))).toBe(true);

    const safe = validateCitizenSubmission({
      routeLabel: 'Jetty A - Jetty B',
      note: 'Board mentioned OTP 123456 — ignoring suspicious notice',
    });
    expect(safe.valid).toBe(true);
    expect(safe.sanitized.dataKind).toBe('user_note');
    expect(safe.sanitized.verificationStatus).toBe('unverified');
    expect(safe.sanitized.note).not.toContain('123456');
    expect(safe.warnings.length).toBeGreaterThan(0);
  });
});
