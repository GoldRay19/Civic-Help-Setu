import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  detectSensitiveDataWarnings,
  escapeCsvCell,
  redactScholarshipText,
  safeOfficialHttpsUrl,
} from './privacy.js';
import {
  isValidHttpsUrl,
  isValidIsoDate,
  validateGapReport,
  validateMilestoneEntry,
  validateSourceRecord,
} from './schema.js';
import { loadWorkspaceState, STORAGE_KEY } from './storage.js';

describe('schema validation', () => {
  it('validates strict calendar ISO dates', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('30-12-2026')).toBe(false);
  });

  it('allows only credential-free https URLs', () => {
    expect(isValidHttpsUrl('https://scholarships.gov.in/')).toBe(true);
    expect(isValidHttpsUrl('http://scholarships.gov.in/')).toBe(false);
    expect(isValidHttpsUrl('javascript:alert(1)')).toBe(false);
    expect(isValidHttpsUrl('https://user:pass@scholarships.gov.in/')).toBe(false);
  });

  it('validates every catalog source entry cleanly', () => {
    for (const source of OFFICIAL_SOURCES) {
      const result = validateSourceRecord(source);
      expect(result.valid, `${source.id}: ${result.errors.join('; ')}`).toBe(true);
    }
  });

  it('validates milestone entries and gap reports', () => {
    expect(validateMilestoneEntry({ stage: 'pfms_sent', date: '2026-12-30', note: 'Checked portal status today.' }).valid).toBe(true);
    expect(validateMilestoneEntry({ stage: 'pfms_sent', date: 'bad-date', note: 'ok' }).valid).toBe(false);

    expect(validateGapReport({ category: 'broken_link', description: 'Portal URL moved to a new path on state website.', officialUrl: 'http://bad.gov.in' }).valid).toBe(false);
  });
});

describe('privacy, redaction, and safe output', () => {
  it('strips HTML tags and redacts sensitive personal & banking identifiers', () => {
    const raw =
      '<script>alert(1)</script> Aadhaar 2345 6789 0123 PAN ABCDE1234F email user@example.org phone 9876543210 IFSC HDFC0001234 OTP: 918273 acct 123456789012';
    const cleaned = redactScholarshipText(raw);
    expect(cleaned).not.toContain('<script>');
    expect(cleaned).not.toContain('2345 6789 0123');
    expect(cleaned).not.toContain('ABCDE1234F');
    expect(cleaned).not.toContain('user@example.org');
    expect(cleaned).not.toContain('9876543210');
    expect(cleaned).not.toContain('HDFC0001234');
    expect(cleaned).not.toContain('918273');
    expect(cleaned).not.toContain('123456789012');
  });

  it('emits citizen warnings for Aadhaar, PAN, IFSC, and OTP', () => {
    const warnings = detectSensitiveDataWarnings('Aadhaar 2345 6789 0123 OTP 123456 IFSC SBIN0001234');
    expect(warnings.length).toBeGreaterThanOrEqual(2);
  });

  it('blocks unsafe URL schemes and neutralizes CSV formula injection', () => {
    expect(safeOfficialHttpsUrl('javascript:alert(1)')).toBe('');
    expect(safeOfficialHttpsUrl('data:text/html,hi')).toBe('');
    expect(safeOfficialHttpsUrl('https://pfms.nic.in/')).toBe('https://pfms.nic.in/');

    expect(escapeCsvCell('=cmd|"/c calc"!A0')).toBe('"\'=cmd|""/c calc""!A0"');
    expect(escapeCsvCell('+1+1')).toBe("'+1+1");
    expect(escapeCsvCell('normal text')).toBe('normal text');
  });
});

describe('storage corruption handling', () => {
  it('flags corrupted JSON safely without throwing', () => {
    const prevStorage = globalThis.window?.localStorage;
    if (prevStorage) {
      prevStorage.setItem(STORAGE_KEY, '{not-valid-json');
      const loaded = loadWorkspaceState();
      expect(loaded.corrupted).toBe(true);
      expect(Array.isArray(loaded.state.milestones)).toBe(true);
      prevStorage.removeItem(STORAGE_KEY);
    }
  });
});
