import { describe, it, expect, vi } from 'vitest';
import { handlerFor } from '../../../api/_lib/handlers/food-safety-inspection-tracker.js';

function setup() {
  const events = [];
  let row;
  const ref = { collection: () => ({ doc: (id) => id }) };
  const db = {
    collection: () => ({ doc: () => ref }),
    getAll: () => [{ id: 'mh-fda-complaints', data: () => row }],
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

const reportBody = {
  id: 'mh-fda-complaints',
  revision: 0,
  reason: 'Broken official link',
  action: 'report',
};

describe('food-safety-inspection-tracker API handler', () => {
  it('accepts only fixed correction reasons, rejects extra fields, deduplicates, and rate limits', async () => {
    const { call, limiter } = setup();
    expect((await call({ ...reportBody, notes: 'extra' })).code).toBe(400);
    expect((await call({ ...reportBody, reason: 'personal info 9876543210' })).code).toBe(400);
    expect((await call(reportBody)).code).toBe(200);
    expect((await call(reportBody)).code).toBe(409);

    limiter.take = () => ({ allowed: false });
    expect((await call(reportBody)).code).toBe(429);
  });

  it('rejects spoofed admins and out-of-jurisdiction reviewers', async () => {
    const { call, verify } = setup();
    const command = { ...reportBody, action: 'approve', reason: 'Verified URL' };
    expect((await call(command)).code).toBe(401);

    for (const [role, jurisdiction] of [
      ['citizen', '*'],
      ['admin', 'TN'],
    ]) {
      verify.mockResolvedValue({ ok: true, actorId: 'reviewer-1', role, jurisdiction });
      expect((await call(command)).code).toBe(403);
    }
  });

  it('persists scoped admin review transitions with audit history', async () => {
    const { call, verify, events } = setup();
    verify.mockResolvedValue({ ok: true, role: 'admin', actorId: 'mh-admin', jurisdiction: 'MH' });

    await call(reportBody);
    for (const action of ['revise', 'approve', 'reject', 'retire']) {
      const res = await call({
        ...reportBody,
        action,
        revision: events.length,
        reason: 'Checked live portal',
      });
      expect(res.code).toBe(200);
    }
    expect(events[4].actorId).toBe('mh-admin');
    expect((await call(null, 'GET')).data['mh-fda-complaints']).toEqual({
      state: 'retired',
      revision: 5,
      reason: null,
    });
    expect((await call({ ...reportBody, revision: 5 })).code).toBe(409);
  });

  it('returns 503 when review storage is unavailable and 405 for unsupported methods', async () => {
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
    expect(await route({ method: 'DELETE' }, res)).toBe(405);
  });
});
