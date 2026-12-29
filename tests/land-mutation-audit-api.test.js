import { describe, expect, it } from 'vitest';
import { createLandMutationAuditHandler } from '../api/_lib/handlers/land-mutation-audit.js';
import { createRateLimiter } from '../api/_lib/abuseGuard.js';

function memoryStore() {
  const docs = new Map();
  const ref = (collection, id) => ({ key: collection + '/' + id, id,
    set: async (value) => { docs.set(collection + '/' + id, value); } });
  const snapshot = (r) => ({ id: r.id, exists: docs.has(r.key), data: () => docs.get(r.key) });
  return {
    collection: (name) => ({ doc: (id) => ref(name, id),
      where: () => ({ limit: () => ({ get: async () => ({ docs: [...docs].filter(([k, v]) => k.startsWith(name + '/') && v.status === 'pending').map(([k]) => snapshot(ref(name, k.split('/')[1]))) }) }) }),
      orderBy: () => ({ limit: () => ({ get: async () => ({ docs: [...docs].filter(([k]) => k.startsWith(name + '/')).map(([k]) => snapshot(ref(name, k.split('/')[1]))) }) }) }),
    }),
    getAll: async (...refs) => refs.map(snapshot),
    runTransaction: async (fn) => {
      const writes = [];
      const result = await fn({ get: async (r) => snapshot(r), set: (r, value, options) => writes.push([r, value, options]) });
      for (const [r, value, options] of writes) docs.set(r.key, options?.merge ? { ...docs.get(r.key), ...value } : value);
      return result;
    },
  };
}

async function call(handler, method, action, body) {
  let status;
  let data;
  const res = { setHeader() {}, status(value) { status = value; return this; }, json(value) { data = value; return this; } };
  await handler({ method, url: '/api/land-mutation-audit/' + action, body, headers: { 'x-real-ip': '203.0.113.5' } }, res);
  return { status, data };
}

describe('land mutation source review API', () => {
  it('protects review decisions, scopes access, and publishes only source metadata', async () => {
    const db = memoryStore();
    let actor = { ok: false, status: 401 };
    const handler = createLandMutationAuditHandler({ store: async () => db, verifyActor: async () => actor,
      rateLimiter: createRateLimiter({ limit: 5, windowMs: 60000 }), now: () => new Date('2026-12-29T12:00:00Z') });
    const correction = await call(handler, 'POST', 'corrections', { sourceId: 'LRM-OD-RDM', reason: 'outdated' });
    expect(correction.status).toBe(202);
    expect((await call(handler, 'GET', 'reviews')).status).toBe(401);
    actor = { ok: true, actorId: 'editor', role: 'admin', jurisdiction: 'Uttar Pradesh' };
    const decision = { sourceId: 'LRM-OD-RDM', action: 'approve', reason: 'source_checked',
      verifiedOn: '2026-12-29', expectedRevision: 0, receipt: correction.data.receipt };
    expect((await call(handler, 'POST', 'review', decision)).status).toBe(403);
    actor.jurisdiction = 'Odisha';
    expect((await call(handler, 'POST', 'review', { ...decision, verifiedOn: '2027-01-01' })).status).toBe(400);
    expect((await call(handler, 'POST', 'review', decision)).status).toBe(200);
    expect((await call(handler, 'POST', 'review', decision)).status).toBe(409);
    const queue = await call(handler, 'GET', 'reviews');
    expect(queue.data.corrections).toEqual([]);
    expect(queue.data.audit[0].reviewer).toBe('editor');
    const catalog = await call(handler, 'GET', 'catalog');
    expect(catalog.data.sources.find((s) => s.id === decision.sourceId).revision).toBe(1);
    expect(JSON.stringify(catalog.data)).not.toContain('editor');
  });

  it('limits public corrections and handles unavailable storage', async () => {
    const handler = createLandMutationAuditHandler({ store: async () => null,
      rateLimiter: createRateLimiter({ limit: 1, windowMs: 60000 }) });
    expect((await call(handler, 'GET', 'catalog')).data.reviewState).toBe('unavailable');
    expect((await call(handler, 'POST', 'corrections', { sourceId: 'LRM-OD-RDM', reason: 'outdated' })).status).toBe(503);
    expect((await call(handler, 'POST', 'corrections', { sourceId: 'LRM-OD-RDM', reason: 'outdated' })).status).toBe(429);
  });
});
