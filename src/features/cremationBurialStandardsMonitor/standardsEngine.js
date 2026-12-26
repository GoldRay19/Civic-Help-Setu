/**
 * @file standardsEngine.js
 * @description Pure domain engine for the District Public Cremation and Burial Facility
 * Service Standards Disclosure Monitor (#5455).
 *
 * Responsibilities:
 * - Official source validation (required metadata, HTTPS safety, official domain check, date checks)
 * - Staleness & conflict detection across active official sources
 * - Version comparison / diff generation
 * - Auditable workflow stage transitions with strict allowlist enforcement
 * - Accessible search and multi-facet filtering
 * - Separation enforcement between official disclosures, unverified observations, and private notes
 * - Correction / discrepancy reporting flow (never auto-mutates official disclosure fields)
 * - Redacted JSON, Markdown, and CSV exports for printable/shareable checklists
 */

import {
  ALLOWED_STAGE_TRANSITIONS,
  AUTHORITIES,
  CORRECTION_REPORT_TYPES,
  DEFAULT_CHECKLIST_ITEMS,
  DEFAULT_REFERENCE_DATE,
  DEFAULT_STALE_AFTER_DAYS,
  FACILITY_TYPES,
  JURISDICTIONS,
  MILESTONE_STATUSES,
  PROCESS_STAGES,
} from './catalog.js';
import { redactSensitiveText, scanSensitiveInput, validateOfficialUrl } from './privacy.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Parses an ISO YYYY-MM-DD date string strictly in UTC midnight.
 * @param {string} value
 * @returns {number | null}
 */
export function parseIsoDateUtc(value) {
  const str = String(value ?? '').trim();
  if (!ISO_DATE_RE.test(str)) return null;
  const [y, m, d] = str.split('-').map(Number);
  const ts = Date.UTC(y, m - 1, d);
  const dt = new Date(ts);
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return ts;
}

/**
 * Returns whole days from `fromIso` to `toIso`. Positive when `toIso` is later.
 * @param {string} fromIso
 * @param {string} toIso
 * @returns {number | null}
 */
export function daysBetweenIso(fromIso, toIso) {
  const start = parseIsoDateUtc(fromIso);
  const end = parseIsoDateUtc(toIso);
  if (start === null || end === null) return null;
  return Math.floor((end - start) / 86_400_000);
}

export function getJurisdictionById(id) {
  return JURISDICTIONS.find((item) => item.id === id) || null;
}

export function getAuthorityById(id) {
  return AUTHORITIES.find((item) => item.id === id) || null;
}

/**
 * Validates an official source record against required provenance fields and safety checks.
 * @param {object} source
 * @param {{ referenceDate?: string, staleAfterDays?: number }} options
 */
export function validateOfficialSource(
  source,
  {
    referenceDate = DEFAULT_REFERENCE_DATE,
    staleAfterDays = DEFAULT_STALE_AFTER_DAYS,
  } = {},
) {
  const issues = [];
  const warnings = [];

  if (!source || typeof source !== 'object') {
    return {
      isValid: false,
      isStale: true,
      ageDays: null,
      urlCheck: validateOfficialUrl(''),
      issues: ['Official source object is missing.'],
      warnings: [],
    };
  }

  if (!String(source.title ?? '').trim()) {
    issues.push('Official source title is required.');
  }
  if (!String(source.jurisdiction ?? '').trim()) {
    issues.push('Source jurisdiction is required.');
  }

  const urlCheck = validateOfficialUrl(source.url);
  if (!urlCheck.valid) {
    issues.push(urlCheck.reason);
  } else if (!urlCheck.isOfficialDomain) {
    warnings.push(urlCheck.reason);
  }

  const pubTs = parseIsoDateUtc(source.publicationDate);
  const effTs = parseIsoDateUtc(source.effectiveDate);
  const verTs = parseIsoDateUtc(source.lastVerifiedDate);
  const refTs = parseIsoDateUtc(referenceDate);

  if (pubTs === null) {
    issues.push('Valid publication date (YYYY-MM-DD) is required.');
  }
  if (effTs === null) {
    issues.push('Valid effective date (YYYY-MM-DD) is required.');
  }
  if (verTs === null) {
    issues.push('Valid last-verified date (YYYY-MM-DD) is required.');
  }

  if (pubTs !== null && refTs !== null && pubTs > refTs) {
    warnings.push('Publication date is in the future relative to the reference date.');
  }
  if (verTs !== null && refTs !== null && verTs > refTs) {
    issues.push('Last-verified date cannot be in the future.');
  }
  if (pubTs !== null && verTs !== null && verTs < pubTs) {
    warnings.push('Last-verified date is earlier than the publication date.');
  }

  const ageDays = daysBetweenIso(source.lastVerifiedDate, referenceDate);
  const isStale =
    verTs === null ||
    (typeof ageDays === 'number' && ageDays > staleAfterDays);

  if (isStale && verTs !== null && ageDays > staleAfterDays) {
    warnings.push(
      `Source last verified ${ageDays} days ago (exceeds ${staleAfterDays}-day freshness threshold).`,
    );
  }

  return {
    isValid: issues.length === 0,
    isStale,
    ageDays,
    urlCheck,
    issues,
    warnings,
  };
}

