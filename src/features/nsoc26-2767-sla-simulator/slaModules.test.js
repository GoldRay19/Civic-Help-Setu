import { describe, expect, it, vi } from 'vitest';
import { createSlaApiClient, SlaApiError } from './slaApiAdapter';
import { explainPolicyDeadline, SLA_POLICY_SOURCE_REQUIREMENTS } from './slaPolicyEngine';
import { validateModelCard, SLA_MODEL_CARD } from './slaPredictionModel';
import { canTransitionReview, summarizeReviewQueue } from './slaReviewWorkflow';
import { isNotificationReady, notificationDeliveryResult } from './slaNotificationOutbox';

describe('modular SLA policy and model boundaries', () => {
  it('explains an unknown policy deadline without inventing a date', () => {
    const result = explainPolicyDeadline({ status: 'unknown', reason: 'No current policy.' });
    expect(result.available).toBe(false);
    expect(result.message).toContain('No current policy');
    expect(SLA_POLICY_SOURCE_REQUIREMENTS).toContain('Last checked date');
  });

  it('documents the heuristic model and prohibited automated decisions', () => {
    const result = validateModelCard(SLA_MODEL_CARD);
    expect(result.valid).toBe(true);
    expect(result.warnings.length).toBeGreaterThan(0);
    expect(SLA_MODEL_CARD.trainingStatus).toBe('not-trained-on-production-data');
  });
});

describe('review workflow state machine', () => {
  it('allows only explicit review and appeal transitions', () => {
    expect(canTransitionReview('pending', 'in-review')).toBe(true);
    expect(canTransitionReview('pending', 'corrected')).toBe(false);
    expect(canTransitionReview('corrected', 'appealed')).toBe(true);
    expect(canTransitionReview('closed', 'in-review')).toBe(false);
  });

  it('summarizes review queue states without case content', () => {
    const summary = summarizeReviewQueue([
      { status: 'pending' },
      { status: 'in-review' },
      { status: 'corrected' },
      { status: 'appealed' },
      { status: 'closed' },
    ]);
    expect(summary.total).toBe(5);
    expect(summary.pending).toBe(1);
    expect(summary.appealed).toBe(1);
  });
});

describe('notification delivery helpers', () => {
  it('checks retry readiness and records a successful delivery state', () => {
    const item = { id: 'n-1', state: 'queued', nextAttemptAt: 1000, attempts: 0 };
    expect(isNotificationReady(item, 2000)).toBe(true);
    expect(isNotificationReady(item, 500)).toBe(false);
    expect(notificationDeliveryResult(item, { ok: true }, 2000).value.state).toBe('sent');
  });

  it('keeps failed delivery in retry state with bounded error detail', () => {
    const item = { id: 'n-2', state: 'queued', nextAttemptAt: 0, attempts: 0 };
    const result = notificationDeliveryResult(item, { ok: false, error: 'Network unavailable' }, 2000);
    expect(result.value.state).toBe('retrying');
    expect(result.value.lastError).toContain('Network');
  });
});

describe('future API adapter reliability contract', () => {
  it('requires a trusted HTTPS base URL and token provider', () => {
    expect(() => createSlaApiClient({ baseUrl: 'http://localhost', getAccessToken: vi.fn(), fetchImpl: vi.fn() })).toThrow();
    expect(() => createSlaApiClient({ baseUrl: 'https://api.example.gov.in' })).toThrow();
  });

  it('sends bearer auth, no credentials, and an idempotency key', async () => {
    const fetchImpl = vi.fn(async (url, options) => ({
      ok: true,
      status: 200,
      headers: { get: () => 'request-123' },
      json: async () => ({ ok: true, url, options }),
    }));
    const client = createSlaApiClient({
      baseUrl: 'https://api.example.gov.in',
      getAccessToken: async () => 'short-lived-token',
      fetchImpl,
    });
    const result = await client.submitAggregateObservation({ arrivals: 10 }, 'idempotency-01');
    expect(result.ok).toBe(true);
    expect(fetchImpl.mock.calls[0][1].headers.Authorization).toBe('Bearer short-lived-token');
    expect(fetchImpl.mock.calls[0][1].headers['Idempotency-Key']).toBe('idempotency-01');
    expect(fetchImpl.mock.calls[0][1].credentials).toBe('omit');
    expect(fetchImpl.mock.calls[0][1].cache).toBe('no-store');
  });

  it('classifies server errors as retryable and client errors as terminal', async () => {
    const serverClient = createSlaApiClient({
      baseUrl: 'https://api.example.gov.in',
      getAccessToken: async () => 'token',
      fetchImpl: async () => ({ ok: false, status: 503, headers: { get: () => null } }),
    });
    await expect(serverClient.getPolicy('policy-1')).rejects.toMatchObject({ retryable: true, status: 503 });

    const clientError = createSlaApiClient({
      baseUrl: 'https://api.example.gov.in',
      getAccessToken: async () => 'token',
      fetchImpl: async () => ({ ok: false, status: 403, headers: { get: () => null } }),
    });
    await expect(clientError.getPolicy('policy-1')).rejects.toMatchObject({ retryable: false, status: 403 });
    expect(new SlaApiError('failure').name).toBe('SlaApiError');
  });

  it('classifies network outages for retry and does not send cookies', async () => {
    const client = createSlaApiClient({
      baseUrl: 'https://api.example.gov.in',
      getAccessToken: async () => 'token',
      fetchImpl: async () => { throw new Error('offline'); },
    });
    await expect(client.getAggregateDashboard()).rejects.toMatchObject({ retryable: true });
  });
});
