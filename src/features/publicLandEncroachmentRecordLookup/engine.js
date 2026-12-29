/**
 * @file engine.js
 * @description Pure deterministic logic for Issue #6953:
 * - Source freshness evaluation (verified, aging, stale >180d, incomplete, conflicting, unavailable)
 * - Jurisdiction-aware multi-tier pathway builder (central, state, district, local_body)
 * - Source directory filtering & health summary
 * - Local note validation, duplicate detection & PII enforcement
 * - Privacy-safe correction report draft builder (never transmitted by Civic Help Setu)
 * - Offline packet export (JSON, CWE-1236 neutralized CSV, plain text)
 */

import {
  ALLOWED_OFFICIAL_HOSTS,
  CATALOG_RULE_VERSION,
  DOCUMENT_CHECKLIST,
  ESCALATION_OPTIONS,
  ISSUE_TYPES,
  LAND_CATEGORIES,
  OFFICIAL_SOURCES,
  PROCESS_STAGES,
  STATE_PROFILES,
} from './catalog.js';
import {
  AGING_AFTER_DAYS,
  DEFAULT_REFERENCE_DATE,
  GOVERNANCE_TIER_LABELS,
  LOCAL_BODY_TYPES,
  RECORD_PROVENANCE_TYPES,
  STALE_AFTER_DAYS,
  isIsoDate,
} from './schema.js';
import {
  neutralizeCsvCell,
  redactSensitiveText,
  safeHttpsUrl,
  sanitizePlainLine,
  scanSensitiveText,
  validateMaskedReference,
} from './privacy.js';

function daysBetween(olderIso, newerIso) {
  const older = new Date(`${olderIso}T00:00:00Z`).getTime();
  const newer = new Date(`${newerIso}T00:00:00Z`).getTime();
  if (Number.isNaN(older) || Number.isNaN(newer)) return null;
  return Math.floor((newer - older) / (1000 * 60 * 60 * 24));
}

export function evaluateSourceFreshness(source, asOfDate = DEFAULT_REFERENCE_DATE) {
  const safeRefDate = isIsoDate(asOfDate) ? asOfDate : DEFAULT_REFERENCE_DATE;
  const safeUrl = safeHttpsUrl(source?.sourceUrl, ALLOWED_OFFICIAL_HOSTS);

  if (!source || !safeUrl) {
    return {
      status: 'unavailable',
      label: 'Unsafe / Unavailable URL',
      ageDays: null,
      needsCaution: true,
      safeUrl: null,
      reason: 'Source URL failed allowlisted HTTPS safety validation.',
    };
  }

  if (source.declaredStatus === 'unavailable') {
    return {
      status: 'unavailable',
      label: 'Unavailable',
      ageDays: isIsoDate(source.lastVerifiedDate)
        ? daysBetween(source.lastVerifiedDate, safeRefDate)
        : null,
      needsCaution: true,
      safeUrl,
      reason: 'Portal recorded as temporarily unavailable; use listed offline fallback.',
    };
  }

  if (source.declaredStatus === 'conflicting') {
    return {
      status: 'conflicting',
      label: 'Conflicting',
      ageDays: isIsoDate(source.lastVerifiedDate)
        ? daysBetween(source.lastVerifiedDate, safeRefDate)
        : null,
      needsCaution: true,
      safeUrl,
      reason: 'Overlapping or conflicting agency records noted; confirm custodian in writing.',
    };
  }

  if (source.declaredStatus === 'incomplete' || !isIsoDate(source.lastVerifiedDate)) {
    return {
      status: 'incomplete',
      label: 'Incomplete',
      ageDays: null,
      needsCaution: true,
      safeUrl,
      reason: 'Verification date or jurisdiction metadata is incomplete; verify manually.',
    };
  }

  const ageDays = daysBetween(source.lastVerifiedDate, safeRefDate);
  if (ageDays === null || ageDays < 0) {
    return {
      status: 'incomplete',
      label: 'Incomplete',
      ageDays: null,
      needsCaution: true,
      safeUrl,
      reason: 'Verification date could not be compared reliably.',
    };
  }

  if (source.declaredStatus === 'stale' || ageDays > STALE_AFTER_DAYS) {
    return {
      status: 'stale',
      label: 'Stale (>180 days)',
      ageDays,
      needsCaution: true,
      safeUrl,
      reason: `Last verified ${ageDays} days ago (exceeds ${STALE_AFTER_DAYS}-day threshold).`,
    };
  }

  if (ageDays > AGING_AFTER_DAYS) {
    return {
      status: 'aging',
      label: 'Aging (91–180 days)',
      ageDays,
      needsCaution: true,
      safeUrl,
      reason: `Last verified ${ageDays} days ago; re-check before formal reliance.`,
    };
  }

  return {
    status: 'verified',
    label: 'Verified (≤90 days)',
    ageDays,
    needsCaution: false,
    safeUrl,
    reason: `Verified ${ageDays} days ago.`,
  };
}