/**
 * Detects conflicting statements across active official sources attached to a disclosure record.
 * @param {object} record
 * @returns {{ hasConflict: boolean, reasons: string[], sourcesCompared: number }}
 */
export function detectSourceConflicts(record) {
  if (!record || record.processStage === 'superseded' || record.processStage === 'archived') {
    return { hasConflict: false, reasons: [], sourcesCompared: 0 };
  }

  const primary = record.officialSource;
  const secondary = Array.isArray(record.secondarySources) ? record.secondarySources : [];
  const allSources = primary ? [primary, ...secondary] : secondary;

  const reasons = [];

  if (record.processStage === 'conflict_flagged') {
    reasons.push('Record is explicitly marked Conflict Flagged pending authority confirmation.');
  }

  if (primary && secondary.length > 0) {
    const baseFp = String(primary.statementFingerprint ?? '').trim().toLowerCase();
    for (const alt of secondary) {
      const altFp = String(alt.statementFingerprint ?? '').trim().toLowerCase();
      if (baseFp && altFp && baseFp !== altFp) {
        reasons.push(
          `Conflicting active source statements between "${primary.title}" and "${alt.title}".`,
        );
      }
      if (
        primary.jurisdiction &&
        alt.jurisdiction &&
        primary.jurisdiction.toLowerCase() !== alt.jurisdiction.toLowerCase()
      ) {
        reasons.push(
          `Jurisdiction mismatch between "${primary.title}" (${primary.jurisdiction}) and "${alt.title}" (${alt.jurisdiction}).`,
        );
      }
    }
  }

  return {
    hasConflict: reasons.length > 0,
    reasons,
    sourcesCompared: allSources.length,
  };
}

/**
 * Computes trust/freshness summary for a single disclosure record.
 * @param {object} record
 * @param {{ referenceDate?: string, staleAfterDays?: number }} options
 */
export function evaluateRecordTrustState(record, options = {}) {
  const sourceValidation = validateOfficialSource(record?.officialSource, options);
  const secondaryValidations = (record?.secondarySources || []).map((src) => ({
    title: src.title,
    ...validateOfficialSource(src, options),
  }));
  const conflict = detectSourceConflicts(record);

  const isHistorical =
    record?.processStage === 'superseded' || record?.processStage === 'archived';
  const hasInvalidSource =
    !sourceValidation.isValid || secondaryValidations.some((v) => !v.isValid);
  const isStale = !isHistorical && sourceValidation.isStale;

  let flagKey = 'current';
  let flagLabel = 'Current (verify on portal)';

  if (isHistorical) {
    flagKey = 'superseded';
    flagLabel = record.processStage === 'archived' ? 'Archived' : 'Superseded';
  } else if (hasInvalidSource) {
    flagKey = 'invalid_source';
    flagLabel = 'Source validation issue';
  } else if (conflict.hasConflict) {
    flagKey = 'conflict';
    flagLabel = 'Conflict flagged';
  } else if (isStale) {
    flagKey = 'stale';
    flagLabel = 'Stale — re-verify';
  }

  return {
    flagKey,
    flagLabel,
    isHistorical,
    isStale,
    hasInvalidSource,
    conflict,
    sourceValidation,
    secondaryValidations,
  };
}

