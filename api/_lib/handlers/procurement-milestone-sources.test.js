import { describe, expect, it, vi } from 'vitest';
import { createProcurementMilestoneSourceHandler } from './procurement-milestone-sources.js';
import { sourceCatalog } from '../../../src/features/procurementMilestonePaymentExplorer/catalog.js';

const allowRate = { take: () => ({ allowed: true }) };

function memoryDb() {
  const docs = new Map();
  const makeRef = (collection, id) => ({
    id,
    path: `${collection}/${id}`,
    collection: (child) => ({ doc: (childId) => makeRef(`${collection}/${id}/${child}`, childId) }),
  });
  return {
    collection: (name) => ({ doc: (id) => makeRef(name, id) }),
    getAll: async (...refs) => refs.map((ref) => ({ id: ref.id, exists: docs.has(ref.path), data: () => docs.get(ref.path) })),
    runTransaction: async (work) =>
      work({
        get: async (ref) => ({ exists: docs.has(ref.path), data: () => docs.get(ref.path) }),
        set: (ref, value) => docs.set(ref.path, value),
        create: (ref, value) => {
          if (docs.has(ref.path)) throw new Error('duplicate event');
          docs.set(ref.path, value);
        },
      }),
  };
}

async function invoke(handler, req) {
  const res = {
    statusCode: 200,
    headers: {},
    setHeader(k, v) {
      this.headers[k] = v;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
  await handler(req, res);
  return res;
}

describe('procurement milestone source review endpoint', () => {
  it('enforces private no-store headers, rejects unsupported methods, and fails closed when DB is unavailable', async () => {
    const handler = createProcurementMilestoneSourceHandler({ getDb: async () => null, rate: allowRate, readLimit: allowRate });
    const badMethod = await invoke(handler, { method: 'DELETE', headers: {} });
    expect(badMethod.statusCode).toBe(405);
    expect(badMethod.headers['Cache-Control']).toBe('private, no-store');

    const unavailable = await invoke(handler, { method: 'GET', headers: {} });
    expect(unavailable.statusCode).toBe(503);
    expect(unavailable.body.error).toBe('Review service unavailable');
  });

  it('rejects unknown source IDs and enforces admin role and jurisdiction on editorial actions', async () => {
    const verify = vi.fn(async () => ({ ok: true, actorId: 'admin-1', role: 'admin', jurisdiction: 'Maharashtra' }));
    const handler = createProcurementMilestoneSourceHandler({ getDb: async () => memoryDb(), verify, rate: allowRate, readLimit: allowRate });

    const unknown = await invoke(handler, {
      method: 'POST',
      headers: {},
      body: { action: 'submit', id: 'fabricated-source', reason: 'broken', revision: 0, version: 1 },
    });
    expect(unknown.statusCode).toBe(400);
    expect(verify).not.toHaveBeenCalled();

    const outOfScope = await invoke(handler, {
      method: 'POST',
      headers: { authorization: 'Bearer tok' },
      body: { action: 'publish', id: sourceCatalog[0].id, reason: 'verified', revision: 0, version: 1 },
    });
    expect(outOfScope.statusCode).toBe(403);
  });

  it('supports idempotent public flags and authorized editorial decisions', async () => {
    const db = memoryDb();
    const handler = createProcurementMilestoneSourceHandler({
      getDb: async () => db,
      verify: async () => ({ ok: true, actorId: 'admin-india', role: 'admin', jurisdiction: 'India' }),
      rate: allowRate,
      readLimit: allowRate,
      now: () => new Date('2026-12-29T10:00:00.000Z'),
    });

    const flag = { action: 'submit', id: sourceCatalog[0].id, reason: 'changed', revision: 0, version: 1 };
    const first = await invoke(handler, { method: 'POST', headers: {}, body: flag });
    const retry = await invoke(handler, { method: 'POST', headers: {}, body: flag });
    expect(first.statusCode).toBe(200);
    expect(retry.statusCode).toBe(200);
    expect(retry.body.review).toEqual(first.body.review);

    const published = await invoke(handler, {
      method: 'POST',
      headers: { authorization: 'Bearer tok' },
      body: { action: 'publish', id: sourceCatalog[0].id, reason: 'verified', revision: 1, version: 1 },
    });
    expect(published.statusCode).toBe(200);
    expect(published.body.review).toMatchObject({ revision: 2, publication: 'listed', checked: '2026-12-29', pending: [] });
  });

  it('registers cleanly in the shared API dispatcher', async () => {
    const { createApiDispatcher } = await import('../../[...path].js');
    const dispatch = createApiDispatcher({
      gatewayMiddleware: null,
      backpressureMiddleware: null,
      meshLayer: { executeRoute: (req, res, _, run) => run(req, res) },
      idempotencyLayer: { execute: (_req, _res, _key, run) => run() },
    });
    const response = await invoke(
      (req, res) => dispatch({ ...req, url: '/api/procurement-milestone-sources' }, res),
      { method: 'POST', headers: {}, body: { action: 'submit', id: 'unknown-id', reason: 'broken', revision: 0, version: 1 } },
    );
    expect(response.statusCode).toBe(400);
  });
});
