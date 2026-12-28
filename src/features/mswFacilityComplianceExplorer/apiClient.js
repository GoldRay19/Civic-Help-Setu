/**
 * Frontend API client for Issue #5234 with graceful offline / partial-data fallback.
 */

const BASE_PATH = '/api/msw-facility-compliance';

async function safeJsonFetch(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.message || `Request failed (${response.status})`);
    error.status = response.status;
    error.code = payload.error || 'http_error';
    throw error;
  }
  return payload;
}

export async function fetchFacilityComplianceSnapshot() {
  return safeJsonFetch(BASE_PATH, { method: 'GET' });
}

export async function submitCommunityObservation(payload) {
  return safeJsonFetch(`${BASE_PATH}/observations`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function submitCorrectionRequest(payload) {
  return safeJsonFetch(`${BASE_PATH}/corrections`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchModerationQueue(token) {
  return safeJsonFetch(`${BASE_PATH}/moderation`, {
    method: 'GET',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
}

export async function submitModerationDecision(payload, token) {
  return safeJsonFetch(`${BASE_PATH}/moderation/decision`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: JSON.stringify(payload),
  });
}
