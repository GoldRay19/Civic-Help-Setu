import { RECORD_TIERS, JURISDICTIONS, validDate, todayUtc } from './catalog.js';

export const STORAGE_KEY = 'chs_food_inspection_tracker_v1';
export const MAX_IMPORT_BYTES = 32 * 1024;
export const SCHEMA_VERSION = 1;

export const OBSERVATION_CATEGORIES = [
  'Notice accessibility issue',
  'Signage or licence display check needed',
  'Hygiene condition observation (unverified)',
  'Packaging or label query (unverified)',
  'Portal availability issue',
];

export const CHECKLIST_STATUSES = [
  'Preparing Enquiry',
  'Ready to Submit on Official Portal',
  'Submitted Externally — Awaiting Response',
  'Official Response Recorded',
  'Follow-Up Needed',
];

export const DOC_STATES = ['pending', 'gathered', 'not_applicable'];

const SENSITIVE_PATTERNS = [
  { key: 'password', label: 'password or passcode', regex: /\b(password|passcode|pwd)\s*[:=]\s*\S+/i },
  { key: 'otp', label: 'OTP or verification code', regex: /\b(otp|one[- ]time[- ]pass(?:word|code)?|pin)\s*[:=]?\s*\d{4,8}\b/i },
  { key: 'aadhaar', label: '12-digit identity number (Aadhaar-like)', regex: /\b\d{4}[-\s]?\d{4}[-\s]?\d{4}\b/ },
  { key: 'pan', label: 'PAN-like identity number', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/i },
  { key: 'card', label: 'payment card-like number', regex: /\b(?:\d{4}[-\s]?){3}\d{4}\b/ },
  { key: 'email', label: 'email address', regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i },
  { key: 'phone', label: 'mobile phone number', regex: /\b(?:\+?91[-\s]?)?[6-9]\d{9}\b/ },
];

export function detectSensitiveInput(text) {
  if (typeof text !== 'string' || !text.trim()) {
    return [];
  }
  const findings = [];
  for (const rule of SENSITIVE_PATTERNS) {
    if (rule.regex.test(text)) {
      findings.push({ key: rule.key, label: rule.label });
    }
  }
  return findings;
}

export function sanitizePlainText(text, maxLength = 400) {
  if (typeof text !== 'string') return '';
  let out = '';
  for (let i = 0; i < text.length && out.length < maxLength; i += 1) {
    const code = text.charCodeAt(i);
    if ((code >= 0 && code <= 8) || code === 11 || code === 12 || (code >= 14 && code <= 31) || code === 127) {
      continue;
    }
    out += text[i];
  }
  return out.trim().slice(0, maxLength);
}

export function createEmptyTrackerState(sourceId = 'in-food-safety-connect', now = new Date().toISOString()) {
  const safeDate = validDate(now.slice(0, 10)) ? now.slice(0, 10) : todayUtc();
  return {
    schemaVersion: SCHEMA_VERSION,
    recordTier: RECORD_TIERS.PRIVATE_NOTE,
    selectedSourceId: sourceId,
    jurisdiction: 'IN',
    enquiryTitle: '',
    noticeReference: '',
    acknowledgementRef: '',
    status: CHECKLIST_STATUSES[0],
    documentChecklist: {},
    completedMilestones: [],
    followUpActions: [],
    privateNotes: '',
    statusHistory: [
      {
        id: 'init-1',
        at: now,
        date: safeDate,
        status: CHECKLIST_STATUSES[0],
        note: 'Private local checklist initialized. Nothing is sent to any server.',
        recordTier: RECORD_TIERS.PRIVATE_NOTE,
      },
    ],
    communityObservations: [],
  };
}

export function addStatusHistoryEntry(state, nextStatus, note = '', now = new Date().toISOString()) {
  if (!CHECKLIST_STATUSES.includes(nextStatus)) {
    throw new Error('Invalid checklist status');
  }
  const cleanNote = sanitizePlainText(note, 280);
  const entry = {
    id: `hist-${Date.now()}-${state.statusHistory.length + 1}`,
    at: now,
    date: validDate(now.slice(0, 10)) ? now.slice(0, 10) : todayUtc(),
    status: nextStatus,
    note: cleanNote || `Status updated to "${nextStatus}".`,
    recordTier: RECORD_TIERS.PRIVATE_NOTE,
  };
  return {
    ...state,
    status: nextStatus,
    statusHistory: [...state.statusHistory, entry],
  };
}

