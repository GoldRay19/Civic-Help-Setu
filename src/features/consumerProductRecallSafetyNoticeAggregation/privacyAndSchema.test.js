import { describe, expect, it } from 'vitest';
import {
  AGGREGATED_OFFICIAL_NOTICES,
  AUTHORITIES,
  SEED_USER_REPORTS,
} from './catalog.js';
import {
  detectSensitivePatterns,
  escapeCsvCell,
  redactRecallNote,
  safeHttpsUrl,
  safeShareableHttpsUrl,
  sanitizeUserReportForStorage,
} from './privacy.js';
import {
  isValidIsoDate,
  RECORD_ORIGINS,
  validateAuthorityRecord,
  validateRecallNotice,
  validateUserObservation,
} from './schema.js';
import {
  clearWorkspaceState,
  loadWorkspaceState,
  saveWorkspaceState,
} from './storage.js';

describe('schema validation', () => {
  it('validates strict ISO dates and rejects invalid calendar dates', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
    expect(isValidIsoDate(null)).toBe(false);
  });

  it('validates every authority and official notice in catalog', () => {
    for (const auth of Object.values(AUTHORITIES)) {
      const check = validateAuthorityRecord(auth);
      expect(check.valid, `${auth.id}: ${check.errors.join(', ')}`).toBe(true);
    }

    for (const notice of AGGREGATED_OFFICIAL_NOTICES) {
      const check = validateRecallNotice(notice);
      expect(check.valid, `${notice.id}: ${check.errors.join(', ')}`).toBe(true);
    }

    for (const report of SEED_USER_REPORTS) {
      const check = validateUserObservation(report);
      expect(check.valid, `${report.id}: ${check.errors.join(', ')}`).toBe(true);
    }
  });
});

describe('privacy & URL safety', () => {
  it('redacts personal identifiers, secrets, UPI, addresses, IMEIs, and order refs', () => {
    const raw =
      '<script>alert(1)</script> Call +91 9876543210 email a@b.co Aadhaar 1234 5678 9012 UPI test@okaxis INV-2026-001122 Flat 12B IMEI 123456789012345 token=secret123';
    const redacted = redactRecallNote(raw);
    expect(redacted).not.toContain('<script>');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('a@b.co');
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('test@okaxis');
    expect(redacted).not.toContain('INV-2026-001122');
    expect(redacted).not.toContain('123456789012345');
    expect(redacted).not.toContain('secret123');

    const findings = detectSensitivePatterns(raw);
    expect(findings.length).toBeGreaterThanOrEqual(4);
  });

  it('rejects non-HTTPS URLs and strips query strings for sharing', () => {
    expect(safeHttpsUrl('http://example.com')).toBe('');
    expect(safeHttpsUrl('javascript:alert(1)')).toBe('');
    expect(safeShareableHttpsUrl('https://www.bis.gov.in/recalls?token=abc#sec')).toBe(
      'https://www.bis.gov.in/recalls'
    );
  });

  it('neutralizes CSV formula prefixes', () => {
    expect(escapeCsvCell('=1+1')).toBe('"\'=1+1"');
    expect(escapeCsvCell('+cmd')).toBe('"\'+cmd"');
    expect(escapeCsvCell('@SUM(A1)')).toBe('"\'@SUM(A1)"');
    expect(escapeCsvCell('normal "text"')).toBe('"normal ""text"""');
  });

  it('forces user_report origin when sanitizing for storage', () => {
    const poisoned = sanitizeUserReportForStorage({
      id: 'REP-X',
      recordOrigin: RECORD_ORIGINS.OFFICIAL_REGULATOR,
      productSummary: '<b>Item</b> phone 9876543210',
      observationNote: 'Note with email user@example.com',
      submittedDate: '2026-12-20',
      auditHistory: [],
    });
    expect(poisoned.recordOrigin).toBe(RECORD_ORIGINS.USER_REPORT);
    expect(poisoned.productSummary).not.toContain('<b>');
    expect(poisoned.observationNote).toContain('[REDACTED_EMAIL]');
  });
});

describe('storage fallback and persistence', () => {
  it('saves, reloads redacted state, and resets cleanly', () => {
    clearWorkspaceState();
    const saveRes = saveWorkspaceState({
      stateId: 'maharashtra',
      categoryId: 'electronics_chargers',
      checkedChecklistIds: ['chk_stop_use'],
      userReports: [
        {
          id: 'REP-MEM',
          recordOrigin: RECORD_ORIGINS.OFFICIAL_REGULATOR,
          productSummary: 'Charger',
          observationNote: 'Call 9876543210',
          submittedDate: '2026-12-22',
          reviewDecision: 'pending_review',
          auditHistory: [],
        },
      ],
    });
    expect(['localStorage', 'memory']).toContain(saveRes.backend);

    const loaded = loadWorkspaceState();
    expect(loaded.stateId).toBe('maharashtra');
    expect(loaded.checkedChecklistIds).toContain('chk_stop_use');
    expect(loaded.userReports[0].recordOrigin).toBe(RECORD_ORIGINS.USER_REPORT);
    expect(loaded.userReports[0].observationNote).toContain('[REDACTED_PHONE]');

    const reset = clearWorkspaceState();
    expect(reset.stateId).toBe('all');
  });
});
