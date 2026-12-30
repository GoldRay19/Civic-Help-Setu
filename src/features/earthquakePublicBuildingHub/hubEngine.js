/**
 * @file hubEngine.js
 * @description Pure deterministic engine for Issue #8025:
 * - Source freshness & availability evaluation
 * - Resource filtering & hub view model aggregation
 * - Building ownership / local authority routing (including unclear & overlapping ownership)
 * - Structured visible-damage report validation (incomplete submissions + safety warnings)
 * - Duplicate report detection (exact & possible duplicates)
 * - Privacy-safe report normalization & TXT / CSV / JSON exports
 */

import {
  BUILDING_CATEGORIES,
  DAMAGE_CHECKLIST_BY_ID,
  FRESHNESS_LABELS,
  FRESHNESS_THRESHOLDS,
  OWNERSHIP_TYPES,
  STATE_OPTIONS,
  daysBetweenIsoDates,
  normalizeReferenceDate,
  parseIsoDateUtc,
} from './schema.js';
import {
  OWNERSHIP_ROUTING_PROFILES,
  RESOURCE_RECORDS,
} from './catalog.js';
import {
  applyLocationPrecision,
  csvEscapeCell,
  detectUnsafeEntrySignal,
  maskNoticeRef,
  redactSensitiveText,
  safeOfficialUrl,
  stripForbiddenExportKeys,
} from './privacy.js';

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'near', 'from', 'with', 'that', 'this', 'building',
  'public', 'area', 'ward', 'road', 'block', 'sector', 'city', 'town',
  'opposite', 'beside', 'outside', 'only', 'observed', 'visible',
]);

function getOptionLabel(list, value, key = 'id') {
  const found = list.find((item) => item[key] === value);
  return found ? found.label || found.name : value || 'Not specified';
}

function tokenizeNormalized(text) {
  const cleaned = String(text || '')
    .toLowerCase()
    .replace(/\[redacted[^\]]*\]/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ');
  return new Set(
    cleaned
      .split(/\s+/)
      .filter((token) => token.length >= 2 && !STOP_WORDS.has(token))
  );
}

