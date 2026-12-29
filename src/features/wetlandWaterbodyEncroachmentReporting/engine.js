/**
 * @file engine.js
 * @description Pure domain logic for Issue #7318:
 * - Source freshness & data-quality evaluation (never hides missing/conflicting/expired/unavailable)
 * - Jurisdiction-aware authority routing & uncertainty preservation
 * - Tailored evidence checklist builder
 * - Linked rules/fees/deadlines view
 * - Filtering, sanitized local entry creation, redacted draft summary & safe exports
 */

import {
  AGING_AFTER_DAYS,
  DEFAULT_REFERENCE_DATE,
  EXPIRED_AFTER_DAYS,
  RECORD_PROVENANCE_TYPES,
  STALE_AFTER_DAYS,
  daysBetweenIsoDates,
  isValidIsoDate,
  validateApproximateCoords,
  validateReportEntrySchema,
} from './schema.js';
import {
  CATALOG_METADATA,
  EMERGENCY_CALLOUT,
  ENCROACHMENT_TYPES,
  EVIDENCE_CHECKLIST,
  OFFICIAL_SOURCES,
  RULES_FEES_DEADLINES,
  STATE_PROFILES,
  WATERBODY_TYPES,
} from './catalog.js';
import {
  csvEscapeCell,
  redactSensitiveText,
  safeOfficialHttpsUrl,
  sanitizePlainLine,
  validateMaskedReference,
} from './privacy.js';

const FRESHNESS_LABELS = Object.freeze({
  verified: 'Verified',
  aging: 'Aging (>90 days)',
  stale: 'Stale (>180 days)',
  expired: 'Expired (>365 days)',
  conflicting: 'Conflicting records',
  missing: 'Missing / Unverified',
  unavailable: 'Unavailable / No live API',
});

/**
 * Evaluates source freshness and data quality relative to a reference date.
 * Preserves explicit catalog flags (`conflicting`, `missing`, `unavailable`)
 * and upgrades age-based degradation (`aging`, `stale`, `expired`).
 */
export function evaluateSourceFreshness(
  source,
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  if (!source || typeof source !== 'object') {
    return {
      status: 'missing',
      label: FRESHNESS_LABELS.missing,
      ageDays: null,
      needsCaution: true,
      summary: 'Source record is missing or malformed.',
    };
  }

  const safeUrl = source.sourceUrl ? safeOfficialHttpsUrl(source.sourceUrl) : null;

  if (source.catalogStatus === 'unavailable') {
    return {
      status: 'unavailable',
      label: FRESHNESS_LABELS.unavailable,
      ageDays: isValidIsoDate(source.lastVerifiedDate)
        ? daysBetweenIsoDates(source.lastVerifiedDate, referenceDate)
        : null,
      needsCaution: true,
      summary:
        'Live integration or official endpoint is unavailable. Use the offline/district office fallback.',
    };
  }

  if (source.catalogStatus === 'conflicting') {
    return {
      status: 'conflicting',
      label: FRESHNESS_LABELS.conflicting,
      ageDays: isValidIsoDate(source.lastVerifiedDate)
        ? daysBetweenIsoDates(source.lastVerifiedDate, referenceDate)
        : null,
      needsCaution: true,
      summary:
        'Conflicting official disclosures noted for this jurisdiction. Verify with both concerned offices.',
    };
  }

  if (source.catalogStatus === 'missing' || !safeUrl) {
    return {
      status: 'missing',
      label: FRESHNESS_LABELS.missing,
      ageDays: null,
      needsCaution: true,
      summary: source.sourceUrl && !safeUrl
        ? 'Link blocked because it did not pass HTTPS/official-domain validation.'
        : 'No verified official URL is stored yet. Do not guess URLs; use the fallback office.',
    };
  }

  if (!isValidIsoDate(source.lastVerifiedDate)) {
    return {
      status: 'missing',
      label: FRESHNESS_LABELS.missing,
      ageDays: null,
      needsCaution: true,
      summary: 'Last-verified date is missing or invalid; treat details as unverified.',
    };
  }

  const ageDays = daysBetweenIsoDates(source.lastVerifiedDate, referenceDate);
  if (ageDays === null || ageDays < 0) {
    return {
      status: 'conflicting',
      label: FRESHNESS_LABELS.conflicting,
      ageDays,
      needsCaution: true,
      summary:
        'Verification date appears to be in the future relative to the reference date; verify manually.',
    };
  }

  if (ageDays > EXPIRED_AFTER_DAYS) {
    return {
      status: 'expired',
      label: FRESHNESS_LABELS.expired,
      ageDays,
      needsCaution: true,
      summary: `Last verified ${ageDays} days ago (>365 days). Re-verify directly before relying on this link.`,
    };
  }
  if (ageDays > STALE_AFTER_DAYS) {
    return {
      status: 'stale',
      label: FRESHNESS_LABELS.stale,
      ageDays,
      needsCaution: true,
      summary: `Last verified ${ageDays} days ago (>180 days). Confirm current rules directly with the authority.`,
    };
  }
  if (ageDays > AGING_AFTER_DAYS) {
    return {
      status: 'aging',
      label: FRESHNESS_LABELS.aging,
      ageDays,
      needsCaution: true,
      summary: `Last verified ${ageDays} days ago (>90 days). Check for recent amendments or portal changes.`,
    };
  }

  return {
    status: 'verified',
    label: FRESHNESS_LABELS.verified,
    ageDays,
    needsCaution: false,
    summary: `Verified ${ageDays} days ago on an allowlisted official HTTPS domain.`,
  };
}

