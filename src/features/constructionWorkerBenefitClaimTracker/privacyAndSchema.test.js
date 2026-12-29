import { describe, it, expect, beforeEach } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  isValidIsoDate,
  isOfficialUrl,
  validateCatalogSources,
  validateDecisionInput,
} from './schema.js';
import {
  detectSensitiveData,
  redactSensitiveText,
  stripDisallowedUploadFields,
} from './privacy.js';
import {
  STORAGE_KEY,
  saveTrackerState,
  loadTrackerState,
  clearTrackerState,
} from './storage.js';

describe('schema, privacy, and consent-gated storage (#6944)', () => {
  beforeEach(() => {
    clearTrackerState();
  });

  it('validates every bundled source record in catalog.js', () => {
    const result = validateCatalogSources(OFFICIAL_SOURCES);
    expect(result.errors).toEqual([]);
    expect(result.valid).toBe(true);
  });

  it('accepts official HTTPS .gov.in/.nic.in and allow-listed state board hosts only', () => {
    expect(isOfficialUrl('https://labour.gov.in/')).toBe(true);
    expect(isOfficialUrl('https://edistrict.delhigovt.nic.in/')).toBe(true);
    expect(isOfficialUrl('https://mahabocw.in/en/')).toBe(true);
    expect(isOfficialUrl('https://upbocw.in/')).toBe(true);

    expect(isOfficialUrl('http://labour.gov.in/')).toBe(false);
    expect(isOfficialUrl('https://user:pass@labour.gov.in/')).toBe(false);
    expect(isOfficialUrl('javascript:alert(1)')).toBe(false);
    expect(isOfficialUrl('https://example.com/bocw')).toBe(false);
  });

  it('validates calendar dates and decision inputs strictly', () => {
    expect(isValidIsoDate('2026-12-28')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('28-12-2026')).toBe(false);

    expect(validateDecisionInput({ workerAge: '30', workedDaysLast12Months: '95' }).valid).toBe(true);
    expect(validateDecisionInput({ workerAge: '10', workedDaysLast12Months: '400' }).valid).toBe(false);
  });

  it('detects and redacts sensitive worker, identity, financial, and credential patterns', () => {
    const sample =
      'Aadhaar 2345 6789 0123 PAN ABCDE1234F phone 9876543210 email test@example.com IFSC SBIN0001234 UPI worker@oksbi UAN 100200300400 OTP 123456 BOCW-2026-12345 name: Sita Devi';
    const detected = detectSensitiveData(sample);
    expect(detected.hasSensitiveData).toBe(true);
    expect(detected.categories.length).toBeGreaterThanOrEqual(5);

    const redacted = redactSensitiveText(sample);
    expect(redacted.redacted).toBe(true);
    expect(redacted.text).not.toContain('2345 6789 0123');
    expect(redacted.text).not.toContain('ABCDE1234F');
    expect(redacted.text).not.toContain('9876543210');
    expect(redacted.text).not.toContain('test@example.com');
    expect(redacted.text).not.toContain('SBIN0001234');
    expect(redacted.text).not.toContain('worker@oksbi');
    expect(redacted.text).not.toContain('123456');
    expect(redacted.text).not.toContain('Sita Devi');
  });

  it('strips disallowed upload keys from payloads', () => {
    const { clean, strippedKeys } = stripDisallowedUploadFields({
      jurisdictionId: 'delhi',
      file: 'secret.pdf',
      aadhaarCopy: 'scan.png',
      bankPassbook: 'passbook.jpg',
      otp: '9999',
    });
    expect(clean).toEqual({ jurisdictionId: 'delhi' });
    expect(strippedKeys).toEqual(['file', 'aadhaarCopy', 'bankPassbook', 'otp']);
  });

  it('refuses to save without explicit consent and redacts before saving with consent', () => {
    const denied = saveTrackerState({ notes: 'hello' }, { consentGiven: false });
    expect(denied.saved).toBe(false);
    expect(denied.reason).toBe('consent_required');
    expect(loadTrackerState()).toBeNull();

    const saved = saveTrackerState(
      {
        jurisdictionId: 'delhi',
        notes: 'Call 9876543210 with Aadhaar 2345 6789 0123',
        aadhaarCopy: 'should-be-stripped',
      },
      { consentGiven: true },
    );
    expect(saved.saved).toBe(true);
    expect(saved.redactedFields).toContain('notes');
    expect(saved.redactedFields).toContain('aadhaarCopy');

    const loaded = loadTrackerState();
    expect(loaded).not.toBeNull();
    expect(loaded.notes).not.toContain('9876543210');
    expect(loaded.notes).not.toContain('2345 6789 0123');
    expect(loaded.aadhaarCopy).toBeUndefined();

    clearTrackerState();
    expect(STORAGE_KEY).toContain('construction_worker');
    expect(loadTrackerState()).toBeNull();
  });
});
