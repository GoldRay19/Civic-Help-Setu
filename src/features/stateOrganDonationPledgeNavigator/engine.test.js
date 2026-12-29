import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  buildAuthoritySummary,
  buildFamilyChecklistState,
  buildPlainTextSummary,
  buildRedactedJsonExport,
  buildSourcesCsvExport,
  evaluateAllSources,
  filterSources,
  getOrderedRegistrationPathways,
  getUpdateRoutes,
  groupConflictingSources,
  resolveStateProfile,
  summarizeFreshness,
} from './engine.js';
import { FRESHNESS_STATUS } from './schema.js';
import {
  STORAGE_KEY,
  clearSavedState,
  getDefaultPersistedState,
  loadSavedState,
  saveStateIfOptedIn,
} from './storage.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

describe('engine: authority resolution, filtering, conflicts, and exports', () => {
  const evaluated = evaluateAllSources({
    sources: OFFICIAL_SOURCES,
    includeEdgeCases: true,
    referenceDate: '2026-12-29',
  });

  it('resolves known states and falls back cleanly for unknown state codes', () => {
    expect(resolveStateProfile('TN').usedFallback).toBe(false);
    expect(resolveStateProfile('TN').profile.name).toBe('Tamil Nadu');
    expect(resolveStateProfile('XX').usedFallback).toBe(true);
    expect(resolveStateProfile('XX').profile.code).toBe('other_state_ut');
  });

  it('includes synthetic edge-case counts when enabled', () => {
    const summary = summarizeFreshness(evaluated);
    expect(summary.total).toBeGreaterThan(OFFICIAL_SOURCES.length);
    expect(summary[FRESHNESS_STATUS.UNAVAILABLE]).toBeGreaterThanOrEqual(2);
    expect(summary[FRESHNESS_STATUS.MISSING_DATE]).toBeGreaterThanOrEqual(1);
    expect(summary[FRESHNESS_STATUS.STALE]).toBeGreaterThanOrEqual(1);
    expect(summary[FRESHNESS_STATUS.CONFLICTING]).toBeGreaterThanOrEqual(2);
  });

  it('groups Form 2 vs Form 7 conflicting comparison records side-by-side', () => {
    const groups = groupConflictingSources(evaluated);
    expect(groups.some((g) => g.groupId === 'dl-vs-notto-registry' && g.items.length === 2)).toBe(
      true
    );
  });

  it('filters sources by state, department, freshness, and query', () => {
    const tnSources = filterSources(evaluated, { stateCode: 'TN', departmentId: 'state_sotto_rotto' });
    expect(tnSources.some((s) => s.id === 'src-sotto-tn')).toBe(true);
    expect(tnSources.some((s) => s.id === 'src-sotto-kl')).toBe(false);

    const unavailableOnly = filterSources(evaluated, {
      stateCode: 'all',
      freshnessFilter: FRESHNESS_STATUS.UNAVAILABLE,
    });
    expect(unavailableOnly.length).toBeGreaterThanOrEqual(2);
    expect(unavailableOnly.every((s) => s.isClickable === false)).toBe(true);

    const none = filterSources(evaluated, { stateCode: 'TN', query: 'nonexistent-xyz-token' });
    expect(none).toEqual([]);
  });

  it('routes primary authority based on service type', () => {
    const dlSummary = buildAuthoritySummary({
      stateCode: 'MH',
      district: 'Pune',
      serviceId: 'driving_licence_declaration',
      evaluatedSources: evaluated,
    });
    expect(dlSummary.primaryAuthority.id).toBe('src-morth-parivahan');

    const grievanceSummary = buildAuthoritySummary({
      stateCode: 'other_state_ut',
      customStateName: 'Goa',
      serviceId: 'status_check_and_grievance',
      evaluatedSources: evaluated,
    });
    expect(grievanceSummary.usedFallback).toBe(true);
    expect(grievanceSummary.displayState).toContain('Goa');
    expect(grievanceSummary.primaryAuthority.id).toBe('src-cpgrams');
  });

  it('orders selected registration pathways and update routes first', () => {
    const pathways = getOrderedRegistrationPathways('driving_licence_declaration', evaluated);
    expect(pathways[0].serviceId).toBe('driving_licence_declaration');
    expect(pathways[0].isSelected).toBe(true);

    const updates = getUpdateRoutes(evaluated, 'pledge_withdrawal');
    expect(updates[0].serviceId).toBe('pledge_withdrawal');
  });

  it('builds checklist state and safe TXT/JSON/CSV exports with suppressed links', () => {
    const authoritySummary = buildAuthoritySummary({
      stateCode: 'DL',
      district: 'New Delhi',
      serviceId: 'new_pledge_online',
      evaluatedSources: evaluated,
    });
    const checklistState = buildFamilyChecklistState(['fam-share-intent', 'fam-save-helpline']);
    expect(checklistState.completedCount).toBe(2);
    expect(checklistState.percent).toBe(33);

    const txt = buildPlainTextSummary({
      authoritySummary,
      checklistState,
      referenceNotes: [
        {
          referenceLabel: 'Folder',
          maskedReference: '[MASKED_REF:***4821]',
          stateCode: 'DL',
          district: 'New Delhi',
          note: 'Kept offline',
          aadhaar: '123456789012',
        },
      ],
    });
    expect(txt).toContain('1800-11-4770');
    expect(txt).toContain('[DONE]');
    expect(txt).not.toContain('123456789012');

    const jsonStr = buildRedactedJsonExport({
      authoritySummary,
      evaluatedSources: evaluated,
      checklistState,
      referenceNotes: [{ referenceLabel: 'Note', aadhaar: '123456789012' }],
    });
    const parsed = JSON.parse(jsonStr);
    expect(parsed.isOfficialSubmission).toBe(false);
    expect(parsed.makesMedicalEligibilityDecisions).toBe(false);
    expect(jsonStr).not.toContain('123456789012');
    expect(parsed.sources.find((s) => s.id === 'src-edge-untrusted-url').url).toBe(
      '[SUPPRESSED]'
    );

    const csv = buildSourcesCsvExport(evaluated);
    expect(csv).toContain('[SUPPRESSED]');
    expect(csv).toContain('Source ID');
  });
});

