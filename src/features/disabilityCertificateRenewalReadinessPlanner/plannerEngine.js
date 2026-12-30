/**
 * Deterministic logic, freshness evaluation, non-guaranteed date window prompt,
 * privacy-safe storage helpers, and segregated exports for the Disability
 * Certificate Renewal and Document Readiness Planner (#7859).
 */

import {
  APPOINTMENT_CHECKLIST,
  JURISDICTIONS,
  LAST_VERIFIED_SNAPSHOT,
  OFFICIAL_SOURCES,
  PATHWAYS,
  RECORD_ITEMS,
  SAFEGUARD_DISCLAIMERS,
  STALE_AFTER_DAYS,
} from './data.js';
import { detectSensitiveContent, redactSensitiveContent, safeHref } from './guards.js';

export const STORAGE_KEY = 'chs:disability-cert-renewal-readiness:v1';
const DAY_MS = 24 * 60 * 60 * 1000;

export const FRESHNESS_META = {
  verified: {
    status: 'verified',
    label: 'Verified snapshot',
    glyph: '[OK]',
    description: 'Official URL checked within the last 180 days; still confirm current rules before acting.',
  },
  outdated: {
    status: 'outdated',
    label: 'Outdated (>180 days)',
    glyph: '[!]',
    description: 'Last verification date is older than 180 days. Re-check directly on the official portal.',
  },
  conflicting: {
    status: 'conflicting',
    label: 'Conflicting notices',
    glyph: '[?]',
    description: 'Local notices may conflict with central guidance. Confirm directly with the issuing authority.',
  },
  unavailable: {
    status: 'unavailable',
    label: 'Unavailable',
    glyph: '[X]',
    description: 'Jurisdiction-specific detail is unavailable in this snapshot. No local details are invented.',
  },
  unverified: {
    status: 'unverified',
    label: 'Unverified',
    glyph: '[~]',
    description: 'No current verification date is recorded. Confirm directly with the competent office.',
  },
};

const ALLOWED_STATUSES = new Set(['ready', 'missing', 'needs-correction']);

export function normalizeText(value) {
  return String(value ?? '').normalize('NFKC').trim().toLocaleLowerCase();
}

export function parseIsoDate(dateStr) {
  if (typeof dateStr !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr.trim())) {
    return null;
  }
  const [y, m, d] = dateStr.trim().split('-').map(Number);
  const utc = Date.UTC(y, m - 1, d);
  const check = new Date(utc);
  if (
    check.getUTCFullYear() !== y
    || check.getUTCMonth() !== m - 1
    || check.getUTCDate() !== d
  ) {
    return null;
  }
  return utc;
}

export function evaluateSourceFreshness(
  source,
  asOfDate = LAST_VERIFIED_SNAPSHOT,
  maxAgeDays = STALE_AFTER_DAYS,
) {
  if (!source || !safeHref(source.url)) {
    return { ...FRESHNESS_META.unverified, ageDays: null };
  }
  if (source.status === 'unavailable') {
    return { ...FRESHNESS_META.unavailable, ageDays: null };
  }
  if (source.status === 'conflicting') {
    return { ...FRESHNESS_META.conflicting, ageDays: null };
  }
  if (source.status === 'unverified') {
    return { ...FRESHNESS_META.unverified, ageDays: null };
  }
  const verifiedMs = parseIsoDate(source.lastVerifiedAt);
  const referenceMs = parseIsoDate(asOfDate) ?? Date.now();
  if (verifiedMs === null || verifiedMs > referenceMs) {
    return { ...FRESHNESS_META.unverified, ageDays: null };
  }
  const ageDays = Math.floor((referenceMs - verifiedMs) / DAY_MS);
  if (source.status === 'outdated' || ageDays > maxAgeDays) {
    return { ...FRESHNESS_META.outdated, ageDays };
  }
  return { ...FRESHNESS_META.verified, ageDays };
}

export function getPathway(pathwayId) {
  return PATHWAYS.find((item) => item.id === pathwayId) || PATHWAYS[0];
}

