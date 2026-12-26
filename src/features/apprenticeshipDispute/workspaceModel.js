import { inspectStringForPII } from '../../services/piiLeakageGuardService';
import { jurisdictions, isValidIsoDate, schemeTracks, todayIso } from './catalog';

export const MAX_PRIVATE_NOTE_LENGTH = 800;
export const MAX_IMPORT_BYTES = 16384;
export const MAX_HISTORY_EVENTS = 60;

export const processStages = [
  'Contract check',
  'Attendance reconciliation',
  'Notice & rules review',
  'Written establishment follow-up',
  'Competent authority grievance',
  'Escalation / appeal check',
];

export const milestoneStatuses = [
  'Not started',
  'In preparation',
  'Requested in writing',
  'Acknowledgement noted',
  'Response recorded',
  'Needs follow-up',
];

export const allowedFieldOptions = {
  issueCategory: [
    'Delayed or unpaid stipend',
    'Short-paid or mismatched stipend amount',
    'DBT / portal payment status mismatch',
    'Contract detail discrepancy',
    'Amendment or early exit dispute',
    'Attendance approval hold',
  ],
  schemeTrack: schemeTracks,
  contractStatus: [
    'Registered — copy available',
    'Registered — copy pending download',
    'Draft / awaiting establishment approval',
    'Amendment or termination requested',
    'Unclear / needs verification',
  ],
  attendanceStatus: [
    'Approved for affected month(s)',
    'Pending approval',
    'Marked lower than observed',
    'Correction requested in writing',
    'Not visible / unavailable',
  ],
  stipendStatus: [
    'Not credited',
    'Partially credited',
    'Marked paid — not received',
    'Amount differs from contract',
    'DBT share pending — employer share status unclear',
    'No reason provided',
  ],
};

export const documentCategories = [
  'Registered apprenticeship contract copy (non-public reference)',
  'Stipend clause & training period excerpt',
  'Approved attendance or leave record',
  'Month-wise stipend summary (no bank numbers)',
  'Written reconciliation request sent to establishment',
  'Establishment written reply or hold reason',
  'Portal ticket / grievance acknowledgement',
  'Relevant notice or amendment order copy',
];

export const blankDraft = {
  version: 1,
  issueCategory: allowedFieldOptions.issueCategory[0],
  schemeTrack: schemeTracks[0],
  contractStatus: allowedFieldOptions.contractStatus[0],
  attendanceStatus: allowedFieldOptions.attendanceStatus[0],
  stipendStatus: allowedFieldOptions.stipendStatus[0],
  disputeStartDate: '',
  noticeDate: '',
  lastFollowUpDate: '',
  documents: [],
  privateNote:
    'Summary for personal preparation only: please confirm the month-wise stipend calculation, attendance status, and applicable rule.',
  statusHistory: [],
};

const SENSITIVE_TERM_PATTERN =
  /\b(?:otp|one[- ]time[- ]pass(?:word)?|password|passcode|pin|cvv|mpin|aadhaar|adhaar|pan\s*(?:no|number|card)?|ifsc|account\s*(?:no|number)|bank\s*a\/?c|upi)\b/i;

const IFSC_PATTERN = /\b[A-Z]{4}0[A-Z0-9]{6}\b/i;
const LONG_DIGIT_RUN_PATTERN = /\b(?:\d[\s-]?){6,}\b/;
const EMAIL_OR_UPI_PATTERN = /@/;

/**
 * Inspects user-entered text for sensitive identifiers, credentials, or contact leakage.
 * Never echoes the offending substring back to the UI.
 */
export function validatePrivateText(text, maxLength = MAX_PRIVATE_NOTE_LENGTH) {
  if (typeof text !== 'string') {
    return { clean: false, reasons: ['Text value must be plain text.'] };
  }

  const reasons = [];

  if (text.length > maxLength) {
    reasons.push(`Keep text under ${maxLength} characters.`);
  }
  if (SENSITIVE_TERM_PATTERN.test(text)) {
    reasons.push('Remove references to passwords, OTPs, PINs, Aadhaar, PAN, IFSC, UPI, or bank account numbers.');
  }
  if (IFSC_PATTERN.test(text)) {
    reasons.push('Remove bank IFSC codes before saving or printing.');
  }
  if (EMAIL_OR_UPI_PATTERN.test(text)) {
    reasons.push('Remove email addresses or UPI handles.');
  }
  if (LONG_DIGIT_RUN_PATTERN.test(text)) {
    reasons.push('Remove long digit sequences (account, phone, ID, or reference numbers).');
  }

  const piiResult = inspectStringForPII(text);
  if (!piiResult.clean) {
    reasons.push('Potential personal identifier or high-entropy secret detected.');
  }

  return {
    clean: reasons.length === 0,
    reasons: [...new Set(reasons)],
  };
}

