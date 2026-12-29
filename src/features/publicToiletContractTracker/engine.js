/**
 * @file engine.js
 * @description Pure deterministic logic for Public Toilet Maintenance Contract
 * and Service Quality Complaint Tracker (#7327): 180-day freshness checks,
 * jurisdiction & ownership-aware routing, agency-mismatch warnings, adaptive
 * evidence checklists, contract disclosure audit summary, non-binding
 * follow-up milestones, source filtering, safe redacted exports, and local
 * correction report draft builders.
 */

import {
  COMPLAINT_CATEGORIES,
  CONTRACT_DISCLOSURE_FIELDS,
  EVIDENCE_CHECKLIST_ITEMS,
  FACILITY_OWNERSHIP_OPTIONS,
  FOLLOW_UP_STATUSES,
  GUIDE_META,
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
  TIER_OPTIONS,
} from './catalog.js';
import {
  detectSensitiveData,
  redactDraftObject,
  redactTrackerText,
  sanitizePlainText,
} from './privacy.js';
import {
  isValidIsoDate,
  validateCorrectionReport,
  validateFollowUpInput,
} from './schema.js';

const MS_PER_DAY = 86400000;

function parseIsoUtc(dateStr) {
  if (!isValidIsoDate(dateStr)) return null;
  const [y, m, d] = dateStr.trim().split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function addDaysIso(dateStr, days) {
  const base = parseIsoUtc(dateStr);
  if (base === null) return '';
  const dt = new Date(base + days * MS_PER_DAY);
  return dt.toISOString().slice(0, 10);
}

export function evaluateSourceStatus(source, referenceDate = GUIDE_META.referenceDate) {
  if (!source || typeof source !== 'object') {
    return { effectiveState: 'unavailable', badge: '[UNAVAILABLE]', ageDays: null };
  }

  const baseState = source.freshnessState || 'unavailable';
  const verifiedMs = parseIsoUtc(source.lastVerifiedAt);
  const refMs = parseIsoUtc(referenceDate);
  let ageDays = null;

  if (verifiedMs !== null && refMs !== null) {
    ageDays = Math.floor((refMs - verifiedMs) / MS_PER_DAY);
  }

  let effectiveState = baseState;
  if (baseState === 'verified' && (ageDays === null || ageDays > GUIDE_META.freshnessThresholdDays)) {
    effectiveState = 'outdated';
  }
  if (baseState === 'verified' && ageDays !== null && ageDays < 0) {
    effectiveState = 'conflicting';
  }

  let badge;
  switch (effectiveState) {
    case 'verified':
      badge = '[VERIFIED]';
      break;
    case 'outdated':
      badge = '[OUTDATED]';
      break;
    case 'conflicting':
      badge = '[CONFLICT]';
      break;
    case 'incomplete':
      badge = '[INCOMPLETE]';
      break;
    default:
      badge = '[UNAVAILABLE]';
      break;
  }

  return { effectiveState, badge, ageDays };
}

export function getJurisdictionById(jurisdictionId) {
  return (
    JURISDICTION_PROFILES.find((item) => item.id === jurisdictionId) ||
    JURISDICTION_PROFILES[0]
  );
}

export function getCategoryById(categoryId) {
  return (
    COMPLAINT_CATEGORIES.find((item) => item.id === categoryId) ||
    COMPLAINT_CATEGORIES[0]
  );
}

export function getOwnershipById(ownershipId) {
  return (
    FACILITY_OWNERSHIP_OPTIONS.find((item) => item.id === ownershipId) ||
    FACILITY_OWNERSHIP_OPTIONS[0]
  );
}

export function getTierById(tierId) {
  return TIER_OPTIONS.find((item) => item.id === tierId) || TIER_OPTIONS[1];
}

export function getStatusById(statusId) {
  return FOLLOW_UP_STATUSES.find((item) => item.id === statusId) || FOLLOW_UP_STATUSES[0];
}

export function resolveComplaintRouting({
  jurisdictionId = 'national_central',
  ownershipId = 'municipal_public',
  categoryId = 'unusable_facility',
  tierId = 'city',
  referenceDate = GUIDE_META.referenceDate,
} = {}) {
  const jurisdiction = getJurisdictionById(jurisdictionId);
  const ownership = getOwnershipById(ownershipId);
  const category = getCategoryById(categoryId);
  const tier = getTierById(tierId);

  const freshness = evaluateSourceStatus(
    {
      freshnessState: jurisdiction.freshnessState,
      lastVerifiedAt: jurisdiction.lastVerifiedAt,
    },
    referenceDate
  );

  const warnings = [];
  let agencyMismatch = false;
  let primaryAuthority = jurisdiction.ulbName;
  let primaryPortalUrl = jurisdiction.portalUrl;
  let primaryPortalLabel = jurisdiction.portalLabel;
  let routingSummary;

  if (ownership.id === 'transit_or_agency') {
    agencyMismatch = true;
    primaryAuthority = 'Transit / Facility-Owning Agency (e.g., Indian Railways or Central/State Operator)';
    primaryPortalUrl = 'https://indianrailways.gov.in/';
    primaryPortalLabel = 'Indian Railways Portal (or CPGRAMS)';
    routingSummary =
      'Agency mismatch flagged: toilets inside railway stations, bus depots, highway plazas, or central campuses are usually NOT maintained by the surrounding municipal corporation. File with the owning agency or escalate through CPGRAMS.';
    warnings.push(
      'Do not rely solely on municipal portals (MCD/BMC/BBMP/PMC/etc.) for transit-campus toilets — confirm ownership before submitting.'
    );
  } else if (ownership.id === 'ppp_contracted') {
    primaryAuthority = `${jurisdiction.ulbName} (Contract-Owning ULB — supervises O&M contractor)`;
    routingSummary =
      'Even when a private concessionaire operates the block, the Urban Local Body remains the supervising contract owner. Log defects on the official municipal portal rather than relying only on the caretaker.';
    warnings.push(
      'Contractor details and active SLA terms are not integrated live here; verify the posted operator board or request contract copies via RTI.'
    );
  } else if (ownership.id === 'community_shared') {
    primaryAuthority = `${jurisdiction.ulbName} (Community Toilet / Local Committee Oversight)`;
    routingSummary =
      'For Community Toilets (CT) serving shared settlements, route maintenance or water gaps to the municipal sanitation department alongside any notified RWA/SHG/CBO management committee.';
  } else {
    routingSummary = `Route ${category.label.toLowerCase()} complaints to ${jurisdiction.ulbName} using the official portal below and record non-personal follow-up milestones locally.`;
  }

  if (tier.id === 'operator') {
    warnings.push(
      'On-site caretaker checks help confirm posted boards and receipts, but official escalation requires filing with the municipal authority or owning agency.'
    );
  } else if (tier.id === 'state') {
    warnings.push(
      'State departments usually act on systemic or escalated grievances after a municipal complaint fails to resolve.'
    );
  } else if (tier.id === 'central') {
    warnings.push(
      'Central portals (CPGRAMS / RTI Online / MoHUA / DEPwD) cover central agencies, statutory standards, and linked escalations — not routine daily cleaning logs.'
    );
  }

  if (category.id === 'unclear_user_charge') {
    warnings.push(
      'User charges vary by city and active contract. Civic Help Setu never invents fee rupee amounts — verify the posted municipal rate chart or file an RTI for the approved fee order.'
    );
  }

  if (category.id === 'accessibility_failure') {
    warnings.push(
      'Reference official RPwD Act, 2016 and DEPwD barrier-free standards when reporting locked accessible stalls, missing ramps, or broken grab bars.'
    );
  }

  if (freshness.effectiveState === 'outdated') {
    warnings.push(
      `[OUTDATED] Last verified on ${jurisdiction.lastVerifiedAt} (> ${GUIDE_META.freshnessThresholdDays} days ago). Confirm current helpline and grievance URL directly on the official portal.`
    );
  } else if (freshness.effectiveState === 'conflicting') {
    warnings.push(
      '[CONFLICT] City-level disclosures contain conflicting fee or channel notices. Confirm the physical site board and official helpline.'
    );
  } else if (freshness.effectiveState === 'incomplete') {
    warnings.push(
      '[INCOMPLETE] City-specific rules and helplines are not stored in this local catalog. Discover your municipality via the official State/UT directory.'
    );
  }

  const linkedSources = OFFICIAL_SOURCES.filter((src) => {
    if (jurisdiction.sourceIds.includes(src.id)) return true;
    if (ownership.id === 'transit_or_agency' && (src.id === 'src_railways' || src.id === 'src_cpgrams')) {
      return true;
    }
    if (category.id === 'accessibility_failure' && (src.id === 'src_depwd' || src.id === 'src_indiacode_rpwd')) {
      return true;
    }
    if (category.id === 'contract_sla_breach' && (src.id === 'src_rtionline' || src.id === 'src_eprocure')) {
      return true;
    }
    if (category.id === 'unclear_user_charge' && src.id === 'src_rtionline') {
      return true;
    }
    return false;
  }).map((src) => ({
    ...src,
    freshness: evaluateSourceStatus(src, referenceDate),
  }));

  return {
    jurisdiction,
    ownership,
    category,
    tier,
    freshness,
    agencyMismatch,
    primaryAuthority,
    primaryPortalUrl,
    primaryPortalLabel,
    routingSummary,
    warnings,
    linkedSources,
    isLiveStatusIntegrated: false,
  };
}

export function buildEvidenceChecklist({ categoryId = 'unusable_facility', ownershipId = 'municipal_public' } = {}) {
  const items = EVIDENCE_CHECKLIST_ITEMS.filter((item) => {
    if (item.categories.includes(categoryId)) return true;
    if (ownershipId === 'ppp_contracted' && item.id === 'operator_board_photo') return true;
    return false;
  });

  const seen = new Set();
  return items.filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

export function summarizeContractDisclosures(disclosureStates = {}) {
  const allowedStates = new Set(['present', 'missing', 'conflicting', 'unavailable', 'unchecked']);
  const counts = {
    present: 0,
    missing: 0,
    conflicting: 0,
    unavailable: 0,
    unchecked: 0,
  };

  const fields = CONTRACT_DISCLOSURE_FIELDS.map((field) => {
    const rawState = Object.prototype.hasOwnProperty.call(disclosureStates, field.id)
      ? disclosureStates[field.id]
      : 'unchecked';
    const state = allowedStates.has(rawState) ? rawState : 'unchecked';
    switch (state) {
      case 'present':
        counts.present += 1;
        break;
      case 'missing':
        counts.missing += 1;
        break;
      case 'conflicting':
        counts.conflicting += 1;
        break;
      case 'unavailable':
        counts.unavailable += 1;
        break;
      default:
        counts.unchecked += 1;
        break;
    }
    return { ...field, state };
  });

  const hasTransparencyGaps =
    counts.missing > 0 || counts.conflicting > 0 || counts.unavailable > 0;

  return {
    total: fields.length,
    counts,
    hasTransparencyGaps,
    fields,
    note:
      'Checklist reflects resident observations only — NOT live contract compliance verification from the municipality.',
  };
}

export function buildFollowUpMilestones(firstReportedDate = '') {
  if (!firstReportedDate || !isValidIsoDate(firstReportedDate)) {
    return [];
  }

  return [
    {
      id: 'ms_portal_check',
      offsetLabel: '+2 days (non-binding)',
      targetDate: addDaysIso(firstReportedDate, 2),
      title: 'Check official portal status manually',
      note: 'Review whether a ward inspector was assigned on the official municipal portal. Civic Help Setu does not fetch live status.',
    },
    {
      id: 'ms_ward_reminder',
      offsetLabel: '+7 days (non-binding)',
      targetDate: addDaysIso(firstReportedDate, 7),
      title: 'Send ward / zonal reminder if unresolved',
      note: 'Record a reminder or note if the facility remains unusable or closed without fix. Actual SLAs come from your city Citizen Charter.',
    },
    {
      id: 'ms_escalation_rti',
      offsetLabel: '+15 days (non-binding)',
      targetDate: addDaysIso(firstReportedDate, 15),
      title: 'Consider escalation or RTI contract check',
      note: 'For chronic neglect, closed-without-fix tickets, or unclear user charges, escalate to Zonal Health / Commissioner / CPGRAMS or request contract terms under RTI Act 2005.',
    },
  ];
}

export function createFollowUpEntry(input = {}) {
  const validation = validateFollowUpInput(input);
  if (!validation.valid) {
    return { valid: false, errors: validation.errors, entry: null };
  }

  const s = validation.sanitized;
  const entry = {
    id: `fu_${s.actionDate.replace(/-/g, '')}_${Math.random().toString(36).slice(2, 8)}`,
    actionDate: s.actionDate,
    statusId: s.statusId,
    categoryId: s.categoryId,
    jurisdictionId: s.jurisdictionId,
    facilityLabel: redactTrackerText(s.facilityLabel),
    channelNote: redactTrackerText(s.channelNote),
    note: redactTrackerText(s.note),
    dataKind: 'user_local_note',
    isOfficialLiveStatus: false,
    createdAt: GUIDE_META.referenceDate,
  };

  return { valid: true, errors: [], entry };
}

export function filterFollowUpHistory(entries = [], { statusId = 'all', categoryId = 'all' } = {}) {
  if (!Array.isArray(entries)) return [];
  return entries
    .filter((item) => {
      if (!item || typeof item !== 'object') return false;
      if (statusId !== 'all' && item.statusId !== statusId) return false;
      if (categoryId !== 'all' && item.categoryId !== categoryId) return false;
      return true;
    })
    .slice()
    .sort((a, b) => String(b.actionDate || '').localeCompare(String(a.actionDate || '')));
}

export function filterOfficialSources(
  sources = OFFICIAL_SOURCES,
  {
    query = '',
    tier = 'all',
    freshness = 'all',
    dataKind = 'all',
    referenceDate = GUIDE_META.referenceDate,
  } = {}
) {
  const normalizedQuery = sanitizePlainText(query, { max: 100, multiline: false }).toLowerCase();

  return sources
    .map((src) => ({
      ...src,
      freshness: evaluateSourceStatus(src, referenceDate),
    }))
    .filter((src) => {
      if (tier !== 'all' && src.tier !== tier) return false;
      if (freshness !== 'all' && src.freshness.effectiveState !== freshness) return false;
      if (dataKind !== 'all' && src.dataKind !== dataKind) return false;
      if (normalizedQuery) {
        const hay = `${src.title} ${src.authority} ${src.geography} ${src.ruleVersion} ${src.note || ''}`.toLowerCase();
        if (!hay.includes(normalizedQuery)) return false;
      }
      return true;
    });
}

export function computeSourceHealth(sources = OFFICIAL_SOURCES, referenceDate = GUIDE_META.referenceDate) {
  const counts = {
    total: sources.length,
    verified: 0,
    outdated: 0,
    conflicting: 0,
    incomplete: 0,
    unavailable: 0,
    officialReference: 0,
    illustrativeDemo: 0,
  };

  for (const src of sources) {
    const status = evaluateSourceStatus(src, referenceDate);
    switch (status.effectiveState) {
      case 'verified':
        counts.verified += 1;
        break;
      case 'outdated':
        counts.outdated += 1;
        break;
      case 'conflicting':
        counts.conflicting += 1;
        break;
      case 'incomplete':
        counts.incomplete += 1;
        break;
      default:
        counts.unavailable += 1;
        break;
    }

    if (src.dataKind === 'illustrative_demo') {
      counts.illustrativeDemo += 1;
    } else {
      counts.officialReference += 1;
    }
  }

  return counts;
}

export function validateDraftPrivacy(fields = {}) {
  const categories = new Set();
  for (const value of Object.values(fields)) {
    if (typeof value === 'string') {
      const check = detectSensitiveData(value);
      for (const cat of check.categories) categories.add(cat);
    }
  }
  return {
    hasSensitive: categories.size > 0,
    categories: Array.from(categories),
  };
}

export function buildExportText(state = {}) {
  const routing = resolveComplaintRouting({
    jurisdictionId: state.jurisdictionId,
    ownershipId: state.ownershipId,
    categoryId: state.categoryId,
    tierId: state.tierId,
  });
  const disclosure = summarizeContractDisclosures(state.disclosureStates || {});
  const history = filterFollowUpHistory(state.followUpHistory || []);
  const lines = [
    `${GUIDE_META.title} (Redacted Local Summary)`,
    `Notice: ${GUIDE_META.disclaimer}`,
    `Generated Reference Date: ${GUIDE_META.referenceDate}`,
    '',
    `City / Jurisdiction: ${routing.jurisdiction.name} (${routing.freshness.badge})`,
    `Last Verified: ${routing.jurisdiction.lastVerifiedAt}`,
    `Primary Authority: ${routing.primaryAuthority}`,
    `Official Portal: ${routing.primaryPortalUrl}`,
    `Issue Category: ${routing.category.label}`,
    `Facility Type: ${routing.ownership.label}`,
    `Agency Mismatch Flag: ${routing.agencyMismatch ? 'YES' : 'NO'}`,
    '',
    `Contract Disclosure Check (Local Observations):`,
    `- Present: ${disclosure.counts.present}, Missing: ${disclosure.counts.missing}, Conflicting: ${disclosure.counts.conflicting}, Unavailable: ${disclosure.counts.unavailable}, Unchecked: ${disclosure.counts.unchecked}`,
    '',
    `Evidence Checklist Completed: ${(state.checkedEvidenceIds || []).length}`,
    '',
    `Local Follow-Up History (Non-Live, User Recorded):`,
  ];

  if (history.length === 0) {
    lines.push('- No follow-up entries recorded locally.');
  } else {
    for (const item of history) {
      const st = getStatusById(item.statusId);
      lines.push(
        `- ${item.actionDate} | ${st.label} ${st.badge} | ${redactTrackerText(item.facilityLabel)} | ${redactTrackerText(item.note)}`
      );
    }
  }

  return lines.join('\n');
}

export function buildExportJson(state = {}) {
  const { draft, redactedFields } = redactDraftObject({
    jurisdictionId: state.jurisdictionId,
    ownershipId: state.ownershipId,
    categoryId: state.categoryId,
    tierId: state.tierId,
    firstReportedDate: state.firstReportedDate || '',
    checkedEvidenceIds: Array.isArray(state.checkedEvidenceIds) ? state.checkedEvidenceIds : [],
    disclosureStates: state.disclosureStates || {},
    followUpHistory: Array.isArray(state.followUpHistory) ? state.followUpHistory : [],
  });

  return JSON.stringify(
    {
      tool: GUIDE_META.slug,
      issueNumber: GUIDE_META.issueNumber,
      exportedAt: GUIDE_META.referenceDate,
      isOfficialLiveStatus: false,
      disclaimer: GUIDE_META.disclaimer,
      redactedFields,
      data: draft,
    },
    null,
    2
  );
}

export function buildCorrectionReportDraft(input = {}) {
  const validation = validateCorrectionReport(input);
  if (!validation.valid) {
    return { valid: false, errors: validation.errors, draft: null };
  }

  return {
    valid: true,
    errors: [],
    draft: {
      schemaVersion: '1.0',
      issueNumber: GUIDE_META.issueNumber,
      toolSlug: GUIDE_META.slug,
      status: 'local_unsent_draft',
      createdAt: GUIDE_META.referenceDate,
      transmission: 'none_local_only',
      report: validation.sanitized,
      submissionGuidance:
        'Copy this JSON into a GitHub issue or pull request updating src/features/publicToiletContractTracker/catalog.js.',
    },
  };
}
