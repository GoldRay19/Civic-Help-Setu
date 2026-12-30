import { describe, expect, it } from 'vitest';
import {
  CENTRE_RECORDS,
  INITIAL_AUDIT_EVENTS,
  INITIAL_PUBLIC_SUBMISSIONS,
  JURISDICTIONS,
  RESPONSIBLE_OFFICES,
  SOURCE_DOCUMENTS,
} from './catalog.js';
import {
  findForbiddenKeys,
  isOfficialGovHttpsUrl,
  redactSensitiveText,
  roundCoordinatePair,
  safeSanitizeError,
  sanitizeCsvCell,
  scanForSensitiveContent,
  stripForbiddenKeys,
} from './privacy.js';
import {
  evaluateFreshness,
  isValidIsoDate,
  validateAuditEvent,
  validateCentreRecord,
  validateJurisdictionRecord,
  validateOfficeRecord,
  validatePublicSubmissionInput,
  validateSourceDocument,
  validateWorkflowDraft,
} from './schema.js';

describe('districtChildNutritionDashboard schemas & fixture integrity (#5797)', () => {
  const jurisdictionIds = new Set(JURISDICTIONS.map((j) => j.id));
  const sourceIds = new Set(SOURCE_DOCUMENTS.map((s) => s.id));
  const officeIds = new Set(RESPONSIBLE_OFFICES.map((o) => o.id));

  it('validates every catalog jurisdiction, source, office, centre, and audit event', () => {
    for (const jur of JURISDICTIONS) {
      expect(validateJurisdictionRecord(jur), jur.id).toEqual({ valid: true, errors: [] });
    }
    for (const src of SOURCE_DOCUMENTS) {
      expect(validateSourceDocument(src), src.id).toEqual({ valid: true, errors: [] });
    }
    for (const off of RESPONSIBLE_OFFICES) {
      expect(validateOfficeRecord(off, jurisdictionIds, sourceIds), off.id).toEqual({
        valid: true,
        errors: [],
      });
    }
    for (const ctr of CENTRE_RECORDS) {
      expect(
        validateCentreRecord(ctr, { jurisdictionIds, officeIds, sourceIds }),
        ctr.id,
      ).toEqual({ valid: true, errors: [] });
    }
    for (const evt of INITIAL_AUDIT_EVENTS) {
      expect(validateAuditEvent(evt, sourceIds), evt.id).toEqual({ valid: true, errors: [] });
    }
  });

  it('contains zero forbidden PII keys or sensitive citizen values in static fixtures', () => {
    const bundle = {
      JURISDICTIONS,
      SOURCE_DOCUMENTS,
      RESPONSIBLE_OFFICES,
      CENTRE_RECORDS,
      INITIAL_AUDIT_EVENTS,
      INITIAL_PUBLIC_SUBMISSIONS,
    };
    expect(findForbiddenKeys(bundle)).toEqual([]);
    const serialized = JSON.stringify(bundle);
    expect(scanForSensitiveContent(serialized).hasSensitiveData).toBe(false);
    // Ensure phone numbers are never fabricated in responsible offices
    for (const office of RESPONSIBLE_OFFICES) {
      expect(office.contactPhone).toBeNull();
    }
  });

  it('validates strict ISO dates and freshness calculation', () => {
    expect(isValidIsoDate('2026-11-15')).toBe(true);
    expect(isValidIsoDate('2026-02-31')).toBe(false);
    expect(isValidIsoDate('15-11-2026')).toBe(false);

    expect(evaluateFreshness('2026-11-15', '2026-12-30', 180).isStale).toBe(false);
    expect(evaluateFreshness('2025-11-10', '2026-12-30', 180).isStale).toBe(true);
    expect(evaluateFreshness(null, '2026-12-30', 180)).toEqual({
      ageDays: null,
      isStale: true,
      label: 'unverified_date',
    });
  });

  it('rejects non-official, HTTP, credentialed, and script URLs', () => {
    expect(isOfficialGovHttpsUrl('https://wcd.nic.in/')).toBe(true);
    expect(isOfficialGovHttpsUrl('https://womenchild.maharashtra.gov.in/')).toBe(true);
    expect(isOfficialGovHttpsUrl('http://wcd.nic.in/')).toBe(false);
    expect(isOfficialGovHttpsUrl('https://wcd.nic.in.evil.example/')).toBe(false);
    expect(isOfficialGovHttpsUrl('https://user:pass@wcd.nic.in/')).toBe(false);
    expect(isOfficialGovHttpsUrl('javascript:alert(1)')).toBe(false);
    expect(isOfficialGovHttpsUrl('java\tscript:alert(1)')).toBe(false);
  });
});

