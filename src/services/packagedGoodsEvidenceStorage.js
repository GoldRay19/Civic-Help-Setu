/**
 * @file packagedGoodsEvidenceStorage.js
 * @description Consent-gated, leak-guarded browser storage adapter for the Legal Metrology
 * Packaged Goods Overcharge and Short-Weight Evidence Guide (#6123).
 *
 * - Key `chs_packaged_goods_evidence_v1` is registered in `STORAGE_INVENTORY_ALLOWLIST`.
 * - Every write passes through `inspectStorageWrite` AND strips sensitive inputs first.
 * - Handles unavailable, corrupt, and quota-exceeded storage gracefully without throwing.
 */

import { SCHEMA_VERSION } from '../data/packagedGoodsEvidenceData.js';
import { redactSensitiveInput } from './packagedGoodsEvidenceService.js';
import { inspectStorageWrite } from './sensitiveStorageGuardService.js';

export const PACKAGED_GOODS_STORAGE_KEY = 'chs_packaged_goods_evidence_v1';

function getDefaultStorage() {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage || null;
  } catch {
    return null;
  }
}

export function createEmptyDraftState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    consentGranted: false,
    savedAt: null,
    form: {
      productName: '',
      sellerName: '',
      channel: 'retail_physical',
      stateCode: 'MH',
      purchaseDate: '',
      printedMrp: '',
      quantityPurchased: '1',
      billedAmount: '',
      extraTaxOrFeeAdded: '0',
      netQuantityValue: '',
      netQuantityUnit: 'g',
      observedNetQuantity: '',
      printedUnitSalePrice: '',
      hasWhenPackedLegend: false,
      isImported: false,
      isFoodOrPerishable: false,
      isDpcoMedicine: false,
      isFastFoodForImmediateConsumption: false,
      notes: '',
    },
    checklistCompletedIds: [],
    chronology: [],
  };
}

function sanitizeDraftPayload(state = {}) {
  const empty = createEmptyDraftState();
  const form = state.form && typeof state.form === 'object' ? state.form : {};
  const chronology = Array.isArray(state.chronology) ? state.chronology : [];
  const checklistCompletedIds = Array.isArray(state.checklistCompletedIds)
    ? state.checklistCompletedIds.filter((id) => typeof id === 'string').slice(0, 50)
    : [];

  return {
    schemaVersion: SCHEMA_VERSION,
    consentGranted: Boolean(state.consentGranted),
    savedAt: new Date().toISOString(),
    form: {
      ...empty.form,
      ...form,
      productName: redactSensitiveInput(String(form.productName || ''), 120),
      sellerName: redactSensitiveInput(String(form.sellerName || ''), 120),
      notes: redactSensitiveInput(String(form.notes || ''), 500),
    },
    checklistCompletedIds,
    chronology: chronology.slice(0, 50).map((entry) => ({
      id: String(entry.id || ''),
      eventDate: String(entry.eventDate || ''),
      eventType: String(entry.eventType || 'observation'),
      summary: redactSensitiveInput(String(entry.summary || ''), 400),
      evidenceRef: entry.evidenceRef ? redactSensitiveInput(String(entry.evidenceRef), 120) : null,
      entryOrigin: entry.entryOrigin === 'official_record' ? 'official_record' : 'user_entered',
      officialReference: entry.officialReference
        ? redactSensitiveInput(String(entry.officialReference), 80)
        : null,
      createdAt: String(entry.createdAt || ''),
    })),
  };
}

export function loadPackagedGoodsDraft(storage = getDefaultStorage()) {
  if (!storage) {
    return { ok: true, state: null, unavailable: true };
  }
  try {
    const raw = storage.getItem(PACKAGED_GOODS_STORAGE_KEY);
    if (!raw) return { ok: true, state: null };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== SCHEMA_VERSION) {
      return {
        ok: false,
        state: null,
        error: 'Saved draft format is outdated or unreadable. You can clear it and start fresh.',
      };
    }
    return { ok: true, state: parsed };
  } catch {
    return {
      ok: false,
      state: null,
      error: 'Saved draft could not be recovered from browser storage.',
    };
  }
}

export function savePackagedGoodsDraft(state, storage = getDefaultStorage()) {
  if (!state || !state.consentGranted) {
    return {
      ok: false,
      reason: 'consent_required',
      error: 'Enable local draft saving consent before storing notes on this device.',
    };
  }
  if (!storage) {
    return {
      ok: false,
      reason: 'storage_unavailable',
      error: 'Browser storage is unavailable in this session.',
    };
  }

  const sanitized = sanitizeDraftPayload(state);
  const serialized = JSON.stringify(sanitized);
  const guardResult = inspectStorageWrite(PACKAGED_GOODS_STORAGE_KEY, serialized, 'localStorage');
  if (!guardResult.allowed) {
    return {
      ok: false,
      reason: 'blocked_by_guard',
      error: guardResult.reason || 'Draft write blocked by sensitive-storage protection.',
    };
  }

  try {
    storage.setItem(PACKAGED_GOODS_STORAGE_KEY, serialized);
    return { ok: true, state: sanitized };
  } catch {
    return {
      ok: false,
      reason: 'write_failed',
      error: 'Could not save draft locally (storage may be full or restricted).',
    };
  }
}

export function clearPackagedGoodsDraft(storage = getDefaultStorage()) {
  if (!storage) return { ok: false, error: 'Browser storage is unavailable.' };
  try {
    storage.removeItem(PACKAGED_GOODS_STORAGE_KEY);
    return { ok: true };
  } catch {
    return { ok: false, error: 'Could not clear saved draft.' };
  }
}
