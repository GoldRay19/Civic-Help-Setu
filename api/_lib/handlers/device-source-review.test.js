import { expect, it } from 'vitest';
import { createDeviceReviewHandler } from './device-source-review.js';

async function call(handler, method, body) {
  const result = {};
  const res = { setHeader() {}, status(status) { return { json(data) { Object.assign(result, { status, data }); } }; } };
  await handler({ method, body, headers: {} }, res);
  return result;
}

it('validates source flags and requires an editor for review', async () => {
  const handler = createDeviceReviewHandler(async () => null, async () => ({ ok: true, role: 'citizen' }));
  expect((await call(handler, 'POST', { source: 'unknown', reason: 'Broken link' })).status).toBe(400);
  expect((await call(handler, 'POST', { source: 'adip', reason: 'Broken link' })).status).toBe(503);
  expect((await call(handler, 'GET')).status).toBe(403);
  expect((await call(handler, 'PATCH', {})).status).toBe(403);
});

it('preserves a previous decision when a source is flagged again', async () => {
  let record;
  const ref = {};
  const db = {
    collection() { return { doc() { return ref; } }; },
    async runTransaction(callback) {
      return callback({
        async get() { return { exists: Boolean(record), data: () => record }; },
        set(_ref, data) { record = data; },
        update(_ref, data) { record = { ...record, ...data }; },
      });
    },
  };
  const handler = createDeviceReviewHandler(async () => db, async () => ({ ok: true, role: 'admin', actorId: 'editor' }));
  const report = { source: 'adip', reason: 'Broken link' };
  expect((await call(handler, 'POST', report)).status).toBe(202);
  const id = (await call(handler, 'POST', report)).data.id;
  expect((await call(handler, 'PATCH', { id, decision: 'Checked' })).status).toBe(200);
  expect((await call(handler, 'POST', report)).status).toBe(202);
  expect(record.status).toBe('pending');
  expect(record.reviewHistory[0].decision).toBe('Checked');
});