export function sortHistoryEvents(events) {
  return [...events].sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      processStages.indexOf(a.stage) - processStages.indexOf(b.stage) ||
      milestoneStatuses.indexOf(a.status) - milestoneStatuses.indexOf(b.status) ||
      a.summary.localeCompare(b.summary, 'en'),
  );
}

export function validateHistoryEvent(event, referenceDay = todayIso()) {
  if (!event || typeof event !== 'object') {
    return 'Status history event is missing.';
  }
  const allowedKeys = ['date', 'stage', 'status', 'summary'];
  if (Object.keys(event).some((key) => !allowedKeys.includes(key))) {
    return 'Status history event contains unsupported fields.';
  }
  if (!isValidIsoDate(event.date) || event.date > referenceDay) {
    return 'Enter a valid non-future date for the status event.';
  }
  if (!processStages.includes(event.stage)) {
    return 'Select a valid process stage.';
  }
  if (!milestoneStatuses.includes(event.status)) {
    return 'Select a valid milestone status.';
  }
  if (typeof event.summary !== 'string' || event.summary.trim().length < 3) {
    return 'Enter a brief factual note (at least 3 characters) for the status event.';
  }
  const textCheck = validatePrivateText(event.summary, 200);
  if (!textCheck.clean) {
    return textCheck.reasons[0];
  }
  return '';
}

export function appendStatusEvent(history, newEvent, referenceDay = todayIso()) {
  if (!Array.isArray(history)) throw new Error('Status history must be a list.');
  if (history.length >= MAX_HISTORY_EVENTS) {
    throw new Error(`Keep up to ${MAX_HISTORY_EVENTS} status events in one draft.`);
  }
  const error = validateHistoryEvent(newEvent, referenceDay);
  if (error) throw new Error(error);

  const normalized = {
    date: newEvent.date,
    stage: newEvent.stage,
    status: newEvent.status,
    summary: newEvent.summary.trim(),
  };

  const duplicate = history.some(
    (item) =>
      item.date === normalized.date &&
      item.stage === normalized.stage &&
      item.status === normalized.status &&
      item.summary.toLowerCase() === normalized.summary.toLowerCase(),
  );
  if (duplicate) {
    throw new Error('This exact status event is already recorded.');
  }

  return sortHistoryEvents([...history, normalized]);
}

export function validateWorkspaceDraft(draft, referenceDay = todayIso()) {
  if (!draft || typeof draft !== 'object') return 'Invalid checklist draft.';
  if (draft.version !== 1) return 'Unsupported checklist version.';
  if (typeof draft.jurisdiction !== 'string' || !Object.hasOwn(jurisdictions, draft.jurisdiction)) {
    return 'Select a supported jurisdiction for this checklist.';
  }

  const allowedKeys = [...Object.keys(blankDraft), 'jurisdiction'];
  if (Object.keys(draft).some((key) => !allowedKeys.includes(key))) {
    return 'Checklist contains unsupported fields.';
  }

  for (const [key, choices] of Object.entries(allowedFieldOptions)) {
    if (!choices.includes(draft[key])) {
      return `Invalid value for ${key}.`;
    }
  }

  for (const dateField of ['disputeStartDate', 'noticeDate', 'lastFollowUpDate']) {
    const val = draft[dateField];
    if (val !== '' && (!isValidIsoDate(val) || val > referenceDay)) {
      return 'Check dates: invalid or future dates cannot be saved.';
    }
  }

  if (
    !Array.isArray(draft.documents) ||
    draft.documents.some((item) => !documentCategories.includes(item)) ||
    new Set(draft.documents).size !== draft.documents.length
  ) {
    return 'Document checklist contains invalid or duplicate entries.';
  }

  const noteCheck = validatePrivateText(draft.privateNote);
  if (!noteCheck.clean) {
    return noteCheck.reasons.join(' ');
  }

  if (!Array.isArray(draft.statusHistory) || draft.statusHistory.length > MAX_HISTORY_EVENTS) {
    return 'Status history is invalid or exceeds the limit.';
  }
  for (const event of draft.statusHistory) {
    const eventErr = validateHistoryEvent(event, referenceDay);
    if (eventErr) return `Status history: ${eventErr}`;
  }

  return '';
}

