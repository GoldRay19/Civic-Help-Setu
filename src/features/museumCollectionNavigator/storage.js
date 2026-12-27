import { redactSensitiveText } from './schemas.js';

export const STORAGE_KEY = 'civicbridge_museum_collection_navigator_v1';

const EMPTY_STATE = Object.freeze({
  acknowledgements: [],
  checkedItems: {},
  correctionReports: [],
  savedInstitutionIds: [],
});

function hasStorage() {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

export function sanitizeLocalState(raw) {
  if (!raw || typeof raw !== 'object') {
    return {
      acknowledgements: [],
      checkedItems: {},
      correctionReports: [],
      savedInstitutionIds: [],
    };
  }

  const acknowledgements = Array.isArray(raw.acknowledgements)
    ? raw.acknowledgements
        .filter((entry) => entry && typeof entry === 'object' && entry.id && entry.acknowledgementRef)
        .slice(0, 50)
        .map((entry) => ({
          ...entry,
          acknowledgementRef: redactSensitiveText(String(entry.acknowledgementRef), { max: 48 }),
          notes: redactSensitiveText(entry.notes || '', { max: 500 }),
          trackingBasis: 'user_entered_only',
        }))
    : [];

  const checkedItems =
    raw.checkedItems && typeof raw.checkedItems === 'object' && !Array.isArray(raw.checkedItems)
      ? Object.fromEntries(
          Object.entries(raw.checkedItems)
            .filter(([k, v]) => typeof k === 'string' && typeof v === 'boolean')
            .slice(0, 300)
        )
      : {};

  const correctionReports = Array.isArray(raw.correctionReports)
    ? raw.correctionReports
        .filter((entry) => entry && typeof entry === 'object' && entry.id && entry.institutionId)
        .slice(0, 30)
        .map((entry) => ({
          ...entry,
          catalogueItemId: redactSensitiveText(entry.catalogueItemId || '', { max: 120 }),
          observedText: redactSensitiveText(entry.observedText || '', { max: 600 }),
          proposedCorrection: redactSensitiveText(entry.proposedCorrection || '', { max: 600 }),
          sourceReference: redactSensitiveText(entry.sourceReference || '', { max: 400 }),
          reporterNote: redactSensitiveText(entry.reporterNote || '', { max: 300 }),
        }))
    : [];

  const savedInstitutionIds = Array.isArray(raw.savedInstitutionIds)
    ? [...new Set(raw.savedInstitutionIds.filter((id) => typeof id === 'string'))].slice(0, 20)
    : [];

  return { acknowledgements, checkedItems, correctionReports, savedInstitutionIds };
}

export function loadLocalState() {
  if (!hasStorage()) {
    return sanitizeLocalState(EMPTY_STATE);
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return sanitizeLocalState(EMPTY_STATE);
    return sanitizeLocalState(JSON.parse(raw));
  } catch {
    return sanitizeLocalState(EMPTY_STATE);
  }
}

export function saveLocalState(state) {
  const sanitized = sanitizeLocalState(state);
  if (!hasStorage()) return sanitized;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
  } catch {
    // Ignore storage quota or private-browsing write errors gracefully.
  }
  return sanitized;
}

export function clearLocalState() {
  if (!hasStorage()) return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore removal errors gracefully.
  }
}
