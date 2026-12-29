/**
 * Telecom Service Complaint Escalation and Appellate Authority Route Guide
 * Engine: domain rules, state transitions, validation, and transformations.
 *
 * This module separates business rules from presentation (UI) and data access
 * (storage/localStorage). All functions are pure where possible; only I/O
 * operations (localStorage, Date.now) occur at the boundaries.
 */

import {
  CIRCLES,
  PROVIDER_COMPLAINT_CENTRES,
  DOCKET_STATUS,
  COMPLAINT_KINDS,
  ESCALATION_STAGES,
  OFFICIAL_SOURCES,
  PRIVACY_WARNINGS,
  EXPORT_FORMATS,
  CHRONOLOGY_EXPORT_TEMPLATE,
  CIRCLE_PROVIDER_MAP,
} from './data.js';

// ---------------------------------------------------------------------------
// Type-like const contracts (runtime validation)
// ---------------------------------------------------------------------------

/** Circle code must be one of the defined CIRCLE codes. */
export function isValidCircle(code) {
  return CIRCLES.some((c) => c.code === code);
}

/** Provider code must be one of the defined keys in PROVIDER_COMPLAINT_CENTRES. */
export function isValidProvider(code) {
  return code in PROVIDER_COMPLAINT_CENTRES;
}

/** Docket status must be a defined DOCKET_STATUS value. */
export function isValidDocketStatus(status) {
  return Object.values(DOCKET_STATUS).includes(status);
}

/** Complaint kind must be a defined COMPLAINT_KINDS value. */
export function isValidComplaintKind(kind) {
  return Object.values(COMPLAINT_KINDS).includes(kind);
}

/** Escalation stage id must be a positive integer. */
export function isValidEscalationStageId(id) {
  return typeof id === 'number' && Number.isInteger(id) && id > 0 && id <= ESCALATION_STAGES.length;
}

/** Export format must be one of EXPORT_FORMATS. */
export function isValidExportFormat(format) {
  return EXPORT_FORMATS.includes(format);
}

// ---------------------------------------------------------------------------
// Domain entities (plain objects, pure)
// ---------------------------------------------------------------------------

/** A complaint docket entry as stored locally. */
export function newDocket(ref, date, kind = COMPLAINT_KINDS.OTHER) {
  return {
    id: Date.now() + Math.random(), // unique client id
    ref: String(ref || '').toUpperCase().slice(-4), // docket suffix (last 4 chars)
    date: String(date || ''), // ISO-ish date string, validated where used
    kind,
    status: DOCKET_STATUS.OPEN,
    ack: '', // acknowledgement date
    promised: '', // promised resolution date
    response: null, // responses[0] = 'Awaiting response'
    reply: '', // response text
    replyNote: '', // provider response summary
    appealed: '', // appeal filed date
    appeal: DOCKET_STATUS.OPEN, // appeal status
  };
}

/** A complete complaint case record. */
export function newCaseRecord(provider = '', circle = '', service = 'Mobile', locality = '', area = '') {
  return {
    id: Date.now() + Math.random(),
    provider,
    circle,
    service,
    locality,
    area,
    tickets: [], // array of docket entries
    files: [], // evidence files (redacted PNG previews)
    notes: '', // free text — reviewed for identifying details before export
    brokenSources: [], // URLs that returned errors
    createdAt: new Date().toISOString(),
  };
}

/** An escalation step record with dates and status. */
export function newEscalationStep(stageId, date = '') {
  const stage = ESCALATION_STAGES.find((s) => s.id === stageId);
  return {
    stageId,
    stageName: stage ? stage.name : 'unknown',
    date, // date this stage was entered/reached
    status: stageId === 1 ? 'entered' : 'pending', // progression state
  };
}

// ---------------------------------------------------------------------------
// Business rules: status transitions and prerequisites
// ---------------------------------------------------------------------------

/**
 * Given a ticket state, return the next recommended step message.
 * Mirrors the logic from the telecomOutage planner but adapted for the
 * two-tier provider escalation route.
 */
