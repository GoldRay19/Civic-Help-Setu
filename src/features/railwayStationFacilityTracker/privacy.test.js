import { describe, expect, it } from 'vitest';
import {
  canPerformAction,
  detectSensitiveData,
  escapeCsvCell,
  sanitizeForLog,
  sanitizeRailwayText,
  stripUrlForSharing,
} from './privacy.js';

describe('privacy and data minimization', () => {
  it('detects and redacts OTPs, passwords, bank/IFSC, PNR, and disability cert IDs', () => {
    const sample =
      'password=MySecret123 OTP: 482910 IFSC SBIN0001234 account 123456789012 PNR 2345678901 UDID MH0120260001';
    const check = detectSensitiveData(sample);
    expect(check.hasSensitiveData).toBe(true);
    const codes = check.findings.map((f) => f.code);
    expect(codes).toContain('password_or_otp');
    expect(codes).toContain('bank_account');
    expect(codes).toContain('pnr_or_ticket');
    expect(codes).toContain('medical_or_disability_cert');

    const clean = sanitizeRailwayText(sample);
    expect(clean).not.toContain('MySecret123');
    expect(clean).not.toContain('482910');
    expect(clean).not.toContain('SBIN0001234');
    expect(clean).not.toContain('2345678901');
    expect(clean).not.toContain('MH0120260001');
  });

  it('reuses shared redaction for emails, phones, Aadhaar, and PAN', () => {
    const sample = 'Call 9876543210 or email demo@example.com Aadhaar 2345 6789 0123 PAN ABCDE1234F';
    const clean = sanitizeRailwayText(sample);
    expect(clean).toContain('[REDACTED_PHONE]');
    expect(clean).toContain('[REDACTED_EMAIL]');
    expect(clean).toContain('[REDACTED_AADHAAR]');
    expect(clean).toContain('[REDACTED_PAN]');
  });

  it('strips prohibited keys recursively in sanitizeForLog', () => {
    const redacted = sanitizeForLog({
      recordId: 'nat-railmadad-lifts',
      otp: '999999',
      bankAccount: '000111222333',
      nested: {
        password: 'secret',
        note: 'Safe note with email test@example.org',
      },
    });
    expect(redacted.otp).toBe('[REDACTED_BLOCKED_FIELD]');
    expect(redacted.bankAccount).toBe('[REDACTED_BLOCKED_FIELD]');
    expect(redacted.nested.password).toBe('[REDACTED_BLOCKED_FIELD]');
    expect(redacted.nested.note).toContain('[REDACTED_EMAIL]');
  });

  it('neutralizes CSV formula injection and strips query strings from URLs', () => {
    expect(escapeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(escapeCsvCell('+1+2')).toBe('"\'+1+2"');
    expect(stripUrlForSharing('https://railmadad.indianrailways.gov.in/path?token=abc#frag')).toBe(
      'https://railmadad.indianrailways.gov.in/path',
    );
  });

  it('enforces citizen vs reviewer permissions', () => {
    expect(canPerformAction('citizen', 'view_records')).toBe(true);
    expect(canPerformAction('citizen', 'add_user_note')).toBe(true);
    expect(canPerformAction('citizen', 'add_reviewer_note')).toBe(false);
    expect(canPerformAction('citizen', 'mark_record_status')).toBe(false);

    expect(canPerformAction('reviewer', 'add_reviewer_note')).toBe(true);
    expect(canPerformAction('reviewer', 'mark_record_status')).toBe(true);
    expect(canPerformAction('unknown', 'view_records')).toBe(false);
  });
});