/**
 * Computes field-level diff between two version entries of a disclosure record.
 * @param {object} olderVersion
 * @param {object} newerVersion
 */
export function diffDisclosureVersions(olderVersion, newerVersion) {
  if (!olderVersion || !newerVersion) return [];
  const oldFields = olderVersion.fields || {};
  const newFields = newerVersion.fields || {};
  const keys = Array.from(new Set([...Object.keys(oldFields), ...Object.keys(newFields)])).sort();

  return keys
    .map((field) => {
      const previous = oldFields[field] ?? '(not listed)';
      const current = newFields[field] ?? '(not listed)';
      return {
        field,
        previous,
        current,
        changed: previous !== current,
      };
    })
    .filter((entry) => entry.changed);
}

/**
 * Returns valid next process stages from the given stage.
 * @param {string} currentStage
 * @returns {string[]}
 */
export function getAllowedNextStages(currentStage) {
  return [...(ALLOWED_STAGE_TRANSITIONS[currentStage] || [])];
}

/**
 * Performs an auditable workflow stage transition on a disclosure record.
 * Rejects invalid transitions and records transition history immutably.
 * @param {object} record
 * @param {{ toStage: string, note: string, actorRole?: string, timestamp?: string }} input
 */
export function transitionRecordStage(
  record,
  { toStage, note, actorRole = 'Local Reviewer (Unverified)', timestamp = new Date().toISOString() },
) {
  if (!record || typeof record !== 'object') {
    return { ok: false, error: 'Disclosure record is required.' };
  }
  if (!PROCESS_STAGES[toStage]) {
    return { ok: false, error: `Unknown target stage: "${toStage}".` };
  }
  const allowed = getAllowedNextStages(record.processStage);
  if (!allowed.includes(toStage)) {
    return {
      ok: false,
      error: `Cannot transition from "${PROCESS_STAGES[record.processStage]?.label || record.processStage}" to "${PROCESS_STAGES[toStage].label}".`,
    };
  }
  const trimmedNote = String(note ?? '').trim();
  if (!trimmedNote) {
    return { ok: false, error: 'A transition reason note is required for audit history.' };
  }
  const privacy = scanSensitiveInput(trimmedNote);
  if (privacy.blocked) {
    return {
      ok: false,
      error: `Remove sensitive data before saving (${privacy.labels.join(', ')}).`,
      privacy,
    };
  }

  const nextHistoryEntry = {
    id: `hist-${Date.now().toString(36)}-${(record.statusHistory?.length || 0) + 1}`,
    timestamp,
    fromStage: record.processStage,
    toStage,
    actorRole,
    note: trimmedNote,
  };

  return {
    ok: true,
    record: {
      ...record,
      processStage: toStage,
      statusHistory: [...(record.statusHistory || []), nextHistoryEntry],
    },
    historyEntry: nextHistoryEntry,
  };
}

/**
 * Updates a follow-up milestone status inside a disclosure record without mutating source fields.
 * @param {object} record
 * @param {string} milestoneId
 * @param {string} nextStatus
 */
export function updateMilestoneStatus(record, milestoneId, nextStatus) {
  if (!MILESTONE_STATUSES[nextStatus]) {
    return { ok: false, error: `Invalid milestone status "${nextStatus}".` };
  }
  const existing = Array.isArray(record?.followUpMilestones) ? record.followUpMilestones : [];
  if (!existing.some((m) => m.id === milestoneId)) {
    return { ok: false, error: 'Follow-up milestone not found.' };
  }
  return {
    ok: true,
    record: {
      ...record,
      followUpMilestones: existing.map((m) =>
        m.id === milestoneId ? { ...m, status: nextStatus } : m,
      ),
    },
  };
}

/**
 * Creates a strictly unverified user observation entry.
 * Blocks sensitive PII/credentials and never mutates official disclosure records.
 * @param {{ recordId: string, category: string, summary: string, observedDate: string, suggestedUrl?: string }} input
 */
