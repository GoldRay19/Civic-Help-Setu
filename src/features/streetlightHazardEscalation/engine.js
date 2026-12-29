/**
 * @file engine.js
 * @description Pure deterministic logic for jurisdiction-aware streetlight
 * outage routing, electrical hazard triage, client-side duplicate grouping,
 * adaptive evidence checklists, local non-live tracking, source freshness,
 * redacted exports, and correction report drafts (#7332).
 */

import {
  DEMO_ASSET_REPORTS,
  ESCALATION_LADDER,
  EVIDENCE_ITEMS,
  GUIDE_META,
  ISSUE_CATEGORIES,
  JURISDICTION_PROFILES,
  LOCAL_STATUS_OPTIONS,
  OFFICIAL_SOURCES,
  ROAD_OWNERSHIP_TIERS,
} from './catalog.js';
import { redactDraftObject, redactGuideText, sanitizePlainText } from './privacy.js';
import {
  isValidIsoDate,
  normalizeAssetRef,
  validateCorrectionReport,
  validateReportDraft,
} from './schema.js';

const STOP_WORDS = new Set([
  'a', 'an', 'and', 'at', 'by', 'for', 'from', 'in', 'is', 'lane', 'near',
  'of', 'on', 'or', 'road', 'rd', 'st', 'street', 'the', 'to', 'with',
]);

const BADGE_MAP = Object.freeze({
  verified: '[VERIFIED]',
  outdated: '[OUTDATED]',
  conflicting: '[CONFLICT]',
  incomplete: '[INCOMPLETE]',
  unavailable: '[UNAVAILABLE]',
});

