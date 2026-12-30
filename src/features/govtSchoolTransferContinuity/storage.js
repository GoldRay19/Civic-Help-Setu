/**
 * @file storage.js
 * @description Session-only default state and opt-in SSR-safe localStorage adapter
 * with corruption recovery and quota-error fallback (#6898).
 *
 * Only non-sensitive user selections, document checkboxes, and public-safe local
 * correction drafts are ever persisted — and ONLY when the user explicitly opts in.
 */

import { ALLOWED_CORRECTION_ISSUE_TYPES, redactSensitiveData } from './privacy.js';
import { isSafeOfficialUrl } from './schemas.js';

export const STORAGE_KEY = 'civicbridge_govt_school_transfer_continuity_v1';

const memoryFallback = new Map();

export function createEmptyWorkspaceState() {
  return {
    version: 1,
    persistOnDevice: false,
    workflowInput: {
      transferScope: 'inter_state',
      originState: 'Maharashtra',
      destinationState: 'Karnataka',
      schoolManagement: 'state_govt',
      localBodyType: 'municipal_corp',
      gradeStage: 'elementary_1_8',
      tcStatus: 'not_requested',
      boardTransition: 'inter_board_state_to_state',
      continuityFlags: [],
    },
    checkedDocIds: {},
    generalNote: '',
    correctionDrafts: [],
    updatedAt: null,
  };
}

function getStorageSafe() {
  if (typeof window === 'undefined') return null;
  try {
    if (!window.localStorage) return null;
    const probe = `${STORAGE_KEY}__probe`;
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    return null;
  }
}

function sanitizeCorrectionDraft(rawDraft) {
  if (!rawDraft || typeof rawDraft !== 'object' || rawDraft.visibility !== 'local_draft_only') {
    return null;
  }
  const issueType = ALLOWED_CORRECTION_ISSUE_TYPES.includes(rawDraft.issueType)
    ? rawDraft.issueType
    : null;
  if (!issueType) return null;

  let safeUrl = null;
  if (typeof rawDraft.suggestedReferenceUrl === 'string' && rawDraft.suggestedReferenceUrl.trim()) {
    const check = isSafeOfficialUrl(rawDraft.suggestedReferenceUrl);
    if (check.safe && check.isOfficialGovDomain) {
      safeUrl = check.normalizedUrl;
    }
  }

  return {
    draftId: typeof rawDraft.draftId === 'string' ? rawDraft.draftId.slice(0, 120) : 'draft-local',
    visibility: 'local_draft_only',
    published: false,
    publicSafe: true,
    issueType,
    sourceId: typeof rawDraft.sourceId === 'string' ? rawDraft.sourceId.slice(0, 80) : 'general-workflow',
    sourceTitle: typeof rawDraft.sourceTitle === 'string' ? redactSensitiveData(rawDraft.sourceTitle).slice(0, 200) : 'General workflow guidance',
    sourceVersion: typeof rawDraft.sourceVersion === 'string' ? rawDraft.sourceVersion.slice(0, 80) : 'Unversioned',
    applicableGeography:
      typeof rawDraft.applicableGeography === 'string'
        ? redactSensitiveData(rawDraft.applicableGeography).slice(0, 140)
        : '',
    summary:
      typeof rawDraft.summary === 'string'
        ? redactSensitiveData(rawDraft.summary).slice(0, 500)
        : '',
    suggestedReferenceUrl: safeUrl,
    reportedOn: typeof rawDraft.reportedOn === 'string' ? rawDraft.reportedOn.slice(0, 32) : '',
    warnings: Array.isArray(rawDraft.warnings)
      ? rawDraft.warnings.filter((w) => typeof w === 'string').slice(0, 10)
      : [],
    notice: typeof rawDraft.notice === 'string' ? rawDraft.notice.slice(0, 400) : '',
  };
}

