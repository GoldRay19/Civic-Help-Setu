import { describe, expect, it } from 'vitest';
import { createCropLossReviewHandler } from './crop-loss-source-reviews.js';
import { catalog } from '../../../src/features/cropLossEvidenceReconciliation/catalog.js';

const allow = { take: () => ({ allowed: true }) };
function memoryDb() {
  const values = new Map();
  const collection = { doc: id => ({ id, collection: () => ({ doc: event => ({ id: id + '/events/' + event }) }) }) };
  const snapshot = ref => ({ data: () => values.get(ref.id) });
  return { values, db: {
    collection: () => collection, getAll: async (...refs) => refs.map(snapshot),
    runTransaction: async fn => fn({
      get: async ref => snapshot(ref),
      set: (ref, value) => values.set(ref.id, value),
      create: (ref, value) => values.set(ref.id, value),
    }),
  } };
}
async function call(handler, method, body) {
  const res = { setHeader() {}, status(code) { this.code = code; return this; }, json(data) { this.data = data; return this; } };
  await handler({ method, body, headers: {} }, res);
  return res;
}
describe('crop-loss source review API', () => {
  it('persists minimal flags, deduplicates retries and restricts decisions by scope', async () => {
    const { db, values } = memoryDb();
    const options = { getDb: async () => db, rate: allow, readLimit: allow, now: () => new Date('2026-07-29T12:00:00Z') };
    const handler = createCropLossReviewHandler({ ...options, verify: async () => ({
      ok: true, actorId: 'test-reviewer', role: 'admin', jurisdiction: 'Maharashtra',
    }) });
    const record = catalog.records[2];
    const flag = { id: record.id, version: 1, revision: 0, action: 'submit', reason: 'changed' };
    expect((await call(handler, 'POST', flag)).code).toBe(200);
    expect((await call(handler, 'POST', flag)).code).toBe(200);
    expect(values.size).toBe(2);
    const decision = { ...flag, revision: 1, action: 'publish', reason: 'verified' };
    expect((await call(handler, 'POST', decision)).data.review).toMatchObject({ revision: 2, pending: [] });
    expect((await call(handler, 'GET')).data.reviews).toHaveLength(catalog.records.length);
    const denied = createCropLossReviewHandler({ ...options, verify: async () => ({
      ok: true, actorId: 'test-reviewer', role: 'admin', jurisdiction: 'Odisha',
    }) });
    expect((await call(denied, 'POST', { ...decision, revision: 2 })).code).toBe(403);
    expect(JSON.stringify([...values.values()])).not.toContain('test-reviewer');
  });
  it('fails closed for invalid fields and unavailable storage', async () => {
    const handler = createCropLossReviewHandler({ getDb: async () => null, rate: allow, readLimit: allow });
    const flag = { id: catalog.records[0].id, version: 1, revision: 0, action: 'submit', reason: 'broken' };
    expect((await call(handler, 'POST', { ...flag, phone: 'test' })).code).toBe(400);
    expect((await call(handler, 'POST', flag)).code).toBe(503);
    expect((await call(handler, 'GET')).code).toBe(503);
  });
  it('registers the endpoint in the shared dispatcher', async () => {
    const { createApiDispatcher } = await import('../../[...path].js');
    const dispatch = createApiDispatcher({ gatewayMiddleware: null, backpressureMiddleware: null });
    const res = await call((req, response) => dispatch({ ...req, url: '/api/crop-loss-source-reviews' }, response),
      'POST', { invalid: true });
    expect(res.code).toBe(400);
  });
});
