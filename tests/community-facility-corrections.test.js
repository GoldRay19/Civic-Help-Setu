import { describe, expect, it } from 'vitest';
import handler from '../api/_lib/handlers/community-facility-corrections.js';

function createMockRes() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(key, value) {
      this.headers[key.toLowerCase()] = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

describe('community facility correction API compatibility route', () => {
  it('returns health metadata without exposing a public report queue', async () => {
    const response = createMockRes();
    await handler({ method: 'GET', url: '/api/community-facility-corrections', headers: {} }, response);

    expect(response.statusCode).toBe(200);
    expect(response.body).toMatchObject({
      ok: true,
      service: 'community-facility-corrections',
      status: 'health_only',
      storageStatus: 'not_checked',
    });
    expect(response.body.items).toBeUndefined();
    expect(response.headers['cache-control']).toBe('no-store');
  });
});
