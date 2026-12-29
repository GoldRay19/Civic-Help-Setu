import { describe, it, expect, beforeEach } from 'vitest';
import {
  detectSensitiveCategories,
  escapeCsvCell,
  safeHttpsUrl,
  sanitizeAndRedactText,
} from './privacy.js';
import {
  isValidIsoDate,
  validateAdminOverride,
  validateFollowUpEntry,
  validateGapReport,
} from './schema.js';
import { clearHubState, loadHubState, saveHubState } from './storage.js';

describe('privacy & redaction protections', () => {
  it('redacts Aadhaar, PAN, bank account, IFSC, UPI, OTP, phone, email, and app IDs', () => {
    const raw =
      'NSP2026-998877 Student Name: Aarav Demo Aadhaar 2345 6789 0123 PAN ABCDE1234F A/C 987654321012 IFSC HDFC0001234 UPI student@oksbi OTP 784512 mobile 9876543210 email aarav@example.org <script>alert(1)</script>';
    const cleaned = sanitizeAndRedactText(raw);
    expect(cleaned).not.toContain('NSP2026-998877');
    expect(cleaned).not.toContain('Aarav Demo');
    expect(cleaned).not.toContain('2345 6789 0123');
    expect(cleaned).not.toContain('ABCDE1234F');
    expect(cleaned).not.toContain('987654321012');
    expect(cleaned).not.toContain('HDFC0001234');
    expect(cleaned).not.toContain('student@oksbi');
    expect(cleaned).not.toContain('784512');
    expect(cleaned).not.toContain('9876543210');
    expect(cleaned).not.toContain('aarav@example.org');
    expect(cleaned).not.toContain('<script>');
  });

  it('detects sensitive categories without echoing values', () => {
    const cats = detectSensitiveCategories('IFSC SBIN0004321 phone 9876543210');
    expect(cats).toContain('possible_ifsc');
    expect(cats).toContain('possible_phone');
    expect(cats.join(' ')).not.toContain('SBIN0004321');
    expect(cats.join(' ')).not.toContain('9876543210');
  });

  it('enforces HTTPS-only URLs and rejects javascript:, data:, and http:', () => {
    expect(safeHttpsUrl('https://scholarships.gov.in/')).toBe('https://scholarships.gov.in/');
    expect(safeHttpsUrl('http://scholarships.gov.in/')).toBe('');
    expect(safeHttpsUrl('javascript:alert(1)')).toBe('');
    expect(safeHttpsUrl('data:text/html,<script>1</script>')).toBe('');
    expect(safeHttpsUrl('https://user:pass@scholarships.gov.in/')).toBe('');
  });

  it('escapes spreadsheet formula prefixes in CSV cells', () => {
    expect(escapeCsvCell('=1+1')).toBe(`"'=1+1"`);
    expect(escapeCsvCell('+SUM(A1:A2)')).toBe(`"'+SUM(A1:A2)"`);
    expect(escapeCsvCell('@IMPORTDATA("x")')).toBe(`"'@IMPORTDATA(""x"")"`);
    expect(escapeCsvCell('safe text')).toBe('"safe text"');
  });
});

describe('schema validation', () => {
  it('validates real calendar ISO dates strictly', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
  });

  it('rejects invalid follow-up entries and redacts valid ones', () => {
    expect(validateFollowUpEntry({ channel: 'bad', date: '2026-99-99', note: 'hi' }).valid).toBe(false);
    const ok = validateFollowUpEntry({
      channel: 'institute_nodal_officer',
      date: '2026-12-20',
      maskedRef: 'INO-01',
      note: 'Spoke with desk; contact email test@example.org removed.',
    });
    expect(ok.valid).toBe(true);
    expect(ok.entry.note).not.toContain('test@example.org');
  });

  it('rejects non-HTTPS suggestedUrl in gap reports', () => {
    const bad = validateGapReport({
      category: 'outdated_link',
      jurisdiction: 'MH',
      suggestedUrl: 'http://example.com',
      summary: 'Updated state portal link needs checking.',
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.suggestedUrl).toBeTruthy();
  });

  it('validates admin overrides strictly including date ordering', () => {
    const badDates = validateAdminOverride({
      sourceId: 'src-nsp',
      dataStatus: 'verified',
      url: 'https://scholarships.gov.in/',
      lastVerifiedDate: '2026-12-20',
      expiresOn: '2026-12-10',
    });
    expect(badDates.valid).toBe(false);
    expect(badDates.errors.expiresOn).toBeTruthy();

    const missingUrl = validateAdminOverride({
      sourceId: 'src-nsp',
      dataStatus: 'verified',
      url: '',
      lastVerifiedDate: '2026-12-20',
    });
    expect(missingUrl.valid).toBe(false);
    expect(missingUrl.errors.url).toBeTruthy();
  });
});

describe('storage redaction and fallback', () => {
  beforeEach(() => clearHubState());

  it('saves and reloads state with automatic redaction', () => {
    saveHubState({
      checkedIds: { 'iv-bonafide': true },
      draftNote: 'Phone 9876543210 submitted bonafide',
      followUpLogs: [
        { id: '1', channel: 'bank_branch', date: '2026-12-20', maskedRef: 'BK-1', note: 'IFSC SBIN0001111 checked' },
      ],
      gapReports: [],
      adminOverrides: {},
      auditLog: [],
    });
    const loaded = loadHubState();
    expect(loaded.checkedIds['iv-bonafide']).toBe(true);
    expect(loaded.draftNote).not.toContain('9876543210');
    expect(loaded.followUpLogs[0].note).not.toContain('SBIN0001111');
  });
});
