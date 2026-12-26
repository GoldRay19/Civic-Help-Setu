import { describe, it, expect, vi } from 'vitest';
import { handlerFor } from '../../../api/_lib/handlers/road-safety-audit-review.js';

function createHarness() {
  const events = [];
  let row;
  const ref = { collection: () => ({ doc: (id) => id }) };
  const db = {
    collection: () => ({ doc: () => ref }),
    getAll: () => [{ id: 'mh-transport-portal', data: () => row }],
    runTransaction: (fn) =>
      fn({
        get: () => ({ data: () => row }),
        set: (_, next) => {
          row = next;
        },
        create: (_, event) => events.push(event),
      }),
  };
  const verify = vi.fn(async () => ({ ok: false, status: 401 }));
  const limiter = { take: () => ({ allowed: true }) };
  const route = handlerFor({ store: async () => db, verify, limiter });
  const call = async (body, method = 'POST') => {
    const res = {
      headers: {},
      setHeader(k, v) {
        this.headers[k] = v;
      },
      status(code) {
        this.code = code;
        return this;
      },
      json(data) {
        return { code: this.code, data, headers: this.headers };
      },
    };
    return route({ headers: { 'x-user-role': 'admin' }, method, body }, res);
  };
  return { events, call, verify, limiter };
}

const reportBody = {
  id: 'mh-transport-portal',
  revision: 0,
  reason: 'Broken link',
  action: 'report',
};

describe('road-safety-audit-review API handler', () => {
  it('rejects unsupported HTTP methods with 405', async () => {
    const { call } = createHarness();
    expect((await call(null, 'DELETE')).code).toBe(405);
  });

  it('validates fixed report reasons, deduplicates reports, and enforces rate limits', async () => {
    const { call, limiter } = createHarness();
    expect((await call({ ...reportBody, extra: 'blocked' })).code).toBe(400);
    expect((await call({ ...reportBody, reason: 'arbitrary personal note' })).code).toBe(400);
    expect((await call({ ...reportBody, id: 'unknown-id' })).code).toBe(400);
    expect((await call(reportBody)).code).toBe(200);
    expect((await call(reportBody)).code).toBe(409);

    limiter.take = () => ({ allowed: false });
    expect((await call(reportBody)).code).toBe(429);
  });

  it('rejects unauthenticated callers, non-admins, and out-of-jurisdiction reviewers', async () => {
    const { call, verify } = createHarness();
    const approveBody = { ...reportBody, action: 'approve', reason: 'Verified live' };
    expect((await call(approveBody)).code).toBe(401);

    verify.mockResolvedValue({ ok: true, actorId: 'u1', role: 'citizen', jurisdiction: '*' });
    expect((await call(approveBody)).code).toBe(403);

    verify.mockResolvedValue({ ok: true, actorId: 'u2', role: 'admin', jurisdiction: 'TN' });
    expect((await call(approveBody)).code).toBe(403);
  });

  it('persists review lifecycle decisions with immutable audit history', async () => {
    const { call, verify, events } = createHarness();
    verify.mockResolvedValue({ ok: true, role: 'admin', actorId: 'reviewer-mh', jurisdiction: 'MH' });

    expect((await call(reportBody)).code).toBe(200);
    for (const action of ['revise', 'approve', 'reject', 'retire']) {
      expect(
        (await call({ ...reportBody, action, revision: events.length, reason: 'Checked portal' }))
          .code,
      ).toBe(200);
    }

    expect(events).toHaveLength(5);
    expect(events[4].actorId).toBe('reviewer-mh');
    expect(events[4].source.id).toBe('mh-transport-portal');

    const snapshot = await call(null, 'GET');
    expect(snapshot.code).toBe(200);
    expect(snapshot.headers['Cache-Control']).toBe('no-store');
    expect(snapshot.data['mh-transport-portal']).toEqual({
      state: 'retired',
      revision: 5,
      reason: null,
    });
    expect((await call({ ...reportBody, revision: 5 })).code).toBe(409);
  });

  it('returns 503 when storage is unavailable without falsely confirming submission', async () => {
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
    expect(await route({ method: 'POST', body: reportBody }, res)).toBe(503);
  });
});