/**
 * Enriches an official source with computed freshness and validated HTTPS URL.
 */
export function enrichSource(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  return {
    ...source,
    safeUrl: source?.sourceUrl ? safeOfficialHttpsUrl(source.sourceUrl) : null,
    freshness: evaluateSourceFreshness(source, referenceDate),
  };
}

/**
 * Summarizes counts across all freshness statuses for UI health indicators.
 */
export function summarizeSourceHealth(
  sources = OFFICIAL_SOURCES,
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  const counts = {
    total: 0,
    verified: 0,
    aging: 0,
    stale: 0,
    expired: 0,
    conflicting: 0,
    missing: 0,
    unavailable: 0,
    cautionCount: 0,
  };
  for (const src of sources) {
    const freshness = evaluateSourceFreshness(src, referenceDate);
    counts.total += 1;
    counts[freshness.status] = (counts[freshness.status] || 0) + 1;
    if (freshness.needsCaution) counts.cautionCount += 1;
  }
  return counts;
}

/**
 * Attaches source details and freshness status to every rule, fee, and deadline row.
 */
export function buildLinkedRulesFeesDeadlines(
  referenceDate = DEFAULT_REFERENCE_DATE,
  sourceList = OFFICIAL_SOURCES,
) {
  const byId = new Map(sourceList.map((s) => [s.id, enrichSource(s, referenceDate)]));
  return RULES_FEES_DEADLINES.map((item) => {
    const source = byId.get(item.sourceId) || null;
    const effectiveStatus =
      item.status === 'missing' || item.status === 'unavailable'
        ? item.status
        : source?.freshness?.status || item.status || 'missing';
    return {
      ...item,
      effectiveStatus,
      source,
      safeUrl: source?.safeUrl || null,
    };
  });
}

/**
 * Tailors the evidence checklist by waterbody type and encroachment type.
 */
