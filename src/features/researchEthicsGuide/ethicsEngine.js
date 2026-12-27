/**
 * @file ethicsEngine.js
 * @description Pure validation, parsing, date-boundary, conflict/supersession detection,
 * privacy guarding, official-calendar gating, filtering, and amendment-tracking helpers
 * for the Public University Research Ethics Committee Guide (Issue #6216).
 */

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import {
  AUTHORITATIVE_SOURCES,
  CATALOG_REFERENCE_DATE,
  DEFAULT_STALE_THRESHOLD_DAYS,
  POLICY_VERSION_HISTORY,
} from './catalog.js';

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

export const ALLOWED_DOC_TYPES = [
  'protocol',
  'pis',
  'consent',
  'amendment_cover',
  'redline',
  'translation',
  'other',
];

export const ALLOWED_MILESTONE_TYPES = [
  'draft_prepared',
  'supervisor_signed',
  'submitted',
  'query_received',
  'revision_submitted',
  'approved',
  'amendment_submitted',
  'renewal_submitted',
  'adverse_event_reported',
];

/**
 * Parses a strict YYYY-MM-DD calendar date in UTC. Rejects impossible dates
 * such as 2026-02-29 or 2026-13-01.
 */
export function parseIsoDate(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  const match = ISO_DATE_RE.exec(trimmed);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

export function daysBetweenIsoDates(olderIso, newerIso) {
  const start = parseIsoDate(olderIso);
  const end = parseIsoDate(newerIso);
  if (!start || !end) return null;
  return Math.round((end.getTime() - start.getTime()) / MS_PER_DAY);
}

/**
 * Re-exports repository-standard URL validation helper for consistent callers.
 */
export function normalizeSafeUrl(value) {
  return safeHttpUrl(value);
}

/**
 * Validates explicit metadata fields required on authoritative source records.
 */
export function validateSourceRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'], sanitized: null };
  }

  const id = sanitizePlainText(record.id || '', { max: 120, multiline: false });
  const title = sanitizePlainText(record.title || '', { max: 240, multiline: false });
  const issuingAuthority = sanitizePlainText(record.issuingAuthority || '', { max: 240, multiline: false });
  const jurisdiction = sanitizePlainText(record.jurisdiction || '', { max: 200, multiline: false });
  const version = sanitizePlainText(record.version || '', { max: 120, multiline: false });

  if (!id) errors.push('Missing source id.');
  if (!title) errors.push('Missing source title.');
  if (!issuingAuthority) errors.push('Missing issuingAuthority.');
  if (!jurisdiction) errors.push('Missing explicit jurisdiction field.');
  if (!version) errors.push('Missing version field.');

  const status = record.recordStatus || 'active';
  const rawUrl = record.sourceUrl;
  let safeUrl = null;
  if (rawUrl !== null && rawUrl !== undefined && rawUrl !== '') {
    const checked = safeHttpUrl(rawUrl);
    if (!checked) {
      errors.push('sourceUrl must be a valid http(s) URL without credentials.');
    } else {
      safeUrl = checked;
    }
  } else if (status !== 'unavailable') {
    errors.push('Active/historical source records must include a sourceUrl or be marked unavailable.');
  }

  for (const field of ['effectiveDate', 'publicationDate', 'lastVerifiedDate']) {
    const val = record[field];
    if (val !== null && val !== undefined && val !== '' && !parseIsoDate(val)) {
      errors.push(`${field} must be a valid YYYY-MM-DD date or null.`);
    }
  }

  if (
    parseIsoDate(record.publicationDate) &&
    parseIsoDate(record.lastVerifiedDate) &&
    daysBetweenIsoDates(record.publicationDate, record.lastVerifiedDate) < 0
  ) {
    errors.push('lastVerifiedDate cannot be earlier than publicationDate.');
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: {
      ...record,
      id,
      title,
      issuingAuthority,
      jurisdiction,
      version,
      sourceUrl: safeUrl,
      effectiveDate: record.effectiveDate || null,
      publicationDate: record.publicationDate || null,
      lastVerifiedDate: record.lastVerifiedDate || null,
      recordStatus: status,
      summary: sanitizePlainText(record.summary || '', { max: 1000 }),
      correctionNote: record.correctionNote
        ? sanitizePlainText(record.correctionNote, { max: 600 })
        : null,
    },
  };
}