describe('storage: opt-in persistence defaults and sanitization', () => {
  it('stays off by default and refuses to persist without opt-in', () => {
    const store = createMemoryStorage();
    expect(loadSavedState(store)).toEqual(getDefaultPersistedState());
    expect(
      saveStateIfOptedIn({ persistLocally: false, stateCode: 'TN' }, store)
    ).toBe(false);
    expect(store.getItem(STORAGE_KEY)).toBeNull();
  });

  it('persists opted-in sanitized state, handles corruption, and clears cleanly', () => {
    const store = createMemoryStorage();
    const ok = saveStateIfOptedIn(
      {
        persistLocally: true,
        stateCode: 'KL',
        district: 'Ernakulam',
        serviceId: 'pledge_withdrawal',
        completedChecklistIds: ['fam-share-intent'],
        referenceNotes: [{ referenceLabel: 'Card copy', aadhaar: '123456789012' }],
      },
      store
    );
    expect(ok).toBe(true);
    expect(store.getItem(STORAGE_KEY)).not.toContain('123456789012');

    const loaded = loadSavedState(store);
    expect(loaded.stateCode).toBe('KL');
    expect(loaded.completedChecklistIds).toEqual(['fam-share-intent']);

    store.setItem(STORAGE_KEY, '{corrupted-json');
    expect(loadSavedState(store)).toEqual(getDefaultPersistedState());

    clearSavedState(store);
    expect(store.getItem(STORAGE_KEY)).toBeNull();
  });
});
