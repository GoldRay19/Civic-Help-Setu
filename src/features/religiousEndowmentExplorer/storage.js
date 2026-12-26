/**
 * SSR-safe device-local storage helpers for local query/objection drafts
 * and local editorial triage markers. No data leaves the browser.
 */

import { redactSensitiveText } from './privacy.js';

export const STORAGE_KEY = 'civicbridge_religious_endowment_explorer_v1';

const DEFAULT_STATE = Object.freeze({
  drafts: [],
  editorialChecks: {},
});

function hasStorage() {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

export function loadLocalState() {
  if (!hasStorage()) return { drafts: [], editorialChecks: {} };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { drafts: [], editorialChecks: {} };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { drafts: [], editorialChecks: {} };
    return {
      drafts: Array.isArray(parsed.drafts) ? parsed.drafts : [],
      editorialChecks:
        parsed.editorialChecks && typeof parsed.editorialChecks === 'object'
          ? parsed.editorialChecks
          : {},
    };
  } catch {
    return { drafts: [], editorialChecks: {} };
  }
}

export function saveLocalState(state) {
  if (!hasStorage()) return false;
  try {
    const safeDrafts = (Array.isArray(state?.drafts) ? state.drafts : []).map((draft) => ({
      ...draft,
      topic: redactSensitiveText(draft.topic || ''),
      note: redactSensitiveText(draft.note || ''),
    }));
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        drafts: safeDrafts.slice(0, 25),
        editorialChecks:
          state?.editorialChecks && typeof state.editorialChecks === 'object'
            ? state.editorialChecks
            : {},
      })
    );
    return true;
  } catch {
    return false;
  }
}

export function createEmptyState() {
  return {
    drafts: [...DEFAULT_STATE.drafts],
    editorialChecks: { ...DEFAULT_STATE.editorialChecks },
  };
}
