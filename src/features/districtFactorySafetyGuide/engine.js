/**
 * @file engine.js
 * @description Pure, deterministic routing, freshness, notice/record filtering,
 * validation, milestone tracking, and safe CSV export engine for Issue #6457.
 */

import {
  CATALOG_REFERENCE_DATE,
  CONCERN_TYPES,
  CONFIDENTIALITY_CHOICES,
  FRESHNESS_THRESHOLDS,
  INSPECTION_NOTICE_TYPES,
  OFFICIAL_SOURCES,
  SPHERES,
  STATES,
  STATUS_MILESTONES,
  STATUTORY_SAFETY_RECORDS,
} from './catalog.js';
import {
  isSafeAuthorityUrl,
  redactSensitiveText,
  sanitizeCsvCell,
  scanSensitiveInput,
  scanUnsafeClaims,
} from './privacy.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const REFERENCE_ID_RE = /^[A-Za-z0-9/_-]{3,40}$/;

/**
 * Parses a strict calendar ISO date (YYYY-MM-DD) into a UTC timestamp.
 * @param {string | null | undefined} dateStr
 * @returns {number | null}
 */
export function parseStrictIsoDate(dateStr) {
  if (typeof dateStr !== 'string' || !ISO_DATE_RE.test(dateStr.trim())) return null;
  const [y, m, d] = dateStr.trim().split('-').map(Number);
  const ms = Date.UTC(y, m - 1, d);
  const check = new Date(ms);
  if (
    check.getUTCFullYear() !== y ||
    check.getUTCMonth() !== m - 1 ||
    check.getUTCDate() !== d
  ) {
    return null;
  }
  return ms;
}

/**
 * Evaluates source availability and verification-date freshness honestly.
 * Never invents dates or treats non-allowlisted URLs as available.
 * @param {object | null | undefined} source
 * @param {string} [referenceDate]
 */
export function evaluateSourceFreshness(source, referenceDate = CATALOG_REFERENCE_DATE) {
  if (!source || typeof source !== 'object') {
    return {
      status: 'unavailable',
      isAvailable: false,
      ageDays: null,
      label: 'Source unavailable',
      warning: 'Official source metadata is missing. Verify directly via india.gov.in/directory.',
    };
  }

  const safeUrl = isSafeAuthorityUrl(source.url);
  if (!safeUrl) {
    return {
      status: 'unavailable',
      isAvailable: false,
      ageDays: null,
      label: 'Source link unavailable / unverified host',
      warning: 'Link suppressed because it is missing, non-HTTPS, or not on an allowlisted official domain.',
    };
  }

  if (!source.lastVerifiedDate) {
    return {
      status: 'missing_date',
      isAvailable: true,
      ageDays: null,
      label: 'Verification date not recorded',
      warning: 'Live page check date is not recorded yet — confirm current notice/contact directly on the official portal.',
    };
  }

  const verifiedMs = parseStrictIsoDate(source.lastVerifiedDate);
  const refMs = parseStrictIsoDate(referenceDate);
  if (verifiedMs === null || refMs === null) {
    return {
      status: 'invalid_date',
      isAvailable: true,
      ageDays: null,
      label: 'Invalid verification date',
      warning: 'Recorded verification date could not be parsed — confirm directly on the official portal.',
    };
  }

  const ageDays = Math.floor((refMs - verifiedMs) / 86_400_000);
  if (ageDays < 0) {
    return {
      status: 'invalid_date',
      isAvailable: true,
      ageDays,
      label: 'Future date — verify',
      warning: 'Verification date appears ahead of the reference date; verify live page directly.',
    };
  }

  if (ageDays >= FRESHNESS_THRESHOLDS.staleDays) {
    return {
      status: 'stale',
      isAvailable: true,
      ageDays,
      label: `Stale (${ageDays} days since check)`,
      warning: 'Over 180 days since last recorded check — re-verify link, office hours, and forms before relying.',
    };
  }

  if (ageDays >= FRESHNESS_THRESHOLDS.agingDays) {
    return {
      status: 'aging',
      isAvailable: true,
      ageDays,
      label: `Aging (${ageDays} days since check)`,
      warning: 'Over 90 days since last recorded check — confirm current rules on the official portal.',
    };
  }

  return {
    status: 'fresh',
    isAvailable: true,
    ageDays,
    label: `Verified ${source.lastVerifiedDate}`,
    warning: '',
  };
}

