import { describe, expect, it } from 'vitest';
import { createApprenticeshipComplianceReportsHandler } from './apprenticeship-compliance-reports.js';

function createMockRes() {
  const headers = {};
  const res = {
    statusCode: 200,
    headers,
    body: null,
    setHeader(k, v) {
      headers[k] = v;
    },
    status(code) {
      res.statusCode = code;
      return res;
    },
    json(payload) {
      res.body = payload;
      return res;
    },
  };
  return res;
}

describe('apprenticeship-compliance-reports API handler (#4904)', () => {
  it('suppresses aggregate counts below 5 on public GET and never exposes raw discrepancy details', async () => {
    const queue = [
      {
        id: 'ACE-1',
        opportunityId: 'opp-cnc-machinist-gap',
        programmeFramework: 'NAPS',
        fieldKey: 'stipendDisclosure',
        category: 'stipend_below_prescribed_floor',
        observedMismatch: 'Disclosed Rs. 5800 is below Rs. 7000 statutory minimum.',
        status: 'pending_review',
      },
    ];
    const handler = createApprenticeshipComplianceReportsHandler({
      queue,
      auditHistory: [],
      verifyActor: async () => ({ ok: false, status: 401, error: 'Auth required' }),
    });

    const res = createMockRes();
    await handler({ method: 'GET', url: '/api/apprenticeship-compliance-reports', headers: {} }, res);
    expect(res.statusCode).toBe(200);
    expect(res.body.displayTotal).toBe('< 5 (suppressed)');
    expect(res.body.systemCertifiesCompliance).toBe(false);
    expect(res.body.accusationsPublished).toBe(false);
    expect(JSON.stringify(res.body)).not.toContain('Disclosed Rs. 5800');
  });

  it('rejects accusatory text, PII, certification prompts, and non-official URLs on POST', async () => {
    const queue = [];
    const handler = createApprenticeshipComplianceReportsHandler({
      queue,
      auditHistory: [],
      verifyActor: async () => ({ ok: false, status: 401, error: 'Auth required' }),
    });

    const accusatoryRes = createMockRes();
    await handler(
      {
        method: 'POST',
        headers: { 'x-forwarded-for': '10.0.0.1' },
        body: {
          consent: true,
          opportunityId: 'opp-cnc-machinist-gap',
          programmeFramework: 'NAPS',
          fieldKey: 'stipendDisclosure',
          category: 'stipend_below_prescribed_floor',
          observedMismatch: 'This establishment runs a fraud scam against trainees.',
          officialSourceUrl: 'https://msde.gov.in/',
        },
      },
      accusatoryRes
    );
    expect(accusatoryRes.statusCode).toBe(400);
    expect(accusatoryRes.body.error).toMatch(/Blocked accusatory wording/i);

    const badUrlRes = createMockRes();
    await handler(
      {
        method: 'POST',
        headers: { 'x-forwarded-for': '10.0.0.2' },
        body: {
          consent: true,
          opportunityId: 'opp-cnc-machinist-gap',
          programmeFramework: 'NAPS',
          fieldKey: 'stipendDisclosure',
          category: 'stipend_below_prescribed_floor',
          observedMismatch: 'Disclosed stipend Rs. 5,800 differs from Rs. 7,000 floor.',
          officialSourceUrl: 'https://unofficial.example.com/',
        },
      },
      badUrlRes
    );
    expect(badUrlRes.statusCode).toBe(400);
    expect(badUrlRes.body.error).toMatch(/\.gov\.in or \.nic\.in/i);
  });

  it('queues valid neutral discrepancy observations, deduplicates repeats, and enforces admin RBAC on queue/PATCH', async () => {
    const queue = [];
    const auditHistory = [];
    const handler = createApprenticeshipComplianceReportsHandler({
      queue,
      auditHistory,
      verifyActor: async (req) => {
        if (req.headers.authorization === 'Bearer admin-token') {
          return { ok: true, actorId: 'admin-1', role: 'admin' };
        }
        if (req.headers.authorization === 'Bearer citizen-token') {
          return { ok: true, actorId: 'user-1', role: 'citizen' };
        }
        return { ok: false, status: 401, error: 'Authentication required' };
      },
    });

    const validPayload = {
      consent: true,
      opportunityId: 'opp-cnc-machinist-gap',
      programmeFramework: 'NAPS',
      fieldKey: 'stipendDisclosure',
      category: 'stipend_below_prescribed_floor',
      observedMismatch: 'Disclosed Rs. 5,800/month differs from Rs. 7,000 ITI statutory floor.',
      officialSourceUrl: 'https://msde.gov.in/',
    };

    const postRes = createMockRes();
    await handler({ method: 'POST', headers: { 'x-forwarded-for': '10.0.0.3' }, body: validPayload }, postRes);
    expect(postRes.statusCode).toBe(201);
    expect(postRes.body.officialRecordsUnchanged).toBe(true);
    expect(postRes.body.systemCertifiesCompliance).toBe(false);
    expect(postRes.body.accusationPublished).toBe(false);

    const dupRes = createMockRes();
    await handler({ method: 'POST', headers: { 'x-forwarded-for': '10.0.0.3' }, body: validPayload }, dupRes);
    expect(dupRes.statusCode).toBe(409);

    const citizenQueueRes = createMockRes();
    await handler(
      { method: 'GET', url: '/api/apprenticeship-compliance-reports?view=queue', headers: { authorization: 'Bearer citizen-token' } },
      citizenQueueRes
    );
    expect(citizenQueueRes.statusCode).toBe(403);

    const adminQueueRes = createMockRes();
    await handler(
      { method: 'GET', url: '/api/apprenticeship-compliance-reports?view=queue', headers: { authorization: 'Bearer admin-token' } },
      adminQueueRes
    );
    expect(adminQueueRes.statusCode).toBe(200);
    expect(adminQueueRes.body.items).toHaveLength(1);

    const patchRes = createMockRes();
    await handler(
      {
        method: 'PATCH',
        headers: { authorization: 'Bearer admin-token' },
        body: {
          id: postRes.body.reportId,
          status: 'approved',
          reason: 'Verified stipend gap note against MSDE circular; snapshot flagged for update.',
        },
      },
      patchRes
    );
    expect(patchRes.statusCode).toBe(200);
    expect(patchRes.body.item.status).toBe('approved');
    expect(auditHistory).toHaveLength(1);

    const secondPatchRes = createMockRes();
    await handler(
      {
        method: 'PATCH',
        headers: { authorization: 'Bearer admin-token' },
        body: {
          id: postRes.body.reportId,
          status: 'rejected',
          reason: 'Attempt to mutate finalized decision.',
        },
      },
      secondPatchRes
    );
    expect(secondPatchRes.statusCode).toBe(409);
  });
});
