/**
 * @file hearingEngine.js
 * @description Pure domain logic for the Forest Rights Claim Community Hearing and
 * Decision Record Preparation Workspace (#6205).
 *
 * Covers:
 * - Source parsing, validation, and strict freshness/staleness evaluation
 * - Superseded / corrected record resolution
 * - Jurisdiction-aware source and checklist filtering
 * - Date-boundary handling (including 60-day appeal window estimation)
 * - Overlapping and multiple-claim analysis
 * - Workflow stage distinction validation
 * - Acknowledgement request & meeting preparation template builders
 * - Offline printable Markdown, CSV, and JSON export generators (privacy-redacted)
 * - Source retrieval state simulation (loading, empty, error, stale, unavailable)
 */

import {
  AUTHORITATIVE_SOURCES,
  CLAIM_STAGES,
  DEFAULT_REFERENCE_DATE,
  DEFAULT_REVIEW_THRESHOLD_DAYS,
  DOCUMENT_CHECKLISTS,
  JURISDICTIONS,
} from './catalog.js';
import {
  detectSensitiveData,
  escapeCsvCell,
  isSafeOfficialUrl,
  maskReferenceCode,
  redactSensitiveText,
  sanitizeLogRecordForExport,
} from './privacy.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Parses a strict ISO YYYY-MM-DD date string into a UTC timestamp at midnight.
 * Returns null for invalid dates (e.g., 2026-02-30 or malformed strings).
 *
 * @param {string | null | undefined} value
 * @returns {number | null}
 */
export function parseIsoDateUtc(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return null;
  const trimmed = value.trim();
  const [y, m, d] = trimmed.split('-').map(Number);
  const ts = Date.UTC(y, m - 1, d);
  const check = new Date(ts);
  if (
    check.getUTCFullYear() !== y ||
    check.getUTCMonth() !== m - 1 ||
    check.getUTCDate() !== d
  ) {
    return null;
  }
  return ts;
}

/**
 * Validates a source record schema to ensure explicit provenance fields are checked.
 *
 * @param {object} source
 * @returns {{valid: boolean, errors: string[]}}
 */
export function validateSourceRecord(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }
  if (!source.id || typeof source.id !== 'string') errors.push('Missing source id.');
  if (!source.title || typeof source.title !== 'string') errors.push('Missing source title.');
  if (!source.jurisdiction || typeof source.jurisdiction !== 'string') {
    errors.push('Missing jurisdiction.');
  }
  if (!source.authority || typeof source.authority !== 'string') errors.push('Missing authority.');
  if (source.sourceUrl !== null && source.sourceUrl !== undefined && !isSafeOfficialUrl(source.sourceUrl)) {
    errors.push('sourceUrl must be null or an HTTPS .gov.in/.nic.in URL.');
  }
  for (const field of ['publicationDate', 'effectiveDate', 'lastVerifiedDate']) {
    if (source[field] !== null && source[field] !== undefined && parseIsoDateUtc(source[field]) === null) {
      errors.push(`${field} must be null or a valid YYYY-MM-DD date.`);
    }
  }
  const allowedStatuses = new Set(['current', 'stale', 'superseded', 'corrected', 'unavailable']);
  if (!allowedStatuses.has(source.status)) {
    errors.push(`Invalid status: ${String(source.status)}`);
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Evaluates freshness and editorial review status of a source record relative to a reference date.
 *
 * @param {object} source
 * @param {string} [referenceDate=DEFAULT_REFERENCE_DATE]
 * @returns {{
 *   status: 'current' | 'stale' | 'superseded' | 'corrected' | 'unavailable',
 *   ageDays: number | null,
 *   needsEditorialReview: boolean,
 *   isActionableCurrent: boolean,
 *   reason: string
 * }}
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source || source.status === 'unavailable' || !source.sourceUrl) {
    return {
      status: 'unavailable',
      ageDays: null,
      needsEditorialReview: true,
      isActionableCurrent: false,
      reason: 'Authoritative source URL is unavailable; do not assume local instructions.',
    };
  }
  if (source.status === 'superseded') {
    return {
      status: 'superseded',
      ageDays: computeAgeDays(source.lastVerifiedDate, referenceDate),
      needsEditorialReview: true,
      isActionableCurrent: false,
      reason: source.supersededBy
        ? `Superseded by ${source.supersededBy}.`
        : 'Superseded record — do not rely on as current.',
    };
  }
  if (source.status === 'corrected') {
    return {
      status: 'corrected',
      ageDays: computeAgeDays(source.lastVerifiedDate, referenceDate),
      needsEditorialReview: false,
      isActionableCurrent: true,
      reason: source.supersededBy
        ? `Read together with amending/correcting record ${source.supersededBy}.`
        : 'Corrected record — read with its latest amendment.',
    };
  }

  const threshold = Number.isFinite(source.reviewCycleDays)
    ? source.reviewCycleDays
    : DEFAULT_REVIEW_THRESHOLD_DAYS;
  const ageDays = computeAgeDays(source.lastVerifiedDate, referenceDate);

  if (source.status === 'stale' || ageDays === null || ageDays > threshold) {
    return {
      status: 'stale',
      ageDays,
      needsEditorialReview: true,
      isActionableCurrent: false,
      reason:
        ageDays === null
          ? 'Missing last-verified date — flagged for editorial review.'
          : `Last verified ${ageDays} days ago (exceeds ${threshold}-day review window).`,
    };
  }

  if (ageDays < 0) {
    return {
      status: 'stale',
      ageDays,
      needsEditorialReview: true,
      isActionableCurrent: false,
      reason: 'Last-verified date is in the future relative to reference date — check date entry.',
    };
  }

  return {
    status: 'current',
    ageDays,
    needsEditorialReview: false,
    isActionableCurrent: true,
    reason: `Verified within ${threshold}-day window (${ageDays} days ago).`,
  };
}

