// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  detectSensitivePatterns,
  escapeCsvCell,
  redactConsumerNote,
  safeHttpsUrl,
  safeShareableHttpsUrl,
} from './privacy.js';
import {
  STORAGE_KEY,
  clearWorkspaceState,
  isPersistentStorageAvailable,
  loadWorkspaceState,
  saveWorkspaceState,
} from './storage.js';

afterEach(() => {
  clearWorkspaceState();
  vi.restoreAllMocks();
});

describe('privacy safeguards', () => {
  it('redacts personal identifiers, financial credentials, addresses, and consumer case IDs', () => {
    const raw =
      'Aadhaar 1234 5678 9012, PAN ABCDE1234F, phone 9876543210, mail citizen@example.com, ' +
      'OTP: 482910, acct no 123456789012, IFSC SBIN0001234, UPI user@oksbi, ' +
      'Flat No 12B, Case CC/2026/00987, Case No. 123/2026, Diary No 45/2026, ' +
      'NCH-2026-445566, coords 19.0760, 72.8777 <script>alert(1)</script>';
    const clean = redactConsumerNote(raw);

    expect(clean).not.toContain('1234 5678 9012');
    expect(clean).not.toContain('ABCDE1234F');
    expect(clean).not.toContain('9876543210');
    expect(clean).not.toContain('citizen@example.com');
    expect(clean).not.toContain('482910');
    expect(clean).not.toContain('SBIN0001234');
    expect(clean).not.toContain('user@oksbi');
    expect(clean).not.toContain('CC/2026/00987');
    expect(clean).not.toContain('123/2026');
    expect(clean).not.toContain('45/2026');
    expect(clean).not.toContain('NCH-2026-445566');
    expect(clean).not.toContain('19.0760');
    expect(clean).not.toContain('<script>');
    expect(clean).toContain('[REDACTED_CASE_REF]');
  });

  it('detects sensitive pattern categories for UI privacy banners', () => {
    const hits = detectSensitivePatterns('Email me at a@b.co with OTP 123456 and EJG/998877');
    expect(hits).toContain('email address');
    expect(hits).toContain('otp');
    expect(hits).toContain('case ref');
    expect(detectSensitivePatterns('Invoice saved offline')).toEqual([]);
  });

  it('allows only HTTPS URLs, strips queries, and neutralizes CSV formula injection', () => {
    expect(safeHttpsUrl('https://e-jagriti.gov.in/help')).toBe('https://e-jagriti.gov.in/help');
    expect(safeHttpsUrl('http://e-jagriti.gov.in/')).toBe('');
    expect(safeHttpsUrl('javascript:alert(1)')).toBe('');
    expect(safeShareableHttpsUrl('https://e-jagriti.gov.in/case?id=99#top')).toBe(
      'https://e-jagriti.gov.in/case'
    );

    expect(escapeCsvCell('=1+1')).toBe(`"'=1+1"`);
    expect(escapeCsvCell('+cmd')).toBe(`"'+cmd"`);
    expect(escapeCsvCell('@SUM')).toBe(`"'@SUM"`);
    expect(escapeCsvCell('safe "note"')).toBe(`"safe ""note"""`);
  });
});

describe('offline-first browser storage', () => {
  it('persists redacted state in localStorage and recovers from corrupt JSON', () => {
    const saved = saveWorkspaceState({
      stateId: 'kerala',
      disputeType: 'invalid_type',
      filingMode: 'invalid_mode',
      plannedForum: 'invalid_forum',
      customRuleTitle: 'Circular mail user@example.org',
      checkedChecklistIds: ['chk-chronology'],
      privateDraftNote: 'Phone 9876543210 saved',
      progressEntries: [
        {
          id: 'n1',
          shortLabel: 'Warranty note',
          stage: 'admitted',
          notes: 'Ref CC/2026/12345',
        },
      ],
    });
    expect(saved.persisted).toBe(true);
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toContain('9876543210');
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toContain('CC/2026/12345');
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toContain('user@example.org');

    const loaded = loadWorkspaceState();
    expect(loaded.stateId).toBe('kerala');
    expect(loaded.disputeType).toBe('goods_defect');
    expect(loaded.filingMode).toBe('efiling_ejagriti');
    expect(loaded.plannedForum).toBe('unsure');
    expect(loaded.customRuleTitle).toContain('[REDACTED_EMAIL]');
    expect(loaded.checkedChecklistIds).toEqual(['chk-chronology']);
    expect(loaded.progressEntries[0].notes).toContain('[REDACTED_CASE_REF]');

    window.localStorage.setItem(STORAGE_KEY, '{corrupt json');
    expect(loadWorkspaceState().stateId).toBe('maharashtra');
  });

  it('falls back to in-memory storage when localStorage throws', () => {
    const proto = Object.getPrototypeOf(window.localStorage);
    vi.spyOn(proto, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    expect(isPersistentStorageAvailable()).toBe(false);
    const res = saveWorkspaceState({ stateId: 'gujarat', checkedChecklistIds: [] });
    expect(res).toEqual({ persisted: false, backend: 'memory' });
    expect(loadWorkspaceState().stateId).toBe('gujarat');
  });
});
