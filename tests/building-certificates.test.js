import { expect, it } from 'vitest';
import { createCertificateHandler } from '../api/_lib/handlers/building-certificates.js';
import { createChecklistHandler } from '../api/_lib/handlers/municipal-checklists.js';
import { invoke, testDatabase } from './municipalChecklistFixture.js';
import { directory } from '../src/features/buildingCertificates/model.js';

// Synthetic actors, dates and decisions. No live writes.
const report = { id: 'kmc-completion', version: 1, revision: 0, action: 'submit', reason: 'conflict' };
const approve = { ...report, action: 'publish', reason: 'verified' };
const admin = { ok: true, actorId: 'synthetic-admin', jurisdiction: 'Kolkata', role: 'admin' };
const handler = (db, options = {}) => createCertificateHandler({
  getDb: async () => db, verify: async () => admin, now: () => new Date('2026-12-29T22:00:00Z'), ...options,
});

it('routes the public API through the existing dispatcher', async () => {
  const { createApiDispatcher } = await import('../api/[...path].js');
  const dispatch = createApiDispatcher({ gatewayMiddleware: null, backpressureMiddleware: null });
  const route = (req, res) => dispatch({ ...req, url: '/api/building-certificates' }, res);
  expect((await invoke(route, {})).code).toBe(400);
}, 30000);

it('persists decisions, resolves appeals and protects the audit log across retries', async () => {
  const db = testDatabase();
  const api = handler(db);
  const [first, replay] = await Promise.all([invoke(api, report), invoke(api, JSON.stringify(report))]);
  expect(first.payload).toEqual(replay.payload);
  expect(first.payload.review.pending).toEqual(['conflict']);
  await invoke(api, { ...report, revision: 1 });
  expect(db.rows.size).toBe(2);
  expect((await invoke(api, approve)).code).toBe(409);
  await invoke(api, { ...report, revision: 1, action: 'withhold' });
  const appeal = await invoke(api, { ...report, revision: 2, reason: 'appeal' });
  expect(appeal.payload.review).toMatchObject({ publication: 'withheld', pending: ['appeal'] });
  await invoke(api, { ...report, revision: 3, action: 'withhold', reason: 'appeal' });
  expect(db.rows.get('buildingCertificateReviews/kmc-completion/events/4')).toMatchObject({
    from: 'withheld', to: 'withheld', previousPending: ['appeal'],
  });
  const approved = (await invoke(api, { ...approve, revision: 4 })).payload.review;
  expect(approved).toMatchObject({ checked: '2026-12-30', revision: 5, pending: [], publication: 'listed' });
  const { reviews } = (await invoke(handler(db))).payload;
  expect(reviews).toContainEqual(approved);
  expect(JSON.stringify(reviews)).not.toMatch(/actor|fingerprint|digest/i);
  expect(JSON.stringify([...db.rows.values()])).not.toContain(admin.actorId);
  const changed = directory.records.find(r => r.id === report.id);
  const next = handler(db, { records: [{ ...changed, version: 2, en: 'Synthetic new version' }] });
  expect((await invoke(next)).payload.reviews[0]).toMatchObject({ publication: 'withheld', pending: ['changed'] });
  expect((await invoke(createChecklistHandler({ getDb: async () => db }), report)).code).toBe(400);
});

it('rejects unexpected fields, bad versions and unauthorised actions with no writes', async () => {
  const db = testDatabase();
  const api = handler(db);
  for (const body of ['{', { ...report, address: 'private' }, { ...report, id: 'unlisted' },
    { ...report, action: 'force' }, { ...report, reason: 'personal note' }, { ...report, version: 2 }, { ...report, revision: -1 }]) {
    expect((await invoke(api, body)).code).toBe(400);
  }
  for (const actor of [{ ok: false }, { ...admin, role: 'citizen' }, { ...admin, jurisdiction: 'Maharashtra' }]) {
    const asUser = handler(db, { verify: async () => actor });
    for (const action of [approve, { ...report, action: 'withhold' }]) {
      expect((await invoke(asUser, action)).code).toBe(actor.ok ? 403 : 401);
    }
  }
  expect(db.rows.size).toBe(0);
});

it('handles rate limits, unavailable storage and a future verification date', async () => {
  const denied = { take: () => ({ allowed: false, retryAfterSeconds: 60 }) };
  expect((await invoke(handler(null, { readLimit: denied }))).code).toBe(429);
  expect((await invoke(handler(null, { rate: denied }), report)).code).toBe(429);
  expect((await invoke(handler(null))).code).toBe(503);
  expect((await invoke(handler(testDatabase(), { now: () => new Date('2025-12-20') }), approve)).code).toBe(409);
});
