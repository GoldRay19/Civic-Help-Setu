/**
 * @file schema.js
 * @description Validation helpers and persisted record schema for Issue #7815.
 */

import {
  CROPS,
  PAYMENT_STATUS_OPTIONS,
  PORTAL_STATUS_OPTIONS,
  QUALITY_ASSESSMENT_OPTIONS,
  RECEIPT_CHECKLIST_ITEMS,
  SEASONS,
  STATE_CONFIGS,
  TOKEN_STATUS_OPTIONS,
} from './catalog.js';

export const DEFAULT_REFERENCE_DATE = '2026-12-30';
export const STORAGE_KEY = 'chs_crop_procurement_token_payment_tracker_v1';
export const MAX_LOCAL_ENTRIES = 50;

const VALID_STATES = new Set(STATE_CONFIGS.map((s) => s.code));
const VALID_SEASONS = new Set(SEASONS.map((s) => s.id));
const VALID_CROPS = new Set(CROPS.map((c) => c.id));
const VALID_RECEIPTS = new Set(RECEIPT_CHECKLIST_ITEMS.map((r) => r.id));
const VALID_PORTAL_STATUSES = new Set(PORTAL_STATUS_OPTIONS.map((o) => o.id));
const VALID_TOKEN_STATUSES = new Set(TOKEN_STATUS_OPTIONS.map((o) => o.id));
const VALID_PAYMENT_STATUSES = new Set(PAYMENT_STATUS_OPTIONS.map((o) => o.id));
const VALID_QUALITY_STATUSES = new Set(QUALITY_ASSESSMENT_OPTIONS.map((o) => o.id));

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return false;
  const trimmed = value.trim();
  const [y, m, d] = trimmed.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function parseNonNegativeNumber(value) {
  if (value === '' || value === null || value === undefined) return null;
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.round(num * 100) / 100;
}

export function safeEnum(value, allowedSet, fallback) {
  return typeof value === 'string' && allowedSet.has(value) ? value : fallback;
}

export function sanitizeStateCode(value) {
  return safeEnum(value, VALID_STATES, 'IN');
}

export function sanitizeSeasonId(value) {
  return safeEnum(value, VALID_SEASONS, 'kharif');
}

export function sanitizeCropId(value) {
  return safeEnum(value, VALID_CROPS, 'paddy');
}

export function sanitizePortalStatus(value) {
  return safeEnum(value, VALID_PORTAL_STATUSES, 'unknown');
}

export function sanitizeTokenStatus(value) {
  return safeEnum(value, VALID_TOKEN_STATUSES, 'not_issued');
}

export function sanitizePaymentStatus(value) {
  return safeEnum(value, VALID_PAYMENT_STATUSES, 'pending_processing');
}

export function sanitizeQualityStatus(value) {
  return safeEnum(value, VALID_QUALITY_STATUSES, 'pending');
}

export function createEmptyPersistedState() {
  return {
    version: 1,
    checkedReceipts: [],
    entries: [],
  };
}

export function sanitizePersistedState(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return createEmptyPersistedState();
  }

  const checkedReceipts = Array.isArray(raw.checkedReceipts)
    ? [...new Set(raw.checkedReceipts.filter((id) => VALID_RECEIPTS.has(id)))]
    : [];

  const entries = Array.isArray(raw.entries)
    ? raw.entries
        .filter(
          (entry) =>
            entry &&
            typeof entry === 'object' &&
            typeof entry.id === 'string' &&
            typeof entry.maskedRef === 'string' &&
            typeof entry.stage === 'string',
        )
        .slice(0, MAX_LOCAL_ENTRIES)
        .map((entry) => ({
          id: entry.id.slice(0, 80),
          recordedAt: isValidIsoDate(entry.recordedAt)
            ? entry.recordedAt
            : DEFAULT_REFERENCE_DATE,
          stage: entry.stage.slice(0, 40),
          maskedRef: entry.maskedRef.slice(0, 40),
          status: typeof entry.status === 'string' ? entry.status.slice(0, 40) : 'recorded',
          note: typeof entry.note === 'string' ? entry.note.slice(0, 400) : '',
          redactionsApplied: Array.isArray(entry.redactionsApplied)
            ? entry.redactionsApplied.filter((r) => typeof r === 'string').slice(0, 10)
            : [],
        }))
    : [];

  return {
    version: 1,
    checkedReceipts,
    entries,
  };
}