export function toggleMilestone(state, milestoneId) {
  if (typeof milestoneId !== 'string' || !milestoneId.trim()) return state;
  const exists = state.completedMilestones.includes(milestoneId);
  const next = exists
    ? state.completedMilestones.filter((id) => id !== milestoneId)
    : [...state.completedMilestones, milestoneId];
  return { ...state, completedMilestones: next };
}

export function setDocumentState(state, docId, nextDocState) {
  if (typeof docId !== 'string' || !DOC_STATES.includes(nextDocState)) return state;
  return {
    ...state,
    documentChecklist: {
      ...state.documentChecklist,
      [docId]: nextDocState,
    },
  };
}

export function addFollowUpAction(state, label, targetDate = '') {
  const cleanLabel = sanitizePlainText(label, 180);
  if (!cleanLabel) {
    throw new Error('Follow-up action description is required');
  }
  const sensitive = detectSensitiveInput(cleanLabel);
  if (sensitive.length > 0) {
    throw new Error(`Remove sensitive information (${sensitive.map((s) => s.label).join(', ')}) before saving.`);
  }
  const safeTargetDate = targetDate && validDate(targetDate) ? targetDate : null;
  const action = {
    id: `act-${Date.now()}-${state.followUpActions.length + 1}`,
    label: cleanLabel,
    targetDate: safeTargetDate,
    done: false,
    recordTier: RECORD_TIERS.PRIVATE_NOTE,
  };
  return {
    ...state,
    followUpActions: [...state.followUpActions, action],
  };
}

export function toggleFollowUpAction(state, actionId) {
  return {
    ...state,
    followUpActions: state.followUpActions.map((item) =>
      item.id === actionId ? { ...item, done: !item.done } : item,
    ),
  };
}

export function removeFollowUpAction(state, actionId) {
  return {
    ...state,
    followUpActions: state.followUpActions.filter((item) => item.id !== actionId),
  };
}

export function addCommunityObservation(state, payload, now = new Date().toISOString()) {
  const category = OBSERVATION_CATEGORIES.includes(payload?.category) ? payload.category : null;
  if (!category) {
    throw new Error('Choose a valid observation category');
  }
  const jurisdiction = Object.hasOwn(JURISDICTIONS, payload?.jurisdiction) ? payload.jurisdiction : 'IN';
  const summary = sanitizePlainText(payload?.summary || '', 280);
  if (summary.length < 8) {
    throw new Error('Provide a brief factual observation (at least 8 characters)');
  }
  const sensitive = detectSensitiveInput(summary);
  if (sensitive.length > 0) {
    throw new Error(
      `Public/community observations must not include ${sensitive.map((s) => s.label).join(', ')}.`,
    );
  }
  const observedDate = payload?.observedDate && validDate(payload.observedDate) ? payload.observedDate : null;
  const observation = {
    id: `obs-${Date.now()}-${state.communityObservations.length + 1}`,
    recordTier: RECORD_TIERS.COMMUNITY_OBSERVATION,
    verified: false,
    officialFinding: false,
    category,
    jurisdiction,
    observedDate,
    summary,
    recordedAt: now,
    disclaimer: 'Unverified community observation saved locally — NOT an official finding.',
  };
  return {
    ...state,
    communityObservations: [observation, ...state.communityObservations],
  };
}

export function getSensitiveWarningsForState(state) {
  const fields = [
    ['Enquiry title', state.enquiryTitle],
    ['Notice reference', state.noticeReference],
    ['Acknowledgement reference', state.acknowledgementRef],
    ['Private notes', state.privateNotes],
  ];
  const warnings = [];
  for (const [field, value] of fields) {
    const found = detectSensitiveInput(value);
    if (found.length > 0) {
      warnings.push({ field, items: found });
    }
  }
  return warnings;
}

