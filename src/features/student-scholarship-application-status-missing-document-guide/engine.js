/**
 * @file engine.js
 * @description Pure, SSR-safe validation, freshness, sensitive-data screening, document filtering,
 * deadline notice analysis, and export builders for Issue #7860.
 */

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import {
  APPLICATION_STAGES,
  DOCUMENT_CATALOG,
  ESCALATION_LADDER,
  GUIDE_METADATA,
  OFFICIAL_SOURCES,
  STATE_CONFIGS,
} from './catalog.js';

const DAY_MS = 86400000;
const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export const DOC_STATUS_OPTIONS = Object.freeze([
  { id: 'not_checked', label: 'Not checked' },
  { id: 'ready', label: 'Ready' },
  { id: 'missing', label: 'Missing' },
  { id: 'needs_correction', label: 'Needs correction' },
  { id: 'not_applicable', label: 'Not applicable (confirm notice)' },
]);

/**
 * Parses a strict YYYY-MM-DD calendar date in UTC without allowing rollover (e.g. 2026-02-30).
 */
export function parseIsoDate(value) {
  const text = String(value ?? '').trim();
  const match = ISO_DATE_RE.exec(text);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const timestamp = Date.UTC(year, month - 1, day);
  const check = new Date(timestamp);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return timestamp;
}

/**
 * Evaluates official source freshness strictly without treating future or invalid dates as current.
 * Returns: 'current' | 'stale' | 'unverified' | 'unavailable'
 */
export function evaluateSourceFreshness(
  source,
  asOfDate = GUIDE_METADATA.defaultAsOfDate,
  staleThresholdDays = GUIDE_METADATA.staleThresholdDays
) {
  if (!source || source.availability === 'unavailable') return 'unavailable';
  if (!source.url || !safeHttpUrl(source.url)) return 'unavailable';
  if (source.availability === 'unverified') return 'unverified';

  const asOfMs = parseIsoDate(asOfDate);
  const verifiedMs = parseIsoDate(source.lastVerifiedDate);
  if (asOfMs === null || verifiedMs === null) return 'unverified';
  if (verifiedMs > asOfMs) return 'unverified';

  const ageDays = Math.floor((asOfMs - verifiedMs) / DAY_MS);
  if (ageDays > staleThresholdDays) return 'stale';
  return 'current';
}

export function getFreshnessLabel(status) {
  switch (status) {
    case 'current':
      return 'Verified recently';
    case 'stale':
      return 'Outdated (>180 days — re-verify)';
    case 'unverified':
      return 'Unverified (date missing or invalid)';
    case 'unavailable':
      return 'Unavailable';
    default:
      return 'Unverified';
  }
}

export function getSourceById(sourceId, sources = OFFICIAL_SOURCES) {
  return sources.find((src) => src.id === sourceId) || null;
}

/**
 * Resolves state-specific configuration safely, falling back to OTHER with an explicit flag
 * when an unknown or unconfigured state code is provided.
 */
export function resolveStateConfig(stateCode, configs = STATE_CONFIGS) {
  const normalized = String(stateCode ?? '').trim().toUpperCase();
  const exact = configs.find((cfg) => cfg.code === normalized);
  if (exact) {
    return { config: exact, usedFallback: exact.code === 'OTHER' };
  }
  const fallback = configs.find((cfg) => cfg.code === 'OTHER') || configs[0];
  return { config: fallback, usedFallback: true };
}

/**
 * Detects potentially sensitive student data so the UI can warn users and redact local exports.
 */
export function detectSensitiveInput(text) {
  const raw = String(text ?? '');
  if (!raw.trim()) return [];
  const findings = [];

  // Strip valid ISO dates (YYYY-MM-DD) and HH:MM timestamps before scanning numeric identifiers
  // so legitimate date entries do not trigger false positives.
  const withoutDates = raw
    .replace(/\b\d{4}-\d{2}-\d{2}\b/g, ' ')
    .replace(/\b\d{1,2}:\d{2}(?::\d{2})?\b/g, ' ');

  if (/\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/.test(withoutDates) || /\b\d{12}\b/.test(withoutDates)) {
    findings.push('Possible 12-digit Aadhaar-like number');
  } else if (/\b\d{13,18}\b/.test(withoutDates)) {
    findings.push('Possible bank account or long identity number (13–18 digits)');
  } else if (/\b(?:\+?\d{1,3}[\s-]?)?[6-9]\d{9}\b/.test(withoutDates)) {
    findings.push('Possible mobile phone number');
  } else if (/\b\d{9,11}\b/.test(withoutDates)) {
    findings.push('Possible bank account or numeric identifier (9–11 digits)');
  }

  if (/\b[A-Z]{5}\d{4}[A-Z]\b/i.test(raw)) {
    findings.push('Possible PAN identifier');
  }
  if (/\b[A-Z]{4}0[A-Z0-9]{6}\b/i.test(raw)) {
    findings.push('Possible bank IFSC code');
  }
  if (/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(raw)) {
    findings.push('Possible email address');
  }
  if (/\b(otp|password|passcode|pin|cvv|mpin)\b/i.test(raw)) {
    findings.push('Possible credential term (OTP / password / PIN)');
  }

  return findings;
}

