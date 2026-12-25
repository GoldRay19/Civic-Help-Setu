/**
 * Browser API client for Urban Flooding and Stormwater Drainage Incident Accountability (#4306).
 * Always degrades gracefully into structured `{ ok, status, code, message, data }` responses.
 */

import { STORMWATER_API_BASE } from '../constants/stormwaterAccountability.js';

async function safeFetchJson(url, options = {}) {
  try {
    const response = await fetch(url, {
      ...options,
      headers: {
        Accept: 'application/json',
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options.headers || {}),
      },
    });

    const data = await response.json().catch(() => null);
    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        code: data?.code || (response.status >= 500 ? 'SERVER_ERROR' : 'REQUEST_ERROR'),
        message: data?.error || `Request failed with HTTP ${response.status}.`,
        data,
      };
    }

    return { ok: true, status: response.status, code: 'OK', message: '', data };
  } catch {
    return {
      ok: false,
      status: 0,
      code: 'NETWORK_ERROR',
      message: 'Network unavailable or API unreachable. Showing bundled public reference catalog.',
      data: null,
    };
  }
}

export function fetchStormwaterCatalog() {
  return safeFetchJson(STORMWATER_API_BASE, { method: 'GET' });
}

export function submitStormwaterCorrection(payload) {
  return safeFetchJson(`${STORMWATER_API_BASE}/corrections`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchMaintainerReviewQueue({ token } = {}) {
  return safeFetchJson(`${STORMWATER_API_BASE}/reviews`, {
    method: 'GET',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
}

export function fetchMaintainerAuditLog({ token } = {}) {
  return safeFetchJson(`${STORMWATER_API_BASE}/audit`, {
    method: 'GET',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
}

export function submitMaintainerReviewAction(payload, { token } = {}) {
  return safeFetchJson(`${STORMWATER_API_BASE}/review`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: JSON.stringify(payload),
  });
}
