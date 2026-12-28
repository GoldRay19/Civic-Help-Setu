import { it, expect } from 'vitest';
import { createContinuityHandler } from '../api/_lib/handlers/welfare-continuity.js';
import { invoke, testDatabase } from './municipalChecklistFixture.js';
import { directory } from '../src/features/welfareContinuity/model.js';

// Synthetic actors and review actions, isolated from any live service.
const report = { id: 'mh-pension-mumbai', version: 1, revision: 0, action: 'submit', reason: 'conflict' };
const approval = { ...report, action: 'publish', reason: 'verified' };
const admin = { ok: true, role: 'admin', jurisdiction: 'Maharashtra', actorId: 'synthetic-reviewer' };
const handler = (db, options = {}) => createContinuityHandler({
  getDb: async () => db, verify: async () => admin, now: () => new Date('2027-01-01T20:00:00Z'), ...options,
});

it('registers the endpoint without sending reports into the replay cache', async () => {
  const { createApiDispatcher } = await import('../api/[...path].js');
  const dispatch = createApiDispatcher({ gatewayMiddleware: null, backpressureMiddleware: null });
  const route = (req, res) => dispatch({ ...req, url: '/api/welfare-continuity' }, res);
  expect((await invoke(route, {})).code).toBe(400);
}, 30000);

it('persists an anonymous issue, scoped decision, appeal and recheck with immutable audit events', async () => {
  const db = testDatabase();
  const api = handler(db);
  const [a, b] = await Promise.all([invoke(api, report), invoke(api, JSON.stringify(report))]);
  expect(a.payload).toEqual(b.payload);
  expect(a.payload.review.pending).toEqual(['conflict']);
  expect((await invoke(api, approval)).code).toBe(409);
  expect(db.rows.size).toBe(2);
  const hidden = await invoke(api, { ...report, action: 'withhold', revision: 1 });
  expect(hidden.payload.review.publication).toBe('withheld');
  await invoke(api, { ...report, reason: 'appeal', revision: 2 });
  const result = await invoke(api, { ...approval, revision: 3 });
  expect(result.payload.review).toMatchObject({ publication: 'listed', pending: [], checked: '2027-01-02' });
  const { reviews } = (await invoke(handler(db))).payload;
  expect(reviews).toContainEqual(result.payload.review);
  expect(JSON.stringify(reviews)).not.toMatch(/actor|fingerprint|digest/i);
  expect(JSON.stringify([...db.rows.values()])).not.toContain(admin.actorId);
  expect(db.rows.get('welfareContinuityReviews/mh-pension-mumbai/events/4')).toMatchObject({
    previousPending: ['appeal'], from: 'withheld', to: 'listed',
  });
  const row = directory.records.find(r => r.id === report.id);
  const changed = (await invoke(handler(db, { records: [{ ...row, version: 2 }] }))).payload.reviews[0];
  expect(changed).toMatchObject({ publication: 'withheld', pending: ['changed'] });
});

it('rejects identifiers, unrecognised versions and actions outside reviewer scope', async () => {
  const db = testDatabase();
  const api = handler(db);
  for (const body of [{ ...report, name: 'private' }, { ...report, version: 2 }, { ...report, reason: 'free text' },
    { ...report, id: 'missing' }, { ...report, action: 'fake' }, { ...report, revision: -1 }, '{']) {
    expect((await invoke(api, body)).code).toBe(400);
  }
  for (const actor of [{ ok: false }, { ...admin, role: 'citizen' }, { ...admin, jurisdiction: 'Delhi' }]) {
    const asUser = handler(db, { verify: async () => actor });
    for (const command of [approval, { ...report, action: 'withhold' }]) {
      expect((await invoke(asUser, command)).code).toBe(actor.ok ? 403 : 401);
    }
  }
  expect(db.rows.size).toBe(0);
});

it('handles unavailable storage, read and write throttling', async () => {
  const denied = { take: () => ({ allowed: false, retryAfterSeconds: 30 }) };
  expect((await invoke(handler(null))).code).toBe(503);
  expect((await invoke(handler(null, { rate: denied }), report)).code).toBe(429);
  expect((await invoke(handler(null, { readLimit: denied }))).code).toBe(429);
});