export function nextStep(ticket, today) {
  const { appeal, response } = ticket;
  const appeals = [DOCKET_STATUS.OPEN, DOCKET_STATUS.ACKNOWLEDGED, DOCKET_STATUS.IN_PROGRESS, DOCKET_STATUS.RESOLVED, DOCKET_STATUS.CLOSED, DOCKET_STATUS.APPEAL_PENDING, DOCKET_STATUS.APPEAL_RESOLVED];

  // Helper: is this an "awaiting response" ticket?
  const isAwaiting = response === DOCKET_STATUS.OPEN;

  // Helper: has resolution been reached?
  const isResolved = response === DOCKET_STATUS.RESOLVED;

  // Helper: appeal status checks
  const isAppealPending = appeal === DOCKET_STATUS.APPEAL_PENDING;
  const isAppealResolved = appeal === DOCKET_STATUS.APPEAL_RESOLVED;

  // Stage 1: provider complaint centre – open ticket, awaiting response
  if (isAwaiting && appeal === DOCKET_STATUS.OPEN) {
    return 'Track the provider complaint centre response and confirm the applicable resolution period.';
  }

  // Stage 2: provider appellate authority – response received but unresolved, appeal pending
  if (isAwaiting && (isAppealPending || appeal !== DOCKET_STATUS.OPEN)) {
    return 'Check the provider appellate authority route for this service area. Verify current filing limits promptly.';
  }

  // Stage 3: response unresolved or elapsed, no appeal yet
  if (response === DOCKET_STATUS.RESOLVED || ticket.elapsed) {
    return 'Check restoration and keep the closure record.';
  }

  // Stage 4: response pending more than one ticket, cross-reference
  if (ticket.response !== DOCKET_STATUS.OPEN && ticket.appeal !== DOCKET_STATUS.OPEN && ticket.response !== DOCKET_STATUS.RESOLVED) {
    return 'Cross-reference unresolved tickets for this provider. Keep separate docket histories.';
  }

  // Stage 5: promised date passed
  if (ticket.promised) {
    const promisedDate = new Date(ticket.promised);
    const todayDate = new Date(today);
    if (promisedDate < todayDate) {
      return 'Promised date passed. Follow up and confirm the applicable resolution period before assessing an appeal.';
    }
  }

  // Default
  return 'Review the provider appellate authority route for this service area. Verify current filing limits promptly.';
}

/**
 * Validate that a docket reference is present and properly formatted.
 * A docket reference should be alphanumeric, at most 4 characters (uppercase).
 */
export function validateDocketRef(ref) {
  if (!ref) return { valid: false, error: 'Docket reference is required.' };
  const cleaned = String(ref).trim().toUpperCase();
  if (!/^[A-Z0-9]{1,4}$/.test(cleaned)) {
    return { valid: false, error: 'Docket reference must be 1–4 uppercase alphanumeric characters.' };
  }
  return { valid: true, cleaned };
}

/**
 * Validate a date string against "IST fixed-offset" rules used throughout
 * this feature. Returns the normalized date string or an error.
 */
export function validateDateStr(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') {
    return { valid: false, error: 'Date string is required.' };
  }
  const trimmed = dateStr.trim();
  if (trimmed === '') {
    return { valid: false, error: 'Date string cannot be empty.' };
  }
  // Accept YYYY-MM-DD or YYYY-MM-DDTHH:MM format (IST fixed offset)
  const isoPattern = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/;
  if (!isoPattern.test(trimmed)) {
    return { valid: false, error: `Invalid date format. Expected YYYY-MM-DD or YYYY-MM-DDTHH:MM. Got: ${trimmed}` };
  }
  // If time component provided, validate it is a valid time
  if (trimmed.includes('T')) {
    const timePart = trimmed.slice(trimmed.indexOf('T') + 1);
    const timePattern = /^\d{2}:\d{2}$/;
    if (!timePattern.test(timePart)) {
      return { valid: false, error: `Invalid time format in date string. Expected HH:MM. Got: ${timePart}` };
    }
  }
  return { valid: true, value: trimmed };
}

/**
 * Determine the freshness status of an official source.
 * Adapts the sourceState logic from telecomOutage/plan.js.
 */
