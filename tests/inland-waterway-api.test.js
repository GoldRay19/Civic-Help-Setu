import { describe, it, expect } from 'vitest';
import { createInlandWaterwayHandler } from '../api/_lib/handlers/inland-waterway.js';
import { createMemoryInlandWaterwayStore } from '../api/_lib/inlandWaterwayStore.js';
import { SYNTHETIC_AMENDED_NOTICE_CHAIN } from '../src/data/__fixtures__/inlandWaterwayFixtures.js';

function createRes() {
  const res = {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(k, v) {
      this.headers[k] = v;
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
  return res;
}

describe('inland-waterway API handler', () => {
  it('returns health, directory index, amended/superseded notices, and filters', async () => {
    const store = createMemoryInlandWaterwayStore({
      initialNotices: SYNTHETIC_AMENDED_NOTICE_CHAIN,
    });
    const handler = createInlandWaterwayHandler({ store, referenceDate: '2026-12-26' });

    const healthRes = createRes();
    await handler({ method: 'GET', url: '/api/inland-waterway', headers: {} }, healthRes);
    expect(healthRes.statusCode).toBe(200);
    expect(healthRes.body.ok).toBe(true);
    expect(healthRes.body.counts.notices).toBe(2);

    const dirRes = createRes();
    await handler(
      { method: 'GET', url: '/api/inland-waterway/directory?multiAgencyOnly=true&includeHistorical=true', headers: {} },
      dirRes
    );
    expect(dirRes.statusCode).toBe(200);
    expect(dirRes.body.terminals.every((t) => t.isMultiAgency)).toBe(true);
    expect(dirRes.body.notices.find((n) => n.id === 'ntc-syn-v1').status).toBe('superseded');
    expect(dirRes.body.notices.find((n) => n.id === 'ntc-syn-v2').status).toBe('amended');
    expect(dirRes.body.noticeTimeline.length).toBe(4);
  });

  it('rejects PII, restricted navigation details, and duplicate editorial flags', async () => {
    const store = createMemoryInlandWaterwayStore();
    const handler = createInlandWaterwayHandler({ store });

    const piiRes = createRes();
    await handler(
      {
        method: 'POST',
        url: '/api/inland-waterway/flags',
        headers: {},
        body: { targetId: 'trm-nw1-varanasi-mmt', reason: 'Call 9876543210 for updated winter hours.' },
      },
      piiRes
    );
    expect(piiRes.statusCode).toBe(400);
    expect(piiRes.body.code).toBe('pii_rejected');

    const secRes = createRes();
    await handler(
      {
        method: 'POST',
        url: '/api/inland-waterway/flags',
        headers: {},
        body: { targetId: 'trm-nw1-varanasi-mmt', reason: 'Check classified bathymetry and naval exclusion zone.' },
      },
      secRes
    );
    expect(secRes.statusCode).toBe(400);
    expect(secRes.body.code).toBe('restricted_content_rejected');

    const okPayload = {
      targetId: 'trm-nw1-varanasi-mmt',
      flagType: 'schedule_conflict',
      reason: 'Two public notices disagree on winter night berthing window.',
    };
    const okRes = createRes();
    await handler({ method: 'POST', url: '/api/inland-waterway/flags', headers: {}, body: okPayload }, okRes);
    expect(okRes.statusCode).toBe(201);

    const dupRes = createRes();
    await handler({ method: 'POST', url: '/api/inland-waterway/flags', headers: {}, body: okPayload }, dupRes);
    expect(dupRes.statusCode).toBe(409);
  });

  it('isolates private enquiry drafts across actors and gates moderation behind admin role', async () => {
    const store = createMemoryInlandWaterwayStore();
    const handler = createInlandWaterwayHandler({
      store,
      verifyActor: async (req) => {
        const who = req.headers?.['x-test-actor'];
        if (!who) return { ok: false, status: 401, code: 'unauthenticated', error: 'Sign in.' };
        if (who === 'admin') return { ok: true, actorId: 'admin-1', role: 'admin' };
        return { ok: true, actorId: who, role: 'citizen' };
      },
    });

    const createResA = createRes();
    await handler(
      {
        method: 'POST',
        url: '/api/inland-waterway/enquiries',
        headers: { 'x-test-actor': 'citizen-a' },
        body: {
          terminalId: 'trm-nw2-pandu-terminal',
          enquiryType: 'tariff_clarification',
          serviceCategory: 'cargo',
          questionSummary: 'Requesting official tariff circular effective date for NW-2 cargo.',
        },
      },
      createResA
    );
    expect(createResA.statusCode).toBe(201);
    const createdId = createResA.body.item.id;

    // Cross-account read blocked (403)
    const crossRead = createRes();
    await handler(
      { method: 'GET', url: `/api/inland-waterway/enquiries/${createdId}`, headers: { 'x-test-actor': 'citizen-b' } },
      crossRead
    );
    expect(crossRead.statusCode).toBe(403);

    // Citizen cannot read review queue (403)
    const citizenQueue = createRes();
    await handler(
      { method: 'GET', url: '/api/inland-waterway/review-queue', headers: { 'x-test-actor': 'citizen-a' } },
      citizenQueue
    );
    expect(citizenQueue.statusCode).toBe(403);

    // Admin blocked from approving conflicting unverified source (409)
    const conflictDecide = createRes();
    await handler(
      {
        method: 'POST',
        url: '/api/inland-waterway/review-queue/src-community-unverified-tariff/decide',
        headers: { 'x-test-actor': 'admin' },
        body: { targetKind: 'source', decision: 'approved', reason: 'Attempt to bypass conflict check' },
      },
      conflictDecide
    );
    expect(conflictDecide.statusCode).toBe(409);

    // Admin can approve valid source and audit log records it
    const okDecide = createRes();
    await handler(
      {
        method: 'POST',
        url: '/api/inland-waterway/review-queue/src-iwai-portal/decide',
        headers: { 'x-test-actor': 'admin' },
        body: { targetKind: 'source', decision: 'approved', reason: 'Confirmed official IWAI portal URL' },
      },
      okDecide
    );
    expect(okDecide.statusCode).toBe(200);

    const auditRes = createRes();
    await handler(
      { method: 'GET', url: '/api/inland-waterway/audit', headers: { 'x-test-actor': 'admin' } },
      auditRes
    );
    expect(auditRes.statusCode).toBe(200);
    expect(auditRes.body.entries).toHaveLength(1);
  });

  it('fails closed in production when store is missing', async () => {
    const handler = createInlandWaterwayHandler({
      store: null,
      env: { NODE_ENV: 'production' },
    });
    const res = createRes();
    await handler({ method: 'GET', url: '/api/inland-waterway', headers: {} }, res);
    expect(res.statusCode).toBe(503);
    expect(res.body.code).toBe('storage_unavailable');
  });
});
