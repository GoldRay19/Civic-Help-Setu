/**
 * API boundary for a future authority-approved SLA backend.
 * No endpoint is configured by default. Callers must supply a trusted base URL,
 * a short-lived access-token provider and an injected fetch implementation.
 */
export class SlaApiError extends Error {
  constructor(message, { status = 0, retryable = false, requestId = null } = {}) {
    super(message);
    this.name = 'SlaApiError';
    this.status = status;
    this.retryable = retryable;
    this.requestId = requestId;
  }
}

export function createSlaApiClient({ baseUrl, getAccessToken, fetchImpl = globalThis.fetch } = {}) {
  if (!baseUrl || !/^https:\/\//i.test(baseUrl)) throw new Error('A trusted HTTPS API base URL is required.');
  if (typeof getAccessToken !== 'function') throw new Error('A short-lived access-token provider is required.');
  if (typeof fetchImpl !== 'function') throw new Error('A fetch implementation is required.');

  const request = async (path, { method = 'GET', body, idempotencyKey } = {}) => {
    const token = await getAccessToken();
    if (!token) throw new SlaApiError('Authentication token unavailable.', { retryable: false });
    const headers = {
      Accept: 'application/json',
      Authorization: 'Bearer ' + token,
    };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
    let response;
    try {
      response = await fetchImpl(new URL(path, baseUrl).toString(), {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        credentials: 'omit',
        cache: 'no-store',
      });
    } catch (error) {
      throw new SlaApiError(error?.message || 'Network unavailable.', { retryable: true });
    }
    const requestId = response.headers?.get?.('x-request-id') || null;
    if (!response.ok) {
      const retryable = response.status === 408 || response.status === 425 || response.status === 429 || response.status >= 500;
      throw new SlaApiError('SLA service returned HTTP ' + response.status, { status: response.status, retryable, requestId });
    }
    if (response.status === 204) return null;
    try {
      return await response.json();
    } catch {
      throw new SlaApiError('SLA service returned an invalid JSON response.', { status: response.status, retryable: false, requestId });
    }
  };

  return Object.freeze({
    getPolicy: (policyId) => request('/policies/' + encodeURIComponent(policyId)),
    getAggregateDashboard: (query = {}) => request('/aggregate-dashboard?' + new URLSearchParams(query).toString()),
    submitAggregateObservation: (observation, idempotencyKey) => request('/aggregate-observations', { method: 'POST', body: observation, idempotencyKey }),
    submitReviewDecision: (decision, idempotencyKey) => request('/review-decisions', { method: 'POST', body: decision, idempotencyKey }),
    enqueueNotification: (notification, idempotencyKey) => request('/notification-outbox', { method: 'POST', body: notification, idempotencyKey }),
    deleteSessionRecord: (recordId) => request('/session-records/' + encodeURIComponent(recordId), { method: 'DELETE' }),
  });
}
