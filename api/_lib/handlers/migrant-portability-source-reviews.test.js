import { describe, expect, it, vi } from 'vitest';
import { createMigrantPortabilitySourceReviewHandler } from './migrant-portability-source-reviews.js';

const submission = {
  ruleId: 'central_onorc_ration',
  issueType: 'stale_source',
  originState: 'Bihar',
  originDistrict: 'Patna',
  destinationState: 'Delhi',
  destinationDistrict: 'New Delhi',
  sourceUrl: 'https://nfsa.gov.in/',
  note: 'Official page appears to have changed; please verify the current source.',
};

const allowRate = { take: () => ({ allowed: true }) };

async function call(handler, method, body, headers = {}) {
  const response = {
    headers: {},
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.code = code; return this; },
    json(data) { this.data = data; return this; },
  };
  await handler({ method, body, headers }, response);
  return response;
}

function memoryDatabase() {
  const records = new Map();
  const collection = {
    doc: (id) => ({ id }),
    where: () => ({ limit: () => ({ get: async () => ({
      docs: [...records.entries()].filter(([, value]) => value.status === 'pending')
        .map(([id, value]) => ({ id, data: () => value })),
    }) }) }),
  };
  return {
    records,
    db: {
      collection: () => collection,
      runTransaction: async (work) => work({
        get: async (ref) => ({
          exists: records.has(ref.id),
          data: () => records.get(ref.id),
        }),
        create: (ref, value) => records.set(ref.id, value),
        update: (ref, value) => records.set(ref.id, { ...records.get(ref.id), ...value }),
      }),
    },
  };
}

describe('migrant portability source review endpoint', () => {
  it('validates an allowlisted, minimal submission and deduplicates repeat sends', async () => {
    const { db, records } = memoryDatabase();
    const handler = createMigrantPortabilitySourceReviewHandler({
      getDatabase: async () => db,
      rateLimiter: allowRate,
      now: () => new Date('2026-12-20T12:00:00.000Z'),
    });
    const first = await call(handler, 'POST', submission);
    const duplicate = await call(handler, 'POST', submission);
    expect(first.code).toBe(202);
    expect(duplicate.code).toBe(202);
    expect(records.size).toBe(1);
    expect([...records.values()][0]).toMatchObject({
      ...submission,
      status: 'pending',
      auditHistory: [{ action: 'submitted', status: 'pending' }],
    });
    expect(JSON.stringify([...records.values()])).not.toMatch(/email|phone|aadhaar/i);
  });

  it('rejects unknown rules, non-official links, unexpected identity fields and PII', async () => {
    const getDatabase = vi.fn();
    const handler = createMigrantPortabilitySourceReviewHandler({ getDatabase, rateLimiter: allowRate });
    expect((await call(handler, 'POST', { ...submission, ruleId: 'made-up-rule' })).code).toBe(400);
    expect((await call(handler, 'POST', { ...submission, sourceUrl: 'https://example.com/rule' })).code).toBe(400);
    expect((await call(handler, 'POST', { ...submission, sourceUrl: 42 })).code).toBe(400);
    expect((await call(handler, 'POST', { ...submission, phone: '1234567890' })).code).toBe(400);
    expect((await call(handler, 'POST', { ...submission, note: 'Contact me at worker@example.com' })).code).toBe(400);
    expect(getDatabase).not.toHaveBeenCalled();
  });

  it('requires administrator authorization to read and decide queue items', async () => {
    const getDatabase = vi.fn();
    const handler = createMigrantPortabilitySourceReviewHandler({
      getDatabase,
      authorizeModerator: async () => ({ status: 403 }),
      rateLimiter: allowRate,
    });
    expect((await call(handler, 'GET')).code).toBe(403);
    expect((await call(handler, 'PATCH', { id: 'a'.repeat(64), decision: 'verified' })).code).toBe(403);
    expect(getDatabase).not.toHaveBeenCalled();
  });

  it('rate-limits public intake before accessing storage', async () => {
    const getDatabase = vi.fn();
    const handler = createMigrantPortabilitySourceReviewHandler({
      getDatabase,
      rateLimiter: { take: () => ({ allowed: false }) },
    });
    expect((await call(handler, 'POST', submission)).code).toBe(429);
    expect(getDatabase).not.toHaveBeenCalled();
  });

  it('keeps decisions auditable and rejects a second resolution', async () => {
    const { db, records } = memoryDatabase();
    const handler = createMigrantPortabilitySourceReviewHandler({
      getDatabase: async () => db,
      authorizeModerator: async () => ({ userId: 'admin-1' }),
      rateLimiter: allowRate,
      now: () => new Date('2026-12-20T12:00:00.000Z'),
    });
    const created = await call(handler, 'POST', submission);
    const listed = await call(handler, 'GET');
    expect(listed.data.items).toHaveLength(1);
    const accepted = await call(handler, 'PATCH', { id: created.data.id, decision: 'needs-correction' });
    const repeat = await call(handler, 'PATCH', { id: created.data.id, decision: 'verified' });
    expect(accepted.code).toBe(200);
    expect(repeat.code).toBe(409);
    expect(records.get(created.data.id).auditHistory.at(-1)).toMatchObject({
      action: 'reviewed', status: 'needs-correction', reviewer: 'admin-1',
    });
  });

  it('fails closed when the persistence service is unavailable', async () => {
    const handler = createMigrantPortabilitySourceReviewHandler({
      getDatabase: async () => null,
      rateLimiter: allowRate,
    });
    expect((await call(handler, 'POST', submission)).code).toBe(503);
  });

  it('registers the source review route in the shared API dispatcher', async () => {
    const { createApiDispatcher } = await import('../../[...path].js');
    const dispatch = createApiDispatcher({
      gatewayMiddleware: null,
      backpressureMiddleware: null,
      meshLayer: { executeRoute: (req, res, _, run) => run(req, res) },
      idempotencyLayer: { execute: (_req, _res, _key, run) => run() },
    });
    const response = await call(
      (req, res) => dispatch({ ...req, url: '/api/migrant-portability-source-reviews' }, res),
      'POST',
      { ...submission, note: 'Phone 9876543210' },
    );
    expect(response.code).toBe(400);
  });
});
