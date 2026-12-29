/**
 * @file engine.js
 * @description Deterministic pure logic for freshness evaluation, source health audits,
 * multi-facet facility filtering, accessibility summaries, informational fee variance checks,
 * authority & grievance routing, structured reporting checklist generation, and safe
 * redacted exports for the Public Crematorium and Burial Ground Service Standards and Fee
 * Disclosure Explorer (#6438).
 */

import {
  ACCESSIBILITY_FEATURES,
  AUTHORITY_TYPES,
  DEPARTMENTS,
  EXPLORER_META,
  FACILITY_CATALOG,
  MAINTENANCE_FAILURE_OPTIONS,
  OFFICIAL_SOURCES,
  REPORT_CHECKLIST_TEMPLATES,
  SERVICE_STAGES_GUIDE,
  SERVICE_TYPES,
} from './catalog.js';
import {
  maskUserReference,
  redactSensitiveInput,
  sanitizeCsvCell,
  sanitizeExportUrl,
  scrubText,
} from './privacy.js';
import { isOfficialGovUrl, isValidIsoDate } from './schemas.js';

const MS_PER_DAY = 86_400_000;

/**
 * Returns the whole-day delta (toDate - fromDate) for valid YYYY-MM-DD strings, else null.
 * @param {string} fromDate
 * @param {string} toDate
 * @returns {number | null}
 */
export function daysBetweenIsoDates(fromDate, toDate) {
  if (!isValidIsoDate(fromDate) || !isValidIsoDate(toDate)) return null;
  const fromMs = Date.parse(`${fromDate}T00:00:00Z`);
  const toMs = Date.parse(`${toDate}T00:00:00Z`);
  return Math.round((toMs - fromMs) / MS_PER_DAY);
}

/**
 * Resolves the effective freshness badge for a source or facility record using strict
 * priority ordering so stale, conflicting, or unavailable sources are never displayed as verified.
 *
 * @param {object} record
 * @param {string} [referenceDate]
 * @param {number} [staleAfterDays]
 * @returns {{ status: string, badge: string, ageDays: number | null, reason: string }}
 */
export function resolveEffectiveFreshness(
  record,
  referenceDate = EXPLORER_META.referenceDate,
  staleAfterDays = EXPLORER_META.staleAfterDays,
) {
  if (!record || typeof record !== 'object') {
    return {
      status: 'unavailable',
      badge: '[UNAVAILABLE]',
      ageDays: null,
      reason: 'Record is missing or malformed.',
    };
  }

  const verifiedDate = record.lastVerifiedDate;
  const ageDays = daysBetweenIsoDates(verifiedDate, referenceDate);

  if (record.sourceUrl !== undefined && !isOfficialGovUrl(record.sourceUrl)) {
    return {
      status: 'incomplete',
      badge: '[UNVERIFIED URL]',
      ageDays,
      reason: 'Missing a valid HTTPS .gov.in or .nic.in source URL.',
    };
  }

  if (record.freshnessStatus === 'conflicting' || record.feeDisclosureStatus === 'conflicting_notices') {
    return {
      status: 'conflicting',
      badge: '[CONFLICT]',
      ageDays,
      reason: 'Active official notices appear to disagree. Confirm the controlling order directly with the authority.',
    };
  }

  if (record.freshnessStatus === 'unavailable' || record.feeDisclosureStatus === 'source_unavailable') {
    return {
      status: 'unavailable',
      badge: '[UNAVAILABLE]',
      ageDays,
      reason:
        record.unavailableReason ||
        'Upstream official notice could not be retrieved during the last check. Confirm directly with the local office.',
    };
  }

  if (ageDays === null) {
    return {
      status: 'incomplete',
      badge: '[UNDATED]',
      ageDays: null,
      reason: 'No valid verification date is recorded; treat this item as unverified until confirmed.',
    };
  }

  if (record.freshnessStatus === 'stale' || ageDays > staleAfterDays) {
    return {
      status: 'stale',
      badge: '[STALE]',
      ageDays,
      reason: `Last verified ${ageDays} days ago (exceeds ${staleAfterDays}-day review window). Confirm live notice directly.`,
    };
  }

  if (record.freshnessStatus === 'incomplete') {
    return {
      status: 'incomplete',
      badge: '[INCOMPLETE]',
      ageDays,
      reason: 'Portal reference is verified, but facility-level fee or hour circulars are not yet indexed.',
    };
  }

  if (ageDays < 0) {
    return {
      status: 'incomplete',
      badge: '[CHECK DATE]',
      ageDays,
      reason: 'Verification date is ahead of the active reference date — check device date or catalog metadata.',
    };
  }

  if (record.isSyntheticExample || record.dataKind === 'illustrative_sample') {
    return {
      status: 'demo',
      badge: '[DEMO SAMPLE]',
      ageDays,
      reason: 'Synthetic illustrative record only — NOT an official municipal fee, timing, or live facility.',
    };
  }

  return {
    status: 'verified',
    badge: '[VERIFIED PORTAL]',
    ageDays,
    reason: `Source link verified ${ageDays} days ago against ${referenceDate}. Confirm live local details before travel.`,
  };
}