function computeAgeDays(dateStr, referenceDate) {
  const fromTs = parseIsoDateUtc(dateStr);
  const refTs = parseIsoDateUtc(referenceDate);
  if (fromTs === null || refTs === null) return null;
  return Math.floor((refTs - fromTs) / MS_PER_DAY);
}

/**
 * Resolves a list of source IDs to enriched source records with freshness metadata
 * and replacement/correction links.
 *
 * @param {string[]} sourceIds
 * @param {Array<object>} [sources=AUTHORITATIVE_SOURCES]
 * @param {string} [referenceDate=DEFAULT_REFERENCE_DATE]
 * @returns {Array<object>}
 */
export function resolveSourcesByIds(
  sourceIds = [],
  sources = AUTHORITATIVE_SOURCES,
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  const byId = new Map(sources.map((s) => [s.id, s]));
  return sourceIds
    .map((id) => byId.get(id))
    .filter(Boolean)
    .map((src) => ({
      ...src,
      freshness: evaluateSourceFreshness(src, referenceDate),
      supersededByRecord: src.supersededBy ? byId.get(src.supersededBy) || null : null,
      correctedFromRecord: src.correctedFrom ? byId.get(src.correctedFrom) || null : null,
    }));
}

/**
 * Filters authoritative sources for a selected jurisdiction (always including national baseline).
 *
 * @param {string} jurisdictionId
 * @param {Array<object>} [sources=AUTHORITATIVE_SOURCES]
 * @param {string} [referenceDate=DEFAULT_REFERENCE_DATE]
 */
export function getSourcesForJurisdiction(
  jurisdictionId,
  sources = AUTHORITATIVE_SOURCES,
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  const target = jurisdictionId || 'national';
  const filtered = sources.filter(
    (src) => src.jurisdiction === 'national' || src.jurisdiction === target,
  );
  return filtered.map((src) => ({
    ...src,
    freshness: evaluateSourceFreshness(src, referenceDate),
  }));
}

/**
 * Counts stale, superseded, or unavailable sources requiring editorial attention.
 */
