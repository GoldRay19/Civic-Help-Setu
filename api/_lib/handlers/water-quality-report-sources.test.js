import { describe, expect, it, vi } from 'vitest';
import { createWaterQualityReportSourceHandler } from './water-quality-report-sources.js';

const invoke = async (handler, req) => {
  const response = { statusCode: 200, headers: {}, setHeader(name, value) { this.headers[name] = value; }, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };
  await handler(req, response);
  return response;
};

function memoryDb() {
  const documents = new Map();
  const ref = (collection, id) => ({
    id,
    path: `${collection}/${id}`,
    collection: child => ({ doc: childId => ref(`${collection}/${id}/${child}`, childId) }),
  });
  return {
    collection: name => ({ doc: id => ref(name, id) }),
    getAll: async (...refs) => refs.map(item => ({ id: item.id, data: () => documents.get(item.path) })),
    runTransaction: async callback => callback({
      get: async item => ({ data: () => documents.get(item.path) }),
      set: (item, value) => documents.set(item.path, value),
      create: (item, value) => {
        if (documents.has(item.path)) throw new Error('duplicate event');
        documents.set(item.path, value);
      },
    }),
  };
}

describe('water-quality report source review endpoint', () => {
  it('uses private no-store responses and rejects unsupported methods', async () => {
    const handler = createWaterQualityReportSourceHandler({ getDb: async () => null });
    const response = await invoke(handler, { method: 'PUT', headers: {} });
    expect(response.statusCode).toBe(405);
    expect(response.headers['Cache-Control']).toBe('private, no-store');
  });

  it('returns a recoverable unavailable state when the review store is unavailable', async () => {
    const handler = createWaterQualityReportSourceHandler({ getDb: async () => null });
    const response = await invoke(handler, { method: 'GET', headers: {} });
    expect(response.statusCode).toBe(503);
    expect(response.body.error).toBe('Review service unavailable');
  });

  it('rejects arbitrary source IDs and protects editorial decisions with server authorization', async () => {
    const verify = vi.fn(async () => ({ ok: false, status: 401 }));
    const handler = createWaterQualityReportSourceHandler({ getDb: async () => null, verify });
    const unknown = await invoke(handler, { method: 'POST', headers: {}, body: { action: 'submit', id: 'other-source', reason: 'changed', revision: 0, version: 1 } });
    expect(unknown.statusCode).toBe(400);
    expect(verify).not.toHaveBeenCalled();
    const protectedAction = await invoke(handler, { method: 'POST', headers: {}, body: { action: 'publish', id: 'jjm-wqmis-public-report', reason: 'verified', revision: 0, version: 1 } });
    expect(protectedAction.statusCode).toBe(401);
    expect(verify).toHaveBeenCalledOnce();
  });

  it('persists idempotent public source flags and exposes their revision to the catalogue', async () => {
    const db = memoryDb();
    const handler = createWaterQualityReportSourceHandler({ getDb: async () => db });
    const body = { action: 'submit', id: 'jjm-wqmis-public-report', reason: 'changed', revision: 0, version: 1 };
    const first = await invoke(handler, { method: 'POST', headers: {}, body });
    const retry = await invoke(handler, { method: 'POST', headers: {}, body });
    const listed = await invoke(handler, { method: 'GET', headers: {} });
    expect(first.statusCode).toBe(200);
    expect(retry.statusCode).toBe(200);
    expect(retry.body.review).toEqual(first.body.review);
    expect(listed.body.reviews.find(item => item.id === body.id)).toMatchObject({ revision: 1, pending: ['changed'], publication: 'listed' });
  });
});
