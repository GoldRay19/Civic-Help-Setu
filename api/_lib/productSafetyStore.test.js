import { describe, it, expect, beforeEach } from 'vitest';
import {
  PRODUCT_SAFETY_COLLECTIONS,
  createMemoryProductSafetyStore,
  getProductionProductSafetyStore,
  isDeployedEnv,
  resetDevProductSafetyStoreForTests,
} from './productSafetyStore.js';

describe('productSafetyStore (#4902)', () => {
  beforeEach(() => {
    resetDevProductSafetyStoreForTests();
  });

  it('stores sources, recalls, incidents, submissions, isolated drafts, and audit records in memory', async () => {
    const store = createMemoryProductSafetyStore();
    expect(store.kind).toBe('memory');
    expect((await store.listSources()).length).toBeGreaterThan(0);
    expect((await store.listRecalls()).length).toBeGreaterThan(0);
    expect((await store.listIncidents()).length).toBeGreaterThan(0);

    await store.putDraft({ id: 'd1', actorRef: 'psft-a', notesSummary: 'User A chronology' });
    await store.putDraft({ id: 'd2', actorRef: 'psft-b', notesSummary: 'User B chronology' });

    expect((await store.listDraftsByActor('psft-a')).map((d) => d.id)).toEqual(['d1']);
    expect((await store.listDraftsByActor('psft-b')).map((d) => d.id)).toEqual(['d2']);

    await store.appendAudit({ id: 'aud-1', action: 'moderate_source', timestamp: '2026-12-24T00:00:00.000Z' });
    expect((await store.listAudit()).length).toBe(1);

    await store.deleteDraft('d1');
    expect(await store.getDraft('d1')).toBeNull();
  });

  it('fails closed in deployed environments when Firestore is unavailable', async () => {
    expect(PRODUCT_SAFETY_COLLECTIONS.drafts).toBe('productSafetyDrafts');
    expect(isDeployedEnv({ NODE_ENV: 'production' })).toBe(true);
    expect(isDeployedEnv({ VERCEL_ENV: 'preview' })).toBe(true);
    expect(isDeployedEnv({ NODE_ENV: 'test' })).toBe(false);

    const prodStore = await getProductionProductSafetyStore({ NODE_ENV: 'production' });
    expect(prodStore).toBeNull();

    const devStore = await getProductionProductSafetyStore({ NODE_ENV: 'test' });
    expect(devStore).not.toBeNull();
  });
});
