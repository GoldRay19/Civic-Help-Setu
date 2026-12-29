import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES, RELATED_PLATFORM_LINKS } from './catalog.js';
import {
  neutralizeCsvCell,
  redactSensitiveText,
  safeHttpsUrl,
  scanSensitiveText,
  validateMaskedRef,
  validateMinimalReporterTag,
} from './privacy.js';
import {
  RECORD_PROVENANCE_TYPES,
  isIsoDate,
  validateCommunityReportSchema,
  validateOfficialWorkEntrySchema,
  validateSourceMetadata,
  validateWorkflowConfig,
} from './schema.js';

describe('schema & catalog integrity (#7495)', () => {
  it('validates every official catalog source has valid metadata and allowlisted HTTPS URL', () => {
    expect(OFFICIAL_SOURCES.length).toBeGreaterThanOrEqual(18);
    const ids = new Set();
    for (const src of OFFICIAL_SOURCES) {
      expect(ids.has(src.id)).toBe(false);
      ids.add(src.id);
      const result = validateSourceMetadata(src);
      expect(result.valid, `${src.id}: ${result.errors.join(', ')}`).toBe(true);
      expect(safeHttpsUrl(src.sourceUrl), `${src.id} url blocked`).toBeTruthy();
    }
  });

  it('includes explicit stale, incomplete, conflicting, and unavailable source examples', () => {
    const declared = new Set(OFFICIAL_SOURCES.map((s) => s.declaredStatus));
    expect(declared.has('verified')).toBe(true);
    expect(declared.has('stale')).toBe(true);
    expect(declared.has('incomplete')).toBe(true);
    expect(declared.has('conflicting')).toBe(true);
    expect(declared.has('unavailable')).toBe(true);
  });

  it('validates ISO dates strictly and rejects impossible calendar dates', () => {
    expect(isIsoDate('2026-12-29')).toBe(true);
    expect(isIsoDate('2026-02-30')).toBe(false);
    expect(isIsoDate('29-12-2026')).toBe(false);
    expect(isIsoDate('')).toBe(false);
  });

  it('prevents community reports from entering official work schema and forbids officiallyConfirmed=true', () => {
    const badConfirmed = validateOfficialWorkEntrySchema({
      id: 'off-1',
      maskedWorkRef: 'GP-MH-2026-01',
      stateCode: 'MH',
      workCategoryId: 'roads_drainage',
      stageId: 'resolution_minuted',
      statusId: 'resolution_passed',
      responsibleTier: 'gram_panchayat',
      officiallyConfirmed: true,
    });
    expect(badConfirmed.valid).toBe(false);

    const badMixed = validateOfficialWorkEntrySchema({
      id: 'off-2',
      maskedWorkRef: 'GP-MH-2026-02',
      stateCode: 'MH',
      workCategoryId: 'roads_drainage',
      stageId: 'resolution_minuted',
      statusId: 'resolution_passed',
      responsibleTier: 'gram_panchayat',
      provenance: RECORD_PROVENANCE_TYPES.UNVERIFIED_COMMUNITY_REPORT,
      officiallyConfirmed: false,
    });
    expect(badMixed.valid).toBe(false);

    const badCommunity = validateCommunityReportSchema({
      id: 'com-1',
      reportRef: 'OBS-MH-01',
      stateCode: 'MH',
      observationType: 'partial_or_poor_quality',
      observedDate: '2026-12-10',
      provenance: RECORD_PROVENANCE_TYPES.USER_LOGGED_REFERENCE,
      reviewState: 'approved_current',
      officiallyConfirmed: true,
      observationSummary: 'Half finished drain.',
    });
    expect(badCommunity.valid).toBe(false);
  });

  it('validates workflow config schema and confirms cross-link paths start with /learn/', () => {
    expect(
      validateWorkflowConfig({
        showUncertainRules: true,
        requireOfflineFallback: true,
        sourceFilterMode: 'all',
      }).valid,
    ).toBe(true);
    expect(
      validateWorkflowConfig({
        showUncertainRules: 'yes',
        requireOfflineFallback: true,
        sourceFilterMode: 'invalid',
      }).valid,
    ).toBe(false);

    for (const link of RELATED_PLATFORM_LINKS) {
      expect(link.to.startsWith('/learn/')).toBe(true);
    }
  });
});