export function summarizeSourceHealth(sources = OFFICIAL_SOURCES, asOfDate = DEFAULT_REFERENCE_DATE) {
  const counts = {
    total: sources.length,
    verified: 0,
    aging: 0,
    stale: 0,
    incomplete: 0,
    conflicting: 0,
    unavailable: 0,
  };

  for (const source of sources) {
    const result = evaluateSourceFreshness(source, asOfDate);
    if (Object.hasOwn(counts, result.status)) {
      counts[result.status] += 1;
    }
  }

  return counts;
}

export function filterOfficialSources(
  sources = OFFICIAL_SOURCES,
  filters = {},
  asOfDate = DEFAULT_REFERENCE_DATE,
) {
  const query = sanitizePlainLine(filters.query || '', 80).toLowerCase();
  const stateFilter = filters.stateCode || 'ALL';
  const tierFilter = filters.tier || 'all';
  const statusFilter = filters.status || 'all';

  return sources
    .map((source) => ({
      ...source,
      freshness: evaluateSourceFreshness(source, asOfDate),
    }))
    .filter((item) => {
      if (stateFilter !== 'ALL' && item.stateCode !== 'ALL' && item.stateCode !== stateFilter) {
        return false;
      }
      if (tierFilter !== 'all' && item.tier !== tierFilter) {
        return false;
      }
      if (statusFilter !== 'all' && item.freshness.status !== statusFilter) {
        return false;
      }
      if (query) {
        const haystack = [
          item.title,
          item.authority,
          item.sourceUrl,
          item.geography,
          item.ruleVersion,
          item.notes,
          item.fallbackChannel,
          GOVERNANCE_TIER_LABELS[item.tier] || item.tier,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    })
    .sort((a, b) => a.title.localeCompare(b.title));
}

export function buildPathwayPlan({
  stateCode = 'MH',
  districtId = '',
  localBodyType = 'municipal_corporation',
  landCategoryId = 'revenue_govt_land',
  issueTypeId = 'unauthorized_structure',
  hasRecordMismatch = false,
  urgentSafetyRisk = false,
  preferAnonymous = false,
  asOfDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const stateProfile =
    STATE_PROFILES.find((s) => s.code === stateCode) || STATE_PROFILES[0];
  const district =
    stateProfile.districts.find((d) => d.id === districtId) || stateProfile.districts[0];
  const landCategory =
    LAND_CATEGORIES.find((c) => c.id === landCategoryId) || LAND_CATEGORIES[0];
  const issueType =
    ISSUE_TYPES.find((i) => i.id === issueTypeId) || ISSUE_TYPES[0];
  const localBodyMeta =
    LOCAL_BODY_TYPES.find((b) => b.id === localBodyType) || LOCAL_BODY_TYPES[0];

  const isUrgent = urgentSafetyRisk || issueType.id === 'urgent_hazard';
  const showMismatchGuidance = hasRecordMismatch || issueType.id === 'record_mismatch';

  let primaryTier = landCategory.primaryTier;
  if (localBodyType === 'cantonment_or_special' && landCategory.id === 'municipal_public_space') {
    primaryTier = 'local_body';
  }
  if (showMismatchGuidance && landCategory.id !== 'central_corridor') {
    primaryTier = 'district';
  }

  let primaryAuthority = stateProfile.districtAuthority;
  let primaryReason = `Public-land records and statutory anti-encroachment orders for ${landCategory.label} in ${stateProfile.name} generally rest with district revenue officers.`;

  if (landCategory.id === 'central_corridor') {
    primaryAuthority =
      'Central Land Custodian (NHAI/MoRTH Highway Administrator, Railway DRM Estate Officer, or Cantonment/Defence Estates Officer)';
    primaryReason =
      'Central corridors follow Union statutes (e.g., Control of NH Act, Railways Act, Cantonments Act). Local municipal offices typically cannot act without the central custodian.';
  } else if (landCategory.id === 'forest_fringe') {
    primaryAuthority = `State Forest Department (Divisional Forest Officer — ${district.name})`;
    primaryReason =
      'Forest/protected-area parcels fall under forest and conservation statutes with central statutory oversight via MoEF&CC.';
  } else if (landCategory.id === 'waterbody_wetland') {
    primaryAuthority = `State Wetland / Water Resources Authority + ${stateProfile.districtAuthority}`;
    primaryReason =
      'Waterbodies and notified wetlands often require joint verification by Water Resources/Wetland authority and Revenue demarcation staff.';
  } else if (localBodyType === 'cantonment_or_special' && landCategory.id !== 'revenue_govt_land') {
    primaryAuthority = stateProfile.localAuthorityNotes.cantonment_or_special;
    primaryReason =
      'Special planning authorities and Cantonment Boards maintain their own estate enforcement wings distinct from general municipal limits.';
  } else if (landCategory.id === 'municipal_public_space') {
    primaryAuthority =
      stateProfile.localAuthorityNotes[localBodyType] ||
      stateProfile.localAuthorityNotes.municipal_corporation;
    primaryReason = `Urban civic spaces (roads, footpaths, parks, drains) under ${localBodyMeta.label} are routed first to the local civic body.`;
  } else if (landCategory.id === 'village_commons') {
    primaryAuthority = stateProfile.localAuthorityNotes.gram_panchayat;
    primaryReason =
      'Village commons (gochar, shamlat, tank bunds) involve local Gram Panchayat reporting followed by statutory revenue orders.';
  } else if (landCategory.id === 'public_premises') {
    primaryAuthority = 'Campus / Asset-Owning Department Estate Officer (Public Premises Rules)';
    primaryReason =
      'Institutional public premises use dedicated Estate Officer notice-and-hearing procedures.';
  }

  if (showMismatchGuidance) {
    primaryReason +=
      ' Because a record mismatch is flagged, verify certified RoR/FMB records at the Tehsil/Survey office before alleging encroachment.';
  }

  const tierChain = [
    {
      tier: 'local_body',
      label: GOVERNANCE_TIER_LABELS.local_body,
      authority:
        stateProfile.localAuthorityNotes[localBodyType] ||
        stateProfile.localAuthorityNotes.municipal_corporation,
      role:
        landCategory.id === 'municipal_public_space' || landCategory.id === 'village_commons'
          ? 'Primary intake & factual site report'
          : 'Secondary coordination / civic obstruction check',
      isPrimary: primaryTier === 'local_body',
    },
    {
      tier: 'district',
      label: GOVERNANCE_TIER_LABELS.district,
      authority: stateProfile.districtAuthority,
      role:
        primaryTier === 'district'
          ? 'Primary statutory notice, demarcation & revenue order authority'
          : 'Survey demarcation & supervisory oversight',
      isPrimary: primaryTier === 'district',
    },
    {
      tier: 'state',
      label: GOVERNANCE_TIER_LABELS.state,
      authority: stateProfile.stateAuthority,
      role: `Maintains ${stateProfile.recordTerminology} & state-level grievance portal`,
      isPrimary: primaryTier === 'state',
    },
    {
      tier: 'central',
      label: GOVERNANCE_TIER_LABELS.central,
      authority: landCategory.centralOverlay
        ? 'MoRTH / Railways / DGDE / MoEF&CC / CPGRAMS'
        : 'DARPG (CPGRAMS), DoLR/DILRMP, RTI Online, e-Courts',
      role: landCategory.centralOverlay
        ? 'Primary statutory or central-corridor oversight'
        : 'Escalation, national standards & judicial stay lookup',
      isPrimary: primaryTier === 'central',
    },
  ];

  const candidateIds = new Set([
    'central-cpgrams',
    'central-rti',
    'central-ecourts',
  ]);

  if (landCategory.id === 'central_corridor') {
    candidateIds.add('central-morth');
    candidateIds.add('central-rlda');
    candidateIds.add('central-echhawani');
  }
  if (landCategory.id === 'waterbody_wetland' || landCategory.id === 'forest_fringe') {
    candidateIds.add('central-parivesh');
    candidateIds.add('central-ngt');
  }
  if (localBodyType === 'cantonment_or_special') {
    candidateIds.add('central-echhawani');
  }

  const stateSources = OFFICIAL_SOURCES.filter((s) => s.stateCode === stateProfile.code);
  const selectedCentralSources = OFFICIAL_SOURCES.filter((s) => candidateIds.has(s.id));

  const relevantSources = [...stateSources, ...selectedCentralSources].map((source) => ({
    ...source,
    freshness: evaluateSourceFreshness(source, asOfDate),
  }));

  const dataQualityAlerts = relevantSources
    .filter((s) => s.freshness.needsCaution)
    .map((s) => ({
      sourceId: s.id,
      title: s.title,
      status: s.freshness.status,
      label: s.freshness.label,
      reason: s.freshness.reason,
      fallbackChannel: s.fallbackChannel,
    }));

  const recommendedDocuments = DOCUMENT_CHECKLIST.filter(
    (doc) =>
      doc.requiredFor === 'all' ||
      doc.requiredFor === landCategory.id ||
      (showMismatchGuidance && doc.requiredFor === 'record_mismatch'),
  );

  const privacyGuidance = preferAnonymous
    ? 'Anonymous / low-exposure preference active: check whether your state helpline or municipal portal permits anonymous tips. Note that formal statutory eviction hearings or RTI filings normally require a mailing address; consider submitting via a registered civic group or legal-aid desk to limit exposure.'
    : 'Data-minimization reminder: only enter masked references in this workspace. Do not upload or paste Aadhaar, PAN, personal phone numbers, or unverified accusations against private individuals.';

  return {
    catalogRuleVersion: CATALOG_RULE_VERSION,
    asOfDate,
    stateProfile,
    district,
    localBodyMeta,
    landCategory,
    issueType,
    isUrgent,
    showMismatchGuidance,
    preferAnonymous,
    primaryTier,
    primaryAuthority,
    primaryReason,
    tierChain,
    relevantSources,
    dataQualityAlerts,
    recommendedDocuments,
    processStages: PROCESS_STAGES,
    escalationOptions: ESCALATION_OPTIONS,
    privacyGuidance,
    safetyNotice: isUrgent
      ? 'URGENT SAFETY RISK SELECTED: Civic Help Setu cannot dispatch emergency services. Call 112, local police, or the municipal disaster control room immediately before using any record-lookup workflow.'
      : 'Stay safe: document only from public access points. Never trespass, remove structures yourself, or confront occupants.',
  };
}

export function validateLocalNoteDraft(
  draft,
  existingNotes = [],
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  const refCheck = validateMaskedReference(draft?.maskedRef);
  if (!refCheck.valid) {
    return { valid: false, error: refCheck.error, flags: refCheck.flags, redactedKeys: [] };
  }

  const normalizedRef = refCheck.value.toUpperCase();
  const duplicate = existingNotes.some(
    (item) => item.maskedRef.toUpperCase() === normalizedRef && item.id !== draft?.id,
  );
  if (duplicate) {
    return {
      valid: false,
      error: `A local note with masked reference ${refCheck.value} already exists.`,
      flags: [],
      redactedKeys: [],
    };
  }

  const notedDate = sanitizePlainLine(draft?.notedDate || '', 10);
  if (!isIsoDate(notedDate)) {
    return {
      valid: false,
      error: 'Enter a valid observation date in YYYY-MM-DD format.',
      flags: [],
      redactedKeys: [],
    };
  }

  if (isIsoDate(referenceDate) && notedDate > referenceDate) {
    return {
      valid: false,
      error: 'Observation date cannot be in the future.',
      flags: [],
      redactedKeys: [],
    };
  }

  const titleRaw = sanitizePlainLine(draft?.shortTitle || '', 120);
  if (titleRaw.length < 4) {
    return {
      valid: false,
      error: 'Enter a short factual title (at least 4 characters).',
      flags: [],
      redactedKeys: [],
    };
  }

  const titleRedacted = redactSensitiveText(titleRaw);
  const notesRedacted = redactSensitiveText(sanitizePlainLine(draft?.factualNotes || '', 600));
  const redactedKeys = [
    ...new Set([...titleRedacted.redactedKeys, ...notesRedacted.redactedKeys]),
  ];

  const note = {
    id: draft?.id || `note-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    maskedRef: refCheck.value,
    stateCode: sanitizePlainLine(draft?.stateCode || 'MH', 8).toUpperCase(),
    districtLabel: sanitizePlainLine(draft?.districtLabel || '', 80),
    landCategoryId: sanitizePlainLine(draft?.landCategoryId || 'revenue_govt_land', 60),
    stageId: sanitizePlainLine(draft?.stageId || 'record_lookup', 60),
    shortTitle: titleRedacted.sanitized,
    factualNotes: notesRedacted.sanitized,
    notedDate,
    provenance: RECORD_PROVENANCE_TYPES.USER_ENTERED,
    isIllustrativeSample: false,
    officiallyConfirmed: false,
  };

  return {
    valid: true,
    error: '',
    flags: [],
    redactedKeys,
    note,
  };
}

export function buildCorrectionReportDraft(input = {}) {
  const sourceId = sanitizePlainLine(input.sourceId || '', 80);
  const issueType = sanitizePlainLine(input.issueType || 'outdated_url', 40);
  const descriptionRaw = sanitizePlainLine(input.description || '', 500);
  const suggestedUrlRaw = sanitizePlainLine(input.suggestedUrl || '', 240);

  if (!sourceId) {
    return { valid: false, error: 'Select the official source entry you want to report.' };
  }
  if (descriptionRaw.length < 10) {
    return {
      valid: false,
      error: 'Describe what needs correction (at least 10 characters, no personal details).',
    };
  }

  let validatedSuggestedUrl = '';
  if (suggestedUrlRaw) {
    const checked = safeHttpsUrl(suggestedUrlRaw);
    if (!checked) {
      return {
        valid: false,
        error: 'Suggested URL must be a valid HTTPS URL (no credentials, IP literals, or shorteners).',
      };
    }
    validatedSuggestedUrl = checked;
  }

  const scan = scanSensitiveText(descriptionRaw);
  const redacted = redactSensitiveText(descriptionRaw);

  return {
    valid: true,
    error: '',
    hadSensitiveData: scan.hasSensitiveData,
    redactedKeys: redacted.redactedKeys,
    report: {
      feature: 'public-land-encroachment-record-lookup',
      catalogRuleVersion: CATALOG_RULE_VERSION,
      sourceId,
      issueType,
      suggestedUrl: validatedSuggestedUrl || null,
      description: redacted.sanitized,
      transmitted: false,
      notice:
        'Draft prepared locally only. Civic Help Setu does not transmit correction forms automatically—paste this redacted report into the project issue tracker.',
      createdAt: new Date().toISOString(),
    },
  };
}

export function exportLocalNotesJson(notes = []) {
  return JSON.stringify(
    {
      schema: 'civic-help-setu.public-land-encroachment-notes.v1',
      catalogRuleVersion: CATALOG_RULE_VERSION,
      disclaimer:
        'Local user-entered notes and/or illustrative samples only. Not official government records.',
      exportedAt: new Date().toISOString(),
      entries: notes.map((n) => ({
        maskedRef: n.maskedRef,
        stateCode: n.stateCode,
        districtLabel: n.districtLabel,
        landCategoryId: n.landCategoryId,
        stageId: n.stageId,
        shortTitle: redactSensitiveText(n.shortTitle).sanitized,
        factualNotes: redactSensitiveText(n.factualNotes).sanitized,
        notedDate: n.notedDate,
        provenance: n.provenance,
        isIllustrativeSample: Boolean(n.isIllustrativeSample),
        officiallyConfirmed: false,
      })),
    },
    null,
    2,
  );
}

export function exportLocalNotesCsv(notes = []) {
  const header = [
    'masked_ref',
    'state',
    'district',
    'land_category',
    'stage',
    'noted_date',
    'provenance',
    'officially_confirmed',
    'short_title',
    'factual_notes',
  ];
  const rows = notes.map((n) =>
    [
      n.maskedRef,
      n.stateCode,
      n.districtLabel,
      n.landCategoryId,
      n.stageId,
      n.notedDate,
      n.provenance,
      'false',
      redactSensitiveText(n.shortTitle).sanitized,
      redactSensitiveText(n.factualNotes).sanitized,
    ]
      .map(neutralizeCsvCell)
      .join(','),
  );
  return [header.map(neutralizeCsvCell).join(','), ...rows].join('\n');
}

export function exportPathwaySummaryText(plan) {
  if (!plan) return '';
  const lines = [
    'CIVIC HELP SETU — PUBLIC LAND ENCROACHMENT PATHWAY SUMMARY',
    'NOT A GOVERNMENT SERVICE, LEGAL DETERMINATION, OR EMERGENCY DISPATCH.',
    `Rule snapshot: ${plan.catalogRuleVersion} | Reference date: ${plan.asOfDate}`,
    `Geography: ${plan.stateProfile.name} / ${plan.district.name} / ${plan.localBodyMeta.label}`,
    `Land category: ${plan.landCategory.label}`,
    `Issue type: ${plan.issueType.label}`,
    `Primary authority: ${plan.primaryAuthority}`,
    `Why: ${plan.primaryReason}`,
    `Safety: ${plan.safetyNotice}`,
    '',
    'OFFICIAL SOURCES (verify freshness before relying):',
    ...plan.relevantSources.map(
      (s) =>
        `- ${s.title} | ${s.authority} | ${s.freshness.safeUrl || 'N/A'} | Verified: ${
          s.lastVerifiedDate || 'Pending'
        } | Rule: ${s.ruleVersion} | Status: ${s.freshness.label}`,
    ),
    '',
    'PREPARED DOCUMENTS:',
    ...plan.recommendedDocuments.map((d) => `- [ ] ${d.label}`),
  ];
  return lines.join('\n');
}

export function getInitialOnlineStatus() {
  if (typeof navigator === 'undefined' || typeof navigator.onLine !== 'boolean') {
    return true;
  }
  return navigator.onLine;
}
