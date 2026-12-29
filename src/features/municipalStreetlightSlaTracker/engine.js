/**
 * @file engine.js
 * @description Pure deterministic domain logic for the Municipal Streetlight
 * Asset Failure, Repair SLA and Repeat-Outage Tracker (#6445).
 *
 * Zero side effects, zero network calls, zero live government claims.
 */

import {
  CLOSURE_EVIDENCE_ITEMS,
  DEPARTMENT_TRACK_OPTIONS,
  ESCALATION_LADDER,
  FAILURE_TYPES,
  GUIDE_META,
  JURISDICTION_PROFILES,
  LOCALITY_TIER_OPTIONS,
  OFFICIAL_SOURCES,
  PRIORITY_CONTEXTS,
  REQUIRED_PREPARATION_ITEMS,
  SERVICE_VARIATION_OPTIONS,
} from './catalog.js';
import {
  escapeCsvCell,
  findDisallowedUploadKeys,
  inspectPrivacyFindings,
  maskAcknowledgementRef,
  redactFreeText,
  sanitizePlainText,
  scrubRecordForPublicShare,
} from './privacy.js';
import {
  diffIsoDays,
  isOfficialGovernmentUrl,
  isValidIsoDate,
  validateAssetCode,
  validateClosureUpdate,
} from './schema.js';