describe('privacy & URL safeguards (#7495)', () => {
  it('blocks http, credentials, localhost, IPv4, shorteners, and unknown domains', () => {
    expect(safeHttpsUrl('http://egramswaraj.gov.in/')).toBeNull();
    expect(safeHttpsUrl('https://user:pass@egramswaraj.gov.in/')).toBeNull();
    expect(safeHttpsUrl('https://localhost/admin')).toBeNull();
    expect(safeHttpsUrl('https://127.0.0.1/status')).toBeNull();
    expect(safeHttpsUrl('https://bit.ly/3abc')).toBeNull();
    expect(safeHttpsUrl('https://evil.example.com/egramswaraj.gov.in')).toBeNull();
    expect(safeHttpsUrl('https://egramswaraj.gov.in/')).toBe('https://egramswaraj.gov.in/');
    expect(safeHttpsUrl('https://some-state.gov.in/', { allowAnyOfficialGov: true })).toBe(
      'https://some-state.gov.in/',
    );
  });

  it('detects and redacts Aadhaar, PAN, email, UPI, phone, GPS, OTP, bank/IFSC, job card, and names', () => {
    const sample =
      'Sarpanch: Kiran Patil phone 9876543210 email test@example.org aadhaar 2345 6789 0123 PAN ABCDE1234F UPI kiran@ybl OTP=443211 IFSC: SBIN0001234 job MH-01-002-003-004/12 gps 19.123456, 72.987654';
    const findings = scanSensitiveText(sample);
    expect(findings.length).toBeGreaterThanOrEqual(8);

    const redacted = redactSensitiveText(sample);
    expect(redacted.sanitized).toContain('[REDACTED-NAME]');
    expect(redacted.sanitized).toContain('[REDACTED-PHONE]');
    expect(redacted.sanitized).toContain('[REDACTED-EMAIL]');
    expect(redacted.sanitized).toContain('[REDACTED-AADHAAR]');
    expect(redacted.sanitized).toContain('[REDACTED-PAN]');
    expect(redacted.sanitized).toContain('[REDACTED-UPI]');
    expect(redacted.sanitized).toContain('[REDACTED-SECRET]');
    expect(redacted.sanitized).toContain('[REDACTED-BANK]');
    expect(redacted.sanitized).toContain('[REDACTED-JOB-CARD]');
    expect(redacted.sanitized).toContain('[REDACTED-COORDS]');
    expect(redacted.sanitized).not.toContain('9876543210');
    expect(redacted.sanitized).not.toContain('2345 6789 0123');
  });

  it('enforces masked references and minimal reporter tags', () => {
    expect(validateMaskedRef('GP-MH-2026-014').valid).toBe(true);
    expect(validateMaskedRef('9876543210').valid).toBe(false);
    expect(validateMaskedRef('234567890123').valid).toBe(false);
    expect(validateMaskedRef('ABCDE1234F').valid).toBe(false);
    expect(validateMaskedRef('').valid).toBe(false);

    expect(validateMinimalReporterTag('').value).toBe('Anonymous resident');
    expect(validateMinimalReporterTag('Ward 4 residents').valid).toBe(true);
    expect(validateMinimalReporterTag('9876543210').valid).toBe(false);
    expect(validateMinimalReporterTag('user@example.com').valid).toBe(false);
  });

  it('neutralizes CSV formula injection payloads (CWE-1236)', () => {
    expect(neutralizeCsvCell('=SUM(A1:A2)')).toBe('"\'=SUM(A1:A2)"');
    expect(neutralizeCsvCell('+cmd|calc')).toBe('"\'+cmd|calc"');
    expect(neutralizeCsvCell('@HYPERLINK("x")')).toBe('"\'@HYPERLINK(""x"")"');
    expect(neutralizeCsvCell('Normal text')).toBe('"Normal text"');
  });
});
