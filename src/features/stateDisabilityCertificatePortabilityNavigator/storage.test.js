// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createEmptyDraft } from './schemas.js';
import {
  clearDraftStorage,
  loadDraftState,
  saveDraftState,
  STORAGE_KEY,
} from './storage.js';

describe('storage layer', () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearDraftStorage();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    clearDraftStorage();
  });

  it('keeps drafts strictly in memory when sessionOnly is true', () => {
    const draft = { ...createEmptyDraft(), caseAlias: 'SAMPLE-SESSION-1' };
    const result = saveDraftState(draft, { sessionOnly: true });
    expect(result.storageMode).toBe('memory');
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(loadDraftState({ sessionOnly: true }).draft.caseAlias).toBe('SAMPLE-SESSION-1');
  });

  it('persists sanitized drafts when localStorage opt-in is enabled', () => {
    const draft = {
      ...createEmptyDraft(),
      caseAlias: '1234 5678 9012',
      districtName: 'Test District',
    };
    const save = saveDraftState(draft, { sessionOnly: false });
    expect(save.storageMode).toBe('localStorage');
    expect(save.redactions.length).toBeGreaterThan(0);

    const raw = window.localStorage.getItem(STORAGE_KEY);
    expect(raw).not.toContain('1234 5678 9012');

    const loaded = loadDraftState({ sessionOnly: false });
    expect(loaded.recoveredFromCorruption).toBe(false);
    expect(loaded.draft.caseAlias).toBe('****9012');
    expect(loaded.draft.districtName).toBe('Test District');
  });

  it('recovers gracefully from corrupt or wrong-version payloads', () => {
    window.localStorage.setItem(STORAGE_KEY, '{corrupt-json');
    const bad = loadDraftState({ sessionOnly: false });
    expect(bad.recoveredFromCorruption).toBe(true);
    expect(bad.draft).toEqual(createEmptyDraft());

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 999, draft: {} }));
    const oldVer = loadDraftState({ sessionOnly: false });
    expect(oldVer.recoveredFromCorruption).toBe(true);
  });

  it('falls back to memory when localStorage throws', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    const result = saveDraftState({ ...createEmptyDraft(), caseAlias: 'fallback-1' }, { sessionOnly: false });
    expect(result.saved).toBe(true);
    expect(result.storageMode).toBe('memory-fallback');
  });
});
