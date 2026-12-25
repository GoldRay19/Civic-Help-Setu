import { describe, it, expect, beforeEach } from 'vitest';
import {
  WATERBODY_SAFETY_COLLECTIONS,
  createMemoryWaterbodySafetyStore,
  getProductionWaterbodySafetyStore,
  isDeployedEnv,
  resetDevWaterbodySafetyStoreForTests,
} from './waterbodySafetyDirectoryStore.js';

describe('waterbodySafetyDirectoryStore (#4903)', () => {
  beforeEach(() => {
    resetDevWaterbodySafetyStoreForTests();
  });

  it('manages sites, authorities, notices, observations, isolated drafts, and audit logs in memory', async () => {
    const store = createMemoryWaterbodySafetyStore();
    expect(store.kind).toBe('memory');
    expect((await store.listSites()).length).toBeGreaterThanOrEqual(7);
    expect((await store.listAuthorities()).length).toBeGreaterThanOrEqual(10);
    expect((await store.listNotices()).length).toBeGreaterThanOrEqual(10);
    expect((await store.listObservations()).length).toBeGreaterThanOrEqual(3);

    await store.putDraft({ id: 'd1', actorRef: 'wbsd-a', selectedWaterbodyId: 'wb-sukhna-lake-chd' });
    await store.putDraft({ id: 'd2', actorRef: 'wbsd-b', selectedWaterbodyId: 'wb-powai-lake-mum' });

    expect((await store.listDraftsByActor('wbsd-a')).map((d) => d.id)).toEqual(['d1']);
    expect((await store.listDraftsByActor('wbsd-b')).map((d) => d.id)).toEqual(['d2']);

    await store.appendAudit({ id: 'aud-1', action: 'test', at: '2026-12-24T00:00:00.000Z' });
    expect((await store.listAudit()).length).toBe(1);

    await store.deleteDraft('d1');
    expect(await store.getDraft('d1')).toBeNull();
  });

  it('fails closed in deployed production/preview environments when Firestore is unavailable', async () => {
    expect(WATERBODY_SAFETY_COLLECTIONS.notices).toBe('waterbodySafetyNotices');
    expect(isDeployedEnv({ NODE_ENV: 'production' })).toBe(true);
    expect(isDeployedEnv({ VERCEL_ENV: 'preview' })).toBe(true);
    expect(isDeployedEnv({ NODE_ENV: 'test' })).toBe(false);

    const prodStore = await getProductionWaterbodySafetyStore({ NODE_ENV: 'production' });
    expect(prodStore).toBeNull();

    const devStore = await getProductionWaterbodySafetyStore({ NODE_ENV: 'test' });
    expect(devStore).not.toBeNull();
  });
});
