/**
 * @file storage.js
 * @description Local-only, privacy-safe persistence for the Apprenticeship
 * Establishment Compliance and Training Record Verification Navigator (#6217).
 *
 * - Never transmits user entries anywhere.
 * - Rejects bank credentials, Aadhaar, PAN, OTPs, passwords, and ID scans before saving.
 * - Gracefully falls back to session memory if localStorage is blocked or unavailable
 *   (SSR, private mode, sandboxed browser contexts).
 */

import { scanProhibitedSensitiveData } from './engine.js';

export const STORAGE_KEY = 'chs_apprenticeship_establishment_nav_v1';
const memoryStore = new Map();

export function createInitialNavigatorState() {
  return {
    schemaVersion: '1.0.0',
    jurisdiction: 'IN',
    pathway: 'all',
    language: 'en',
    plainLanguage: true,
    checkedMilestones: [],
    checkedEmployerItems: [],
    acknowledgements: [],
    updatedAt: '',
  };
}

function resolveStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const probe = `${STORAGE_KEY}__probe`;
      window.localStorage.setItem(probe, '1');
      window.localStorage.removeItem(probe);
      return { driver: window.localStorage, mode: 'localStorage' };
    }
  } catch {
    // Private browsing or blocked storage — fall back to in-memory map.
  }
  return { driver: null, mode: 'memory' };
}

function sanitizeState(raw) {
  const base = createInitialNavigatorState();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;

  const stringList = (val, limit = 50) =>
    Array.isArray(val)
      ? val.filter((id) => typeof id === 'string' && id.length > 0 && id.length <= 64).slice(0, limit)
      : [];

  const acknowledgements = Array.isArray(raw.acknowledgements)
    ? raw.acknowledgements
        .filter((entry) => entry && typeof entry === 'object' && scanProhibitedSensitiveData(entry).safe)
        .slice(0, 100)
        .map((entry) => ({
          id: String(entry.id || ''),
          label: String(entry.label || '').slice(0, 120),
          stage: String(entry.stage || 'contract').slice(0, 40),
          eventDate: String(entry.eventDate || '').slice(0, 10),
          maskedRef: String(entry.maskedRef || '').slice(0, 40),
          notes: String(entry.notes || '').slice(0, 300),
          createdAt: String(entry.createdAt || '').slice(0, 40),
        }))
    : [];

  return {
    schemaVersion: '1.0.0',
    jurisdiction: typeof raw.jurisdiction === 'string' ? raw.jurisdiction : 'IN',
    pathway: typeof raw.pathway === 'string' ? raw.pathway : 'all',
    language: ['en', 'hi', 'mr'].includes(raw.language) ? raw.language : 'en',
    plainLanguage: raw.plainLanguage !== false,
    checkedMilestones: stringList(raw.checkedMilestones),
    checkedEmployerItems: stringList(raw.checkedEmployerItems),
    acknowledgements,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : '',
  };
}

export function loadNavigatorState() {
  const { driver, mode } = resolveStorage();
  try {
    const raw = driver ? driver.getItem(STORAGE_KEY) : memoryStore.get(STORAGE_KEY) || null;
    if (!raw) return { state: createInitialNavigatorState(), storageMode: mode, corrupted: false };
    return { state: sanitizeState(JSON.parse(raw)), storageMode: mode, corrupted: false };
  } catch {
    return { state: createInitialNavigatorState(), storageMode: mode, corrupted: true };
  }
}

export function saveNavigatorState(nextState) {
  const privacy = scanProhibitedSensitiveData(nextState);
  if (!privacy.safe) {
    return { ok: false, error: privacy.message, storageMode: resolveStorage().mode };
  }

  const sanitized = {
    ...sanitizeState(nextState),
    updatedAt: new Date().toISOString(),
  };
  const { driver, mode } = resolveStorage();
  const serialized = JSON.stringify(sanitized);

  try {
    if (driver) {
      driver.setItem(STORAGE_KEY, serialized);
    } else {
      memoryStore.set(STORAGE_KEY, serialized);
    }
    return { ok: true, state: sanitized, storageMode: mode, error: null };
  } catch {
    memoryStore.set(STORAGE_KEY, serialized);
    return { ok: true, state: sanitized, storageMode: 'memory', error: null };
  }
}

export function clearNavigatorState() {
  memoryStore.delete(STORAGE_KEY);
  const { driver } = resolveStorage();
  if (driver) {
    try {
      driver.removeItem(STORAGE_KEY);
    } catch {
      // Ignore cleanup errors.
    }
  }
  return createInitialNavigatorState();
}

export function exportSanitizedLogJson(state) {
  const safe = sanitizeState(state);
  return JSON.stringify(
    {
      schemaVersion: '1.0.0',
      exportedAt: new Date().toISOString(),
      privacyNotice:
        'Local-only sanitized apprenticeship record log. Contains zero bank credentials, Aadhaar, PAN, OTPs, passwords, or identity document scans.',
      jurisdiction: safe.jurisdiction,
      pathway: safe.pathway,
      checkedMilestones: safe.checkedMilestones,
      checkedEmployerItems: safe.checkedEmployerItems,
      acknowledgements: safe.acknowledgements,
    },
    null,
    2,
  );
}
