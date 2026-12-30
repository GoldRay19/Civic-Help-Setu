import { it, expect, vi, afterEach } from 'vitest';
import { createHandler } from './shelter-access.js';
import { supplies, ttl } from '../../../src/features/reliefCamps/model.js';
afterEach(() => vi.useRealTimers());
function setup(actor = { userId: 'test-reviewer' }) {
  const store = new Map();
  function ref(path) {
    return {
      path,
      id: path.split('/').pop(),
      collection: (key) => ref(path + '/' + key),
      where: () => ({
        limit: () => ({
          get: async () => ({
            docs: [...store]
              .filter(([k, d]) => k.startsWith(path + '/') && d.pending)
              .map(([k, d]) => ({ id: k.split('/').pop(), data: () => d })),
          }),
        }),
      }),
      orderBy: () => ({
        limit() {
          return this;
        },
        get: async () => ({
          docs: [...store]
            .filter(([k]) => k.startsWith(path + '/'))
            .reverse()
            .map(([, d]) => ({ data: () => d })),
        }),
      }),
      doc: (id = String(store.size).padStart(20, '0')) => ref(path + '/' + id),
      get: async () => ({ data: () => store.get(path) }),
    };
  }
  const write = (r, v) => store.set(r.path, v);
  const db = {
    collection: ref,
    runTransaction: (fn) =>
      fn({
        get: (r) => r.get(),
        set: write,
        create: write,
        update: (r, v) => write(r, { ...store.get(r.path), ...v }),
      }),
  };
  const handler = createHandler(
    async () => db,
    async () => actor,
    { take: () => ({ allowed: true }) },
  );
  return async (method, body, query = {}) => {
    const res = {
      setHeader() {},
      status(code) {
        this.code = code;
        return this;
      },
      json(data) {
        return { ...data, code: this.code };
      },
    };
    return handler(
      { method, body, headers: {}, query: { view: 'relief', ...query } },
      res,
    );
  };
}
const update = {
  site: 'bishnupur',
  action: 'update',
  confirmed: true,
  band: 'available',
  previous: 0,
  stock: Object.fromEntries(Object.keys(supplies).map((k) => [k, 'yes'])),
};
it('requires server authorisation and prevents stale edits', async () => {
  expect((await setup({ status: 403 })('PATCH', update)).code).toBe(403);
  const send = setup();
  expect((await send('PATCH', update)).code).toBe(200);
  expect((await send('PATCH', update)).code).toBe(409);
  expect(
    (
      await send('PATCH', {
        ...update,
        action: 'correct',
        band: 'limited',
        previous: 1,
      })
    ).ok,
  ).toBe(true);
  const result = await send('GET');
  expect(result.updates[0].band).toBe('limited');
  expect(result.updates[0].reviewer).toBeUndefined();
  expect(
    (await send('PATCH', { ...update, action: 'withdraw', previous: 2 })).ok,
  ).toBe(true);
  expect((await send('GET')).updates[0].stock.water).toBe('unknown');
});
it('deduplicates by camp, category and zone for a rolling window without publishing observations', async () => {
  const send = setup();
  vi.setSystemTime(1000);
  const report = { site: 'baripada', category: 'blocked', zone: 'entry' };
  expect((await send('POST', { ...report, notes: 'extra' })).code).toBe(400);
  expect((await send('POST', report)).code).toBe(201);
  expect((await send('POST', report)).duplicate).toBe(true);
  expect((await send('POST', { ...report, zone: 'desk' })).code).toBe(201);
  vi.setSystemTime(1000 + ttl);
  expect((await send('POST', report)).code).toBe(201);
  expect((await send('GET')).updates).toEqual([]);
});
it('routes observations to the private district queue and records review', async () => {
  const send = setup();
  await send('POST', { site: 'baripada', category: 'missing', zone: 'inside' });
  const { items } = await send('PATCH', { action: 'list' });
  expect(items[0].district).toBe('balasore');
  expect(
    (await send('PATCH', { action: 'reviewed', id: items[0].id })).ok,
  ).toBe(true);
  expect((await send('PATCH', { action: 'list' })).items).toEqual([]);
});
it('preserves superseded checks and strips reviewer identities', async () => {
  const send = setup();
  await send('PATCH', update);
  await send('PATCH', { ...update, action: 'withdraw', previous: 1 });
  const { history } = await send('GET', null, { site: update.site });
  expect(history.map((r) => r.action)).toEqual(['withdraw', 'update']);
  expect(JSON.stringify(history)).not.toContain('test-reviewer');
});
it('preserves linked reports, moderates privately and publishes only confirmed referral history', async () => {
  const send = setup();
  const report = {
    site: 'chennai70',
    category: 'unsafe',
    zone: 'vicinity',
    service: 'power',
  };
  expect((await send('POST', { ...report, service: 'unknown' })).code).toBe(
    400,
  );
  await send('POST', report);
  await send('POST', report);
  expect((await send('POST', { ...report, service: 'water' })).duplicate).toBe(
    false,
  );
  const { items } = await send('PATCH', { action: 'list' });
  expect(items).toHaveLength(3);
  const { id } = items[0];
  expect(items[1].duplicateOf).toBe(id);
  expect(items[1].id).not.toBe(id);
  expect((await send('GET')).incidents).toEqual([]);
  const change = {
    action: 'advance',
    stage: 'verified',
    confirmed: true,
    previous: 1,
    id,
  };
  expect((await setup({ status: 403 })('PATCH', change)).code).toBe(403);
  expect((await send('PATCH', { ...change, confirmed: false })).code).toBe(400);
  expect((await send('PATCH', { ...change, id: items[1].id })).code).toBe(409);
  expect((await send('PATCH', { ...change, stage: 'resolved' })).code).toBe(
    409,
  );
  const steps = [
    'verified',
    'referred',
    'acknowledged',
    'escalated',
    'resolved',
  ];
  for (const [i, stage] of steps.entries()) {
    expect(
      (await send('PATCH', { ...change, stage, previous: i + 1 })).code,
    ).toBe(200);
    expect((await send('PATCH', change)).code).toBe(409);
    expect((await send('PATCH', { action: 'reviewed', id })).code).toBe(409);
  }
  const { incidents } = await send('GET');
  expect(incidents).toHaveLength(1);
  expect(incidents[0].history.map((e) => e.stage)).toEqual([
    'submitted',
    ...steps,
  ]);
  expect(incidents[0].history.every((e) => Number.isFinite(e.at))).toBe(true);
  expect(incidents[0].history[2].owner).toBe('power');
  expect(incidents[0].history[4].owner).toBe('control');
  expect(JSON.stringify(incidents)).not.toMatch(/test-reviewer|duplicateOf/);
});
