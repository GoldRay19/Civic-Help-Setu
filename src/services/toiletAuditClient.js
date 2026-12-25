/**
 * Browser API client for /api/public-toilet-audit-network (#4317).
 *
 * Explicitly classifies network errors, 5xx server errors, partial-data overlay
 * states, and auth/concurrency failures so the UI renders accurate states.
 */

const BASE_PATH = '/api/public-toilet-audit-network';

async function safeJson(response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

export async function fetchAuditOverlay({ fetchImpl = globalThis.fetch } = {}) {
  if (typeof fetchImpl !== 'function') {
    return { state: 'network_error', message: 'Network client unavailable.', data: null };
  }
  try {
    const res = await fetchImpl(BASE_PATH, { method: 'GET', headers: { Accept: 'application/json' } });
    const data = await safeJson(res);
    if (res.status >= 500) {
      return {
        state: 'server_error',
        status: res.status,
        message: data?.error || 'Server error while checking live audit review status.',
        data: null,
      };
    }
    if (!res.ok) {
      return {
        state: 'http_error',
        status: res.status,
        message: data?.error || 'Could not load live audit review status.',
        data: null,
      };
    }
    if (data?.liveReviewStatus && data.liveReviewStatus !== 'connected') {
      return {
        state: 'partial',
        status: res.status,
        message: 'Live maintainer review overlay is currently unavailable; showing bundled catalog records.',
        data,
      };
    }
    return { state: 'ok', status: res.status, message: '', data };
  } catch {
    return {
      state: 'network_error',
      message: 'Network unreachable; showing bundled offline-safe catalog records.',
      data: null,
    };
  }
}

export async function submitCorrectionRequest(payload, { fetchImpl = globalThis.fetch } = {}) {
  if (typeof fetchImpl !== 'function') {
    return { ok: false, state: 'network_error', error: 'Network client unavailable.' };
  }
  try {
    const res = await fetchImpl(`${BASE_PATH}/corrections`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await safeJson(res);
    if (res.status >= 500) {
      return {
        ok: false,
        state: 'server_error',
        status: res.status,
        error: data?.error || 'Server error saving correction request. Please retry later.',
      };
    }
    if (!res.ok) {
      return {
        ok: false,
        state: 'http_error',
        status: res.status,
        error: Array.isArray(data?.errors) ? data.errors.join(' ') : (data?.error || 'Correction request rejected.'),
      };
    }
    return { ok: true, state: 'ok', data };
  } catch {
    return {
      ok: false,
      state: 'network_error',
      error: 'Network error: correction request could not be sent.',
    };
  }
}

export async function fetchReviewQueue(token, { fetchImpl = globalThis.fetch } = {}) {
  if (!token) return { ok: false, status: 401, error: 'Authentication token required.' };
  try {
    const res = await fetchImpl(`${BASE_PATH}/reviews`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
    });
    const data = await safeJson(res);
    if (!res.ok) {
      return { ok: false, status: res.status, error: data?.error || 'Access denied or review queue unavailable.' };
    }
    return { ok: true, status: res.status, data };
  } catch {
    return { ok: false, state: 'network_error', error: 'Network error loading maintainer review queue.' };
  }
}

export async function fetchAuditLog(token, { fetchImpl = globalThis.fetch } = {}) {
  if (!token) return { ok: false, status: 401, error: 'Authentication token required.' };
  try {
    const res = await fetchImpl(`${BASE_PATH}/audit`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
    });
    const data = await safeJson(res);
    if (!res.ok) {
      return { ok: false, status: res.status, error: data?.error || 'Audit log unavailable.' };
    }
    return { ok: true, status: res.status, data };
  } catch {
    return { ok: false, state: 'network_error', error: 'Network error loading audit log.' };
  }
}

export async function submitReviewDecision(token, payload, { fetchImpl = globalThis.fetch } = {}) {
  if (!token) return { ok: false, status: 401, error: 'Authentication token required.' };
  try {
    const res = await fetchImpl(`${BASE_PATH}/review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
    });
    const data = await safeJson(res);
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: Array.isArray(data?.errors) ? data.errors.join(' ') : (data?.error || 'Review action rejected.'),
      };
    }
    return { ok: true, status: res.status, data };
  } catch {
    return { ok: false, state: 'network_error', error: 'Network error saving maintainer review.' };
  }
}
