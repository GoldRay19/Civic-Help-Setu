/**
 * Consent-gated, local-only storage for the Inter-State School Transfer
 * Continuity Planner (#5478).
 *
 * Privacy boundaries:
 * - Registered in STORAGE_INVENTORY_ALLOWLIST under `chs_school_continuity_planner_v1`
 *   with `consentRequired: true`.
 * - Persists via `safeStorageWrite` (blocks JWTs, Aadhaar, passwords, raw base64).
 * - Blocks saving drafts containing OTPs, passwords, Aadhaar, PAN, phone, email, or student IDs.
 * - Zero network transmission; supports explicit export and full purge on consent withdrawal.
 */

import {
  safeStorageWrite,
} from '../../services/sensitiveStorageGuardService.js';
import {
  createChildProfile,
  MAX_CHILDREN,
  sanitizeChildDraft,
} from './plannerEngine.js';

export const SCHOOL_CONTINUITY_STORAGE_KEY = 'chs_school_continuity_planner_v1';

function getStorage(customStorage) {
  if (customStorage !== undefined) return customStorage;
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function createDefaultPlannerState() {
  const firstChild = createChildProfile({ alias: 'Child A — Class 7' });
  return {
    consentGranted: false,
    children: [firstChild],
    activeChildId: firstChild.id,
    updatedAt: '',
  };
}

export function readContinuityDrafts(storage = getStorage()) {
  const store = getStorage(storage);
  if (!store) return createDefaultPlannerState();
  const raw = store.getItem(SCHOOL_CONTINUITY_STORAGE_KEY);
  if (!raw) return createDefaultPlannerState();

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return createDefaultPlannerState();
    }
    const rawChildren = Array.isArray(parsed.children) ? parsed.children.slice(0, MAX_CHILDREN) : [];
    const children = rawChildren.length
      ? rawChildren.map((child) => sanitizeChildDraft(child).profile)
      : [createChildProfile({ alias: 'Child A — Class 7' })];

    const activeChildId = children.some((child) => child.id === parsed.activeChildId)
      ? parsed.activeChildId
      : children[0].id;

    return {
      consentGranted: parsed.consentGranted === true,
      children,
      activeChildId,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
    };
  } catch {
    return createDefaultPlannerState();
  }
}

export function saveContinuityDrafts(payload = {}, storage = getStorage()) {
  const store = getStorage(storage);
  if (!store) {
    throw new Error('Browser storage is unavailable on this device.');
  }
  if (!payload || typeof payload !== 'object' || payload.consentGranted !== true) {
    throw new Error('Explicit local storage consent is required before saving drafts on this device.');
  }

  const rawChildren = Array.isArray(payload.children) ? payload.children.slice(0, MAX_CHILDREN) : [];
  if (!rawChildren.length) {
    throw new Error('At least one child profile is required.');
  }

  const sanitizedChildren = [];
  const allIssues = new Set();

  for (const child of rawChildren) {
    const { profile, sensitiveIssues } = sanitizeChildDraft(child);
    sensitiveIssues.forEach((code) => allIssues.add(code));
    sanitizedChildren.push(profile);
  }

  if (allIssues.size > 0) {
    throw new Error(
      `Draft blocked to protect privacy (${Array.from(allIssues).join(', ')}). Remove OTPs, passwords, Aadhaar, PAN, phone numbers, emails, or student IDs before saving.`
    );
  }

  const activeChildId = sanitizedChildren.some((c) => c.id === payload.activeChildId)
    ? payload.activeChildId
    : sanitizedChildren[0].id;

  const record = {
    version: 1,
    consentGranted: true,
    children: sanitizedChildren,
    activeChildId,
    updatedAt: new Date().toISOString(),
  };

  const wrote = safeStorageWrite(SCHOOL_CONTINUITY_STORAGE_KEY, record, store);
  if (!wrote) {
    throw new Error('Draft could not be saved locally due to storage policy or leak-guard check.');
  }

  return record;
}

export function exportContinuityDraftsJson(state) {
  const safeChildren = Array.isArray(state?.children)
    ? state.children.map((child) => sanitizeChildDraft(child).profile)
    : [];
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      disclaimer:
        'Local planning draft only. Does not guarantee admission, equivalence, or subject acceptance. Do not share personal identity numbers.',
      children: safeChildren,
    },
    null,
    2
  );
}

export function purgeContinuityDrafts(storage = getStorage()) {
  const store = getStorage(storage);
  if (!store) return createDefaultPlannerState();
  store.removeItem(SCHOOL_CONTINUITY_STORAGE_KEY);
  return createDefaultPlannerState();
}
