import { describe, expect, it } from 'vitest';
import { createChecklistHandler } from '../api/_lib/handlers/municipal-checklists.js';
import { createRateLimiter } from '../api/_lib/abuseGuard.js';
import { invoke, testDatabase } from './municipalChecklistFixture.js';
import { catalog } from '../src/features/municipalChecklists/catalog.js';
import { sourceStatus } from '../src/features/municipalChecklists/model.js';

const report = { id: 'ghmc-dog', version: 1, revision: 0, action: 'submit', reason: 'changed' };
const publish = { ...report, action: 'publish', reason: 'verified' };
const admin = { ok: true, role: 'admin', jurisdiction: 'Hyderabad', actorId: 'synthetic-operator' };
const handler = (db, actor = admin) => createChecklistHandler({
  getDb: async () => db, verify: async () => actor,
  now: () => new Date('2026-12-27T02:00:00Z'),
  rate: createRateLimiter({ limit: 20, windowMs: 60000 }),
});

describe('municipal checklist review API', () => {
  it('routes invalid submissions through the shared API dispatcher without touching Firestore', async () => {
    const { createApiDispatcher } = await import('../api/[...path].js');
    const dispatch = createApiDispatcher({ gatewayMiddleware: null, backpressureMiddleware: null });
    const route = (req, res) => dispatch({ ...req, url: '/api/municipal-checklists' }, res);
    expect((await invoke(route, {})).code).toBe(400);
  });
  it('persists reports, withholds and verifies across handler instances, keeping public records minimal', async () => {
    const db = testDatabase();
    const req = handler(db);
    const initial = (await invoke(req)).payload.reviews.find(r => r.id === report.id);
    expect(initial.revision).toBe(0);
    const [a, b] = await Promise.all([invoke(req, report), invoke(req, report)]);
    expect(a.payload).toEqual(b.payload);
    expect(db.rows.size).toBe(2);
    expect((await invoke(req, { ...report, revision: 1 })).payload.review.revision).toBe(1);
    expect((await invoke(req, publish)).code).toBe(409);
    const hide = await invoke(req, { ...report, revision: 1, action: 'withhold' });
    expect(hide.payload.review.publication).toBe('withheld');
    const visible = await invoke(req, { ...publish, revision: 2 });
    expect(visible.payload.review).toMatchObject({ publication: 'listed', checked: '2026-12-27', pending: [] });
    const list = await invoke(handler(db));
    expect(list.payload.reviews).toContainEqual(visible.payload.review);
    expect(JSON.stringify(list.payload)).not.toContain('actor');
    expect(JSON.stringify([...db.rows.values()])).not.toContain(admin.actorId);
    expect(db.rows.get('municipalChecklistReviews/ghmc-dog/events/3')).toMatchObject({
      action: 'publish', from: 'withheld', to: 'listed', revision: 3,
    });
  });
  it.each([
    [{ ok: false, status: 401 }, 401],
    [{ ...admin, role: 'citizen' }, 403],
    [{ ...admin, jurisdiction: 'Delhi' }, 403],
  ])('protects every moderation action', async (user, expected) => {
    const db = testDatabase();
    for (const cmd of [publish, { ...report, action: 'withhold' }]) {
      expect((await invoke(handler(db, user), cmd)).code).toBe(expected);
    }
    expect(db.rows.size).toBe(0);
  });
  it('rejects malformed input, personal fields, stale versions and invalid reasons', async () => {
    const db = testDatabase();
    for (const input of ['{', { ...report, email: 'private' }, { ...report, version: 9 },
      { ...report, revision: -1 }, { ...report, reason: '__proto__' }, { ...report, id: 'unknown' }]) {
      expect((await invoke(handler(db), input)).code).toBe(400);
    }
    expect(db.rows.size).toBe(0);
  });
  it('withholds prior sign-off when the underlying document changes', async () => {
    const db = testDatabase();
    await invoke(handler(db), publish);
    db.rows.get('municipalChecklistReviews/ghmc-dog').digest = 'synthetic-earlier-source';
    const reviews = (await invoke(handler(db))).payload.reviews;
    expect(reviews.find(r => r.id === report.id)).toMatchObject({ publication: 'withheld', pending: ['changed'] });
  });
  it('labels stale records and returns safe failure and rate-limit responses', async () => {
    const db = testDatabase();
    const rate = createRateLimiter({ limit: 1, windowMs: 60000 });
    const req = createChecklistHandler({ getDb: async () => db, rate });
    const { reviews } = (await invoke(req)).payload;
    expect(sourceStatus(catalog[0], reviews[0], '2027-03-01')).toBe('Stale source');
    expect((await invoke(handler(null))).code).toBe(503);
    await invoke(req, report);
    expect((await invoke(req, report)).code).toBe(429);
  });
});