export function getJurisdiction(jurisdictionId) {
  return JURISDICTIONS.find((item) => item.id === jurisdictionId) || JURISDICTIONS[0];
}

export function getRecordsForPathway(pathwayId) {
  const pathway = getPathway(pathwayId);
  return RECORD_ITEMS.filter((item) => item.pathways.includes(pathway.id));
}

export function getChannelsForJurisdiction(
  jurisdictionId,
  asOfDate = LAST_VERIFIED_SNAPSHOT,
) {
  const jurisdiction = getJurisdiction(jurisdictionId);
  const national = OFFICIAL_SOURCES.filter((src) => src.jurisdictionId === 'IN-NATIONAL');
  const localSources = [];
  if (jurisdiction.stateSourceId) {
    const matched = OFFICIAL_SOURCES.find((src) => src.id === jurisdiction.stateSourceId);
    if (matched) localSources.push(matched);
  }
  if (jurisdiction.id !== 'IN-OTHER') {
    const districtRoster = OFFICIAL_SOURCES.find((src) => src.id === 'src-district-camp-roster');
    if (districtRoster) localSources.push(districtRoster);
  }
  return [...national, ...localSources].map((src) => ({
    ...src,
    href: safeHref(src.url),
    freshness: evaluateSourceFreshness(src, asOfDate),
  }));
}

export function filterList(items, query = '', getFields = () => []) {
  const term = normalizeText(query);
  if (!term) return items;
  return items.filter((item) =>
    getFields(item).some((field) => normalizeText(field).includes(term)),
  );
}

export function computeReadiness(records, appointmentItems, recordStatuses = {}, appointmentChecked = []) {
  const totalRecords = records.length;
  const requiredRecords = records.filter((item) => item.requirement === 'required');
  const readyRecords = records.filter((item) => recordStatuses[item.id] === 'ready').length;
  const needsCorrectionRecords = records.filter(
    (item) => recordStatuses[item.id] === 'needs-correction',
  ).length;
  const missingRecords = records.filter((item) => recordStatuses[item.id] === 'missing').length;
  const requiredReady = requiredRecords.filter(
    (item) => recordStatuses[item.id] === 'ready',
  ).length;

  const checkedSet = new Set(appointmentChecked);
  const totalAppointment = appointmentItems.length;
  const doneAppointment = appointmentItems.filter((item) => checkedSet.has(item.id)).length;

  const totalSteps = totalRecords + totalAppointment;
  const doneSteps = readyRecords + doneAppointment;

  return {
    totalRecords,
    readyRecords,
    missingRecords,
    needsCorrectionRecords,
    requiredTotal: requiredRecords.length,
    requiredReady,
    totalAppointment,
    doneAppointment,
    percent: totalSteps > 0 ? Math.round((doneSteps / totalSteps) * 100) : 0,
  };
}

/**
 * Computes a purely informational calendar prompt for the DEPwD 9-month advance
 * renewal window. Never predicts eligibility, validity, or renewal approval.
 */
export function evaluateRenewalWindow(expiryDateStr, asOfDate = LAST_VERIFIED_SNAPSHOT) {
  const trimmed = String(expiryDateStr ?? '').trim();
  if (!trimmed) {
    return {
      state: 'empty',
      message: 'Optional: enter a temporary certificate expiry date (YYYY-MM-DD) to see a non-guaranteed calendar prompt. Do not enter your certificate number.',
    };
  }
  const expiryMs = parseIsoDate(trimmed);
  if (expiryMs === null) {
    return {
      state: 'invalid',
      message: 'Enter a valid calendar date in YYYY-MM-DD format.',
    };
  }
  const todayMs = parseIsoDate(asOfDate) ?? Date.now();
  const daysRemaining = Math.ceil((expiryMs - todayMs) / DAY_MS);

  const windowStartDate = new Date(expiryMs);
  windowStartDate.setUTCMonth(windowStartDate.getUTCMonth() - 9);
  const windowStartIso = windowStartDate.toISOString().slice(0, 10);

  if (daysRemaining < 0) {
    return {
      state: 'expired',
      daysRemaining,
      windowStartIso,
      message: `The entered date passed ${Math.abs(daysRemaining)} day(s) ago. Check the Swavlamban portal and your issuing Medical Board for renewal or reassessment steps. This is a calendar calculation only, not a status decision.`,
    };
  }
  if (todayMs >= windowStartDate.getTime()) {
    return {
      state: 'in-window',
      daysRemaining,
      windowStartIso,
      message: `The entered date is ${daysRemaining} day(s) away (within 9 months, since ${windowStartIso}). Under DEPwD SOPs, temporary certificate renewals can typically be initiated up to 9 months ahead — confirm on Swavlamban and with your Medical Board.`,
    };
  }
  return {
    state: 'early',
    daysRemaining,
    windowStartIso,
    message: `The entered date is ${daysRemaining} day(s) away. A 9-month advance prompt starts around ${windowStartIso}. Add a private reminder in your own calendar and verify current DEPwD SOPs before applying.`,
  };
}

