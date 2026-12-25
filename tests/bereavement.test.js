import { expect, it, vi } from 'vitest';
import { createHandler } from '../api/_lib/handlers/bereavement.js';
import { validPlan } from '../src/components/bereavement/plan.js';

const plan = { area: 'gcc', tasks: ['register'], done: [] };
const create = { action: 'create', consent: true, plan };

function setup() {
  const docs = new Map();
  let clock = 0;
  const db = { collection: () => ({ doc: id => ({
    create: async data => docs.set(id, { ...data, expires: { toMillis: () => data.expires.getTime() } }),
    get: async () => ({ data: () => docs.get(id) }),
    delete: async () => docs.delete(id),
  }) }) };
  const handler = createHandler(async () => db, { take: () => ({ allowed: true }) }, () => clock);
  async function call(body) {
    const res = { status(status) { this.code = status; return this; }, setHeader: vi.fn(), json(data) { this.data = data; } };
    await handler({ method: 'POST', headers: {}, body }, res);
    expect(res.setHeader).toHaveBeenCalledWith('Cache-Control', 'private, no-store');
    return res;
  }
  return { call, docs, expire: () => { clock += 86400000; } };
}

it.each([{ area: 'invalid' }, { area: 'constructor' }, { tasks: [] }, { tasks: ['register', 'register'] },
  { done: ['transport'] }, { notes: 'private' }, { tasks: ['invalid'] }])('rejects invalid snapshots %j', fields => {
  expect(validPlan({ ...plan, ...fields })).toBe(false);
});

it('requires explicit consent and rejects extra data', async () => {
  const { call, docs } = setup();
  for (const extra of [{ consent: false }, { notes: 'private' }, { plan: { ...plan, notes: 'secret' } }]) {
    expect((await call({ ...create, ...extra })).code).toBe(400);
  }
  expect(docs.size).toBe(0);
});

it('separates read and revoke rights and deletes revoked shares', async () => {
  const { call, docs } = setup();
  const { access, revoke } = (await call(create)).data;
  const read = { action: 'read', code: access };
  expect((await call(read)).data).toEqual({ plan });
  expect((await call({ action: 'revoke', code: access })).code).toBe(400);
  expect((await call({ action: 'revoke', code: access + '.' + '0'.repeat(48) })).code).toBe(403);
  expect((await call({ action: 'revoke', code: revoke })).data.revoked).toBe(true);
  expect(docs.size).toBe(0);
  expect((await call(read)).code).toBe(404);
});

it('denies expired access even before storage cleanup', async () => {
  const { call, expire } = setup();
  const { access } = (await call(create)).data;
  expire();
  expect((await call({ action: 'read', code: access })).code).toBe(404);
});