/**
 * Evaluates source freshness and lifecycle status deterministically against a reference date.
 * Exact threshold boundary (daysSinceVerified === staleThresholdDays) remains 'current'.
 */
export function evaluateSourceFreshness(
  source,
  referenceDate = CATALOG_REFERENCE_DATE,
  staleThresholdDays = DEFAULT_STALE_THRESHOLD_DAYS,
) {
  if (!source || typeof source !== 'object') {
    return { status: 'unavailable', ageDays: null, label: 'Unavailable', actionHint: 'Source record is missing.' };
  }

  if (source.recordStatus === 'unavailable' || (!source.sourceUrl && source.recordStatus !== 'superseded')) {
    return {
      status: 'unavailable',
      ageDays: null,
      label: 'Unavailable',
      actionHint: 'No authoritative URL is currently linked. Locate this document directly from your institution.',
    };
  }

  if (source.recordStatus === 'superseded' || source.supersededById) {
    return {
      status: 'superseded',
      ageDays: source.lastVerifiedDate ? daysBetweenIsoDates(source.lastVerifiedDate, referenceDate) : null,
      label: 'Superseded',
      actionHint: source.supersededById
        ? `Replaced by newer record (${source.supersededById}). Use the current record for new submissions.`
        : 'Replaced by a newer policy edition. Check the policy version history.',
    };
  }

  if (source.recordStatus === 'conflicting') {
    return {
      status: 'conflicting',
      ageDays: source.lastVerifiedDate ? daysBetweenIsoDates(source.lastVerifiedDate, referenceDate) : null,
      label: 'Conflicting',
      actionHint: 'Conflicting metadata detected. Confirm directly with the issuing authority before relying on it.',
    };
  }

  if (
    parseIsoDate(source.publicationDate) &&
    parseIsoDate(source.lastVerifiedDate) &&
    daysBetweenIsoDates(source.publicationDate, source.lastVerifiedDate) < 0
  ) {
    return {
      status: 'conflicting',
      ageDays: null,
      label: 'Conflicting dates',
      actionHint: 'Verification date precedes publication date. Maintainer review is required.',
    };
  }

  if (source.effectiveDate && parseIsoDate(source.effectiveDate)) {
    const daysUntilEffective = daysBetweenIsoDates(referenceDate, source.effectiveDate);
    if (daysUntilEffective !== null && daysUntilEffective > 0) {
      return {
        status: 'future_effective',
        ageDays: source.lastVerifiedDate ? daysBetweenIsoDates(source.lastVerifiedDate, referenceDate) : null,
        label: 'Future effective',
        actionHint: `Takes effect on ${source.effectiveDate}. Confirm whether prior policy still governs current submissions.`,
      };
    }
  }

  if (!source.lastVerifiedDate || !parseIsoDate(source.lastVerifiedDate)) {
    return {
      status: 'unverified',
      ageDays: null,
      label: 'Unverified date',
      actionHint: 'Last-verified date is missing. Check the official portal before relying on this pointer.',
    };
  }

  const ageDays = daysBetweenIsoDates(source.lastVerifiedDate, referenceDate);
  if (ageDays === null) {
    return {
      status: 'unverified',
      ageDays: null,
      label: 'Unverified date',
      actionHint: 'Reference or verification date is invalid.',
    };
  }

  if (ageDays < 0) {
    return {
      status: 'conflicting',
      ageDays,
      label: 'Conflicting dates',
      actionHint: 'Last-verified date is in the future relative to the reference date. Re-check metadata.',
    };
  }

  if (source.recordStatus === 'stale' || ageDays > staleThresholdDays) {
    return {
      status: 'stale',
      ageDays,
      label: 'Stale — re-verify',
      actionHint: `Last verified ${ageDays} day(s) ago (threshold: ${staleThresholdDays} days). Confirm updates on the official portal.`,
    };
  }

  return {
    status: 'current',
    ageDays,
    label: 'Current',
    actionHint: 'Within the verification window. Still confirm institution-specific rules with your university.',
  };
}

/**
 * Detects supersession anomalies, broken replacement references, circular links,
 * metadata date conflicts, and duplicate active entries for the same jurisdiction.
 */