export function createInitialDraft() {
  return {
    pathwayId: PATHWAYS[0].id,
    jurisdictionId: JURISDICTIONS[0].id,
    recordStatuses: {},
    appointmentChecked: [],
    notes: '',
    expiryDate: '',
  };
}

export function sanitizeDraft(raw) {
  const base = createInitialDraft();
  if (!raw || typeof raw !== 'object') return base;

  const pathwayId = PATHWAYS.some((p) => p.id === raw.pathwayId)
    ? raw.pathwayId
    : base.pathwayId;
  const jurisdictionId = JURISDICTIONS.some((j) => j.id === raw.jurisdictionId)
    ? raw.jurisdictionId
    : base.jurisdictionId;

  const recordStatuses = {};
  if (raw.recordStatuses && typeof raw.recordStatuses === 'object' && !Array.isArray(raw.recordStatuses)) {
    const validIds = new Set(RECORD_ITEMS.map((item) => item.id));
    for (const [key, val] of Object.entries(raw.recordStatuses)) {
      if (validIds.has(key) && ALLOWED_STATUSES.has(val)) {
        recordStatuses[key] = val;
      }
    }
  }

  const validApptIds = new Set(APPOINTMENT_CHECKLIST.map((item) => item.id));
  const appointmentChecked = Array.isArray(raw.appointmentChecked)
    ? [...new Set(raw.appointmentChecked.filter((id) => validApptIds.has(id)))]
    : [];

  const rawNotes = typeof raw.notes === 'string' ? raw.notes.slice(0, 1200) : '';
  const notes = redactSensitiveContent(rawNotes);

  const expiryDate = typeof raw.expiryDate === 'string' && parseIsoDate(raw.expiryDate) !== null
    ? raw.expiryDate.trim()
    : '';

  return {
    pathwayId,
    jurisdictionId,
    recordStatuses,
    appointmentChecked,
    notes,
    expiryDate,
  };
}

export function loadDraft(storage, key = STORAGE_KEY) {
  if (!storage || typeof storage.getItem !== 'function') {
    return { draft: createInitialDraft(), restored: false, error: null };
  }
  try {
    const raw = storage.getItem(key);
    if (!raw) return { draft: createInitialDraft(), restored: false, error: null };
    const parsed = JSON.parse(raw);
    return { draft: sanitizeDraft(parsed), restored: true, error: null };
  } catch {
    return {
      draft: createInitialDraft(),
      restored: false,
      error: 'Saved browser draft could not be read and was reset safely.',
    };
  }
}

export function saveDraft(storage, draft, key = STORAGE_KEY) {
  if (!storage || typeof storage.setItem !== 'function') {
    return { saved: false, error: 'Browser storage is unavailable. Keep session-only notes or download your plan.' };
  }
  try {
    const sanitized = sanitizeDraft(draft);
    storage.setItem(key, JSON.stringify(sanitized));
    return { saved: true, error: null };
  } catch {
    return { saved: false, error: 'Could not save to browser storage (quota or privacy mode). Download your plan instead.' };
  }
}