/**
 * Redacts sensitive patterns before producing local plain-text summaries or drafts.
 */
export function redactSensitiveText(text) {
  let out = sanitizePlainText(String(text ?? ''), { max: 2000 });
  if (!out) return '';
  out = out
    .replace(/\b[A-Z]{5}\d{4}[A-Z]\b/gi, '[REDACTED-ID]')
    .replace(/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED-IFSC]')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[REDACTED-EMAIL]')
    .replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, '[REDACTED-NUMBER]')
    .replace(/\b\d{9,18}\b/g, '[REDACTED-NUMBER]')
    .replace(/\b(otp|password|passcode|pin|cvv|mpin)\s*[:=-]?\s*\S+/gi, '$1: [REDACTED]');
  return out;
}

/**
 * Validates incomplete or malformed application input without requiring sensitive PII.
 */
export function validateApplicationData(input = {}, asOfDate = GUIDE_METADATA.defaultAsOfDate) {
  const errors = {};
  const warnings = [];
  const asOfMs = parseIsoDate(asOfDate);

  const stateCode = String(input.stateCode ?? '').trim();
  const stageId = String(input.stageId ?? '').trim();
  const submissionDate = String(input.submissionDate ?? '').trim();
  const portalCutoffDate = String(input.portalCutoffDate ?? '').trim();
  const maskedRef = String(input.maskedRef ?? '').trim();
  const notes = String(input.notes ?? '').trim();

  if (!stateCode) {
    errors.stateCode = 'Select a state, Central/NSP, or Other State / UT to load source configuration.';
  } else if (!STATE_CONFIGS.some((cfg) => cfg.code === stateCode)) {
    warnings.push('Unrecognized jurisdiction code — showing general Central/myScheme fallback.');
  }

  if (!stageId) {
    errors.stageId = 'Select your current application stage (choose "Unknown / Incomplete" if unsure).';
  } else if (!APPLICATION_STAGES.some((st) => st.id === stageId)) {
    errors.stageId = 'Selected application stage is not recognized.';
  }

  if (submissionDate) {
    const subMs = parseIsoDate(submissionDate);
    if (subMs === null) {
      errors.submissionDate = 'Enter a valid submission date in YYYY-MM-DD format.';
    } else if (asOfMs !== null && subMs > asOfMs) {
      errors.submissionDate = 'Submission date cannot be in the future relative to the review date.';
    }
  } else if (stageId && stageId !== 'draft_registration' && stageId !== 'unknown_incomplete') {
    warnings.push('Submission date is blank — timelines and wait durations cannot be estimated.');
  }

  if (portalCutoffDate) {
    const cutoffMs = parseIsoDate(portalCutoffDate);
    if (cutoffMs === null) {
      errors.portalCutoffDate = 'Enter a valid cutoff date in YYYY-MM-DD format.';
    } else if (submissionDate) {
      const subMs = parseIsoDate(submissionDate);
      if (subMs !== null && cutoffMs < subMs && stageId === 'draft_registration') {
        warnings.push('Portal cutoff date is earlier than the entered submission date — confirm both on the official notice.');
      }
    }
  }

  if (maskedRef) {
    if (maskedRef.length > 32) {
      errors.maskedRef = 'Keep the optional masked label to 32 characters or fewer (for example: APP-****).';
    }
    const refSensitive = detectSensitiveInput(maskedRef);
    if (refSensitive.length > 0) {
      errors.maskedRef = `Do not enter real identifiers here (${refSensitive.join(', ')}). Use a short label like APP-****.`;
    }
  }

  if (notes) {
    const noteSensitive = detectSensitiveInput(notes);
    if (noteSensitive.length > 0) {
      warnings.push(
        `Sensitive detail detected in notes (${noteSensitive.join(', ')}). It will be redacted in exports and drafts — please remove it.`
      );
    }
  }

  const missingFields = [];
  if (!stateCode) missingFields.push('jurisdiction');
  if (!stageId) missingFields.push('application stage');
  if (!submissionDate && stageId !== 'draft_registration') missingFields.push('submission date (optional)');
  if (!portalCutoffDate) missingFields.push('official notice cutoff date (optional)');

  return {
    valid: Object.keys(errors).length === 0,
    isIncomplete: !stateCode || !stageId || (!submissionDate && stageId !== 'draft_registration'),
    errors,
    warnings,
    missingFields,
  };
}