export function detectSourceConflicts(sources = []) {
  const byId = new Map(sources.map((s) => [s.id, s]));
  const conflicts = [];
  const activeKeyMap = new Map();

  for (const source of sources) {
    if (source.supersededById) {
      if (!byId.has(source.supersededById)) {
        conflicts.push({
          type: 'broken_supersession_link',
          sourceIds: [source.id],
          message: `Record "${source.id}" references missing replacement "${source.supersededById}".`,
        });
      } else if (source.supersededById === source.id) {
        conflicts.push({
          type: 'circular_supersession',
          sourceIds: [source.id],
          message: `Record "${source.id}" marks itself as its own replacement.`,
        });
      } else {
        const replacement = byId.get(source.supersededById);
        if (replacement?.supersededById === source.id) {
          conflicts.push({
            type: 'circular_supersession',
            sourceIds: [source.id, replacement.id],
            message: `Circular supersession detected between "${source.id}" and "${replacement.id}".`,
          });
        }
      }
    }

    if (
      parseIsoDate(source.publicationDate) &&
      parseIsoDate(source.lastVerifiedDate) &&
      daysBetweenIsoDates(source.publicationDate, source.lastVerifiedDate) < 0
    ) {
      conflicts.push({
        type: 'date_conflict',
        sourceIds: [source.id],
        message: `Record "${source.id}" has lastVerifiedDate (${source.lastVerifiedDate}) earlier than publicationDate (${source.publicationDate}).`,
      });
    }

    if (source.recordStatus === 'active' && !source.supersededById) {
      const key = `${(source.title || '').trim().toLowerCase()}|${(source.jurisdiction || '').trim().toLowerCase()}`;
      if (activeKeyMap.has(key)) {
        const prev = activeKeyMap.get(key);
        if (prev.effectiveDate !== source.effectiveDate || prev.version !== source.version) {
          conflicts.push({
            type: 'duplicate_active_version',
            sourceIds: [prev.id, source.id],
            message: `Two active records share the same title and jurisdiction with differing version or effective date: "${prev.id}" and "${source.id}".`,
          });
        }
      } else {
        activeKeyMap.set(key, source);
      }
    }
  }

  return conflicts;
}

/**
 * Privacy guard scanning local user inputs for patterns that resemble identifiable
 * participant records or sensitive research data.
 */
const SENSITIVE_PATTERNS = [
  {
    code: 'email',
    label: 'Email address',
    regex: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i,
    message: 'Remove personal or participant email addresses.',
  },
  {
    code: 'phone',
    label: 'Phone number',
    regex: /(?:\+?\d{1,3}[\s-]?)?(?:\(?\d{3,5}\)?[\s-]?)?\d{3,5}[\s-]?\d{4,6}\b/,
    message: 'Remove phone numbers (digits of 10+ length may be a personal contact).',
    test: (raw) => {
      const matches = raw.match(/(?:\+?\d[\d\s()-]{8,}\d)/g) || [];
      return matches.some((m) => m.replace(/\D/g, '').length >= 10);
    },
  },
  {
    code: 'aadhaar_like',
    label: '12-digit national ID pattern',
    regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/,
    message: 'Remove Aadhaar-like or 12-digit personal ID numbers.',
  },
  {
    code: 'pan_like',
    label: 'Tax/PAN ID pattern',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/,
    message: 'Remove PAN-like personal identification codes.',
  },
  {
    code: 'participant_identifier',
    label: 'Participant or patient identifier cue',
    regex: /\b(patient\s+name|participant\s+name|subject\s+name|date\s+of\s+birth|\bdob\b|\buhid\b|\bmrn\b|hospital\s+id|consent\s+signed\s+by)\b/i,
    message: 'Do not store participant names, DOBs, hospital IDs, or medical identifiers here.',
  },
  {
    code: 'clinical_sensitive',
    label: 'Sensitive medical/research data cue',
    regex: /\b(diagnosis|prescription|hiv\s*(?:positive|status)|blood\s+sample|medical\s+record|biometric)\b/i,
    message: 'Avoid recording medical diagnoses, clinical details, or sensitive research observations locally.',
  },
];

export function detectSensitiveResearchData(value) {
  if (typeof value !== 'string' || !value.trim()) {
    return { isFlagged: false, findings: [] };
  }
  const findings = [];
  for (const rule of SENSITIVE_PATTERNS) {
    const matched = rule.test ? rule.test(value) : rule.regex.test(value);
    if (matched) {
      findings.push({
        code: rule.code,
        label: rule.label,
        message: rule.message,
      });
    }
  }
  return { isFlagged: findings.length > 0, findings };
}

