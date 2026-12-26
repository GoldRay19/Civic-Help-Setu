import { describe, expect, it } from 'vitest';
import {
  checkNeutralFraming,
  maskReferenceCode,
  redactSensitiveText,
  sanitizePlainText,
  scanSensitiveInput,
  validateSourceUrl,
} from './privacy.js';

describe('drainageCatchmentDesilting privacy & safety helpers (#5450)', () => {
  it('detects and redacts credentials, national IDs, financial identifiers, emails, and phones', () => {
    const sample =
      'otp=482910 email user@example.com phone 9876543210 aadhaar 1234 5678 9012 pan ABCDE1234F ifsc SBIN0001234 upi alice@okaxis';
    const scan = scanSensitiveInput(sample);
    expect(scan.blocked).toBe(true);
    expect(scan.categories).toEqual(
      expect.arrayContaining(['credential', 'email', 'phone', 'aadhaar', 'pan', 'ifsc', 'upi']),
    );

    const redacted = redactSensitiveText(sample);
    expect(redacted.redactionCount).toBeGreaterThanOrEqual(7);
    expect(redacted.text).not.toContain('482910');
    expect(redacted.text).not.toContain('user@example.com');
    expect(redacted.text).not.toContain('9876543210');
    expect(redacted.text).not.toContain('1234 5678 9012');
    expect(redacted.text).not.toContain('ABCDE1234F');
    expect(redacted.text).not.toContain('SBIN0001234');
    expect(redacted.text).not.toContain('alice@okaxis');
  });

  it('validates source URLs safely and blocks dangerous protocols', () => {
    expect(validateSourceUrl('https://portal.mcgm.gov.in')).toMatchObject({
      valid: true,
      isOfficialDomain: true,
      reason: 'ok',
    });
    expect(validateSourceUrl('https://example.org/notes')).toMatchObject({
      valid: true,
      isOfficialDomain: false,
      reason: 'ok',
    });
    expect(validateSourceUrl('javascript:alert(1)')).toMatchObject({
      valid: false,
      reason: 'unsafe_protocol',
    });
    expect(validateSourceUrl('data:text/html,<script>alert(1)</script>')).toMatchObject({
      valid: false,
      reason: 'unsafe_protocol',
    });
    expect(validateSourceUrl('')).toMatchObject({
      valid: false,
      reason: 'missing_url',
    });
  });

  it('flags allegation framing and provides neutral phrasing guidance', () => {
    expect(checkNeutralFraming('Is the schedule updated for Ward A?').hasAllegationFraming).toBe(
      false,
    );
    const flagged = checkNeutralFraming('This looks like a total scam and fraud by officials.');
    expect(flagged.hasAllegationFraming).toBe(true);
    expect(flagged.guidance).toContain('neutral factual questions');
  });

  it('masks acknowledgement references and strips control characters', () => {
    expect(maskReferenceCode('GRV-2026-0412')).toBe('********0412');
    expect(maskReferenceCode('123')).toBe('****');
    expect(sanitizePlainText('Line 1\u0000\u0007Line 2')).toBe('Line 1Line 2');
  });
});
