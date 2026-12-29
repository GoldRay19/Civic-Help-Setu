/**
 * @file engine.js
 * @description Pure deterministic logic for freshness auditing, facility filtering,
 * jurisdiction & local-body ownership complaint routing, adaptive evidence checklists,
 * non-binding follow-up milestones, redacted exports, and correction draft generation
 * for the Cremation and Burial Ground Service Transparency Directory (#7326).
 */

import {
  ACCESSIBILITY_FEATURES,
  COMPLAINT_CATEGORIES,
  CORRECTION_TYPES,
  EVIDENCE_CHECKLIST_ITEMS,
  FACILITY_DIRECTORY,
  GUIDE_META,
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
  OWNERSHIP_TYPES,
} from './catalog.js';
import { redactSensitiveText, safeOfficialLink, sanitizeDraftFields } from './privacy.js';
import { isValidIsoDate, validateCorrectionReport, validateFollowUpEntry } from './schema.js';

const MS_PER_DAY = 86_400_000;

export function getDaysSinceVerification(lastVerifiedAt, referenceDate = GUIDE_META.referenceDate) {
  if (!isValidIsoDate(lastVerifiedAt) || !isValidIsoDate(referenceDate)) return null;
  const verifiedMs = Date.parse(`${lastVerifiedAt}T00:00:00Z`);
  const refMs = Date.parse(`${referenceDate}T00:00:00Z`);
  return Math.floor((refMs - verifiedMs) / MS_PER_DAY);
}

export function getEffectiveFreshnessState(
  record,
  { referenceDate = GUIDE_META.referenceDate, maxFreshnessDays = GUIDE_META.maxFreshnessDays } = {},
) {
  if (!record || typeof record !== 'object') return 'unavailable';
  const rawState = record.freshnessState || 'unavailable';
  if (rawState === 'conflict' || rawState === 'incomplete' || rawState === 'unavailable' || rawState === 'outdated') {
    return rawState;
  }
  const ageDays = getDaysSinceVerification(record.lastVerifiedAt, referenceDate);
  if (ageDays === null) return 'unavailable';
  if (ageDays > maxFreshnessDays) return 'outdated';
  return 'verified';
}

export function getSourceById(sourceId, sources = OFFICIAL_SOURCES) {
  return sources.find((item) => item.id === sourceId) || null;
}

export function auditSourceCatalog(sources = OFFICIAL_SOURCES, options = {}) {
  const counts = {
    total: 0,
    verified: 0,
    outdated: 0,
    conflict: 0,
    incomplete: 0,
    unavailable: 0,
  };
  const audited = sources.map((source) => {
    const effectiveState = getEffectiveFreshnessState(source, options);
    const ageDays = getDaysSinceVerification(source.lastVerifiedAt, options.referenceDate);
    counts.total += 1;
    counts[effectiveState] = (counts[effectiveState] || 0) + 1;
    return {
      ...source,
      effectiveState,
      ageDays,
      safeUrl: safeOfficialLink(source.sourceUrl),
    };
  });
  return { sources: audited, counts };
}