export function buildExportJsonPayload(state, sourceRecord) {
  return {
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    disclaimer:
      'Private local checklist export. Not an official government record, notice, or submission receipt. Community observations are unverified and are not official findings.',
    officialSourceReference: sourceRecord
      ? {
          recordTier: RECORD_TIERS.OFFICIAL_PUBLIC,
          id: sourceRecord.id,
          title: sourceRecord.title,
          officialUrl: sourceRecord.officialUrl,
          jurisdiction: sourceRecord.jurisdiction,
          responsibleAuthority: sourceRecord.responsibleAuthority,
          publishedDate: sourceRecord.publishedDate,
          effectiveDate: sourceRecord.effectiveDate,
          lastVerifiedDate: sourceRecord.lastVerifiedDate,
          publishedStatus: sourceRecord.publishedStatus,
        }
      : null,
    privateWorkspace: {
      recordTier: RECORD_TIERS.PRIVATE_NOTE,
      selectedSourceId: state.selectedSourceId,
      jurisdiction: state.jurisdiction,
      enquiryTitle: sanitizePlainText(state.enquiryTitle, 160),
      noticeReference: sanitizePlainText(state.noticeReference, 80),
      acknowledgementRef: sanitizePlainText(state.acknowledgementRef, 80),
      status: state.status,
      documentChecklist: state.documentChecklist,
      completedMilestones: state.completedMilestones,
      followUpActions: state.followUpActions,
      privateNotes: sanitizePlainText(state.privateNotes, 2000),
      statusHistory: state.statusHistory,
    },
    communityObservations: state.communityObservations.map((obs) => ({
      ...obs,
      recordTier: RECORD_TIERS.COMMUNITY_OBSERVATION,
      verified: false,
      officialFinding: false,
    })),
  };
}

export function buildExportMarkdown(state, sourceRecord) {
  const lines = [
    '# Food Safety Inspection Notice & Compliance Response Checklist',
    '',
    '> **Disclaimer:** Private local preparation checklist. Not an official government record, submission receipt, legal advice, or official finding. Do not store passwords, OTPs, or full identity numbers in exported files.',
    '',
    '## 1. Official Public Source Reference (Authoritative)',
  ];

  if (sourceRecord) {
    lines.push(
      `- **Title:** ${sourceRecord.title}`,
      `- **Official URL:** ${sourceRecord.officialUrl}`,
      `- **Jurisdiction:** ${JURISDICTIONS[sourceRecord.jurisdiction] || sourceRecord.jurisdiction}`,
      `- **Responsible Authority:** ${sourceRecord.responsibleAuthority}`,
      `- **Published Status:** ${sourceRecord.publishedStatus}`,
      `- **Publication Date:** ${sourceRecord.publishedDate || 'Not published / verify on source'}`,
      `- **Last Verified Date:** ${sourceRecord.lastVerifiedDate || 'Unknown'}`,
    );
  } else {
    lines.push('- No official source selected.');
  }

  lines.push(
    '',
    '## 2. Private Checklist & Response Tracker (Local Only)',
    `- **Enquiry Title:** ${state.enquiryTitle || '—'}`,
    `- **Current Stage / Status:** ${state.status}`,
    `- **Notice Reference:** ${state.noticeReference || '—'}`,
    `- **Acknowledgement Reference:** ${state.acknowledgementRef || '—'}`,
    '',
    '### Document Dependencies',
  );

  const deps = sourceRecord?.documentDependencies || [];
  if (deps.length === 0) {
    lines.push('- No document dependencies listed.');
  } else {
    for (const dep of deps) {
      const current = state.documentChecklist[dep.id] || 'pending';
      const box = current === 'gathered' ? '[x]' : current === 'not_applicable' ? '[-]' : '[ ]';
      lines.push(`- ${box} ${dep.label} (${current})`);
    }
  }

  lines.push('', '### Process Milestones');
  for (const ms of sourceRecord?.milestones || []) {
    const done = state.completedMilestones.includes(ms.id);
    lines.push(`- ${done ? '[x]' : '[ ]'} Stage ${ms.stage}: ${ms.label}`);
  }

  lines.push('', '### Follow-Up Actions');
  if (state.followUpActions.length === 0) {
    lines.push('- No custom follow-up actions added.');
  } else {
    for (const act of state.followUpActions) {
      lines.push(`- ${act.done ? '[x]' : '[ ]'} ${act.label}${act.targetDate ? ` (Target: ${act.targetDate})` : ''}`);
    }
  }

  lines.push('', '### Status History');
  for (const entry of state.statusHistory) {
    lines.push(`- **${entry.date}** — ${entry.status}: ${entry.note}`);
  }

  if (state.privateNotes) {
    lines.push('', '### Private User Notes (Local Only)', state.privateNotes);
  }

  lines.push('', '## 3. Community Observations (Unverified — NOT Official Findings)');
  if (state.communityObservations.length === 0) {
    lines.push('- No local unverified community observations recorded.');
  } else {
    for (const obs of state.communityObservations) {
      lines.push(
        `- **[UNVERIFIED]** (${obs.category}, ${JURISDICTIONS[obs.jurisdiction] || obs.jurisdiction}${obs.observedDate ? `, ${obs.observedDate}` : ''}): ${obs.summary}`,
      );
    }
  }

  return lines.join('\n');
}

