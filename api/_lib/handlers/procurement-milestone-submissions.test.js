import { describe, expect, it, vi } from 'vitest';
import { createProcurementMilestoneSubmissionsHandler } from './procurement-milestone-submissions.js';

const allowRate = { take: () => ({ allowed: true }) };
const validPayload = {
  state: 'Maharashtra',
  district: 'Pune',
  contractReference: 'WO/DEMO/2025/104',
  stage: 'payment',
  category: 'missing_payment_certificate',
  sourceUrl: 'https://eprocure.gov.in/eprocure/app',
  observedOn: '2026-12-28',
  consent: true,
};

function memoryDb() {
  const rows = new Map();
  const collection = {
    doc: (id) => ({ id }),
    where: (field, _, status) => ({
      limit: () => ({
        get: async () => ({
          docs: [...rows.entries()]
            .filter(([, value]) => value[field] === status)
            .map(([id, value]) => ({ id, data: () => value })),
        }),
      }),
    }),
  };
  return {
    rows,
    db: {
      collection: () => collection,
      runTransaction: async (work) =>
        work({
          get: async (ref) => ({ exists: rows.has(ref.id), data: () => rows.get(ref.id) }),
          create: (ref, value) => rows.set(ref.id, value),
          update: (ref, value) => rows.set(ref.id, { ...rows.get(ref.id), ...value }),
        }),
    },
  };
}

async function call(handler, method, body, query = {}, headers = {}) {
  const response = {
    statusCode: 200,
    headers: {},
    setHeader(k, v) {
      this.headers[k] = v;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.data = data;
      return this;
    },
  };
  await handler({ method, body, query, headers }, response);
  return response;
}

describe('procurement milestone public submissions & moderation endpoint', () => {
  it('stores idempotent submissions as pending_review and isolates them from public GET until approved', async () => {
    const { db, rows } = memoryDb();
    const handler = createProcurementMilestoneSubmissionsHandler({
      connect: async () => db,
      limit: allowRate,
      readLimit: allowRate,
      now: () => new Date('2026-12-29T08:00:00.000Z'),
    });

    const first = await call(handler, 'POST', validPayload);
    const retry = await call(handler, 'POST', Object.fromEntries(Object.entries(validPayload).reverse()));
    expect(first.statusCode).toBe(202);
    expect(first.data.isOfficialFinding).toBe(false);
    expect(retry.data.id).toBe(first.data.id);
    expect(retry.data.duplicate).toBe(true);
    expect(rows.size).toBe(1);
    expect((await call(handler, 'GET')).data.submissions).toEqual([]);

    const moderator = createProcurementMilestoneSubmissionsHandler({
      connect: async () => db,
      identify: async () => ({ ok: true, actorId: 'clerk-admin-mh', role: 'admin', jurisdiction: 'Maharashtra' }),
      limit: allowRate,
      readLimit: allowRate,
      now: () => new Date('2026-12-29T09:00:00.000Z'),
    });
    const queue = await call(moderator, 'GET', undefined, { view: 'queue' });
    expect(queue.data.submissions).toHaveLength(1);

    // Escalate conflict, then resolve to approved
    const escalated = await call(moderator, 'PATCH', {
      id: first.data.id,
      decision: 'escalated_conflict_review',
      reasonCode: 'conflicting_records_escalated',
    });
    expect(escalated.statusCode).toBe(200);
    expect((await call(handler, 'GET')).data.submissions).toEqual([]);

    const approved = await call(moderator, 'PATCH', {
      id: first.data.id,
      decision: 'approved',
      reasonCode: 'verified_public_gap',
    });
    expect(approved.statusCode).toBe(200);
    const publicList = await call(handler, 'GET');
    expect(publicList.data.submissions).toHaveLength(1);
    expect(publicList.data.submissions[0]).toMatchObject({
      provenance: 'public_submission',
      isOfficialFinding: false,
      status: 'approved',
    });

    // Terminal state blocks conflicting second decision
    const conflict = await call(moderator, 'PATCH', {
      id: first.data.id,
      decision: 'rejected',
      reasonCode: 'duplicate_record',
    });
    expect(conflict.statusCode).toBe(409);
    expect(JSON.stringify([...rows.values()])).not.toContain('clerk-admin-mh');
  });

  it('enforces permission boundaries, PII guards, non-official URL rejection, and fail-closed storage', async () => {
    const { db } = memoryDb();
    const publicHandler = createProcurementMilestoneSubmissionsHandler({
      connect: async () => db,
      limit: allowRate,
      readLimit: allowRate,
      now: () => new Date('2026-12-29T08:00:00.000Z'),
    });
    const created = await call(publicHandler, 'POST', validPayload);

    // Reject PII, non-government URLs, extra fields, and future dates
    expect((await call(publicHandler, 'POST', { ...validPayload, district: 'Pune 9876543210' })).statusCode).toBe(400);
    expect((await call(publicHandler, 'POST', { ...validPayload, sourceUrl: 'https://fake.example.com/a' })).statusCode).toBe(400);
    expect((await call(publicHandler, 'POST', { ...validPayload, autoApproved: true })).statusCode).toBe(400);
    expect((await call(publicHandler, 'POST', { ...validPayload, observedOn: '2027-01-15' })).statusCode).toBe(400);

    // Unauthenticated & non-admin & wrong-jurisdiction denials
    const unauth = createProcurementMilestoneSubmissionsHandler({
      connect: async () => db,
      identify: async () => ({ ok: false, status: 401 }),
      limit: allowRate,
    });
    expect((await call(unauth, 'GET', undefined, { view: 'queue' })).statusCode).toBe(401);

    const citizen = createProcurementMilestoneSubmissionsHandler({
      connect: async () => db,
      identify: async () => ({ ok: true, actorId: 'user-1', role: 'citizen', jurisdiction: 'Maharashtra' }),
      limit: allowRate,
    });
    expect((await call(citizen, 'PATCH', { id: created.data.id, decision: 'approved', reasonCode: 'verified_public_gap' })).statusCode).toBe(403);

    const otherStateAdmin = createProcurementMilestoneSubmissionsHandler({
      connect: async () => db,
      identify: async () => ({ ok: true, actorId: 'admin-ga', role: 'admin', jurisdiction: 'Goa' }),
      limit: allowRate,
    });
    expect((await call(otherStateAdmin, 'PATCH', { id: created.data.id, decision: 'approved', reasonCode: 'verified_public_gap' })).statusCode).toBe(403);

    // Fail closed when Firestore is unavailable
    const down = createProcurementMilestoneSubmissionsHandler({
      connect: async () => null,
      identify: vi.fn(),
      limit: allowRate,
    });
    expect((await call(down, 'POST', validPayload)).statusCode).toBe(503);
  });

  it('registers cleanly in the shared API dispatcher', async () => {
    const { createApiDispatcher } = await import('../../[...path].js');
    const dispatch = createApiDispatcher({
      gatewayMiddleware: null,
      backpressureMiddleware: null,
      meshLayer: { executeRoute: (req, res, _, run) => run(req, res) },
      idempotencyLayer: { execute: (_req, _res, _key, run) => run() },
    });
    const response = await call(
      (req, res) => dispatch({ ...req, url: '/api/procurement-milestone-submissions' }, res),
      'POST',
      { ...validPayload, email: 'leak@example.com' },
    );
    expect(response.statusCode).toBe(400);
  });
});
