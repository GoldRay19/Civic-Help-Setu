import { expect, it } from 'vitest';
import { createLandLeaseSourceReviewHandler } from './land-lease-source-reviews.js';

async function call(handler, method, body) {
  const result = {};
  const res = {
    setHeader() {},
    status(status) { return { json(data) { Object.assign(result, { status, data }); } }; },
  };
  await handler({ method, body, headers: {} }, res);
  return result;
}

it('rejects malformed source-review commands and returns recoverable service errors', async () => {
  const handler = createLandLeaseSourceReviewHandler({ getDb: async () => null });
  expect((await call(handler, 'PATCH', {})).status).toBe(405);
  expect((await call(handler, 'POST', { id: 'unknown', version: 1, action: 'submit', reason: 'broken', revision: 0 })).status).toBe(400);
  expect((await call(handler, 'GET')).status).toBe(503);
});

it('requires an authorized reviewer for publication changes', async () => {
  const handler = createLandLeaseSourceReviewHandler({
    getDb: async () => null,
    verify: async () => ({ ok: true, actorId: 'resident', role: 'citizen', jurisdiction: 'India' }),
  });
  expect((await call(handler, 'POST', {
    id: 'india-egazette', version: 1, action: 'publish', reason: 'verified', revision: 0,
  })).status).toBe(403);
});
