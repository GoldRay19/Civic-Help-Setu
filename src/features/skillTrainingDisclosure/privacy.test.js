import { describe, expect, it } from 'vitest';
import {
  buildSafeExportPayload,
  hasPermission,
  neutralizeCsvCell,
  redactSensitiveText,
  resolveRole,
  stripForbiddenKeys,
} from './privacy.js';

describe('privacy — redaction, permissions, and safe exports (#6099)', () => {
  it('redacts passwords, OTPs, Aadhaar, PAN, IFSC, bank numbers, emails, phones, and learner IDs', () => {
    const sample =
      'password=MySecret123 OTP: 482910 Aadhaar 1234 5678 9012 PAN ABCDE1234F IFSC SBIN0001234 ' +
      'account no 1234567890123 email test.user@example.com phone 9876543210 roll no ITI202699';
    const result = redactSensitiveText(sample);

    expect(result.redactedCount).toBeGreaterThanOrEqual(8);
    expect(result.text).toContain('[REDACTED-PASSWORD]');
    expect(result.text).toContain('[REDACTED-OTP]');
    expect(result.text).toContain('[REDACTED-AADHAAR]');
    expect(result.text).toContain('[REDACTED-PAN]');
    expect(result.text).toContain('[REDACTED-IFSC]');
    expect(result.text).toContain('[REDACTED-BANK-ACCOUNT]');
    expect(result.text).toContain('[REDACTED-EMAIL]');
    expect(result.text).toContain('[REDACTED-PHONE]');
    expect(result.text).toContain('[REDACTED-LEARNER-ID]');
    expect(result.text).not.toContain('MySecret123');
    expect(result.text).not.toContain('482910');
    expect(result.text).not.toContain('9876543210');
  });

  it('fails closed to public_viewer for unknown roles and enforces least-privilege permissions', () => {
    expect(resolveRole('admin')).toBe('public_viewer');
    expect(resolveRole(null)).toBe('public_viewer');
    expect(resolveRole('reviewer')).toBe('reviewer');

    expect(hasPermission('public_viewer', 'read_public')).toBe(true);
    expect(hasPermission('public_viewer', 'add_reviewer_note')).toBe(false);
    expect(hasPermission('contributor', 'submit_draft_record')).toBe(true);
    expect(hasPermission('contributor', 'verify_record')).toBe(false);
    expect(hasPermission('reviewer', 'add_reviewer_note')).toBe(true);
    expect(hasPermission('reviewer', 'verify_record')).toBe(false);
    expect(hasPermission('editor', 'verify_record')).toBe(true);
    expect(hasPermission('editor', 'supersede_record')).toBe(false);
    expect(hasPermission('maintainer', 'supersede_record')).toBe(true);
  });

  it('strips forbidden personal-data keys recursively', () => {
    const cleaned = stripForbiddenKeys({
      id: 'REC-1',
      password: 'nope',
      nested: { otp: '1234', safe: 'ok', learnerName: 'hidden' },
    });
    expect(cleaned).toEqual({ id: 'REC-1', nested: { safe: 'ok' } });
  });

  it('neutralizes CSV formula-injection prefixes safely', () => {
    expect(neutralizeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(neutralizeCsvCell('+1+1')).toBe('"\'+1+1"');
    expect(neutralizeCsvCell('@SUM(A1)')).toBe('"\'@SUM(A1)"');
    expect(neutralizeCsvCell('Normal text')).toBe('"Normal text"');
  });

  it('keeps official records separate from redacted private notes in JSON export', () => {
    const payload = buildSafeExportPayload({
      records: [
        { id: 'OFF-1', dataLayer: 'official', verificationStatus: 'verified', title: 'Official' },
        { id: 'UNV-1', dataLayer: 'official', verificationStatus: 'unverified', title: 'Draft' },
        { id: 'USR-1', dataLayer: 'user_note', verificationStatus: 'unverified', title: 'Note' },
      ],
      userNotes: { general: 'Call note OTP 112233' },
      includeUnverified: true,
      role: 'public_viewer',
      exportedAt: '2026-12-27T00:00:00Z',
    });

    expect(payload.includedUnverifiedOfficialRecords).toBe(false);
    expect(payload.officialRecords).toHaveLength(1);
    expect(payload.officialRecords[0].id).toBe('OFF-1');
    expect(payload.userEnteredPrivateNotes.isOfficialStatus).toBe(false);
    expect(payload.userEnteredPrivateNotes.notes.general).toContain('[REDACTED-OTP]');
  });
});
