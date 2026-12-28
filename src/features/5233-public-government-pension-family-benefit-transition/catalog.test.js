import { describe, expect, it } from 'vitest';
import {
  BASELINE_RECORDS,
  SCHEME_CONTROLS,
  detectSensitiveData,
  redactIdentifiersForExport,
  validateSourceUrl,
} from './catalog.js';
import { SENSITIVE_INPUT_FIXTURES } from './fixtures.js';

describe('Pension Family Transition catalog (#5233)', () => {
  it('grounds every baseline record in a valid HTTPS government/statutory source URL and separated workflows', () => {
    expect(BASELINE_RECORDS.length).toBeGreaterThanOrEqual(9);
    const schemeControlsCovered = new Set();

    for (const rec of BASELINE_RECORDS) {
      expect(rec.stableId).toMatch(/^PFT-/);
      expect(rec.version).toBeGreaterThanOrEqual(1);
      expect(validateSourceUrl(rec.sourceUrl).valid, rec.stableId).toBe(true);
      expect(rec.notificationSteps.length).toBeGreaterThan(0);
      expect(rec.familyBenefitSteps.length).toBeGreaterThan(0);
      expect(rec.accountClosureSteps.length).toBeGreaterThan(0);
      expect(rec.paymentFollowUpSteps.length).toBeGreaterThan(0);
      expect(detectSensitiveData(rec), `No sensitive data in ${rec.stableId}`).toEqual([]);
      schemeControlsCovered.add(rec.schemeControl);
    }

    expect(schemeControlsCovered.has(SCHEME_CONTROLS.CENTRAL_CIVIL)).toBe(true);
    expect(schemeControlsCovered.has(SCHEME_CONTROLS.DEFENCE_SPARSH)).toBe(true);
    expect(schemeControlsCovered.has(SCHEME_CONTROLS.EPFO_STATUTORY)).toBe(true);
    expect(schemeControlsCovered.has(SCHEME_CONTROLS.NPS_PFRDA)).toBe(true);
    expect(schemeControlsCovered.has(SCHEME_CONTROLS.STATE_TREASURY)).toBe(true);
    expect(schemeControlsCovered.has(SCHEME_CONTROLS.BANKING_PDA_CLOSURE)).toBe(true);
  });

  it('blocks sensitive personal identifiers without false positives on generic prose', () => {
    for (const [kind, sample] of Object.entries(SENSITIVE_INPUT_FIXTURES)) {
      expect(detectSensitiveData(sample).length, kind).toBeGreaterThan(0);
    }
    expect(detectSensitiveData('data:image/png;base64,AAAA')).toContain('raw_embedded_file_payload');

    // Legitimate descriptive text must not be flagged
    expect(detectSensitiveData('Confirm Treasury PPO reference and Member UAN status directly.')).toEqual([]);
    expect(detectSensitiveData('Follow Form 14 or Form 10D instructions from 2026.')).toEqual([]);
  });

  it('redacts multiple occurrences of identifiers in exported text', () => {
    const raw = [
      'Aadhaar 1234 5678 9012 and PAN ABCDE1234F',
      'PPO No MH/123456/2020 and A/C 987654321012 IFSC SBIN0001234',
      'Contact +91 9876543210 or family@example.org OTP 123456',
    ].join('\n');

    const redacted = redactIdentifiersForExport(raw);
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('MH/123456/2020');
    expect(redacted).not.toContain('987654321012');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('family@example.org');
    expect(redacted).not.toContain('OTP');
  });

  it('rejects insecure or non-government URLs', () => {
    expect(validateSourceUrl('http://cpao.nic.in/').valid).toBe(false);
    expect(validateSourceUrl('https://cpao.nic.in:8443/').valid).toBe(false);
    expect(validateSourceUrl('https://user:pass@cpao.nic.in/').valid).toBe(false);
    expect(validateSourceUrl('https://unofficial-pension-agent.com/').valid).toBe(false);
  });
});
