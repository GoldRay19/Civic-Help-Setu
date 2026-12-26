import { afterEach, describe, expect, it } from 'vitest';
import {
  STORAGE_SCHEMA_VERSION,
  clearTrackerState,
  loadTrackerState,
  saveTrackerState,
} from './storage.js';

describe('slumRehabTransitRent storage & draft recovery (#6132)', () => {
  const key = 'unit-test-workspace';

  afterEach(() => {
    clearTrackerState(key);
    delete globalThis.window;
  });

  it('falls back to in-memory storage when window.localStorage is unavailable', () => {
    const saved = saveTrackerState({ records: [{ id: 'a' }] }, key);
    expect(saved.ok).toBe(true);
    expect(saved.storageMode).toBe('memory');

    const loaded = loadTrackerState(key);
    expect(loaded.recovered).toBe(false);
    expect(loaded.state).toEqual({ records: [{ id: 'a' }] });

    clearTrackerState(key);
    expect(loadTrackerState(key).state).toBeNull();
  });

  it('recovers safely from corrupted JSON and mismatched schema versions', () => {
    const store = new Map();
    globalThis.window = {
      localStorage: {
        getItem: (k) => store.get(k) ?? null,
        setItem: (k, v) => store.set(k, v),
        removeItem: (k) => store.delete(k),
      },
    };

    store.set(`civic_slum_rehab_tracker_v1_${key}`, '{broken-json');
    const badJson = loadTrackerState(key);
    expect(badJson.recovered).toBe(true);
    expect(badJson.state).toBeNull();
    expect(badJson.error).toMatch(/could not be read/i);

    store.set(
      `civic_slum_rehab_tracker_v1_${key}`,
      JSON.stringify({ schemaVersion: STORAGE_SCHEMA_VERSION + 99, data: { old: true } }),
    );
    const badSchema = loadTrackerState(key);
    expect(badSchema.recovered).toBe(true);
    expect(badSchema.state).toBeNull();
    expect(badSchema.error).toMatch(/incompatible schema version/i);
  });
});
