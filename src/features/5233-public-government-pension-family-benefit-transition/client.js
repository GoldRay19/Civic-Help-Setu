/**
 * Frontend API client for Public Government Pension Family Benefit Transition
 * and Document Readiness Planner (#5233).
 */

const BASE = '/api/pension-family-transition';

async function requestJson(url, options = {}) {
  try {
    const response = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    });
    const text = await response.text();
    let payload = null;
    try {
      payload = text ? JSON.parse(text) : null;
    } catch {
      payload = null;
    }
    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        offline: false,
        serverError: response.status >= 500,
        error: payload?.error || `Request failed with HTTP ${response.status}.`,
        data: payload,
      };
    }
    return {
      ok: true,
      status: response.status,
      offline: false,
      serverError: false,
      data: payload,
    };
  } catch (err) {
    const isOffline = typeof navigator !== 'undefined' && navigator && navigator.onLine === false;
    return {
      ok: false,
      status: 0,
      offline: isOffline,
      serverError: false,
      error: isOffline
        ? 'You appear to be offline. Showing device-local transition checklist and baseline guidance.'
        : err?.message || 'Could not reach the Civic Help Setu guidance service.',
      data: null,
    };
  }
}

export async function fetchTransitionRecords(queryParams = {}) {
  const qs = new URLSearchParams();
  for (const [key, val] of Object.entries(queryParams || {})) {
    if (val !== undefined && val !== null && val !== '' && val !== 'all') {
      qs.set(key, String(val));
    }
  }
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return requestJson(`${BASE}/records${suffix}`, { method: 'GET' });
}

export async function submitCommunityObservation(payload) {
  return requestJson(`${BASE}/observations`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchModerationQueue(token) {
  return requestJson(`${BASE}/queue`, {
    method: 'GET',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
}

export async function fetchAuditLog(token) {
  return requestJson(`${BASE}/audit`, {
    method: 'GET',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
}

export async function submitReviewerRecordAction(payload, token) {
  return requestJson(`${BASE}/records`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: JSON.stringify(payload),
  });
}

export async function moderateObservationAction(payload, token) {
  return requestJson(`${BASE}/moderate`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: JSON.stringify(payload),
  });
}