/**
 * Validates and normalizes a user-configured institution profile.
 */
export function validateInstitutionConfig(input = {}) {
  const errors = [];
  const institutionName = sanitizePlainText(input.institutionName || '', { max: 200, multiline: false });
  const committeeName = sanitizePlainText(input.committeeName || '', { max: 200, multiline: false });
  const jurisdiction = sanitizePlainText(input.jurisdiction || '', { max: 160, multiline: false });
  const rawUrl = (input.officialPolicyUrl || '').trim();

  if (!institutionName) errors.push('Institution name is required.');
  if (!committeeName) errors.push('Committee name is required.');
  if (!jurisdiction) errors.push('Jurisdiction is required.');

  let officialPolicyUrl = null;
  if (rawUrl) {
    const safe = safeHttpUrl(rawUrl);
    if (!safe) {
      errors.push('Official policy URL must start with http:// or https:// and contain no embedded credentials.');
    } else {
      officialPolicyUrl = safe;
    }
  }

  const combinedText = `${institutionName} ${committeeName} ${jurisdiction}`;
  const privacy = detectSensitiveResearchData(combinedText);
  if (privacy.isFlagged) {
    errors.push(`Privacy check failed: ${privacy.findings.map((f) => f.label).join(', ')}.`);
  }

  return {
    valid: errors.length === 0,
    errors,
    config: {
      institutionName,
      committeeName,
      jurisdiction,
      officialPolicyUrl,
    },
  };
}

/**
 * Strictly gates meeting calendar information so dates are displayed ONLY when
 * officially published with a valid source URL and valid ISO dates.
 */
export function evaluateMeetingCalendar(
  calendar,
  referenceDate = CATALOG_REFERENCE_DATE,
  staleThresholdDays = DEFAULT_STALE_THRESHOLD_DAYS,
) {
  if (!calendar || typeof calendar !== 'object') {
    return {
      shouldDisplayDates: false,
      status: 'unavailable',
      validSessions: [],
      sourceUrl: null,
      message: 'Official meeting calendar data is unavailable.',
      recoveryHint: 'Check your university research office or committee notice board for published submission dates.',
    };
  }

  if (calendar.status !== 'officially_published') {
    const status = calendar.status === 'unavailable' ? 'unavailable' : 'not_published';
    return {
      shouldDisplayDates: false,
      status,
      validSessions: [],
      sourceUrl: null,
      message:
        calendar.note ||
        (status === 'unavailable'
          ? 'The official meeting calendar source is currently unavailable.'
          : 'No officially published meeting calendar is available for this template.'),
      recoveryHint: 'Never assume rolling deadlines or fixed monthly meetings. Verify directly on your institution’s official portal.',
    };
  }

  const safeUrl = safeHttpUrl(calendar.sourceUrl || '');
  if (!safeUrl) {
    return {
      shouldDisplayDates: false,
      status: 'unavailable',
      validSessions: [],
      sourceUrl: null,
      message: 'Calendar was marked published without a valid official HTTP(S) source URL, so dates are hidden.',
      recoveryHint: 'Attach the verified official notice URL before displaying meeting dates.',
    };
  }

  const validSessions = Array.isArray(calendar.sessions)
    ? calendar.sessions.filter(
        (session) =>
          session &&
          typeof session === 'object' &&
          parseIsoDate(session.meetingDate) &&
          (!session.submissionCutoff || parseIsoDate(session.submissionCutoff)),
      )
    : [];

  if (validSessions.length === 0) {
    return {
      shouldDisplayDates: false,
      status: 'not_published',
      validSessions: [],
      sourceUrl: safeUrl,
      message: 'No valid officially published meeting dates are currently listed.',
      recoveryHint: 'Open the linked official notice to check for newly posted session dates.',
    };
  }

  const ageDays = calendar.lastVerifiedDate
    ? daysBetweenIsoDates(calendar.lastVerifiedDate, referenceDate)
    : null;
  const isStale = ageDays === null || ageDays > staleThresholdDays || ageDays < 0;

  return {
    shouldDisplayDates: true,
    status: isStale ? 'stale' : 'officially_published',
    isStale,
    ageDays,
    sourceUrl: safeUrl,
    validSessions: validSessions.map((s) => ({
      id: sanitizePlainText(s.id || s.meetingDate, { max: 80, multiline: false }),
      meetingDate: s.meetingDate,
      submissionCutoff: s.submissionCutoff || null,
      label: sanitizePlainText(s.label || 'Official Committee Meeting', { max: 160, multiline: false }),
    })),
    message: isStale
      ? 'Calendar dates are linked to an official notice, but verification is stale or missing. Confirm before relying on cutoffs.'
      : 'Meeting dates below come from an officially published notice.',
    recoveryHint: 'Always verify last-minute rescheduling directly on the linked official portal.',
  };
}

