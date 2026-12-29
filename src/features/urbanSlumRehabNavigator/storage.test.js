// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createEmptyDraft } from './schemas.js';
import {
  STORAGE_KEY,
  clearNavigatorDraft,
  loadNavigatorDraft,
  resetMemoryStoreForTests,
  saveNavigatorDraft,
} from './storage.js';

describe('storage persistence and recovery', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetMemoryStoreForTests();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns empty state when no draft is saved', () => {
    const result = loadNavigatorDraft('2026-12-29');
    expect(result.status).toBe('empty');
    expect(result.draft.activeStageId).toBe('survey');
  });

  it('persists and reloads valid drafts', () => {
    const draft = createEmptyDraft('2026-12-29');
    draft.checkedDocIds = ['doc-survey-notice'];
    draft.activeStageId = 'objection';

    const saved = saveNavigatorDraft(draft);
    expect(saved.persisted).toBe(true);
    expect(saved.mode).toBe('localStorage');

    const loaded = loadNavigatorDraft('2026-12-29');
    expect(loaded.status).toBe('ok');
    expect(loaded.draft.checkedDocIds).toEqual(['doc-survey-notice']);
    expect(loaded.draft.activeStageId).toBe('objection');
  });

  it('recovers safely from corrupt JSON payloads', () => {
    window.localStorage.setItem(STORAGE_KEY, '{not-valid-json');
    const loaded = loadNavigatorDraft('2026-12-29');
    expect(loaded.status).toBe('recovered');
    expect(loaded.warning).toMatch(/corrupted/i);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('clears localStorage when session-only mode is enabled', () => {
    const draft = createEmptyDraft('2026-12-29');
    saveNavigatorDraft(draft);
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toBeNull();

    draft.preferences.sessionOnly = true;
    const saved = saveNavigatorDraft(draft);
    expect(saved.persisted).toBe(false);
    expect(saved.mode).toBe('session-only');
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('falls back to in-memory storage when localStorage throws', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    const draft = createEmptyDraft('2026-12-29');
    draft.checkedDocIds = ['doc-survey-slip'];

    const saved = saveNavigatorDraft(draft);
    expect(saved.persisted).toBe(false);
    expect(saved.mode).toBe('memory-fallback');
    expect(saved.warning).toMatch(/memory/i);

    const loaded = loadNavigatorDraft('2026-12-29');
    expect(loaded.status).toBe('memory-fallback');
    expect(loaded.draft.checkedDocIds).toEqual(['doc-survey-slip']);
    clearNavigatorDraft();
  });
});
