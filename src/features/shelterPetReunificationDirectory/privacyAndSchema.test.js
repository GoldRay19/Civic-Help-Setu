import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES, PROVIDER_DIRECTORY } from './catalog.js';
import {
  detectPetSensitiveData,
  redactDraftObject,
  redactPetSensitiveText,
  safeStrippedUrl,
  sanitizeCoarseArea,
} from './privacy.js';
import {
  isOfficialHttpsUrl,
  isValidIsoDate,
  validateCommunityReportInput,
  validateOfficialSource,
  validateProviderRecord,
} from './schema.js';

describe('shelterPetReunificationDirectory privacy safeguards', () => {
  it('redacts owner personal details, phone, email, Aadhaar, PAN, UPI, microchip IDs, and exact GPS/addresses', () => {
    const raw =
      'Owner: Anita Rao, phone +91 9876543210, email anita@example.org, Aadhaar 1234 5678 9012, microchip: 985112003456789, House No. 14B, near 28.6139, 77.2090, OTP: 452190, IFSC SBIN0001234';
    const redacted = redactPetSensitiveText(raw);

    expect(redacted).not.toContain('Anita Rao');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('anita@example.org');
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('985112003456789');
    expect(redacted).not.toContain('House No. 14B');
    expect(redacted).not.toContain('28.6139');
    expect(redacted).not.toContain('77.2090');
    expect(redacted).not.toContain('452190');
    expect(redacted).not.toContain('SBIN0001234');
  });

  it('detects sensitive categories accurately for live UI warnings', () => {
    const result = detectPetSensitiveData(
      'Guardian: Ravi Verma, Flat 12A, microchip: AB1234567, 12.9716, 77.5946',
    );
    expect(result.hasSensitiveData).toBe(true);
    expect(result.flags).toContain('owner_or_contact_name');
    expect(result.flags).toContain('exact_street_address');
    expect(result.flags).toContain('precise_coordinates');
    expect(result.flags).toContain('animal_or_owner_identifier');
  });

  it('strips disallowed file/photo upload keys recursively and redacts nested strings', () => {
    const cleaned = redactDraftObject({
      coarseArea: 'East Ward',
      petPhoto: 'data:image/png;base64,secret',
      vetCertificateFile: { name: 'cert.pdf' },
      attachments: ['x'],
      nested: {
        ownerPhoto: 'abc',
        note: 'Call 9876543210 at Flat 3C',
      },
    });

    expect('petPhoto' in cleaned).toBe(false);
    expect('vetCertificateFile' in cleaned).toBe(false);
    expect('attachments' in cleaned).toBe(false);
    expect('ownerPhoto' in cleaned.nested).toBe(false);
    expect(cleaned.nested.note).not.toContain('9876543210');
    expect(cleaned.nested.note).not.toContain('Flat 3C');
  });

  it('strips query parameters and fragments from HTTPS URLs and rejects unsafe protocols', () => {
    expect(safeStrippedUrl('https://awbi.gov.in/path?token=123#frag')).toBe(
      'https://awbi.gov.in/path',
    );
    expect(safeStrippedUrl('javascript:alert(1)')).toBe('');
    expect(safeStrippedUrl('http://awbi.gov.in/')).toBe('');
  });

  it('sanitizes coarse area text while masking exact addresses and coordinates', () => {
    const clean = sanitizeCoarseArea('South Ward near 19.0760, 72.8777');
    expect(clean.wasRedacted).toBe(true);
    expect(clean.text).toContain('South Ward');
    expect(clean.text).not.toContain('19.0760');
  });
});

describe('shelterPetReunificationDirectory schema & catalog integrity', () => {
  it('validates ISO calendar dates strictly', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('30-12-2026')).toBe(false);
  });

  it('accepts only clean HTTPS .gov.in or .nic.in URLs', () => {
    expect(isOfficialHttpsUrl('https://awbi.gov.in/')).toBe(true);
    expect(isOfficialHttpsUrl('https://mcdonline.nic.in/portal')).toBe(true);
    expect(isOfficialHttpsUrl('https://awbi.gov.in/?ref=abc')).toBe(false);
    expect(isOfficialHttpsUrl('https://awbi.gov.in.evil.example/')).toBe(false);
    expect(isOfficialHttpsUrl('http://awbi.gov.in/')).toBe(false);
    expect(isOfficialHttpsUrl('https://user:pass@awbi.gov.in/')).toBe(false);
  });

  it('validates every official source in OFFICIAL_SOURCES', () => {
    expect(OFFICIAL_SOURCES.length).toBeGreaterThanOrEqual(15);
    const ids = new Set();
    for (const source of OFFICIAL_SOURCES) {
      const check = validateOfficialSource(source);
      expect(check.valid, `${source.id}: ${check.errors.join('; ')}`).toBe(true);
      expect(ids.has(source.id)).toBe(false);
      ids.add(source.id);
    }
  });

  it('validates every directory provider and enforces zero private/exact-location fields', () => {
    expect(PROVIDER_DIRECTORY.length).toBeGreaterThanOrEqual(10);
    const ids = new Set();
    for (const provider of PROVIDER_DIRECTORY) {
      const check = validateProviderRecord(provider);
      expect(check.valid, `${provider.id}: ${check.errors.join('; ')}`).toBe(true);
      expect(ids.has(provider.id)).toBe(false);
      ids.add(provider.id);
      if (provider.verificationTier === 'unconfirmed_community') {
        expect(provider.unconfirmedWarning).toContain('UNCONFIRMED');
      }
    }
  });

  it('rejects provider records containing forbidden owner or GPS fields', () => {
    const sample = {
      ...PROVIDER_DIRECTORY[0],
      ownerPhone: '9876543210',
      exactAddress: 'Door 12, Main Road',
    };
    const res = validateProviderRecord(sample);
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes('ownerPhone'))).toBe(true);
    expect(res.errors.some((e) => e.includes('exactAddress'))).toBe(true);
  });

  it('validates community report inputs strictly', () => {
    expect(
      validateCommunityReportInput({
        reportType: 'policy_change',
        coarseArea: 'East Ward',
        sourceUrl: 'https://awbi.gov.in/',
        summary: 'Published seasonal annex notice mentions leashed dogs in courtyard.',
        privacyConfirmed: true,
      }).valid,
    ).toBe(true);

    expect(
      validateCommunityReportInput({
        reportType: 'policy_change',
        coarseArea: 'A',
        sourceUrl: 'https://example.com/',
        summary: 'Too short',
        privacyConfirmed: false,
      }).valid,
    ).toBe(false);
  });
});