function parseIsoUtcMs(isoDate) {
  if (!isValidIsoDate(isoDate)) return NaN;
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function getStatusBadge(state = 'incomplete') {
  return BADGE_MAP[state] || '[INCOMPLETE]';
}

export function evaluateSourceStatus(
  source,
  referenceDate = GUIDE_META.referenceDate,
  staleThresholdDays = GUIDE_META.staleThresholdDays
) {
  if (!source || typeof source !== 'object') {
    return {
      effectiveState: 'unavailable',
      badge: '[UNAVAILABLE]',
      ageDays: null,
      isStale: false,
      reason: 'Source record is missing or unavailable.',
    };
  }

  const baseState = source.freshnessState || 'incomplete';
  const refMs = parseIsoUtcMs(referenceDate);
  const verMs = parseIsoUtcMs(source.lastVerifiedAt);
  const ageDays =
    Number.isFinite(refMs) && Number.isFinite(verMs)
      ? Math.max(0, Math.floor((refMs - verMs) / 86400000))
      : null;

  if (baseState === 'unavailable' || baseState === 'conflicting' || baseState === 'incomplete') {
    return {
      effectiveState: baseState,
      badge: getStatusBadge(baseState),
      ageDays,
      isStale: ageDays !== null && ageDays > staleThresholdDays,
      reason:
        baseState === 'conflicting'
          ? 'Conflicting guidance across official levels; confirm directly with the assigned desk.'
          : baseState === 'unavailable'
            ? 'Information or live feed is unavailable in this offline civic guide.'
            : 'Some fields (such as SLA hours or circular dates) are not verified here.',
    };
  }

  if (ageDays === null) {
    return {
      effectiveState: 'incomplete',
      badge: '[INCOMPLETE]',
      ageDays: null,
      isStale: false,
      reason: 'Verification date is missing or invalid.',
    };
  }

  if (ageDays > staleThresholdDays) {
    return {
      effectiveState: 'outdated',
      badge: '[OUTDATED]',
      ageDays,
      isStale: true,
      reason: `Last verified ${ageDays} days ago (exceeds ${staleThresholdDays}-day review threshold).`,
    };
  }

  return {
    effectiveState: 'verified',
    badge: '[VERIFIED]',
    ageDays,
    isStale: false,
    reason: `Verified within ${staleThresholdDays}-day review window (${ageDays} days old).`,
  };
}

export function resolveAgencyRouting({
  jurisdictionId = 'national_central',
  issueCategoryId = 'single_pole_outage',
  ownershipId = 'municipal_ulb',
  priorFailures = 0,
  referenceDate = GUIDE_META.referenceDate,
} = {}) {
  const jurisdiction =
    JURISDICTION_PROFILES.find((j) => j.id === jurisdictionId) ||
    JURISDICTION_PROFILES.find((j) => j.id === 'other_state_ut');
  const issue =
    ISSUE_CATEGORIES.find((c) => c.id === issueCategoryId) || ISSUE_CATEGORIES[0];
  const ownership =
    ROAD_OWNERSHIP_TIERS.find((o) => o.id === ownershipId) ||
    ROAD_OWNERSHIP_TIERS.find((o) => o.id === 'unknown');

  const safePrior = Number.isFinite(Number(priorFailures))
    ? Math.max(0, Math.min(50, Math.floor(Number(priorFailures))))
    : 0;

  const isEmergencyHazard = Boolean(issue.electricalHazard);
  const isRepeatPattern = issue.id === 'repeated_outage' || safePrior >= 2;
  const isDarkStretch = issue.id === 'dark_street';

  let primaryAgency = ownership.primaryAuthorityLabel;
  let primaryPortalUrl = jurisdiction.officialPortalUrl;
  let primarySourceId = jurisdiction.sourceIds[0] || 'src-india-states';
  let helplineNote = jurisdiction.helpline;

  if (ownership.id === 'municipal_ulb') {
    primaryAgency = jurisdiction.municipalBody;
    primaryPortalUrl = jurisdiction.officialPortalUrl;
    primarySourceId = jurisdiction.sourceIds[0] || 'src-india-states';
  } else if (ownership.id === 'nhai_highway') {
    primaryAgency = 'National Highways Authority of India (NHAI) / MoRTH';
    primaryPortalUrl = 'https://nhai.gov.in/';
    primarySourceId = 'src-nhai';
    helplineNote = '112 (emergency hazard) / verify active NHAI highway helpline on nhai.gov.in';
  } else if (ownership.id === 'state_highway') {
    primaryAgency = 'State Public Works Department (PWD) / State Highway Authority';
    primaryPortalUrl = 'https://www.india.gov.in/official-website-states-and-union-territories';
    primarySourceId = 'src-morth';
    helplineNote = '112 (emergency hazard) / locate your state PWD portal via india.gov.in';
  } else if (ownership.id === 'discom_feeder') {
    primaryAgency = 'Local Electricity Distribution Company (DISCOM) Fault Desk';
    primaryPortalUrl = 'https://powermin.gov.in/';
    primarySourceId = 'src-powermin';
    helplineNote = '1912 (power fault helpline where active) / 112 (immediate danger)';
  } else if (ownership.id === 'cantonment_railway_private') {
    primaryAgency = 'Respective Estate Office / Cantonment Board / Railway Engineering / RWA';
    primaryPortalUrl = 'https://www.india.gov.in/official-website-states-and-union-territories';
    primarySourceId = 'src-india-states';
    helplineNote = '112 / 1912 for immediate shock hazards regardless of private or campus boundary';
  } else if (ownership.id === 'unknown') {
    primaryAgency = `Confirm ownership first (${jurisdiction.municipalBody} vs. PWD / NHAI / DISCOM)`;
    primaryPortalUrl = jurisdiction.officialPortalUrl;
    primarySourceId = jurisdiction.sourceIds[0] || 'src-india-states';
  }

  const primarySource =
    OFFICIAL_SOURCES.find((s) => s.id === primarySourceId) || OFFICIAL_SOURCES[0];
  const sourceStatus = evaluateSourceStatus(primarySource, referenceDate);

  const routingNotes = [];
  if (isEmergencyHazard) {
    routingNotes.push(
      '[URGENT_SAFETY] Treat exposed wiring, sparking boxes, leaning poles, and waterlogged poles as live electrocution or collapse hazards. Stay clear, keep bystanders away, and call 112 / local DISCOM emergency line (often 1912) directly. Civic Help Setu cannot dispatch crews.'
    );
  }
  if (isRepeatPattern) {
    routingNotes.push(
      'Repeated-outage pattern detected: log prior observation dates and request inspection of the feeder/timer/cable rather than single-lamp reset. Escalate to Ward/Zone Electrical Engineer or CGRF if unresolved.'
    );
  }
  if (isDarkStretch) {
    routingNotes.push(
      'Multi-pole dark stretch: note approximate count of unlit poles and highlight proximity to schools, clinics, bus stops, underpasses, or pedestrian crossings.'
    );
  }
  if (ownership.id === 'unknown') {
    routingNotes.push(
      'Road ownership is unconfirmed. Do not guess: check pole stencil codes, highway kilometre markers, and the official municipal/state directory links.'
    );
  }
  if (ownership.id === 'cantonment_railway_private') {
    routingNotes.push(
      'Municipal grievance desks generally exclude private layouts, cantonments, and railway land. Escalate electrical hazards to 112 / DISCOM immediately regardless of ownership.'
    );
  }
  if (jurisdiction.freshnessState === 'conflicting') {
    routingNotes.push(
      '[CONFLICT] Conflicting guidance noted between state aggregator and local body desks for this jurisdiction. Verify emergency numbers and timelines directly with the assigned authority.'
    );
  }
  if (jurisdiction.freshnessState === 'incomplete') {
    routingNotes.push(
      '[INCOMPLETE] This jurisdiction does not have a dedicated municipal portal verified in the local catalog. Never substitute another city’s SLA or complaint URL.'
    );
  }

  const recommendedSteps = isEmergencyHazard
    ? [
        'Keep at least a safe distance away; do not touch metal poles, guy wires, or standing water.',
        'Warn pedestrians, children, and motorists without entering the hazard zone.',
        'Contact emergency services (112) and the local power fault helpline (1912, confirm locally) for immediate isolation.',
        `Log the public asset code and landmark with ${primaryAgency} once safely clear.`,
      ]
    : isRepeatPattern
      ? [
          'Verify whether the same pole/feeder stencil matches earlier outage notes (see Asset & Duplicates).',
          `Submit the recurring pattern directly on the official portal (${primaryPortalUrl}) — do not rely on local drafts.`,
          'List prior outage dates and request a feeder/cable/timer root-cause inspection.',
          'If closed without physical night-time fix, escalate to the Ward/Zone Electrical Engineer or DISCOM CGRF.',
        ]
      : [
          'Note the public pole stencil or feeder box ID and nearest public cross-street landmark.',
          'Check for matching nearby entries in Asset & Duplicates so multi-pole outages are grouped clearly.',
          `Submit directly through the official portal (${primaryPortalUrl}) — Civic Help Setu does not transmit complaints.`,
          'Keep your official docket/receipt number private and track live status only on the agency portal.',
        ];

  return {
    jurisdiction,
    issue,
    ownership,
    priorFailures: safePrior,
    primaryAgency,
    primaryPortalUrl,
    helplineNote,
    emergencySafetyAlert: isEmergencyHazard,
    repeatEscalationFlag: isRepeatPattern,
    isLiveStatus: false,
    feeDisclosure: jurisdiction.feeDisclosure,
    deadlineDisclosure: jurisdiction.deadlineDisclosure,
    jurisdictionBadge: getStatusBadge(jurisdiction.freshnessState),
    routingNotes,
    recommendedSteps,
    provenance: {
      sourceId: primarySource.id,
      title: primarySource.title,
      authority: primarySource.authority,
      sourceUrl: primarySource.sourceUrl,
      lastVerifiedAt: primarySource.lastVerifiedAt,
      geography: primarySource.geography,
      ruleVersion: primarySource.ruleVersion,
      freshnessState: sourceStatus.effectiveState,
      badge: sourceStatus.badge,
      ageDays: sourceStatus.ageDays,
      reason: sourceStatus.reason,
      dataKind: primarySource.dataKind,
    },
    relatedSources: jurisdiction.sourceIds
      .map((id) => OFFICIAL_SOURCES.find((s) => s.id === id))
      .filter(Boolean)
      .map((s) => ({ ...s, status: evaluateSourceStatus(s, referenceDate) })),
  };
}

export function tokenizeCorridor(text = '') {
  const cleaned = sanitizePlainText(String(text || ''), { max: 200, multiline: false })
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ');
  const tokens = cleaned
    .split(/\s+/)
    .filter((token) => token.length >= 3 && !STOP_WORDS.has(token));
  return new Set(tokens);
}

function getIssueFamily(issueCategoryId) {
  const found = ISSUE_CATEGORIES.find((c) => c.id === issueCategoryId);
  return found ? found.family : 'outage';
}

export function groupPotentialDuplicates({
  candidate = {},
  existingReports = DEMO_ASSET_REPORTS,
  jurisdictionId,
} = {}) {
  const reports = Array.isArray(existingReports) ? existingReports : [];
  const candidateAsset = normalizeAssetRef(candidate.assetRef || '');
  const candidateWard = sanitizePlainText(candidate.ward || '', { max: 60, multiline: false })
    .toLowerCase()
    .trim();
  const candidateTokens = tokenizeCorridor(candidate.corridor || '');
  const candidateFamily = getIssueFamily(candidate.issueCategoryId);
  const filterJur =
    jurisdictionId !== undefined
      ? jurisdictionId
      : candidate.jurisdictionId || '';

  const scopedReports = filterJur
    ? reports.filter((r) => r && r.jurisdictionId === filterJur)
    : reports.filter(Boolean);

  const matches = [];
  for (const report of scopedReports) {
    const reportAsset = normalizeAssetRef(report.assetRef || '');
    const reportWard = String(report.ward || '').toLowerCase().trim();
    const reportTokens = tokenizeCorridor(report.corridor || '');
    const reportFamily = report.family || getIssueFamily(report.issueCategoryId);

    const exactAssetMatch = Boolean(candidateAsset && reportAsset && candidateAsset === reportAsset);

    const sharedTokens = [];
    for (const token of candidateTokens) {
      if (reportTokens.has(token)) sharedTokens.push(token);
    }
    const unionSize = new Set([...candidateTokens, ...reportTokens]).size;
    const jaccard = unionSize > 0 ? sharedTokens.length / unionSize : 0;

    const sameWard = Boolean(!candidateWard || !reportWard || candidateWard === reportWard);
    const corridorMatch =
      sameWard &&
      reportFamily === candidateFamily &&
      (sharedTokens.length >= 2 || jaccard >= 0.45);

    if (exactAssetMatch || corridorMatch) {
      matches.push({
        report,
        matchType: exactAssetMatch ? 'exact_asset_ref' : 'corridor_similarity',
        confidence: exactAssetMatch ? 'high' : jaccard >= 0.6 ? 'medium' : 'low',
        score: exactAssetMatch ? 1 : Number(jaccard.toFixed(2)),
        sharedTokens,
        reason: exactAssetMatch
          ? `Exact public asset reference match (${reportAsset}).`
          : `Matching corridor terms (${sharedTokens.join(', ')}) in same issue family (${candidateFamily}).`,
      });
    }
  }

  matches.sort((a, b) => b.score - a.score);

  return {
    candidateAsset,
    totalScanned: scopedReports.length,
    matches,
    hasPotentialDuplicate: matches.length > 0,
    groupingNote:
      'Local client-side check only against illustrative demo records and your browser tracker. Not connected to any live municipal deduplication system.',
  };
}

export function buildEvidenceChecklist({
  issueCategoryId = 'single_pole_outage',
  ownershipId = 'municipal_ulb',
  priorFailures = 0,
} = {}) {
  const issue =
    ISSUE_CATEGORIES.find((c) => c.id === issueCategoryId) || ISSUE_CATEGORIES[0];
  const isRepeat = issue.id === 'repeated_outage' || Number(priorFailures) >= 2;
  const isHighway = ownershipId === 'nhai_highway' || ownershipId === 'state_highway';

  return EVIDENCE_ITEMS.filter((item) => {
    if (item.requiredFor === 'all') return true;
    if (item.requiredFor === 'dark_street' && issue.id === 'dark_street') return true;
    if (item.requiredFor === 'repeated_outage' && isRepeat) return true;
    if (item.requiredFor === 'hazard' && issue.electricalHazard) return true;
    if (item.requiredFor === 'highway' && isHighway) return true;
    return false;
  });
}

export function evaluateFollowUpMilestones({
  observedDate = '',
  issueCategoryId = 'single_pole_outage',
  priorFailures = 0,
} = {}) {
  if (!observedDate || !isValidIsoDate(observedDate)) {
    return {
      valid: false,
      isBindingSla: false,
      isLiveStatus: false,
      milestones: [],
      note: 'Enter a valid ISO date (YYYY-MM-DD) to generate non-binding local follow-up reminders. No official agency SLA is assumed here.',
    };
  }

  const issue =
    ISSUE_CATEGORIES.find((c) => c.id === issueCategoryId) || ISSUE_CATEGORIES[0];
  const baseMs = parseIsoUtcMs(observedDate);
  const addDays = (days) => new Date(baseMs + days * 86400000).toISOString().slice(0, 10);

  if (issue.electricalHazard) {
    return {
      valid: true,
      isBindingSla: false,
      isLiveStatus: false,
      milestones: [
        {
          id: 'ms-immediate',
          suggestedDate: addDays(0),
          label: 'Immediate hazard isolation call (112 / 1912)',
          note: 'Do not wait for a portal queue when exposed wiring, sparks, leaning poles, or shock risk exist.',
        },
        {
          id: 'ms-same-day-check',
          suggestedDate: addDays(1),
          label: 'Confirm safe cordoning / isolation externally',
          note: 'Re-check with the assigned utility or municipal desk if the hazard remains unaddressed.',
        },
      ],
      note: 'Non-binding safety prompt only — actual response timelines depend on emergency dispatch and the local utility.',
    };
  }

  const isRepeat = issue.id === 'repeated_outage' || Number(priorFailures) >= 2;
  return {
    valid: true,
    isBindingSla: false,
    isLiveStatus: false,
    milestones: [
      {
        id: 'ms-ack',
        suggestedDate: addDays(1),
        label: 'Check external portal acknowledgement / ticket receipt',
        note: 'Non-binding reminder. Confirm directly on the official portal; keep your docket number private.',
      },
      {
        id: 'ms-followup',
        suggestedDate: addDays(isRepeat ? 3 : 7),
        label: isRepeat
          ? 'Follow up with Ward/Zone Engineer citing prior outage dates'
          : 'Re-check street at dusk and inspect official portal status',
        note: 'Non-binding local prompt — not a statutory or agency SLA deadline.',
      },
      {
        id: 'ms-escalate',
        suggestedDate: addDays(14),
        label: 'Consider supervisory / CGRF / CPGRAMS escalation if still dark',
        note: 'Verify your municipality’s actual citizen charter before citing any delay.',
      },
    ],
    note: 'All dates below are non-binding personal follow-up reminders. No official repair SLA is invented by this tool.',
  };
}

export function createLocalTrackingEntry(input = {}) {
  const check = validateReportDraft(input);
  if (!check.valid) {
    return { ok: false, errors: check.errors, entry: null };
  }

  const nowIso = new Date().toISOString().slice(0, 10);
  const { draft: redacted } = redactDraftObject(check.sanitized);
  const entry = {
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    jurisdictionId: sanitizePlainText(input.jurisdictionId || 'national_central', {
      max: 60,
      multiline: false,
    }),
    ...redacted,
    family: getIssueFamily(redacted.issueCategoryId),
    reportedDate: isValidIsoDate(input.reportedDate) ? input.reportedDate : nowIso,
    dataKind: 'local_user_draft',
    isLiveStatus: false,
  };
  return { ok: true, errors: [], entry };
}

export function summarizeLocalStatusTracker(entries = []) {
  const list = Array.isArray(entries) ? entries.filter(Boolean) : [];
  const countsByStatus = {};
  for (const option of LOCAL_STATUS_OPTIONS) {
    countsByStatus[option.id] = 0;
  }

  let hazardCount = 0;
  let repeatedCount = 0;
  for (const item of list) {
    if (countsByStatus[item.statusId] !== undefined) {
      countsByStatus[item.statusId] += 1;
    }
    if (item.family === 'hazard') hazardCount += 1;
    if (item.issueCategoryId === 'repeated_outage' || Number(item.priorFailures) >= 2) {
      repeatedCount += 1;
    }
  }

  return {
    total: list.length,
    hazardCount,
    repeatedCount,
    countsByStatus,
    isLiveStatus: false,
  };
}

export function filterSources({
  state = 'all',
  tier = 'all',
  dataKind = 'all',
  query = '',
  referenceDate = GUIDE_META.referenceDate,
} = {}) {
  const q = sanitizePlainText(String(query || ''), { max: 100, multiline: false })
    .toLowerCase()
    .trim();

  return OFFICIAL_SOURCES.map((source) => ({
    ...source,
    status: evaluateSourceStatus(source, referenceDate),
  })).filter((item) => {
    if (state !== 'all' && item.status.effectiveState !== state) return false;
    if (tier !== 'all' && item.tier !== tier) return false;
    if (dataKind !== 'all' && item.dataKind !== dataKind) return false;
    if (q) {
      const hay = `${item.title} ${item.authority} ${item.geography} ${item.ruleVersion}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function summarizeSourceHealth(referenceDate = GUIDE_META.referenceDate) {
  const summary = {
    total: OFFICIAL_SOURCES.length,
    verified: 0,
    outdated: 0,
    conflicting: 0,
    incomplete: 0,
    unavailable: 0,
    officialCount: 0,
    demoCount: 0,
  };

  for (const source of OFFICIAL_SOURCES) {
    const status = evaluateSourceStatus(source, referenceDate);
    if (summary[status.effectiveState] !== undefined) {
      summary[status.effectiveState] += 1;
    }
    if (source.dataKind === 'illustrative_demo') {
      summary.demoCount += 1;
    } else {
      summary.officialCount += 1;
    }
  }

  return summary;
}

export function getEscalationLadderWithSources(referenceDate = GUIDE_META.referenceDate) {
  return ESCALATION_LADDER.map((step) => {
    const source = OFFICIAL_SOURCES.find((s) => s.id === step.sourceId) || OFFICIAL_SOURCES[0];
    return {
      ...step,
      source,
      status: evaluateSourceStatus(source, referenceDate),
    };
  });
}

export function buildExportText({
  routing,
  assetRef = '',
  ward = '',
  corridor = '',
  checkedEvidenceIds = [],
  trackerEntries = [],
  notes = '',
} = {}) {
  const lines = [
    'Civic Help Setu — Municipal Streetlight Outage & Electrical Hazard Escalation Summary',
    'DISCLAIMER: Independent informational guide only. NOT a government submission, dispatch request, or live complaint status.',
    `Catalog Version: ${GUIDE_META.version} | Reference Date: ${GUIDE_META.referenceDate}`,
    '',
    `Jurisdiction: ${routing?.jurisdiction?.name || 'Not selected'} ${routing?.jurisdictionBadge || ''}`,
    `Issue Type: ${routing?.issue?.label || 'Not selected'}`,
    `Road/Asset Ownership: ${routing?.ownership?.label || 'Not selected'}`,
    `Primary Agency: ${routing?.primaryAgency || 'Confirm locally'}`,
    `Official Portal: ${routing?.primaryPortalUrl || 'https://www.india.gov.in/official-website-states-and-union-territories'}`,
    `Helpline Info: ${routing?.helplineNote || '112 (emergency)'}`,
    `Fee Disclosure: ${routing?.feeDisclosure || 'Not verified'}`,
    `Deadline Disclosure: ${routing?.deadlineDisclosure || 'Not verified'}`,
    `Source Last Verified: ${routing?.provenance?.lastVerifiedAt || 'Unknown'} ${routing?.provenance?.badge || ''}`,
    '',
    `Public Asset Ref: ${redactGuideText(assetRef || 'None provided')}`,
    `Ward/Zone: ${redactGuideText(ward || 'None provided')}`,
    `Public Corridor / Landmark: ${redactGuideText(corridor || 'None provided')}`,
    `Evidence Checklist Items Completed: ${checkedEvidenceIds.length}`,
    `Local Tracker Entries (NOT live status): ${trackerEntries.length}`,
    `Personal Notes (redacted): ${redactGuideText(notes || 'None')}`,
  ];
  return lines.join('\n');
}

export function buildExportJson(state = {}) {
  const { draft: safeState, redactedFields } = redactDraftObject({
    tool: GUIDE_META.id,
    version: GUIDE_META.version,
    referenceDate: GUIDE_META.referenceDate,
    disclaimer:
      'Independent informational guide only — not affiliated with any government agency and not a live status feed.',
    jurisdictionId: state.jurisdictionId || 'national_central',
    issueCategoryId: state.issueCategoryId || 'single_pole_outage',
    ownershipId: state.ownershipId || 'municipal_ulb',
    assetRef: state.assetRef || '',
    ward: state.ward || '',
    corridor: state.corridor || '',
    priorFailures: Number(state.priorFailures) || 0,
    checkedEvidenceIds: Array.isArray(state.checkedEvidenceIds) ? state.checkedEvidenceIds : [],
    trackerEntries: Array.isArray(state.trackerEntries) ? state.trackerEntries : [],
    notes: state.notes || '',
    isLiveStatus: false,
  });

  return JSON.stringify({ ...safeState, redactedFields }, null, 2);
}

export function buildCorrectionReportDraft(input = {}) {
  const check = validateCorrectionReport(input);
  if (!check.valid) {
    return { ok: false, errors: check.errors, draft: null };
  }

  return {
    ok: true,
    errors: [],
    draft: {
      tool: GUIDE_META.id,
      issueNumber: GUIDE_META.issueNumber,
      kind: 'local_unsent_correction_draft',
      submitted: false,
      createdAt: GUIDE_META.referenceDate,
      ...check.sanitized,
      note: 'Local unsent JSON draft. Submit verified corrections via a GitHub issue or pull request updating catalog.js.',
    },
  };
}