describe('privacy guards, non-echoing redaction & safe CSV export', () => {
  it('blocks sensitive identifiers, minor cues, clinical values, credentials, and GPS without echoing raw values', () => {
    const sample =
      'Child name: Aarav Demo, Aadhaar 9999 8888 7777, phone 9876543210, email test@example.org, weight: 8.4 kg, DOB: 12/04/2024, otp: 482910, 18.74231, 73.68123';
    const scan = scanForSensitiveContent(sample);
    expect(scan.hasSensitiveData).toBe(true);
    const codes = scan.issues.map((i) => i.code);
    expect(codes).toContain('minor_or_family_name');
    expect(codes).toContain('aadhaar_number');
    expect(codes).toContain('mobile_number');
    expect(codes).toContain('email_address');
    expect(codes).toContain('clinical_measurement');
    expect(codes).toContain('date_of_birth');
    expect(codes).toContain('credential_or_otp');
    expect(codes).toContain('precise_gps');

    const issueJson = JSON.stringify(scan.issues);
    expect(issueJson).not.toContain('9999 8888 7777');
    expect(issueJson).not.toContain('9876543210');
    expect(issueJson).not.toContain('Aarav');
    expect(issueJson).not.toContain('482910');

    const redacted = redactSensitiveText(sample);
    expect(redacted.text).toContain('[REDACTED-ID]');
    expect(redacted.text).toContain('[REDACTED-PHONE]');
    expect(redacted.text).toContain('[REDACTED-CLINICAL-VALUE]');
    expect(redacted.text).toContain('18.74, 73.68 (~1 km approx)');
  });

  it('rounds coordinates and neutralizes spreadsheet formula injection in CSV cells', () => {
    expect(roundCoordinatePair('18.74239', '73.68121')).toBe('18.74, 73.68 (~1 km approx)');
    expect(roundCoordinatePair('999', '73.68')).toBe('[REDACTED-GPS]');
    expect(sanitizeCsvCell('=CMD|calc!A0')).toBe('"\'=CMD|calc!A0"');
    expect(sanitizeCsvCell('+1234')).toBe('"\'+1234"');
    expect(sanitizeCsvCell('normal "text"')).toBe('"normal ""text"""');
  });

  it('strips forbidden keys recursively and sanitizes errors', () => {
    const cleaned = stripForbiddenKeys({
      ok: true,
      childName: 'should remove',
      nested: { aadhaar: '123456789012', keep: 'yes' },
    });
    expect(cleaned).toEqual({ ok: true, nested: { keep: 'yes' } });
    expect(safeSanitizeError('Error Bearer secretToken123 test@example.org')).not.toContain(
      'secretToken123',
    );
  });

  it('blocks sensitive text in workflow drafts and public submissions', () => {
    const draftRes = validateWorkflowDraft({
      stateCode: 'MH',
      districtId: 'mh-pune',
      localBodyId: 'mh-pune-maval-block',
      purpose: 'routine_growth_monitoring',
      centreId: 'ctr-mh-maval-01',
      notes: 'POSHAN ID: 12345678 and child name: Sample Kid',
      boundaryAcknowledged: true,
      checkedChecklistIds: [],
    });
    expect(draftRes.valid).toBe(false);
    expect(draftRes.sensitiveIssues.length).toBeGreaterThan(0);

    const subRes = validatePublicSubmissionInput({
      title: 'Updated schedule for ward',
      summary: 'Contact 9876543210 for updated timing please.',
      jurisdictionId: 'jur-mh-pune-maval',
      category: 'schedule_update',
      sourceUrl: 'https://fake.example.com/notice',
    });
    expect(subRes.valid).toBe(false);
    expect(subRes.errors.join(' ')).toContain('official HTTPS .gov.in or .nic.in');
  });
});
