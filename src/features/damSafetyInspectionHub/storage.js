/**
 * SSR-safe local storage helper for device-local editorial review flags (#6210).
 * Flags are NEVER sent to a server and are redacted before storage.
 */

import { sanitizePublicText } from './privacy.js';

export const STORAGE_KEY = 'civicbridge_dam_safety_review_flags_v1';

const ALLOWED_REASONS = new Set([
  'stale_advisory',
  'broken_source_link',
  'conflicting_notice',
  'duplicate_name_confusion',
  'withdrawn_still_circulating',
  'possible_restricted_detail',
]);

function resolveStorage(explicitStorage) {
  if (explicitStorage) return explicitStorage;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage || null;
  } catch {
    return null;
  }
}

export function loadReviewFlags(explicitStorage) {
  const store = resolveStorage(explicitStorage);
  if (!store) return [];
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item) =>
          item &&
          typeof item.id === 'string' &&
          typeof item.noticeId === 'string' &&
          typeof item.damId === 'string',
      )
      .slice(0, 50);
  } catch {
    return [];
  }
}

export function saveReviewFlags(flags, explicitStorage) {
  const store = resolveStorage(explicitStorage);
  if (!store) return false;
  try {
    const safeList = Array.isArray(flags) ? flags.slice(0, 50) : [];
    store.setItem(STORAGE_KEY, JSON.stringify(safeList));
    return true;
  } catch {
    return false;
  }
}

export function createReviewFlag({
  noticeId,
  damId,
  reason,
  note,
  referenceDate,
}) {
  const safeReason = ALLOWED_REASONS.has(reason) ? reason : 'stale_advisory';
  const sanitizedNote = sanitizePublicText(note || '', 300);

  return {
    flag: {
      id: `FLAG-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      noticeId: String(noticeId || '').slice(0, 80),
      damId: String(damId || '').slice(0, 80),
      reason: safeReason,
      note: sanitizedNote.text,
      createdAt: referenceDate || new Date().toISOString().slice(0, 10),
      localOnly: true,
    },
    piiRedacted: sanitizedNote.piiRedacted,
    securityRedacted: sanitizedNote.securityRedacted,
    redactedRules: sanitizedNote.redactedRules,
  };
}
