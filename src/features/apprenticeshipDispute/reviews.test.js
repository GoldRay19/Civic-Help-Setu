import { expect, it, vi } from 'vitest';
import { handlerFor } from '../../../api/_lib/handlers/apprenticeship-dispute-review.js';

function createHarness() {
  const events = [];
  let storedRow;
  const docRef = { collection: () => ({ doc: (id) => id }) };
  const db = {
    collection: () => ({ doc: () => docRef }),
    getAll: () => [{ id: 'mh-rdsde-authority', data: () => storedRow }],
    runTransaction: (fn) =>
      fn({
        get: () => ({ data: () => storedRow }),
        set: (_, next) => {
          storedRow = next;
        },
        create: (_, event) => events.push(event),
      }),
  };

  const verify = vi.fn(async () => ({ ok: false, status: 401 }));
  const limiter = { take: () => ({ allowed: true }) };
  const route = handlerFor({ store: async () => db, verify, limiter });

  const call = async (body, method = 'POST') => {
    const res = {
      setHeader() {},
      status(code) {
        this.code = code;
        return this;
      },
      json(data) {
        return { code: this.code, data };
      },
    };
    return route({ headers: { 'x-user-role': 'admin' }, method, body }, res);
  };

  return { events, call, verify, limiter };
}

const sampleReport = {
  id: 'mh-rdsde-authority',
  revision: 0,
  action: 'report',
  reason: 'Broken link',
};

it('validates methods, fields, fixed reasons, deduplicates active reports, and enforces rate limits', async () => {
  const { call, limiter } = createHarness();

  expect((await call(null, 'DELETE')).code).toBe(405);
  expect((await call({ ...sampleReport, privateNote: 'leak' })).code).toBe(400);
  expect((await call({ ...sampleReport, reason: 'arbitrary text' })).code).toBe(400);
  expect((await call({ ...sampleReport, id: 'unknown-id' })).code).toBe(400);
  expect((await call(sampleReport)).code).toBe(200);
  expect((await call(sampleReport)).code).toBe(409);

  limiter.take = () => ({ allowed: false });
  expect((await call(sampleReport)).code).toBe(429);
});

it('rejects unauthenticated and out-of-jurisdiction moderation actions', async () => {
  const { call, verify } = createHarness();
  const approveCmd = { ...sampleReport, action: 'approve', reason: 'Verified source' };

  expect((await call(approveCmd)).code).toBe(401);

  for (const [role, jurisdiction] of [
    ['citizen', '*'],
    ['admin', 'TN'],
  ]) {
    verify.mockResolvedValue({ ok: true, actorId: 'rev-1', role, jurisdiction });
    expect((await call(approveCmd)).code).toBe(403);
  }
});

it('persists jurisdiction-scoped moderation transitions with audit events and terminal retirement', async () => {
  const { call, verify, events } = createHarness();
  verify.mockResolvedValue({ ok: true, actorId: 'mh-admin', role: 'admin', jurisdiction: 'MH' });

  expect((await call(sampleReport)).code).toBe(200);

  for (const action of ['revise', 'approve', 'reject', 'retire']) {
    expect(
      (
        await call({
          ...sampleReport,
          action,
          revision: events.length,
          reason: `Decision ${action}`,
        })
      ).code,
    ).toBe(200);
  }

  expect(events).toHaveLength(5);
  expect(events[4].actorId).toBe('mh-admin');

  const fetched = await call(null, 'GET');
  expect(fetched.code).toBe(200);
  expect(fetched.data['mh-rdsde-authority']).toEqual({
    state: 'retired',
    revision: 5,
    reason: null,
  });

  expect((await call({ ...sampleReport, revision: 5 })).code).toBe(409);
});

it('returns 503 when Firestore Admin storage is unavailable', async () => {
  const route = handlerFor({ store: async () => null });
  const res = {
    setHeader() {},
    status(code) {
      this.code = code;
      return this;
    },
    json() {
      return this.code;
    },
  };

  expect(await route({ method: 'GET' }, res)).toBe(503);
  expect(await route({ method: 'POST', body: sampleReport }, res)).toBe(503);
});