function sanitizeLoadedState(parsed) {
  const base = createEmptyWorkspaceState();
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return null;
  }
  const rawInput =
    parsed.workflowInput && typeof parsed.workflowInput === 'object' && !Array.isArray(parsed.workflowInput)
      ? parsed.workflowInput
      : {};
  const rawChecks =
    parsed.checkedDocIds && typeof parsed.checkedDocIds === 'object' && !Array.isArray(parsed.checkedDocIds)
      ? parsed.checkedDocIds
      : {};
  const checkedDocIds = {};
  for (const [k, v] of Object.entries(rawChecks)) {
    if (typeof v === 'boolean' && k.length < 100) {
      checkedDocIds[k] = v;
    }
  }
  return {
    version: 1,
    persistOnDevice: Boolean(parsed.persistOnDevice),
    workflowInput: {
      ...base.workflowInput,
      transferScope: typeof rawInput.transferScope === 'string' ? rawInput.transferScope : base.workflowInput.transferScope,
      originState: typeof rawInput.originState === 'string' ? rawInput.originState : base.workflowInput.originState,
      destinationState: typeof rawInput.destinationState === 'string' ? rawInput.destinationState : base.workflowInput.destinationState,
      schoolManagement: typeof rawInput.schoolManagement === 'string' ? rawInput.schoolManagement : base.workflowInput.schoolManagement,
      localBodyType: typeof rawInput.localBodyType === 'string' ? rawInput.localBodyType : base.workflowInput.localBodyType,
      gradeStage: typeof rawInput.gradeStage === 'string' ? rawInput.gradeStage : base.workflowInput.gradeStage,
      tcStatus: typeof rawInput.tcStatus === 'string' ? rawInput.tcStatus : base.workflowInput.tcStatus,
      boardTransition: typeof rawInput.boardTransition === 'string' ? rawInput.boardTransition : base.workflowInput.boardTransition,
      continuityFlags: Array.isArray(rawInput.continuityFlags)
        ? rawInput.continuityFlags.filter((item) => typeof item === 'string').slice(0, 12)
        : [],
    },
    checkedDocIds,
    generalNote:
      typeof parsed.generalNote === 'string'
        ? redactSensitiveData(parsed.generalNote).slice(0, 600)
        : '',
    correctionDrafts: Array.isArray(parsed.correctionDrafts)
      ? parsed.correctionDrafts.map(sanitizeCorrectionDraft).filter(Boolean).slice(0, 20)
      : [],
    updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
  };
}

export function loadWorkspaceState() {
  const storage = getStorageSafe();
  if (!storage) {
    const mem = memoryFallback.get(STORAGE_KEY);
    return {
      state: mem || createEmptyWorkspaceState(),
      status: mem ? 'ok_memory' : 'empty',
      warning: null,
    };
  }

  let raw;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return {
      state: createEmptyWorkspaceState(),
      status: 'storage_unavailable',
      warning: 'Browser storage could not be read. Continuing in temporary session-only mode.',
    };
  }

  if (!raw) {
    return { state: createEmptyWorkspaceState(), status: 'empty', warning: null };
  }

  try {
    const parsed = JSON.parse(raw);
    const cleaned = sanitizeLoadedState(parsed);
    if (!cleaned) {
      storage.removeItem(STORAGE_KEY);
      return {
        state: createEmptyWorkspaceState(),
        status: 'recovered_corrupt',
        warning: 'Saved local draft had an unexpected format and was safely reset to defaults.',
      };
    }
    return { state: cleaned, status: 'ok', warning: null };
  } catch {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore cleanup failures in restricted browsing modes.
    }
    return {
      state: createEmptyWorkspaceState(),
      status: 'recovered_corrupt',
      warning: 'Saved local draft was corrupted and could not be parsed. It was safely cleared.',
    };
  }
}

export function saveWorkspaceState(state) {
  const payload = {
    ...createEmptyWorkspaceState(),
    ...state,
    version: 1,
    updatedAt: new Date().toISOString(),
  };

  if (!payload.persistOnDevice) {
    memoryFallback.set(STORAGE_KEY, payload);
    const storage = getStorageSafe();
    if (storage) {
      try {
        storage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore restricted-storage removal error.
      }
    }
    return { saved: true, mode: 'session_only', warning: null, state: payload };
  }

  const storage = getStorageSafe();
  if (!storage) {
    memoryFallback.set(STORAGE_KEY, payload);
    return {
      saved: false,
      mode: 'memory_fallback',
      warning: 'Local device storage is unavailable; keeping changes for this browser session only.',
      state: payload,
    };
  }

  try {
    const diskSafePayload = {
      ...payload,
      generalNote: redactSensitiveData(String(payload.generalNote || '')),
      correctionDrafts: Array.isArray(payload.correctionDrafts)
        ? payload.correctionDrafts.map(sanitizeCorrectionDraft).filter(Boolean).slice(0, 20)
        : [],
    };
    storage.setItem(STORAGE_KEY, JSON.stringify(diskSafePayload));
    memoryFallback.delete(STORAGE_KEY);
    return { saved: true, mode: 'local_storage', warning: null, state: payload };
  } catch {
    memoryFallback.set(STORAGE_KEY, payload);
    return {
      saved: false,
      mode: 'memory_fallback',
      warning: 'Could not write to local device storage (quota or privacy restriction). Kept in session memory only.',
      state: payload,
    };
  }
}

export function clearWorkspaceState() {
  memoryFallback.delete(STORAGE_KEY);
  const storage = getStorageSafe();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      return { cleared: false, warning: 'Session cleared in memory, but browser storage could not be cleared.' };
    }
  }
  return { cleared: true, warning: null };
}
