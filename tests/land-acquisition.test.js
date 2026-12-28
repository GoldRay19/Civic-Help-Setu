import { it, expect } from 'vitest';
import { createAcquisitionHandler } from '../api/_lib/handlers/land-acquisition.js';
import { catalog } from '../src/features/landAcquisition/catalog.js';
import { invoke, testDatabase } from './municipalChecklistFixture.js';

// Synthetic site users and review history. No live credentials or citizen records.
const record = catalog.find(r => r.office === 'pune');
const user = { ok: true, role: 'admin', actorId: 'synthetic-admin', jurisdiction: 'Pune' };
const report = { id: record.id, version: 1, revision: 0, action: 'report', reason: 'conflict' };
const approve = { ...report, action: 'approve', reason: 'checked' };
const allow = { take: () => ({ allowed: true }) };
function handler(db, options = {}) {
  return createAcquisitionHandler({
    getDb: async () => db, verify: async () => user, writeLimit: allow, readLimit: allow,
    now: () => new Date('2027-01-01T20:00:00Z'), ...options,
  });
}

it('registers the API on the existing dispatcher', async () => {
  const { createApiDispatcher } = await import('../api/[...path].js');
  const dispatch = createApiDispatcher({ gatewayMiddleware: null, backpressureMiddleware: null });
  const route = (req, res) => dispatch({ ...req, url: '/api/land-acquisition' }, res);
  expect((await invoke(route, {})).code).toBe(400);
}, 30000);

it('rejects unexpected data, forged actions and out-of-scope reviewers', async () => {
  const db = testDatabase();
  for (const body of [{ ...report, id: 'unknown' }, { ...report, note: 'sensitive' }, { ...report, action: 'force' },
    { ...report, version: 3 }, { ...report, revision: -1 }, { ...report, reason: 'free text' }, '{']) {
    expect((await invoke(handler(db), body)).code).toBe(400);
  }
  for (const actor of [{ ok: false }, { ...user, role: 'citizen' }, { ...user, jurisdiction: 'Nashik' }]) {
    const api = handler(db, { verify: async () => actor });
    for (const cmd of [approve, { ...report, action: 'withhold' }]) {
      expect((await invoke(api, cmd)).code).toBe(actor.ok ? 403 : 401);
    }
  }
  expect(db.rows.size).toBe(0);
});

it('persists corrections, decisions and appeals once, without exposing audit data', async () => {
  const db = testDatabase();
  const api = handler(db);
  const [a, b] = await Promise.all([invoke(api, report), invoke(api, JSON.stringify(report))]);
  expect(a.payload).toEqual(b.payload);
  expect(a.payload.review.pending).toEqual(['conflict']);
  expect((await invoke(api, approve)).code).toBe(409);
  await invoke(api, { ...report, revision: 1 });
  expect(db.rows.size).toBe(2);
  const held = await invoke(api, { ...report, revision: 1, action: 'withhold' });
  expect(held.payload.review.state).toBe('withheld');
  await invoke(api, { ...report, revision: 2, reason: 'appeal' });
  const result = await invoke(api, { ...approve, revision: 3 });
  expect(result.payload.review).toMatchObject({ state: 'approved', checked: '2027-01-02', pending: [], revision: 4 });
  expect(db.rows.size).toBe(5);
  expect(JSON.stringify([...db.rows.values()])).not.toContain(user.actorId);
  const read = (await invoke(handler(db))).payload;
  expect(read.reviews).toContainEqual(result.payload.review);
  expect(JSON.stringify(read)).not.toMatch(/actor|digest|fingerprint/);
  const edited = handler(db, { records: [{ ...record, version: 2, title: 'Synthetic revision' }] });
  expect((await invoke(edited)).payload.reviews[0]).toMatchObject({ state: 'withheld', pending: ['changed'] });
});

it('fails safely on unavailable dependencies and rate limits', async () => {
  expect((await invoke(handler(null))).code).toBe(503);
  const denied = { take: () => ({ allowed: false, retryAfterSeconds: 60 }) };
  expect((await invoke(handler(null, { writeLimit: denied }), report)).code).toBe(429);
  expect((await invoke(handler(null, { readLimit: denied }))).code).toBe(429);
});