function jaccardSimilarity(setA, setB) {
  if (setA.size === 0 && setB.size === 0) return 0;
  let intersection = 0;
  for (const item of setA) {
    if (setB.has(item)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union > 0 ? intersection / union : 0;
}

/**
 * Evaluates source freshness and metadata integrity deterministically.
 */
export function evaluateSourceFreshness(record = {}, referenceDate) {
  const refDate = normalizeReferenceDate(referenceDate);
  const status = String(record.verificationStatus || '').trim();
  const category = String(record.category || 'default');
  const threshold = FRESHNESS_THRESHOLDS[category] || FRESHNESS_THRESHOLDS.default;

  if (status === 'unavailable' || status === 'not_indexed_live') {
    return {
      code: 'unavailable',
      label: FRESHNESS_LABELS.unavailable,
      ageDays: null,
      needsAttention: true,
      isUnavailable: true,
      isStale: false,
    };
  }

  if (status === 'conflicting') {
    return {
      code: 'conflicting',
      label: FRESHNESS_LABELS.conflicting,
      ageDays: daysBetweenIsoDates(record.lastVerifiedDate, refDate),
      needsAttention: true,
      isUnavailable: false,
      isStale: false,
    };
  }

  if (record.sourceUrl && !safeOfficialUrl(record.sourceUrl)) {
    return {
      code: 'invalid_url',
      label: FRESHNESS_LABELS.invalid_url,
      ageDays: null,
      needsAttention: true,
      isUnavailable: true,
      isStale: false,
    };
  }

  if (!record.sourceUrl || !record.issuingAuthority || !record.jurisdiction) {
    return {
      code: 'incomplete',
      label: FRESHNESS_LABELS.incomplete,
      ageDays: null,
      needsAttention: true,
      isUnavailable: false,
      isStale: false,
    };
  }

  if (!record.lastVerifiedDate || parseIsoDateUtc(record.lastVerifiedDate) === null) {
    return {
      code: 'incomplete',
      label: FRESHNESS_LABELS.incomplete,
      ageDays: null,
      needsAttention: true,
      isUnavailable: false,
      isStale: false,
    };
  }

  const ageDays = daysBetweenIsoDates(record.lastVerifiedDate, refDate);
  if (ageDays === null || ageDays < 0) {
    return {
      code: 'future_date',
      label: FRESHNESS_LABELS.future_date,
      ageDays,
      needsAttention: true,
      isUnavailable: false,
      isStale: false,
    };
  }

  if (ageDays > threshold.staleAfterDays || status === 'stale') {
    return {
      code: 'stale',
      label: FRESHNESS_LABELS.stale,
      ageDays,
      needsAttention: true,
      isUnavailable: false,
      isStale: true,
    };
  }

  if (ageDays > threshold.agingAfterDays || status === 'aging') {
    return {
      code: 'aging',
      label: FRESHNESS_LABELS.aging,
      ageDays,
      needsAttention: true,
      isUnavailable: false,
      isStale: false,
    };
  }

  if (status === 'out_of_scope') {
    return {
      code: 'out_of_scope',
      label: FRESHNESS_LABELS.out_of_scope,
      ageDays,
      needsAttention: false,
      isUnavailable: false,
      isStale: false,
    };
  }

  if (status === 'partial') {
    return {
      code: 'partial',
      label: FRESHNESS_LABELS.partial,
      ageDays,
      needsAttention: true,
      isUnavailable: false,
      isStale: false,
    };
  }

  return {
    code: 'verified',
    label: FRESHNESS_LABELS.verified,
    ageDays,
    needsAttention: false,
    isUnavailable: false,
    isStale: false,
  };
}

/**
 * Enriches catalog records with freshness status and safe allowlisted URLs.
 */
export function buildHubViewModel(records = RESOURCE_RECORDS, { referenceDate } = {}) {
  const refDate = normalizeReferenceDate(referenceDate);
  const safeList = Array.isArray(records) ? records : [];

  const enriched = safeList.map((record) => {
    const freshness = evaluateSourceFreshness(record, refDate);
    const verifiedUrl = safeOfficialUrl(record.sourceUrl);
    return Object.freeze({
      ...record,
      safeUrl: verifiedUrl,
      freshness,
    });
  });

  const summary = {
    total: enriched.length,
    verifiedCount: enriched.filter((r) => r.freshness.code === 'verified').length,
    staleCount: enriched.filter((r) => r.freshness.isStale).length,
    agingCount: enriched.filter((r) => r.freshness.code === 'aging').length,
    conflictingCount: enriched.filter((r) => r.freshness.code === 'conflicting').length,
    unavailableCount: enriched.filter((r) => r.freshness.isUnavailable).length,
    incompleteCount: enriched.filter(
      (r) => r.freshness.code === 'incomplete' || r.freshness.code === 'future_date'
    ).length,
  };

  summary.hasStaleOrAging = summary.staleCount > 0 || summary.agingCount > 0;
  summary.hasUnavailableSources = summary.unavailableCount > 0;
  summary.hasConflictingGuidance = summary.conflictingCount > 0;

  return {
    referenceDate: refDate,
    records: enriched,
    summary,
  };
}

/**
 * Filters enriched resource records by category, state/UT, freshness bucket, and search text.
 */
export function filterResources(records = [], filters = {}) {
  const category = filters.category || 'all';
  const stateCode = filters.stateCode || 'ALL';
  const freshnessFilter = filters.freshness || 'all';
  const query = String(filters.query || '').trim().toLowerCase();

  return records.filter((item) => {
    if (category !== 'all' && item.category !== category) return false;
    if (stateCode !== 'ALL') {
      const codes = Array.isArray(item.stateCodes) ? item.stateCodes : ['ALL'];
      if (!codes.includes('ALL') && !codes.includes(stateCode)) return false;
    }
    if (freshnessFilter === 'verified' && item.freshness?.code !== 'verified') return false;
    if (freshnessFilter === 'unavailable' && !item.freshness?.isUnavailable) return false;
    if (
      freshnessFilter === 'attention' &&
      !['aging', 'stale', 'conflicting', 'incomplete', 'future_date', 'partial'].includes(
        item.freshness?.code
      )
    ) {
      return false;
    }
    if (query) {
      const haystack = [
        item.title,
        item.summary,
        item.jurisdiction,
        item.issuingAuthority,
        item.ruleOrNoticeVersion,
        item.gapOrUncertaintyNote,
        item.availabilityNote,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

/**
 * Routes a resident observation to the appropriate authority verification path
 * based on building ownership, overlapping jurisdiction, state/UT, and
 * immediate hazard status. Never invents contacts or turnaround timelines.
 */
export function resolveAuthorityRouting({
  ownershipType = 'unclear_unknown',
  stateCode = 'ALL',
  hasOverlappingJurisdiction = false,
  immediateHazardPresent = false,
} = {}, records = RESOURCE_RECORDS) {
  const isUnclear =
    !ownershipType ||
    ownershipType === 'unclear_unknown' ||
    !OWNERSHIP_ROUTING_PROFILES[ownershipType] ||
    Boolean(hasOverlappingJurisdiction);

  const profileKey =
    !ownershipType || !OWNERSHIP_ROUTING_PROFILES[ownershipType]
      ? 'unclear_unknown'
      : ownershipType;

  const baseProfile = OWNERSHIP_ROUTING_PROFILES[profileKey];
  const unclearProfile = OWNERSHIP_ROUTING_PROFILES.unclear_unknown;

  const escalationSteps = hasOverlappingJurisdiction && profileKey !== 'unclear_unknown'
    ? [
        ...baseProfile.escalationChain,
        'Because overlapping jurisdiction was flagged, confirm custody with your District DDMA (1077) or local Ward Office before filing formally.',
      ]
    : [...baseProfile.escalationChain];

  const byId = new Map(records.map((r) => [r.id, r]));
  const linkIds = new Set(baseProfile.officialLinkIds);
  if (isUnclear) {
    for (const id of unclearProfile.officialLinkIds) linkIds.add(id);
  }
  if (immediateHazardPresent) {
    linkIds.add('erss-112');
  }

  const statePortal =
    stateCode && stateCode !== 'ALL' && stateCode !== 'OTHER'
      ? records.find(
          (r) =>
            r.category === 'control_room' &&
            r.jurisdictionLevel === 'state' &&
            Array.isArray(r.stateCodes) &&
            r.stateCodes.includes(stateCode)
        )
      : null;

  if (statePortal) {
    linkIds.add(statePortal.id);
  }

  const linkedResources = Array.from(linkIds)
    .map((id) => byId.get(id))
    .filter(Boolean)
    .map((r) => ({
      id: r.id,
      title: r.title,
      jurisdiction: r.jurisdiction,
      lastVerifiedDate: r.lastVerifiedDate,
      safeUrl: safeOfficialUrl(r.sourceUrl),
      phones: r.phones || [],
    }));

  const stateNote =
    stateCode === 'OTHER' || stateCode === 'ALL' || !stateCode
      ? 'State-specific portal not pinned for this selection — use IGOD (igod.gov.in) and District DDMA (1077) to verify your state SDMA and municipal authority.'
      : statePortal
        ? `Matched official state portal: ${statePortal.title} (last verified ${statePortal.lastVerifiedDate}).`
        : 'Confirm your local state portal via IGOD (igod.gov.in).';

  return {
    ownershipType: profileKey,
    ownershipLabel: getOptionLabel(OWNERSHIP_TYPES, profileKey),
    isUnclear,
    hasOverlappingJurisdiction: Boolean(hasOverlappingJurisdiction),
    immediateHazardPresent: Boolean(immediateHazardPresent),
    emergencyDirective: immediateHazardPresent
      ? 'Immediate hazard selected: step away from the building and dial 112 directly. Civic Help Setu cannot dispatch responders.'
      : '',
    primaryAuthority:
      hasOverlappingJurisdiction && profileKey !== 'unclear_unknown'
        ? `${baseProfile.primaryAuthority} (overlapping jurisdiction — verify custody)`
        : baseProfile.primaryAuthority,
    escalationSteps,
    disclosureChannel: baseProfile.disclosureChannel,
    stateNote,
    uncertaintyNote: isUnclear
      ? unclearProfile.uncertaintyNote
      : baseProfile.uncertaintyNote,
    linkedResources,
    noInventedTimelinesNote:
      'Inspection availability and response timelines are set by the responsible authority and are not estimated or guaranteed here.',
  };
}

/**
 * Normalizes and sanitizes a visible-damage report draft prior to validation
 * or storage. Always marks the record as local-only and non-certified.
 */
export function buildNormalizedReportDraft(form = {}, { referenceDate, id } = {}) {
  const refDate = normalizeReferenceDate(referenceDate);
  const precision = applyLocationPrecision({
    precisionLevel: form.precisionLevel,
    districtOrCity: form.districtOrCity,
    coarseLocation: form.coarseLocation,
    latitude: form.latitude,
    longitude: form.longitude,
  });

  const safeChecklistIds = Array.from(
    new Set(
      (Array.isArray(form.selectedChecklistIds) ? form.selectedChecklistIds : []).filter(
        (itemId) => Boolean(DAMAGE_CHECKLIST_BY_ID[itemId])
      )
    )
  ).sort();

  const safeDescription = redactSensitiveText(form.description, { max: 400, multiline: false });
  const safeNoticeRef = maskNoticeRef(form.publicNoticeRef);
  const unsafeSignal = detectUnsafeEntrySignal(form.description);

  const routing = resolveAuthorityRouting({
    ownershipType: form.ownershipType || 'unclear_unknown',
    stateCode: form.stateCode || 'ALL',
    hasOverlappingJurisdiction: Boolean(form.hasOverlappingJurisdiction),
    immediateHazardPresent: Boolean(form.immediateHazardPresent),
  });

  const ownershipType =
    form.ownershipType && OWNERSHIP_ROUTING_PROFILES[form.ownershipType]
      ? form.ownershipType
      : '';
  const buildingCategory = BUILDING_CATEGORIES.some((c) => c.id === form.buildingCategory)
    ? form.buildingCategory
    : '';
  const stateCode = STATE_OPTIONS.some((s) => s.code === form.stateCode) ? form.stateCode : '';

  const locationTokens = Array.from(tokenizeNormalized(precision.locationTokenBase)).sort();
  const fingerprint = [
    stateCode || 'na',
    buildingCategory || 'na',
    locationTokens.slice(0, 6).join('-') || 'noloc',
    String(form.observedDate || '').trim() || 'nodate',
  ].join('|');

  return {
    id: id || `draft-${fingerprint}-${safeChecklistIds.slice(0, 3).join('-') || 'none'}`,
    buildingCategory,
    buildingCategoryLabel: getOptionLabel(BUILDING_CATEGORIES, buildingCategory),
    ownershipType,
    ownershipLabel: getOptionLabel(OWNERSHIP_TYPES, ownershipType),
    hasOverlappingJurisdiction: Boolean(form.hasOverlappingJurisdiction),
    stateCode,
    stateName: getOptionLabel(STATE_OPTIONS, stateCode, 'code'),
    precisionLevel: precision.precisionLevel,
    districtOrCity: precision.districtOrCity,
    localityInput: precision.localityInput || '',
    coarseLocation: precision.displayLocation,
    locationTokenBase: precision.locationTokenBase,
    coarseCoords: precision.coarseCoords,
    coordsValid: precision.coordsValid,
    coordsError: precision.coordsError,
    strippedFieldsNote: precision.strippedFieldsNote,
    observedDate: String(form.observedDate || '').trim(),
    selectedChecklistIds: safeChecklistIds,
    selectedChecklistLabels: safeChecklistIds.map((cid) => DAMAGE_CHECKLIST_BY_ID[cid].label),
    noVisibleDamageConfirmed: Boolean(form.noVisibleDamageConfirmed),
    immediateHazardPresent: Boolean(form.immediateHazardPresent),
    safeExteriorConfirmed: Boolean(form.safeExteriorConfirmed),
    description: safeDescription,
    publicNoticeRefMasked: safeNoticeRef,
    unsafeEntryWarning: unsafeSignal.flagged ? unsafeSignal.reason : '',
    routingSummary: {
      primaryAuthority: routing.primaryAuthority,
      isUnclear: routing.isUnclear,
      uncertaintyNote: routing.uncertaintyNote,
    },
    fingerprint,
    savedAtReferenceDate: refDate,
    distinctIncidentConfirmed: Boolean(form.distinctIncidentConfirmed),
    isLocalDraftOnly: true,
    transmitted: false,
    officiallyConfirmed: false,
    isStructuralAssessment: false,
    certifiesBuildingSafe: false,
  };
}

/**
 * Validates a visible-damage report draft for completeness, date bounds,
 * coordinate formatting, and safe exterior observation rules.
 */
export function validateDamageReportDraft(form = {}, { referenceDate } = {}) {
  const refDate = normalizeReferenceDate(referenceDate);
  const normalized = buildNormalizedReportDraft(form, { referenceDate: refDate });
  const errors = {};

  if (!normalized.buildingCategory) {
    errors.buildingCategory = 'Select the type of public building.';
  }
  if (!normalized.ownershipType) {
    errors.ownershipType =
      'Select the building ownership or local authority category (choose "Unclear / disputed / not sure" if unknown).';
  }
  if (!normalized.stateCode || normalized.stateCode === 'ALL') {
    errors.stateCode = 'Select the State or Union Territory where the building is located.';
  }
  if (normalized.precisionLevel === 'district_only') {
    if (normalized.districtOrCity.length < 2) {
      errors.districtOrCity = 'Enter a district or city name (at least 2 characters).';
    }
  } else if (normalized.coarseLocation.length < 3) {
    errors.coarseLocation =
      'Provide a general area, ward, locality, or landmark (no flat/door numbers or personal addresses).';
  }
  if (!normalized.coordsValid && normalized.coordsError) {
    errors.coordinates = normalized.coordsError;
  }

  const obsMs = parseIsoDateUtc(normalized.observedDate);
  const refMs = parseIsoDateUtc(refDate);
  if (obsMs === null) {
    errors.observedDate = 'Enter a valid observation date (YYYY-MM-DD).';
  } else if (refMs !== null && obsMs > refMs) {
    errors.observedDate = `Observation date cannot be after ${refDate}.`;
  }

  if (normalized.selectedChecklistIds.length === 0 && !normalized.noVisibleDamageConfirmed) {
    errors.checklist =
      'Select at least one visible observation from the checklist, or confirm "No visible exterior damage observed from a safe distance".';
  }
  if (!normalized.safeExteriorConfirmed) {
    errors.safeExteriorConfirmed =
      'Confirm that observations were made from a safe public place outside cordons without entering a damaged structure.';
  }

  const warnings = [];
  if (normalized.unsafeEntryWarning) {
    warnings.push(normalized.unsafeEntryWarning);
  }
  if (normalized.immediateHazardPresent) {
    warnings.push(
      'Immediate hazard indicated: move clear of the building and dial 112 directly. This checklist does not send an emergency alert.'
    );
  }
  if (normalized.routingSummary.isUnclear) {
    warnings.push(
      'Ownership or jurisdiction is unclear — review the verification ladder under Inspection & Routing before sending any formal report.'
    );
  }
  if (
    String(form.description || '') !== normalized.description &&
    normalized.description.includes('[REDACTED')
  ) {
    warnings.push(
      'Possible personal or unit details were redacted from your note to minimize data exposure.'
    );
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    warnings,
    normalized,
  };
}

/**
 * Checks a normalized draft against existing local drafts for exact or
 * possible duplicates so residents do not accidentally file redundant entries.
 */
export function detectDuplicateReport(candidate, existingReports = [], { excludeId = null } = {}) {
  if (!candidate || !Array.isArray(existingReports) || existingReports.length === 0) {
    return { status: 'none', matches: [], message: '' };
  }

  const candidateLocTokens = tokenizeNormalized(candidate.locationTokenBase || candidate.coarseLocation);
  const candidateChecklist = new Set(candidate.selectedChecklistIds || []);
  const candidateNoteTokens = tokenizeNormalized(candidate.description || '');

  const matches = [];

  for (const existing of existingReports) {
    if (!existing || (excludeId && existing.id === excludeId)) continue;
    if (candidate.stateCode && existing.stateCode && candidate.stateCode !== existing.stateCode) {
      continue;
    }

    const existingLocTokens = tokenizeNormalized(existing.locationTokenBase || existing.coarseLocation);
    const existingChecklist = new Set(existing.selectedChecklistIds || []);
    const existingNoteTokens = tokenizeNormalized(existing.description || '');

    const rawGap = daysBetweenIsoDates(existing.observedDate, candidate.observedDate);
    const dateGapDays = rawGap === null ? 999 : Math.abs(rawGap);

    const locExact =
      String(candidate.locationTokenBase || '').trim() !== '' &&
      String(candidate.locationTokenBase || '').trim() ===
        String(existing.locationTokenBase || '').trim();
    const locSim = locExact ? 1 : jaccardSimilarity(candidateLocTokens, existingLocTokens);
    const checklistSim = jaccardSimilarity(candidateChecklist, existingChecklist);
    const noteSim = jaccardSimilarity(candidateNoteTokens, existingNoteTokens);
    const sameCategory =
      Boolean(candidate.buildingCategory) &&
      candidate.buildingCategory === existing.buildingCategory;

    const exactChecklistMatch =
      (candidateChecklist.size === 0 &&
        existingChecklist.size === 0 &&
        candidate.noVisibleDamageConfirmed === existing.noVisibleDamageConfirmed) ||
      checklistSim >= 0.75;

    if (sameCategory && locSim >= 0.85 && dateGapDays <= 1 && exactChecklistMatch) {
      matches.push({
        reportId: existing.id,
        matchType: 'exact',
        reason: 'Matches building type, general location, date (within 1 day), and visible-damage items.',
        dateGapDays,
        existing,
      });
      continue;
    }

    if (
      dateGapDays <= 3 &&
      locSim >= 0.5 &&
      (sameCategory || checklistSim >= 0.5 || noteSim >= 0.4)
    ) {
      matches.push({
        reportId: existing.id,
        matchType: 'possible',
        reason: 'Similar location and observation date (within 3 days) with overlapping building or damage details.',
        dateGapDays,
        existing,
      });
    }
  }

  if (matches.length === 0) {
    return { status: 'none', matches: [], message: '' };
  }

  const hasExact = matches.some((m) => m.matchType === 'exact');
  matches.sort((a, b) => (a.matchType === b.matchType ? a.dateGapDays - b.dateGapDays : a.matchType === 'exact' ? -1 : 1));

  return {
    status: hasExact ? 'exact' : 'possible',
    matches,
    message: hasExact
      ? `Possible exact duplicate detected (${matches.length} matching local draft). Update the existing draft instead of creating a redundant record, or explicitly confirm this is a separate incident.`
      : `Possible duplicate report detected (${matches.length} similar local draft within 3 days). Review the match before saving.`,
  };
}

/**
 * Generates privacy-safe, non-transmitted exports (TXT, CSV, JSON).
 */
export function buildReportExport(reports = [], format = 'txt', { referenceDate } = {}) {
  const refDate = normalizeReferenceDate(referenceDate);
  const safeReports = Array.isArray(reports) ? reports : [];

  if (format === 'csv') {
    const header = [
      'Local Draft ID',
      'Observed Date',
      'State/UT',
      'Building Type',
      'Ownership Category',
      'Unclear Ownership',
      'Precision Level',
      'Coarse Location',
      'Coarse Grid Coords',
      'Checklist Observations',
      'Immediate Hazard Flag',
      'Public Notice Ref (Masked)',
      'Redacted Observation Note',
      'Is Structural Assessment',
      'Certifies Building Safe',
      'Transmitted',
    ]
      .map(csvEscapeCell)
      .join(',');

    const rows = safeReports.map((r) =>
      [
        r.id,
        r.observedDate,
        r.stateName,
        r.buildingCategoryLabel,
        r.ownershipLabel,
        r.routingSummary?.isUnclear ? 'Yes' : 'No',
        r.precisionLevel,
        r.coarseLocation,
        r.coarseCoords?.label || 'None stored',
        (r.selectedChecklistLabels || []).join('; ') || (r.noVisibleDamageConfirmed ? 'None observed from safe distance' : 'None'),
        r.immediateHazardPresent ? 'Yes — dial 112 directly' : 'No',
        r.publicNoticeRefMasked || '',
        r.description || '',
        'No',
        'No',
        'No (local draft only)',
      ]
        .map(csvEscapeCell)
        .join(',')
    );

    return [header, ...rows].join('\n');
  }

  if (format === 'json') {
    const payload = stripForbiddenExportKeys({
      schema: 'civic-help-setu.earthquake-public-building-hub.v1',
      referenceDate: refDate,
      isLocalDraftOnly: true,
      transmitted: false,
      officiallyConfirmed: false,
      isStructuralAssessment: false,
      certifiesBuildingSafe: false,
      disclaimer:
        'Local observation notes only. Not a structural assessment and cannot certify any building as safe. Dial 112 for emergencies.',
      reportCount: safeReports.length,
      reports: safeReports.map((r) => ({
        id: r.id,
        observedDate: r.observedDate,
        stateCode: r.stateCode,
        stateName: r.stateName,
        buildingCategory: r.buildingCategory,
        buildingCategoryLabel: r.buildingCategoryLabel,
        ownershipType: r.ownershipType,
        ownershipLabel: r.ownershipLabel,
        hasOverlappingJurisdiction: Boolean(r.hasOverlappingJurisdiction),
        precisionLevel: r.precisionLevel,
        coarseLocation: r.coarseLocation,
        coarseCoords: r.coarseCoords || null,
        selectedChecklistIds: r.selectedChecklistIds || [],
        selectedChecklistLabels: r.selectedChecklistLabels || [],
        noVisibleDamageConfirmed: Boolean(r.noVisibleDamageConfirmed),
        immediateHazardPresent: Boolean(r.immediateHazardPresent),
        publicNoticeRefMasked: r.publicNoticeRefMasked || '',
        description: r.description || '',
        routingSummary: r.routingSummary || null,
        distinctIncidentConfirmed: Boolean(r.distinctIncidentConfirmed),
        isLocalDraftOnly: true,
        transmitted: false,
        officiallyConfirmed: false,
        isStructuralAssessment: false,
        certifiesBuildingSafe: false,
      })),
    });
    return JSON.stringify(payload, null, 2);
  }

  const lines = [
    'EARTHQUAKE-SAFE PUBLIC BUILDING OBSERVATION DRAFT SUMMARY',
    `Reference date: ${refDate} | Local drafts: ${safeReports.length}`,
    'NOTICE: NOT a structural assessment and CANNOT certify any building as safe.',
    'LOCAL DRAFT ONLY — NOT transmitted or filed with any government authority.',
    'For immediate danger, dial 112 directly.',
    '',
  ];

  if (safeReports.length === 0) {
    lines.push('No local observation drafts recorded.');
  } else {
    safeReports.forEach((r, idx) => {
      lines.push(`--- Draft ${idx + 1} (${r.id}) ---`);
      lines.push(`Observed date: ${r.observedDate || 'Not provided'}`);
      lines.push(`State / UT: ${r.stateName || 'Not provided'}`);
      lines.push(`Building type: ${r.buildingCategoryLabel || 'Not provided'}`);
      lines.push(`Ownership: ${r.ownershipLabel || 'Unclear'}${r.routingSummary?.isUnclear ? ' [Verify authority]' : ''}`);
      lines.push(`Location precision: ${r.precisionLevel}`);
      lines.push(`Coarse location: ${r.coarseLocation || 'Not provided'}`);
      if (r.coarseCoords?.label) lines.push(`Grid coords: ${r.coarseCoords.label}`);
      lines.push(
        `Checklist: ${
          (r.selectedChecklistLabels || []).length > 0
            ? r.selectedChecklistLabels.join('; ')
            : r.noVisibleDamageConfirmed
              ? 'No visible exterior damage observed from a safe distance'
              : 'None selected'
        }`
      );
      if (r.immediateHazardPresent) lines.push('URGENT FLAG: Immediate hazard indicated — dial 112 directly.');
      if (r.publicNoticeRefMasked) lines.push(`Public notice ref (masked): ${r.publicNoticeRefMasked}`);
      if (r.description) lines.push(`Note (redacted): ${r.description}`);
      lines.push(`Routing guidance: ${r.routingSummary?.primaryAuthority || 'Verify via DDMA (1077) / IGOD'}`);
      lines.push('');
    });
  }

  return lines.join('\n').trimEnd();
}