/**
 * Validates a document version name entry for local tracking (protocol, PIS, consent, etc.).
 */
export function validateDocumentVersionEntry(input = {}) {
  const errors = [];
  const docType = ALLOWED_DOC_TYPES.includes(input.docType) ? input.docType : 'other';
  const versionName = sanitizePlainText(input.versionName || '', { max: 100, multiline: false });
  const versionDate = (input.versionDate || '').trim();
  const note = sanitizePlainText(input.note || '', { max: 200, multiline: false });
  const stage = input.stage === 'amended' || input.stage === 'approved' ? input.stage : 'draft';

  if (!versionName) {
    errors.push('Document version name is required (for example, Protocol v1.1-amend1).');
  }
  if (versionDate && !parseIsoDate(versionDate)) {
    errors.push('Version date must be a valid YYYY-MM-DD date.');
  }

  const privacy = detectSensitiveResearchData(`${versionName} ${note}`);
  if (privacy.isFlagged) {
    errors.push(`Privacy check blocked this entry: ${privacy.findings.map((f) => f.label).join(', ')}.`);
  }

  return {
    valid: errors.length === 0,
    errors,
    entry: {
      id: input.id || `doc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      docType,
      versionName,
      versionDate: versionDate || null,
      stage,
      note,
    },
  };
}

/**
 * Compares baseline/approved version against the latest recorded version per document type
 * for amended submission tracking.
 */
export function buildAmendmentComparison(versionEntries = []) {
  const groups = new Map();
  for (const entry of versionEntries) {
    if (!entry || !entry.docType) continue;
    if (!groups.has(entry.docType)) groups.set(entry.docType, []);
    groups.get(entry.docType).push(entry);
  }

  const summary = [];
  for (const [docType, entries] of groups.entries()) {
    const baseline =
      entries.find((e) => e.stage === 'approved') || entries[0];
    const latest = entries[entries.length - 1];
    summary.push({
      docType,
      count: entries.length,
      baselineVersion: baseline.versionName,
      latestVersion: latest.versionName,
      hasAmendmentChange: entries.length > 1 && baseline.versionName !== latest.versionName,
    });
  }
  return summary;
}

/**
 * Validates an applicant-entered submission milestone entry.
 */
export function validateMilestoneEntry(input = {}) {
  const errors = [];
  const type = ALLOWED_MILESTONE_TYPES.includes(input.type) ? input.type : 'submitted';
  const date = (input.date || '').trim();
  const reference = sanitizePlainText(input.reference || '', { max: 100, multiline: false });
  const note = sanitizePlainText(input.note || '', { max: 200, multiline: false });

  if (!date || !parseIsoDate(date)) {
    errors.push('Milestone date must be a valid YYYY-MM-DD date.');
  }

  const privacy = detectSensitiveResearchData(`${reference} ${note}`);
  if (privacy.isFlagged) {
    errors.push(`Privacy check blocked this milestone: ${privacy.findings.map((f) => f.label).join(', ')}.`);
  }

  return {
    valid: errors.length === 0,
    errors,
    entry: {
      id: input.id || `ms-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      type,
      date,
      reference,
      note,
    },
  };
}

/**
 * Filters authoritative sources by jurisdiction, evaluated freshness status, scope tag, and query.
 */
