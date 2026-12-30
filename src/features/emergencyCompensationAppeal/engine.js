/**
 * @file engine.js
 * @description Pure domain logic for the Emergency Compensation Appeal and
 * Delayed Relief Grievance Organiser (#8060).
 *
 * Non-adjudication invariants:
 * - ALLOW_LEGAL_DETERMINATION = false
 * - ALLOW_ELIGIBILITY_DECISION = false
 * - ALLOW_PAYOUT_PROMISE = false
 */

import {
  CATALOG_SCHEMA_VERSION,
  CPGRAMS_CONFLICT_NOTE,
  DEFAULT_REFERENCE_DATE,
  EVIDENCE_ITEMS,
  ISSUE_TYPES,
  OFFICIAL_SOURCES,
  RTI_TIMELINE_REFERENCE,
  SCHEMES,
  STALE_AFTER_DAYS,
  STATE_PROFILES,
} from './catalog.js';
import {
  getSafeOfficialHref,
  isValidOfficialUrl,
  redactSensitiveText,
  sanitizeCsvCell,
  validateMaskedReferenceLabel,
} from './privacy.js';

export const ALLOW_LEGAL_DETERMINATION = false;
export const ALLOW_ELIGIBILITY_DECISION = false;
export const ALLOW_PAYOUT_PROMISE = false;

export const NON_ADJUDICATION_DISCLAIMER =
  'Independent case-preparation summary — NOT a legal determination, eligibility decision, official filing, or promise of payment. Verify active Government Orders and deadlines on the cited official portals.';

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

/**
 * Parses a strict YYYY-MM-DD calendar date into UTC midnight ms.
 * Rejects impossible calendar dates such as 2026-02-30 or 2025-02-29.
 */
export function parseStrictIsoDate(value = '') {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  const match = ISO_DATE_RE.exec(trimmed);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date.getTime();
}

export function formatUtcIsoDate(ms) {
  const date = new Date(ms);
  const y = String(date.getUTCFullYear()).padStart(4, '0');
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysToIso(isoDate, days) {
  const start = parseStrictIsoDate(isoDate);
  if (start === null || !Number.isFinite(days)) return '';
  return formatUtcIsoDate(start + Math.round(days) * MS_PER_DAY);
}

export function daysBetweenIso(fromIso, toIso) {
  const start = parseStrictIsoDate(fromIso);
  const end = parseStrictIsoDate(toIso);
  if (start === null || end === null) return null;
  return Math.round((end - start) / MS_PER_DAY);
}

/**
 * Computes effective health status for a source entry.
 * Priority: unavailable -> conflicting -> incomplete -> stale (>180 days or future) -> verified.
 */
export function computeEffectiveSourceStatus(
  source,
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  if (!source || !isValidOfficialUrl(source.url)) return 'unavailable';
  if (source.status === 'unavailable') return 'unavailable';
  if (source.status === 'conflicting') return 'conflicting';
  if (source.status === 'incomplete') return 'incomplete';

  const ageDays = daysBetweenIso(source.lastVerifiedAt, referenceDate);
  if (ageDays === null) return 'incomplete';
  if (ageDays > STALE_AFTER_DAYS || ageDays < 0) return 'stale';
  return 'verified';
}

export function enrichSource(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source) return null;
  const ageDays = daysBetweenIso(source.lastVerifiedAt, referenceDate);
  return {
    ...source,
    ageDays,
    effectiveStatus: computeEffectiveSourceStatus(source, referenceDate),
    urlValid: isValidOfficialUrl(source.url),
    safeHref: getSafeOfficialHref(source.url),
  };
}

export function getAllEnrichedSources(referenceDate = DEFAULT_REFERENCE_DATE) {
  return OFFICIAL_SOURCES.map((source) => enrichSource(source, referenceDate));
}

export function getSourceById(id, referenceDate = DEFAULT_REFERENCE_DATE) {
  const found = OFFICIAL_SOURCES.find((source) => source.id === id);
  return found ? enrichSource(found, referenceDate) : null;
}

export function computeSourceHealth(referenceDate = DEFAULT_REFERENCE_DATE) {
  const all = getAllEnrichedSources(referenceDate);
  const counts = {
    total: all.length,
    verified: 0,
    stale: 0,
    conflicting: 0,
    unavailable: 0,
    incomplete: 0,
  };
  for (const src of all) {
    if (counts[src.effectiveStatus] !== undefined) {
      counts[src.effectiveStatus] += 1;
    }
  }
  return counts;
}