export function createUserObservation({
  recordId,
  category = 'amenity_status',
  summary,
  observedDate,
  suggestedUrl = '',
}) {
  const cleanSummary = String(summary ?? '').trim();
  if (!recordId) return { ok: false, error: 'Select a disclosure profile first.' };
  if (cleanSummary.length < 10) {
    return { ok: false, error: 'Describe your observation in at least 10 characters.' };
  }
  if (parseIsoDateUtc(observedDate) === null) {
    return { ok: false, error: 'Provide a valid observation date (YYYY-MM-DD).' };
  }

  const privacy = scanSensitiveInput(cleanSummary);
  if (privacy.blocked) {
    return {
      ok: false,
      error: `Sensitive details detected (${privacy.labels.join(', ')}). Remove personal or credential data before saving.`,
      privacy,
    };
  }

  const trimmedUrl = String(suggestedUrl ?? '').trim();
  let urlCheck = null;
  if (trimmedUrl) {
    urlCheck = validateOfficialUrl(trimmedUrl);
    if (!urlCheck.valid) {
      return { ok: false, error: `Suggested reference URL rejected: ${urlCheck.reason}` };
    }
  }

  return {
    ok: true,
    observation: {
      id: `obs-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      recordId,
      layer: 'observation',
      verificationStatus: 'unverified',
      badge: 'Unverified Observation — NOT an official finding',
      category,
      summary: cleanSummary,
      observedDate,
      suggestedUrl: trimmedUrl || null,
      suggestedUrlIsOfficialDomain: urlCheck ? urlCheck.isOfficialDomain : false,
      submittedAt: new Date().toISOString(),
    },
  };
}

/**
 * Creates a correction / discrepancy report routed strictly to the unverified review queue.
 * Never auto-edits the verified official disclosure.
 */
export function createCorrectionReport({
  recordId,
  issueType,
  description,
  suggestedSourceUrl = '',
  suggestedSourceTitle = '',
  reportedDate,
}) {
  if (!recordId) return { ok: false, error: 'Select a disclosure record to report.' };
  const validTypes = new Set(CORRECTION_REPORT_TYPES.map((t) => t.id));
  if (!validTypes.has(issueType)) {
    return { ok: false, error: 'Select a valid discrepancy report category.' };
  }
  const cleanDescription = String(description ?? '').trim();
  if (cleanDescription.length < 15) {
    return {
      ok: false,
      error: 'Provide at least 15 characters explaining what needs correction or re-verification.',
    };
  }

  const privacy = scanSensitiveInput(`${cleanDescription} ${suggestedSourceTitle}`);
  if (privacy.blocked) {
    return {
      ok: false,
      error: `Sensitive details detected (${privacy.labels.join(', ')}). Never include IDs, contacts, OTPs, or credentials in reports.`,
      privacy,
    };
  }

  const trimmedUrl = String(suggestedSourceUrl ?? '').trim();
  let urlCheck = null;
  if (trimmedUrl) {
    urlCheck = validateOfficialUrl(trimmedUrl);
    if (!urlCheck.valid) {
      return { ok: false, error: `Suggested official source URL rejected: ${urlCheck.reason}` };
    }
  }

  return {
    ok: true,
    report: {
      id: `rep-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      recordId,
      layer: 'observation',
      verificationStatus: 'pending_review',
      badge: 'Pending Review — Unverified Report',
      issueType,
      description: cleanDescription,
      suggestedSourceTitle: String(suggestedSourceTitle ?? '').trim() || null,
      suggestedSourceUrl: trimmedUrl || null,
      suggestedUrlIsOfficialDomain: urlCheck ? urlCheck.isOfficialDomain : false,
      reportedDate: parseIsoDateUtc(reportedDate) !== null ? reportedDate : DEFAULT_REFERENCE_DATE,
      createdAt: new Date().toISOString(),
    },
  };
}

/**
 * Validates and builds a private local note (never published, never sent externally).
 */
