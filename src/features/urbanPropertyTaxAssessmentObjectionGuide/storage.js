import { sanitizeCaseRecordForStorage, redactSensitiveText } from './privacy.js';

export const STORAGE_KEY = 'chs_urban_property_tax_guide_v1';

let memoryFallback = null;

function getStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function createDefaultPersistedState() {
  return {
    version: 1,
    municipalityId: 'dl-mcd',
    applicantRole: 'owner',
    workflow: 'assessment_review',
    financialYear: '2026-27',
    language: 'en',
    propertyNickname: '',
    freeTextSummary: '',
    checkedEvidenceIds: [],
    payments: [],
    cases: [],
    rebatesReviewed: false,
  };
}

export function loadGuideState() {
  const fallback = createDefaultPersistedState();
  const storage = getStorage();
  let raw;
  try {
    raw = storage ? storage.getItem(STORAGE_KEY) : memoryFallback;
  } catch {
    raw = memoryFallback;
  }
  if (!raw) return { state: fallback, recoveredFromError: false };

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.version !== 1) {
      return { state: fallback, recoveredFromError: true };
    }
    const safePayments = Array.isArray(parsed.payments)
      ? parsed.payments.slice(0, 50).map((p) => ({
          id: String(p.id || ''),
          label: redactSensitiveText(p.label || '', { max: 100, multiline: false }),
          financialYear: String(p.financialYear || '').slice(0, 12),
          date: String(p.date || '').slice(0, 10),
          amount: p.amount ?? '',
          status: ['settled', 'pending', 'failed', 'reversed', 'unconfirmed'].includes(p.status)
            ? p.status
            : 'settled',
          note: redactSensitiveText(p.note || '', { max: 200, multiline: false }),
        }))
      : [];
    const safeCases = Array.isArray(parsed.cases)
      ? parsed.cases.slice(0, 30).map(sanitizeCaseRecordForStorage).filter(Boolean)
      : [];

    return {
      state: {
        ...fallback,
        municipalityId: typeof parsed.municipalityId === 'string' ? parsed.municipalityId : fallback.municipalityId,
        applicantRole: parsed.applicantRole === 'authorised_representative' ? 'authorised_representative' : 'owner',
        workflow: typeof parsed.workflow === 'string' ? parsed.workflow : fallback.workflow,
        financialYear: typeof parsed.financialYear === 'string' ? parsed.financialYear.slice(0, 12) : fallback.financialYear,
        language: parsed.language === 'hi' ? 'hi' : 'en',
        propertyNickname: redactSensitiveText(parsed.propertyNickname || '', { max: 120, multiline: false }),
        freeTextSummary: redactSensitiveText(parsed.freeTextSummary || '', { max: 1200, multiline: true }),
        checkedEvidenceIds: Array.isArray(parsed.checkedEvidenceIds)
          ? parsed.checkedEvidenceIds.filter((id) => typeof id === 'string').slice(0, 50)
          : [],
        payments: safePayments,
        cases: safeCases,
        rebatesReviewed: Boolean(parsed.rebatesReviewed),
      },
      recoveredFromError: false,
    };
  } catch {
    return { state: fallback, recoveredFromError: true };
  }
}

export function saveGuideState(state) {
  const sanitized = {
    version: 1,
    municipalityId: String(state.municipalityId || 'dl-mcd'),
    applicantRole: state.applicantRole === 'authorised_representative' ? 'authorised_representative' : 'owner',
    workflow: String(state.workflow || 'assessment_review'),
    financialYear: String(state.financialYear || '2026-27').slice(0, 12),
    language: state.language === 'hi' ? 'hi' : 'en',
    propertyNickname: redactSensitiveText(state.propertyNickname || '', { max: 120, multiline: false }),
    freeTextSummary: redactSensitiveText(state.freeTextSummary || '', { max: 1200, multiline: true }),
    checkedEvidenceIds: Array.isArray(state.checkedEvidenceIds)
      ? state.checkedEvidenceIds.filter((id) => typeof id === 'string').slice(0, 50)
      : [],
    payments: Array.isArray(state.payments)
      ? state.payments.slice(0, 50).map((p) => ({
          id: String(p.id || ''),
          label: redactSensitiveText(p.label || '', { max: 100, multiline: false }),
          financialYear: String(p.financialYear || '').slice(0, 12),
          date: String(p.date || '').slice(0, 10),
          amount: p.amount ?? '',
          status: p.status || 'settled',
          note: redactSensitiveText(p.note || '', { max: 200, multiline: false }),
        }))
      : [],
    cases: Array.isArray(state.cases)
      ? state.cases.slice(0, 30).map(sanitizeCaseRecordForStorage).filter(Boolean)
      : [],
    rebatesReviewed: Boolean(state.rebatesReviewed),
  };

  const serialized = JSON.stringify(sanitized);
  const storage = getStorage();
  try {
    if (storage) {
      storage.setItem(STORAGE_KEY, serialized);
    } else {
      memoryFallback = serialized;
    }
    return { saved: true, sanitized };
  } catch {
    memoryFallback = serialized;
    return { saved: false, sanitized };
  }
}

export function clearGuideState() {
  memoryFallback = null;
  const storage = getStorage();
  try {
    if (storage) storage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
