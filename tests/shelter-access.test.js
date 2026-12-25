import { expect, it, vi } from 'vitest';
import { createHandler } from '../api/_lib/handlers/shelter-access.js';
import { needs } from '../src/components/shelterAccess/model.js';

function setup(admin = false) {
  const data = new Map();
  const add = vi.fn();
  const db = {
    collection: () => ({ add, doc: id => ({
      set: async value => data.set(id, value),
      get: async () => ({ data: () => data.get(id) }),
    }) }),
  };
  const handler = createHandler(async () => db, async () => admin ? { userId: 'private' } : { status: 403 }, { take: () => ({ allowed: true }) });
  async function call(method, body) {
    const res = { setHeader: vi.fn(), status(code) { this.code = code; return this; }, json(result) { this.body = result; } };
    await handler({ method, body, headers: {} }, res);
    return res;
  }
  return { call, add };
}

it('rejects personal details and keeps volunteer observations private', async () => {
  const { call, add } = setup();
  const report = { site: 'patapur', concern: 'unsafe', origin: 'volunteer' };
  expect((await call('POST', { ...report, location: 'private' })).code).toBe(400);
  expect((await call('POST', report)).code).toBe(201);
  expect(add).toHaveBeenCalledWith(expect.objectContaining({ status: 'pending' }));
  expect((await call('GET')).body.checks.patapur).toBeNull();
  expect((await call('PATCH', { decision: 'verify' })).code).toBe(403);
  expect((await call('PATCH', { decision: 'list' })).code).toBe(403);
});

it('requires an independent attestation and excludes reviewer identity', async () => {
  const { call } = setup(true);
  const check = { decision: 'verify', site: 'patapur', spaces: 1, features: Object.fromEntries(Object.keys(needs).map(key => [key, 'unknown'])) };
  expect((await call('PATCH', check)).code).toBe(400);
  expect((await call('PATCH', { ...check, confirmed: true })).code).toBe(200);
  const result = await call('GET');
  expect(result.body.checks.patapur.spaces).toBe(1);
  expect(JSON.stringify(result.body)).not.toContain('private');
});
