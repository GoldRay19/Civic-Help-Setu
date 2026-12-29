// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EXPLORER_META } from './catalog.js';
import { clearExplorerState, loadExplorerState, saveExplorerState } from './storage.js';

describe('consent-gated explorer storage', () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearExplorerState();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    clearExplorerState();
  });

  it('writes nothing before explicit consent is granted', () => {
    const result = saveExplorerState({
      consentGranted: false,
      drafts: [{ draftId: 'd1', issueSummary: 'Test note' }],
    });
    expect(result.saved).toBe(false);
    expect(result.reason).toBe('consent_not_granted');
    expect(window.localStorage.getItem(EXPLORER_META.storageKey)).toBeNull();
  });

  it('redacts sensitive data and strips upload keys prior to persisting with consent', () => {
    const result = saveExplorerState({
      consentGranted: true,
      drafts: [
        {
          draftId: 'd1',
          issueSummary: 'Phone 9876543210 Aadhaar 1234 5678 9012',
          photo: 'data:image/png;base64,abc',
        },
      ],
    });
    expect(result.saved).toBe(true);
    expect(result.storageMode).toBe('local');

    const raw = window.localStorage.getItem(EXPLORER_META.storageKey);
    expect(raw).not.toContain('9876543210');
    expect(raw).not.toContain('1234 5678 9012');
    expect(raw).not.toContain('photo');

    const loaded = loadExplorerState();
    expect(loaded.consentGranted).toBe(true);
    expect(loaded.drafts).toHaveLength(1);
    expect(loaded.recoveredFromCorruption).toBe(false);
  });

  it('recovers cleanly from corrupted JSON in localStorage', () => {
    window.localStorage.setItem(EXPLORER_META.storageKey, '{corrupt-json');
    const loaded = loadExplorerState();
    expect(loaded.recoveredFromCorruption).toBe(true);
    expect(loaded.consentGranted).toBe(false);
    expect(loaded.drafts).toEqual([]);
    expect(window.localStorage.getItem(EXPLORER_META.storageKey)).toBeNull();
  });

  it('falls back to memory storage when localStorage throws', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    const saveResult = saveExplorerState({
      consentGranted: true,
      drafts: [{ draftId: 'mem-1', issueSummary: 'Saved in memory fallback' }],
    });
    expect(saveResult.saved).toBe(true);
    expect(saveResult.storageMode).toBe('memory');

    const loaded = loadExplorerState();
    expect(loaded.storageMode).toBe('memory');
    expect(loaded.drafts).toHaveLength(1);
    expect(loaded.drafts[0].draftId).toBe('mem-1');
  });
});
