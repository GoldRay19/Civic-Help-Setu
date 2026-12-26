import { describe, it, expect } from 'vitest';
import {
  INLAND_WATERWAY_COLLECTIONS,
  createMemoryInlandWaterwayStore,
  getProductionInlandWaterwayStore,
  isDeployedEnv,
} from './inlandWaterwayStore.js';

describe('inlandWaterwayStore', () => {
  it('supports seeded CRUD and strict actor isolation in memory store', async () => {
    const store = createMemoryInlandWaterwayStore();
    expect(store.kind).toBe('memory');
    expect(store.persistent).toBe(false);
    expect(INLAND_WATERWAY_COLLECTIONS.enquiries).toBe('waterwayEnquiries');

    const sources = await store.listSources();
    expect(sources.length).toBeGreaterThan(0);

    await store.putEnquiry({ id: 'e1', actorRef: 'actor-a', questionSummary: 'Draft A' });
    await store.putEnquiry({ id: 'e2', actorRef: 'actor-b', questionSummary: 'Draft B' });

    const aList = await store.listEnquiriesByActor('actor-a');
    expect(aList).toHaveLength(1);
    expect(aList[0].id).toBe('e1');

    expect(await store.deleteEnquiry('e1')).toBe(true);
    expect(await store.getEnquiry('e1')).toBeNull();
  });

  it('detects deployed environments and fails closed without Firestore', async () => {
    expect(isDeployedEnv({ NODE_ENV: 'production' })).toBe(true);
    expect(isDeployedEnv({ VERCEL_ENV: 'preview' })).toBe(true);
    expect(isDeployedEnv({ NODE_ENV: 'development' })).toBe(false);
    expect(await getProductionInlandWaterwayStore({ NODE_ENV: 'production' })).toBeNull();
  });
});
