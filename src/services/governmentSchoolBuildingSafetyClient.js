/**
 * @file governmentSchoolBuildingSafetyClient.js
 * @description HTTP client for /api/government-school-building-safety endpoints
 * with graceful timeout, network-error, and server-error classification.
 */

const BASE_URL = '/api/government-school-building-safety';

async function requestJson(path, { method = 'GET', body, token, fetchImpl = globalThis.fetch, timeoutMs = 6000 } = {}) {
  if (typeof fetchImpl !== 'function') {
    return { ok: false, errorType: 'network_error', status: 0, error: 'Fetch client unavailable.' };
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

  try {
    const headers = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetchImpl(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller?.signal,
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const errorType =
        res.status === 401 || res.status === 403
          ? 'unauthorized'
          : res.status === 429
            ? 'rate_limited'
            : res.status >= 500
              ? 'server_error'
              : 'validation_error';
      return {
        ok: false,
        status: res.status,
        errorType,
        error: data?.error || `Request failed with status ${res.status}.`,
        errors: data?.errors || [],
      };
    }

    return { ok: true, status: res.status, data };
  } catch (err) {
    const isAbort = err?.name === 'AbortError';
    return {
      ok: false,
      status: 0,
      errorType: 'network_error',
      error: isAbort
        ? 'Request timed out while contacting the server.'
        : 'Network connection error. Bundled official reference records remain available offline.',
    };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export function createSchoolBuildingSafetyApiClient({ getToken = null, fetchImpl } = {}) {
  return {
    async fetchCatalog() {
      return requestJson('/catalog', { method: 'GET', fetchImpl });
    },

    async submitCorrectionOrAppeal(payload) {
      return requestJson('/corrections', { method: 'POST', body: payload, fetchImpl });
    },

    async fetchReviews() {
      const token = typeof getToken === 'function' ? await getToken() : null;
      return requestJson('/reviews', { method: 'GET', token, fetchImpl });
    },

    async fetchAuditTrail() {
      const token = typeof getToken === 'function' ? await getToken() : null;
      return requestJson('/audit', { method: 'GET', token, fetchImpl });
    },

    async submitReviewDecision(payload) {
      const token = typeof getToken === 'function' ? await getToken() : null;
      return requestJson('/review', { method: 'POST', body: payload, token, fetchImpl });
    },

    async decideCorrection(payload) {
      const token = typeof getToken === 'function' ? await getToken() : null;
      return requestJson('/correction-decision', { method: 'POST', body: payload, token, fetchImpl });
    },
  };
}
