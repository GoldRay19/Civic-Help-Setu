import { describe, expect, it } from 'vitest';
import { createTransitInterchangeSourceReviewHandler } from './transit-interchange-source-reviews.js';
import { officialSources } from '../../../src/features/transitInterchangePlanner/catalog.js';

function response() {
  return {
    code: 200, body: null, headers: {},
    setHeader(key, value) { this.headers[key] = value; },
    status(code) { this.code = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

describe('transit interchange source review endpoint', () => {
  it('returns only fixed catalogue review records without collecting reporter details', async () => {
    const db = {
      collection: () => ({ doc: id => ({ id }) }),
      getAll: async (...refs) => refs.map(() => ({ data: () => null })),
    };
    const handler = createTransitInterchangeSourceReviewHandler({ getDb: async () => db });
    const res = response();
    await handler({ method: 'GET', url: '/api/transit-interchange-source-reviews', headers: {} }, res);
    expect(res.code).toBe(200);
    expect(res.body.reviews.map(row => row.id)).toEqual(officialSources.map(row => row.id));
    expect(res.body.reviews[0]).not.toHaveProperty('reporter');
    expect(res.headers['Cache-Control']).toBe('private, no-store');
  });

  it('rejects unsupported methods and arbitrary source IDs', async () => {
    const handler = createTransitInterchangeSourceReviewHandler({ getDb: async () => null });
    const methodRes = response();
    await handler({ method: 'PUT', headers: {} }, methodRes);
    expect(methodRes.code).toBe(405);

    const postRes = response();
    await handler({ method: 'POST', headers: {}, body: {
      id: 'made-up-source', version: 1, revision: 0, action: 'submit', reason: 'conflict',
    } }, postRes);
    expect(postRes.code).toBe(400);
  });

  it('returns a recoverable unavailable state when the review store cannot be reached', async () => {
    const handler = createTransitInterchangeSourceReviewHandler({ getDb: async () => null });
    const res = response();
    await handler({ method: 'GET', headers: {} }, res);
    expect(res.code).toBe(503);
    expect(res.body.error).toBe('Review service unavailable');
  });

  it('does not let an authenticated non-reviewer publish a source', async () => {
    let databaseRead = false;
    const handler = createTransitInterchangeSourceReviewHandler({
      verify: async () => ({ ok: true, actorId: 'test-actor', role: 'citizen', jurisdiction: 'India' }),
      getDb: async () => { databaseRead = true; return null; },
    });
    const source = officialSources[0];
    const res = response();
    await handler({ method: 'POST', headers: {}, body: {
      id: source.id, version: source.version, revision: 0, action: 'publish', reason: 'verified',
    } }, res);
    expect(res.code).toBe(403);
    expect(databaseRead).toBe(false);
  });

  it('records a fixed-reason correction flag with an immutable audit event', async () => {
    let storedReview = null;
    let auditEvent = null;
    const recordRef = {
      id: officialSources[0].id,
      collection: () => ({ doc: id => ({ id }) }),
    };
    const db = {
      collection: () => ({ doc: () => recordRef }),
      runTransaction: callback => callback({
        get: async ref => ({ data: () => ref === recordRef ? storedReview : null }),
        set: (_ref, value) => { storedReview = value; },
        create: (_ref, value) => { auditEvent = value; },
      }),
    };
    const handler = createTransitInterchangeSourceReviewHandler({ getDb: async () => db });
    const source = officialSources[0];
    const res = response();
    await handler({ method: 'POST', headers: {}, body: {
      id: source.id, version: source.version, revision: 0, action: 'submit', reason: 'conflict',
    } }, res);
    expect(res.code).toBe(200);
    expect(res.body.review.pending).toEqual(['conflict']);
    expect(auditEvent.to).toBe('listed');
    expect(auditEvent.actor).toBe('public');
    expect(auditEvent).not.toHaveProperty('reporter');
  });
});