function normalizeToken(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/\(sample\)|\(synthetic.*?\)/gi, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function getSourceById(sourceId) {
  return OFFICIAL_SOURCES.find((s) => s.id === sourceId) || null;
}

/**
 * Evaluates freshness, clickability, and plain-language warnings for an
 * official source entry against a configurable reference date.
 */
export function evaluateSourceFreshness(
  source,
  referenceDate = GUIDE_META.defaultReferenceDate,
  staleThresholdDays = GUIDE_META.staleThresholdDays
) {
  if (!source || typeof source !== 'object') {
    return {
      status: 'unavailable',
      badgeText: '[UNAVAILABLE]',
      ageDays: null,
      isClickable: false,
      safeUrl: '',
      warning: 'Source record is missing or unreadable.',
    };
  }

  const validUrl =
    source.sourceUrl && isOfficialGovernmentUrl(source.sourceUrl)
      ? source.sourceUrl
      : '';

  if (source.dataStatus === 'unavailable' || !validUrl) {
    return {
      status: 'unavailable',
      badgeText: '[UNAVAILABLE]',
      ageDays: isValidIsoDate(source.lastVerifiedDate)
        ? diffIsoDays(source.lastVerifiedDate, referenceDate)
        : null,
      isClickable: false,
      safeUrl: '',
      warning:
        source.fallbackNote ||
        'Official link is unavailable right now. Do not substitute another city portal or SLA.',
    };
  }

  if (source.dataStatus === 'conflicting') {
    return {
      status: 'conflicting',
      badgeText: '[CONFLICT]',
      ageDays: isValidIsoDate(source.lastVerifiedDate)
        ? diffIsoDays(source.lastVerifiedDate, referenceDate)
        : null,
      isClickable: true,
      safeUrl: validUrl,
      warning:
        source.fallbackNote ||
        'Conflicting jurisdiction or routing guidance detected — confirm the responsible agency before escalating.',
    };
  }

  if (!source.lastVerifiedDate || !isValidIsoDate(source.lastVerifiedDate)) {
    return {
      status: 'missing_date',
      badgeText: '[MISSING-DATE]',
      ageDays: null,
      isClickable: true,
      safeUrl: validUrl,
      warning:
        'Missing verification date. Confirm current rules and deadlines directly on the official portal before relying on them.',
    };
  }

  const ageDays = diffIsoDays(source.lastVerifiedDate, referenceDate);
  if (ageDays !== null && ageDays > staleThresholdDays) {
    return {
      status: 'stale',
      badgeText: '[STALE]',
      ageDays,
      isClickable: true,
      safeUrl: validUrl,
      warning: `Last verified ${ageDays} days ago (threshold ${staleThresholdDays} days). Re-verify directly on the official portal before acting.`,
    };
  }

  if (source.dataStatus === 'incomplete') {
    return {
      status: 'incomplete',
      badgeText: '[INCOMPLETE]',
      ageDays,
      isClickable: true,
      safeUrl: validUrl,
      warning:
        source.slaNote ||
        'Some revision dates or fault-class SLA hours are not independently verified in this catalog.',
    };
  }

  if (ageDays !== null && ageDays < 0) {
    return {
      status: 'incomplete',
      badgeText: '[DATE-CHECK]',
      ageDays,
      isClickable: true,
      safeUrl: validUrl,
      warning: `Verification date (${source.lastVerifiedDate}) is later than the selected reference date (${referenceDate}). Confirm locally.`,
    };
  }

  return {
    status: 'verified',
    badgeText: '[VERIFIED]',
    ageDays,
    isClickable: true,
    safeUrl: validUrl,
    warning: '',
  };
}

/**
 * Summarizes freshness health across a list of sources.
 */
export function summarizeSourceHealth(
  sources = OFFICIAL_SOURCES,
  referenceDate = GUIDE_META.defaultReferenceDate
) {
  const counts = {
    total: 0,
    verified: 0,
    stale: 0,
    unavailable: 0,
    conflicting: 0,
    missing_date: 0,
    incomplete: 0,
    syntheticEdgeCases: 0,
  };
  let oldestVerifiedDate = null;

  for (const source of sources) {
    counts.total += 1;
    if (source.dataKind === 'synthetic_edge_case') {
      counts.syntheticEdgeCases += 1;
    }
    const evaluated = evaluateSourceFreshness(source, referenceDate);
    counts[evaluated.status] = (counts[evaluated.status] || 0) + 1;
    if (isValidIsoDate(source.lastVerifiedDate)) {
      if (!oldestVerifiedDate || diffIsoDays(oldestVerifiedDate, source.lastVerifiedDate) < 0) {
        oldestVerifiedDate = source.lastVerifiedDate;
      }
    }
  }

  return { ...counts, oldestVerifiedDate, referenceDate };
}

/**
 * Filters official sources by jurisdiction link, evaluated status, tier, and query.
 */
export function filterSources(
  sources = OFFICIAL_SOURCES,
  { jurisdictionId = 'all', statusFilter = 'all', tierFilter = 'all', query = '' } = {},
  referenceDate = GUIDE_META.defaultReferenceDate
) {
  const q = normalizeToken(query);
  const jurisdiction =
    jurisdictionId && jurisdictionId !== 'all'
      ? JURISDICTION_PROFILES.find((j) => j.id === jurisdictionId) || null
      : null;
  const allowedIds = jurisdiction ? new Set(jurisdiction.sourceIds) : null;

  return sources
    .map((source) => ({
      source,
      freshness: evaluateSourceFreshness(source, referenceDate),
    }))
    .filter(({ source, freshness }) => {
      if (allowedIds && !allowedIds.has(source.id)) return false;
      if (statusFilter !== 'all' && freshness.status !== statusFilter) return false;
      if (tierFilter !== 'all' && source.tier !== tierFilter) return false;
      if (q) {
        const hay = normalizeToken(
          `${source.title} ${source.authority} ${source.jurisdiction} ${source.summary} ${source.slaNote}`
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });
}

/**
 * Resolves the responsible authority, steps, documents, ward-ownership checks,
 * traceable SLA disclosure, and escalation ladder without hard-coding one locality.
 */
export function resolveWorkflowPlan({
  jurisdictionId = 'national_central',
  districtLabel = '',
  localityTierId = 'metro_corporation',
  departmentTrackId = 'municipal_ulb',
  serviceVariationId = 'new_outage_report',
  failureTypeId = 'single_pole_dark',
  priorityContextId = 'pedestrian_crossing',
  assetRef = '',
  referenceDate = GUIDE_META.defaultReferenceDate,
} = {}) {
  const jurisdiction =
    JURISDICTION_PROFILES.find((j) => j.id === jurisdictionId) ||
    JURISDICTION_PROFILES.find((j) => j.id === 'other_state_ut');
  const localityTier =
    LOCALITY_TIER_OPTIONS.find((t) => t.id === localityTierId) || LOCALITY_TIER_OPTIONS[0];
  const department =
    DEPARTMENT_TRACK_OPTIONS.find((d) => d.id === departmentTrackId) || DEPARTMENT_TRACK_OPTIONS[0];
  const serviceVariation =
    SERVICE_VARIATION_OPTIONS.find((s) => s.id === serviceVariationId) || SERVICE_VARIATION_OPTIONS[0];
  const failureType =
    FAILURE_TYPES.find((f) => f.id === failureTypeId) || FAILURE_TYPES[0];
  const priorityContext =
    PRIORITY_CONTEXTS.find((p) => p.id === priorityContextId) || PRIORITY_CONTEXTS[0];

  const linkedSources = jurisdiction.sourceIds
    .map((id) => getSourceById(id))
    .filter(Boolean)
    .map((source) => ({
      source,
      freshness: evaluateSourceFreshness(source, referenceDate),
    }));

  const slaSource = getSourceById(jurisdiction.slaReference.sourceId);
  const slaSourceFreshness = slaSource
    ? evaluateSourceFreshness(slaSource, referenceDate)
    : null;

  const isEmergencyHazard = failureType.isHazard;
  const nonSubstitutionWarning =
    jurisdiction.coverageStatus === 'incomplete'
      ? 'Coverage gap disclosed: no other city’s SLA or complaint form is substituted for this locality.'
      : jurisdiction.coverageStatus === 'conflicting'
        ? 'Conflicting or split-agency jurisdiction detected: verify the exact road/pole owner before escalating.'
        : '';

  const assetCheck = validateAssetCode(assetRef);
  const cleanDistrict = redactFreeText(districtLabel, { max: 80, multiline: false });

  const actionSteps = [];
  if (isEmergencyHazard) {
    actionSteps.push(
      'Immediate safety first: stay clear of exposed wiring, sparks, leaning poles, or standing water near metal poles.'
    );
    actionSteps.push(
      'Call 112 (emergency) and the local power-line fault helpline (1912 where active — confirm locally) directly. Do not wait for an online form.'
    );
  }
  actionSteps.push(
    `Confirm ownership between ${department.authorityLabel} and ${jurisdiction.municipalBody}${cleanDistrict ? ` (${cleanDistrict})` : ''}.`
  );
  actionSteps.push(
    assetCheck.valid && assetCheck.normalized
      ? `Quote public asset stencil ${assetCheck.normalized} alongside the nearest intersection landmark (never a home flat/door number).`
      : 'Note the nearest public intersection/landmark and dark pole count; leave asset code blank if none is safely visible.'
  );
  actionSteps.push(
    serviceVariation.id === 'repeat_outage_escalation' || failureType.id === 'repeat_after_closure'
      ? 'Attach a chronological list of prior masked acknowledgement dates and closure-to-refailure gaps when escalating.'
      : serviceVariation.id === 'premature_closure_challenge'
        ? 'Record the closure date and objective nighttime observation confirming the pole or stretch remained unlit.'
        : 'Submit directly on the verified official portal or civic helpline, then record only the masked acknowledgement reference locally.'
  );
  actionSteps.push(
    'Track the due date printed on your official acknowledgement receipt (do not rely on unverified timelines), then verify closure after dusk before marking resolved.'
  );

  const primaryPortalSafe = isOfficialGovernmentUrl(jurisdiction.officialPortalUrl)
    ? jurisdiction.officialPortalUrl
    : '';
  const statusPortalSafe =
    jurisdiction.statusUrl && isOfficialGovernmentUrl(jurisdiction.statusUrl)
      ? jurisdiction.statusUrl
      : '';

  const escalation = ESCALATION_LADDER.map((step) => {
    const source = getSourceById(step.sourceId);
    return {
      ...step,
      sourceUrl: source && isOfficialGovernmentUrl(source.sourceUrl) ? source.sourceUrl : '',
      lastVerifiedDate: source?.lastVerifiedDate || null,
    };
  });

  return {
    jurisdiction,
    districtLabel: cleanDistrict,
    localityTier,
    department,
    serviceVariation,
    failureType,
    priorityContext,
    isEmergencyHazard,
    nonSubstitutionWarning,
    primaryPortalSafe,
    statusPortalSafe,
    slaDisclosure: {
      ...jurisdiction.slaReference,
      sourceTitle: slaSource?.title || 'Official portal reference',
      sourceUrl: slaSourceFreshness?.safeUrl || '',
      lastVerifiedDate: slaSource?.lastVerifiedDate || null,
      freshnessBadge: slaSourceFreshness?.badgeText || '[UNAVAILABLE]',
      isSourceClickable: Boolean(slaSourceFreshness?.isClickable),
    },
    actionSteps,
    requiredPreparation: REQUIRED_PREPARATION_ITEMS,
    closureChecklist: CLOSURE_EVIDENCE_ITEMS,
    escalation,
    linkedSources,
    referenceDate,
    disclaimer:
      'Independent civic guide only — does not submit complaints, dispatch crews, verify live status, or certify legal/technical eligibility.',
  };
}

/**
 * Validates and privacy-scrubs a user-entered streetlight report draft.
 * Blocks disallowed media/upload keys, validates dates & asset codes, masks
 * acknowledgement references, and scrubs reporter details.
 */
export function validateAndNormalizeAssetReport(
  input,
  referenceDate = GUIDE_META.defaultReferenceDate
) {
  const errors = {};
  const privacyWarnings = [];

  if (!input || typeof input !== 'object') {
    return {
      valid: false,
      errors: { general: 'Report details are required.' },
      privacyWarnings: [],
      record: null,
    };
  }

  const disallowedKeys = findDisallowedUploadKeys(input);
  if (disallowedKeys.length > 0) {
    errors.uploads = `Media or file uploads are not accepted here (${disallowedKeys.join(', ')}) to protect EXIF/location privacy.`;
  }

  const wardLabelRaw = sanitizePlainText(input.wardLabel || '', { max: 60, multiline: false });
  if (!wardLabelRaw || wardLabelRaw.length < 2) {
    errors.wardLabel = 'Enter a ward, zone, or Panchayat name (minimum 2 characters).';
  }

  const corridorRaw = sanitizePlainText(input.corridorLabel || '', { max: 100, multiline: false });
  if (!corridorRaw || corridorRaw.length < 3) {
    errors.corridorLabel = 'Enter a public street, road, or corridor name (minimum 3 characters).';
  }

  const assetCheck = validateAssetCode(input.assetCode);
  if (!assetCheck.valid) {
    errors.assetCode = assetCheck.error;
  }

  const poleCountNum = Number(input.darkPoleCount ?? 1);
  if (!Number.isInteger(poleCountNum) || poleCountNum < 1 || poleCountNum > 500) {
    errors.darkPoleCount = 'Dark pole count must be a whole number between 1 and 500.';
  }

  if (!isValidIsoDate(input.observedDate)) {
    errors.observedDate = 'Enter a valid observed date (YYYY-MM-DD).';
  } else if (isValidIsoDate(referenceDate) && diffIsoDays(input.observedDate, referenceDate) < 0) {
    errors.observedDate = `Observed date cannot be later than reference date (${referenceDate}).`;
  }

  if (input.reportedDate) {
    if (!isValidIsoDate(input.reportedDate)) {
      errors.reportedDate = 'Enter a valid official filing date (YYYY-MM-DD) or leave blank.';
    } else if (isValidIsoDate(input.observedDate) && diffIsoDays(input.observedDate, input.reportedDate) < 0) {
      errors.reportedDate = 'Filing date cannot be earlier than the observed date.';
    } else if (isValidIsoDate(referenceDate) && diffIsoDays(input.reportedDate, referenceDate) < 0) {
      errors.reportedDate = `Filing date cannot be later than reference date (${referenceDate}).`;
    }
  }

  if (input.officialReceiptDueDate) {
    if (!isValidIsoDate(input.officialReceiptDueDate)) {
      errors.officialReceiptDueDate = 'Enter a valid receipt deadline date (YYYY-MM-DD) or leave blank.';
    } else if (input.reportedDate && isValidIsoDate(input.reportedDate) && diffIsoDays(input.reportedDate, input.officialReceiptDueDate) < 0) {
      errors.officialReceiptDueDate = 'Official receipt deadline cannot be earlier than the filing date.';
    }
  }

  const textFieldsToInspect = [
    ['Ward / Zone', input.wardLabel],
    ['District', input.districtLabel],
    ['Street / Corridor', input.corridorLabel],
    ['Landmark', input.landmarkNote],
    ['Observation note', input.summaryNote],
  ];
  for (const [label, value] of textFieldsToInspect) {
    const check = inspectPrivacyFindings(value);
    if (check.changed && check.findings.length > 0) {
      privacyWarnings.push(`${label}: masked/removed ${check.findings.join(', ')}.`);
    }
  }

  const maskedAckRef = maskAcknowledgementRef(input.acknowledgementRef || input.maskedAckRef || '');
  if (input.acknowledgementRef && String(input.acknowledgementRef).trim() && maskedAckRef !== String(input.acknowledgementRef).trim()) {
    privacyWarnings.push('Acknowledgement reference masked to keep at most the last 3 characters.');
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors, privacyWarnings, record: null };
  }

  const safeId =
    input.id && typeof input.id === 'string'
      ? sanitizePlainText(input.id, { max: 64, multiline: false })
      : `local-${referenceDate.replace(/-/g, '')}-${String(Math.floor(100000 + Math.random() * 900000)).slice(0, 6)}`;

  const trackingStatus = input.reportedDate
    ? input.trackingStatus && input.trackingStatus !== 'draft_not_submitted'
      ? input.trackingStatus
      : 'submitted_elsewhere'
    : 'draft_not_submitted';

  const record = scrubRecordForPublicShare({
    id: safeId,
    dataKind: 'local_draft',
    jurisdictionId: input.jurisdictionId || 'national_central',
    districtLabel: input.districtLabel || '',
    localityTierId: input.localityTierId || 'metro_corporation',
    departmentTrackId: input.departmentTrackId || 'municipal_ulb',
    serviceVariationId: input.serviceVariationId || 'new_outage_report',
    failureTypeId: input.failureTypeId || 'single_pole_dark',
    priorityContextId: input.priorityContextId || 'pedestrian_crossing',
    wardLabel: wardLabelRaw,
    corridorLabel: corridorRaw,
    landmarkNote: input.landmarkNote || '',
    assetCode: assetCheck.normalized,
    darkPoleCount: poleCountNum,
    maskedAckRef,
    observedDate: input.observedDate,
    reportedDate: input.reportedDate || '',
    officialReceiptDueDate: input.officialReceiptDueDate || '',
    trackingStatus,
    summaryNote: input.summaryNote || '',
    wardOwnershipVerified: Boolean(input.wardOwnershipVerified),
    closureEvents: Array.isArray(input.closureEvents) ? input.closureEvents : [],
    createdAtDate: referenceDate,
    updatedAtDate: referenceDate,
  });

  return { valid: true, errors: {}, privacyWarnings, record };
}

/**
 * Evaluates SLA deadline posture strictly from user-entered official receipt
 * due dates (never inventing an unverified official SLA deadline).
 */
export function evaluateSlaStatus(
  record,
  referenceDate = GUIDE_META.defaultReferenceDate,
  dueSoonThresholdDays = GUIDE_META.dueSoonThresholdDays
) {
  if (!record) {
    return {
      status: 'no_sla_verified',
      badgeText: '[UNVERIFIED SLA]',
      basis: 'none',
      daysElapsed: null,
      daysRemaining: null,
      explanation: 'No record supplied.',
    };
  }

  const failureType = FAILURE_TYPES.find((f) => f.id === record.failureTypeId);
  const jurisdiction = JURISDICTION_PROFILES.find((j) => j.id === record.jurisdictionId);
  const anchorDate = isValidIsoDate(record.reportedDate)
    ? record.reportedDate
    : isValidIsoDate(record.observedDate)
      ? record.observedDate
      : null;
  const daysElapsed = anchorDate ? Math.max(0, diffIsoDays(anchorDate, referenceDate) ?? 0) : null;

  if (record.trackingStatus === 'closed_verified') {
    return {
      status: 'closed_verified',
      badgeText: '[CLOSED-VERIFIED]',
      basis: 'closure_evidence',
      daysElapsed,
      daysRemaining: null,
      explanation: 'Closure verified locally using checklist items (not an official municipal audit).',
    };
  }

  if (record.trackingStatus === 'closed_pending_check') {
    return {
      status: 'closed_pending_check',
      badgeText: '[VERIFY CLOSURE]',
      basis: 'closure_pending',
      daysElapsed,
      daysRemaining: null,
      explanation: 'Marked closed on notice — check the pole/stretch after dusk before treating as resolved.',
    };
  }

  if (record.trackingStatus === 'reopened_repeat') {
    return {
      status: 'premature_closure',
      badgeText: '[REOPENED / REPEAT]',
      basis: 'repeat_failure',
      daysElapsed,
      daysRemaining: null,
      explanation: 'Fault persisted or returned after closure — keep chronological masked refs for escalation.',
    };
  }

  if (failureType?.isHazard) {
    return {
      status: 'emergency_immediate',
      badgeText: '[URGENT SAFETY]',
      basis: 'life_safety',
      daysElapsed,
      daysRemaining: null,
      explanation: 'Electrical hazard — immediate isolation required via 112 / DISCOM fault desk (1912 where active).',
    };
  }

  if (isValidIsoDate(record.officialReceiptDueDate)) {
    const daysRemaining = diffIsoDays(referenceDate, record.officialReceiptDueDate);
    if (daysRemaining !== null && daysRemaining < 0) {
      return {
        status: 'overdue',
        badgeText: '[OVERDUE]',
        basis: 'official_receipt_deadline',
        daysElapsed,
        daysRemaining,
        explanation: `${Math.abs(daysRemaining)} day(s) past the official receipt due date (${record.officialReceiptDueDate}).`,
      };
    }
    if (daysRemaining !== null && daysRemaining <= dueSoonThresholdDays) {
      return {
        status: 'due_soon',
        badgeText: '[DUE SOON]',
        basis: 'official_receipt_deadline',
        daysElapsed,
        daysRemaining,
        explanation:
          daysRemaining === 0
            ? `Official receipt due date is today (${record.officialReceiptDueDate}).`
            : `Due in ${daysRemaining} day (${record.officialReceiptDueDate}).`,
      };
    }
    return {
      status: 'on_track',
      badgeText: '[ON TRACK]',
      basis: 'official_receipt_deadline',
      daysElapsed,
      daysRemaining,
      explanation: `${daysRemaining} day(s) remaining until official receipt due date (${record.officialReceiptDueDate}).`,
    };
  }

  const refLabel = jurisdiction?.slaReference?.label || 'SLA not verified locally';
  return {
    status: 'no_sla_verified',
    badgeText: '[UNVERIFIED SLA]',
    basis: 'reference_unverified',
    daysElapsed,
    daysRemaining: null,
    explanation:
      jurisdiction?.slaReference?.verificationStatus === 'reference_needs_confirmation'
        ? `No receipt deadline entered. Catalog reference only: ${refLabel} — confirm current circular & applicability.`
        : `No receipt deadline entered (${refLabel}). Add the due date from your official acknowledgement to track SLA status.`,
  };
}

/**
 * Groups records to spot repeat outages on the same public asset code OR the
 * same ward + normalized corridor key. Deliberately avoids merging identical
 * street names across different wards (e.g., two cities' "Station Road").
 */
export function analyzeRepeatOutages(
  records = [],
  {
    repeatWindowDays = GUIDE_META.repeatWindowDays,
    prematureClosureDays = GUIDE_META.prematureClosureDays,
  } = {}
) {
  const groups = new Map();

  for (const record of records) {
    if (!record || typeof record !== 'object') continue;
    const normalizedAsset = record.assetCode ? String(record.assetCode).trim().toUpperCase() : '';
    const wardKey = normalizeToken(record.wardLabel);
    const corridorKey = normalizeToken(record.corridorLabel);

    let groupKey;
    let matchBasis;
    let label;

    if (normalizedAsset) {
      groupKey = `asset:${record.jurisdictionId || 'any'}:${normalizedAsset}`;
      matchBasis = 'exact_asset_code';
      label = `${normalizedAsset} · ${record.wardLabel || 'Ward unspecified'}`;
    } else if (wardKey && corridorKey) {
      groupKey = `corridor:${record.jurisdictionId || 'any'}:${wardKey}:${corridorKey}`;
      matchBasis = 'ward_and_corridor';
      label = `${record.corridorLabel} · ${record.wardLabel}`;
    } else {
      continue;
    }

    if (!groups.has(groupKey)) {
      groups.set(groupKey, {
        groupKey,
        matchBasis,
        label,
        jurisdictionId: record.jurisdictionId || 'national_central',
        wardLabel: record.wardLabel || '',
        corridorLabel: record.corridorLabel || '',
        assetCode: normalizedAsset,
        records: [],
      });
    }
    groups.get(groupKey).records.push(record);
  }

  const clusters = [];

  for (const group of groups.values()) {
    const sorted = [...group.records].sort((a, b) => {
      const da = a.observedDate || a.createdAtDate || '';
      const db = b.observedDate || b.createdAtDate || '';
      return da.localeCompare(db);
    });

    const latestDate = sorted[sorted.length - 1]?.observedDate || '';
    const inWindow = sorted.filter((rec) => {
      if (!isValidIsoDate(rec.observedDate) || !isValidIsoDate(latestDate)) return true;
      const delta = diffIsoDays(rec.observedDate, latestDate);
      return delta !== null && delta >= 0 && delta <= repeatWindowDays;
    });

    let shortestGapDays = null;
    let prematureClosureDetected = false;
    let priorClosureToRefailureDays = null;

    for (let i = 1; i < sorted.length; i += 1) {
      const prev = sorted[i - 1];
      const curr = sorted[i];
      const gap = diffIsoDays(prev.observedDate, curr.observedDate);
      if (gap !== null && gap >= 0) {
        shortestGapDays = shortestGapDays === null ? gap : Math.min(shortestGapDays, gap);
      }

      const prevClosures = Array.isArray(prev.closureEvents)
        ? prev.closureEvents.filter(
            (ev) => ev.status === 'closed_pending_check' || ev.status === 'closed_verified'
          )
        : [];
      const lastClosureDate = prevClosures.length
        ? prevClosures[prevClosures.length - 1].eventDate
        : '';

      if (lastClosureDate && isValidIsoDate(curr.observedDate)) {
        const reFailGap = diffIsoDays(lastClosureDate, curr.observedDate);
        if (reFailGap !== null && reFailGap >= 0 && reFailGap <= prematureClosureDays) {
          prematureClosureDetected = true;
          priorClosureToRefailureDays =
            priorClosureToRefailureDays === null
              ? reFailGap
              : Math.min(priorClosureToRefailureDays, reFailGap);
        }
      }
    }

    if (sorted.some((r) => r.trackingStatus === 'reopened_repeat')) {
      prematureClosureDetected = true;
    }

    const totalDarkPolesPeak = sorted.reduce(
      (maxVal, r) => Math.max(maxVal, Number(r.darkPoleCount) || 1),
      1
    );
    const isRepeat = inWindow.length >= 2;
    const isDarkStretch = totalDarkPolesPeak >= 3;

    if (isRepeat || isDarkStretch || prematureClosureDetected) {
      clusters.push({
        groupKey: group.groupKey,
        matchBasis: group.matchBasis,
        label: group.label,
        jurisdictionId: group.jurisdictionId,
        wardLabel: group.wardLabel,
        corridorLabel: group.corridorLabel,
        assetCode: group.assetCode,
        totalReports: sorted.length,
        reportsInWindow: inWindow.length,
        repeatWindowDays,
        isRepeat,
        isDarkStretch,
        totalDarkPolesPeak,
        shortestGapDays,
        prematureClosureDetected,
        priorClosureToRefailureDays,
        hasSyntheticSample: sorted.some((r) => r.dataKind === 'synthetic_sample'),
        maskedRefs: sorted.map((r) => r.maskedAckRef).filter(Boolean),
        timeline: sorted.map((r) => ({
          id: r.id,
          observedDate: r.observedDate,
          trackingStatus: r.trackingStatus,
          maskedAckRef: r.maskedAckRef,
          darkPoleCount: r.darkPoleCount,
          dataKind: r.dataKind,
        })),
      });
    }
  }

  return clusters.sort((a, b) => {
    if (a.prematureClosureDetected !== b.prematureClosureDetected) {
      return a.prematureClosureDetected ? -1 : 1;
    }
    return b.reportsInWindow - a.reportsInWindow || b.totalDarkPolesPeak - a.totalDarkPolesPeak;
  });
}

/**
 * Applies a validated closure evidence update or reopen/challenge event to a
 * tracker record immutably.
 */
export function applyClosureEvidenceUpdate(
  record,
  update,
  referenceDate = GUIDE_META.defaultReferenceDate
) {
  const validation = validateClosureUpdate(update, referenceDate);
  if (!validation.valid) {
    return { valid: false, errors: validation.errors, record: null };
  }

  const scrubbedNote = redactFreeText(update.note || '', { max: 300, multiline: true });
  const allowedEvidenceIds = new Set(CLOSURE_EVIDENCE_ITEMS.map((item) => item.id));
  const cleanEvidenceIds = Array.isArray(update.evidenceIds)
    ? [...new Set(update.evidenceIds.filter((id) => allowedEvidenceIds.has(id)))]
    : [];

  const nextEvent = {
    id: `ev-${referenceDate.replace(/-/g, '')}-${(record.closureEvents?.length || 0) + 1}`,
    eventDate: update.eventDate,
    status: update.nextStatus,
    evidenceIds: cleanEvidenceIds,
    note: scrubbedNote,
  };

  const nextRecord = scrubRecordForPublicShare({
    ...record,
    trackingStatus: update.nextStatus,
    closureEvents: [...(Array.isArray(record.closureEvents) ? record.closureEvents : []), nextEvent],
    updatedAtDate: referenceDate,
  });

  return { valid: true, errors: {}, record: nextRecord };
}

/**
 * Builds dashboard counts and ward-ownership breakdown for the tracker view.
 */
export function buildTrackerSummary(
  records = [],
  referenceDate = GUIDE_META.defaultReferenceDate
) {
  const clusters = analyzeRepeatOutages(records);
  const summary = {
    total: records.length,
    open: 0,
    overdue: 0,
    dueSoon: 0,
    emergency: 0,
    unverifiedSla: 0,
    closedPendingCheck: 0,
    closedVerified: 0,
    reopenedRepeat: 0,
    repeatHotspots: clusters.filter((c) => c.isRepeat).length,
    prematureClosures: clusters.filter((c) => c.prematureClosureDetected).length,
    unverifiedOwnership: 0,
    byDepartment: {},
  };

  for (const record of records) {
    const sla = evaluateSlaStatus(record, referenceDate);
    if (!record.wardOwnershipVerified) summary.unverifiedOwnership += 1;
    summary.byDepartment[record.departmentTrackId] =
      (summary.byDepartment[record.departmentTrackId] || 0) + 1;

    switch (sla.status) {
      case 'overdue':
        summary.overdue += 1;
        summary.open += 1;
        break;
      case 'due_soon':
        summary.dueSoon += 1;
        summary.open += 1;
        break;
      case 'emergency_immediate':
        summary.emergency += 1;
        summary.open += 1;
        break;
      case 'no_sla_verified':
        summary.unverifiedSla += 1;
        summary.open += 1;
        break;
      case 'on_track':
        summary.open += 1;
        break;
      case 'closed_pending_check':
        summary.closedPendingCheck += 1;
        break;
      case 'closed_verified':
        summary.closedVerified += 1;
        break;
      case 'premature_closure':
        summary.reopenedRepeat += 1;
        summary.open += 1;
        break;
      default:
        break;
    }
  }

  return summary;
}

/**
 * Generates privacy-scrubbed public-safe exports in JSON, formula-safe CSV, or
 * plain-text summary format with explicit disclaimers and dated source links.
 */
export function buildPublicSafeExport(records = [], plan = null, referenceDate = GUIDE_META.defaultReferenceDate) {
  const safeRecords = records.map((r) => {
    const clean = scrubRecordForPublicShare(r);
    const sla = evaluateSlaStatus(clean, referenceDate);
    return {
      ...clean,
      slaStatus: sla.status,
      slaBadge: sla.badgeText,
      slaExplanation: sla.explanation,
    };
  });

  const clusters = analyzeRepeatOutages(safeRecords);
  const disclaimer =
    'INDEPENDENT CIVIC GUIDE — NOT AN OFFICIAL GOVERNMENT SUBMISSION, LIVE FEED, OR LEGAL/TECHNICAL VERIFICATION. ZERO REPORTER PII INCLUDED.';

  const sourcesCited = (plan?.linkedSources || []).map(({ source, freshness }) => ({
    id: source.id,
    title: source.title,
    authority: source.authority,
    jurisdiction: source.jurisdiction,
    sourceUrl: freshness.isClickable ? freshness.safeUrl : null,
    status: freshness.status,
    lastVerifiedDate: source.lastVerifiedDate,
  }));

  const json = JSON.stringify(
    {
      guideId: GUIDE_META.id,
      issueNumber: GUIDE_META.issueNumber,
      referenceDate,
      disclaimer,
      selectedJurisdiction: plan?.jurisdiction?.name || 'All Jurisdictions',
      slaReferenceNote: plan?.slaDisclosure?.detail || '',
      sourcesCited,
      repeatOutageClusters: clusters,
      records: safeRecords,
    },
    null,
    2
  );

  const csvHeader = [
    'record_id',
    'data_kind',
    'jurisdiction_id',
    'district',
    'ward',
    'corridor',
    'asset_code',
    'dark_pole_count',
    'department_track',
    'ownership_verified',
    'failure_type',
    'masked_ack_ref',
    'observed_date',
    'reported_date',
    'official_receipt_due_date',
    'tracking_status',
    'sla_badge',
    'summary_note',
  ].map(escapeCsvCell);

  const csvRows = safeRecords.map((r) =>
    [
      r.id,
      r.dataKind,
      r.jurisdictionId,
      r.districtLabel,
      r.wardLabel,
      r.corridorLabel,
      r.assetCode,
      r.darkPoleCount,
      r.departmentTrackId,
      r.wardOwnershipVerified ? 'yes' : 'no',
      r.failureTypeId,
      r.maskedAckRef,
      r.observedDate,
      r.reportedDate,
      r.officialReceiptDueDate,
      r.trackingStatus,
      r.slaBadge,
      r.summaryNote,
    ].map(escapeCsvCell)
  );
  const csv = [csvHeader.join(','), ...csvRows.map((row) => row.join(','))].join('\n');

  const lines = [
    'Municipal Streetlight Asset Failure, Repair SLA & Repeat-Outage Tracker (#6445)',
    disclaimer,
    `Reference Date: ${referenceDate}`,
    `Selected Jurisdiction: ${plan?.jurisdiction?.name || 'All Jurisdictions'}`,
    '',
    `Tracked Records (${safeRecords.length}):`,
    ...safeRecords.map(
      (r) =>
        `- [${r.dataKind === 'synthetic_sample' ? 'SAMPLE' : 'LOCAL_DRAFT'}] ${r.slaBadge} ${r.wardLabel} | ${r.corridorLabel} | Asset: ${r.assetCode || 'none'} | Ack: ${r.maskedAckRef || 'none'} | Observed: ${r.observedDate || 'n/a'} | Due: ${r.officialReceiptDueDate || 'unverified'}`
    ),
    '',
    `Repeat-Outage / Dark-Stretch Clusters (${clusters.length}):`,
    ...(clusters.length
      ? clusters.map(
          (c) =>
            `- ${c.label}: ${c.reportsInWindow} report(s) in ${c.repeatWindowDays}d${c.prematureClosureDetected ? ' [PREMATURE CLOSURE RISK]' : ''}${c.isDarkStretch ? ` [DARK STRETCH: ${c.totalDarkPolesPeak} poles]` : ''}`
        )
      : ['- None flagged.']),
    '',
    'Sources Cited:',
    ...sourcesCited.map(
      (s) =>
        `- ${s.title} (${s.jurisdiction}) | Status: ${s.status} | Verified: ${s.lastVerifiedDate || 'missing'} | URL: ${s.sourceUrl || 'unavailable'}`
    ),
  ];
  const text = lines.join('\n');

  return { json, csv, text };
}
