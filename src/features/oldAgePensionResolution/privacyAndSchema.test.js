// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import {
  detectSensitiveData,
  escapeCsvCell,
  redactSafeText,
  safeHttpsUrl,
} from './privacy.js';
import { isValidIsoDate, diffIsoDays } from './schema.js';
import {
  clearWorkspaceState,
  loadWorkspaceState,
  saveWorkspaceState,
  STORAGE_KEY,
} from './storage.js';

describe('privacy & redaction helpers', () => {
  it('redacts Aadhaar, VID, OTP, PIN, bank account, IFSC, UPI, phone, email, PAN, and PPO refs', () => {
    const sample =
      'Aadhaar 1234 5678 9012, VID 1234 5678 9012 3456, OTP 482910, acct 98765432101234, ' +
      'IFSC HDFC0001234, UPI user@okaxis, phone +91 9876543210, mail a@b.co, PAN ABCDE1234F, ' +
      'PPO-12345678, SPARSH-99887766';
    const redacted = redactSafeText(sample);
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('482910');
    expect(redacted).not.toContain('98765432101234');
    expect(redacted).not.toContain('HDFC0001234');
    expect(redacted).not.toContain('user@okaxis');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('a@b.co');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('PPO-12345678');
    expect(redacted).not.toContain('SPARSH-99887766');
  });

  it('strips script and HTML tags safely', () => {
    const dirty = 'Note <script>alert(1)</script><img src=x onerror=alert(2)> safe text';
    const clean = redactSafeText(dirty);
    expect(clean).not.toContain('<script');
    expect(clean).not.toContain('<img');
    expect(clean).toContain('safe text');
  });

  it('detects sensitive categories for inline privacy warnings', () => {
    const hits = detectSensitiveData('Aadhaar 1234 5678 9012 IFSC SBIN0000123 OTP: 123456');
    expect(hits).toContain('Aadhaar number');
    expect(hits).toContain('IFSC code');
    expect(hits).toContain('OTP/PIN/password');
  });

  it('rejects non-HTTPS, script, and credential-bearing URLs', () => {
    expect(safeHttpsUrl('https://nsap.nic.in/')).toBe('https://nsap.nic.in/');
    expect(safeHttpsUrl('http://nsap.nic.in/')).toBe('');
    expect(safeHttpsUrl('javascript:alert(1)')).toBe('');
    expect(safeHttpsUrl('https://user:pass@nsap.nic.in/')).toBe('');
    expect(safeHttpsUrl('not-a-url')).toBe('');
  });

  it('neutralizes CSV formula prefixes', () => {
    expect(escapeCsvCell('=1+1')).toBe('"\'=1+1"');
    expect(escapeCsvCell('+foo')).toBe('"\'+foo"');
    expect(escapeCsvCell('-bar')).toBe('"\'-bar"');
    expect(escapeCsvCell('@baz')).toBe('"\'@baz"');
  });
});

describe('schema date utilities', () => {
  it('validates strict calendar dates and computes day differences', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
    expect(diffIsoDays('2026-12-01', '2026-12-29')).toBe(28);
    expect(diffIsoDays('bad', '2026-12-29')).toBeNull();
  });
});

describe('local storage persistence', () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearWorkspaceState();
  });

  it('redacts sensitive fields before persisting and recovers from corrupt JSON', () => {
    saveWorkspaceState({
      schemeId: 'state_old_age',
      stateId: 'up',
      problemArea: 'delayed_credit',
      followUpEntries: [
        {
          id: 'fu-1',
          actionDate: '2026-12-29',
          stage: 'grievance_filed',
          stageLabel: 'Grievance filed',
          channelOrOffice: 'DSWO office',
          summary: 'My Aadhaar 1234 5678 9012 and OTP 112233',
          reminderDate: '2027-01-10',
        },
      ],
    });
    const raw = window.localStorage.getItem(STORAGE_KEY);
    expect(raw).not.toContain('1234 5678 9012');
    expect(raw).not.toContain('112233');

    const loaded = loadWorkspaceState();
    expect(loaded.stateId).toBe('up');
    expect(loaded.followUpEntries).toHaveLength(1);

    window.localStorage.setItem(STORAGE_KEY, '{corrupt json');
    expect(loadWorkspaceState().stateId).toBe('generic');
  });
});
