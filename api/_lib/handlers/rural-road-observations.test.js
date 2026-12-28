import { describe, expect, it, vi } from 'vitest';
import { createRuralRoadObservationsHandler } from './rural-road-observations.js';

const allowRate = { take: () => ({ allowed: true }) };
const payload = { state: 'Maharashtra', district: 'Pune', block: 'Haveli', segmentId: 'PMGSY/PN/07',
  kind: 'seasonal-access', observedOn: '2026-12-28', consent: true };

function memoryDatabase() {
  const records = new Map();
  const collection = {
    doc: id => ({ id }),
    where: (field, _, status) => ({ limit: () => ({ get: async () => ({
      docs: [...records.entries()].filter(([, value]) => value[field] === status).map(([id, value]) => ({ id, data: () => value })),
    }) }) }),
  };
  const db = {
    collection: () => collection,
    runTransaction: async work => work({
      get: async ref => ({ exists: records.has(ref.id), data: () => records.get(ref.id) }),
      create: (ref, value) => records.set(ref.id, value),
      update: (ref, value) => records.set(ref.id, { ...records.get(ref.id), ...value }),
    }),
  };
  return { db, records };
}

async function call(handler, method, body, query = {}, headers = {}) {
  const response = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, status(code) { this.code = code; return this; }, json(data) { this.data = data; return this; } };
  await handler({ method, body, query, headers }, response);
  return response;
}

describe('rural road public observation endpoint', () => {
  it('queues an idempotent, privacy-minimal observation and publishes only after approval', async () => {
    const { db, records } = memoryDatabase();
    const handler = createRuralRoadObservationsHandler({ connect: async () => db, limit: allowRate, readLimit: allowRate,
      now: () => new Date('2026-12-28T12:00:00.000Z') });
    const first = await call(handler, 'POST', payload);
    const retry = await call(handler, 'POST', Object.fromEntries(Object.entries(payload).reverse()));
    expect(first.code).toBe(202);
    expect(retry.data.id).toBe(first.data.id);
    expect(retry.data.duplicate).toBe(true);
    expect(records.size).toBe(1);
    expect(JSON.stringify([...records.values()])).not.toMatch(/email|phone|address|coordinates|aadhaar/i);
    expect((await call(handler, 'GET')).data.reports).toEqual([]);

    const reviewer = createRuralRoadObservationsHandler({ connect: async () => db, limit: allowRate, readLimit: allowRate,
      identify: async () => ({ ok: true, actorId: 'reviewer-1', role: 'admin', jurisdiction: 'Maharashtra' }),
      now: () => new Date('2026-12-28T13:00:00.000Z') });
    const queue = await call(reviewer, 'GET', undefined, { view: 'queue' });
    expect(queue.data.reports).toHaveLength(1);
    expect(queue.data.reports[0].provenance).toBe('community_observation');
    const approved = await call(reviewer, 'PATCH', { id: first.data.id, decision: 'approved' });
    expect(approved.code).toBe(200);
    expect((await call(handler, 'GET')).data.reports[0]).toMatchObject({
      state: 'Maharashtra', district: 'Pune', kind: 'seasonal-access', status: 'approved', provenance: 'community_observation',
    });
    expect((await call(handler, 'POST', payload)).data).toMatchObject({ duplicate: true, status: 'approved' });
    expect((await call(reviewer, 'PATCH', { id: first.data.id, decision: 'rejected' })).code).toBe(409);
  });

  it('rejects out-of-scope moderators, malformed reports and unsupported methods', async () => {
    const { db } = memoryDatabase();
    const reviewer = createRuralRoadObservationsHandler({ connect: async () => db, limit: allowRate, readLimit: allowRate,
      identify: async () => ({ ok: true, actorId: 'reviewer-2', role: 'admin', jurisdiction: 'Goa' }) });
    const submitted = await call(createRuralRoadObservationsHandler({ connect: async () => db, limit: allowRate,
      now: () => new Date('2026-12-28T12:00:00.000Z') }), 'POST', payload);
    expect((await call(reviewer, 'PATCH', { id: submitted.data.id, decision: 'approved' })).code).toBe(403);
    expect((await call(reviewer, 'POST', { ...payload, email: 'a@example.test' })).code).toBe(400);
    expect((await call(reviewer, 'POST', { ...payload, observedOn: '2027-01-01' })).code).toBe(400);
    expect((await call(reviewer, 'DELETE')).code).toBe(405);
  });

  it('fails closed when storage is unavailable and enforces reviewer access to the queue', async () => {
    const unavailable = createRuralRoadObservationsHandler({ connect: async () => null, limit: allowRate, readLimit: allowRate,
      identify: async () => ({ ok: true, actorId: 'reviewer', role: 'admin', jurisdiction: '*' }) });
    expect((await call(unavailable, 'POST', payload)).code).toBe(503);
    expect((await call(unavailable, 'GET', undefined, { view: 'queue' })).code).toBe(503);
    const denied = createRuralRoadObservationsHandler({ connect: vi.fn(), limit: allowRate,
      identify: async () => ({ ok: false, status: 401 }) });
    expect((await call(denied, 'GET', undefined, { view: 'queue' })).code).toBe(401);
  });

  it('registers the observation endpoint in the shared API dispatcher', async () => {
    const { createApiDispatcher } = await import('../../[...path].js');
    const dispatch = createApiDispatcher({
      gatewayMiddleware: null,
      backpressureMiddleware: null,
      meshLayer: { executeRoute: (req, res, _, run) => run(req, res) },
      idempotencyLayer: { execute: (_req, _res, _key, run) => run() },
    });
    const response = await call(
      (req, res) => dispatch({ ...req, url: '/api/rural-road-observations' }, res),
      'POST', { ...payload, phone: '1234567890' },
    );
    expect(response.code).toBe(400);
  });
});
