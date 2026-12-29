/**
 * @file engine.js
 * @description Pure deterministic logic for Issue #7335:
 * - Verification freshness evaluation (verified / aging / stale / unavailable)
 * - Transparency checks for missing, conflicting, expired, and unavailable details
 * - Jurisdiction-aware centre filtering, accessibility matching, and routing workflows
 * - Local feedback validation, privacy redaction, and descriptive summary (never
 *   producing fake government performance scores or live status claims)
 * - Safe correction-report draft builder & CWE-1236 CSV exporter
 */

import {
  ACCESSIBILITY_FEATURES,
  AGING_AFTER_DAYS,
  DEFAULT_REFERENCE_DATE,
  STALE_AFTER_DAYS,
  isIsoDate,
  validateCorrectionDraftSchema,
  validateFeedbackEntrySchema,
} from './schema.js';
import {
  buildSafeCsvContent,
  redactSensitiveText,
  sanitizePlainLine,
  validateMaskedReference,
} from './privacy.js';
import {
  JURISDICTIONS,
  OFFICIAL_SOURCES,
  SERVICE_CATEGORIES,
  SERVICE_CENTRES,
} from './catalog.js';

const MS_PER_DAY = 86400000;

export function getSourceById(sourceId) {
  return OFFICIAL_SOURCES.find((source) => source.id === sourceId) || null;
}

export function getJurisdictionByCode(stateCode) {
  return (
    JURISDICTIONS.find((j) => j.code === stateCode) ||
    JURISDICTIONS.find((j) => j.code === 'OTHER')
  );
}

export function evaluateFreshness(lastVerified, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!lastVerified) {
    return {
      status: 'unavailable',
      ageDays: null,
      label: 'Verification date unavailable',
      needsWarning: true,
    };
  }
  if (!isIsoDate(lastVerified) || !isIsoDate(referenceDate)) {
    return {
      status: 'incomplete',
      ageDays: null,
      label: 'Invalid verification date',
      needsWarning: true,
    };
  }
  const verifiedMs = Date.parse(`${lastVerified}T00:00:00Z`);
  const refMs = Date.parse(`${referenceDate}T00:00:00Z`);
  const ageDays = Math.floor((refMs - verifiedMs) / MS_PER_DAY);

  if (ageDays < 0) {
    return {
      status: 'incomplete',
      ageDays,
      label: 'Future verification date — needs review',
      needsWarning: true,
    };
  }
  if (ageDays > STALE_AFTER_DAYS) {
    return {
      status: 'stale',
      ageDays,
      label: `Expired / Stale (${ageDays} days ago)`,
      needsWarning: true,
    };
  }
  if (ageDays > AGING_AFTER_DAYS) {
    return {
      status: 'aging',
      ageDays,
      label: `Aging (${ageDays} days ago)`,
      needsWarning: true,
    };
  }
  return {
    status: 'verified',
    ageDays,
    label: `Verified (${ageDays} days ago)`,
    needsWarning: false,
  };
}

export function evaluateCentreQuality(centre, referenceDate = DEFAULT_REFERENCE_DATE) {
  const freshness = evaluateFreshness(centre?.lastVerified, referenceDate);
  const explicitFlags = Array.isArray(centre?.dataFlags) ? centre.dataFlags : [];
  const missingFields = Array.isArray(centre?.missingFields) ? centre.missingFields : [];
  const hasConflict =
    explicitFlags.includes('conflicting') ||
    centre?.feeSchedule?.status === 'conflicting_sources' ||
    Boolean(centre?.conflictNote);
  const hasUnavailable =
    freshness.status === 'unavailable' ||
    explicitFlags.includes('unavailable') ||
    centre?.feeSchedule?.status === 'unavailable';
  const hasExpired = freshness.status === 'stale' || explicitFlags.includes('stale');
  const hasIncomplete =
    explicitFlags.includes('incomplete') ||
    missingFields.length > 0 ||
    freshness.status === 'incomplete';

  let overallStatus = freshness.status;
  if (hasConflict) overallStatus = 'conflicting';
  else if (hasUnavailable) overallStatus = 'unavailable';
  else if (hasExpired) overallStatus = 'stale';
  else if (hasIncomplete && overallStatus === 'verified') overallStatus = 'incomplete';

  const transparencyWarnings = [];
  if (hasConflict) {
    transparencyWarnings.push(
      centre.conflictNote ||
        'Sources disagree on one or more details. Verify directly on the official portal.',
    );
  }
  if (hasUnavailable) {
    transparencyWarnings.push(
      'One or more details (or dated verification) are unavailable in this snapshot.',
    );
  }
  if (hasExpired) {
    transparencyWarnings.push(
      `Last verified more than ${STALE_AFTER_DAYS} days ago. Confirm hours, fees, and eligibility before travelling.`,
    );
  } else if (freshness.status === 'aging') {
    transparencyWarnings.push(
      `Verification is ${freshness.ageDays} days old. Recheck official portal notices before your visit.`,
    );
  }
  if (missingFields.length > 0) {
    transparencyWarnings.push(`Missing official details: ${missingFields.join('; ')}.`);
  }

  return {
    overallStatus,
    freshness,
    hasConflict,
    hasUnavailable,
    hasExpired,
    hasIncomplete,
    transparencyWarnings,
  };
}

