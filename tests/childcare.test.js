import { expect, it, vi } from 'vitest';
import { createHandler } from '../api/_lib/handlers/childcare.js';

function setup() {
  let row;
  const doc = { data: () => row };
  const db = {
    collection: () => ({
      doc: () => doc,
      where: (_, op, status) => ({ limit: () => ({ get: async () => ({ docs: row?.status === status ? [doc] : [] }) }) }),
    }),
    runTransaction: callback => callback({
      get: async () => doc,
      set: (_, data) => { row = data; },
      update: (_, data) => { row = { ...row, ...data }; },
    }),
  };
  const handler = createHandler(async () => db, async req => req.admin ? { userId: 'internal' } : { status: 403 }, { take: () => ({ allowed: true }) });
  return async (method, body, admin = false) => {
    const res = { setHeader: vi.fn(), status(code) { this.code = code; return this; }, json(data) { this.data = data; } };
    await handler({ method, body, admin, headers: {} }, res);
    expect(res.setHeader).toHaveBeenCalledWith('Cache-Control', 'no-store');
    return res;
  };
}
const report = { site: 'gu', topic: 'capacity' };
it.each([{ name: 'private' }, { photo: 'file' }, { attendance: 7 }, { topic: 'constructor' }, { site: 'other' }, { status: 'published' }])('rejects unsupported payload %j', async extra => {
  expect((await setup()('POST', { ...report, ...extra })).code).toBe(400);
});
it('keeps pending reports private and limits publication to fixed fields', async () => {
  const call = setup();
  const publish = { ...report, decision: 'published' };
  await call('POST', report);
  await call('POST', report);
  expect((await call('GET')).data.items).toEqual([]);
  expect((await call('PATCH', publish)).code).toBe(403);
  expect((await call('PATCH', { decision: 'list' }, true)).data.items).toEqual([report]);
  expect((await call('PATCH', publish, true)).code).toBe(200);
  expect((await call('PATCH', publish, true)).code).toBe(409);
  await call('POST', report);
  expect((await call('GET')).data.items).toEqual([report]);
  await call('PATCH', { ...report, decision: 'dismissed' }, true);
  expect((await call('GET')).data.items).toEqual([]);
});
