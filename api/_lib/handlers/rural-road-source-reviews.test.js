import { describe, expect, it, vi } from 'vitest';
import { createRuralRoadReviewHandler } from './rural-road-source-reviews.js';
import { documents } from '../../../src/features/ruralRoadMaintenance/catalog.js';

const allowRate = { take: () => ({ allowed: true }) };
function memoryDatabase() {
  const records = new Map();
  const collection = { doc: id => ({ id, collection: () => ({ doc: eventId => ({ id: `${id}/events/${eventId}` }) }) }) };
  const db = {
    collection: () => collection,
    getAll: async (...refs) => refs.map(ref => ({ exists: records.has(ref.id), data: () => records.get(ref.id) })),
    runTransaction: async work => work({
      get: async ref => ({ exists: records.has(ref.id), data: () => records.get(ref.id) }),
      set: (ref, value) => records.set(ref.id, value),
      create: (ref, value) => records.set(ref.id, value),
    }),
  };
  return { db, records };
}
async function call(handler, method, body, headers = {}) {
  const response = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, status(code) { this.code = code; return this; }, json(data) { this.data = data; return this; } };
  await handler({ method, body, headers }, response);
  return response;
}

describe('rural road official-source review endpoint', () => {
  it('deduplicates minimal source flags and exposes no reporter identity fields', async () => {
    const { db, records } = memoryDatabase();
    const handler = createRuralRoadReviewHandler({ getDb: async () => db, rate: allowRate, readLimit: allowRate,
      now: () => new Date('2027-04-30T12:00:00.000Z') });
    const command = { id: documents[0].id, version: documents[0].version, action: 'submit', reason: 'changed', revision: 0 };
    const first = await call(handler, 'POST', command);
    const retry = await call(handler, 'POST', command);
    expect(first.code).toBe(200);
    expect(retry.code).toBe(200);
    expect(first.data.review).toMatchObject({ revision: 1, pending: ['changed'], publication: 'listed' });
    expect(records.size).toBe(2);
    expect(JSON.stringify([...records.values()])).not.toMatch(/email|phone|address|aadhaar/i);
  });

  it('requires an in-scope administrator for source decisions and refreshes the review date', async () => {
    const { db } = memoryDatabase();
    const getDb = async () => db;
    const handler = createRuralRoadReviewHandler({ getDb, rate: allowRate, readLimit: allowRate,
      verify: async () => ({ ok: true, actorId: 'reviewer-1', role: 'admin', jurisdiction: 'India' }),
      now: () => new Date('2027-04-30T12:00:00.000Z') });
    const submit = { id: documents[0].id, version: 1, action: 'submit', reason: 'changed', revision: 0 };
    await call(handler, 'POST', submit);
    const reviewed = await call(handler, 'POST', { ...submit, action: 'publish', reason: 'verified', revision: 1 }, { authorization: 'Bearer verified' });
    expect(reviewed.code).toBe(200);
    expect(reviewed.data.review).toMatchObject({ revision: 2, publication: 'listed', checked: '2027-04-30', pending: [] });
    expect(documents[0].checked).toBe('2026-12-28');

    const denied = createRuralRoadReviewHandler({ getDb: vi.fn(), rate: allowRate,
      verify: async () => ({ ok: true, actorId: 'reviewer-2', role: 'admin', jurisdiction: 'Elsewhere' }) });
    const rejected = await call(denied, 'POST', { ...submit, action: 'withhold', revision: 0 }, { authorization: 'Bearer verified' });
    expect(rejected.code).toBe(403);
  });

  it('fails closed when storage is unavailable and rejects malformed commands', async () => {
    const unavailable = createRuralRoadReviewHandler({ getDb: async () => null, rate: allowRate, readLimit: allowRate });
    expect((await call(unavailable, 'GET')).code).toBe(503);
    const { db } = memoryDatabase();
    const handler = createRuralRoadReviewHandler({ getDb: async () => db, rate: allowRate, readLimit: allowRate });
    expect((await call(handler, 'POST', { id: documents[0].id, version: 1, action: 'submit', reason: 'contact me', revision: 0 })).code).toBe(400);
    expect((await call(handler, 'POST', { id: documents[0].id, version: 1, action: 'submit', reason: 'broken', revision: 0, phone: '1234567890' })).code).toBe(400);
  });

  it('registers the source-review endpoint in the shared API dispatcher', async () => {
    const { createApiDispatcher } = await import('../../[...path].js');
    const dispatch = createApiDispatcher({
      gatewayMiddleware: null,
      backpressureMiddleware: null,
      meshLayer: { executeRoute: (req, res, _, run) => run(req, res) },
      idempotencyLayer: { execute: (_req, _res, _key, run) => run() },
    });
    const response = await call(
      (req, res) => dispatch({ ...req, url: '/api/rural-road-source-reviews' }, res),
      'POST', { id: documents[0].id, version: 1, action: 'submit', reason: 'unsupported', revision: 0 },
    );
    expect(response.code).toBe(400);
  });
});
