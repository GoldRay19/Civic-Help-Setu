import { describe, expect, it } from 'vitest';
import { createBudgetReviewHandler } from './road-blackspot-budget-review.js';

const rateLimiter = { take: () => ({ allowed: true }) };
const admin = { ok: true, role: 'admin', actorId: 'synthetic-editor', jurisdiction: 'IN-JK' };
const report = { id: 'samba-estimate-v1', action: 'report', reason: 'conflicting-value', revision: 0 };

async function call(handler, method, body, url = '/') {
  const result = {};
  const res = { setHeader() {}, status(code) { return { json(data) { Object.assign(result, { code, data }); } }; } };
  await handler({ method, body, url, headers: {} }, res);
  return result;
}

function memoryStore() {
  const rows = new Map();
  const events = new Map();
  const ref = id => ({ id, collection() { return {
    doc(revision) { return { event: id + '/' + revision }; },
    orderBy() { return { limit() { return { async get() {
      return { docs: [...events.entries()].filter(([key]) => key.startsWith(id + '/')).map(([, value]) => ({ data: () => value })) };
    } }; } }; },
  }; } });
  return {
    rows, events,
    collection() { return { doc: ref }; },
    async getAll(...refs) { return refs.map(r => ({ id: r.id, data: () => rows.get(r.id) })); },
    async runTransaction(fn) { return fn({
      async get(r) { return { data: () => rows.get(r.id) }; },
      set(r, data) { rows.set(r.id, data); },
      create(r, data) { if (events.has(r.event)) throw Error('duplicate'); events.set(r.event, data); },
    }); },
  };
}

describe('blackspot budget review API', () => {
  it('registers the API on the existing dispatcher', async () => {
    const { createApiDispatcher } = await import('../../[...path].js');
    const dispatch = createApiDispatcher({ gatewayMiddleware: null, backpressureMiddleware: null });
    expect((await call(dispatch, 'POST', {}, '/api/road-blackspot-budget-review')).code).toBe(400);
  }, 30000);

  it('validates, deduplicates, scopes reviewer decisions and preserves audit events', async () => {
    const db = memoryStore();
    const handler = createBudgetReviewHandler({ store: async () => db, verify: async () => admin, rateLimiter });
    expect((await call(handler, 'POST', { ...report, note: 'private' })).code).toBe(400);
    expect((await call(handler, 'POST', { ...report, id: 'other' })).code).toBe(400);
    expect((await call(handler, 'POST', report)).data.review.revision).toBe(1);
    expect((await call(handler, 'POST', report)).data.review.revision).toBe(1);
    expect((await call(handler, 'POST', { ...report, revision: 1 })).data.review.revision).toBe(1);
    expect((await call(handler, 'POST', { ...report, revision: 1, reason: 'broken-source' })).code).toBe(409);
    const decision = { id: report.id, action: 'reviewed', revision: 1 };
    const outsider = createBudgetReviewHandler({ store: async () => db, verify: async () => ({ ...admin, jurisdiction: 'IN-KL' }), rateLimiter });
    expect((await call(outsider, 'POST', decision)).code).toBe(403);
    expect((await call(outsider, 'GET', null, '/?history=' + report.id)).code).toBe(403);
    expect((await call(handler, 'POST', decision)).data.review.revision).toBe(2);
    expect(db.events.size).toBe(2);
    expect((await call(handler, 'GET')).data.reviews[report.id].state).toBe('reviewed');
    const history = await call(handler, 'GET', null, '/?history=' + report.id);
    expect(history.data.events).toHaveLength(2);
    expect(JSON.stringify(history.data)).not.toContain(admin.actorId);
  });

  it('fails closed for unavailable storage, unauthenticated decisions and rate limits', async () => {
    const handler = createBudgetReviewHandler({ store: async () => null, verify: async () => ({ ok: false, status: 401 }), rateLimiter });
    expect((await call(handler, 'GET')).code).toBe(503);
    expect((await call(handler, 'POST', report)).code).toBe(503);
    expect((await call(handler, 'POST', { id: report.id, action: 'reviewed', revision: 1 })).code).toBe(401);
    const limited = createBudgetReviewHandler({ rateLimiter: { take: () => ({ allowed: false, retryAfterSeconds: 60 }) } });
    expect((await call(limited, 'GET')).code).toBe(429);
  });
});