/**
 * Finds a source record by ID.
 * @param {string} sourceId
 * @param {readonly object[]} [sources]
 * @returns {object | null}
 */
export function getSourceById(sourceId, sources = OFFICIAL_SOURCES) {
  if (!sourceId || !Array.isArray(sources)) return null;
  return sources.find((src) => src.id === sourceId) || null;
}

/**
 * Enriches and summarizes health counts across the source catalog.
 * @param {readonly object[]} [sources]
 * @param {string} [referenceDate]
 * @param {number} [staleAfterDays]
 */
export function auditSources(
  sources = OFFICIAL_SOURCES,
  referenceDate = EXPLORER_META.referenceDate,
  staleAfterDays = EXPLORER_META.staleAfterDays,
) {
  const safeSources = Array.isArray(sources) ? sources : [];
  const enriched = safeSources.map((src) => ({
    ...src,
    freshness: resolveEffectiveFreshness(src, referenceDate, staleAfterDays),
  }));

  const counts = {
    total: enriched.length,
    verified: 0,
    stale: 0,
    conflicting: 0,
    unavailable: 0,
    incomplete: 0,
    reviewDueSoon: 0,
  };

  for (const item of enriched) {
    const st = item.freshness.status;
    if (st === 'verified') {
      counts.verified += 1;
      if (item.freshness.ageDays !== null && item.freshness.ageDays > EXPLORER_META.reviewDueDays) {
        counts.reviewDueSoon += 1;
      }
    } else if (st === 'stale') counts.stale += 1;
    else if (st === 'conflicting') counts.conflicting += 1;
    else if (st === 'unavailable') counts.unavailable += 1;
    else counts.incomplete += 1;
  }

  return { counts, sources: enriched };
}

/**
 * Extracts dynamic filter options from whatever facilities are loaded so no single locality
 * is hard-coded into the UI.
 *
 * @param {readonly object[]} [facilities]
 * @param {string} [selectedState]
 */
export function extractFilterOptions(facilities = FACILITY_CATALOG, selectedState = 'all') {
  const safe = Array.isArray(facilities) ? facilities : [];
  const stateSet = new Set();
  const districtSet = new Set();

  for (const fac of safe) {
    if (fac.state) stateSet.add(fac.state);
    if (selectedState === 'all' || fac.state === selectedState) {
      if (fac.district) districtSet.add(fac.district);
    }
  }

  return {
    states: Array.from(stateSet).sort((a, b) => a.localeCompare(b)),
    districts: Array.from(districtSet).sort((a, b) => a.localeCompare(b)),
    authorityTypes: AUTHORITY_TYPES,
    departments: DEPARTMENTS,
    serviceTypes: SERVICE_TYPES,
  };
}

/**
 * Summarizes disclosed vs unavailable vs undisclosed accessibility features for a facility.
 * @param {Record<string, string>} accessibility
 */
export function summarizeAccessibility(accessibility = {}) {
  let available = 0;
  let notAvailable = 0;
  let notDisclosed = 0;
  for (const feat of ACCESSIBILITY_FEATURES) {
    const status = accessibility?.[feat.id] || 'not_disclosed';
    if (status === 'available') available += 1;
    else if (status === 'not_available') notAvailable += 1;
    else notDisclosed += 1;
  }
  return {
    available,
    notAvailable,
    notDisclosed,
    total: ACCESSIBILITY_FEATURES.length,
  };
}

/**
 * Looks up label helpers cleanly.
 */
export function getAuthorityLabel(id) {
  return AUTHORITY_TYPES.find((a) => a.id === id)?.label || 'Local Authority (Unclassified)';
}

