/** @vitest-environment jsdom */
import { afterEach, describe, expect, it } from 'vitest';
import { loadDashboard, saveDashboard } from './storage.js';
import { EMPTY_DASHBOARD } from './catalog.js';

afterEach(() => localStorage.clear());

describe('emergency restoration local storage', () => {
  it('round-trips a valid empty workspace', () => {
    expect(saveDashboard(EMPTY_DASHBOARD).ok).toBe(true);
    expect(loadDashboard().status).toBe('ready');
  });

  it('shows partial data state and excludes malformed persisted entries', () => {
    localStorage.setItem('civic-emergency-restoration-dashboard-v1', JSON.stringify({
      schemaVersion: 1,
      records: [{ id: 'invalid' }],
      dependencies: [],
      audit: [{ action: 'publish-unreviewed', at: 'yesterday' }],
    }));
    const loaded = loadDashboard();
    expect(loaded.status).toBe('partial');
    expect(loaded.state.records).toEqual([]);
    expect(loaded.state.audit).toEqual([]);
  });
});