export function buildEvidenceChecklist({
  waterbodyTypeId = 'notified_wetland',
  encroachmentTypeId = 'land_filling_debris',
  notificationStatus = 'unknown_uncertain',
  mapCertainty = 'partial_or_buffer_uncertain',
} = {}) {
  const encroachment =
    ENCROACHMENT_TYPES.find((e) => e.id === encroachmentTypeId) ||
    ENCROACHMENT_TYPES[0];
  const priorityIds = new Set(encroachment.suggestedEvidence || []);

  if (waterbodyTypeId === 'notified_wetland') {
    priorityIds.add('notification_brief_doc');
  }
  if (waterbodyTypeId === 'coastal_estuarine') {
    priorityIds.add('forest_crz_check');
  }
  if (
    notificationStatus === 'unknown_uncertain' ||
    notificationStatus === 'conflicting_records' ||
    mapCertainty !== 'clear_overlap'
  ) {
    priorityIds.add('rti_record_request');
    priorityIds.add('cadastral_map_reference');
  }

  return EVIDENCE_CHECKLIST.map((item) => ({
    ...item,
    isPriority: priorityIds.has(item.id),
  })).sort((a, b) => Number(b.isPriority) - Number(a.isPriority));
}

/**
 * Jurisdiction-aware routing engine preserving uncertainty and authority overlaps.
 */