export function filterAndSortCentres({
  centres = SERVICE_CENTRES,
  stateCode = 'ALL',
  centreType = 'ALL',
  serviceId = 'ALL',
  accessibilityRequired = [],
  qualityFilter = 'ALL',
  searchQuery = '',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const safeQuery = sanitizePlainLine(searchQuery, 120).toLowerCase();
  const requiredAccess = Array.isArray(accessibilityRequired)
    ? accessibilityRequired.filter((id) => ACCESSIBILITY_FEATURES.some((f) => f.id === id))
    : [];

  const enriched = centres.map((centre) => ({
    ...centre,
    quality: evaluateCentreQuality(centre, referenceDate),
    sources: (centre.sourceIds || []).map(getSourceById).filter(Boolean),
    feeSource: getSourceById(centre.feeSchedule?.sourceId),
    grievanceSource: getSourceById(centre.grievanceChannel?.sourceId),
  }));

  const filtered = enriched.filter((centre) => {
    if (stateCode !== 'ALL') {
      const matchesState =
        centre.stateCode === stateCode ||
        (stateCode !== 'OTHER' && centre.stateCode === 'OTHER');
      if (!matchesState) return false;
    }
    if (centreType !== 'ALL' && centre.centreType !== centreType) return false;
    if (
      serviceId !== 'ALL' &&
      !(centre.supportedServiceIds || []).includes(serviceId)
    ) {
      return false;
    }
    if (requiredAccess.length > 0) {
      const satisfiesAll = requiredAccess.every(
        (featureId) => centre.accessibility?.[featureId] === 'confirmed',
      );
      if (!satisfiesAll) return false;
    }
    if (qualityFilter !== 'ALL' && centre.quality.overallStatus !== qualityFilter) {
      return false;
    }
    if (safeQuery) {
      const haystack = [
        centre.name,
        centre.jurisdiction,
        centre.districtLabel,
        centre.stateCode,
        centre.feeSchedule?.summary,
        centre.grievanceChannel?.authority,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(safeQuery)) return false;
    }
    return true;
  });

  const statusRank = {
    verified: 0,
    aging: 1,
    incomplete: 2,
    conflicting: 3,
    stale: 4,
    unavailable: 5,
  };

  return filtered.sort((a, b) => {
    // Prefer exact state match before All-India fallback when a state is chosen
    if (stateCode !== 'ALL') {
      const aExact = a.stateCode === stateCode ? 0 : 1;
      const bExact = b.stateCode === stateCode ? 0 : 1;
      if (aExact !== bExact) return aExact - bExact;
    }
    const rankDiff =
      (statusRank[a.quality.overallStatus] ?? 9) -
      (statusRank[b.quality.overallStatus] ?? 9);
    if (rankDiff !== 0) return rankDiff;
    return a.name.localeCompare(b.name);
  });
}

export function buildRoutingWorkflow({
  stateCode = 'KA',
  serviceId = 'revenue_certificates',
  centreId = '',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const jurisdiction = getJurisdictionByCode(stateCode);
  const service =
    SERVICE_CATEGORIES.find((s) => s.id === serviceId) || SERVICE_CATEGORIES[0];
  const matchingCentres = filterAndSortCentres({
    stateCode: jurisdiction.code,
    serviceId: service.id,
    referenceDate,
  });

  const selectedCentre =
    matchingCentres.find((c) => c.id === centreId) || matchingCentres[0] || null;

  const portalSource = getSourceById(jurisdiction.primaryPortalSourceId);
  const serviceSource = getSourceById(service.officialSourceId);
  const centralGrievance = getSourceById('src_pgportal');
  const rtiSource = getSourceById('src_rtionline');

  const sourceList = [];
  const seenIds = new Set();
  for (const s of [
    portalSource,
    serviceSource,
    ...(selectedCentre?.sources || []),
    centralGrievance,
    rtiSource,
  ]) {
    if (s && !seenIds.has(s.id)) {
      seenIds.add(s.id);
      sourceList.push({
        ...s,
        freshness: evaluateFreshness(s.lastVerified, referenceDate),
      });
    }
  }

  const checklistItems = service.typicalDocuments.map((text, idx) => ({
    id: `${service.id}-doc-${idx + 1}`,
    text,
    note: 'Confirm exact accepted list on the official portal before travelling.',
  }));

  const followUpSteps = [
    {
      step: 1,
      title: 'Verify centre & portal rate card before visiting',
      detail: `Open ${portalSource?.title || 'your official state portal'} to confirm active centre status, hours, and notified statutory vs facilitation charges.`,
    },
    {
      step: 2,
      title: 'Carry copies & keep originals in your possession',
      detail: 'Bring photocopies matching the portal checklist and never hand over OTPs, bank PINs, or original IDs to informal intermediaries.',
    },
    {
      step: 3,
      title: 'Demand a computerised acknowledgement & fee receipt',
      detail: 'Ensure the slip shows your application/token number, date, statutory fee paid, and notified SLA delivery timeline.',
    },
    {
      step: 4,
      title: 'Escalate transparently if delayed or overcharged',
      detail: jurisdiction.grievanceSummary,
    },
  ];

  const warnings = [];
  if (selectedCentre?.quality?.transparencyWarnings?.length) {
    warnings.push(...selectedCentre.quality.transparencyWarnings);
  }
  const portalFreshness = evaluateFreshness(portalSource?.lastVerified, referenceDate);
  if (portalFreshness.needsWarning) {
    warnings.push(
      `Primary portal source (${portalSource?.title || 'unknown'}) status: ${portalFreshness.label}. Confirm live details before acting.`,
    );
  }

  return {
    jurisdiction,
    service,
    selectedCentre,
    matchingCentres,
    checklistItems,
    followUpSteps,
    officialSources: sourceList,
    warnings: [...new Set(warnings)],
    isLiveIntegrated: false,
    referenceDate,
  };
}

export function buildSourceFreshnessSummary(
  sources = OFFICIAL_SOURCES,
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  const counts = {
    total: sources.length,
    verified: 0,
    aging: 0,
    stale: 0,
    incomplete: 0,
    unavailable: 0,
  };
  const enriched = sources.map((source) => {
    const freshness = evaluateFreshness(source.lastVerified, referenceDate);
    const key = Object.hasOwn(counts, freshness.status)
      ? freshness.status
      : 'incomplete';
    counts[key] += 1;
    return { ...source, freshness };
  });
  return { counts, sources: enriched };
}

export function prepareFeedbackEntry(rawInput) {
  const errors = [];
  const refCheck = validateMaskedReference(rawInput?.maskedReference);
  if (!refCheck.valid) errors.push(refCheck.reason);

  const summaryRedacted = redactSensitiveText(sanitizePlainLine(rawInput?.summary, 420));
  const feeRedacted = redactSensitiveText(sanitizePlainLine(rawInput?.feeObservedNote, 200));
  const accessRedacted = redactSensitiveText(sanitizePlainLine(rawInput?.accessibilityNote, 200));

  const redactionFindings = [
    ...summaryRedacted.findings,
    ...feeRedacted.findings,
    ...accessRedacted.findings,
  ];

  const candidate = {
    id:
      sanitizePlainLine(rawInput?.id, 64) ||
      `local-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    maskedReference: refCheck.valid ? refCheck.normalized : '',
    stateCode: sanitizePlainLine(rawInput?.stateCode, 8).toUpperCase(),
    centreId: sanitizePlainLine(rawInput?.centreId, 80),
    categoryId: sanitizePlainLine(rawInput?.categoryId, 48),
    outcomeTag: sanitizePlainLine(rawInput?.outcomeTag, 48),
    visitDate: sanitizePlainLine(rawInput?.visitDate, 10),
    summary: summaryRedacted.sanitized,
    feeObservedNote: feeRedacted.sanitized,
    accessibilityNote: accessRedacted.sanitized,
    provenance: 'user_entered',
    isIllustrativeSample: false,
    officiallyConfirmed: false,
  };

  const schemaCheck = validateFeedbackEntrySchema(candidate);
  const allErrors = [...errors, ...schemaCheck.errors];
  return {
    valid: allErrors.length === 0,
    errors: [...new Set(allErrors)],
    entry: candidate,
    redactedCount: redactionFindings.reduce((acc, f) => acc + f.count, 0),
    redactionFindings,
  };
}

export function buildFeedbackSummary(entries = []) {
  const safeEntries = Array.isArray(entries) ? entries : [];
  const userEnteredCount = safeEntries.filter((e) => !e.isIllustrativeSample).length;
  const sampleCount = safeEntries.filter((e) => e.isIllustrativeSample).length;
  const byCategory = {};
  for (const entry of safeEntries) {
    byCategory[entry.categoryId] = (byCategory[entry.categoryId] || 0) + 1;
  }
  return {
    total: safeEntries.length,
    userEnteredCount,
    sampleCount,
    byCategory,
    disclaimer:
      'Descriptive local/sample count only. Not an official government performance rating or statistically representative score.',
  };
}

export function buildCorrectionDraft(rawInput) {
  const descRedacted = redactSensitiveText(sanitizePlainLine(rawInput?.description, 700));
  const urlCheckText = sanitizePlainLine(rawInput?.suggestedOfficialUrl, 240);
  const report = {
    issueType: sanitizePlainLine(rawInput?.issueType, 48),
    targetId: sanitizePlainLine(rawInput?.targetId, 100),
    jurisdictionLabel: sanitizePlainLine(rawInput?.jurisdictionLabel, 80),
    suggestedOfficialUrl: urlCheckText,
    description: descRedacted.sanitized,
  };
  const check = validateCorrectionDraftSchema(report);
  const urlError =
    urlCheckText && !/^https:\/\/[a-z0-9.-]+\.(?:gov\.in|nic\.in)(?:\/.*)?$/i.test(urlCheckText)
      ? 'Suggested correction URL should be an HTTPS .gov.in or .nic.in official link.'
      : '';
  const errors = urlError ? [...check.errors, urlError] : check.errors;

  const lines = [
    'Civic Help Setu — Directory Correction Draft (Local — Not Sent Automatically)',
    `Issue Type: ${report.issueType || 'unspecified'}`,
    `Target Record ID: ${report.targetId || 'unspecified'}`,
    `Jurisdiction: ${report.jurisdictionLabel || 'unspecified'}`,
    `Suggested Official URL: ${report.suggestedOfficialUrl || '(none provided)'}`,
    `Discrepancy Details: ${report.description}`,
    'Verification Policy: Only HTTPS official government sources (.gov.in / .nic.in) are accepted after manual review.',
    'Privacy Note: Do not attach Aadhaar, phone numbers, bank details, or private names.',
  ];

  return {
    valid: errors.length === 0,
    errors,
    report,
    redactedCount: descRedacted.findings.reduce((acc, f) => acc + f.count, 0),
    draftText: lines.join('\n'),
  };
}

export function exportFeedbackToCsv(entries = []) {
  const headers = [
    'Masked Reference',
    'State/UT',
    'Centre ID',
    'Category',
    'Outcome',
    'Visit Date',
    'Summary',
    'Fee Note',
    'Accessibility Note',
    'Provenance',
    'Officially Confirmed',
  ];
  const rows = (Array.isArray(entries) ? entries : []).map((entry) => [
    entry.maskedReference,
    entry.stateCode,
    entry.centreId,
    entry.categoryId,
    entry.outcomeTag,
    entry.visitDate,
    entry.summary,
    entry.feeObservedNote || '',
    entry.accessibilityNote || '',
    entry.isIllustrativeSample ? 'illustrative_sample' : 'user_entered_local',
    'NO',
  ]);
  return buildSafeCsvContent(headers, rows);
}