export function filterSources(
  sources = [],
  { jurisdiction = 'all', status = 'all', scopeTag = 'all', query = '' } = {},
  referenceDate = CATALOG_REFERENCE_DATE,
) {
  const q = query.trim().toLowerCase();
  return sources.filter((source) => {
    const evalResult = evaluateSourceFreshness(source, referenceDate);
    if (jurisdiction !== 'all' && source.jurisdiction !== jurisdiction) return false;
    if (status !== 'all' && evalResult.status !== status) return false;
    if (scopeTag !== 'all' && !(source.scopeTags || []).includes(scopeTag)) return false;
    if (q) {
      const hay = `${source.title} ${source.issuingAuthority} ${source.jurisdiction} ${source.summary} ${source.version}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

/**
 * Filters glossary entries by search query and category.
 */
export function filterGlossary(entries = [], { query = '', category = 'all' } = {}) {
  const q = query.trim().toLowerCase();
  return entries.filter((entry) => {
    if (category !== 'all' && entry.category !== category) return false;
    if (q) {
      const hay = `${entry.term} ${entry.category} ${entry.plainDefinition} ${entry.note || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

/**
 * Filters document checklist sections by submission pathway while keeping all three
 * document groups distinct.
 */
export function filterChecklistsByPathway(checklists = [], pathwayId = 'initial_review') {
  return checklists.map((group) => ({
    ...group,
    items: group.items.filter((item) => (item.pathways || []).includes(pathwayId)),
  }));
}

/**
 * Builds a privacy-safe JSON export of the applicant's local preparation tracker.
 */
export function buildSafeExportPayload({
  institution,
  pathwayId,
  applicationReference,
  documentVersions = [],
  milestones = [],
  checkedItemIds = [],
}) {
  const safeRef = detectSensitiveResearchData(applicationReference || '').isFlagged
    ? '[REDACTED — flagged as potentially sensitive]'
    : sanitizePlainText(applicationReference || '', { max: 120, multiline: false });

  return {
    schema: 'civic-help-setu.research-ethics-tracker.v1',
    exportedAt: new Date().toISOString(),
    containsParticipantData: false,
    exportDisclaimer:
      'Local preparation summary only. This file is NOT an ethics approval or official university submission.',
    institution: {
      institutionName: sanitizePlainText(institution?.institutionName || '', { max: 200, multiline: false }),
      committeeName: sanitizePlainText(institution?.committeeName || '', { max: 200, multiline: false }),
      jurisdiction: sanitizePlainText(institution?.jurisdiction || '', { max: 160, multiline: false }),
      officialPolicyUrl: safeHttpUrl(institution?.officialPolicyUrl || '') || null,
    },
    pathwayId,
    applicationReference: safeRef,
    checkedItemCount: checkedItemIds.length,
    checkedItemIds: [...checkedItemIds],
    documentVersions: documentVersions.filter(
      (v) => !detectSensitiveResearchData(`${v.versionName} ${v.note || ''}`).isFlagged,
    ),
    milestones: milestones.filter(
      (m) => !detectSensitiveResearchData(`${m.reference || ''} ${m.note || ''}`).isFlagged,
    ),
    amendmentSummary: buildAmendmentComparison(documentVersions),
  };
}

/**
 * Async source retrieval abstraction supporting loading, empty, error, stale-data,
 * and unavailable-source scenarios deterministically for UI and tests.
 */
export async function loadEthicsSourceBundle({ mode = 'default', customSources = null } = {}) {
  if (mode === 'error') {
    throw new Error('Unable to retrieve ethics source metadata. Verify your connection or continue with official links directly.');
  }
  if (mode === 'empty') {
    return {
      sources: [],
      history: [],
      status: 'empty',
      message: 'No ethics source records were returned for this selection.',
    };
  }
  if (mode === 'unavailable') {
    return {
      sources: AUTHORITATIVE_SOURCES.map((s) => ({
        ...s,
        sourceUrl: null,
        recordStatus: 'unavailable',
        correctionNote: 'Upstream source portal is temporarily marked unavailable.',
      })),
      history: POLICY_VERSION_HISTORY,
      status: 'unavailable',
      message: 'Authoritative source pointers are currently unavailable. Use your institution’s direct notice board or retry.',
    };
  }
  if (mode === 'stale') {
    return {
      sources: AUTHORITATIVE_SOURCES.map((s) => ({
        ...s,
        lastVerifiedDate: '2025-01-15',
        recordStatus: s.recordStatus === 'superseded' ? 'superseded' : 'stale',
      })),
      history: POLICY_VERSION_HISTORY,
      status: 'stale',
      message: 'Loaded records are stale (last verified over 180 days ago). Confirm current requirements directly with issuing authorities.',
    };
  }

  const list = Array.isArray(customSources) ? customSources : AUTHORITATIVE_SOURCES;
  return {
    sources: list,
    history: POLICY_VERSION_HISTORY,
    status: list.length === 0 ? 'empty' : 'ready',
    message: null,
  };
}