/**
 * Evaluates both the bundled state deadline notice and any optional student-entered cutoff date
 * read directly from an official portal circular.
 */
export function evaluateDeadlineNotice(
  stateConfig,
  portalCutoffDate = '',
  asOfDate = GUIDE_METADATA.defaultAsOfDate
) {
  const notice = stateConfig?.deadlineNotice || {
    status: 'unavailable',
    summary: 'Official deadline notice unavailable for this jurisdiction.',
    action: 'Verify dates directly on the official government scholarship portal.',
    sourceId: null,
  };

  const asOfMs = parseIsoDate(asOfDate);
  const cleanCutoff = String(portalCutoffDate ?? '').trim();

  let userCutoff = {
    provided: false,
    status: 'none',
    message: 'Optional: enter a cutoff date from your current official portal notice to check days remaining.',
    daysRemaining: null,
  };

  if (cleanCutoff) {
    const cutoffMs = parseIsoDate(cleanCutoff);
    if (cutoffMs === null || asOfMs === null) {
      userCutoff = {
        provided: true,
        status: 'invalid',
        message: 'Entered cutoff date is invalid. Use YYYY-MM-DD format.',
        daysRemaining: null,
      };
    } else {
      const daysRemaining = Math.round((cutoffMs - asOfMs) / DAY_MS);
      if (daysRemaining < 0) {
        userCutoff = {
          provided: true,
          status: 'expired',
          message: `The portal cutoff date you entered (${cleanCutoff}) has passed (${Math.abs(daysRemaining)} day(s) ago). Check the official portal for any extension circular before acting.`,
          daysRemaining,
        };
      } else if (daysRemaining === 0) {
        userCutoff = {
          provided: true,
          status: 'due_today',
          message: `The portal cutoff date you entered (${cleanCutoff}) is today. Verify exact closing time on the official portal immediately.`,
          daysRemaining: 0,
        };
      } else if (daysRemaining <= 7) {
        userCutoff = {
          provided: true,
          status: 'urgent',
          message: `${daysRemaining} day(s) left until the date you entered (${cleanCutoff}). Complete pending checks early to avoid portal outages.`,
          daysRemaining,
        };
      } else {
        userCutoff = {
          provided: true,
          status: 'upcoming',
          message: `${daysRemaining} day(s) remaining until the date you entered (${cleanCutoff}). Re-check the official portal for updates.`,
          daysRemaining,
        };
      }
    }
  }

  return { officialNotice: notice, userCutoff };
}

export function filterDocuments(docs = DOCUMENT_CATALOG, { query = '', group = 'all', status = 'all' } = {}, docStatuses = {}) {
  const term = String(query ?? '').trim().toLowerCase();
  return docs.filter((doc) => {
    const currentStatus = docStatuses[doc.id] || 'not_checked';
    if (group !== 'all' && doc.group !== group) return false;
    if (status !== 'all' && currentStatus !== status) return false;
    if (!term) return true;
    return [doc.label, doc.group, doc.appliesTo, doc.tip, doc.commonIssue]
      .join(' ')
      .toLowerCase()
      .includes(term);
  });
}

export function computeChecklistProgress(docs = DOCUMENT_CATALOG, docStatuses = {}) {
  const counts = {
    total: docs.length,
    ready: 0,
    missing: 0,
    needs_correction: 0,
    not_applicable: 0,
    not_checked: 0,
  };
  for (const doc of docs) {
    const st = docStatuses[doc.id] || 'not_checked';
    if (Object.prototype.hasOwnProperty.call(counts, st)) {
      counts[st] += 1;
    } else {
      counts.not_checked += 1;
    }
  }
  const addressed = counts.ready + counts.not_applicable;
  const percent = counts.total > 0 ? Math.round((addressed / counts.total) * 100) : 0;
  return { ...counts, addressed, percent };
}

