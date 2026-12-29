import { describe, expect, it } from 'vitest';
import {
  isValidIsoDate,
  validateCorrectionReport,
  validateDirectoryRecord,
  validateFollowUpInput,
  validateRoutingInput,
} from './schema.js';
import {
  detectSensitiveData,
  escapeCsvCell,
  redactText,
  safeOfficialUrl,
  sanitizeForAuditLog,
} from './privacy.js';
import {
  clearWorkspaceState,
  DIRECTORY_STORAGE_KEY,
  loadDirectoryState,
  loadWorkspaceState,
  saveDirectoryState,
  saveWorkspaceState,
  WORKSPACE_STORAGE_KEY,
} from './storage.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

describe('portalOutageOfflineAlternatives/schema', () => {
  it('validates strict calendar ISO dates and rejects impossible dates', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
  });

  it('requires official HTTPS source URL, lastVerifiedDate, and later expiryDate for verified records', () => {
    const missingDates = validateDirectoryRecord({
      serviceName: 'Demo Service',
      title: 'Offline Desk',
      authorityName: 'State Dept',
      jurisdictionLevel: 'state',
      jurisdictionLabel: 'Kerala',
      channelType: 'offline_counter',
      serviceCategory: 'certificates_revenue',
      sourceUrl: 'https://example.com/',
      dataStatus: 'verified',
      lastVerifiedDate: '',
      expiryDate: '',
    });
    expect(missingDates.isValid).toBe(false);
    expect(missingDates.errors.some((e) => e.includes('official HTTPS government domain'))).toBe(true);
    expect(missingDates.errors.some((e) => e.includes('last-verified date'))).toBe(true);
    expect(missingDates.errors.some((e) => e.includes('expiry date'))).toBe(true);

    const badOrder = validateDirectoryRecord({
      serviceName: 'Demo Service',
      title: 'Offline Desk',
      authorityName: 'State Dept',
      jurisdictionLevel: 'state',
      jurisdictionLabel: 'Kerala',
      channelType: 'offline_counter',
      serviceCategory: 'certificates_revenue',
      sourceUrl: 'https://services.india.gov.in/',
      dataStatus: 'verified',
      lastVerifiedDate: '2026-12-29',
      expiryDate: '2026-12-01',
    });
    expect(badOrder.isValid).toBe(false);
    expect(badOrder.errors.some((e) => e.includes('strictly after'))).toBe(true);
  });

  it('rejects invalid routing, follow-up, and correction inputs', () => {
    expect(validateRoutingInput(null).isValid).toBe(false);
    expect(validateRoutingInput({
      serviceCategory: 'bogus',
      jurisdictionLevel: 'invalid',
      outageScenario: 'nope',
    }).isValid).toBe(false);

    expect(validateFollowUpInput({
      serviceLabel: 'RTO',
      stage: 'prepared_offline',
      actionDate: '2026-12-20',
      nextReviewDate: '2026-12-10',
    }).isValid).toBe(false);

    expect(validateCorrectionReport({
      issueType: 'expired_entry',
      description: 'short',
      suggestedSourceUrl: 'http://evil.example.com/fake',
    }).isValid).toBe(false);
  });
});

describe('portalOutageOfflineAlternatives/privacy', () => {
  it('redacts sensitive credentials, IDs, emails, phones, and reference IDs', () => {
    const sample =
      'OTP: 482910 Aadhaar 1234 5678 9012 PAN ABCDE1234F email user@example.org mobile 9876543210 REF-12345678 IFSC SBIN0001234';
    const res = redactText(sample);
    expect(res.redactionCount).toBeGreaterThanOrEqual(6);
    expect(res.text).not.toContain('482910');
    expect(res.text).not.toContain('1234 5678 9012');
    expect(res.text).not.toContain('ABCDE1234F');
    expect(res.text).not.toContain('user@example.org');
    expect(res.text).not.toContain('9876543210');
    expect(res.text).not.toContain('REF-12345678');
    expect(res.text).not.toContain('SBIN0001234');
  });

  it('flags forbidden sensitive keys in structured objects and strips them from audit logs', () => {
    const check = detectSensitiveData({ password: 'secret', title: 'ok' });
    expect(check.hasViolation).toBe(true);
    const cleaned = sanitizeForAuditLog({ password: 'secret', note: 'Call 9876543210' });
    expect(cleaned.password).toBe('[REDACTED_FIELD]');
    expect(cleaned.note).not.toContain('9876543210');
  });

  it('only accepts official HTTPS domains and neutralizes CSV formula injection', () => {
    expect(safeOfficialUrl('https://services.india.gov.in/foo?token=secret#frag')).toBe('https://services.india.gov.in/foo');
    expect(safeOfficialUrl('http://services.india.gov.in/')).toBe('');
    expect(safeOfficialUrl('https://lookalike-gov.example.com/')).toBe('');
    expect(safeOfficialUrl('javascript:alert(1)')).toBe('');

    expect(escapeCsvCell('=HYPERLINK("http://evil")')).toBe('"\'=HYPERLINK(""http://evil"")"');
    expect(escapeCsvCell('+SUM(A1:A2)')).toBe('"\'+SUM(A1:A2)"');
  });
});

describe('portalOutageOfflineAlternatives/storage', () => {
  it('recovers gracefully from corrupt JSON and persists redacted workspace state', () => {
    const store = createMemoryStorage();
    store.setItem(DIRECTORY_STORAGE_KEY, '{not-valid-json');
    store.setItem(WORKSPACE_STORAGE_KEY, 'broken-json');

    const dir = loadDirectoryState(store);
    expect(dir.recoveredFromCorrupt).toBe(true);
    expect(dir.records.length).toBeGreaterThan(0);

    const ws = loadWorkspaceState(store);
    expect(ws.recoveredFromCorrupt).toBe(true);
    expect(ws.state.notes).toEqual([]);

    const { saved, state } = saveWorkspaceState({
      checkedDocIds: ['doc-official-url'],
      notes: [{ id: 'n1', actionDate: '2026-12-29', text: 'Email me@test.org' }],
      followUps: [],
    }, store);
    expect(saved).toBe(true);
    expect(state.notes[0].text).not.toContain('me@test.org');
    expect(state.notes[0].isOfficialStatus).toBe(false);

    expect(saveDirectoryState({ records: dir.records, auditLog: [{ actor: 'a', note: '9876543210' }] }, store)).toBe(true);
    const reloadedDir = loadDirectoryState(store);
    expect(reloadedDir.auditLog[0].note).not.toContain('9876543210');

    const cleared = clearWorkspaceState(store);
    expect(cleared.checkedDocIds).toEqual([]);
  });
});
