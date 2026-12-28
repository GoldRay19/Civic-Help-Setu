import { describe, expect, it } from 'vitest';
import { JURISDICTIONS, OFFICE_CATEGORIES, SOURCE_RECORDS } from './catalog.js';
import {
  detectSensitiveData,
  redactDraftObject,
  stripDisallowedUploadKeys,
} from './privacy.js';
import {
  isOfficialHttpsUrl,
  isValidIsoDate,
  validateCorrectionReport,
  validateSourceRecord,
} from './schema.js';
import {
  clearNavigatorState,
  loadNavigatorState,
  saveNavigatorState,
} from './storage.js';

describe('catalog provenance and schema integrity', () => {
  it('validates every catalog source record against strict schema rules', () => {
    expect(SOURCE_RECORDS.length).toBeGreaterThan(10);
    for (const record of SOURCE_RECORDS) {
      const result = validateSourceRecord(record);
      expect(result.valid, `${record.id}: ${result.errors.join('; ')}`).toBe(true);
    }
  });

  it('ensures all jurisdiction and office default URLs are HTTPS .gov.in or .nic.in', () => {
    for (const j of JURISDICTIONS) {
      expect(isOfficialHttpsUrl(j.grievancePortal.url), j.id).toBe(true);
      expect(isOfficialHttpsUrl(j.citizenPortal.url), j.id).toBe(true);
      expect(isValidIsoDate(j.grievancePortal.lastVerifiedAt), j.id).toBe(true);
    }
    for (const o of OFFICE_CATEGORIES) {
      expect(isOfficialHttpsUrl(o.officialDefaultUrl), o.id).toBe(true);
    }
  });

  it('rejects HTTP, spoofed subdomains, javascript URLs, and invalid source records', () => {
    expect(isOfficialHttpsUrl('http://pgportal.gov.in/')).toBe(false);
    expect(isOfficialHttpsUrl('https://pgportal.gov.in.evil.example/')).toBe(false);
    expect(isOfficialHttpsUrl('javascript:alert(1)')).toBe(false);
    expect(validateSourceRecord(null).valid).toBe(false);
    expect(validateSourceRecord({}).valid).toBe(false);
  });
});

describe('privacy redaction and upload guards', () => {
  it('detects sensitive identifiers without echoing values', () => {
    expect(detectSensitiveData('Aadhaar 2345 6789 0123').hasSensitive).toBe(true);
    expect(detectSensitiveData('PAN ABCDE1234F').hasSensitive).toBe(true);
    expect(detectSensitiveData('Call 9876543210').categories).toContain('phone');
    expect(detectSensitiveData('Email a@b.co').categories).toContain('email');
    expect(detectSensitiveData('OTP: 482913').categories).toContain('otp_or_pin');
    expect(detectSensitiveData('Token No: TKN-7788').categories).toContain('token_or_application_ref');
    expect(detectSensitiveData('Plain question about ramp access').hasSensitive).toBe(false);
  });

  it('strips disallowed document upload keys from draft objects', () => {
    const { cleaned, strippedKeys } = stripDisallowedUploadKeys({
      jurisdictionId: 'delhi',
      aadhaarScan: 'base64-data',
      medicalCertificate: 'pdf',
      appointmentPdf: 'blob',
    });
    expect(cleaned).toEqual({ jurisdictionId: 'delhi' });
    expect(strippedKeys).toEqual(['aadhaarScan', 'medicalCertificate', 'appointmentPdf']);

    const { draft, redactedFields } = redactDraftObject({
      visitNotes: 'Phone 9876543210',
      file: 'secret.pdf',
    });
    expect(draft.file).toBeUndefined();
    expect(draft.visitNotes).not.toContain('9876543210');
    expect(redactedFields).toContain('file');
    expect(redactedFields).toContain('visitNotes');
  });

  it('validates correction report inputs strictly', () => {
    expect(validateCorrectionReport({}).valid).toBe(false);
    expect(
      validateCorrectionReport({
        issueType: 'broken_official_link',
        jurisdiction: 'Delhi',
        sourceUrl: 'https://unofficial.example.com',
        summary: 'This official portal link returned a broken redirect page.',
      }).valid
    ).toBe(false);
    expect(
      validateCorrectionReport({
        issueType: 'broken_official_link',
        jurisdiction: 'Delhi',
        sourceUrl: 'https://edistrict.delhigovt.nic.in/',
        summary: 'The district link redirected to an outdated notice page.',
      }).valid
    ).toBe(true);
  });
});

describe('consent-gated local storage', () => {
  it('refuses to save without explicit consent and redacts before saving with consent', () => {
    clearNavigatorState();
    const denied = saveNavigatorState({ jurisdictionId: 'delhi' }, { consentGiven: false });
    expect(denied.saved).toBe(false);
    expect(denied.reason).toBe('consent_required');
    expect(loadNavigatorState()).toBeNull();

    const saved = saveNavigatorState(
      {
        jurisdictionId: 'delhi',
        officeCategoryId: 'transport_rto',
        visitNotes: 'Contact 9876543210 at desk',
        checkedDocIds: ['doc_rto_slip'],
      },
      { consentGiven: true }
    );
    expect(saved.saved).toBe(true);
    expect(saved.redactedFields).toContain('visitNotes');

    const loaded = loadNavigatorState();
    expect(loaded.jurisdictionId).toBe('delhi');
    expect(loaded.visitNotes).not.toContain('9876543210');

    clearNavigatorState();
    expect(loadNavigatorState()).toBeNull();
  });
});
