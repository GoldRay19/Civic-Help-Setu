import { describe, it, expect } from 'vitest';
import {
  createMemoryCemeteryNavigatorStore,
  getProductionCemeteryNavigatorStore,
  isDeployedEnv,
  resetDevCemeteryNavigatorStoreForTests,
} from './cemeteryNavigatorStore.js';

describe('cemeteryNavigatorStore (#4901)', () => {
  it('detects deployed environments and fails closed when Firestore is unavailable in production/preview', async () => {
    expect(isDeployedEnv({ NODE_ENV: 'production' })).toBe(true);
    expect(isDeployedEnv({ VERCEL_ENV: 'preview' })).toBe(true);
    expect(isDeployedEnv({ NODE_ENV: 'test' })).toBe(false);

    const prodStore = await getProductionCemeteryNavigatorStore({ NODE_ENV: 'production' });
    expect(prodStore).toBeNull();

    resetDevCemeteryNavigatorStoreForTests();
    const devStore = await getProductionCemeteryNavigatorStore({ NODE_ENV: 'development' });
    expect(devStore).not.toBeNull();
    expect(devStore.kind).toBe('memory');
  });

  it('isolates drafts by actorRef and preserves audit order in memory store', async () => {
    const store = createMemoryCemeteryNavigatorStore();
    expect((await store.listSources()).length).toBeGreaterThan(0);
    expect((await store.listRules()).length).toBeGreaterThan(0);

    await store.putDraft({ id: 'd1', actorRef: 'cem-a', state: { trackId: 'plot_record_enquiry' } });
    await store.putDraft({ id: 'd2', actorRef: 'cem-b', state: { trackId: 'fee_dispute' } });

    expect((await store.listDraftsByActor('cem-a')).map((d) => d.id)).toEqual(['d1']);
    expect((await store.listDraftsByActor('cem-b')).map((d) => d.id)).toEqual(['d2']);

    await store.deleteDraft('d1');
    expect(await store.getDraft('d1')).toBeNull();

    await store.appendAudit({ id: 'a1', seq: 1 });
    await store.appendAudit({ id: 'a2', seq: 2 });
    expect((await store.listAudit(1)).map((a) => a.id)).toEqual(['a2']);
  });
});
