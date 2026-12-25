import { expect, it } from 'vitest';
import { createHandler } from './bereavement.js';

function database() {
  const entries = new Map();
  return async () => ({
    collection: () => ({
      doc: id => ({
        create: async entry => entries.set(id, { ...entry, expiresAt: { toMillis: () => entry.expiresAt.getTime() } }),
        get: async () => ({ data: () => entries.get(id) }),
        delete: async () => entries.delete(id),
      }),
    }),
  });
}

async function call(handler, body) {
  const result = {};
  const res = {
    setHeader: (key, value) => { result[key] = value; },
    status: status => ({ json: data => { result.status = status; result.data = data; } }),
  };
  await handler({ method: 'POST', headers: {}, body }, res);
  return result;
}

it('requires consent and revokes read access', async () => {
  const handler = createHandler(database());
  const plan = { city: 'chennai', selected: ['facility'], done: [] };
  expect((await call(handler, { action: 'create', plan })).status).toBe(400);
  const created = await call(handler, { action: 'create', plan, consent: true });
  expect(created.status).toBe(201);
  const { read, revoke } = created.data;
  const opened = await call(handler, { action: 'read', code: read });
  expect(opened.data.plan).toEqual(plan);
  expect(opened['Cache-Control']).toContain('no-store');
  expect((await call(handler, { action: 'revoke', code: read + '.' + '0'.repeat(32) })).status).toBe(404);
  expect((await call(handler, { action: 'revoke', code: revoke })).status).toBe(200);
  expect((await call(handler, { action: 'read', code: read })).status).toBe(404);
});

it('reports unavailable storage and rejects extra personal fields', async () => {
  const handler = createHandler(async () => null);
  const plan = { city: 'kolkata', selected: ['pension'], done: [] };
  expect((await call(handler, { action: 'create', plan: { ...plan, name: 'test' }, consent: true })).status).toBe(400);
  expect((await call(handler, { action: 'create', plan, consent: true })).status).toBe(503);
});