export function clearDraft(storage, key = STORAGE_KEY) {
  if (!storage || typeof storage.removeItem !== 'function') return false;
  try {
    storage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

export function buildExportData(draft, asOfDate = LAST_VERIFIED_SNAPSHOT) {
  const pathway = getPathway(draft.pathwayId);
  const jurisdiction = getJurisdiction(draft.jurisdictionId);
  const records = getRecordsForPathway(pathway.id);
  const channels = getChannelsForJurisdiction(jurisdiction.id, asOfDate);
  const readiness = computeReadiness(
    records,
    APPOINTMENT_CHECKLIST,
    draft.recordStatuses,
    draft.appointmentChecked,
  );
  const noteWarnings = detectSensitiveContent(draft.notes);
  const safeNotes = redactSensitiveContent(draft.notes);

  return {
    schemaVersion: '1.0.0',
    tool: 'Disability Certificate Renewal and Document Readiness Planner (#7859)',
    generatedOn: asOfDate,
    disclaimers: SAFEGUARD_DISCLAIMERS,
    officialSourceReferences: channels.map((ch) => ({
      title: ch.title,
      authority: ch.authority,
      jurisdiction: ch.jurisdictionLabel,
      url: ch.href,
      lastVerifiedAt: ch.lastVerifiedAt,
      freshnessStatus: ch.freshness.status,
      freshnessLabel: ch.freshness.label,
    })),
    localChecklistSelections: {
      pathway: pathway.label,
      jurisdiction: jurisdiction.label,
      readiness,
      records: records.map((rec) => ({
        label: rec.label,
        requirement: rec.requirement,
        status: draft.recordStatuses[rec.id] || 'not-checked',
      })),
      appointmentItemsCompleted: APPOINTMENT_CHECKLIST.filter((item) =>
        draft.appointmentChecked.includes(item.id),
      ).map((item) => item.label),
      notes: safeNotes,
      sensitiveContentRedacted: noteWarnings.length > 0,
    },
  };
}

export function buildExportText(draft, asOfDate = LAST_VERIFIED_SNAPSHOT) {
  const data = buildExportData(draft, asOfDate);
  const { localChecklistSelections: local, officialSourceReferences: sources } = data;
  const lines = [
    data.tool,
    '='.repeat(data.tool.length),
    `Snapshot date: ${data.generatedOn}`,
    '',
    'SAFEGUARDS',
    `- ${SAFEGUARD_DISCLAIMERS.notMedicalDetermination}`,
    `- ${SAFEGUARD_DISCLAIMERS.notOfficialPortal}`,
    '',
    'PLAN SUMMARY (LOCAL SELECTIONS — NOT AN OFFICIAL RECORD)',
    `Pathway: ${local.pathway}`,
    `Jurisdiction: ${local.jurisdiction}`,
    `Required records marked ready: ${local.readiness.requiredReady}/${local.readiness.requiredTotal}`,
    `Appointment checks complete: ${local.readiness.doneAppointment}/${local.readiness.totalAppointment}`,
    '',
    'DOCUMENT CHECKLIST',
    ...local.records.map((r) => `- [${r.status}] (${r.requirement}) ${r.label}`),
    '',
    'APPOINTMENT PREP COMPLETED',
    ...(local.appointmentItemsCompleted.length
      ? local.appointmentItemsCompleted.map((item) => `- [done] ${item}`)
      : ['- None checked yet.']),
    '',
    'LOCAL NOTES (SENSITIVE DETAILS REDACTED)',
    local.notes || 'None recorded.',
    ...(local.sensitiveContentRedacted
      ? ['[Notice: Potential sensitive data was automatically redacted before export.]']
      : []),
    '',
    'OFFICIAL SOURCE REFERENCES',
    ...sources.map(
      (s) =>
        `- ${s.title} (${s.jurisdiction}) | ${s.freshnessLabel} | Last verified: ${s.lastVerifiedAt || 'Unverified'} | ${s.url || 'Unavailable'}`,
    ),
  ];
  return lines.join('\n');
}