export function createPrivateNote({ recordId, text }) {
  const clean = String(text ?? '').trim();
  if (!recordId) return { ok: false, error: 'Select a disclosure profile first.' };
  if (!clean) return { ok: false, error: 'Note text cannot be empty.' };

  const privacy = scanSensitiveInput(clean);
  if (privacy.blocked) {
    return {
      ok: false,
      error: `Private note contains sensitive patterns (${privacy.labels.join(', ')}). Store only non-sensitive reminders here.`,
      privacy,
    };
  }

  return {
    ok: true,
    note: {
      id: `note-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      recordId,
      layer: 'private_note',
      visibility: 'local_only',
      text: clean,
      createdAt: new Date().toISOString(),
    },
  };
}

/**
 * Filters disclosure records by search text, jurisdiction, facility type, stage, and data flag.
 */
export function filterDisclosureRecords(
  records,
  {
    query = '',
    jurisdictionId = 'all',
    facilityType = 'all',
    processStage = 'all',
    dataFlag = 'all',
  } = {},
  options = {},
) {
  const needle = String(query ?? '').trim().toLowerCase();

  return (records || []).filter((record) => {
    if (jurisdictionId !== 'all' && record.jurisdictionId !== jurisdictionId) return false;
    if (facilityType !== 'all' && record.facilityType !== facilityType) return false;
    if (processStage !== 'all' && record.processStage !== processStage) return false;

    const trust = evaluateRecordTrustState(record, options);
    if (dataFlag !== 'all' && trust.flagKey !== dataFlag) return false;

    if (!needle) return true;

    const jurisdiction = getJurisdictionById(record.jurisdictionId);
    const authority = getAuthorityById(record.authorityId);
    const haystack = [
      record.publicCode,
      record.facilityLabel,
      record.serviceStandardSummary,
      FACILITY_TYPES[record.facilityType]?.label,
      PROCESS_STAGES[record.processStage]?.label,
      trust.flagLabel,
      jurisdiction?.name,
      jurisdiction?.shortLabel,
      authority?.name,
      record.officialSource?.title,
      record.officialSource?.url,
      ...(record.notices || []).map((n) => `${n.title} ${n.summary}`),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    return haystack.includes(needle);
  });
}

function maybeRedact(value, redact) {
  return redact ? redactSensitiveText(value).text : String(value ?? '');
}

/**
 * Builds a structured, redacted-by-default export payload for a single disclosure monitor view.
 */
export function buildExportBundle({
  record,
  observations = [],
  correctionReports = [],
  privateNotes = [],
  checkedChecklistIds = [],
  redact = true,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const jurisdiction = getJurisdictionById(record?.jurisdictionId);
  const authority = getAuthorityById(record?.authorityId);
  const trust = evaluateRecordTrustState(record, { referenceDate });
  const checkedSet = new Set(checkedChecklistIds);

  const checklist = DEFAULT_CHECKLIST_ITEMS.map((item) => ({
    id: item.id,
    group: item.group,
    label: item.label,
    checked: checkedSet.has(item.id),
  }));

  return {
    exportType: 'district-cremation-burial-service-standards-monitor',
    disclaimer:
      'Public-interest information and enquiry-preparation summary. Does not replace the responsible authority. Unverified observations and private notes are strictly separated from official source metadata.',
    exportedAtReferenceDate: referenceDate,
    redacted: redact,
    officialDisclosure: {
      publicCode: record?.publicCode,
      facilityLabel: maybeRedact(record?.facilityLabel, redact),
      facilityType: FACILITY_TYPES[record?.facilityType]?.label || record?.facilityType,
      jurisdiction: jurisdiction?.name || record?.jurisdictionId,
      authority: authority?.name || record?.authorityId,
      processStage: PROCESS_STAGES[record?.processStage]?.label || record?.processStage,
      currentVersion: record?.currentVersion,
      trustFlag: trust.flagLabel,
      officialSource: {
        title: maybeRedact(record?.officialSource?.title, redact),
        url: record?.officialSource?.url,
        jurisdiction: record?.officialSource?.jurisdiction,
        publicationDate: record?.officialSource?.publicationDate,
        effectiveDate: record?.officialSource?.effectiveDate,
        lastVerifiedDate: record?.officialSource?.lastVerifiedDate,
      },
      disclosedFeeNote: maybeRedact(record?.disclosedFeeNote, redact),
      disclosedDeadlineNote: maybeRedact(record?.disclosedDeadlineNote, redact),
      disclosedContactNote: maybeRedact(record?.disclosedContactNote, redact),
    },
    unverifiedObservations: observations
      .filter((o) => o.recordId === record?.id)
      .map((o) => ({
        verificationStatus: 'UNVERIFIED — NOT an official finding',
        observedDate: o.observedDate,
        category: o.category,
        summary: maybeRedact(o.summary, redact),
      })),
    unverifiedCorrectionReports: correctionReports
      .filter((r) => r.recordId === record?.id)
      .map((r) => ({
        verificationStatus: 'PENDING REVIEW — UNVERIFIED REPORT',
        reportedDate: r.reportedDate,
        issueType: r.issueType,
        description: maybeRedact(r.description, redact),
      })),
    privateLocalNotes: privateNotes
      .filter((n) => n.recordId === record?.id)
      .map((n) => ({
        visibility: 'PRIVATE LOCAL NOTE',
        text: maybeRedact(n.text, redact),
      })),
    checklist,
  };
}

/**
 * Formats the export bundle as clean printable Markdown text.
 */
export function formatExportAsMarkdown(bundle) {
  const o = bundle.officialDisclosure;
  const lines = [
    '# District Cremation & Burial Service Standards — Enquiry Summary',
    '',
    `> ${bundle.disclaimer}`,
    '',
    '## 1. Official Source Disclosure (Read-Only Reference)',
    `- **Profile Code**: ${o.publicCode}`,
    `- **Facility Profile**: ${o.facilityLabel}`,
    `- **Facility Type**: ${o.facilityType}`,
    `- **Jurisdiction**: ${o.jurisdiction}`,
    `- **Responsible Authority Role**: ${o.authority}`,
    `- **Process Stage**: ${o.processStage} (${o.currentVersion})`,
    `- **Freshness / Validation Flag**: ${o.trustFlag}`,
    `- **Official Source Title**: ${o.officialSource.title}`,
    `- **Official Source URL**: ${o.officialSource.url}`,
    `- **Publication Date**: ${o.officialSource.publicationDate}`,
    `- **Effective Date**: ${o.officialSource.effectiveDate}`,
    `- **Last Verified Date**: ${o.officialSource.lastVerifiedDate}`,
    `- **Fee Disclosure Note**: ${o.disclosedFeeNote}`,
    `- **Deadline Disclosure Note**: ${o.disclosedDeadlineNote}`,
    `- **Contact Disclosure Note**: ${o.disclosedContactNote}`,
    '',
    '## 2. Enquiry & Evidence Checklist',
    ...bundle.checklist.map((item) => `- [${item.checked ? 'x' : ' '}] (${item.group}) ${item.label}`),
    '',
    '## 3. User-Submitted Observations (UNVERIFIED — Not Official Findings)',
    ...(bundle.unverifiedObservations.length
      ? bundle.unverifiedObservations.map(
          (obs) => `- [${obs.observedDate}] (${obs.category}) ${obs.summary} — *Unverified*`,
        )
      : ['- None recorded.']),
    '',
    '## 4. Correction / Discrepancy Reports (PENDING REVIEW — Unverified)',
    ...(bundle.unverifiedCorrectionReports.length
      ? bundle.unverifiedCorrectionReports.map(
          (rep) => `- [${rep.reportedDate}] (${rep.issueType}) ${rep.description} — *Pending review*`,
        )
      : ['- None recorded.']),
    '',
    '## 5. Private Local Notes',
    ...(bundle.privateLocalNotes.length
      ? bundle.privateLocalNotes.map((n) => `- ${n.text}`)
      : ['- None recorded.']),
    '',
    `Redacted on export: ${bundle.redacted ? 'Yes' : 'No'} | Reference date: ${bundle.exportedAtReferenceDate}`,
  ];
  return lines.join('\n');
}

function csvCell(value) {
  const safe = String(value ?? '').replaceAll('"', '""');
  return `"${safe}"`;
}

/**
 * Formats the resident enquiry checklist as RFC-4180 CSV.
 */
export function formatChecklistAsCsv(bundle) {
  const rows = [
    ['Profile Code', 'Group', 'Checklist Item', 'Status', 'Required for Enquiry', 'Verification Scope'].map(csvCell).join(','),
    ...bundle.checklist.map((item) => {
      const def = DEFAULT_CHECKLIST_ITEMS.find((d) => d.id === item.id);
      return [
        bundle.officialDisclosure.publicCode,
        item.group,
        item.label,
        item.checked ? 'Checked' : 'Pending',
        def?.requiredForEnquiry ? 'Yes' : 'Optional',
        'Enquiry Preparation Only',
      ]
        .map(csvCell)
        .join(',');
    }),
  ];
  return rows.join('\n');
}