export function buildGuidanceChecks(draft) {
  const hints = [];

  if (!draft.disputeStartDate) {
    hints.push('Affected dispute start date is missing. Check your original contract and attendance records.');
  }
  if (draft.disputeStartDate && draft.lastFollowUpDate && draft.lastFollowUpDate < draft.disputeStartDate) {
    hints.push('Dates conflict: last follow-up date is earlier than the dispute start date.');
  }
  if (draft.noticeDate && draft.lastFollowUpDate && draft.lastFollowUpDate < draft.noticeDate) {
    hints.push('Dates check: notice date is later than your last follow-up date.');
  }
  if (
    draft.contractStatus === 'Registered — copy pending download' ||
    draft.contractStatus === 'Unclear / needs verification'
  ) {
    hints.push('Retrieve and verify the registered contract status from the official portal before asserting terms.');
  }
  if (
    draft.stipendStatus === 'Marked paid — not received' ||
    draft.stipendStatus === 'DBT share pending — employer share status unclear'
  ) {
    hints.push('Request written confirmation separating the establishment share and any DBT share status without sharing bank credentials publicly.');
  }
  if (
    draft.attendanceStatus === 'Pending approval' ||
    draft.attendanceStatus === 'Marked lower than observed'
  ) {
    hints.push('Reconcile attendance discrepancies in writing first, since stipend processing often depends on approved attendance.');
  }
  if (draft.issueCategory === 'Amendment or early exit dispute') {
    hints.push('Treat the registered contract as unchanged until written confirmation is recorded through the official portal or competent authority.');
  }
  if (draft.schemeTrack === 'NATS / Graduate & Diploma') {
    hints.push('Confirm your regional Board (BOAT / BOPT) via nats.education.gov.in rather than filing only on NAPS.');
  }
  if (!draft.documents.includes(documentCategories[0])) {
    hints.push('Document gap: keep a private copy of the registered contract before approaching the competent authority.');
  }

  hints.push(
    'Unverified resident observations do not establish entitlement, liability, fees, or deadlines. Confirm directly with the competent authority.',
  );

  return hints;
}

export function buildPrintableSummary(draft, officialCitations, referenceDay = todayIso()) {
  const hints = buildGuidanceChecks(draft);
  const historyLines = draft.statusHistory.length
    ? sortHistoryEvents(draft.statusHistory).map(
        (ev) => `- ${ev.date} | ${ev.stage} | ${ev.status} | ${ev.summary}`,
      )
    : ['- No status events recorded yet.'];

  return [
    `APPRENTICESHIP CONTRACT & STIPEND DISPUTE PREPARATION CHECKLIST (${referenceDay})`,
    `Jurisdiction: ${jurisdictions[draft.jurisdiction]} (${draft.jurisdiction})`,
    '',
    '=== OFFICIAL DISCLOSURES (read-only provenance) ===',
    ...(officialCitations.length ? officialCitations : ['No verified official sources loaded.']),
    '',
    '=== RESIDENT OBSERVATIONS (unverified user-entered facts) ===',
    `Issue category: ${draft.issueCategory}`,
    `Scheme track: ${draft.schemeTrack}`,
    `Contract status: ${draft.contractStatus}`,
    `Attendance status: ${draft.attendanceStatus}`,
    `Stipend status: ${draft.stipendStatus}`,
    `Dispute start date: ${draft.disputeStartDate || 'Not entered'}`,
    `Notice date: ${draft.noticeDate || 'Not entered'}`,
    `Last follow-up date: ${draft.lastFollowUpDate || 'Not entered'}`,
    '',
    '=== DOCUMENT CATEGORY CHECKLIST ===',
    ...documentCategories.map((item) => `${draft.documents.includes(item) ? '[x]' : '[ ]'} ${item}`),
    '',
    '=== STATUS HISTORY & FOLLOW-UP MILESTONES ===',
    ...historyLines,
    '',
    '=== PRIVATE NOTES (local only — keep confidential) ===',
    draft.privateNote || '(empty)',
    '',
    '=== PREPARATION FLAGS (unofficial guidance) ===',
    ...hints.map((hint) => `- ${hint}`),
    '',
    '=== COMPETENT AUTHORITY NOTICE ===',
    'Nothing was submitted, filed, or verified by Civic Help Setu.',
    'Direct all formal submissions, deadline checks, and decisions to the competent Apprenticeship Adviser, RDSDE, Board (BOAT/BOPT), or statutory grievance portal.',
  ].join('\n');
}

export function validateImportedDraft(rawJsonText, expectedJurisdiction, referenceDay = todayIso()) {
  if (typeof rawJsonText !== 'string' || rawJsonText.length > MAX_IMPORT_BYTES) {
    return { ok: false, error: 'File is too large or unreadable (max 16 KiB).' };
  }
  let parsed;
  try {
    parsed = JSON.parse(rawJsonText);
  } catch {
    return { ok: false, error: 'Invalid JSON checklist file.' };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Checklist file must contain a JSON object.' };
  }

  // Strip any untrusted references or approval flags from imported files.
  const sanitized = { ...parsed };
  delete sanitized.officialReferences;
  delete sanitized.references;
  delete sanitized.approved;
  delete sanitized.reviewed;

  if (sanitized.jurisdiction !== expectedJurisdiction) {
    return { ok: false, error: 'Imported checklist does not match the selected jurisdiction.' };
  }

  const error = validateWorkspaceDraft(sanitized, referenceDay);
  if (error) return { ok: false, error };

  return {
    ok: true,
    draft: {
      ...sanitized,
      statusHistory: sortHistoryEvents(sanitized.statusHistory),
    },
  };
}

export function exportChecklistFile(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}