/**
 * Enriches an official source record with freshness metadata and safe URL flag.
 * @param {string} sourceId
 * @param {object} [sourceMap]
 * @param {string} [referenceDate]
 */
export function resolveSource(
  sourceId,
  sourceMap = OFFICIAL_SOURCES,
  referenceDate = CATALOG_REFERENCE_DATE,
) {
  const source = sourceMap && typeof sourceMap === 'object' ? sourceMap[sourceId] : null;
  const freshness = evaluateSourceFreshness(source, referenceDate);
  if (!source) {
    return {
      id: String(sourceId || 'unknown'),
      title: 'Unavailable official source reference',
      authority: 'Not available',
      level: 'Unknown',
      jurisdiction: 'Verify via official directory',
      url: null,
      lastVerifiedDate: null,
      roleSummary: 'Source record could not be loaded.',
      safeUrl: false,
      freshness,
    };
  }
  return {
    ...source,
    url: freshness.isAvailable ? source.url : null,
    safeUrl: freshness.isAvailable,
    freshness,
  };
}

/**
 * Computes summary counts across all official sources for stale/unavailable alerts.
 */
export function summarizeSourceHealth(
  sourceMap = OFFICIAL_SOURCES,
  referenceDate = CATALOG_REFERENCE_DATE,
) {
  const list = Object.keys(sourceMap || {}).map((id) =>
    resolveSource(id, sourceMap, referenceDate),
  );
  return list.reduce(
    (acc, item) => {
      acc.total += 1;
      if (item.freshness.status === 'fresh') acc.fresh += 1;
      else if (item.freshness.status === 'aging') acc.aging += 1;
      else if (item.freshness.status === 'stale') acc.stale += 1;
      else if (item.freshness.status === 'missing_date' || item.freshness.status === 'invalid_date') {
        acc.unverifiedDate += 1;
      } else {
        acc.unavailable += 1;
      }
      return acc;
    },
    { total: 0, fresh: 0, aging: 0, stale: 0, unverifiedDate: 0, unavailable: 0 },
  );
}

/**
 * Deterministically routes state, district, sphere, and concern type to official authorities.
 * Never submits complaints, verifies legal eligibility, or promises anonymity/outcomes.
 */
