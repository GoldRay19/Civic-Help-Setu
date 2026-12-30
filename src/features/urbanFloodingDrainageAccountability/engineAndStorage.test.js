import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  computeAccountabilityMetrics,
  computeDocumentReadiness,
  evaluateSourceFreshness,
  filterHotspots,
  getSourceById,
  resolveJurisdictionRoute,
} from './engine.js';
import { SCHEMA_VERSION } from './schema.js';
import {
  buildStorageKey,
  clearPersistedState,
  loadPersistedState,
  savePersistedState,
  STORAGE_PREFIX,
} from './storage.js';

const REF_DATE = '2026-12-30';

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

describe('freshness evaluation & edge states (#6915)', () => {
  it('computes fresh, aging, outdated, missing_date, conflicting, incomplete, and unavailable states', () => {
    expect(evaluateSourceFreshness(getSourceById('ULB-BMC-17'), REF_DATE).state).toBe('fresh');
    expect(evaluateSourceFreshness(getSourceById('ST-MH-GRV-10'), REF_DATE).state).toBe('aging');
    expect(evaluateSourceFreshness(getSourceById('ULB-BBMP-21'), REF_DATE).state).toBe('outdated');
    expect(evaluateSourceFreshness(getSourceById('ST-UP-RAHAT-13'), REF_DATE).state).toBe('missing_date');
    expect(evaluateSourceFreshness(getSourceById('ULB-MCD-19'), REF_DATE).state).toBe('conflicting');
    expect(evaluateSourceFreshness(getSourceById('ULB-GCC-20'), REF_DATE).state).toBe('incomplete');
    expect(evaluateSourceFreshness(getSourceById('DIST-TELEMETRY-16'), REF_DATE).state).toBe('unavailable');
  });
});

describe('multi-level jurisdiction routing & accountability metrics (#6915)', () => {
  it('routes National Highway and Railway corridors to central authorities with conflict warnings', () => {
    const nhaiRoute = resolveJurisdictionRoute({
      jurisdictionId: 'mh_mumbai_bmc',
      corridorType: 'national_highway',
    }, REF_DATE);
    expect(nhaiRoute.primarySource.id).toBe('CEN-NHAI-06');
    expect(nhaiRoute.hasDataCaveat).toBe(true);

    const railRoute = resolveJurisdictionRoute({
      jurisdictionId: 'dl_delhi_mcd',
      corridorType: 'railway_corridor',
    }, REF_DATE);
    expect(railRoute.primarySource.id).toBe('CEN-RAIL-07');
  });

  it('routes industrial effluent to MPCB in Maharashtra and CPCB elsewhere', () => {
    const mh = resolveJurisdictionRoute({
      jurisdictionId: 'mh_pune_pmc',
      corridorType: 'industrial_effluent',
    }, REF_DATE);
    expect(mh.primarySource.id).toBe('ST-MH-MPCB-11');

    const other = resolveJurisdictionRoute({
      jurisdictionId: 'generic_fallback',
      corridorType: 'industrial_effluent',
    }, REF_DATE);
    expect(other.primarySource.id).toBe('CEN-CPCB-08');
  });

  it('surfaces DDMA & RTI on recurring hotspots and triggers safety flag for danger/deep water', () => {
    const res = resolveJurisdictionRoute({
      jurisdictionId: 'ka_bengaluru_bbmp',
      corridorType: 'ward_street',
      depthBand: 'above_knee',
      recurringHotspot: true,
      priorReferencePresent: true,
    }, REF_DATE);
    expect(res.safetyTriggered).toBe(true);
    expect(res.primaryFreshness.state).toBe('outdated');
    expect(res.secondarySources.some((s) => s.source.id === 'CEN-RTI-05')).toBe(true);
    expect(res.secondarySources.some((s) => s.source.id === 'CEN-CPGRAMS-04')).toBe(true);
    expect(res.recommendedEscalation.some((e) => e.highlighted)).toBe(true);
  });

  it('filters illustrative hotspots and computes accountability metrics accurately', () => {
    const all = filterHotspots({}, REF_DATE);
    expect(all.length).toBe(5);
    expect(all.every((item) => item.isOfficialRecord === false)).toBe(true);

    const delhi = filterHotspots({ state: 'Delhi' }, REF_DATE);
    expect(delhi.length).toBe(1);
    expect(delhi[0].status).toBe('jurisdiction_dispute');

    const none = filterHotspots({ query: 'nonexistent-xyz-999' }, REF_DATE);
    expect(none).toEqual([]);

    const metrics = computeAccountabilityMetrics(all, OFFICIAL_SOURCES, REF_DATE);
    expect(metrics.totalSamples).toBe(5);
    expect(metrics.unavailableSourceCount).toBe(1);
    expect(metrics.caveatSourceCount).toBeGreaterThan(0);
  });

  it('calculates document readiness progress', () => {
    const empty = computeDocumentReadiness([]);
    expect(empty.requiredComplete).toBe(false);
    expect(empty.percent).toBe(0);

    const reqDone = computeDocumentReadiness([
      'doc-safety',
      'doc-landmark',
      'doc-timestamp',
      'doc-metadata',
    ]);
    expect(reqDone.requiredComplete).toBe(true);
    expect(reqDone.completedRequired).toBe(reqDone.requiredCount);
  });
});

describe('scoped storage resilience (#6915)', () => {
  it('namespaces keys, saves, loads, migrates 0.9.0 drafts, and clears safely', () => {
    expect(buildStorageKey('user 123!')).toBe(`${STORAGE_PREFIX}user123`);
    const storage = createMemoryStorage();
    const loadedEmpty = loadPersistedState({ scope: 'u1', storage });
    expect(loadedEmpty.status).toBe('empty');

    const saved = savePersistedState(
      { ...loadedEmpty.state, checkedDocs: ['doc-safety'] },
      { scope: 'u1', storage },
    );
    expect(saved.ok).toBe(true);
    const loaded = loadPersistedState({ scope: 'u1', storage });
    expect(loaded.status).toBe('loaded');
    expect(loaded.state.checkedDocs).toEqual(['doc-safety']);

    storage.setItem(
      buildStorageKey('u2'),
      JSON.stringify({
        draft: { schemaVersion: '0.9.0', ward: 'Legacy Ward', landmark: 'Old culvert', date: '2026-10-10', description: 'Legacy text entry.' },
      }),
    );
    const migrated = loadPersistedState({ scope: 'u2', storage });
    expect(migrated.status).toBe('migrated');
    expect(migrated.state.schemaVersion).toBe(SCHEMA_VERSION);
    expect(migrated.state.draft.wardOrZone).toBe('Legacy Ward');

    clearPersistedState({ scope: 'u1', storage });
    expect(loadPersistedState({ scope: 'u1', storage }).status).toBe('empty');
  });

  it('recovers gracefully from corrupt JSON, quota exceeded, and unavailable storage', () => {
    const corrupt = createMemoryStorage({ [buildStorageKey('bad')]: '{not-json' });
    expect(loadPersistedState({ scope: 'bad', storage: corrupt }).status).toBe('corrupt');

    const quotaStorage = {
      getItem: () => null,
      setItem: () => {
        const err = new Error('Quota');
        err.name = 'QuotaExceededError';
        throw err;
      },
      removeItem: () => {},
    };
    expect(savePersistedState({ draft: {} }, { scope: 'q', storage: quotaStorage }).status).toBe('quota_exceeded');
    expect(loadPersistedState({ scope: 'none', storage: null }).status).toBe('unavailable');
  });
});
