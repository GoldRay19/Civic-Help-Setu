import { describe, it, expect, beforeEach } from 'vitest';
import {
  maskReferenceForDisplay,
  neutralizeCsvCell,
  sanitizeReportPayload,
  scrubSensitiveText,
} from './privacy.js';
import { clearOverlay, loadOverlay, saveOverlay } from './storage.js';
import { getSafeExternalUrl } from './schemas.js';

describe('privacy scrubbing, URL safety, and storage isolation (#6442)', () => {
  beforeEach(() => {
    clearOverlay();
  });

  it('redacts Aadhaar, ABHA, PAN, email, phone, UHID/MRN, OTP, and patient-linked blood requests', () => {
    const sample =
      'Call 9876543210 or mail person@example.org with Aadhaar 1234 5678 9012, ABHA 91-1234-5678-9012, PAN ABCDE1234F, UHID: HOSP-9988, OTP 456789, patient Rohan needs O+ urgently.';
    const result = scrubSensitiveText(sample);
    expect(result.hasSensitiveData).toBe(true);
    expect(result.sanitized).toContain('[REDACTED-PHONE]');
    expect(result.sanitized).toContain('[REDACTED-EMAIL]');
    expect(result.sanitized).toContain('[REDACTED-AADHAAR]');
    expect(result.sanitized).toContain('[REDACTED-ABHA]');
    expect(result.sanitized).toContain('[REDACTED-PAN]');
    expect(result.sanitized).toContain('[REDACTED-PATIENT-ID]');
    expect(result.sanitized).toContain('[REDACTED-CREDENTIAL]');
    expect(result.sanitized).toContain('[REDACTED-PATIENT-BLOOD-REQUEST]');
    expect(result.sanitized).not.toContain('9876543210');
    expect(result.sanitized).not.toContain('person@example.org');
    expect(result.sanitized).not.toContain('ABCDE1234F');
  });

  it('leaves clean public blood-centre notes untouched', () => {
    const clean = 'Form 28-C renewal note on notice board differs from portal timings.';
    const result = scrubSensitiveText(clean);
    expect(result.hasSensitiveData).toBe(false);
    expect(result.sanitized).toBe(clean);
    expect(maskReferenceForDisplay('MH-DEMO-28C-0001')).toBe('MH-DEMO-28C-0001');
  });

  it('masks sensitive content inside report payloads and tracks redacted types', () => {
    const sanitized = sanitizeReportPayload({
      centreId: 'centre-mh-pun-01',
      category: 'incorrect_contact_hours',
      userLicenceRef: 'OTP 999888',
      summary: 'Contact shown is 9876543210 instead of desk.',
      evidenceNote: 'Checked mail test@example.org',
      supportingSourceUrl: 'https://eraktkosh.mohfw.gov.in',
    });
    expect(sanitized.redactionApplied).toBe(true);
    expect(sanitized.redactedTypes.length).toBeGreaterThanOrEqual(3);
    expect(sanitized.summary).not.toContain('9876543210');
    expect(sanitized.evidenceNote).not.toContain('test@example.org');
    expect(sanitized.userLicenceRef).toBe('[REDACTED-CREDENTIAL]');
  });

  it('redacts sensitive identifiers embedded in supportingSourceUrl query strings', () => {
    const sanitized = sanitizeReportPayload({
      centreId: 'centre-mh-pun-01',
      category: 'broken_or_stale_official_link',
      summary: 'Portal link exposed outdated timings on listing page.',
      supportingSourceUrl: 'https://example.org/status?email=person@example.org&phone=9876543210',
    });
    expect(sanitized.redactionApplied).toBe(true);
    expect(sanitized.redactedTypes).toContain('Email address');
    expect(sanitized.redactedTypes).toContain('Phone / mobile number');
    expect(sanitized.supportingSourceUrl).toContain('[REDACTED-EMAIL]');
    expect(sanitized.supportingSourceUrl).toContain('[REDACTED-PHONE]');
    expect(sanitized.supportingSourceUrl).not.toContain('person@example.org');
    expect(sanitized.supportingSourceUrl).not.toContain('9876543210');
  });

  it('neutralizes CSV spreadsheet formula prefixes', () => {
    expect(neutralizeCsvCell('=1+1')).toBe('"\'=1+1"');
    expect(neutralizeCsvCell('+cmd')).toBe('"\'+cmd"');
    expect(neutralizeCsvCell('-10')).toBe('"\'-10"');
    expect(neutralizeCsvCell('@SUM(A1)')).toBe('"\'@SUM(A1)"');
    expect(neutralizeCsvCell('safe "quoted"')).toBe('"safe ""quoted"""');
  });

  it('allows only HTTPS external URLs', () => {
    expect(getSafeExternalUrl('https://eraktkosh.mohfw.gov.in')).toBe('https://eraktkosh.mohfw.gov.in');
    expect(getSafeExternalUrl('http://eraktkosh.mohfw.gov.in')).toBeNull();
    expect(getSafeExternalUrl('javascript:alert(1)')).toBeNull();
    expect(getSafeExternalUrl('data:text/html,hi')).toBeNull();
  });

  it('persists and clears local overlay cleanly', () => {
    expect(loadOverlay().bookmarkedCentreIds).toEqual([]);
    saveOverlay({
      lowBandwidthMode: true,
      bookmarkedCentreIds: ['centre-mh-pun-01'],
      localReports: [{ id: 'local-1' }],
    });
    const loaded = loadOverlay();
    expect(loaded.lowBandwidthMode).toBe(true);
    expect(loaded.bookmarkedCentreIds).toEqual(['centre-mh-pun-01']);
    expect(loaded.localReports).toHaveLength(1);
    clearOverlay();
    expect(loadOverlay().localReports).toEqual([]);
  });
});