export function getDepartmentLabel(id) {
  return DEPARTMENTS.find((d) => d.id === id)?.label || 'Concerned Municipal / District Wing';
}

export function getServiceLabel(id) {
  return SERVICE_TYPES.find((s) => s.id === id)?.label || id;
}

/**
 * Multi-facet facility filter returning facilities enriched with resolved source and
 * freshness metadata.
 *
 * @param {readonly object[]} [facilities]
 * @param {object} [filters]
 * @param {readonly object[]} [sources]
 * @param {string} [referenceDate]
 */
export function filterFacilities(
  facilities = FACILITY_CATALOG,
  filters = {},
  sources = OFFICIAL_SOURCES,
  referenceDate = EXPLORER_META.referenceDate,
) {
  const {
    search = '',
    state = 'all',
    district = 'all',
    departmentId = 'all',
    authorityTypeId = 'all',
    serviceType = 'all',
    freshness = 'all',
    accessibilityFeature = 'all',
    includeDemoSamples = true,
  } = filters;

  const query = scrubText(search, { max: 120, multiline: false }).toLowerCase();
  const safeFacilities = Array.isArray(facilities) ? facilities : [];

  return safeFacilities
    .map((facility) => {
      const source = getSourceById(facility.sourceId, sources);
      const grievanceSource = getSourceById(facility.grievanceSourceId, sources);
      const rbdSource = getSourceById(facility.rbdSourceId, sources);
      const freshnessSourceInput = {
        ...facility,
        sourceUrl: source?.sourceUrl,
        freshnessStatus: source?.freshnessStatus,
        unavailableReason: source?.unavailableReason,
        lastVerifiedDate: facility.lastVerifiedDate || source?.lastVerifiedDate,
      };
      return {
        ...facility,
        source,
        grievanceSource,
        rbdSource,
        freshness: resolveEffectiveFreshness(freshnessSourceInput, referenceDate),
        accessibilitySummary: summarizeAccessibility(facility.accessibility),
      };
    })
    .filter((fac) => {
      if (!includeDemoSamples && (fac.isSyntheticExample || fac.dataKind === 'illustrative_sample')) {
        return false;
      }
      if (state !== 'all' && fac.state !== state) return false;
      if (district !== 'all' && fac.district !== district) return false;
      if (departmentId !== 'all' && fac.departmentId !== departmentId) return false;
      if (authorityTypeId !== 'all' && fac.authorityTypeId !== authorityTypeId) return false;
      if (serviceType !== 'all' && !fac.serviceTypes?.includes(serviceType)) return false;
      if (freshness !== 'all' && fac.freshness.status !== freshness) return false;
      if (
        accessibilityFeature !== 'all' &&
        fac.accessibility?.[accessibilityFeature] !== 'available'
      ) {
        return false;
      }
      if (query) {
        const haystack = [
          fac.name,
          fac.state,
          fac.district,
          fac.wardOrZone,
          fac.localBodyName,
          getAuthorityLabel(fac.authorityTypeId),
          getDepartmentLabel(fac.departmentId),
          ...(fac.serviceTypes || []).map(getServiceLabel),
          fac.feeDisclosureNote,
          fac.publishedHoursSummary,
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
 * Informational comparison between a demanded charge and an optional published approved fee.
 * Explicitly states it is NOT a legal finding or refund determination.
 *
 * @param {number | string | null | undefined} amountDemandedInr
 * @param {number | string | null | undefined} amountPublishedInr
 */
export function evaluateFeeVariance(amountDemandedInr, amountPublishedInr) {
  if (amountDemandedInr === '' || amountDemandedInr === null || amountDemandedInr === undefined) {
    return {
      status: 'insufficient_input',
      differenceInr: null,
      note: 'Enter the demanded amount to compare against any published schedule.',
      isLegalDetermination: false,
    };
  }
  const demanded = Number(amountDemandedInr);
  if (!Number.isFinite(demanded) || demanded < 0) {
    return {
      status: 'invalid',
      differenceInr: null,
      note: 'Demanded amount must be a valid non-negative number.',
      isLegalDetermination: false,
    };
  }

  if (amountPublishedInr === '' || amountPublishedInr === null || amountPublishedInr === undefined) {
    return {
      status: 'published_fee_unknown',
      differenceInr: null,
      note: 'No published approved fee entered — request the official circular or fee-board photo from the owning local body before alleging an excess charge.',
      isLegalDetermination: false,
    };
  }

  const published = Number(amountPublishedInr);
  if (!Number.isFinite(published) || published < 0) {
    return {
      status: 'invalid',
      differenceInr: null,
      note: 'Published fee must be a valid non-negative number.',
      isLegalDetermination: false,
    };
  }

  const diff = Math.round((demanded - published) * 100) / 100;
  if (diff > 0) {
    return {
      status: 'exceeds_published',
      differenceInr: diff,
      note: `Reported amount exceeds the entered published rate by ₹${diff}. Confirm whether any separately notified fuel, material, or optional item applies and insist on an official numbered receipt. (Informational check only — not a legal finding.)`,
      isLegalDetermination: false,
    };
  }
  if (diff === 0) {
    return {
      status: 'matches_published',
      differenceInr: 0,
      note: 'Reported amount matches the entered published rate. Verify that an official numbered receipt is issued for statutory charges. (Informational check only.)',
      isLegalDetermination: false,
    };
  }
  return {
    status: 'below_published',
    differenceInr: diff,
    note: `Reported amount is ₹${Math.abs(diff)} below the entered published rate (may reflect a waiver or partial service). Confirm official receipt status.`,
    isLegalDetermination: false,
  };
}

/**
 * Resolves the recommended authority tier, department, primary official portal,
 * escalation portals, and jurisdiction-specific warnings for any state/district/ownership input.
 *
 * @param {{ state?: string, district?: string, authorityTypeId?: string, departmentId?: string, reportType?: string }} params
 * @param {readonly object[]} [sources]
 * @param {string} [referenceDate]
 */
export function resolveAuthorityAndRoute(
  {
    state = 'All India',
    district = '',
    authorityTypeId = 'municipal_corporation',
    departmentId = '',
    reportType = 'maintenance_failure',
  } = {},
  sources = OFFICIAL_SOURCES,
  referenceDate = EXPLORER_META.referenceDate,
) {
  const normalizedState = scrubText(state, { max: 120, multiline: false }).toLowerCase();
  const authorityMeta =
    AUTHORITY_TYPES.find((a) => a.id === authorityTypeId) || AUTHORITY_TYPES[0];
  const resolvedDepartmentId = departmentId || authorityMeta.defaultDepartmentId;
  const warnings = [];

  if (authorityTypeId === 'cantonment_board') {
    warnings.push(
      'Cantonment jurisdiction notice: Surrounding municipal corporation portals and fee charts do NOT apply inside notified cantonment limits. Route through eChhawani / Cantonment Board CEO.',
    );
  } else if (authorityTypeId === 'waqf_trust_community') {
    warnings.push(
      'Split responsibility notice: Internal management belongs to the State Waqf Board / registered trust / mutawalli, while public approach roads, drainage, and civil death registration still involve the local body.',
    );
  } else if (authorityTypeId === 'ppp_contracted') {
    warnings.push(
      'Contracted operator notice: Even when a private agency operates the facility, fee ceilings, safety, and complaint accountability rest with the owning local body. Escalate directly to the local body.',
    );
  } else if (authorityTypeId === 'gram_panchayat') {
    warnings.push(
      'Rural jurisdiction notice: Land boundaries and encroachments involve the District Revenue Department (Tehsil / Patwari), while upkeep and grants route through the Gram Panchayat and Block Development Officer (BDO).',
    );
  }

  let primarySource;
  if (authorityTypeId === 'cantonment_board') {
    primarySource = getSourceById('src_cantt', sources);
  } else if (authorityTypeId === 'waqf_trust_community') {
    primarySource = getSourceById('src_waqf', sources);
  } else if (normalizedState.includes('delhi')) {
    primarySource = getSourceById('src_mcd_contact', sources);
  } else if (normalizedState.includes('karnataka')) {
    primarySource = getSourceById('src_bbmp_root', sources);
  } else if (normalizedState.includes('maharashtra')) {
    primarySource = getSourceById('src_bmc_root', sources);
  } else if (normalizedState.includes('tamil nadu')) {
    primarySource = getSourceById('src_gcc_grievance', sources);
    warnings.push(
      'Active conflict flagged for Chennai GCC facility circulars: verify the controlling fee and hours order directly with GCC.',
    );
  } else if (normalizedState.includes('uttar pradesh')) {
    primarySource =
      authorityTypeId === 'gram_panchayat'
        ? getSourceById('src_up_panchayat', sources)
        : getSourceById('src_up_jansunwai', sources);
  } else if (normalizedState.includes('rajasthan')) {
    primarySource = getSourceById('src_rj_sampark', sources);
  } else {
    primarySource = getSourceById('src_india_states', sources);
  }

  const secondarySource = getSourceById('src_pgportal', sources);
  const rtiSource = getSourceById('src_rtionline', sources);
  const crsSource = getSourceById('src_crsorgi', sources);

  const primaryFreshness = resolveEffectiveFreshness(primarySource, referenceDate);
  if (primaryFreshness.status === 'stale' || primaryFreshness.status === 'unavailable') {
    warnings.push(
      `Primary portal metadata is flagged ${primaryFreshness.badge}: ${primaryFreshness.reason}`,
    );
  }

  const reportSpecificTip =
    reportType === 'unofficial_charge'
      ? 'Request a copy of the approved fee circular via the local office (or state/municipal RTI if unavailable online) and attach neutral fee-board details directly on the official portal.'
      : reportType === 'missing_facility'
        ? 'Ask the local body to confirm whether the ground is officially notified, under a different authority (e.g., Cantonment/Waqf/Revenue), and to publish hours, fees, and grievance contacts.'
        : 'Cite the specific safety/accessibility defect and whether alternative operational facilities were communicated to families.';

  return {
    state: scrubText(state, { max: 120, multiline: false }) || 'All India',
    district: scrubText(district, { max: 120, multiline: false }) || 'Unspecified District / Zone',
    authorityTypeId: authorityMeta.id,
    authorityLabel: authorityMeta.label,
    authorityNote: authorityMeta.authorityNote,
    departmentId: resolvedDepartmentId,
    departmentLabel: getDepartmentLabel(resolvedDepartmentId),
    primarySource: primarySource ? { ...primarySource, freshness: primaryFreshness } : null,
    escalationSources: [secondarySource, rtiSource, crsSource]
      .filter(Boolean)
      .map((src) => ({ ...src, freshness: resolveEffectiveFreshness(src, referenceDate) })),
    warnings,
    reportSpecificTip,
    stepsGuide: SERVICE_STAGES_GUIDE,
    submitsExternally: false,
  };
}

/**
 * Generates a privacy-scrubbed, unsent structured checklist draft for reporting
 * missing facilities, unofficial charges, or maintenance failures.
 *
 * @param {object} input
 * @param {string} [referenceDate]
 * @param {readonly object[]} [sources]
 */
export function buildStructuredChecklistDraft(
  input,
  referenceDate = EXPLORER_META.referenceDate,
  sources = OFFICIAL_SOURCES,
) {
  const template =
    REPORT_CHECKLIST_TEMPLATES[input.reportType] ||
    REPORT_CHECKLIST_TEMPLATES.maintenance_failure;

  const redactedFacility = redactSensitiveInput(input.facilityName, {
    max: 180,
    multiline: false,
  });
  const redactedSummary = redactSensitiveInput(input.issueSummary, { max: 1200 });
  const redactedArea = redactSensitiveInput(input.areaOrWardNote, {
    max: 180,
    multiline: false,
  });
  const maskedRef = maskUserReference(input.optionalReferenceId);
  const allFindings = Array.from(
    new Set([...redactedFacility.findings, ...redactedSummary.findings, ...redactedArea.findings]),
  );

  const route = resolveAuthorityAndRoute(
    {
      state: input.state,
      district: input.district,
      authorityTypeId: input.authorityTypeId,
      departmentId: input.departmentId,
      reportType: template.id,
    },
    sources,
    referenceDate,
  );

  const feeComparison =
    template.id === 'unofficial_charge'
      ? evaluateFeeVariance(input.amountDemandedInr, input.amountPublishedInr)
      : null;

  const checkedIds = Array.isArray(input.checkedChecklistIds) ? input.checkedChecklistIds : [];
  const completedChecklist = template.items.map((item) => ({
    ...item,
    checked: checkedIds.includes(item.id),
  }));

  const selectedMaintenance =
    template.id === 'maintenance_failure' && Array.isArray(input.maintenanceIssues)
      ? input.maintenanceIssues.map(
          (id) => MAINTENANCE_FAILURE_OPTIONS.find((opt) => opt.id === id)?.label || id,
        )
      : [];

  return {
    draftId: `local-${template.id}-${Date.now().toString(36)}`,
    createdDate: referenceDate,
    status: 'unsent_local_draft',
    submitsExternally: false,
    disclaimer:
      'UNSENT LOCAL DRAFT — Civic Help Setu does NOT submit this report to any government authority and does NOT make a legal determination. Review and submit directly through the official portal listed below.',
    reportType: template.id,
    reportTitle: template.title,
    state: route.state,
    district: route.district,
    areaOrWardNote: redactedArea.text,
    authorityTypeId: route.authorityTypeId,
    authorityLabel: route.authorityLabel,
    departmentId: route.departmentId,
    departmentLabel: route.departmentLabel,
    facilityName: redactedFacility.text,
    incidentDate: scrubText(input.incidentDate, { max: 20, multiline: false }),
    issueSummary: redactedSummary.text,
    maintenanceIssues: selectedMaintenance,
    feeComparison,
    maskedReference: maskedRef.maskedRef,
    referenceSupplied: maskedRef.supplied,
    wasRedacted:
      redactedFacility.wasRedacted ||
      redactedSummary.wasRedacted ||
      redactedArea.wasRedacted ||
      maskedRef.wasMasked,
    redactionFindings: allFindings,
    checklist: completedChecklist,
    completedCount: completedChecklist.filter((i) => i.checked).length,
    totalChecklistCount: completedChecklist.length,
    evidenceToKeepLocally: template.evidenceToKeepLocally,
    primaryPortalUrl: route.primarySource ? sanitizeExportUrl(route.primarySource.sourceUrl) : '',
    primaryPortalTitle: route.primarySource?.title || '',
    primaryPortalFreshness: route.primarySource?.freshness?.badge || '[INCOMPLETE]',
    primaryPortalVerifiedDate: route.primarySource?.lastVerifiedDate || '',
    warnings: route.warnings,
    reportSpecificTip: route.reportSpecificTip,
  };
}

/**
 * Formats a local draft as plain text for copy/download/print without raw PII or live claims.
 * @param {object} draft
 * @returns {string}
 */
export function formatDraftAsText(draft) {
  if (!draft) return '';
  const lines = [
    draft.disclaimer,
    '',
    `Report Category: ${draft.reportTitle}`,
    `Draft Status: UNSENT LOCAL DRAFT (Created: ${draft.createdDate})`,
    `Location: ${draft.state} / ${draft.district}${draft.areaOrWardNote ? ` (${draft.areaOrWardNote})` : ''}`,
    `Facility / Landmark: ${draft.facilityName}`,
    `Authority Type: ${draft.authorityLabel}`,
    `Department: ${draft.departmentLabel}`,
    `Observed Date: ${draft.incidentDate}`,
    draft.maskedReference ? `Masked Local Reference: ${draft.maskedReference}` : null,
    '',
    `Summary: ${draft.issueSummary}`,
  ].filter((line) => line !== null);

  if (draft.maintenanceIssues?.length) {
    lines.push('', 'Observed Maintenance / Accessibility Failures:');
    draft.maintenanceIssues.forEach((label) => lines.push(`- ${label}`));
  }

  if (draft.feeComparison) {
    lines.push('', `Fee Check (Informational Only): ${draft.feeComparison.note}`);
  }

  lines.push('', `Checklist (${draft.completedCount}/${draft.totalChecklistCount} confirmed):`);
  (draft.checklist || []).forEach((item) => {
    lines.push(`- [${item.checked ? 'x' : ' '}] ${item.label}`);
  });

  lines.push('', 'Evidence to Keep Offline (Do Not Upload Here):');
  (draft.evidenceToKeepLocally || []).forEach((tip) => lines.push(`- ${tip}`));

  if (draft.primaryPortalUrl) {
    lines.push(
      '',
      `Official Submission Portal: ${draft.primaryPortalTitle} ${draft.primaryPortalFreshness}`,
      `URL: ${draft.primaryPortalUrl}`,
      `Source Last Verified: ${draft.primaryPortalVerifiedDate}`,
    );
  }

  if (draft.warnings?.length) {
    lines.push('', 'Jurisdiction Notes:');
    draft.warnings.forEach((w) => lines.push(`- ${w}`));
  }

  if (draft.wasRedacted) {
    lines.push(
      '',
      'Privacy Notice: Sensitive identifiers or user-entered reference values were automatically masked/redacted.',
    );
  }

  return lines.join('\n');
}

/**
 * Generates a formula-safe CSV export of filtered facilities with full source provenance.
 * @param {readonly object[]} facilities
 * @param {readonly object[]} [sources]
 * @param {string} [referenceDate]
 * @returns {string}
 */
export function buildFacilitiesCsvExport(
  facilities,
  sources = OFFICIAL_SOURCES,
  referenceDate = EXPLORER_META.referenceDate,
) {
  const headers = [
    'facility_id',
    'name',
    'data_kind',
    'state',
    'district',
    'ward_or_zone',
    'authority_type',
    'department',
    'services',
    'published_hours',
    'fee_disclosure_status',
    'fee_note',
    'source_url',
    'source_last_verified',
    'freshness_badge',
    'live_status_available',
    'submits_externally',
  ];

  const rows = (Array.isArray(facilities) ? facilities : []).map((fac) => {
    const src = fac.source || getSourceById(fac.sourceId, sources);
    const freshness =
      fac.freshness ||
      resolveEffectiveFreshness(
        {
          ...fac,
          sourceUrl: src?.sourceUrl,
          freshnessStatus: src?.freshnessStatus,
          unavailableReason: src?.unavailableReason,
          lastVerifiedDate: fac.lastVerifiedDate || src?.lastVerifiedDate,
        },
        referenceDate,
      );
    return [
      fac.id,
      fac.name,
      fac.dataKind,
      fac.state,
      fac.district,
      fac.wardOrZone,
      getAuthorityLabel(fac.authorityTypeId),
      getDepartmentLabel(fac.departmentId),
      (fac.serviceTypes || []).map(getServiceLabel).join('; '),
      fac.publishedHoursSummary,
      fac.feeDisclosureStatus,
      fac.feeDisclosureNote,
      sanitizeExportUrl(src?.sourceUrl),
      fac.lastVerifiedDate || src?.lastVerifiedDate || '',
      freshness.badge,
      'false',
      'false',
    ]
      .map(sanitizeCsvCell)
      .join(',');
  });

  return [headers.map(sanitizeCsvCell).join(','), ...rows].join('\n');
}

/**
 * Generates a provenance-preserving, redacted JSON export of filtered facilities and sources.
 * @param {readonly object[]} facilities
 * @param {readonly object[]} [sources]
 * @param {string} [referenceDate]
 * @returns {string}
 */
export function buildCatalogJsonExport(
  facilities,
  sources = OFFICIAL_SOURCES,
  referenceDate = EXPLORER_META.referenceDate,
) {
  const payload = {
    schemaVersion: EXPLORER_META.schemaVersion,
    exportedAtDate: referenceDate,
    disclaimer: EXPLORER_META.disclaimer,
    liveStatusAvailable: false,
    submitsExternally: false,
    recordCount: Array.isArray(facilities) ? facilities.length : 0,
    facilities: (Array.isArray(facilities) ? facilities : []).map((fac) => {
      const src = fac.source || getSourceById(fac.sourceId, sources);
      return {
        id: fac.id,
        name: scrubText(fac.name),
        dataKind: fac.dataKind,
        isSyntheticExample: Boolean(fac.isSyntheticExample),
        state: fac.state,
        district: fac.district,
        wardOrZone: fac.wardOrZone,
        localBodyName: fac.localBodyName,
        authorityType: getAuthorityLabel(fac.authorityTypeId),
        department: getDepartmentLabel(fac.departmentId),
        services: (fac.serviceTypes || []).map(getServiceLabel),
        publishedHoursSummary: scrubText(fac.publishedHoursSummary),
        feeDisclosureStatus: fac.feeDisclosureStatus,
        feeDisclosureNote: scrubText(fac.feeDisclosureNote),
        feeItems: fac.feeItems || [],
        accessibility: fac.accessibility || {},
        sourceName: src?.title || '',
        sourceUrl: sanitizeExportUrl(src?.sourceUrl),
        ruleVersion: fac.ruleVersion,
        lastVerifiedDate: fac.lastVerifiedDate,
        freshnessBadge: fac.freshness?.badge || '[INCOMPLETE]',
        liveStatusAvailable: false,
        submitsExternally: false,
      };
    }),
  };
  return JSON.stringify(payload, null, 2);
}
