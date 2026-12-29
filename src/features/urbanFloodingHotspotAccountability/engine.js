/**
 * @file engine.js
 * @description Pure domain logic for Issue #6875: source freshness evaluation,
 * jurisdiction-aware routing, accountability dashboard aggregation, privacy-safe
 * draft building, correction-draft generation, and safe JSON/CSV/TXT exports.
 */

import {
  COMPANION_ROUTES,
  DOCUMENT_PREPARATION_ITEMS,
  ESCALATION_LADDER,
  HOTSPOT_CATEGORY_META,
  ILLUSTRATIVE_HOTSPOT_SAMPLES,
  LOCAL_STATUS_META,
  OFFICIAL_SOURCES,
  OWNERSHIP_META,
  PROCESS_STAGES,
  STATE_PROFILES,
} from './catalog.js';
import {
  escapeCsvCell,
  maskReferenceCode,
  redactSensitiveText,
  sanitizeOfficialUrl,
  scrubControlChars,
} from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  DRAFT_WATERMARK,
  FRESHNESS_LIMITS_DAYS,
  diffDaysIso,
  isValidIsoDate,
  validateApproximateCoordinates,
  validateCorrectionDraftRecord,
  validateHotspotDraftRecord,
} from './schema.js';

const SOURCE_BY_ID = new Map(OFFICIAL_SOURCES.map((source) => [source.id, source]));

/**
 * Evaluates a source record's verification & freshness status relative to
 * `referenceDate` using tier-specific volatility thresholds.
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source || typeof source !== 'object') {
    return {
      status: 'missing',
      ageDays: null,
      safeUrl: null,
      canDisplayAsCurrentVerified: false,
      thresholdDays: null,
      explanation: 'Source record is missing or unreadable.',
    };
  }

  const limits =
    FRESHNESS_LIMITS_DAYS[source.freshnessTier] || FRESHNESS_LIMITS_DAYS.municipal_grievance;

  if (source.catalogStatus === 'unavailable') {
    return {
      status: 'unavailable',
      ageDays: source.lastVerifiedDate ? diffDaysIso(source.lastVerifiedDate, referenceDate) : null,
      safeUrl: sanitizeOfficialUrl(source.url),
      canDisplayAsCurrentVerified: false,
      thresholdDays: limits.verified,
      explanation:
        'Live data feed is unavailable in Civic Help Setu. Open the official destination portal directly for current status.',
    };
  }

  const safeUrl = sanitizeOfficialUrl(source.url);
  if (!safeUrl || source.catalogStatus === 'missing') {
    return {
      status: 'missing',
      ageDays: null,
      safeUrl: null,
      canDisplayAsCurrentVerified: false,
      thresholdDays: limits.verified,
      explanation: source.url
        ? 'Official URL failed HTTPS allowlist validation and was withheld.'
        : 'No verified official URL is recorded for this jurisdiction yet.',
    };
  }

  if (source.catalogStatus === 'conflicting') {
    const ageDays = isValidIsoDate(source.lastVerifiedDate)
      ? diffDaysIso(source.lastVerifiedDate, referenceDate)
      : null;
    return {
      status: 'conflicting',
      ageDays,
      safeUrl,
      canDisplayAsCurrentVerified: false,
      thresholdDays: limits.verified,
      explanation:
        source.conflictNote ||
        'Overlapping or conflicting official jurisdiction rules apply. Verify the exact owning agency in writing.',
    };
  }

  if (!isValidIsoDate(source.lastVerifiedDate)) {
    return {
      status: 'missing',
      ageDays: null,
      safeUrl,
      canDisplayAsCurrentVerified: false,
      thresholdDays: limits.verified,
      explanation: 'Last-verified date is missing or invalid; treat this record as unverified.',
    };
  }

  const ageDays = diffDaysIso(source.lastVerifiedDate, referenceDate);
  if (ageDays === null || ageDays < 0) {
    return {
      status: 'conflicting',
      ageDays,
      safeUrl,
      canDisplayAsCurrentVerified: false,
      thresholdDays: limits.verified,
      explanation: 'Verification date is in the future relative to the review date; re-verify manually.',
    };
  }

  if (ageDays <= limits.verified) {
    return {
      status: 'verified',
      ageDays,
      safeUrl,
      canDisplayAsCurrentVerified: true,
      thresholdDays: limits.verified,
      explanation: `Verified ${ageDays} day(s) ago (within the ${limits.verified}-day ${source.freshnessTier.replace(/_/g, ' ')} limit).`,
    };
  }

  if (ageDays <= limits.aging) {
    return {
      status: 'aging',
      ageDays,
      safeUrl,
      canDisplayAsCurrentVerified: false,
      thresholdDays: limits.verified,
      explanation: `Last verified ${ageDays} day(s) ago — aging past ${limits.verified} days; double-check the live portal.`,
    };
  }

  if (ageDays <= limits.stale) {
    return {
      status: 'stale',
      ageDays,
      safeUrl,
      canDisplayAsCurrentVerified: false,
      thresholdDays: limits.verified,
      explanation: `Last verified ${ageDays} day(s) ago — stale; portal links or rules may have changed.`,
    };
  }

  return {
    status: 'expired',
    ageDays,
    safeUrl,
    canDisplayAsCurrentVerified: false,
    thresholdDays: limits.verified,
    explanation: `Last verified ${ageDays} day(s) ago (exceeds ${limits.stale} days). Do not rely on this snapshot without re-checking the official portal.`,
  };
}

export function getEnrichedSources(referenceDate = DEFAULT_REFERENCE_DATE, sources = OFFICIAL_SOURCES) {
  return sources.map((source) => ({
    ...source,
    freshness: evaluateSourceFreshness(source, referenceDate),
  }));
}

function pickUniqueSources(ids, referenceDate) {
  const seen = new Set();
  const out = [];
  for (const id of ids) {
    if (seen.has(id)) continue;
    const found = SOURCE_BY_ID.get(id);
    if (!found) continue;
    seen.add(id);
    out.push({
      ...found,
      freshness: evaluateSourceFreshness(found, referenceDate),
    });
  }
  return out;
}

/**
 * Resolves a jurisdiction-aware workflow plan without applying one
 * jurisdiction's rules universally.
 */
