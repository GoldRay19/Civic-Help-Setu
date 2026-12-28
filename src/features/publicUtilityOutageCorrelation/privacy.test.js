import { describe, expect, it } from 'vitest';
import {
  cleanText,
  detectSensitiveData,
  redactSensitiveText,
  safeExternalUrl,
  validateCorrectionDraft,
  validateIncidentDraft,
} from './privacy.js';
import {
  STORAGE_KEY,
  clearWorkspaceState,
  loadWorkspaceState,
  saveWorkspaceState,
} from './storage.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
    _raw: map,
  };
}

describe('privacy detection and redaction', () => {
  it('detects Aadhaar, PAN, phone, email, UPI, account/meter ID, house address, and OTP keywords', () => {
    const samples = [
      '1234 5678 9012',
      'ABCDE1234F',
      '+91 9876543210',
      'resident@example.org',
      'citizen@okhdfcbank',
      'Consumer No: 8899776655',
      'Flat No: 402B',
      'Share OTP 4455',
    ];
    for (const s of samples) {
      expect(detectSensitiveData(s).hasPII).toBe(true);
    }
  });

  it('allows clean area-level corridor descriptions', () => {
    const check = detectSensitiveData('Ward 14 main arterial corridor near municipal water tank');
    expect(check.hasPII).toBe(false);
    expect(check.findings).toEqual([]);
  });

  it('redacts sensitive data and strips HTML tags', () => {
    const cleaned = redactSensitiveText(
      '<script>alert(1)</script>Ward 7 outage contact 9876543210 email a@b.co'
    );
    expect(cleaned).not.toContain('<script>');
    expect(cleaned).not.toContain('9876543210');
    expect(cleaned).toContain('[REDACTED_PHONE]');
    expect(cleaned).toContain('[REDACTED_EMAIL]');
    expect(cleanText('<b>Hello</b>')).toBe('Hello');
  });

  it('rejects unsafe URL schemes and embedded credentials', () => {
    expect(safeExternalUrl('https://power.delhi.gov.in')).toBe('https://power.delhi.gov.in/');
    expect(safeExternalUrl('javascript:alert(1)')).toBe('');
    expect(safeExternalUrl('data:text/html,<h1>x</h1>')).toBe('');
    expect(safeExternalUrl('https://user:pass@example.gov.in')).toBe('');
    expect(safeExternalUrl('')).toBe('');
  });

  it('validates incident and correction drafts', () => {
    expect(validateIncidentDraft({ corridor: 'ab', notes: '' }).valid).toBe(false);
    expect(validateIncidentDraft({ corridor: 'Sector 4 Park Road', notes: 'No water since morning' }).valid).toBe(true);
    expect(validateCorrectionDraft({
      sourceId: 'src-dl-power',
      issueType: 'broken_link',
      suggestedUrl: 'https://power.delhi.gov.in',
      details: 'Official link moved to updated portal directory path.',
    }).valid).toBe(true);
  });
});

describe('consent-gated storage', () => {
  it('refuses to persist when consentToSave is false and wipes existing data', () => {
    const storage = createMemoryStorage();
    const res1 = saveWorkspaceState({ consentToSave: true, stateId: 'IN-KA', draft: { corridor: 'Ward 5', notes: '' } }, storage);
    expect(res1.saved).toBe(true);
    expect(storage.getItem(STORAGE_KEY)).toBeTruthy();

    const res2 = saveWorkspaceState({ consentToSave: false, stateId: 'IN-KA' }, storage);
    expect(res2.saved).toBe(false);
    expect(storage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('redacts sensitive data before writing to localStorage', () => {
    const storage = createMemoryStorage();
    saveWorkspaceState({
      consentToSave: true,
      stateId: 'IN-DL',
      draft: { corridor: 'Sector 9', notes: 'Call 9876543210 immediately' },
      localCorrections: [{
        id: 'c1',
        sourceId: 'src-dl-power',
        issueType: 'outdated',
        details: 'Phone 9876543210 must not be stored raw in drafts.',
        createdAt: '2026-12-28T00:00:00Z',
      }],
    }, storage);

    const raw = storage.getItem(STORAGE_KEY);
    expect(raw).not.toContain('9876543210');
    expect(raw).toContain('[REDACTED_PHONE]');
  });

  it('recovers gracefully from corrupt JSON, wrong schema version, or throwing storage', () => {
    const storage = createMemoryStorage();
    storage.setItem(STORAGE_KEY, '{not-valid-json');
    expect(loadWorkspaceState(storage).stateId).toBe('IN-DL');

    storage.setItem(STORAGE_KEY, JSON.stringify({ schemaVersion: 99, consentToSave: true, stateId: 'IN-MH' }));
    expect(loadWorkspaceState(storage).consentToSave).toBe(false);

    const brokenStorage = {
      getItem: () => { throw new Error('denied'); },
      setItem: () => { throw new Error('quota'); },
      removeItem: () => { throw new Error('denied'); },
    };
    expect(loadWorkspaceState(brokenStorage).consentToSave).toBe(false);
    expect(saveWorkspaceState({ consentToSave: true }, brokenStorage).saved).toBe(false);
    expect(clearWorkspaceState(brokenStorage)).toBe(false);
  });
});
