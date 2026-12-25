/**
 * Privacy-by-default, consent-gated local checklist progress storage and sanitized JSON
 * draft export/import for Issue #4904: Public Apprenticeship Employer Compliance and
 * Training Quality Evidence Explorer.
 *
 * - Default mode is memory-only (nothing persisted unless explicit device-local consent is given).
 * - When local consent is enabled, writes strictly through `safeStorageWrite` under allowlisted
 *   key `chs_apprenticeship_compliance_explorer_v1`.
 * - Rejects OTPs, passwords, Aadhaar, PAN, bank/IFSC, phone, email, and compliance certification prompts.
 * - Restoring a draft against a changed official opportunity revision resets checklist ticks
 *   so the applicant re-verifies updated terms before joining.
 */

import { safeStorageWrite } from '../../services/sensitiveStorageGuardService.js';
import { sanitizePlainText } from '../../utils/safeContent.js';
import {
  EXPLORER_SCHEMA_VERSION,
  JOURNEY_STAGES,
  PROGRESS_STATUSES,
  detectComplianceCertificationPrompt,
  scanSensitiveAndAccusatoryInput,
} from './apprenticeshipExplorerModel.js';

export const APPRENTICESHIP_EXPLORER_STORAGE_KEY = 'chs_apprenticeship_compliance_explorer_v1';

export function createInitialProgress(opportunity = null) {
  return {
    schemaVersion: EXPLORER_SCHEMA_VERSION,
    consentGranted: false,
    opportunityId: opportunity?.id || '',
    opportunityRevision: opportunity?.revision || 1,
    citedNoticeId: opportunity?.citedNoticeId || '',
    jurisdictionLabel: opportunity?.jurisdictionLabel || '',
    stage: 'verify_public_registration',
    status: 'not_started',
    completedChecklistIds: [],
    notes: '',
    updatedAt: '',
  };
}

function getStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function sanitizeProgress(raw, fallbackOpportunity = null) {
  const base = createInitialProgress(fallbackOpportunity);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
  const completedChecklistIds = Array.isArray(raw.completedChecklistIds)
    ? raw.completedChecklistIds.filter((id) => typeof id === 'string' && id.length <= 80).slice(0, 30)
    : [];
  return {
    schemaVersion: EXPLORER_SCHEMA_VERSION,
    consentGranted: raw.consentGranted === true,
    opportunityId: sanitizePlainText(String(raw.opportunityId || base.opportunityId), { max: 120, multiline: false }),
    opportunityRevision:
      Number.isInteger(raw.opportunityRevision) && raw.opportunityRevision > 0 ? raw.opportunityRevision : 1,
    citedNoticeId: sanitizePlainText(String(raw.citedNoticeId || base.citedNoticeId), { max: 120, multiline: false }),
    jurisdictionLabel: sanitizePlainText(String(raw.jurisdictionLabel || base.jurisdictionLabel), {
      max: 160,
      multiline: false,
    }),
    stage: JOURNEY_STAGES.includes(raw.stage) ? raw.stage : 'verify_public_registration',
    status: PROGRESS_STATUSES.includes(raw.status) ? raw.status : 'not_started',
    completedChecklistIds,
    notes: sanitizePlainText(String(raw.notes || ''), { max: 800, multiline: true }),
    updatedAt: sanitizePlainText(String(raw.updatedAt || ''), { max: 40, multiline: false }),
  };
}

export function readApprenticeshipExplorerProgress(storage = getStorage()) {
  if (!storage) return createInitialProgress();
  const raw = storage.getItem(APPRENTICESHIP_EXPLORER_STORAGE_KEY);
  if (!raw) return createInitialProgress();
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('Saved local apprenticeship explorer progress is corrupted.');
  }
  return sanitizeProgress(parsed);
}

export function saveApprenticeshipExplorerProgress(entry, storage = getStorage()) {
  if (!storage) throw new Error('Browser storage is unavailable.');
  const sensitive = scanSensitiveAndAccusatoryInput(entry, { allowAccusationCheck: false });
  if (!sensitive.safe) throw new Error(sensitive.message);
  const certPrompt = detectComplianceCertificationPrompt(entry);
  if (certPrompt.refused) throw new Error(certPrompt.notice);

  const sanitized = {
    ...sanitizeProgress(entry),
    updatedAt: new Date().toISOString(),
  };

  if (!sanitized.consentGranted) {
    storage.removeItem(APPRENTICESHIP_EXPLORER_STORAGE_KEY);
    return createInitialProgress();
  }

  const ok = safeStorageWrite(APPRENTICESHIP_EXPLORER_STORAGE_KEY, sanitized, storage);
  if (!ok) {
    throw new Error('Storage guard rejected saving progress. Remove any sensitive identifiers.');
  }
  return sanitized;
}

export function deleteApprenticeshipExplorerProgress(storage = getStorage()) {
  if (!storage) return;
  storage.removeItem(APPRENTICESHIP_EXPLORER_STORAGE_KEY);
}

export function exportApprenticeshipDraftJson(progress, opportunity = null) {
  const safe = sanitizeProgress(progress, opportunity);
  return JSON.stringify(
    {
      schemaVersion: EXPLORER_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      privacyNotice:
        'Sanitized local-only apprenticeship pre-joining draft. Does not certify employer compliance and contains zero OTPs, passwords, Aadhaar, PAN, bank/IFSC, or personal identifiers.',
      progress: {
        ...safe,
        consentGranted: false,
      },
    },
    null,
    2
  );
}

export function importApprenticeshipDraftJson(rawJson, currentOpportunity = null) {
  let parsed;
  try {
    parsed = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
  } catch {
    throw new Error('Invalid JSON draft file.');
  }
  if (!isObjectPayload(parsed) || !isObjectPayload(parsed.progress)) {
    throw new Error('Draft JSON is missing a valid progress block.');
  }
  const sensitive = scanSensitiveAndAccusatoryInput(parsed.progress, { allowAccusationCheck: false });
  if (!sensitive.safe) {
    throw new Error(sensitive.message);
  }
  const certPrompt = detectComplianceCertificationPrompt(parsed.progress);
  if (certPrompt.refused) {
    throw new Error(certPrompt.notice);
  }

  const next = sanitizeProgress(parsed.progress, currentOpportunity);
  const sourceChanged = Boolean(
    currentOpportunity &&
      ((next.opportunityId && next.opportunityId !== currentOpportunity.id) ||
        next.opportunityRevision !== currentOpportunity.revision ||
        (next.citedNoticeId && next.citedNoticeId !== currentOpportunity.citedNoticeId))
  );

  return {
    progress: sourceChanged
      ? {
          ...next,
          opportunityId: currentOpportunity.id,
          opportunityRevision: currentOpportunity.revision,
          citedNoticeId: currentOpportunity.citedNoticeId,
          jurisdictionLabel: currentOpportunity.jurisdictionLabel || next.jurisdictionLabel,
          completedChecklistIds: [],
          status: 'in_progress',
        }
      : next,
    sourceChanged,
  };
}

function isObjectPayload(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}