export function summarizeSourceHealth(sourcesWithFreshness = []) {
  return sourcesWithFreshness.reduce(
    (acc, item) => {
      const f = item.freshness || evaluateSourceFreshness(item);
      acc.total += 1;
      if (f.status === 'current') acc.current += 1;
      else if (f.status === 'corrected') acc.corrected += 1;
      else if (f.status === 'stale') acc.stale += 1;
      else if (f.status === 'superseded') acc.superseded += 1;
      else if (f.status === 'unavailable') acc.unavailable += 1;
      if (f.needsEditorialReview) acc.needsReview += 1;
      return acc;
    },
    { total: 0, current: 0, corrected: 0, stale: 0, superseded: 0, unavailable: 0, needsReview: 0 },
  );
}

/**
 * Filters document checklist items by pathway and enriches them with jurisdiction
 * review flags and linked source metadata.
 */
export function getChecklistForPathway({
  pathway = 'IFR',
  jurisdictionId = 'national',
  checklists = DOCUMENT_CHECKLISTS,
  sources = AUTHORITATIVE_SOURCES,
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const jurisdiction =
    JURISDICTIONS.find((j) => j.id === jurisdictionId) || JURISDICTIONS[0];
  const jurisdictionSources = getSourcesForJurisdiction(
    jurisdiction.id,
    sources,
    referenceDate,
  );
  const jurisdictionHasStaleOrUnavailable = jurisdictionSources.some(
    (s) => s.jurisdiction !== 'national' && s.freshness.needsEditorialReview,
  );

  return checklists
    .filter((item) => item.pathway === pathway)
    .map((item) => ({
      ...item,
      sources: resolveSourcesByIds(item.sourceIds, sources, referenceDate),
      jurisdictionReviewFlag: jurisdictionHasStaleOrUnavailable,
      jurisdictionName: jurisdiction.name,
    }));
}

/**
 * Estimates the 60-day statutory appeal window from a written decision communication date.
 * Explicitly returns an informational estimate, NOT an official legal deadline calculation.
 *
 * @param {string} communicationDate - YYYY-MM-DD
 * @param {string} [referenceDate=DEFAULT_REFERENCE_DATE]
 */
export function estimateAppealWindow(communicationDate, referenceDate = DEFAULT_REFERENCE_DATE) {
  const commTs = parseIsoDateUtc(communicationDate);
  if (commTs === null) {
    return {
      valid: false,
      communicationDate: communicationDate || '',
      estimatedDeadline: null,
      daysRemaining: null,
      windowStatus: 'invalid_date',
      disclaimer:
        'Enter the exact YYYY-MM-DD date printed on the written decision communication. Verify official holidays and committee receipt rules directly.',
    };
  }
  const deadlineTs = commTs + 60 * MS_PER_DAY;
  const deadlineIso = new Date(deadlineTs).toISOString().slice(0, 10);
  const refTs = parseIsoDateUtc(referenceDate);
  const daysRemaining = refTs !== null ? Math.floor((deadlineTs - refTs) / MS_PER_DAY) : null;

  let windowStatus = 'open';
  if (daysRemaining !== null && daysRemaining < 0) windowStatus = 'past_60_days';
  else if (daysRemaining !== null && daysRemaining <= 10) windowStatus = 'urgent';
  else if (refTs !== null && commTs > refTs) windowStatus = 'future_date';

  return {
    valid: true,
    communicationDate,
    estimatedDeadline: deadlineIso,
    daysRemaining,
    windowStatus,
    disclaimer:
      'Informational 60-day estimate under Section 6(2)/6(4) only. NOT an official filing deadline certification; confirm exact computation with SDLC/DLC or qualified legal aid.',
  };
}

/**
 * Validates that a claim log entry does not conflate submission/verification/recommendation
 * with a final decision, and checks for sensitive PII or location leaks.
 */
export function validateClaimLogEntry(entry) {
  const errors = [];
  const warnings = [];
  const validPathways = new Set(['IFR', 'CR', 'CFR']);
  const validStages = new Set(CLAIM_STAGES.map((s) => s.id));

  if (!entry || typeof entry !== 'object') {
    return { valid: false, errors: ['Entry must be an object.'], warnings: [], piiFindings: [] };
  }
  if (!validPathways.has(entry.pathway)) errors.push('Select a valid claim pathway (IFR, CR, or CFR).');
  if (!validStages.has(entry.stage)) errors.push('Select a valid workflow stage.');

  for (const field of ['submissionDate', 'hearingDate', 'decisionDate']) {
    if (entry[field] && parseIsoDateUtc(entry[field]) === null) {
      errors.push(`${field} must be a valid YYYY-MM-DD date.`);
    }
  }

  // Chronology checks
  const subTs = parseIsoDateUtc(entry.submissionDate);
  const hearTs = parseIsoDateUtc(entry.hearingDate);
  const decTs = parseIsoDateUtc(entry.decisionDate);
  if (subTs !== null && hearTs !== null && hearTs < subTs) {
    errors.push('Hearing/verification date cannot be earlier than submission date.');
  }
  if (hearTs !== null && decTs !== null && decTs < hearTs) {
    errors.push('Final decision date cannot be earlier than hearing/verification date.');
  }
  if (subTs !== null && decTs !== null && decTs < subTs) {
    errors.push('Final decision date cannot be earlier than submission date.');
  }

  // Stage distinction guardrails
  if (entry.stage === 'FINAL_DECISION' && !entry.decisionDate) {
    warnings.push(
      'Final Decision stage selected without a written decision communication date. Do not treat verbal notes or submission receipts as a final decision.',
    );
  }
  if (entry.stage === 'SUBMISSION' && entry.decisionDate) {
    warnings.push(
      'A decision date is entered while stage is still Submission. Update the stage only if an official DLC written decision has been communicated.',
    );
  }

  const combinedText = `${entry.referenceCode || ''}\n${entry.notes || ''}`;
  const piiFindings = detectSensitiveData(combinedText);
  if (piiFindings.length > 0) {
    warnings.push(
      `Possible sensitive data detected (${piiFindings.map((f) => f.label).join(', ')}). Entries will be masked/redacted on export.`,
    );
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    piiFindings,
  };
}

/**
 * Analyzes multiple claim entries to surface overlapping pathways, nested IFR/CFR claims,
 * mixed stages, and cross-claim coordination reminders without merging distinct files.
 */
export function analyzeOverlappingClaims(claims = []) {
  if (!Array.isArray(claims) || claims.length < 2) {
    return {
      hasMultipleClaims: false,
      distinctPathways: claims.map((c) => c.pathway).filter((v, i, a) => a.indexOf(v) === i),
      alerts: [],
      keepSeparateNotice:
        'Single claim entry recorded. Add a second claim entry to check overlapping or multi-claim coordination items.',
    };
  }

  const pathways = new Set(claims.map((c) => c.pathway));
  const stages = new Set(claims.map((c) => c.stage));
  const alerts = [];

  if (pathways.has('IFR') && pathways.has('CFR')) {
    alerts.push({
      id: 'ifr-cfr-coexist',
      severity: 'info',
      title: 'Separate IFR (Form A) and CFR (Form C) Claims Detected',
      guidance:
        'IFR and CFR rights are distinct and can coexist. Keep separate claim registers, acknowledgements, and Gram Sabha resolution references — do not let one replace the other.',
    });
  }
  if (pathways.has('CR') && pathways.has('CFR')) {
    alerts.push({
      id: 'cr-cfr-distinct',
      severity: 'info',
      title: 'Community Rights (Form B) and CFR (Form C) Together',
      guidance:
        'Ensure shared rights (grazing, MFP, water bodies) on Form B are tracked separately from conservation/management rights on Form C.',
    });
  }
  const cfrCount = claims.filter((c) => c.pathway === 'CFR').length;
  if (cfrCount >= 2) {
    alerts.push({
      id: 'multi-cfr-boundary',
      severity: 'warning',
      title: 'Multiple CFR Claims — Verify Boundary Coordination',
      guidance:
        'Check whether adjacent Gram Sabhas received prior notice and documented boundary coordination before SDLC forwards draft records.',
    });
  }
  if (stages.size > 1) {
    alerts.push({
      id: 'mixed-stages',
      severity: 'warning',
      title: 'Claims Are at Different Statutory Stages',
      guidance:
        'Do not assume an approved or advanced claim settles other pending claims. Track each claim ID, receipt date, and decision communication independently.',
    });
  }

  return {
    hasMultipleClaims: true,
    distinctPathways: Array.from(pathways),
    alerts,
    keepSeparateNotice:
      'Keep every claim file, acknowledgement receipt, and hearing record distinct; never silently merge multiple claims.',
  };
}

/**
 * Generates a neutral acknowledgement request draft containing only non-sensitive metadata.
 */
export function buildAcknowledgementRequestDraft({
  pathway = 'IFR',
  jurisdictionName = 'National Framework',
  submissionDate = '',
  attachmentCount = '0',
  maskedReference = '',
} = {}) {
  const formMap = { IFR: 'Form A', CR: 'Form B', CFR: 'Form C' };
  const formLabel = formMap[pathway] || 'Form A/B/C';
  const safeRef = maskReferenceCode(maskedReference) || '[TO-BE-ASSIGNED]';
  const dateLabel = submissionDate || '[YYYY-MM-DD]';
  const countLabel = String(attachmentCount || '0').replace(/[^\d]/g, '') || '0';

  return [
    `To: Secretary / Chairperson, Gram Sabha / Forest Rights Committee (FRC)`,
    `Jurisdiction: ${redactSensitiveText(jurisdictionName)}`,
    `Subject: Request for dated acknowledgement receipt — ${formLabel} (${pathway})`,
    ``,
    `Respected Committee Members,`,
    ``,
    `On ${dateLabel}, a claim dossier using ${formLabel} (${pathway}) was submitted for verification along with ${countLabel} supporting sheet(s).`,
    `Local tracking code (masked): ${safeRef}`,
    ``,
    `Please issue a dated, stamped acknowledgement receipt recording:`,
    `- Claim register serial number`,
    `- Date of receipt`,
    `- Form type (${formLabel})`,
    `- Count of attached supporting sheets`,
    `- Receiving committee name and stamp`,
    ``,
    `Note: This educational template does not contain personal identifiers or sensitive location coordinates. Attach originals only offline as required by the committee.`,
  ].join('\n');
}

/**
 * Builds an offline printable Markdown summary of checklists, meeting preparation notes,
 * and sanitized claim records.
 */
export function buildOfflinePrintableMarkdown({
  jurisdictionName = 'National Framework',
  pathway = 'IFR',
  checklistItems = [],
  checkedIds = [],
  meetingDraft = {},
  claims = [],
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const checkedSet = new Set(checkedIds);
  const lines = [
    `# Forest Rights Claim Preparation Checklist (Offline Copy)`,
    ``,
    `- Jurisdiction: ${redactSensitiveText(jurisdictionName)}`,
    `- Pathway: ${pathway}`,
    `- Generated Reference Date: ${referenceDate}`,
    `- Disclaimer: Educational & local preparation only — NOT an official government filing or legal determination.`,
    ``,
    `## Document Checklist`,
    ``,
  ];

  for (const item of checklistItems) {
    const mark = checkedSet.has(item.id) ? '[x]' : '[ ]';
    lines.push(`- ${mark} **${item.title}** (${item.ruleRef})`);
    lines.push(`  - Guidance: ${item.localGuidance}`);
    if (item.jurisdictionReviewFlag) {
      lines.push(`  - Warning: Local state rule flagged for editorial review — verify current circular.`);
    }
  }

  lines.push(``, `## Meeting Preparation Template (Redacted Local Notes)`, ``);
  lines.push(`- Meeting Type: ${redactSensitiveText(meetingDraft.meetingType || '')}`);
  lines.push(`- Meeting Date: ${meetingDraft.meetingDate || '[TBD]'}`);
  lines.push(`- Advance Notice Date: ${meetingDraft.noticeIssuedDate || '[TBD]'}`);
  lines.push(`- Masked Reference Code: ${maskReferenceCode(meetingDraft.maskedReferenceCode || '') || '[NONE]'}`);
  lines.push(`- Attendee Count Only (no names): ${meetingDraft.attendeeCount || '[TBD]'}`);
  lines.push(`- Quorum Confirmed: ${meetingDraft.quorumConfirmed ? 'Yes' : 'Not yet confirmed'}`);
  lines.push(`- Agenda:`);
  lines.push(redactSensitiveText(meetingDraft.agendaSummary || ''));
  if (meetingDraft.localAdaptationNotes) {
    lines.push(`- Local Adaptations: ${redactSensitiveText(meetingDraft.localAdaptationNotes)}`);
  }

  lines.push(``, `## Recorded Dates & Masked References`, ``);
  if (claims.length === 0) {
    lines.push(`- No local claim dates recorded.`);
  } else {
    for (const raw of claims) {
      const safe = sanitizeLogRecordForExport(raw);
      lines.push(
        `- ${safe.maskedReference || '[NO-REF]'} | ${safe.pathway} | Stage: ${safe.stage} | Submitted: ${safe.submissionDate || '-'} | Hearing: ${safe.hearingDate || '-'} | Decision: ${safe.decisionDate || '-'}`,
      );
      if (safe.notes) lines.push(`  - Notes: ${safe.notes}`);
    }
  }

  return lines.join('\n');
}

/**
 * Builds a formula-safe, privacy-redacted CSV export of claim records.
 */
export function buildSafeClaimsCsv(claims = []) {
  const header = [
    'masked_reference',
    'pathway',
    'stage',
    'jurisdiction',
    'submission_date',
    'hearing_date',
    'decision_date',
    'notes_redacted',
    'privacy_status',
  ];
  const rows = [header.map(escapeCsvCell).join(',')];
  for (const raw of claims) {
    const safe = sanitizeLogRecordForExport(raw);
    rows.push(
      [
        safe.maskedReference,
        safe.pathway,
        safe.stage,
        safe.jurisdiction,
        safe.submissionDate,
        safe.hearingDate,
        safe.decisionDate,
        safe.notes,
        safe.privacyStatus,
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }
  return rows.join('\n');
}

/**
 * Evaluates simulated/live source view state to ensure UI handles loading, empty,
 * error, stale-data, and unavailable-source states with recovery guidance.
 */
export function resolveSourceViewState({ mode = 'normal', sources = [] } = {}) {
  if (mode === 'loading') {
    return {
      kind: 'loading',
      title: 'Loading source metadata…',
      message: 'Checking authoritative FRA statutes, state portal entries, and verification dates.',
      recovery: 'If loading takes longer than expected, switch to Offline Printable Checklists using cached national rules.',
    };
  }
  if (mode === 'error') {
    return {
      kind: 'error',
      title: 'Source retrieval failed',
      message: 'Could not retrieve the latest state-specific source metadata. No rules were guessed or substituted silently.',
      recovery: 'Retry source refresh, fall back to the national FRA 2006/2012 statutory baseline, or verify directly on forestrights.tribal.gov.in.',
    };
  }
  if (mode === 'unavailable') {
    return {
      kind: 'unavailable',
      title: 'Local state source unavailable',
      message: 'The selected state circular source is currently unavailable. Procedural steps cannot be assumed from memory.',
      recovery: 'Use the national baseline checklist and confirm current forms directly with your State Nodal Department.',
    };
  }
  if (mode === 'empty' || sources.length === 0) {
    return {
      kind: 'empty',
      title: 'No matching source records found',
      message: 'No authoritative records match the current filter combination.',
      recovery: 'Clear filters or select "National Framework" to view the baseline statutory sources.',
    };
  }
  const health = summarizeSourceHealth(sources);
  if (mode === 'stale' || health.needsReview > 0) {
    return {
      kind: 'stale',
      title: 'Some state records need editorial review',
      message: `${health.needsReview} record(s) are stale, superseded, or unavailable and are flagged rather than presented as current.`,
      recovery: 'Review the replacement link or verify directly with the official .gov.in portal before preparing final paperwork.',
    };
  }
  return {
    kind: 'ready',
    title: 'Source metadata loaded',
    message: `${health.total} source record(s) available with explicit provenance and review dates.`,
    recovery: null,
  };
}
