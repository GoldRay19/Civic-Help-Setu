import { describe, expect, it } from 'vitest';
import {
  cleanPortalUrlForShare,
  escapeCsvCell,
  isOfficialGovUrl,
  isSafeHttpsUrl,
  maskShortRef,
  redactSensitiveText,
  safeOfficialLinkHref,
  sanitizePlainLine,
} from './privacy.js';
import {
  diffCalendarDays,
  isValidIsoDate,
  validateAdminUpdateDraft,
  validateFollowUpEntry,
  validateGrievanceDraftInput,
  validateSourceRecord,
} from './schema.js';

describe('privacy helpers', () => {
  it('redacts Aadhaar, phone, email, OTP, UPI, IFSC, bank account, and vendor reference IDs', () => {
    const sample =
      'Call 9876543210 or mail vendor@example.com; Aadhaar 1234 5678 9012; OTP: 482910; UPI: ravi@okaxis; IFSC SBIN0001234; A/C 123456789012; Ref COV-2026-99881';
    const { sanitized, redactionCount } = redactSensitiveText(sample);
    expect(redactionCount).toBeGreaterThan(0);
    expect(sanitized).not.toContain('9876543210');
    expect(sanitized).not.toContain('vendor@example.com');
    expect(sanitized).not.toContain('1234 5678 9012');
    expect(sanitized).not.toContain('482910');
    expect(sanitized).not.toContain('ravi@okaxis');
    expect(sanitized).not.toContain('SBIN0001234');
    expect(sanitized).not.toContain('123456789012');
    expect(sanitized).not.toContain('COV-2026-99881');
  });

  it('strips HTML tags safely as plain text', () => {
    expect(sanitizePlainLine('<script>alert(1)</script>Hello <b>Vendor</b>')).toBe('Hello Vendor');
  });

  it('accepts only HTTPS official .gov.in / .nic.in URLs', () => {
    expect(isOfficialGovUrl('https://www.indiacode.nic.in/handle/123456789/2122')).toBe(true);
    expect(isOfficialGovUrl('https://mcdonline.nic.in/stvendor/web/citizen/info')).toBe(true);
    expect(isOfficialGovUrl('http://mcdonline.nic.in/stvendor/web/citizen/info')).toBe(false);
    expect(isOfficialGovUrl('https://unofficial-vendor-portal.com/')).toBe(false);
    expect(isOfficialGovUrl('javascript:alert(1)')).toBe(false);
    expect(safeOfficialLinkHref('https://example.org/')).toBe('');
    expect(isSafeHttpsUrl('https://example.org/')).toBe(true);
    expect(cleanPortalUrlForShare('https://mohua.gov.in/path?token=secret#frag')).toBe('https://mohua.gov.in/path');
  });

  it('neutralizes spreadsheet formula injection in CSV cells', () => {
    expect(escapeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(escapeCsvCell('+1+1')).toBe('"\'+1+1"');
    expect(escapeCsvCell('@SUM(A1)')).toBe('"\'@SUM(A1)"');
    expect(escapeCsvCell('Normal text')).toBe('"Normal text"');
  });

  it('masks short and long reference tokens', () => {
    expect(maskShortRef('')).toBe('UNASSIGNED');
    expect(maskShortRef('4821')).toBe('XXXX-4821');
    expect(maskShortRef('COV-2026-9981')).toBe('XXXX-9981');
  });
});

describe('schema validation', () => {
  it('validates real ISO calendar dates and rejects impossible dates', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
    expect(diffCalendarDays('2026-12-01', '2026-12-29')).toBe(28);
    expect(diffCalendarDays('invalid', '2026-12-29')).toBeNull();
  });

  it('rejects invalid follow-up entries and inverted date ranges', () => {
    expect(validateFollowUpEntry({
      title: 'No',
      workflowStage: 'bad_stage',
      status: 'bad_status',
      stateCode: '',
      actionDate: '2026-12-20',
      nextFollowUpDate: '2026-12-10',
    }).valid).toBe(false);

    expect(validateFollowUpEntry({
      title: 'Checked MCD notice board',
      workflowStage: 'survey_status',
      status: 'planned',
      stateCode: 'DL',
      actionDate: '2026-12-20',
      nextFollowUpDate: '2026-12-28',
    }).valid).toBe(true);
  });

  it('rejects source records and admin drafts claiming live status or bad URLs', () => {
    expect(validateSourceRecord({
      id: 'src-live-fake',
      title: 'Fake Live Source',
      authority: 'Test',
      jurisdiction: 'All India',
      verificationStatus: 'verified',
      effectiveStatus: 'in_force',
      claimsLiveStatus: true,
    }).valid).toBe(false);

    expect(validateAdminUpdateDraft({
      id: 'src-test-url',
      title: 'Unofficial Portal Test',
      authority: 'Test Authority',
      jurisdiction: 'Test City',
      url: 'https://fake-example.com/vending',
      verificationStatus: 'verified',
      effectiveStatus: 'in_force',
      lastVerifiedDate: '2026-12-29',
      changeReason: 'Attempting unofficial URL',
      claimsLiveStatus: false,
    }, { isOfficialUrlFn: isOfficialGovUrl }).valid).toBe(false);

    expect(validateAdminUpdateDraft({
      id: 'src-valid-gov',
      title: 'Valid Government Notice',
      authority: 'PMC',
      jurisdiction: 'Pune',
      url: 'https://pmc.gov.in/',
      verificationStatus: 'verified',
      effectiveStatus: 'in_force',
      lastVerifiedDate: '2026-12-29',
      changeReason: 'Re-verified portal on 2026-12-29',
      claimsLiveStatus: false,
    }, { isOfficialUrlFn: isOfficialGovUrl }).valid).toBe(true);
  });

  it('validates grievance draft inputs', () => {
    expect(validateGrievanceDraftInput({ stateCode: 'DL', noticeIssue: 'none', summary: 'Too short' }).valid).toBe(false);
    expect(validateGrievanceDraftInput({
      stateCode: 'DL',
      noticeIssue: 'goods_seizure',
      incidentDate: '2026-02-30',
      summary: 'Seizure occurred without itemized memo.',
    }).valid).toBe(false);
    expect(validateGrievanceDraftInput({
      stateCode: 'DL',
      noticeIssue: 'goods_seizure',
      incidentDate: '2026-12-20',
      summary: 'Seizure occurred without itemized Panchnama memo.',
    }).valid).toBe(true);
  });
});
