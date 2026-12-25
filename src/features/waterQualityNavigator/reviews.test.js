import { it, expect, vi } from 'vitest';
import { handlerFor } from '../../../api/_lib/handlers/drinking-water-quality-navigator.js';
function setup() {
  const events = [];
  let row;
  const ref = { collection: () => ({ doc: (id) => id }) };
  const db = {
    collection: () => ({ doc: () => ref }),
    getAll: () => [{ id: 'dl-report', data: () => row }],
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
const body = { id: 'dl-report', revision: 0, reason: 'Broken link', action: 'report' };
it('accepts only fixed categories, deduplicates and rate limits', async () => {
  const { call, limiter } = setup();
  expect((await call({ ...body, notes: 'extra' })).code).toBe(400);
  expect((await call({ ...body, reason: 'personal details' })).code).toBe(400);
  expect((await call(body)).code).toBe(200);
  expect((await call(body)).code).toBe(409);
  limiter.take = () => ({ allowed: false });
  expect((await call(body)).code).toBe(429);
});
it('rejects spoofed admins and out-of-area reviewers', async () => {
  const { call, verify } = setup();
  const command = { ...body, action: 'approve' };
  expect((await call(command)).code).toBe(401);
  for (const [role, jurisdiction] of [
    ['citizen', '*'],
    ['admin', 'MH'],
  ]) {
    verify.mockResolvedValue({ ok: true, actorId: 'reviewer', role, jurisdiction });
    expect((await call(command)).code).toBe(403);
  }
});
it('persists review decisions with private reasons and audit history', async () => {
  const { call, verify, events } = setup();
  verify.mockResolvedValue({ ok: true, role: 'admin', actorId: 'reviewer', jurisdiction: 'DL' });
  await call(body);
  for (const action of ['revise', 'approve', 'reject', 'retire']) {
    expect(
      (await call({ ...body, action, revision: events.length, reason: 'review notes' })).code,
    ).toBe(200);
  }
  expect(events[4].actorId).toBe('reviewer');
  expect((await call(null, 'GET')).data['dl-report']).toEqual({
    state: 'retired',
    revision: 5,
    reason: null,
  });
  expect((await call({ ...body, revision: 5 })).code).toBe(409);
});
it('returns unavailable for missing storage without claiming a submission', async () => {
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
  expect(await route({ method: 'POST', body }, res)).toBe(503);
});