export function resolveAuthorityWorkflow({
  stateCode = 'KL',
  districtId = '',
  waterbodyTypeId = 'notified_wetland',
  encroachmentTypeId = 'land_filling_debris',
  notificationStatus = 'unknown_uncertain',
  mapCertainty = 'partial_or_buffer_uncertain',
  urgencyLevel = 'ongoing_alteration',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const stateProfile =
    STATE_PROFILES.find((s) => s.code === stateCode) ||
    STATE_PROFILES.find((s) => s.code === 'OTHER');

  const district =
    stateProfile.districts.find((d) => d.id === districtId) ||
    stateProfile.districts[0];

  const waterbody =
    WATERBODY_TYPES.find((w) => w.id === waterbodyTypeId) || WATERBODY_TYPES[0];

  const encroachment =
    ENCROACHMENT_TYPES.find((e) => e.id === encroachmentTypeId) ||
    ENCROACHMENT_TYPES[0];

  const isStateFallback = stateProfile.code === 'OTHER' || stateCode !== stateProfile.code;
  const uncertaintyFlags = [];
  const overlappingAuthorities = [];
  const recommendedSteps = [];

  if (urgencyLevel === 'active_emergency') {
    recommendedSteps.push(
      `Immediate safety first: contact emergency helplines (${EMERGENCY_CALLOUT.channels[0]}; ${EMERGENCY_CALLOUT.channels[1]}) before preparing any document workflow.`,
    );
  }

  // Primary authority branching
  let primaryAuthority = stateProfile.districtBodyLabel;
  let secondaryAuthority = stateProfile.authorityName;
  let routeMode = 'standard_complaint';

  if (waterbody.id === 'notified_wetland' || notificationStatus === 'ramsar_or_notified') {
    primaryAuthority = `${stateProfile.authorityName} & ${stateProfile.districtBodyLabel}`;
    secondaryAuthority = 'MoEFCC (Wetlands Division) / National Green Tribunal (for statutory escalation)';
  } else if (waterbody.id === 'urban_lake_tank') {
    primaryAuthority = 'Municipal Corporation / Urban Lake or Development Authority & District Collectorate';
    secondaryAuthority = `${stateProfile.authorityName} (if Wetland Rules apply)`;
    overlappingAuthorities.push('Municipal Body / ULB', 'Water Resources / Irrigation Dept.', 'Revenue Dept.');
  } else if (waterbody.id === 'rural_pond_johad') {
    primaryAuthority = 'Gram Panchayat / Block Development Office & Tehsil Revenue Office';
    secondaryAuthority = 'District Collectorate / Minor Irrigation Department';
    overlappingAuthorities.push('Gram Panchayat', 'Tehsil / Revenue Dept.', 'Minor Irrigation Dept.');
  } else if (waterbody.id === 'stormwater_drain_feeder') {
    primaryAuthority = 'Municipal Engineering / Stormwater Drain Dept. or Irrigation Department';
    secondaryAuthority = 'District Collectorate (Disaster Management / Revenue)';
    overlappingAuthorities.push('Municipal Drain Dept.', 'Irrigation / WRD', 'Revenue Survey Dept.');
  } else if (waterbody.id === 'river_floodplain') {
    primaryAuthority = 'State Irrigation / Flood Control Dept. & District Collectorate';
    secondaryAuthority = `${stateProfile.authorityName} / CPCB or SPCB (if dumping/discharge)`;
    overlappingAuthorities.push('Irrigation / Flood Control', 'Revenue Dept.', 'District Disaster Authority');
  } else if (waterbody.id === 'coastal_estuarine') {
    primaryAuthority = 'State Coastal Zone Management Authority (SCZMA) & Forest Department (if mangroves)';
    secondaryAuthority = `${stateProfile.authorityName} & District Collectorate`;
    overlappingAuthorities.push('SCZMA (CRZ)', 'Forest / Mangrove Division', 'State Wetland Authority');
  }

  if (encroachment.involvesPollutionBoard) {
    overlappingAuthorities.push('State Pollution Control Board (SPCB) / CPCB');
  }

  // Record-verification-first branching when uncertainty is high
  if (
    encroachment.id === 'unverified_boundary_dispute' ||
    notificationStatus === 'unknown_uncertain' ||
    notificationStatus === 'conflicting_records' ||
    mapCertainty === 'map_outdated_or_scale_mismatch' ||
    mapCertainty === 'no_public_map_found'
  ) {
    routeMode = 'verify_records_first';
    recommendedSteps.push(
      'Verify official status first: request the latest Gazette notification, Brief Document, or certified revenue/survey map before asserting illegal encroachment.',
    );
  }

  // Explicit uncertainty flags
  if (isStateFallback) {
    uncertaintyFlags.push({
      level: 'warning',
      code: 'state_portal_unverified',
      message:
        'No state-specific portal URL is verified in this catalog for your selected state/UT. Confirm the competent authority and filing mode directly with the District Collectorate.',
    });
  }
  if (notificationStatus === 'brief_doc_draft') {
    uncertaintyFlags.push({
      level: 'warning',
      code: 'draft_notification',
      message:
        'Draft Brief Document stage: boundaries are NOT yet final legally notified limits. Frame any representation as a boundary/conservation concern.',
    });
  } else if (notificationStatus === 'mapped_only_unnotified') {
    uncertaintyFlags.push({
      level: 'info',
      code: 'mapped_not_notified',
      message:
        'Being visible on a satellite wetland atlas does not by itself confirm statutory Wetlands Rules notification. Cross-check local tank/revenue laws.',
    });
  } else if (notificationStatus === 'unknown_uncertain') {
    uncertaintyFlags.push({
      level: 'warning',
      code: 'notification_unknown',
      message:
        'Legal/notification status is uncertain. Preserve this uncertainty in your complaint and ask the authority to confirm the statutory classification.',
    });
  } else if (notificationStatus === 'conflicting_records') {
    uncertaintyFlags.push({
      level: 'alert',
      code: 'conflicting_records',
      message:
        'Conflicting official records flagged. Submit copies/dates of BOTH records and request written reconciliation rather than treating one map as conclusive.',
    });
  }

  if (mapCertainty !== 'clear_overlap') {
    uncertaintyFlags.push({
      level: 'warning',
      code: 'map_uncertainty',
      message:
        mapCertainty === 'partial_or_buffer_uncertain'
          ? 'Partial or buffer-zone match: buffer widths and FTL lines vary by state/notification and require official survey confirmation.'
          : mapCertainty === 'map_outdated_or_scale_mismatch'
            ? 'Map date or scale mismatch: note image/map capture dates and request a ground-truthed survey check.'
            : 'No public map found: rely on public landmarks and request the official village/lake map via RTI or the district survey office.',
    });
  }

  if (overlappingAuthorities.length > 0) {
    uncertaintyFlags.push({
      level: 'info',
      code: 'overlapping_jurisdiction',
      message: `Multiple offices may share custodianship (${[...new Set(overlappingAuthorities)].join(', ')}). Sending a copy to the District Collectorate helps avoid misrouting.`,
    });
  }

  // Standard actionable steps
  recommendedSteps.push(
    'Compare authoritative maps (Wetlands of India, VEDAS/SAC, Bhuvan, or certified revenue maps) and save capture dates.',
    `Prepare factual, privacy-safe evidence for "${encroachment.label}" without entering private fenced land or publishing personal data.`,
    `Submit directly via the official channel for ${primaryAuthority} and store the official acknowledgement/diary number privately.`,
    'If no verified response arrives, file an RTI query requesting inspection records, survey maps, and Action-Taken Report (ATR).',
  );

  // Collect linked sources with freshness checks
  const sourceIdSet = new Set([
    ...(stateProfile.sourceIds || []),
    ...(waterbody.sourceIds || []),
    'src-wetlands-india',
    'src-pgportal',
    'src-rtionline',
    'src-cadastral-unavailable',
  ]);
  if (encroachment.involvesPollutionBoard) sourceIdSet.add('src-cpcb');
  if (urgencyLevel === 'ongoing_alteration' || waterbody.id === 'river_floodplain') {
    sourceIdSet.add('src-ngt');
  }

  const linkedSources = OFFICIAL_SOURCES.filter((s) => sourceIdSet.has(s.id)).map((s) =>
    enrichSource(s, referenceDate),
  );

  const staleOrRiskySources = linkedSources.filter((s) => s.freshness.needsCaution);
  if (staleOrRiskySources.length > 0) {
    uncertaintyFlags.push({
      level: 'warning',
      code: 'stale_or_unverified_sources',
      message: `${staleOrRiskySources.length} linked source(s) are aging, stale, expired, conflicting, missing, or unavailable. Check each source card's offline fallback.`,
    });
  }

  const checklist = buildEvidenceChecklist({
    waterbodyTypeId: waterbody.id,
    encroachmentTypeId: encroachment.id,
    notificationStatus,
    mapCertainty,
  });

  return {
    stateProfile,
    district,
    waterbody,
    encroachment,
    notificationStatus,
    mapCertainty,
    urgencyLevel,
    routeMode,
    primaryAuthority,
    secondaryAuthority,
    overlappingAuthorities: [...new Set(overlappingAuthorities)],
    uncertaintyFlags,
    recommendedSteps,
    linkedSources,
    checklist,
    emergencyCallout: urgencyLevel === 'active_emergency' ? EMERGENCY_CALLOUT : null,
    isStateFallback,
    referenceDate,
    liveStatusAvailable: false,
    disclaimer: CATALOG_METADATA.disclaimer,
  };
}

/**
 * Filters official sources by query, tier, kind, state, and freshness status.
 */
export function filterOfficialSources(
  sources = OFFICIAL_SOURCES,
  {
    query = '',
    tier = 'all',
    kind = 'all',
    stateCode = 'all',
    status = 'all',
    referenceDate = DEFAULT_REFERENCE_DATE,
  } = {},
) {
  const q = sanitizePlainLine(query, 120).toLowerCase();
  return sources
    .map((src) => enrichSource(src, referenceDate))
    .filter((src) => {
      if (tier !== 'all' && src.tier !== tier) return false;
      if (kind !== 'all' && src.kind !== kind) return false;
      if (stateCode !== 'all' && src.stateCode !== 'ALL' && src.stateCode !== stateCode) {
        return false;
      }
      if (status !== 'all' && src.freshness.status !== status) return false;
      if (q) {
        const haystack = [
          src.title,
          src.authority,
          src.geography,
          src.caveat,
          src.ruleVersion,
          src.fallbackChannel,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
}

/**
 * Filters user-saved follow-up log entries.
 */
export function filterReportEntries(
  entries = [],
  { query = '', stateCode = 'all', stageId = 'all', provenance = 'all' } = {},
) {
  const q = sanitizePlainLine(query, 120).toLowerCase();
  return entries.filter((entry) => {
    if (stateCode !== 'all' && entry.stateCode !== stateCode) return false;
    if (stageId !== 'all' && entry.stageId !== stageId) return false;
    if (provenance !== 'all' && entry.provenance !== provenance) return false;
    if (q) {
      const hay = [
        entry.maskedRef,
        entry.waterbodyLabel,
        entry.districtLabel,
        entry.observationNotes,
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

/**
 * Validates, redacts sensitive data, and constructs a local-only report entry.
 */
export function createSanitizedReportEntry(rawInput = {}) {
  const refCheck = validateMaskedReference(rawInput.maskedRef);
  const coordCheck = validateApproximateCoords(rawInput.approxCoords);

  const districtClean = redactSensitiveText(sanitizePlainLine(rawInput.districtLabel, 80));
  const labelClean = redactSensitiveText(sanitizePlainLine(rawInput.waterbodyLabel, 120));
  const notesClean = redactSensitiveText(sanitizePlainLine(rawInput.observationNotes, 800));
  const ackClean = redactSensitiveText(sanitizePlainLine(rawInput.acknowledgementRef, 40));

  const candidate = {
    id: sanitizePlainLine(rawInput.id, 64) || `wwer-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    maskedRef: refCheck.value,
    stateCode: sanitizePlainLine(rawInput.stateCode, 8).toUpperCase(),
    districtLabel: districtClean.sanitized,
    waterbodyTypeId: sanitizePlainLine(rawInput.waterbodyTypeId, 48),
    encroachmentTypeId: sanitizePlainLine(rawInput.encroachmentTypeId, 48),
    notificationStatus: sanitizePlainLine(rawInput.notificationStatus, 40),
    mapCertainty: sanitizePlainLine(rawInput.mapCertainty, 40),
    stageId: sanitizePlainLine(rawInput.stageId, 32) || 'map_check',
    observedDate: sanitizePlainLine(rawInput.observedDate, 10),
    followUpDueDate: sanitizePlainLine(rawInput.followUpDueDate, 10),
    waterbodyLabel: labelClean.sanitized,
    approxCoords: coordCheck.value,
    observationNotes: notesClean.sanitized,
    acknowledgementRef: ackClean.sanitized,
    provenance: RECORD_PROVENANCE_TYPES.USER_ENTERED,
    isIllustrativeSample: false,
    officiallyConfirmed: false,
  };

  const schemaCheck = validateReportEntrySchema(candidate);
  const errors = { ...schemaCheck.errors };
  if (!refCheck.valid) errors.maskedRef = refCheck.error;
  if (!coordCheck.valid) errors.approxCoords = coordCheck.error;

  const redactedFindings = [
    ...districtClean.detected,
    ...labelClean.detected,
    ...notesClean.detected,
    ...ackClean.detected,
  ];

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors, entry: null, redactedFindings };
  }

  return { ok: true, errors: {}, entry: candidate, redactedFindings };
}

/**
 * Checks whether a local follow-up reminder date is overdue.
 */
export function isFollowUpOverdue(entry, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!entry || entry.stageId === 'closed_external') return false;
  if (!isValidIsoDate(entry.followUpDueDate)) return false;
  const daysPast = daysBetweenIsoDates(entry.followUpDueDate, referenceDate);
  return daysPast !== null && daysPast > 0;
}

/**
 * Builds a plain-language, redacted draft summary for the citizen to review
 * and submit manually on an official portal or at a district office.
 */
export function buildComplaintSummaryDraft(entry, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!entry) return '';
  const plan = resolveAuthorityWorkflow({
    stateCode: entry.stateCode,
    waterbodyTypeId: entry.waterbodyTypeId,
    encroachmentTypeId: entry.encroachmentTypeId,
    notificationStatus: entry.notificationStatus,
    mapCertainty: entry.mapCertainty,
    referenceDate,
  });

  const safeLabel = redactSensitiveText(entry.waterbodyLabel || '').sanitized;
  const safeDistrict = redactSensitiveText(entry.districtLabel || 'Not specified').sanitized;
  const safeNotes = redactSensitiveText(entry.observationNotes || 'None recorded').sanitized;

  const lines = [
    'DRAFT FACTUAL REPRESENTATION (NOT SUBMITTED — REVIEW BEFORE OFFICIAL FILING)',
    'Source tool: Civic Help Setu (independent informational platform; not a government portal)',
    `Local masked reference: ${entry.maskedRef}`,
    `Record provenance: ${entry.isIllustrativeSample ? 'ILLUSTRATIVE SAMPLE (SYNTHETIC)' : 'User-entered local note (unverified)'}`,
    `Official confirmation status: NOT OFFICIALLY CONFIRMED`,
    '',
    `State / UT: ${plan.stateProfile.name} (${plan.stateProfile.code})`,
    `District / Area label: ${safeDistrict}`,
    `Public waterbody label: ${safeLabel}`,
    `Approximate rounded coords (if provided): ${entry.approxCoords || 'Omitted for privacy'}`,
    `Waterbody category: ${plan.waterbody.label}`,
    `Suspected issue category: ${plan.encroachment.label}`,
    `Date observed: ${entry.observedDate}`,
    `Suggested primary office(s): ${plan.primaryAuthority}`,
    '',
    'Factual observation notes (auto-redacted):',
    safeNotes,
    '',
    'Explicit uncertainty disclosures to preserve:',
    ...plan.uncertaintyFlags.map((f) => `- ${f.message}`),
    '',
    'Requested official action (verify phrasing for your office):',
    '- Kindly verify the current official notification / survey / FTL map for the waterbody above.',
    '- Conduct a site inspection if warranted and confirm whether the observed activity has official authorization.',
    '- Provide a written acknowledgement number and inform how inspection status / records can be accessed.',
    '',
    'Reminder: Attach only necessary evidence from public vantage points. Keep IDs and private phone numbers inside the official portal only.',
  ];

  return lines.join('\n');
}

/**
 * Exports entries as formatted JSON with non-affiliation metadata.
 */
export function exportEntriesAsJson(entries = []) {
  return JSON.stringify(
    {
      exportedFrom: 'Civic Help Setu — Wetland & Waterbody Encroachment Reporting Workflow (#7318)',
      disclaimer: CATALOG_METADATA.disclaimer,
      officiallyConfirmed: false,
      recordCount: entries.length,
      entries,
    },
    null,
    2,
  );
}

/**
 * Exports entries as formula-neutralized CSV (CWE-1236 safe).
 */
export function exportEntriesAsCsv(entries = []) {
  const headers = [
    'maskedRef',
    'provenance',
    'officiallyConfirmed',
    'stateCode',
    'districtLabel',
    'waterbodyLabel',
    'waterbodyTypeId',
    'encroachmentTypeId',
    'notificationStatus',
    'mapCertainty',
    'stageId',
    'observedDate',
    'followUpDueDate',
    'approxCoords',
    'observationNotes',
  ];
  const rows = [headers.map(csvEscapeCell).join(',')];
  for (const entry of entries) {
    rows.push(headers.map((h) => csvEscapeCell(entry[h] ?? '')).join(','));
  }
  return rows.join('\n');
}

/**
 * Exports entries as plain text summary.
 */
export function exportEntriesAsText(entries = [], referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!entries.length) {
    return 'No local follow-up records stored.\n';
  }
  return entries
    .map((entry) => buildComplaintSummaryDraft(entry, referenceDate))
    .join('\n\n============================================================\n\n');
}