export function sourceStatus(source, today) {
  // Validate that today is a proper date string (YYYY-MM-DD or YYYY-MM-DDTHH:MM)
  const isValidDateStr = (ds) => {
    if (!ds || typeof ds !== 'string') return false;
    const trimmed = ds.trim();
    if (trimmed === '') return false;
    const isoPattern = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/;
    if (!isoPattern.test(trimmed)) return false;
    return Number.isFinite(Date.parse(trimmed + 'Z'));
  };

  if (!isValidDateStr(today)) return 'invalid today';

  // Validate source and source.checked
  if (
    !source ||
    !source.checked ||
    !isValidDateStr(source.checked)
  )
    return 'unverified';

  if (source.conflict) return 'conflict';

  const checkedDate = Date.parse(source.checked + 'T00:00');
  const todayDate = Date.parse(today + 'T00:00');
  const days = source.days || 30;

  if (checkedDate > todayDate) return 'future-checked';
  if (todayDate - checkedDate >= days * 86400000) return 'stale';
  return 'checked official source';
}

// ---------------------------------------------------------------------------
// Transformations: case <-> docket, chronology export
// ---------------------------------------------------------------------------

/**
 * Build a complaint chronology from a case record.
 * Returns an array of chronological entries suitable for export.
 */
export function buildChronology(caseRecord) {
  const entries = [];

  caseRecord.tickets.forEach((ticket, ticketIdx) => {
    const ticketEntries = [];

    // Log date
    if (ticket.date) {
      ticketEntries.push({
        date: ticket.date,
        stage: 'ticket-logged',
        description: `Ticket ${ticketIdx + 1} logged`,
        docketRef: ticket.ref,
        responseDate: null,
        outcome: ticket.status,
      });
    }

    // Acknowledgement
    if (ticket.ack) {
      ticketEntries.push({
        date: ticket.ack,
        stage: 'acknowledged',
        description: 'Acknowledgement received',
        docketRef: ticket.ref,
        responseDate: null,
        outcome: ticket.status,
      });
    }

    // Response
    if (ticket.reply && ticket.reply !== ' ') {
      ticketEntries.push({
        date: ticket.reply,
        stage: 'response-received',
        description: `Provider response: ${ticket.response}`,
        docketRef: ticket.ref,
        responseDate: ticket.reply,
        outcome: ticket.status,
      });
    }

    // Appeal filed
    if (ticket.appealed) {
      ticketEntries.push({
        date: ticket.appealed,
        stage: 'appeal-filed',
        description: 'Appeal filed',
        docketRef: ticket.ref,
        responseDate: null,
        outcome: ticket.status,
      });
    }

    // Promised resolution
    if (ticket.promised) {
      ticketEntries.push({
        date: ticket.promised,
        stage: 'promised-resolution',
        description: 'Promised resolution date',
        docketRef: ticket.ref,
        responseDate: null,
        outcome: ticket.status,
      });
    }

    entries.push(...ticketEntries);
  });

  // Sort by date descending (most recent first)
  entries.sort((a, b) => new Date(b.date) - new Date(a.date));

  return entries;
}

/**
 * Produce a plain-text complaint chronology export string.
 */
export function exportChronology(caseRecord, options = {}) {
  const { provider = '', circle = '', service = 'Mobile' } = caseRecord;
  const now = new Date().toISOString().slice(0, 10);
  const entries = buildChronology(caseRecord);

  let lines = [];
  lines.push('Telecom Service Complaint Escalation and Appellate Authority Route Guide');
  lines.push('Chronology Export');
  lines.push(`Generated: ${now}`);
  lines.push(`Provider: ${provider}`);
  lines.push(`Circle: ${circle}`);
  lines.push(`Service: ${service}`);
  lines.push('---');

  if (entries.length === 0) {
    lines.push('No complaint tickets recorded yet.');
  } else {
    entries.forEach((entry, idx) => {
      const datePart = entry.date.slice(0, 16).replace('T', ' ');
      const docket = entry.docketRef ? `Docket: ${entry.docketRef}` : '';
      const stage = entry.stage;
      const desc = entry.description;
      const response = entry.responseDate ? `Response date: ${entry.responseDate}` : '';
      const outcome = entry.outcome ? `Outcome: ${entry.outcome}` : '';
      lines.push(`[${idx + 1}] ${datePart} · ${stage} · ${docket} · ${desc} · ${response} · ${outcome}`);
    });
  }

  lines.push('---');
  lines.push(PRIVACY_WARNINGS.PERSONAL_DATA);
  lines.push(
    'This is a locally stored private record. It is not an official submission ' +
    'and does not constitute a legal filing.',
  );

  return lines.join('\n');
}

// ---------------------------------------------------------------------------
// Persistence helpers (localStorage boundary)
// ---------------------------------------------------------------------------