export function getAuthorityRouting({
  stateId = 'maharashtra',
  districtName = '',
  sphereId = 'state_private',
  concernId = 'factory_safety_hazard',
  role = 'worker',
  sourceMap = OFFICIAL_SOURCES,
  referenceDate = CATALOG_REFERENCE_DATE,
} = {}) {
  const state = STATES.find((s) => s.id === stateId) || STATES[STATES.length - 1];
  const sphere = SPHERES.find((s) => s.id === sphereId) || SPHERES[0];
  const concern = CONCERN_TYPES.find((c) => c.id === concernId) || CONCERN_TYPES[0];
  const trimmedDistrict = typeof districtName === 'string' ? districtName.trim() : '';

  const sourceIds = new Set([state.primarySourceId, 'clcStates', 'shramSuvidha']);
  let primaryAuthority = state.inspectorateName;
  let sphereWarning = '';

  if (sphere.id === 'central_sphere') {
    primaryAuthority = 'Central Sphere Inspectorate (DGMS / DGFASLI / CLC(C) via SAMADHAN)';
    sourceIds.add('dgms');
    sourceIds.add('dgfasli');
    sourceIds.add('samadhan');
    sphereWarning =
      'State DISH offices generally do not inspect mines (DGMS) or major-port docks (DGFASLI). Use SAMADHAN for Central Sphere wage/IR disputes.';
  } else if (sphere.id === 'contract_outsourced') {
    sourceIds.add('dgfasli');
    sourceIds.add('samadhan');
    sphereWarning =
      'Critical rule for contract workers: jurisdiction follows the PRINCIPAL EMPLOYER’s sphere (IR Code Sec. 2(b) / OSHWC Code), not only your staffing agency’s address.';
  } else if (sphere.id === 'unsure') {
    sourceIds.add('dgfasli');
    sourceIds.add('moleStates');
    sphereWarning =
      'Confirm Central vs State sphere from your appointment letter, payslip, statutory workplace notice board, or LIN before contacting an office.';
  }

  if (concern.id === 'chemical_pollution_offsite') {
    primaryAuthority = `State Pollution Control Board (SPCB/PCC) + ${state.inspectorateName}`;
    sourceIds.add(state.environmentSourceId);
    sourceIds.add(state.districtSourceId);
    sourceIds.add('sachet');
    sourceIds.add('cpcbDirectory');
  } else if (concern.id === 'accident_dangerous_occurrence') {
    sourceIds.add('emergency112');
    sourceIds.add(state.districtSourceId);
    sourceIds.add('nalsa');
    sourceIds.add('dgfasli');
  } else if (concern.id === 'wage_retaliation_escalation') {
    primaryAuthority =
      sphere.id === 'central_sphere'
        ? 'Chief Labour Commissioner (Central) — SAMADHAN Portal'
        : `State Labour Commissionerate (${state.name}) / CLC(C) if Central Sphere`;
    sourceIds.add('samadhan');
    sourceIds.add('nalsa');
    sourceIds.add('cpgrams');
  } else if (concern.id === 'child_adolescent_labour') {
    primaryAuthority = 'District Nodal Officer (PENCIL Portal) + District Labour / DISH Office';
    sourceIds.add('pencil');
    sourceIds.add('emergency112');
  } else if (concern.id === 'inspection_notice_compliance') {
    sourceIds.add('dgfasli');
    sourceIds.add('indiaCode');
  } else {
    sourceIds.add('indiaCode');
    sourceIds.add('nalsa');
  }

  const sources = Array.from(sourceIds).map((id) =>
    resolveSource(id, sourceMap, referenceDate),
  );

  const districtDisplay = trimmedDistrict
    ? `${trimmedDistrict}, ${state.name}`
    : state.isFallback
      ? 'Select your State/UT on the official CLC(C) directory'
      : `All districts — ${state.name}`;

  const warnings = [];
  if (state.isFallback) {
    warnings.push(
      'You selected Other State / UT. Never substitute another state’s portal — confirm your exact official .gov.in / .nic.in department via the CLC(C) or MoLE directory.',
    );
  }
  if (sphereWarning) warnings.push(sphereWarning);
  const staleOrMissing = sources.filter(
    (s) => s.freshness.status !== 'fresh' && s.freshness.status !== 'aging',
  );
  if (staleOrMissing.length > 0) {
    warnings.push(
      `${staleOrMissing.length} linked source(s) are stale, missing a verification date, or unavailable — confirm live links directly before relying.`,
    );
  }

  return {
    role: role === 'establishment' ? 'establishment' : 'worker',
    state,
    sphere,
    concern,
    districtDisplay,
    primaryAuthority,
    districtNote: state.districtNote,
    variationNote: state.variationNote,
    steps: concern.steps,
    documents: concern.documents,
    confidentialitySummary: concern.confidentialitySummary,
    sources,
    warnings,
    promisesSubmission: false,
    verifiesEligibility: false,
    promisesAnonymity: false,
    promisesEnforcementOutcome: false,
  };
}

/**
 * Filters inspection notice explanations by category and search query.
 */