export function filterFacilities(
  filters = {},
  {
    facilities = FACILITY_DIRECTORY,
    referenceDate = GUIDE_META.referenceDate,
    maxFreshnessDays = GUIDE_META.maxFreshnessDays,
  } = {},
) {
  const {
    jurisdictionId = 'all',
    ownershipType = 'all',
    serviceMode = 'all',
    status = 'all',
    query = '',
    verifiedAccessibleOnly = false,
  } = filters;

  const q = String(query || '').trim().toLowerCase();

  return facilities
    .map((facility) => ({
      ...facility,
      effectiveState: getEffectiveFreshnessState(facility, { referenceDate, maxFreshnessDays }),
      ageDays: getDaysSinceVerification(facility.lastVerifiedAt, referenceDate),
    }))
    .filter((facility) => {
      if (jurisdictionId !== 'all' && facility.jurisdictionId !== jurisdictionId) return false;
      if (ownershipType !== 'all' && facility.ownershipType !== ownershipType) return false;
      if (serviceMode !== 'all' && !facility.serviceModes.includes(serviceMode)) return false;
      if (status !== 'all' && facility.effectiveState !== status) return false;
      if (verifiedAccessibleOnly) {
        const hasYes = ACCESSIBILITY_FEATURES.some((feat) => facility.accessibility?.[feat.id] === 'yes');
        if (!hasYes) return false;
      }
      if (q) {
        const haystack = [
          facility.name,
          facility.nameHi,
          facility.cityOrDistrict,
          facility.ownerAuthority,
          facility.operatorNote,
          facility.publishedFeeLabel,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
}

export function getJurisdictionProfile(jurisdictionId) {
  return (
    JURISDICTION_PROFILES.find((item) => item.id === jurisdictionId) ||
    JURISDICTION_PROFILES.find((item) => item.id === 'national_generic') ||
    JURISDICTION_PROFILES[0]
  );
}

export function resolveComplaintRoute({
  jurisdictionId = 'national_generic',
  ownershipType = 'municipal_corporation',
  issueType = 'overcharging_fee_mismatch',
  insideCantonment = false,
  referenceDate = GUIDE_META.referenceDate,
} = {}) {
  const profile = getJurisdictionProfile(jurisdictionId);
  const effectiveOwnership = insideCantonment ? 'cantonment_board' : ownershipType;
  const ownershipMeta =
    OWNERSHIP_TYPES.find((item) => item.id === effectiveOwnership) || OWNERSHIP_TYPES[0];
  const issueMeta =
    COMPLAINT_CATEGORIES.find((item) => item.id === issueType) || COMPLAINT_CATEGORIES[0];

  const portalSource = getSourceById(profile.portalSourceId);
  const grievanceSource = getSourceById(profile.grievanceSourceId);
  const rtiSource = getSourceById(profile.rtiSourceId);
  const canttSource = getSourceById('src_cantt');
  const waqfSource = getSourceById('src_waqf');
  const pgportalSource = getSourceById('src_pgportal');
  const rbdSource = getSourceById(profile.rbdSourceId);
  const statesSource = getSourceById('src_india_states');

  const effectiveJurisdictionState = getEffectiveFreshnessState(
    { ...profile, lastVerifiedAt: grievanceSource?.lastVerifiedAt || portalSource?.lastVerifiedAt },
    { referenceDate },
  );

  const warnings = [];
  if (insideCantonment && ownershipType !== 'cantonment_board') {
    warnings.push(
      'Cantonment boundary override: facilities inside notified cantonments route to the Cantonment Board (cantt.gov.in), not the surrounding municipal corporation.',
    );
  } else if (effectiveOwnership === 'cantonment_board') {
    warnings.push(
      'Cantonment Board sites are separate from adjacent city municipal portals. Confirm boundaries before filing.',
    );
  }
  if (effectiveOwnership === 'waqf_trust_community') {
    warnings.push(
      'Split responsibility: plot allocation and committee fee disputes go to the Trust / State Waqf Board, while approach road, lighting, and drainage generally belong to the local body.',
    );
  }
  if (effectiveOwnership === 'ppp_or_joint_operator') {
    warnings.push(
      'Contracted operator notice: statutory ownership and approved fee ceilings stay with the local body even when daily operations are outsourced.',
    );
  }
  if (effectiveOwnership === 'gram_panchayat') {
    warnings.push(
      'Rural jurisdiction notice: urban municipal portals do not handle Gram Panchayat grounds. Use Gram Panchayat / Block Development Officer / District Collectorate channels.',
    );
  }
  if (effectiveJurisdictionState === 'conflict') {
    warnings.push('Jurisdiction notice [CONFLICT]: conflicting fee/timing circulars reported; verify on the official portal.');
  } else if (effectiveJurisdictionState === 'outdated') {
    warnings.push('Jurisdiction notice [OUTDATED]: last verified over 180 days ago; re-check portal links and deadlines.');
  } else if (effectiveJurisdictionState === 'incomplete') {
    warnings.push('Jurisdiction notice [INCOMPLETE]: municipal-specific SLA or fee circulars are not yet indexed here.');
  }

  const steps = [];

  steps.push({
    tier: 'facility_operator',
    title:
      effectiveOwnership === 'waqf_trust_community'
        ? '1. Facility / Trust Committee Office'
        : '1. Facility Supervisor / Ghat Office',
    action:
      issueType === 'inaccurate_directory_listing'
        ? 'Cross-check posted signage (hours, fee board, owner name) and prepare a redacted correction draft in the Report Correction tab.'
        : 'Request the displayed fee schedule, numbered official receipt, or written reason for closure/delay before escalating.',
    source:
      effectiveOwnership === 'cantonment_board'
        ? canttSource
        : effectiveOwnership === 'waqf_trust_community'
          ? waqfSource
          : portalSource || statesSource,
    milestone: 'Day 0 — record date, physical observations, and receipt presence locally (no PII).',
  });

  const localBodySource =
    effectiveOwnership === 'cantonment_board'
      ? canttSource
      : effectiveOwnership === 'gram_panchayat'
        ? getSourceById('src_up_panchayat') && jurisdictionId === 'up_state'
          ? getSourceById('src_up_panchayat')
          : statesSource
        : grievanceSource || portalSource || statesSource;

  steps.push({
    tier: 'local_body',
    title:
      effectiveOwnership === 'cantonment_board'
        ? '2. Cantonment Board Health Wing / CEO Desk'
        : effectiveOwnership === 'gram_panchayat'
          ? '2. Gram Panchayat Secretary / BDO'
          : effectiveOwnership === 'waqf_trust_community'
            ? '2. State Waqf Board / Trust Trustees (plus local body for road/water/light)'
            : `2. ${profile.localBodyName}`,
    action:
      issueType === 'ownership_or_record_dispute'
        ? 'Verify statutory register ownership and request the register serial slip needed for RBD Act death registration.'
        : `File a formal grievance citing the facility name, date, and issue category (${issueMeta.label}). Save only the acknowledgment date locally.`,
    source: issueType === 'ownership_or_record_dispute' ? rbdSource || localBodySource : localBodySource,
    milestone: 'Follow-up check — review portal status using your own official reference (not stored here).',
  });

  steps.push({
    tier: 'state',
    title: '3. State Grievance Portal / Urban or Rural Directorate',
    action:
      'If no substantive response arrives within the local body Citizen Charter period, escalate with your prior submission date and redacted observations.',
    source: grievanceSource?.tier === 'state' ? grievanceSource : statesSource,
    milestone: 'Non-binding reminder — exact escalation timelines depend on state Citizen Charter rules.',
  });

  steps.push({
    tier: 'central',
    title: '4. Secondary Public Redress / Statutory Transparency',
    action:
      'Use CPGRAMS for unresolved public-authority grievances (local matters may be forwarded to the state) or RTI for published fee orders, contract terms, and maintenance records.',
    source: issueType === 'overcharging_fee_mismatch' || issueType === 'ownership_or_record_dispute' ? rtiSource || pgportalSource : pgportalSource,
    milestone: 'Optional final tier — keep sensitive IDs and personal contact details out of public notes.',
  });

  return {
    profile,
    ownershipMeta,
    effectiveOwnership,
    issueMeta,
    effectiveJurisdictionState,
    liveStatusAvailable: false,
    warnings,
    steps: steps.map((step) => ({
      ...step,
      safeUrl: step.source ? safeOfficialLink(step.source.sourceUrl) : '',
    })),
    disclaimer: GUIDE_META.disclaimer,
  };
}

export function buildEvidenceChecklist({
  issueType = 'overcharging_fee_mismatch',
  unnaturalDeath = false,
  bplWaiver = false,
  isEscalation = false,
} = {}) {
  return EVIDENCE_CHECKLIST_ITEMS.filter((item) => {
    const tags = item.appliesTo || [];
    if (tags.includes('all')) return true;
    if (tags.includes(issueType)) return true;
    if (unnaturalDeath && tags.includes('unnatural_death')) return true;
    if (bplWaiver && tags.includes('bpl_waiver')) return true;
    if (isEscalation && tags.includes('escalation')) return true;
    return false;
  });
}

export function createFollowUpEntry(rawEntry) {
  const { draft, redactedFields, blockedUploads } = sanitizeDraftFields(rawEntry);
  if (blockedUploads) {
    return {
      ok: false,
      errors: { _uploads: 'File/photo uploads are blocked for privacy.' },
      redactedFields,
    };
  }
  const validation = validateFollowUpEntry(draft);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors, redactedFields };
  }
  return {
    ok: true,
    errors: {},
    redactedFields,
    entry: {
      id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      date: draft.date,
      facilityLabel: draft.facilityLabel,
      category: draft.category,
      note: draft.note,
      dataKind: 'user_local_note',
      isOfficialLiveStatus: false,
    },
  };
}

export function filterFollowUpLog(entries = [], { category = 'all', query = '' } = {}) {
  const q = String(query || '').trim().toLowerCase();
  return entries.filter((item) => {
    if (category !== 'all' && item.category !== category) return false;
    if (q) {
      const text = `${item.facilityLabel || ''} ${item.note || ''} ${item.date || ''}`.toLowerCase();
      if (!text.includes(q)) return false;
    }
    return true;
  });
}

export function buildCorrectionDraft(rawReport) {
  const { draft, redactedFields, blockedUploads } = sanitizeDraftFields(rawReport);
  if (blockedUploads) {
    return {
      ok: false,
      errors: { _uploads: 'File/photo uploads are blocked in correction drafts.' },
      redactedFields,
    };
  }
  const validation = validateCorrectionReport(draft);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors, redactedFields };
  }

  const typeMeta = CORRECTION_TYPES.find((item) => item.id === draft.correctionType);
  const safeProof = draft.proofUrl ? safeOfficialLink(draft.proofUrl) : '';
  const summaryLines = [
    'Cremation & Burial Ground Transparency Directory (#7326) — Unsent Correction Draft',
    'Status: NOT SUBMITTED (Independent informational aid only)',
    `Facility / Entry: ${draft.facilityLabel}`,
    `Correction Category: ${typeMeta ? typeMeta.label : draft.correctionType}`,
    `Official Proof URL: ${safeProof || 'None provided'}`,
    `Details: ${draft.details}`,
    `Redacted Fields Automatically: ${redactedFields.length > 0 ? redactedFields.join(', ') : 'None'}`,
    'Privacy Reminder: Do not add Aadhaar, death certificates, phone numbers, or personal names.',
  ];

  return {
    ok: true,
    errors: {},
    redactedFields,
    draft: {
      facilityLabel: draft.facilityLabel,
      correctionType: draft.correctionType,
      proofUrl: safeProof,
      details: draft.details,
      submitted: false,
      dataKind: 'unsent_correction_draft',
      plainText: summaryLines.join('\n'),
    },
  };
}