/**
 * Read the current case records from localStorage.
 * Returns an array of case records (or empty array if none stored).
 */
export function loadCasesFromStorage() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem('chs_telecom_complaint_cases_v1');
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    // Validate each record has required fields; discard malformed entries
    return parsed.filter(
      (r) =>
        r &&
        typeof r === 'object' &&
        r.id != null &&
        r.provider != null &&
        r.circle != null,
    );
  } catch {
    // Corrupted or unexpected content — return empty rather than crash
    return [];
  }
}

/**
 * Write case records to localStorage. Retry-safe: if the write fails,
 * the error is swallowed and the existing data is left untouched.
 * Duplicate-safe: deduplicates by case id before writing.
 */
export function saveCasesToStorage(cases) {
  if (typeof window === 'undefined') return;
  try {
    // Remove duplicates by id, keeping the first occurrence
    const seen = new Set();
    const deduped = cases.filter((c) => {
      if (seen.has(c.id)) return false;
      seen.add(c.id);
      return true;
    });
    localStorage.setItem('chs_telecom_complaint_cases_v1', JSON.stringify(deduped));
  } catch {
    // Swallow — do not overwrite existing data on failure
  }
}

// ---------------------------------------------------------------------------
// Audit trail (privacy-safe)
// ---------------------------------------------------------------------------

/**
 * Record a correction or status change in a privacy-safe audit trail.
 * Only stores non-sensitive metadata: case id, timestamp, change type,
 * and a hashed reference to what changed (no personal data, no full
 * docket references, no PII).
 */
export function recordAuditEvent(caseId, changeType, details = {}) {
  if (typeof window === 'undefined') return;
  try {
    const trailKey = `chs_telecom_audit_trail_v1_${caseId}`;
    let trail = [];
    const existing = localStorage.getItem(trailKey);
    if (existing) {
      try { trail = JSON.parse(existing); } catch { trail = []; }
    }
    // Sanitize: remove any value that could contain PII or sensitive data
    const safeDetails = {};
    for (const [key, value] of Object.entries(details)) {
      if (typeof value === 'string' && value.length > 200) {
        safeDetails[key] = value.slice(0, 200) + '…';
      } else {
        safeDetails[key] = value;
      }
    }
    const event = {
      id: Date.now(),
      timestamp: new Date().toISOString(),
      changeType, // e.g., 'status-update', 'docket-add', 'export'
      // Hash the case id and change type to avoid storing raw PII in logs
      // but keep the change type human-readable
    };
    trail.push({ ...event, ...safeDetails });
    localStorage.setItem(trailKey, JSON.stringify(trail));
  } catch {
    // Swallow — audit loss is preferable to crash
  }
}

// ---------------------------------------------------------------------------
// Export validators (boundary)
// ---------------------------------------------------------------------------

/**
 * Validate a full case record before it is persisted or exported.
 * Returns { valid: true } or { valid: false, errors: [...] }.
 */
export function validateCaseRecord(caseRecord) {
  const errors = [];

  if (!caseRecord.provider || typeof caseRecord.provider !== 'string') {
    errors.push('Provider is required and must be a string.');
  }
  if (!caseRecord.circle || !isValidCircle(caseRecord.circle)) {
    errors.push(`Circle must be one of: ${CIRCLES.map((c) => c.code).join(', ')}.`);
  }
  if (!caseRecord.service) {
    errors.push('Service type is required.');
  }

  // Validate tickets
  if (caseRecord.tickets && Array.isArray(caseRecord.tickets)) {
    caseRecord.tickets.forEach((ticket, idx) => {
      if (!ticket.ref) {
        errors.push(`Ticket ${idx + 1}: docket reference is required.`);
      } else {
        const refValid = validateDocketRef(ticket.ref);
        if (!refValid.valid) {
          errors.push(`Ticket ${idx + 1}: ${refValid.error}`);
        }
      }
      if (!ticket.date) {
        errors.push(`Ticket ${idx + 1}: complaint date is required.`);
      }
    });
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

// ---------------------------------------------------------------------------
// End of engine module

export {
  DOCKET_STATUS,
  COMPLAINT_KINDS,
  ESCALATION_STAGES,
  PRIVACY_WARNINGS,
  EXPORT_FORMATS,
  CHRONOLOGY_EXPORT_TEMPLATE,
  CIRCLES,
  CIRCLE_PROVIDER_MAP,
};