import { expect, it } from 'vitest';
import { testDatabase, invoke } from './municipalChecklistFixture.js';
import { createTenderTimelineHandler } from '../api/_lib/handlers/tender-timeline.js';
import { createRateLimiter } from '../api/_lib/abuseGuard.js';

const issue = { action: 'report', tender: 'imd-radar', event: 'imd-original', reason: 'dates' };
const admin = { ok: true, actorId: 'synthetic-reviewer', role: 'admin', jurisdiction: 'New Delhi' };

it('routes through the application dispatcher and rejects unexpected uploads before storage', async () => {
  const { createApiDispatcher } = await import('../api/[...path].js');
  const dispatch = createApiDispatcher({ gatewayMiddleware: null, backpressureMiddleware: null });
  const route = (req, res) => dispatch({ ...req, url: '/api/tender-timeline' }, res);
  expect((await invoke(route, { ...issue, file: 'synthetic' })).code).toBe(400);
});

function fixture() {
  const db = testDatabase();
  const collection = db.collection;
  db.collection = name => ({
    ...collection(name),
    where: (field, op, value) => ({
      get: async () => ({ docs: [...db.rows].filter(([, item]) => item[field] === value)
        .map(([path, data]) => ({ id: path.split('/')[1], data: () => data })) }),
    }),
  });
  return db;
}

function endpoint(db, actor = admin, limit = 30) {
  return createTenderTimelineHandler({ getDb: async () => db, verify: async () => actor,
    limiter: createRateLimiter({ limit, windowMs: 60000 }) });
}

it('deduplicates reports, scopes the queue and audits one terminal decision', async () => {
  const db = fixture();
  const handler = endpoint(db);
  await Promise.all([invoke(handler, issue), invoke(handler, issue)]);
  expect(db.rows.size).toBe(2);
  expect((await invoke(endpoint(db))).payload.items).toHaveLength(1);
  const outside = endpoint(db, { ...admin, jurisdiction: 'Assam' });
  expect((await invoke(outside)).payload.items).toHaveLength(0);
  const refer = { ...issue, action: 'correct' };
  expect((await invoke(outside, refer)).code).toBe(403);
  expect((await invoke(handler, refer)).code).toBe(200);
  expect((await invoke(handler, refer)).code).toBe(200);
  expect((await invoke(handler, { ...issue, action: 'dismiss' })).code).toBe(409);
  expect((await invoke(handler)).payload.items).toEqual([]);
  expect(db.rows.size).toBe(3);
  expect(JSON.stringify([...db.rows.values()])).not.toContain(admin.actorId);
});

it('denies unauthorised reads, invalid references, personal fields and excess requests', async () => {
  const db = fixture();
  expect((await invoke(endpoint(db, { ok: false, status: 401 }))).code).toBe(401);
  expect((await invoke(endpoint(db, { ...admin, role: 'citizen' }))).code).toBe(403);
  const handler = endpoint(db, admin, 2);
  expect((await invoke(handler, { ...issue, note: 'secret' })).code).toBe(400);
  expect((await invoke(handler, { ...issue, event: 'metro-award' })).code).toBe(400);
  expect((await invoke(handler, issue)).code).toBe(429);
  expect((await invoke(endpoint(null), issue)).code).toBe(503);
  expect(db.rows.size).toBe(0);
});
