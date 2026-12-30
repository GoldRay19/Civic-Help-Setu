import { describe, expect, it } from 'vitest';
import { buildLocalLogEntry, detectAndMaskPII, maskReferenceId } from './privacy.js';
import {
  isValidIsoDate,
  parseNonNegativeNumber,
  sanitizePersistedState,
} from './schema.js';
import { clearTrackerState, loadTrackerState, saveTrackerState } from './storage.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, v),
    removeItem: (k) => map.delete(k),
  };
}

describe('privacy, schema, and storage helpers', () => {
  it('masks Aadhaar, PAN, IFSC, mobile, and bank account numbers', () => {
    const sample =
      'Aadhaar 1234 5678 9012 PAN ABCDE1234F IFSC SBIN0001234 phone 9876543210 acct 12345678901234';
    const { masked, findings } = detectAndMaskPII(sample);
    expect(masked).not.toContain('1234 5678 9012');
    expect(masked).not.toContain('ABCDE1234F');
    expect(masked).not.toContain('SBIN0001234');
    expect(masked).not.toContain('9876543210');
    expect(masked).not.toContain('12345678901234');
    expect(findings).toEqual(
      expect.arrayContaining(['aadhaar', 'pan', 'ifsc', 'mobile', 'bank_account']),
    );
  });

  it('masks reference IDs to last 4 characters and builds safe log entries', () => {
    expect(maskReferenceId('TOK-2026-4821')).toBe('****4821');
    expect(maskReferenceId('')).toBe('REF-NONE');
    const entry = buildLocalLogEntry({
      referenceId: 'JFORM-99887766',
      stage: 'payment',
      status: 'payment_mismatch',
      note: 'Call me on 9876543210 about shortfall',
      recordedAt: '2026-12-30',
    });
    expect(entry.maskedRef).toBe('****7766');
    expect(entry.note).toContain('[MOBILE-REDACTED]');
    expect(entry.note).not.toContain('9876543210');
    expect(entry.redactionsApplied).toContain('mobile');
  });

  it('validates ISO dates, non-negative numbers, and sanitizes corrupt state', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(parseNonNegativeNumber('12.345')).toBe(12.35);
    expect(parseNonNegativeNumber('-1')).toBeNull();
    expect(parseNonNegativeNumber('')).toBeNull();

    const clean = sanitizePersistedState({
      checkedReceipts: ['registration_slip', 'unknown_item', 'registration_slip'],
      entries: [null, { id: '1', stage: 'token', maskedRef: '****1234', note: 'ok' }],
    });
    expect(clean.checkedReceipts).toEqual(['registration_slip']);
    expect(clean.entries).toHaveLength(1);
  });

  it('persists, recovers from corrupt JSON, and falls back to memory storage', () => {
    const store = createMemoryStorage();
    const saved = saveTrackerState(
      { checkedReceipts: ['weighment_slip'], entries: [] },
      store,
    );
    expect(saved.mode).toBe('localStorage');
    expect(loadTrackerState(store).checkedReceipts).toEqual(['weighment_slip']);

    store.setItem('chs_crop_procurement_token_payment_tracker_v1', '{bad-json');
    expect(loadTrackerState(store).checkedReceipts).toEqual([]);

    const memSaved = saveTrackerState(
      { checkedReceipts: ['token_notice'], entries: [] },
      null,
    );
    expect(memSaved.mode).toBe('memory');
    expect(loadTrackerState(null).checkedReceipts).toEqual(['token_notice']);

    clearTrackerState(store);
    expect(loadTrackerState(store).checkedReceipts).toEqual([]);
  });
});
