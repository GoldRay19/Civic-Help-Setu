/**
 * Client wrapper for /api/parking-fee-dispute with explicit error classification
 * for loading, network-error, server-error, rate-limit, auth, and conflict states.
 */

import { PARKING_API_BASE } from '../constants/parkingDispute.js';

async function parseJsonSafe(response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function classifyHttpError(status, payload, retryAfterHeader) {
  if (status === 401) return { errorType: 'unauthorized', message: payload?.error || 'Sign in with an authorised maintainer account to continue.' };
  if (status === 403) return { errorType: 'forbidden', message: payload?.error || 'You do not have maintainer permission for this action.' };
  if (status === 409) return { errorType: 'conflict', message: payload?.error || 'This record changed since you loaded it. Refresh and try again.' };
  if (status === 429) {
    const secs = Number(retryAfterHeader || payload?.retryAfterSeconds) || 60;
    return { errorType: 'rate_limited', retryAfterSeconds: secs, message: `Too many requests. Please wait ${secs} seconds and retry.` };
  }
  if (status === 400) {
    return {
      errorType: 'validation_error',
      details: Array.isArray(payload?.details) ? payload.details : [],
      message: payload?.error || 'Please check the submitted fields.',
    };
  }
  if (status === 413) {
    return { errorType: 'payload_too_large', message: payload?.error || 'Request payload exceeds the size limit.' };
  }
  if (status === 503) {
    return { errorType: 'server_error', message: payload?.error || 'Live review service is temporarily unavailable.' };
  }
  if (status >= 500) {
    return { errorType: 'server_error', message: payload?.error || 'The server could not complete this request right now.' };
  }
  return { errorType: 'unknown_error', message: payload?.error || 'Request failed.' };
}

async function requestJson(url, options = {}, fetchImpl = globalThis.fetch) {
  if (typeof fetchImpl !== 'function') {
    return { ok: false, errorType: 'network_error', message: 'Network client unavailable.' };
  }
  try {
    const response = await fetchImpl(url, options);
    const payload = await parseJsonSafe(response);
    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        ...classifyHttpError(response.status, payload, response.headers?.get?.('Retry-After')),
      };
    }
    return { ok: true, status: response.status, data: payload };
  } catch {
    return {
      ok: false,
      errorType: 'network_error',
      message: 'Could not reach the server. Check your connection — bundled reference data remains available offline.',
    };
  }
}

export async function fetchParkingCatalogLive({ fetchImpl } = {}) {
  return requestJson(PARKING_API_BASE, { method: 'GET', headers: { Accept: 'application/json' } }, fetchImpl);
}

export async function submitParkingCorrection(payload, { fetchImpl } = {}) {
  return requestJson(
    `${PARKING_API_BASE}/corrections`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
    },
    fetchImpl
  );
}

export async function fetchMaintainerReviewQueue({ token, fetchImpl } = {}) {
  const headers = { Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return requestJson(`${PARKING_API_BASE}/reviews`, { method: 'GET', headers }, fetchImpl);
}

export async function fetchMaintainerAuditLog({ token, fetchImpl } = {}) {
  const headers = { Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return requestJson(`${PARKING_API_BASE}/audit`, { method: 'GET', headers }, fetchImpl);
}

export async function submitMaintainerReviewAction(payload, { token, fetchImpl } = {}) {
  const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return requestJson(
    `${PARKING_API_BASE}/review`,
    {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    },
    fetchImpl
  );
}

export async function submitMaintainerCorrectionDecision(payload, { token, fetchImpl } = {}) {
  const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return requestJson(
    `${PARKING_API_BASE}/correction-decision`,
    {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    },
    fetchImpl
  );
}
