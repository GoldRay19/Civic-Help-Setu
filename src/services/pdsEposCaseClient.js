/**
 * Thin API client for /api/pds-epos-case-builder with explicit error typing
 * so the UI can gracefully fall back to the bundled authoritative catalog when
 * offline, on low-bandwidth connections, or during server errors.
 */

import { PDS_EPOS_API_BASE } from '../constants/pdsEposCase.js';

async function parseJsonSafe(res) {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

export async function fetchPdsEposCatalog({ signal } = {}) {
  const res = await fetch(PDS_EPOS_API_BASE, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) {
    const err = new Error(data?.error || `Server error (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export async function submitPdsEposCorrection(payload, { signal } = {}) {
  const res = await fetch(`${PDS_EPOS_API_BASE}/corrections`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
    signal,
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) {
    const err = new Error(data?.errors?.[0] || data?.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.details = data?.errors || null;
    throw err;
  }
  return data;
}

export async function fetchPdsEposReviewQueue(token, { signal } = {}) {
  const res = await fetch(`${PDS_EPOS_API_BASE}/reviews`, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    signal,
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) {
    const err = new Error(data?.error || `Access denied or error (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export async function fetchPdsEposAuditTrail(token, { signal } = {}) {
  const res = await fetch(`${PDS_EPOS_API_BASE}/audit`, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    signal,
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) {
    const err = new Error(data?.error || `Access denied or error (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export async function submitPdsEposReviewDecision(token, payload, { signal } = {}) {
  const res = await fetch(`${PDS_EPOS_API_BASE}/review`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(payload),
    signal,
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) {
    const err = new Error(data?.errors?.[0] || data?.error || `Review action failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}
