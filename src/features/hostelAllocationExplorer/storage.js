/**
 * SSR-safe localStorage persistence for a user's private application milestones,
 * status-clarification checklist selections, and low-bandwidth preference (#5510).
 *
 * Strictly device-local:
 * - Never transmits applicant milestones anywhere.
 * - Redacts sensitive PII before persisting.
 * - Never stores other applicants' data.
 */

import { assertNoRankOrSelectionPrediction } from './models.js';
import { assertNoOtherApplicantDetails, redactSensitiveText } from './privacy.js';

export const STORAGE_KEY = 'civicbridge_hostel_allocation_explorer_v1';

export function createEmptyLocalState() {
  return {
    version: 1,
    milestones: [],
    clarificationChecklist: {},
    lowBandwidthMode: false,
    updatedAt: null,
  };
}

function getStorage() {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage || null;
  } catch {
    return null;
  }
}

export function sanitizeMilestoneRecord(entry) {
  const { sanitized: cleanHostel } = redactSensitiveText(String(entry?.hostelId || '').slice(0, 80));
  const { sanitized: cleanLabel } = redactSensitiveText(String(entry?.customLabel || '').slice(0, 120));
  const { sanitized: cleanNote } = redactSensitiveText(String(entry?.note || '').slice(0, 360));
  const { sanitized: cleanDocStatus } = redactSensitiveText(
    String(entry?.documentReadinessNote || '').slice(0, 180)
  );
  return {
    id: String(entry?.id || `ms-${Date.now()}`).slice(0, 64),
    hostelId: cleanHostel,
    academicYear: String(entry?.academicYear || '').slice(0, 12),
    stageId: String(entry?.stageId || 'not_started').slice(0, 48),
    recordedDate: String(entry?.recordedDate || '').slice(0, 20),
    customLabel: cleanLabel,
    documentReadinessNote: cleanDocStatus,
    note: cleanNote,
  };
}

export function loadLocalState() {
  const storage = getStorage();
  if (!storage) return createEmptyLocalState();
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyLocalState();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return createEmptyLocalState();
    return {
      version: 1,
      milestones: Array.isArray(parsed.milestones)
        ? parsed.milestones.map(sanitizeMilestoneRecord)
        : [],
      clarificationChecklist:
        parsed.clarificationChecklist && typeof parsed.clarificationChecklist === 'object'
          ? parsed.clarificationChecklist
          : {},
      lowBandwidthMode: Boolean(parsed.lowBandwidthMode),
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
    };
  } catch {
    return createEmptyLocalState();
  }
}

export function saveLocalState(state) {
  const sanitizedMilestones = Array.isArray(state?.milestones)
    ? state.milestones.map(sanitizeMilestoneRecord)
    : [];

  const payload = {
    version: 1,
    milestones: sanitizedMilestones,
    clarificationChecklist:
      state?.clarificationChecklist && typeof state.clarificationChecklist === 'object'
        ? state.clarificationChecklist
        : {},
    lowBandwidthMode: Boolean(state?.lowBandwidthMode),
    updatedAt: new Date().toISOString(),
  };

  assertNoOtherApplicantDetails(payload, 'localState');
  assertNoRankOrSelectionPrediction(payload, 'localState');

  const storage = getStorage();
  if (!storage) return { saved: false, state: payload };
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return { saved: true, state: payload };
  } catch {
    return { saved: false, state: payload };
  }
}

export function clearLocalState() {
  const storage = getStorage();
  if (!storage) return { cleared: false };
  try {
    storage.removeItem(STORAGE_KEY);
    return { cleared: true };
  } catch {
    return { cleared: false };
  }
}