export function validateAndRestoreImport(rawText, allowedSourceIds) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    throw new Error('Import file is empty.');
  }
  const byteSize = new TextEncoder().encode(rawText).length;
  if (byteSize > MAX_IMPORT_BYTES) {
    throw new Error(`Import file exceeds the ${MAX_IMPORT_BYTES / 1024} KiB privacy limit.`);
  }
  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Import file is not valid JSON.');
  }
  if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== SCHEMA_VERSION) {
    throw new Error('Unsupported checklist schema version.');
  }
  const ws = parsed.privateWorkspace;
  if (!ws || typeof ws !== 'object') {
    throw new Error('Missing privateWorkspace payload in import file.');
  }

  const selectedSourceId =
    typeof ws.selectedSourceId === 'string' && allowedSourceIds.includes(ws.selectedSourceId)
      ? ws.selectedSourceId
      : allowedSourceIds[0];

  const base = createEmptyTrackerState(selectedSourceId);
  const restored = {
    ...base,
    selectedSourceId,
    jurisdiction: Object.hasOwn(JURISDICTIONS, ws.jurisdiction) ? ws.jurisdiction : 'IN',
    enquiryTitle: sanitizePlainText(ws.enquiryTitle || '', 160),
    noticeReference: sanitizePlainText(ws.noticeReference || '', 80),
    acknowledgementRef: sanitizePlainText(ws.acknowledgementRef || '', 80),
    status: CHECKLIST_STATUSES.includes(ws.status) ? ws.status : CHECKLIST_STATUSES[0],
    documentChecklist:
      ws.documentChecklist && typeof ws.documentChecklist === 'object'
        ? Object.fromEntries(
            Object.entries(ws.documentChecklist).filter(
              ([k, v]) => typeof k === 'string' && k.length <= 64 && DOC_STATES.includes(v),
            ),
          )
        : {},
    completedMilestones: Array.isArray(ws.completedMilestones)
      ? ws.completedMilestones.filter((id) => typeof id === 'string' && id.length <= 64)
      : [],
    followUpActions: Array.isArray(ws.followUpActions)
      ? ws.followUpActions
          .slice(0, 50)
          .filter((item) => item && typeof item.label === 'string' && item.label.trim())
          .map((item, idx) => ({
            id: `restored-act-${idx + 1}`,
            label: sanitizePlainText(item.label, 180),
            targetDate: item.targetDate && validDate(item.targetDate) ? item.targetDate : null,
            done: Boolean(item.done),
            recordTier: RECORD_TIERS.PRIVATE_NOTE,
          }))
      : [],
    privateNotes: sanitizePlainText(ws.privateNotes || '', 2000),
    statusHistory: Array.isArray(ws.statusHistory) && ws.statusHistory.length > 0
      ? ws.statusHistory
          .slice(0, 100)
          .filter((entry) => entry && CHECKLIST_STATUSES.includes(entry.status))
          .map((entry, idx) => ({
            id: `restored-hist-${idx + 1}`,
            at: typeof entry.at === 'string' ? entry.at : new Date().toISOString(),
            date: validDate(entry.date) ? entry.date : todayUtc(),
            status: entry.status,
            note: sanitizePlainText(entry.note || '', 280),
            recordTier: RECORD_TIERS.PRIVATE_NOTE,
          }))
      : base.statusHistory,
    communityObservations: Array.isArray(parsed.communityObservations)
      ? parsed.communityObservations
          .slice(0, 50)
          .filter((obs) => obs && OBSERVATION_CATEGORIES.includes(obs.category) && typeof obs.summary === 'string')
          .map((obs, idx) => ({
            id: `restored-obs-${idx + 1}`,
            recordTier: RECORD_TIERS.COMMUNITY_OBSERVATION,
            // Never trust imported verification or officialFinding flags
            verified: false,
            officialFinding: false,
            category: obs.category,
            jurisdiction: Object.hasOwn(JURISDICTIONS, obs.jurisdiction) ? obs.jurisdiction : 'IN',
            observedDate: obs.observedDate && validDate(obs.observedDate) ? obs.observedDate : null,
            summary: sanitizePlainText(obs.summary, 280),
            recordedAt: typeof obs.recordedAt === 'string' ? obs.recordedAt : new Date().toISOString(),
            disclaimer: 'Unverified community observation saved locally — NOT an official finding.',
          }))
      : [],
  };

  if (getSensitiveWarningsForState(restored).length > 0) {
    throw new Error('Import contains sensitive fields (passwords, OTPs, or identity numbers) and was blocked.');
  }
  return restored;
}