export function filterInspectionNotices({
  category = 'all',
  query = '',
  sourceMap = OFFICIAL_SOURCES,
  referenceDate = CATALOG_REFERENCE_DATE,
} = {}) {
  const q = typeof query === 'string' ? query.trim().toLowerCase() : '';
  return INSPECTION_NOTICE_TYPES.filter((item) => {
    if (category !== 'all' && item.category !== category) return false;
    if (!q) return true;
    const haystack = [
      item.title,
      item.shortCode,
      item.statutoryBasis,
      item.workerExplanation,
      item.establishmentExplanation,
      ...item.recordsReviewed,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  }).map((item) => ({
    ...item,
    source: resolveSource(item.sourceId, sourceMap, referenceDate),
  }));
}

/**
 * Filters statutory safety records by category and search query.
 */
export function filterStatutoryRecords({
  category = 'all',
  query = '',
  sourceMap = OFFICIAL_SOURCES,
  referenceDate = CATALOG_REFERENCE_DATE,
} = {}) {
  const q = typeof query === 'string' ? query.trim().toLowerCase() : '';
  return STATUTORY_SAFETY_RECORDS.filter((item) => {
    if (category !== 'all' && item.category !== category) return false;
    if (!q) return true;
    const haystack = [
      item.title,
      item.keptBy,
      item.workerAccess,
      item.statutoryBasis,
      item.whatToCheck,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  }).map((item) => ({
    ...item,
    source: resolveSource(item.sourceId, sourceMap, referenceDate),
  }));
}

/**
 * Validates a local-only reference note before saving.
 * Blocks PII, complainant identity markers, unsafe promises, invalid IDs, and bad dates.
 */
export function validateLocalReferenceNote(input, referenceDate = CATALOG_REFERENCE_DATE) {
  const errors = {};
  const referenceId = typeof input?.referenceId === 'string' ? input.referenceId.trim() : '';
  const stateId = typeof input?.stateId === 'string' ? input.stateId.trim() : '';
  const districtName = typeof input?.districtName === 'string' ? input.districtName.trim() : '';
  const department = typeof input?.department === 'string' ? input.department.trim() : '';
  const concernLabel = typeof input?.concernLabel === 'string' ? input.concernLabel.trim() : '';
  const statusId = typeof input?.statusId === 'string' ? input.statusId.trim() : '';
  const confidentialityChoice =
    typeof input?.confidentialityChoice === 'string' ? input.confidentialityChoice.trim() : '';
  const recordedDate = typeof input?.recordedDate === 'string' ? input.recordedDate.trim() : '';
  const lastCheckedDate =
    typeof input?.lastCheckedDate === 'string' ? input.lastCheckedDate.trim() : '';
  const note = typeof input?.note === 'string' ? input.note.trim() : '';

  if (!referenceId) {
    errors.referenceId = 'Enter a short docket/reference code (e.g., LOCAL-REF-01 or portal ticket ID).';
  } else if (!REFERENCE_ID_RE.test(referenceId)) {
    errors.referenceId = 'Use 3–40 letters, numbers, hyphens, underscores, or slashes only (no spaces or personal emails).';
  } else if (scanSensitiveInput(referenceId).hasSensitiveData) {
    errors.referenceId = 'Do not place Aadhaar, phone, PAN, or personal identifiers inside the reference ID.';
  }

  if (!STATES.some((s) => s.id === stateId)) {
    errors.stateId = 'Select a valid State / UT profile.';
  }

  if (districtName.length > 80) {
    errors.districtName = 'Keep district label under 80 characters.';
  } else if (scanSensitiveInput(districtName).hasSensitiveData) {
    errors.districtName = 'Remove personal phone, email, or ID numbers from district.';
  }

  if (!department) {
    errors.department = 'Enter the target department or office (e.g., State DISH).';
  } else if (scanSensitiveInput(department).hasSensitiveData) {
    errors.department = 'Remove personal contact details from the department field.';
  }

  if (!concernLabel) {
    errors.concernLabel = 'Provide a brief, non-identifying summary of the safety issue or notice.';
  } else if (concernLabel.length > 140) {
    errors.concernLabel = 'Keep the summary concise (under 140 characters).';
  } else {
    const pii = scanSensitiveInput(concernLabel);
    if (pii.hasSensitiveData) {
      errors.concernLabel = `Remove sensitive info (${pii.matches.join(', ')}) so complainant identity is never exposed.`;
    }
    const unsafe = scanUnsafeClaims(concernLabel);
    if (unsafe.hasUnsafeClaim) {
      errors.concernLabel = unsafe.message;
    }
  }

  if (!STATUS_MILESTONES.some((m) => m.id === statusId)) {
    errors.statusId = 'Select a valid status milestone.';
  }

  if (!CONFIDENTIALITY_CHOICES.some((c) => c.id === confidentialityChoice)) {
    errors.confidentialityChoice = 'Select the confidentiality mode that applies.';
  }

  const refMs = parseStrictIsoDate(referenceDate);
  const recMs = parseStrictIsoDate(recordedDate);
  if (recMs === null) {
    errors.recordedDate = 'Enter a valid calendar date in YYYY-MM-DD format.';
  } else if (refMs !== null && recMs > refMs) {
    errors.recordedDate = 'Recorded date cannot be in the future.';
  }

  if (lastCheckedDate) {
    const chkMs = parseStrictIsoDate(lastCheckedDate);
    if (chkMs === null) {
      errors.lastCheckedDate = 'Enter a valid calendar date in YYYY-MM-DD format (or leave blank).';
    } else if (refMs !== null && chkMs > refMs) {
      errors.lastCheckedDate = 'Last-checked date cannot be in the future.';
    } else if (recMs !== null && chkMs < recMs) {
      errors.lastCheckedDate = 'Last-checked date cannot be earlier than the recorded date.';
    }
  }

  if (note.length > 400) {
    errors.note = 'Keep notes under 400 characters.';
  } else if (note) {
    const pii = scanSensitiveInput(note);
    if (pii.hasSensitiveData) {
      errors.note = `Remove sensitive info (${pii.matches.join(', ')}) before saving locally.`;
    }
    const unsafe = scanUnsafeClaims(note);
    if (unsafe.hasUnsafeClaim) {
      errors.note = unsafe.message;
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    sanitized: {
      referenceId,
      stateId,
      districtName: redactSensitiveText(districtName),
      department: redactSensitiveText(department),
      concernLabel: redactSensitiveText(concernLabel),
      statusId,
      confidentialityChoice,
      recordedDate,
      lastCheckedDate,
      note: redactSensitiveText(note),
    },
  };
}

/**
 * Returns milestone info for a given status ID, falling back to step 1 safely.
 */
export function getMilestoneById(statusId) {
  return STATUS_MILESTONES.find((m) => m.id === statusId) || STATUS_MILESTONES[0];
}

/**
 * Exports local reference notes to CWE-1236-safe, PII-redacted CSV.
 */
export function exportNotesToCsv(notes = []) {
  const headers = [
    'Reference ID',
    'State',
    'District',
    'Department',
    'Summary (Non-Identifying)',
    'Milestone',
    'Confidentiality Mode',
    'Recorded Date',
    'Last Checked Date',
    'Sample Record',
    'Note',
  ];
  const rows = [headers.map(sanitizeCsvCell).join(',')];
  for (const item of notes) {
    const stateName = STATES.find((s) => s.id === item.stateId)?.name || item.stateId || '';
    const milestone = getMilestoneById(item.statusId).label;
    const conf =
      CONFIDENTIALITY_CHOICES.find((c) => c.id === item.confidentialityChoice)?.label ||
      item.confidentialityChoice ||
      '';
    rows.push(
      [
        item.referenceId,
        stateName,
        item.districtName,
        item.department,
        item.concernLabel,
        milestone,
        conf,
        item.recordedDate,
        item.lastCheckedDate || '',
        item.isSample ? 'YES [Sample — Privacy-Safe]' : 'NO',
        item.note || '',
      ]
        .map(sanitizeCsvCell)
        .join(','),
    );
  }
  return rows.join('\n');
}