/**
 * Produces the complete structured guidance snapshot for the selected state, stage, and doc state.
 */
export function assessApplicationGuidance(input = {}, asOfDate = GUIDE_METADATA.defaultAsOfDate) {
  const { config: stateConfig, usedFallback } = resolveStateConfig(input.stateCode);
  const validation = validateApplicationData(input, asOfDate);
  const stage =
    APPLICATION_STAGES.find((st) => st.id === input.stageId) ||
    APPLICATION_STAGES.find((st) => st.id === 'unknown_incomplete');

  const docStatuses = input.docStatuses && typeof input.docStatuses === 'object' ? input.docStatuses : {};
  const progress = computeChecklistProgress(DOCUMENT_CATALOG, docStatuses);
  const missingDocs = DOCUMENT_CATALOG.filter((doc) => docStatuses[doc.id] === 'missing');
  const correctionDocs = DOCUMENT_CATALOG.filter((doc) => docStatuses[doc.id] === 'needs_correction');

  const primarySource = getSourceById(stateConfig.primarySourceId);
  const primaryFreshness = evaluateSourceFreshness(primarySource, asOfDate);
  const deadline = evaluateDeadlineNotice(stateConfig, input.portalCutoffDate, asOfDate);

  const stateSources = stateConfig.sourceIds
    .map((id) => getSourceById(id))
    .filter(Boolean)
    .map((src) => ({ ...src, freshness: evaluateSourceFreshness(src, asOfDate) }));

  return {
    stateConfig,
    usedFallback,
    primarySource,
    primaryFreshness,
    stage,
    stageResolvedFromFallback: !input.stageId || !APPLICATION_STAGES.some((st) => st.id === input.stageId),
    validation,
    progress,
    missingDocs,
    correctionDocs,
    deadline,
    stateSources,
    escalationLadder: ESCALATION_LADDER.map((item) => {
      const src = getSourceById(item.sourceId);
      return {
        ...item,
        source: src ? { ...src, freshness: evaluateSourceFreshness(src, asOfDate) } : null,
      };
    }),
  };
}

/**
 * Validates optional user-added official source entries strictly (HTTPS only, non-future date).
 */
export function validateCustomSource(source = {}, asOfDate = GUIDE_METADATA.defaultAsOfDate) {
  const errors = [];
  const title = String(source.title ?? '').trim();
  const authority = String(source.authority ?? '').trim();
  const jurisdiction = String(source.jurisdiction ?? '').trim();
  const url = String(source.url ?? '').trim();
  const lastVerifiedDate = String(source.lastVerifiedDate ?? '').trim();
  const notes = String(source.notes ?? '').trim();

  if (!title) errors.push('Source title is required.');
  if (!authority) errors.push('Issuing authority is required.');
  if (!jurisdiction) errors.push('Jurisdiction label is required.');

  const safeUrl = safeHttpUrl(url);
  if (!safeUrl) {
    errors.push('Enter a valid HTTPS official-source URL.');
  } else {
    try {
      const parsed = new URL(safeUrl);
      if (parsed.protocol !== 'https:') {
        errors.push('Only HTTPS URLs are accepted for official sources.');
      }
    } catch {
      errors.push('Enter a valid HTTPS official-source URL.');
    }
  }

  if (!lastVerifiedDate) {
    errors.push('Last-verified date is required (YYYY-MM-DD).');
  } else {
    const verifiedMs = parseIsoDate(lastVerifiedDate);
    const asOfMs = parseIsoDate(asOfDate);
    if (verifiedMs === null) {
      errors.push('Last-verified date must be a valid YYYY-MM-DD date.');
    } else if (asOfMs !== null && verifiedMs > asOfMs) {
      errors.push('Last-verified date cannot be in the future.');
    }
  }

  const sensitiveInNotes = detectSensitiveInput(`${title} ${notes}`);
  if (sensitiveInNotes.length > 0) {
    errors.push(`Remove sensitive information from source fields (${sensitiveInNotes.join(', ')}).`);
  }

  return { valid: errors.length === 0, errors, normalizedUrl: safeUrl };
}

/**
 * Generates a PII-redacted plain-text clarification draft for institute/helpdesk follow-up.
 */
