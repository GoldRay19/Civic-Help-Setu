import { describe, expect, it } from 'vitest';
import {
  COMPLIANCE_RECORDS,
  INITIAL_REVIEW_QUEUE,
  PARTICIPATING_DEPARTMENTS,
  STATUTORY_FRAMEWORKS,
} from './catalog.js';
import {
  findForbiddenKeys,
  isAllowedOfficialHttpsUrl,
  safeShareableOfficialUrl,
  sanitizeAndRedactText,
  sanitizeExportPayload,
  scanForSensitiveContent,
  stripForbiddenKeys,
} from './privacy.js';
import {
  isValidIsoDate,
  isValidIsoTimestamp,
  validateAdminSubmission,
  validateComplianceRecord,
} from './schema.js';

describe('schema validation & fixture hygiene', () => {
  it('validates every record in COMPLIANCE_RECORDS with zero errors and zero sensitive keys', () => {
    expect(COMPLIANCE_RECORDS.length).toBeGreaterThanOrEqual(6);
    for (const record of COMPLIANCE_RECORDS) {
      const result = validateComplianceRecord(record);
      expect(result.valid, `Record ${record.id} failed: ${result.errors.join('; ')}`).toBe(true);
      expect(findForbiddenKeys(record)).toEqual([]);
      expect(record.dataOrigin).toBe('illustrative_sample');
    }
  });

  it('contains zero real personal identifiers, credentials, or non-official URLs in fixtures', () => {
    const serialized = JSON.stringify({
      COMPLIANCE_RECORDS,
      INITIAL_REVIEW_QUEUE,
    });
    const scan = scanForSensitiveContent(serialized);
    expect(scan.hasSensitiveData).toBe(false);

    for (const fw of STATUTORY_FRAMEWORKS) {
      expect(isAllowedOfficialHttpsUrl(fw.url)).toBe(true);
    }
    for (const dept of PARTICIPATING_DEPARTMENTS) {
      if (dept.officialUrl) {
        expect(isAllowedOfficialHttpsUrl(dept.officialUrl)).toBe(true);
      }
    }
  });

  it('rejects malformed dates, timestamps, forbidden keys, and non-official URLs', () => {
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoTimestamp('not-a-timestamp')).toBe(false);
    expect(isValidIsoTimestamp('2026-12-01T09:00:00Z')).toBe(true);

    const invalid = {
      ...COMPLIANCE_RECORDS[0],
      udidNumber: 'UDID12345678',
      responsibleOffices: [
        {
          officeName: 'Test Office',
          role: 'Test Role',
          portalUrl: 'http://evil.example.com/portal',
        },
      ],
    };
    const res = validateComplianceRecord(invalid);
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes('udidNumber'))).toBe(true);
    expect(res.errors.some((e) => e.includes('portalUrl'))).toBe(true);
  });

  it('validates admin submissions and blocks sensitive free-text without echoing values', () => {
    const bad = {
      universityName: 'Test University',
      authorityId: 'auth-state-mh',
      authorityType: 'state_university',
      state: 'Maharashtra',
      district: 'Pune',
      municipality: 'Pune',
      officeName: 'CoE Office',
      noticeTitle: 'Accessible Exam Circular 2026',
      referenceCode: 'TEST/2026/001',
      sourceUrl: 'https://unofficial.example.org/notice',
      summary: 'Contact student at 9876543210 or student@example.org with UDID-MH99887766 and roll no: AB12345',
    };
    const res = validateAdminSubmission(bad);
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes('HTTPS URL on an official domain'))).toBe(true);
    expect(res.errors.some((e) => e.includes('Phone'))).toBe(true);
    expect(res.errors.some((e) => e.includes('Email'))).toBe(true);
    expect(res.errors.some((e) => e.includes('UDID'))).toBe(true);
    expect(res.errors.some((e) => e.includes('Roll'))).toBe(true);
    const joined = res.errors.join(' ');
    expect(joined).not.toContain('9876543210');
    expect(joined).not.toContain('student@example.org');
    expect(joined).not.toContain('UDID-MH99887766');
    expect(joined).not.toContain('AB12345');
  });
});

describe('privacy & URL safety controls', () => {
  it('allows ordinary exam prose including PwD acronym while blocking medical/ID/credential disclosures', () => {
    expect(
      scanForSensitiveContent(
        'Confirm 20 minutes per hour compensatory time under RPwD Act 2016 and State Commissioner for PwD before exams.',
      ).hasSensitiveData,
    ).toBe(false);
    expect(scanForSensitiveContent('pwd=MySecret123').hasSensitiveData).toBe(true);

    const sensitive = scanForSensitiveContent(
      'Diagnosis: dyslexia, Aadhaar 1234 5678 9012, OTP: 482910, 12.9716, 77.5946',
    );
    expect(sensitive.hasSensitiveData).toBe(true);
    expect(sensitive.issues.map((i) => i.code)).toEqual(
      expect.arrayContaining(['medical_details', 'aadhaar_number', 'credential_or_otp', 'gps_coordinates']),
    );
  });

  it('strips forbidden keys and redacts payloads before storage or export', () => {
    const dirty = {
      ok: true,
      udid: 'SECRET',
      diagnosis: 'private',
      note: 'Email foo@bar.com and call 9876543210, ref UDID-KA12345678',
    };
    const stripped = stripForbiddenKeys(dirty);
    expect('udid' in stripped).toBe(false);
    expect('diagnosis' in stripped).toBe(false);

    const exported = sanitizeExportPayload(dirty);
    expect(exported.note).toContain('[REDACTED_EMAIL]');
    expect(exported.note).toContain('[REDACTED_PHONE]');
    expect(exported.note).toContain('[REDACTED_UDID]');
    expect(exported.note).not.toContain('foo@bar.com');
    expect(sanitizeAndRedactText('<b>hello</b> <script>alert(1)</script>')).toBe('hello');
  });

  it('enforces official HTTPS domains and strips query strings for sharing', () => {
    expect(isAllowedOfficialHttpsUrl('https://disabilityaffairs.gov.in/path?token=123')).toBe(true);
    expect(isAllowedOfficialHttpsUrl('https://www.ugc.gov.in/')).toBe(true);
    expect(isAllowedOfficialHttpsUrl('http://www.ugc.gov.in/')).toBe(false);
    expect(isAllowedOfficialHttpsUrl('javascript:alert(1)')).toBe(false);
    expect(isAllowedOfficialHttpsUrl('https://127.0.0.1/test.gov.in')).toBe(false);
    expect(safeShareableOfficialUrl('https://disabilityaffairs.gov.in/page?id=99#top')).toBe(
      'https://disabilityaffairs.gov.in/page',
    );
  });
});
