import { afterEach, describe, expect, it } from 'vitest';
import {
  detectSensitivePatterns,
  escapeCsvCell,
  redactRentalNote,
  safeHttpsUrl,
  safeShareableHttpsUrl,
  sanitizeLocalReportForStorage,
} from './privacy.js';
import {
  isValidIsoDate,
  validateConflictReviewInput,
  validateCorrectionDraft,
  validateLocalReportDraft,
  validateSourceRecord,
} from './schema.js';
import {
  clearWorkspaceState,
  getDefaultWorkspaceState,
  loadWorkspaceState,
  saveWorkspaceState,
  STORAGE_KEY,
} from './storage.js';
import { OFFICIAL_SOURCES } from './catalog.js';

afterEach(() => {
  clearWorkspaceState();
});

describe('privacy & redaction helpers', () => {
  it('redacts rental-specific PII, addresses, UPI, IFSC, case IDs, and scripts', () => {
    const raw =
      '<script>alert(1)</script> Flat 402, phone 9876543210, email renter@example.com, ' +
      'UPI owner@oksbi, IFSC SBIN0001234, Acct no 123456789012, Ref LNL-2026-9988, ' +
      'OTP: 482910, Aadhaar 1234 5678 9012, PAN ABCDE1234F';
    const clean = redactRentalNote(raw);

    expect(clean).not.toContain('<script>');
    expect(clean).not.toContain('9876543210');
    expect(clean).not.toContain('renter@example.com');
    expect(clean).not.toContain('owner@oksbi');
    expect(clean).not.toContain('SBIN0001234');
    expect(clean).not.toContain('123456789012');
    expect(clean).not.toContain('LNL-2026-9988');
    expect(clean).not.toContain('482910');
    expect(clean).not.toContain('1234 5678 9012');
    expect(clean).not.toContain('ABCDE1234F');
    expect(clean).toContain('[REDACTED_PHONE]');
    expect(clean).toContain('[REDACTED_EMAIL]');
    expect(clean).toContain('[REDACTED_ADDRESS]');
  });

  it('detects sensitive categories for transparent UI shield alerts', () => {
    const hits = detectSensitivePatterns('Call 9876543210 at Flat 101 or demo@okhdfcbank');
    expect(hits).toContain('phone number');
    expect(hits).toContain('address');
    expect(hits).toContain('upi');
  });

  it('enforces HTTPS-only URLs and strips query strings/fragments', () => {
    expect(safeHttpsUrl('http://insecure.gov.in')).toBe('');
    expect(safeHttpsUrl('javascript:alert(1)')).toBe('');
    expect(safeShareableHttpsUrl('https://mohua.gov.in/acts?id=99#top')).toBe(
      'https://mohua.gov.in/acts'
    );
  });

  it('escapes spreadsheet formula injection prefixes', () => {
    expect(escapeCsvCell('=1+1')).toBe(`"'=1+1"`);
    expect(escapeCsvCell('@IMPORTXML()')).toBe(`"'@IMPORTXML()"`);
    expect(escapeCsvCell('Safe "quoted" text')).toBe('"Safe ""quoted"" text"');
  });

  it('always stamps user-submitted reports as unverified local records', () => {
    const sanitized = sanitizeLocalReportForStorage({
      id: 'loc-1',
      shortLabel: 'Deposit issue Flat 2B',
      dataKind: 'official_reference', // attempt to spoof official flag
    });
    expect(sanitized.dataKind).toBe('local_report_unverified');
    expect(sanitized.shortLabel).toContain('[REDACTED_ADDRESS]');
  });
});

describe('schema validation & catalog integrity', () => {
  it('validates real calendar ISO dates only', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
  });

  it('validates every official/illustrative source entry in the catalog', () => {
    OFFICIAL_SOURCES.forEach((src) => {
      const check = validateSourceRecord(src);
      expect(check.valid, `${src.id}: ${check.errors.join(', ')}`).toBe(true);
    });
  });

  it('rejects invalid local reports, conflict reviews, and correction drafts', () => {
    expect(validateLocalReportDraft({ shortLabel: 'x' }).valid).toBe(false);
    expect(validateConflictReviewInput({ conflictId: '', resolutionStatus: 'bad' }).valid).toBe(false);
    expect(
      validateCorrectionDraft({ stateId: 'maharashtra', summary: 'too short', officialUrl: 'http://bad' }).valid
    ).toBe(false);
  });
});

describe('storage & session-only privacy mode', () => {
  it('persists redacted state in memory/storage and clears localStorage in session-only mode', () => {
    const state = {
      ...getDefaultWorkspaceState(),
      localReports: [
        {
          id: 'loc-1',
          shortLabel: 'Test 9876543210',
          stateId: 'maharashtra',
          issueCategory: 'security_deposit',
        },
      ],
    };
    const saved = saveWorkspaceState(state);
    expect(saved.backend).toBeDefined();

    const loaded = loadWorkspaceState();
    expect(loaded.localReports[0].shortLabel).toContain('[REDACTED_PHONE]');
    expect(loaded.localReports[0].dataKind).toBe('local_report_unverified');

    const sessionResult = saveWorkspaceState({ ...state, sessionOnlyMode: true });
    expect(sessionResult.persisted).toBe(false);
    expect(sessionResult.backend).toBe('session_memory_only');
    if (typeof window !== 'undefined' && window.localStorage) {
      expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    }
  });
});