export function filterSources(
  { status = 'all', jurisdiction = 'all', query = '' } = {},
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  const normalizedQuery = String(query ?? '').trim().toLowerCase();
  const normalizedJurisdiction = String(jurisdiction ?? 'all').trim().toLowerCase();
  return getAllEnrichedSources(referenceDate).filter((src) => {
    if (status !== 'all' && src.effectiveStatus !== status) return false;
    if (
      normalizedJurisdiction !== 'all' &&
      !src.jurisdiction.toLowerCase().includes(normalizedJurisdiction)
    ) {
      return false;
    }
    if (normalizedQuery) {
      const hay = `${src.title} ${src.authority} ${src.jurisdiction} ${src.coverageNote} ${src.url}`.toLowerCase();
      if (!hay.includes(normalizedQuery)) return false;
    }
    return true;
  });
}

/**
 * Resolves the relevant authority, appeal ladder, deadline profile, fallback flag,
 * and source-health warnings for a chosen scheme/state/issue combination.
 */
export function resolveAppealPathway({
  schemeId = 'sdrf_ndrf_relief',
  stateId = 'all_india',
  issueId = 'delayed',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const scheme = SCHEMES.find((item) => item.id === schemeId) || SCHEMES[0];
  const state = STATE_PROFILES.find((item) => item.id === stateId) || STATE_PROFILES[0];
  const issue = ISSUE_TYPES.find((item) => item.id === issueId) || ISSUE_TYPES[0];

  const sourceIdSet = new Set([...scheme.sourceIds, ...state.sourceIds]);
  const sources = Array.from(sourceIdSet)
    .map((id) => getSourceById(id, referenceDate))
    .filter(Boolean);

  const staleSources = sources.filter((src) => src.effectiveStatus === 'stale');
  const unavailableSources = sources.filter((src) => src.effectiveStatus === 'unavailable');
  const conflictingSources = sources.filter((src) => src.effectiveStatus === 'conflicting');
  const incompleteSources = sources.filter((src) => src.effectiveStatus === 'incomplete');

  const baseProfile = scheme.deadlineProfile;
  const effectiveDeadlineProfile =
    scheme.channelType === 'government_relief' && state.deadlineOverride
      ? state.deadlineOverride
      : baseProfile;

  const conflictRows = [...(effectiveDeadlineProfile.conflictingOptions || [])];
  if (
    state.deadlineOverride &&
    scheme.channelType !== 'government_relief' &&
    state.deadlineOverride.kind === 'conflicting'
  ) {
    // Preserve state portal host discrepancy note without overriding scheme-specific timelines.
    conflictRows.push(...(state.deadlineOverride.conflictingOptions || []));
  }

  const appealSteps = scheme.appealLadder.map((step) => ({
    ...step,
    source: getSourceById(step.sourceId, referenceDate),
    highlightedForIssue:
      (issue.id === 'delayed' && (step.tier === 1 || step.tier === 3)) ||
      (issue.id === 'rejected' && (step.tier === 2 || step.tier === 3 || step.tier === 4)) ||
      (issue.id === 'recorded_incorrectly' && (step.tier === 1 || step.tier === 2)),
  }));

  const warnings = [];
  if (state.isFallback) {
    warnings.push({
      kind: 'fallback',
      title: 'All-India baseline fallback active',
      message:
        'Specific State/UT relief orders are not bundled for this selection. Confirm active local orders and portals through the India.gov.in State/UT directory.',
    });
  }
  if (conflictingSources.length > 0 || effectiveDeadlineProfile.kind === 'conflicting') {
    warnings.push({
      kind: 'conflicting',
      title: 'Conflicting official guidance flagged',
      message:
        state.conflictNote ||
        CPGRAMS_CONFLICT_NOTE.summary,
    });
  }
  if (staleSources.length > 0) {
    warnings.push({
      kind: 'stale',
      title: 'Stale source metadata (>180 days)',
      message: `${staleSources.map((src) => src.title).join('; ')} has not been re-verified within ${STALE_AFTER_DAYS} days. Confirm live orders on the official portal.`,
    });
  }
  if (unavailableSources.length > 0) {
    warnings.push({
      kind: 'unavailable',
      title: 'Unavailable official source reference',
      message: `${unavailableSources.map((src) => src.title).join('; ')} is marked unavailable or unconfirmed. Do not rely on cached copies from that link.`,
    });
  }
  if (incompleteSources.length > 0) {
    warnings.push({
      kind: 'incomplete',
      title: 'Incomplete local deadline schedule',
      message: `${incompleteSources.map((src) => src.title).join('; ')} lacks consolidated local appeal deadlines here. Verify the active district Government Order/GR.`,
    });
  }

  return {
    scheme,
    state,
    issue,
    channelType: scheme.channelType,
    isFallback: state.isFallback,
    competentAuthority: `${scheme.competentAuthorityBaseline} (State/UT desk: ${state.department})`,
    appealSteps,
    deadlineProfile: {
      ...effectiveDeadlineProfile,
      source: getSourceById(effectiveDeadlineProfile.sourceId, referenceDate),
      conflictingOptions: conflictRows.map((opt) => ({
        ...opt,
        source: getSourceById(opt.sourceId, referenceDate),
      })),
    },
    cpgramsConflict:
      scheme.channelType !== 'insurance' ? CPGRAMS_CONFLICT_NOTE : null,
    rtiReference: RTI_TIMELINE_REFERENCE,
    sources,
    staleSources,
    unavailableSources,
    conflictingSources,
    incompleteSources,
    warnings,
    flags: {
      isLegalDetermination: ALLOW_LEGAL_DETERMINATION,
      isEligibilityDecision: ALLOW_ELIGIBILITY_DECISION,
      guaranteesOutcome: ALLOW_PAYOUT_PROMISE,
    },
  };
}

/**
 * Returns the tailored evidence checklist for the selected scheme and issue.
 */
export function getEvidenceChecklist({
  schemeId = 'sdrf_ndrf_relief',
  issueId = 'delayed',
  missingReference = false,
} = {}) {
  const items = EVIDENCE_ITEMS.filter((item) => {
    const schemeMatch = item.schemes === 'all' || item.schemes.includes(schemeId);
    const issueMatch = item.issues === 'all' || item.issues.includes(issueId);
    return schemeMatch && issueMatch;
  });

  if (missingReference) {
    return items.map((item) =>
      item.id === 'ev_missing_ref_note' ? { ...item, required: true } : item,
    );
  }
  return items;
}

/**
 * Evaluates date-driven deadline variations, conflicting windows, and chronology errors.
 * Never produces a legal ruling or guarantees admissibility.
 */
export function evaluateDeadlines({
  schemeId = 'sdrf_ndrf_relief',
  stateId = 'all_india',
  issueId = 'delayed',
  applicationDate = '',
  decisionDate = '',
  appealFiledDate = '',
  statedWindowDays = '',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const pathway = resolveAppealPathway({ schemeId, stateId, issueId, referenceDate });
  const errors = [];
  const notes = [];
  const checkpoints = [];

  const parsedFields = [
    ['applicationDate', 'Application / complaint date', applicationDate],
    ['decisionDate', 'Decision / reply / rejection date', decisionDate],
    ['appealFiledDate', 'Appeal / escalation filed date', appealFiledDate],
  ];

  const valid = {};
  for (const [key, label, raw] of parsedFields) {
    const trimmed = String(raw ?? '').trim();
    if (!trimmed) {
      valid[key] = null;
      continue;
    }
    const ms = parseStrictIsoDate(trimmed);
    if (ms === null) {
      errors.push(`${label} must be a valid calendar date in YYYY-MM-DD format.`);
      valid[key] = null;
    } else {
      valid[key] = trimmed;
    }
  }

  if (valid.applicationDate && valid.decisionDate) {
    if (daysBetweenIso(valid.applicationDate, valid.decisionDate) < 0) {
      errors.push('Decision/reply date cannot be earlier than the application/complaint date.');
    }
  }
  if (valid.decisionDate && valid.appealFiledDate) {
    if (daysBetweenIso(valid.decisionDate, valid.appealFiledDate) < 0) {
      errors.push('Appeal filed date cannot be earlier than the decision/reply date.');
    }
  }
  if (valid.applicationDate && valid.appealFiledDate) {
    if (daysBetweenIso(valid.applicationDate, valid.appealFiledDate) < 0) {
      errors.push('Appeal filed date cannot be earlier than the application/complaint date.');
    }
  }

  let parsedNoticeDays = null;
  const rawDays = String(statedWindowDays ?? '').trim();
  if (rawDays !== '') {
    const numeric = Number(rawDays);
    if (!Number.isInteger(numeric) || numeric < 1 || numeric > 365) {
      errors.push('Notice-stated window days must be a whole number between 1 and 365.');
    } else {
      parsedNoticeDays = numeric;
    }
  }

  const refMs = parseStrictIsoDate(referenceDate);
  const safeRefDate = refMs !== null ? referenceDate : DEFAULT_REFERENCE_DATE;

  // Scheme-specific deadline variation math
  if (schemeId === 'pmfby_insurance') {
    if (valid.applicationDate) {
      const officerTarget = addDaysToIso(valid.applicationDate, 7);
      const elapsed = daysBetweenIso(valid.applicationDate, safeRefDate);
      checkpoints.push({
        label: 'Block / District officer initial review target (7 days)',
        targetDate: officerTarget,
        status: elapsed > 7 ? 'past_target' : 'within_target',
        detail:
          elapsed > 7
            ? `${elapsed} days since submission (past the published 7-day officer target — consider DGRC escalation).`
            : `${elapsed} days since submission (within the published 7-day officer target).`,
      });
    }
    if (valid.decisionDate) {
      const appealDue = addDaysToIso(valid.decisionDate, 15);
      const remaining = daysBetweenIso(safeRefDate, appealDue);
      checkpoints.push({
        label: 'SLGRC appeal filing window after DGRC decision (15 days)',
        targetDate: appealDue,
        status: remaining < 0 ? 'past_window' : remaining <= 5 ? 'urgent_window' : 'open_window',
        detail:
          remaining < 0
            ? `Published 15-day window ended ${Math.abs(remaining)} day(s) ago relative to ${safeRefDate}. Confirm condonation options with SLGRC / NALSA — not a legal ruling.`
            : `${remaining} day(s) remaining relative to ${safeRefDate} under the published 15-day SLGRC appeal window.`,
      });
    } else {
      notes.push('Enter the DGRC decision date to check the published 15-day SLGRC appeal window.');
    }
    if (valid.appealFiledDate) {
      checkpoints.push({
        label: 'SLGRC disposal target (15 days from appeal)',
        targetDate: addDaysToIso(valid.appealFiledDate, 15),
        status: 'info',
        detail: 'Published target for State Level Grievance Redressal Committee disposal.',
      });
    }
  } else if (schemeId === 'dbt_bank_payment_failure') {
    if (valid.applicationDate) {
      const waitEnd = addDaysToIso(valid.applicationDate, 30);
      const elapsed = daysBetweenIso(valid.applicationDate, safeRefDate);
      checkpoints.push({
        label: 'Mandatory bank wait period before RBI CMS (30 days)',
        targetDate: waitEnd,
        status: elapsed >= 30 ? 'wait_complete' : 'waiting',
        detail:
          elapsed >= 30
            ? `30-day wait from bank complaint has elapsed (${elapsed} days). You may check eligibility to file on cms.rbi.org.in.`
            : `${30 - elapsed} day(s) remaining in the 30-day bank wait period (unless you receive an unsatisfactory final reply earlier).`,
      });
      const cmsBaseDate = valid.decisionDate || waitEnd;
      const cmsDue = addDaysToIso(cmsBaseDate, 90);
      const remaining = daysBetweenIso(safeRefDate, cmsDue);
      checkpoints.push({
        label: 'RBI CMS Ombudsman filing check (90 days after bank reply or 30-day wait)',
        targetDate: cmsDue,
        status: remaining < 0 ? 'past_window' : remaining <= 15 ? 'urgent_window' : 'open_window',
        detail:
          remaining < 0
            ? `Published 90-day filing window from ${cmsBaseDate} appears elapsed relative to ${safeRefDate}. Confirm active RBI rules directly on cms.rbi.org.in.`
            : `${remaining} day(s) remaining relative to ${safeRefDate} from ${cmsBaseDate}.`,
      });
    } else if (valid.decisionDate) {
      const cmsDue = addDaysToIso(valid.decisionDate, 90);
      const remaining = daysBetweenIso(safeRefDate, cmsDue);
      checkpoints.push({
        label: 'RBI CMS Ombudsman filing check (90 days after bank final reply)',
        targetDate: cmsDue,
        status: remaining < 0 ? 'past_window' : remaining <= 15 ? 'urgent_window' : 'open_window',
        detail:
          remaining < 0
            ? `90-day window from final reply date appears elapsed relative to ${safeRefDate}.`
            : `${remaining} day(s) remaining relative to ${safeRefDate}.`,
      });
    } else {
      notes.push('Enter the written bank complaint date (or final reply date) to check the 30-day wait and 90-day RBI CMS window.');
    }
  } else {
    // Government relief: order-dependent + CPGRAMS conflicting 21 vs 30 day references
    if (parsedNoticeDays !== null) {
      const anchor = valid.decisionDate || valid.applicationDate;
      if (anchor) {
        const noticeDue = addDaysToIso(anchor, parsedNoticeDays);
        const remaining = daysBetweenIso(safeRefDate, noticeDue);
        checkpoints.push({
          label: `Notice-stated window (${parsedNoticeDays} day(s) entered by you)`,
          targetDate: noticeDue,
          status: remaining < 0 ? 'past_window' : remaining <= 7 ? 'urgent_window' : 'open_window',
          detail:
            remaining < 0
              ? `Counted ${parsedNoticeDays} days from ${anchor} (ended ${Math.abs(remaining)} day(s) ago vs ${safeRefDate}). Verify whether the order counts working days or calendar days.`
              : `Counted ${parsedNoticeDays} days from ${anchor} (${remaining} day(s) remaining vs ${safeRefDate}). Confirm against the printed official notice.`,
        });
      } else {
        notes.push('Enter an application or decision date to calculate against your notice-stated day count.');
      }
    } else {
      notes.push('No universal national filing deadline applies to SDRF/NDRF relief. Enter the day count printed on your written notice if one was provided.');
    }

    if (valid.applicationDate) {
      const cpgrams21 = addDaysToIso(valid.applicationDate, 21);
      const cpgrams30 = addDaysToIso(valid.applicationDate, 30);
      checkpoints.push({
        label: 'CPGRAMS guidance conflict: 21-day target vs 30-day legacy reference',
        targetDate: `${cpgrams21} / ${cpgrams30}`,
        status: 'conflicting',
        detail:
          `If lodged on CPGRAMS on ${valid.applicationDate}, updated DARPG guidance targets ${cpgrams21} (21 days) while older circulars cite ${cpgrams30} (30 days). Both are shown; verify on pgportal.gov.in.`,
      });
    }
    if (valid.decisionDate) {
      const cpgramsAppeal = addDaysToIso(valid.decisionDate, 30);
      const rtiFirstAppeal = addDaysToIso(valid.decisionDate, 30);
      checkpoints.push({
        label: 'CPGRAMS post-closure appeal check (30 days after Poor rating)',
        targetDate: cpgramsAppeal,
        status: 'info',
        detail: `For closed CPGRAMS grievances only (separate from district relief appeals).`,
      });
      checkpoints.push({
        label: 'RTI First Appeal reference (30 days if challenging a PIO reply)',
        targetDate: rtiFirstAppeal,
        status: 'info',
        detail: 'Applies only to formal RTI applications under the RTI Act, 2005 (FAA disposes in 30–45 days; Second Appeal within 90 days).',
      });
    }
  }

  return {
    schemeId,
    stateId,
    issueId,
    referenceDate: safeRefDate,
    deadlineKind: pathway.deadlineProfile.kind,
    hasConflict:
      pathway.deadlineProfile.kind === 'conflicting' ||
      pathway.conflictingSources.length > 0 ||
      pathway.cpgramsConflict !== null,
    conflictingOptions: pathway.deadlineProfile.conflictingOptions,
    cpgramsConflict: pathway.cpgramsConflict,
    rtiReference: pathway.rtiReference,
    errors,
    notes,
    checkpoints,
    flags: {
      isLegalDetermination: ALLOW_LEGAL_DETERMINATION,
      isEligibilityDecision: ALLOW_ELIGIBILITY_DECISION,
      guaranteesOutcome: ALLOW_PAYOUT_PROMISE,
    },
  };
}

/**
 * Analyses reference log entries for missing acknowledgments, duplicate labels,
 * unmasked sensitive identifiers, invalid dates, and out-of-order chronology.
 */
export function analyzeReferenceTracking(
  entries = [],
  { missingReference = false } = {},
) {
  const list = Array.isArray(entries) ? entries : [];
  const warnings = [];
  const seenLabels = new Map();
  let entriesWithRef = 0;
  let lastValidDateMs = null;

  const validatedEntries = list.map((entry, idx) => {
    const labelCheck = validateMaskedReferenceLabel(entry?.maskedLabel || '');
    const office = redactSensitiveText(entry?.office || '', { max: 80, multiline: false });
    const note = redactSensitiveText(entry?.note || '', { max: 240, multiline: false });
    const rawDate = String(entry?.date || '').trim();
    const dateMs = rawDate ? parseStrictIsoDate(rawDate) : null;
    const itemWarnings = [];

    if (!labelCheck.ok) {
      itemWarnings.push(labelCheck.reason);
      warnings.push(`Entry #${idx + 1}: unmasked or sensitive identifier blocked.`);
    } else if (labelCheck.isMissing) {
      itemWarnings.push('No reference label recorded — request a stamped diary/inward receipt.');
    } else {
      entriesWithRef += 1;
      const key = labelCheck.sanitized.toLowerCase();
      if (seenLabels.has(key)) {
        itemWarnings.push('Duplicate masked reference label detected.');
        warnings.push(`Entry #${idx + 1}: duplicate masked label "${labelCheck.sanitized}".`);
      } else {
        seenLabels.set(key, idx);
      }
    }

    if (rawDate && dateMs === null) {
      itemWarnings.push('Invalid calendar date (expected YYYY-MM-DD).');
      warnings.push(`Entry #${idx + 1}: invalid calendar date.`);
    } else if (dateMs !== null) {
      if (lastValidDateMs !== null && dateMs < lastValidDateMs) {
        itemWarnings.push('Date is earlier than the previous logged entry (check chronology).');
        warnings.push(`Entry #${idx + 1}: date appears out of chronological order.`);
      }
      lastValidDateMs = dateMs;
    }

    return {
      id: entry?.id || `ref-${idx + 1}`,
      date: dateMs !== null ? rawDate : '',
      stage: redactSensitiveText(entry?.stage || 'Follow-up', { max: 60, multiline: false }),
      office,
      maskedLabel: labelCheck.ok ? labelCheck.sanitized : labelCheck.sanitized,
      note,
      hasSensitiveIssue: !labelCheck.ok,
      isMissingRef: labelCheck.isMissing,
      itemWarnings,
    };
  });

  const needsMissingRefGuidance = missingReference || entriesWithRef === 0;
  const missingRefGuidance = needsMissingRefGuidance
    ? [
        'Submit a short written status inquiry citing your disaster event date, village/ward, and application month — never rely solely on verbal assurances.',
        'Ask the office counter for a stamped inward / diary number and keep the receipt outside this app.',
        'If no local diary number is provided, log the date, office designation, and outcome here using a plain label such as "Tehsil-Oct-Slip".',
      ]
    : [];

  return {
    entries: validatedEntries,
    totalEntries: validatedEntries.length,
    entriesWithRef,
    missingCount: validatedEntries.filter((e) => e.isMissingRef).length,
    duplicateCount: warnings.filter((w) => w.includes('duplicate masked label')).length,
    needsMissingRefGuidance,
    missingRefGuidance,
    warnings: Array.from(new Set(warnings)),
  };
}

/**
 * Validates catalog schema integrity: official HTTPS URLs, valid dates,
 * resolvable source IDs, unique IDs, and zero hard-coded phone/email strings.
 */
export function validateCatalogIntegrity(referenceDate = DEFAULT_REFERENCE_DATE) {
  const issues = [];
  const sourceIds = new Set();
  const phoneRe = /(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}|\b1800[\s-]?\d{3}[\s-]?\d{3,4}\b|\b1444\d\b/;
  const emailRe = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;

  for (const src of OFFICIAL_SOURCES) {
    if (sourceIds.has(src.id)) issues.push(`Duplicate source id: ${src.id}`);
    sourceIds.add(src.id);
    if (!isValidOfficialUrl(src.url)) {
      issues.push(`Invalid or non-official URL on source ${src.id}: ${src.url}`);
    }
    if (parseStrictIsoDate(src.lastVerifiedAt) === null) {
      issues.push(`Invalid lastVerifiedAt on source ${src.id}: ${src.lastVerifiedAt}`);
    }
  }

  for (const scheme of SCHEMES) {
    for (const id of scheme.sourceIds) {
      if (!sourceIds.has(id)) issues.push(`Unknown sourceId "${id}" in scheme ${scheme.id}`);
    }
    for (const step of scheme.appealLadder) {
      if (!sourceIds.has(step.sourceId)) {
        issues.push(`Unknown sourceId "${step.sourceId}" in scheme ${scheme.id} tier ${step.tier}`);
      }
    }
    if (!sourceIds.has(scheme.deadlineProfile.sourceId)) {
      issues.push(`Unknown deadline sourceId in scheme ${scheme.id}`);
    }
  }

  for (const state of STATE_PROFILES) {
    for (const id of state.sourceIds) {
      if (!sourceIds.has(id)) issues.push(`Unknown sourceId "${id}" in state ${state.id}`);
    }
    if (state.deadlineOverride) {
      if (!sourceIds.has(state.deadlineOverride.sourceId)) {
        issues.push(`Unknown override sourceId in state ${state.id}`);
      }
      for (const opt of state.deadlineOverride.conflictingOptions || []) {
        if (!sourceIds.has(opt.sourceId)) {
          issues.push(`Unknown conflicting option sourceId "${opt.sourceId}" in state ${state.id}`);
        }
      }
    }
  }

  const serialized = JSON.stringify({
    SCHEMES,
    STATE_PROFILES,
    OFFICIAL_SOURCES,
    EVIDENCE_ITEMS,
  });
  if (phoneRe.test(serialized)) {
    issues.push('Catalog appears to contain a hard-coded phone/helpline number.');
  }
  if (emailRe.test(serialized)) {
    issues.push('Catalog appears to contain a hard-coded email address.');
  }

  return {
    ok: issues.length === 0,
    schemaVersion: CATALOG_SCHEMA_VERSION,
    referenceDate,
    counts: {
      schemes: SCHEMES.length,
      states: STATE_PROFILES.length,
      sources: OFFICIAL_SOURCES.length,
      evidenceItems: EVIDENCE_ITEMS.length,
    },
    issues,
  };
}

/**
 * Builds a structured JSON export payload with strict redaction & disclaimers.
 */
export function buildJsonSummary({
  schemeId,
  stateId,
  issueId,
  checkedIds = [],
  missingReference = false,
  references = [],
  deadlineInputs = {},
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const pathway = resolveAppealPathway({ schemeId, stateId, issueId, referenceDate });
  const checklist = getEvidenceChecklist({ schemeId, issueId, missingReference });
  const checkedSet = new Set(checkedIds);
  const deadlines = evaluateDeadlines({
    schemeId,
    stateId,
    issueId,
    ...deadlineInputs,
    referenceDate,
  });
  const tracking = analyzeReferenceTracking(references, { missingReference });

  return {
    schemaVersion: CATALOG_SCHEMA_VERSION,
    generatedOn: referenceDate,
    disclaimer: NON_ADJUDICATION_DISCLAIMER,
    flags: {
      isLegalDetermination: ALLOW_LEGAL_DETERMINATION,
      isEligibilityDecision: ALLOW_ELIGIBILITY_DECISION,
      guaranteesOutcome: ALLOW_PAYOUT_PROMISE,
    },
    scope: {
      scheme: pathway.scheme.name,
      channelType: pathway.channelType,
      state: pathway.state.name,
      stateFallback: pathway.isFallback,
      issue: pathway.issue.label,
      competentAuthority: pathway.competentAuthority,
    },
    warnings: pathway.warnings,
    appealSteps: pathway.appealSteps.map((step) => ({
      tier: step.tier,
      title: step.title,
      action: step.action,
      escalationTrigger: step.escalationTrigger,
      sourceUrl: step.source?.safeHref || '',
    })),
    deadlineAssessment: {
      kind: deadlines.deadlineKind,
      hasConflict: deadlines.hasConflict,
      errors: deadlines.errors,
      notes: deadlines.notes,
      checkpoints: deadlines.checkpoints,
      conflictingOptions: deadlines.conflictingOptions.map((opt) => ({
        label: opt.label,
        windowText: opt.windowText,
        note: opt.note,
        sourceUrl: opt.source?.safeHref || '',
      })),
    },
    evidenceChecklist: checklist.map((item) => ({
      id: item.id,
      label: item.label,
      checked: checkedSet.has(item.id),
      keepOfflineOnly: item.keepOfflineOnly,
    })),
    referenceTracking: {
      missingReferenceDeclared: missingReference,
      entries: tracking.entries,
      missingRefGuidance: tracking.missingRefGuidance,
      warnings: tracking.warnings,
    },
    sources: pathway.sources.map((src) => ({
      id: src.id,
      title: src.title,
      url: src.safeHref,
      jurisdiction: src.jurisdiction,
      lastVerifiedAt: src.lastVerifiedAt,
      status: src.effectiveStatus,
    })),
  };
}

/**
 * Builds a plain-text summary suitable for download or offline printing.
 */
export function buildPlainTextSummary(params = {}) {
  const data = buildJsonSummary(params);
  const lines = [
    'EMERGENCY COMPENSATION APPEAL & DELAYED RELIEF GRIEVANCE CASE PACKET',
    '====================================================================',
    data.disclaimer,
    '',
    `Generated on: ${data.generatedOn} | Schema: v${data.schemaVersion}`,
    `Scheme: ${data.scope.scheme} (${data.scope.channelType})`,
    `State/UT: ${data.scope.state}${data.scope.stateFallback ? ' [All-India fallback]' : ''}`,
    `Issue: ${data.scope.issue}`,
    `Relevant Authority: ${data.scope.competentAuthority}`,
    '',
  ];

  if (data.warnings.length > 0) {
    lines.push('UNCERTAINTY & SOURCE WARNINGS');
    lines.push('-----------------------------');
    for (const w of data.warnings) {
      lines.push(`- [${w.kind.toUpperCase()}] ${w.title}: ${w.message}`);
    }
    lines.push('');
  }

  lines.push('PUBLISHED APPEAL / ESCALATION STEPS');
  lines.push('-----------------------------------');
  for (const step of data.appealSteps) {
    lines.push(`${step.tier}. ${step.title}`);
    lines.push(`   Action: ${step.action}`);
    lines.push(`   Trigger: ${step.escalationTrigger}`);
    if (step.sourceUrl) lines.push(`   Source: ${step.sourceUrl}`);
  }
  lines.push('');

  lines.push('DEADLINE CHECK (NOT A LEGAL RULING)');
  lines.push('-----------------------------------');
  for (const err of data.deadlineAssessment.errors) {
    lines.push(`- [INPUT ERROR] ${err}`);
  }
  for (const cp of data.deadlineAssessment.checkpoints) {
    lines.push(`- ${cp.label}: ${cp.targetDate} — ${cp.detail}`);
  }
  for (const note of data.deadlineAssessment.notes) {
    lines.push(`- Note: ${note}`);
  }
  lines.push('');

  lines.push('EVIDENCE CHECKLIST (KEEP DOCUMENTS OFFLINE)');
  lines.push('--------------------------------------------');
  for (const item of data.evidenceChecklist) {
    lines.push(`[${item.checked ? 'x' : ' '}] ${item.label}${item.keepOfflineOnly ? ' (Offline only)' : ''}`);
  }
  lines.push('');

  lines.push('MASKED REFERENCE TRACKING');
  lines.push('-------------------------');
  if (data.referenceTracking.entries.length === 0) {
    lines.push('No tracking entries logged yet.');
  } else {
    for (const entry of data.referenceTracking.entries) {
      lines.push(
        `- ${entry.date || 'No date'} | ${entry.stage} | ${entry.office || 'Office not noted'} | Ref: ${entry.maskedLabel || 'MISSING'} | ${entry.note}`,
      );
    }
  }
  for (const g of data.referenceTracking.missingRefGuidance) {
    lines.push(`  * Missing-reference step: ${g}`);
  }
  lines.push('');

  lines.push('OFFICIAL SOURCES');
  lines.push('----------------');
  for (const src of data.sources) {
    lines.push(
      `- [${src.status.toUpperCase()}] ${src.title} | ${src.jurisdiction} | Verified: ${src.lastVerifiedAt} | ${src.url}`,
    );
  }

  return lines.join('\n');
}

/**
 * Builds a spreadsheet-safe CSV summary (CWE-1236 formula-injection neutralized).
 */
export function buildCsvSummary(params = {}) {
  const data = buildJsonSummary(params);
  const rows = [
    ['Section', 'Item', 'Status_or_Date', 'Details', 'Source_URL'],
    ['Disclaimer', 'Non-adjudication notice', data.generatedOn, data.disclaimer, ''],
    ['Scope', 'Scheme', data.scope.channelType, data.scope.scheme, ''],
    ['Scope', 'State/UT', data.scope.stateFallback ? 'fallback' : 'profiled', data.scope.state, ''],
    ['Scope', 'Authority', data.scope.issue, data.scope.competentAuthority, ''],
  ];

  for (const step of data.appealSteps) {
    rows.push(['Appeal Step', `Tier ${step.tier}: ${step.title}`, 'published', `${step.action} | Trigger: ${step.escalationTrigger}`, step.sourceUrl]);
  }
  for (const cp of data.deadlineAssessment.checkpoints) {
    rows.push(['Deadline', cp.label, cp.targetDate, cp.detail, '']);
  }
  for (const item of data.evidenceChecklist) {
    rows.push(['Evidence', item.label, item.checked ? 'Ready' : 'Pending', item.keepOfflineOnly ? 'Keep offline only' : 'Preparation note', '']);
  }
  for (const entry of data.referenceTracking.entries) {
    rows.push(['Reference Log', entry.stage, entry.date || 'No date', `${entry.office} | Ref: ${entry.maskedLabel || 'MISSING'} | ${entry.note}`, '']);
  }
  for (const src of data.sources) {
    rows.push(['Source', src.title, `${src.status} (${src.lastVerifiedAt})`, src.jurisdiction, src.url]);
  }

  return rows.map((row) => row.map((cell) => sanitizeCsvCell(cell)).join(',')).join('\n');
}
