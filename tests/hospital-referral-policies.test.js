import { expect, it } from 'vitest';
import { createReferralHandler } from '../api/_lib/handlers/hospital-referral-policies.js';
import { directory } from '../src/features/hospitalReferralPolicies/model.js';
import { invoke, testDatabase } from './municipalChecklistFixture.js';
import { checkSources } from '../scripts/check-hospital-referral-policies.mjs';

it('reports redirects, inaccessible links and unexpected documents without following or publishing them', async () => {
  const requests = [];
  const queue = await checkSources(async (url, options) => {
    requests.push(options);
    if (url.includes('229')) throw Error('offline');
    if (url.includes('232')) return new Response(null, { status: 302 });
    return new Response(null, { headers: { 'content-type': 'text/html' } });
  }, '2026-12-28');
  expect(queue.map(item => item.id)).toEqual(['aiims-clinics', 'aiims-inpatient', 'nha-bronze-pc6']);
  expect(requests.every(r => r.method === 'HEAD' && r.redirect === 'manual')).toBe(true);
});

// Synthetic roles and transactional storage. No external requests.
const flag = { id: 'aiims-inpatient', version: 1, revision: 0, action: 'submit', reason: 'conflict' };
const verify = { ...flag, action: 'publish', reason: 'verified' };
const editor = { ok: true, role: 'admin', jurisdiction: 'Delhi', actorId: 'test-editor' };
const apiFor = (db, actor = editor, options = {}) => createReferralHandler({
  getDb: async () => db, verify: async () => actor, now: () => new Date('2027-05-18T21:30:00Z'), ...options,
});

it('persists one flag per reason, audits decisions and withholds changed content', async () => {
  const db = testDatabase();
  const api = apiFor(db);
  const [a, b] = await Promise.all([invoke(api, flag), invoke(api, JSON.stringify(flag))]);
  expect(a.payload).toEqual(b.payload);
  expect(a.payload.review.pending).toEqual(['conflict']);
  expect(db.rows.size).toBe(2);
  expect((await invoke(api, verify)).code).toBe(409);
  const hold = await invoke(api, { ...flag, action: 'withhold', revision: 1 });
  expect(hold.payload.review.publication).toBe('withheld');
  const result = await invoke(api, { ...verify, revision: 2 });
  expect(result.payload.review).toMatchObject({ pending: [], revision: 3, checked: '2027-05-19' });
  const { reviews } = (await invoke(apiFor(db))).payload;
  expect(reviews).toContainEqual(result.payload.review);
  expect(JSON.stringify(reviews)).not.toMatch(/actor|digest|fingerprint/i);
  expect(JSON.stringify([...db.rows.values()])).not.toContain('test-editor');
  const row = directory.records.find(r => r.id === flag.id);
  const changed = apiFor(db, editor, { records: [{ ...row, version: 2 }] });
  expect((await invoke(changed)).payload.reviews[0]).toMatchObject({ publication: 'withheld', pending: ['changed'] });
});

it('rejects patient details, unknown codes, unauthorised actors and cross-state moderation', async () => {
  const db = testDatabase();
  for (const actor of [{ ok: false }, { ...editor, role: 'citizen' }, { ...editor, jurisdiction: 'Assam' }]) {
    const api = apiFor(db, actor);
    for (const body of [verify, { ...flag, action: 'withhold' }]) {
      expect((await invoke(api, body)).code).toBe(actor.ok ? 403 : 401);
    }
  }
  for (const patch of [{ details: 'test' }, { id: 'bad' }, { reason: 'free text' }, { version: 3 }, { revision: -1 }]) {
    expect((await invoke(apiFor(db), { ...flag, ...patch })).code).toBe(400);
  }
  expect(db.rows.size).toBe(0);
});

it('handles unavailable dependencies and rate limits both reads and flags', async () => {
  expect((await invoke(apiFor(null))).code).toBe(503);
  const limit = { take: () => ({ allowed: false, retryAfterSeconds: 60 }) };
  const api = apiFor(null, editor, { rate: limit, readLimit: limit });
  expect((await invoke(api)).code).toBe(429);
  expect((await invoke(api, flag)).code).toBe(429);
});

it('dispatches the API without caching a malformed flag', async () => {
  const { createApiDispatcher } = await import('../api/[...path].js');
  const dispatch = createApiDispatcher({ gatewayMiddleware: null, backpressureMiddleware: null });
  const route = (req, res) => dispatch({ ...req, url: '/api/hospital-referral-policies' }, res);
  expect((await invoke(route, {})).code).toBe(400);
}, 30000);