export function buildTextExport(entries = []) {
  const lines = [
    'Civic Help Setu — Cremation & Burial Ground Transparency Directory (#7326)',
    'Local Redacted Follow-Up Log (NOT official government status)',
    `Exported Date: ${GUIDE_META.referenceDate}`,
    `Entries: ${entries.length}`,
    '---',
  ];
  for (const item of entries) {
    const safeFacility = redactSensitiveText(item.facilityLabel).text;
    const safeNote = redactSensitiveText(item.note).text;
    lines.push(`[${item.date}] (${item.category}) ${safeFacility}`);
    lines.push(`  Note: ${safeNote}`);
  }
  return lines.join('\n');
}

export function buildJsonExport(entries = []) {
  const sanitized = entries.map((item) => ({
    date: item.date,
    category: item.category,
    facilityLabel: redactSensitiveText(item.facilityLabel).text,
    note: redactSensitiveText(item.note).text,
    dataKind: 'user_local_note',
    isOfficialLiveStatus: false,
  }));
  return JSON.stringify(
    {
      guide: GUIDE_META.id,
      issueNumber: GUIDE_META.issueNumber,
      disclaimer: GUIDE_META.disclaimer,
      liveStatusAvailable: false,
      exportedAt: GUIDE_META.referenceDate,
      entries: sanitized,
    },
    null,
    2,
  );
}
