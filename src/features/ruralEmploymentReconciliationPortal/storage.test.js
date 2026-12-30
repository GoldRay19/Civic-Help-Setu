import { describe, expect, it } from 'vitest';
import {
  clearPortalState,
  loadPortalState,
  savePortalState,
  STORAGE_KEY,
} from './storage.js';

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => {
      store.set(k, String(v));
    },
    removeItem: (k) => {
      store.delete(k);
    },
  };
}

describe('ruralEmploymentReconciliationPortal storage (#5796)', () => {
  it('persists workflow drafts, recovers interrupted sessions, and redacts sensitive fields', () => {
    const mockStorage = createMemoryStorage();
    const saved = savePortalState(
      {
        language: 'hi',
        activeRole: 'reviewer',
        draft: {
          draftId: 'draft-test-1',
          currentStep: 3,
          completedSteps: [1, 2],
          lastSavedAt: '2026-12-28T15:30:00Z',
          inProgress: true,
          values: {
            stateId: 'kerala',
            district: 'Wayanad',
            recordType: 'wage_delay',
            demandDate: '2026-11-10',
            notes: 'Called 9876543210 Aadhaar 1234 5678 9012',
          },
        },
        submissions: [],
      },
      mockStorage
    );
    expect(saved.ok).toBe(true);
    expect(saved.state.draft.values.notes).not.toContain('9876543210');
    expect(saved.state.draft.values.notes).not.toContain('1234 5678 9012');

    const loaded = loadPortalState(mockStorage);
    expect(loaded.recoveredSession).toBe(true);
    expect(loaded.state.language).toBe('hi');
    expect(loaded.state.activeRole).toBe('reviewer');
    expect(loaded.state.draft.currentStep).toBe(3);

    clearPortalState(mockStorage);
    expect(mockStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('recovers gracefully from corrupt JSON without throwing', () => {
    const mockStorage = createMemoryStorage();
    mockStorage.setItem(STORAGE_KEY, '{not-valid-json');
    const loaded = loadPortalState(mockStorage);
    expect(loaded.warning).toContain('could not be read');
    expect(loaded.recoveredSession).toBe(false);
    expect(loaded.state.language).toBe('en');
  });

  it('falls back to in-memory mode with warning when storage quota is exceeded', () => {
    const brokenStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {},
    };
    const res = savePortalState(
      {
        language: 'en',
        draft: { inProgress: true, currentStep: 2, values: { district: 'Pune' } },
      },
      brokenStorage
    );
    expect(res.ok).toBe(false);
    expect(res.mode).toBe('memory');
    expect(res.warning).toContain('full or blocked');
  });
});