export function resolveFloodingWorkflow({
  stateCode = 'MH',
  localBodyId = '',
  category = 'surface_waterlogging',
  drainOwnership = 'mixed_or_unknown',
  recurrence = 'repeated_monsoon',
  severity = 'major_road_blockage',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const profile =
    STATE_PROFILES.find((item) => item.code === stateCode) ||
    STATE_PROFILES.find((item) => item.code === 'OTHER');

  const localBody =
    profile.localBodies.find((item) => item.id === localBodyId) || profile.localBodies[0];

  const categoryMeta =
    HOTSPOT_CATEGORY_META[category] || HOTSPOT_CATEGORY_META.surface_waterlogging;

  const localIds = [...(localBody?.sourceIds || [])];
  const stateIds = [...(profile.stateSourceIds || [])];
  const districtIds = [...(profile.districtSourceIds || [])];

  const institutionalIds = [];
  if (
    drainOwnership === 'arterial_pwd_highway' ||
    category === 'corridor_highway_rail_flooding' ||
    drainOwnership === 'mixed_or_unknown'
  ) {
    institutionalIds.push('UF-INST-NHAI-20');
  }
  if (
    drainOwnership === 'rail_metro_utility' ||
    category === 'corridor_highway_rail_flooding' ||
    category === 'culvert_outfall_blockage'
  ) {
    institutionalIds.push('UF-INST-RAIL-21');
  }
  if (profile.code === 'DL') {
    institutionalIds.push('UF-DL-DDA-14');
  }

  const centralIds = [
    'UF-NAT-NDMA-01',
    'UF-NAT-CPHEEO-03',
    'UF-NAT-MHA-04',
    'UF-NAT-IMD-02',
    'UF-NAT-CPGRAMS-05',
    'UF-NAT-RTI-06',
  ];
  if (category === 'sewage_stormwater_mix') {
    centralIds.push('UF-NAT-CPCB-24', 'UF-NAT-NGT-08');
  }
  if (category === 'culvert_outfall_blockage' || category === 'debris_or_drain_encroachment') {
    centralIds.push('UF-NAT-WRIS-07', 'UF-NAT-BHUVAN-23');
  }
  if (recurrence === 'unresolved_after_work_order') {
    centralIds.push('UF-NAT-NGT-08');
  }

  const tieredSources = {
    local_body: pickUniqueSources(localIds, referenceDate),
    district: pickUniqueSources(districtIds, referenceDate),
    state: pickUniqueSources(stateIds, referenceDate),
    institutional: pickUniqueSources(institutionalIds, referenceDate),
    central: pickUniqueSources(centralIds, referenceDate),
  };

  const allSources = [
    ...tieredSources.local_body,
    ...tieredSources.district,
    ...tieredSources.state,
    ...tieredSources.institutional,
    ...tieredSources.central,
  ];

  const uncertaintyFlags = [];
  if (profile.variationStatus === 'conflicting' || drainOwnership === 'mixed_or_unknown') {
    uncertaintyFlags.push({
      code: 'ownership_overlap',
      severity: 'warning',
      message:
        'Drain and road ownership may overlap across agencies. Verify the exact owning wing before escalating or accept written handoff details.',
    });
  }
  if (localIds.length === 0 || tieredSources.local_body.some((s) => s.freshness.status === 'missing')) {
    uncertaintyFlags.push({
      code: 'missing_local_portal',
      severity: 'warning',
      message:
        'No verified municipal portal link is bundled for this selection. Check your official urban local body site directly rather than relying on third-party lists.',
    });
  }
  if (allSources.some((s) => s.freshness.status === 'expired' || s.freshness.status === 'stale')) {
    uncertaintyFlags.push({
      code: 'outdated_source',
      severity: 'info',
      message:
        'One or more linked sources are aging, stale, or expired. Confirm current rules, notices, and SLAs directly on the destination portal.',
    });
  }
  if (allSources.some((s) => s.freshness.status === 'unavailable')) {
    uncertaintyFlags.push({
      code: 'live_feed_unavailable',
      severity: 'info',
      message:
        'Live rainfall alerts and live municipal work-order feeds are unavailable in Civic Help Setu.',
    });
  }

  const isImmediateDanger =
    severity === 'life_safety_hazard' ||
    severity === 'deep_or_electrical_risk' ||
    category === 'open_or_damaged_cover';

  const safetyBanner = isImmediateDanger
    ? {
        urgent: true,
        title: 'Safety warning — not an emergency dispatch tool',
        message:
          'Civic Help Setu cannot dispatch rescue, electricity, or municipal crews. Keep away from deep water, open manholes, and live poles; follow local official emergency advisories and verify official control-room numbers locally.',
      }
    : {
        urgent: false,
        title: 'Observe safely from public ground',
        message: categoryMeta.safetyNote,
      };

  const preparationChecklist = [
    ...DOCUMENT_PREPARATION_ITEMS,
    {
      id: `prep-category-${category}`,
      required: false,
      label: categoryMeta.extraPrep,
      reason: `Specific to ${categoryMeta.label.toLowerCase()}.`,
    },
  ];

  const primaryAuthoritySummary =
    drainOwnership === 'arterial_pwd_highway'
      ? 'Primary likely contact: State PWD / Highway Authority (NHAI for National Highways) — confirm municipal handoff.'
      : drainOwnership === 'rail_metro_utility'
        ? 'Primary likely contact: Railway Division / Metro / Utility Owner — check joint culvert agreement with ULB.'
        : profile.variationStatus === 'conflicting' || drainOwnership === 'mixed_or_unknown'
          ? 'Multiple agencies may share jurisdiction — verify road/drain ownership before treating any closure as final.'
          : `Primary likely contact: ${localBody.label} (${categoryMeta.typicalOwner}).`;

  return {
    stateProfile: profile,
    localBody,
    category,
    categoryMeta,
    drainOwnership,
    ownershipLabel: OWNERSHIP_META[drainOwnership] || OWNERSHIP_META.mixed_or_unknown,
    recurrence,
    severity,
    primaryAuthoritySummary,
    safetyBanner,
    uncertaintyFlags,
    tieredSources,
    processStages: PROCESS_STAGES,
    preparationChecklist,
    statusExplanations: LOCAL_STATUS_META,
    escalationLadder: ESCALATION_LADDER,
    companionRoutes: COMPANION_ROUTES,
    referenceDate,
  };
}

/**
 * Strictly returns ONLY public synthetic illustrative records so private user
 * drafts can never appear in public dashboard views.
 */
export function getPublicDashboardRecords(referenceDate = DEFAULT_REFERENCE_DATE) {
  return ILLUSTRATIVE_HOTSPOT_SAMPLES.filter(
    (item) => item.isPublicView === true && item.isIllustrativeSample === true,
  ).map((item) => {
    const source = SOURCE_BY_ID.get(item.sourceId) || null;
    const freshness = evaluateSourceFreshness(source, referenceDate);
    return {
      ...item,
      sourceTitle: source ? source.title : 'Source record missing',
      issuingAuthority: source ? source.issuingAuthority : 'Unverified local body',
      applicableGeography: source ? source.applicableGeography : item.stateCode,
      ruleOrNoticeVersion: source ? source.ruleOrNoticeVersion : 'Not verified',
      lastVerifiedDate: source ? source.lastVerifiedDate : '',
      freshness,
    };
  });
}

export function filterDashboardRecords(records, filters = {}) {
  const {
    stateCode = 'ALL',
    category = 'ALL',
    drainOwnership = 'ALL',
    freshnessStatus = 'ALL',
    search = '',
  } = filters;
  const query = scrubControlChars(search).trim().toLowerCase();

  return records.filter((item) => {
    if (stateCode !== 'ALL' && item.stateCode !== stateCode) return false;
    if (category !== 'ALL' && item.category !== category) return false;
    if (drainOwnership !== 'ALL' && item.drainOwnership !== drainOwnership) return false;
    if (freshnessStatus !== 'ALL' && item.freshness?.status !== freshnessStatus) return false;
    if (query) {
      const haystack = [
        item.id,
        item.municipalityLabel,
        item.localityLabel,
        item.drainageNote,
        item.issuingAuthority,
        item.sourceId,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

export function computeAccountabilitySummary(records) {
  const byFreshness = {
    verified: 0,
    aging: 0,
    stale: 0,
    expired: 0,
    conflicting: 0,
    missing: 0,
    unavailable: 0,
  };
  const byOwnership = {};
  const byState = {};

  for (const item of records) {
    const fStatus = item.freshness?.status || 'missing';
    if (Object.hasOwn(byFreshness, fStatus)) {
      byFreshness[fStatus] += 1;
    }
    byOwnership[item.drainOwnership] = (byOwnership[item.drainOwnership] || 0) + 1;
    byState[item.stateCode] = (byState[item.stateCode] || 0) + 1;
  }

  return {
    total: records.length,
    byFreshness,
    byOwnership,
    byState,
    needsReverification:
      byFreshness.aging +
      byFreshness.stale +
      byFreshness.expired +
      byFreshness.conflicting +
      byFreshness.missing +
      byFreshness.unavailable,
  };
}

/**
 * Validates and builds a strictly private, PII-redacted local hotspot draft.
 * Always forces `isPublicView: false`, `officiallyConfirmed: false`, and
 * `submittedToGovernment: false`.
 */
export function createLocalHotspotDraft(rawInput, referenceDate = DEFAULT_REFERENCE_DATE) {
  const coordCheck = validateApproximateCoordinates(rawInput?.approxLat, rawInput?.approxLon);
  if (!coordCheck.valid) {
    return { valid: false, errors: [coordCheck.error], draft: null, redactedFlags: [] };
  }

  const redactedLocality = redactSensitiveText(rawInput?.localityLabel || '', {
    allowNewlines: false,
  });
  const redactedSummary = redactSensitiveText(rawInput?.summaryNote || '', {
    allowNewlines: true,
  });
  const redactedFlags = Array.from(
    new Set([...redactedLocality.redactedFlags, ...redactedSummary.redactedFlags]),
  );

  const candidate = {
    id: `LOCAL-${Date.now().toString(36).toUpperCase()}`,
    schemaVersion: '1.0.0',
    stateCode: scrubControlChars(rawInput?.stateCode || '').trim(),
    localBodyLabel: scrubControlChars(rawInput?.localBodyLabel || '').trim() || 'Local body (check portal)',
    localityLabel: redactedLocality.text,
    category: rawInput?.category || 'surface_waterlogging',
    drainOwnership: rawInput?.drainOwnership || 'mixed_or_unknown',
    recurrence: rawInput?.recurrence || 'first_time',
    severity: rawInput?.severity || 'localized_nuisance',
    observedDate: scrubControlChars(rawInput?.observedDate || referenceDate).trim(),
    localStatus: rawInput?.localStatus || 'draft_local_only',
    summaryNote: redactedSummary.text,
    maskedRef: maskReferenceCode(rawInput?.ticketRef || ''),
    approxCoords: coordCheck.coords,
    precisionTrimmed: coordCheck.precisionTrimmed,
    redactedFlags,
    createdAt: new Date().toISOString(),
    isPublicView: false,
    officiallyConfirmed: false,
    submittedToGovernment: false,
  };

  const check = validateHotspotDraftRecord(candidate);
  if (!check.valid) {
    return { valid: false, errors: check.errors, draft: null, redactedFlags };
  }

  return { valid: true, errors: [], draft: candidate, redactedFlags };
}

/**
 * Generates a neutral, source-preserving summary draft clearly watermarked as
 * unsubmitted to any government authority.
 */
export function buildRedactedDraftSummary(draft, routingPlan) {
  const lines = [
    DRAFT_WATERMARK,
    'Generated by Civic Help Setu — independent information & navigation aid.',
    'Not verified by any public authority. Verify all details before external filing.',
    '',
  ];

  if (draft) {
    lines.push(`Local Draft ID: ${draft.id}`);
    lines.push(`State / UT: ${draft.stateCode}`);
    lines.push(`General Landmark / Ward: ${draft.localityLabel}`);
    lines.push(`Category: ${HOTSPOT_CATEGORY_META[draft.category]?.label || draft.category}`);
    lines.push(`Drain Ownership (user note): ${OWNERSHIP_META[draft.drainOwnership] || draft.drainOwnership}`);
    lines.push(`Observed Date: ${draft.observedDate}`);
    lines.push(`Local Status: ${LOCAL_STATUS_META[draft.localStatus]?.label || draft.localStatus}`);
    if (draft.maskedRef) {
      lines.push(`Masked Reference: ${draft.maskedRef}`);
    }
    if (draft.approxCoords) {
      lines.push(
        `Approximate Coords (~110m capped): ${draft.approxCoords.lat.toFixed(3)}, ${draft.approxCoords.lon.toFixed(3)}`,
      );
    }
    if (draft.summaryNote) {
      lines.push(`Observation Note (redacted): ${draft.summaryNote}`);
    }
    if (draft.redactedFlags?.length) {
      lines.push(`Auto-redacted field categories: ${draft.redactedFlags.join(', ')}`);
    }
  } else {
    lines.push('No local draft selected — summary reflects current routing checklist only.');
  }

  if (routingPlan) {
    lines.push('');
    lines.push(`Routing Summary: ${routingPlan.primaryAuthoritySummary}`);
    lines.push(`Reference Date: ${routingPlan.referenceDate}`);
    lines.push('Official Sources & Freshness:');
    const tiers = ['local_body', 'district', 'state', 'institutional', 'central'];
    for (const tier of tiers) {
      for (const src of routingPlan.tieredSources[tier] || []) {
        lines.push(
          `- [${src.id}] ${src.issuingAuthority} | ${src.freshness.status.toUpperCase()} | Verified: ${src.lastVerifiedDate || 'missing'} | Version: ${src.ruleOrNoticeVersion} | URL: ${src.freshness.safeUrl || 'MISSING'}`,
        );
      }
    }
  }

  return lines.join('\n');
}

/**
 * Builds a zero-PII local draft for reporting inaccurate, outdated, conflicting,
 * or broken official-source entries (never falsely submits to a server).
 */
export function buildCorrectionReportDraft(rawInput, referenceDate = DEFAULT_REFERENCE_DATE) {
  const redactedDesc = redactSensitiveText(rawInput?.description || '', { allowNewlines: true });
  const proposedUrlRaw = scrubControlChars(rawInput?.proposedUrl || '').trim();
  const safeProposedUrl = proposedUrlRaw ? sanitizeOfficialUrl(proposedUrlRaw) : null;
  const urlRejected = Boolean(proposedUrlRaw) && !safeProposedUrl;

  const candidate = {
    id: `COR-${Date.now().toString(36).toUpperCase()}`,
    sourceId: scrubControlChars(rawInput?.sourceId || '').trim(),
    issueType: rawInput?.issueType || 'outdated_link_or_date',
    description: redactedDesc.text,
    proposedOfficialUrl: safeProposedUrl,
    urlRejected,
    redactedFlags: redactedDesc.redactedFlags,
    createdDate: referenceDate,
    submittedToServer: false,
    note: 'Local draft only — submit via repository GitHub issue template without personal data.',
  };

  const check = validateCorrectionDraftRecord(candidate);
  const errors = [...check.errors];
  if (urlRejected) {
    errors.push(
      'Proposed URL must use HTTPS and match a vetted official government domain (or leave blank and name the portal in text).',
    );
  }
  return { valid: errors.length === 0, errors, draft: errors.length === 0 ? candidate : null };
}

export function exportDraftsAsJson(drafts, referenceDate = DEFAULT_REFERENCE_DATE) {
  return JSON.stringify(
    {
      notice: DRAFT_WATERMARK,
      exportedAt: referenceDate,
      scope: 'private_local_drafts_only',
      records: drafts.map((d) => ({
        ...d,
        isPublicView: false,
        officiallyConfirmed: false,
        submittedToGovernment: false,
      })),
    },
    null,
    2,
  );
}

export function exportRecordsAsCsv(records) {
  const headers = [
    'id',
    'scope',
    'stateCode',
    'localityLabel',
    'category',
    'drainOwnership',
    'observedDate',
    'maskedRef',
    'status',
    'officiallyConfirmed',
  ];
  const rows = [headers.map(escapeCsvCell).join(',')];

  for (const r of records) {
    const scope = r.isIllustrativeSample ? 'illustrative_sample' : 'private_local_draft';
    const statusText = r.isIllustrativeSample
      ? r.localStatusLabel || ''
      : LOCAL_STATUS_META[r.localStatus]?.label || r.localStatus || '';
    const cells = [
      r.id,
      scope,
      r.stateCode,
      r.localityLabel,
      r.category,
      r.drainOwnership,
      r.observedDate,
      r.maskedRef || '',
      statusText,
      'false',
    ];
    rows.push(cells.map(escapeCsvCell).join(','));
  }

  return rows.join('\n');
}
