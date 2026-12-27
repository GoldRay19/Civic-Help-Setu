import { describe, it, expect } from 'vitest';
import { SCHEMA_VERSION, STORAGE_KEY } from '../data/pdsWeighingScaleData.js';
import {
  clearDraftState,
  createEmptyDraftState,
  loadDraftState,
  migrateDraftState,
  rollbackDraftState,
  saveDraftState,
} from './pdsWeighingScaleStorage.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
  };
}

describe('pdsWeighingScaleStorage (#6122)', () => {
  it('blocks saving without explicit consent', () => {
    const storage = createMemoryStorage();
    const res = saveDraftState(createEmptyDraftState(), { consentGranted: false, storage });
    expect(res.ok).toBe(false);
    expect(res.reason).toBe('consent_required');
    expect(storage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('saves, recovers, and clears clean drafts when consent is granted', () => {
    const storage = createMemoryStorage();
    const draft = createEmptyDraftState();
    draft.form.state = 'Karnataka';
    draft.form.district = 'Bengaluru Urban';
    draft.checkedEvidence = { fps_jurisdiction: true };

    const saved = saveDraftState(draft, { consentGranted: true, storage });
    expect(saved.ok).toBe(true);

    const loaded = loadDraftState(storage);
    expect(loaded.ok).toBe(true);
    expect(loaded.recovered).toBe(true);
    expect(loaded.state.form.state).toBe('Karnataka');
    expect(loaded.state.checkedEvidence.fps_jurisdiction).toBe(true);

    const cleared = clearDraftState(storage);
    expect(cleared.ok).toBe(true);
    expect(loadDraftState(storage).recovered).toBe(false);
  });

  it('blocks writes containing Aadhaar, phone, OTP, or password', () => {
    const storage = createMemoryStorage();
    const draft = createEmptyDraftState();
    draft.form.shopArea = 'Near booth, phone 9876543210, otp=5544';

    const res = saveDraftState(draft, { consentGranted: true, storage });
    expect(res.ok).toBe(false);
    expect(res.reason).toBe('pii_blocked');
    expect(storage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('migrates legacy v0 snapshots, supports rollback, and recovers from corrupt JSON', () => {
    const storage = createMemoryStorage();
    const legacy = { form: { state: 'Tamil Nadu' }, savedAt: '2026-10-01' };
    storage.setItem(STORAGE_KEY, JSON.stringify(legacy));

    const migrated = migrateDraftState(legacy);
    expect(migrated.schemaVersion).toBe(SCHEMA_VERSION);
    expect(migrated.previousVersionSnapshot).toEqual(legacy);

    const loaded = loadDraftState(storage);
    expect(loaded.state.schemaVersion).toBe(SCHEMA_VERSION);
    expect(loaded.state.form.state).toBe('Tamil Nadu');

    const rolled = rollbackDraftState(storage);
    expect(rolled.ok).toBe(true);
    expect(rolled.state.form.state).toBe('Tamil Nadu');

    storage.setItem(STORAGE_KEY, '{corrupt json');
    const broken = loadDraftState(storage);
    expect(broken.ok).toBe(false);
    expect(broken.error).toContain('could not be parsed');
  });
});