export function buildClarificationDraft({
  stateConfig,
  stage,
  maskedRef = '',
  office = '',
  issueSummary = '',
  missingDocs = [],
  correctionDocs = [],
} = {}) {
  const safeOffice = redactSensitiveText(office) || 'Institute Nodal Officer / Concerned Scholarship Desk';
  const safeRef = redactSensitiveText(maskedRef) || '[Add acknowledgement reference privately before sending]';
  const safeIssue =
    redactSensitiveText(issueSummary) ||
    `Status shown as "${stage?.label || 'Unclear / Incomplete'}" — requesting confirmation of pending action.`;

  const flaggedItems = [
    ...missingDocs.map((d) => `- Missing: ${d.label}`),
    ...correctionDocs.map((d) => `- Needs correction: ${d.label}`),
  ];

  const sensitiveFound = [
    ...detectSensitiveInput(maskedRef),
    ...detectSensitiveInput(office),
    ...detectSensitiveInput(issueSummary),
  ];

  const lines = [
    'Subject: Request for clarification on scholarship application status / pending document',
    '',
    `To: ${safeOffice}`,
    `Portal / Jurisdiction: ${stateConfig?.portalName || 'Official Scholarship Portal'} (${stateConfig?.jurisdictionLabel || 'Verify jurisdiction'})`,
    `Reference label: ${safeRef}`,
    `Current stage (self-selected): ${stage?.label || 'Unknown / Incomplete'}`,
    '',
    'Issue summary:',
    safeIssue,
    '',
  ];

  if (flaggedItems.length > 0) {
    lines.push('Documents I want to confirm:', ...flaggedItems, '');
  }

  lines.push(
    'Please confirm:',
    '1. Which exact document or field is pending or defective (if any).',
    '2. Whether correction/unlock is required by the student or institute.',
    '3. The applicable official deadline and accepted submission channel.',
    '',
    'Note: Draft prepared locally in Civic Help Setu. Do not send Aadhaar numbers, OTPs, passwords, or full bank numbers by email or unverified messaging apps.'
  );

  return {
    text: lines.join('\n'),
    hadRedactions: sensitiveFound.length > 0,
    sensitiveWarnings: [...new Set(sensitiveFound)],
  };
}

/**
 * Generates a plain-text preparation summary for download/offline keeping.
 */
export function buildPreparationSummary({
  input = {},
  assessment,
  customSources = [],
  asOfDate = GUIDE_METADATA.defaultAsOfDate,
} = {}) {
  const { stateConfig, stage, primarySource, primaryFreshness, progress, missingDocs, correctionDocs, deadline } =
    assessment;
  const safeNotes = redactSensitiveText(input.notes || '') || 'None';
  const safeRef = redactSensitiveText(input.maskedRef || '') || 'Not recorded';

  const lines = [
    GUIDE_METADATA.title,
    `Prepared against guide review date: ${asOfDate}`,
    '',
    `Jurisdiction: ${stateConfig.jurisdictionLabel}`,
    `Official portal: ${stateConfig.portalName} (${stateConfig.portalUrl})`,
    `Source last verified: ${primarySource?.lastVerifiedDate || 'Not verified'} [${getFreshnessLabel(primaryFreshness)}]`,
    `Reference label (masked): ${safeRef}`,
    `Selected stage: ${stage.label}`,
    `Submission date (user-entered): ${input.submissionDate || 'Not provided'}`,
    '',
    'Deadline notice:',
    `- ${deadline.officialNotice.summary}`,
    `- ${deadline.userCutoff.message}`,
    '',
    `Document checklist progress: ${progress.addressed}/${progress.total} addressed (${progress.ready} ready, ${progress.missing} missing, ${progress.needs_correction} needs correction, ${progress.not_applicable} not applicable)`,
    '',
    'Missing items:',
    ...(missingDocs.length ? missingDocs.map((d) => `- ${d.label}`) : ['- None marked missing']),
    '',
    'Items needing correction:',
    ...(correctionDocs.length ? correctionDocs.map((d) => `- ${d.label}`) : ['- None marked needing correction']),
    '',
    'Official sources:',
    ...assessment.stateSources.map(
      (s) => `- ${s.title} | ${s.jurisdiction} | ${s.url || 'Unavailable'} | Verified: ${s.lastVerifiedDate || 'Not verified'} | ${getFreshnessLabel(s.freshness)}`
    ),
    ...customSources.map(
      (s) => `- [Session note] ${s.title} | ${s.jurisdiction} | ${s.url} | Verified: ${s.lastVerifiedDate} | ${getFreshnessLabel(evaluateSourceFreshness(s, asOfDate))}`
    ),
    '',
    'Notes (redacted):',
    safeNotes,
    '',
    GUIDE_METADATA.disclaimer,
  ];

  return lines.join('\n');
}
