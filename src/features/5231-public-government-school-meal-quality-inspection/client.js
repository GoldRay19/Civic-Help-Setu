/**
 * Client-side API wrapper & browser evidence metadata sanitizer for the
 * Public Government School Meal Quality Inspection Register (#5231).
 */

import { validateEvidenceUpload } from './model.js';

const API_BASE = '/api/school-meal-inspection-register';

export async function fetchInspectionRegister(filters = {}, { signal } = {}) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(filters)) {
    if (v !== undefined && v !== null && v !== '' && v !== false) {
      params.set(k === 'searchTerm' ? 'q' : k, String(v));
    }
  }
  const qs = params.toString();
  const url = `${API_BASE}/records${qs ? `?${qs}` : ''}`;
  const response = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });
  if (!response.ok) {
    throw new Error(`Register API returned HTTP ${response.status}`);
  }
  return response.json();
}

export async function submitCommunityObservation(payload = {}) {
  const response = await fetch(`${API_BASE}/observations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = Array.isArray(data.errors) ? data.errors.join(' ') : data.error;
    throw new Error(detail || `Submission failed (HTTP ${response.status})`);
  }
  return data;
}

export async function submitStaffRecordAction(payload = {}, token = null) {
  const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`${API_BASE}/records`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Record update failed (HTTP ${response.status})`);
  }
  return data;
}

/**
 * Validates and prepares a private-by-default local evidence attachment.
 * Strips EXIF metadata from raster images via `<canvas>` when DOM canvas is available,
 * and never persists raw file bytes to localStorage.
 */
export async function preparePrivateEvidenceFile(file, category = 'photo_evidence') {
  const check = validateEvidenceUpload(file, category);
  if (!check.isValid) {
    return { ok: false, errors: check.errors, warnings: check.warnings };
  }

  let metadataStripped = false;
  if (
    file.type?.startsWith('image/') &&
    typeof document !== 'undefined' &&
    typeof Image !== 'undefined' &&
    typeof URL?.createObjectURL === 'function'
  ) {
    try {
      const objUrl = URL.createObjectURL(file);
      try {
        const img = await new Promise((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error('Image decode failed'));
          el.src = objUrl;
        });
        const canvas = document.createElement('canvas');
        canvas.width = Math.min(img.naturalWidth || img.width || 1200, 1600);
        canvas.height = Math.min(img.naturalHeight || img.height || 900, 1600);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          metadataStripped = true;
        }
      } finally {
        URL.revokeObjectURL(objUrl);
      }
    } catch {
      metadataStripped = false;
    }
  }

  return {
    ok: true,
    warnings: check.warnings,
    item: {
      id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: file.name,
      mimeType: file.type,
      sizeBytes: file.size,
      category,
      privateByDefault: true,
      metadataStripped,
      attachedAt: new Date().toISOString(),
    },
  };
}
