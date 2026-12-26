import { describe, expect, it } from 'vitest';
import {
  STORAGE_KEY,
  clearWorkspaceState,
  createEmptyWorkspaceState,
  loadWorkspaceState,
  saveWorkspaceState,
} from './storage.js';

function makeStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

describe('officeAccessibilityVisitCoordinator storage (#5507)', () => {
  it('requires explicit consent before persisting and strips sensitive details', () => {
    const store = makeStorage();
    const state = {
      ...createEmptyWorkspaceState(),
      consentToPersist: false,
      selectedNeedIds: ['step_free_ramp'],
    };
    expect(saveWorkspaceState(state, store)).toBe(false);
    expect(store.getItem(STORAGE_KEY)).toBeNull();

    const consented = {
      ...state,
      consentToPersist: true,
      practicalNote: 'Officer Rajesh phone 9876543210 diagnosis: epilepsy',
      plainLanguage: true,
      highContrast: true,
    };
    expect(saveWorkspaceState(consented, store)).toBe(true);

    const loaded = loadWorkspaceState(store);
    expect(loaded.consentToPersist).toBe(true);
    expect(loaded.plainLanguage).toBe(true);
    expect(loaded.highContrast).toBe(true);
    expect(loaded.practicalNote).not.toContain('9876543210');
    expect(loaded.practicalNote).not.toContain('epilepsy');
    expect(loaded.practicalNote).not.toContain('Rajesh');

    expect(clearWorkspaceState(store)).toBe(true);
    expect(loadWorkspaceState(store).selectedNeedIds).toEqual([]);
  });
});
