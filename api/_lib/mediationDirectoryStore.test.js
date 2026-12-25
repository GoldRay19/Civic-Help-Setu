import { describe, it, expect, beforeEach } from 'vitest';
import {
  MEDIATION_DIRECTORY_COLLECTIONS,
  createMemoryMediationDirectoryStore,
  getProductionMediationDirectoryStore,
  isDeployedEnv,
  resetDevMediationDirectoryStoreForTests,
} from './mediationDirectoryStore.js';

describe('mediationDirectoryStore (#4905)', () => {
  beforeEach(() => {
    resetDevMediationDirectoryStoreForTests();
  });

  it('stores centres, sources, corrections, actor-isolated drafts, and audit entries in memory', async () => {
    const store = createMemoryMediationDirectoryStore();
    expect(store.kind).toBe('memory');
    expect((await store.listCentres()).length).toBeGreaterThan(0);
    expect((await store.listSources()).length).toBeGreaterThan(0);

    await store.putDraft({ id: 'd1', actorRef: 'med-a', privateNotes: 'Draft A' });
    await store.putDraft({ id: 'd2', actorRef: 'med-b', privateNotes: 'Draft B' });

    expect((await store.listDraftsByActor('med-a')).map((d) => d.id)).toEqual(['d1']);
    expect((await store.listDraftsByActor('med-b')).map((d) => d.id)).toEqual(['d2']);

    await store.appendAudit({ id: 'aud-1', action: 'test', createdAt: '2026-12-24T00:00:00.000Z' });
    expect((await store.listAudit()).length).toBe(1);

    await store.deleteDraft('d1');
    expect(await store.getDraft('d1')).toBeNull();
  });

  it('fails closed in deployed production/preview environments when Firestore is absent', async () => {
    expect(MEDIATION_DIRECTORY_COLLECTIONS.drafts).toBe('mediationDrafts');
    expect(isDeployedEnv({ NODE_ENV: 'production' })).toBe(true);
    expect(isDeployedEnv({ VERCEL_ENV: 'preview' })).toBe(true);
    expect(isDeployedEnv({ NODE_ENV: 'test' })).toBe(false);

    const prodStore = await getProductionMediationDirectoryStore({ NODE_ENV: 'production' });
    expect(prodStore).toBeNull();

    const devStore = await getProductionMediationDirectoryStore({ NODE_ENV: 'test' });
    expect(devStore).not.toBeNull();
  });
});
