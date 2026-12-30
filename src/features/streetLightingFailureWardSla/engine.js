/**
 * @file engine.js
 * @description Pure deterministic routing, source freshness evaluation,
 * ward-level failure aggregation, repair SLA calculation, safe exports, and
 * local correction draft builder for Issue #6925.
 */

import {
  CORRIDOR_PROFILES_BY_ID,
  DOCUMENT_CHECKLIST,
  ESCALATION_STEPS,
  OFFICIAL_SOURCES,
  PROCESS_STAGES,
  RELATED_INTERNAL_GUIDES,
  STATE_PROFILES,
  STATUS_GLOSSARY,
} from './catalog.js';
import {
  redactSensitiveText,
  safeHttpsUrl,
  sanitizeCorrectionDraftInput,
  sanitizeMapEntry,
  sanitizeTrackerEntry,
  stripForbiddenKeys,
} from './privacy.js';
import {
  AGING_AFTER_DAYS,
  CATALOG_RULE_VERSION,
  COMPLAINANT_ROLES,
  CORRIDOR_PRIORITIES,
  DATA_QUALITY_STATUSES,
  DEFAULT_REFERENCE_DATE,
  DUE_SOON_DAYS,
  FAILURE_SCENARIOS,
  GOVERNANCE_TIERS,
  GOVERNANCE_TIER_LABELS,
  LOCAL_BODY_TYPES,
  MAP_RECORD_STATUSES,
  PREMATURE_CLOSURE_DAYS,
  REPEAT_OUTAGE_WINDOW_DAYS,
  SCHEMA_VERSION,
  SLA_RECEIPT_OPTIONS,
  STALE_AFTER_DAYS,
  TRACKER_STATUSES,
  isValidIsoDate,
} from './schema.js';

const MS_PER_DAY = 86400000;

function parseUtcDay(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/**
 * Signed whole-day difference: targetIso - baseIso.
 *
 * @param {string} baseIso
 * @param {string} targetIso
 * @returns {number|null}
 */
export function diffDays(baseIso, targetIso) {
  if (!isValidIsoDate(baseIso) || !isValidIsoDate(targetIso)) return null;
  return Math.round((parseUtcDay(targetIso) - parseUtcDay(baseIso)) / MS_PER_DAY);
}

/**
 * Evaluates source provenance freshness transparently.
 * Priority:
 * 1. Explicit `unavailable`
 * 2. Explicit `conflicting`
 * 3. Explicit `incomplete`, invalid/missing date, future date, or URL failing allowlist
 * 4. Age > STALE_AFTER_DAYS (180)
 * 5. Age > AGING_AFTER_DAYS (90)
 * 6. Otherwise `verified`
 *
 * @param {object} source
 * @param {string} [referenceDate]
 * @returns {object}
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  const refIso = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;
  const validatedUrl = safeHttpsUrl(source?.sourceUrl);
  const rawDate = typeof source?.lastVerifiedDate === 'string' ? source.lastVerifiedDate.trim() : '';
  const hasValidDate = isValidIsoDate(rawDate);
  const ageDays = hasValidDate ? diffDays(rawDate, refIso) : null;

  if (source?.reportedStatus === DATA_QUALITY_STATUSES.UNAVAILABLE) {
    return {
      status: DATA_QUALITY_STATUSES.UNAVAILABLE,
      label: 'Unavailable (Use Offline Fallback)',
      detail: source.caveat || 'Official portal temporarily unreachable or unverified snapshot.',
      ageDays,
      validatedUrl,
      requiresFallback: true,
    };
  }

  if (source?.reportedStatus === DATA_QUALITY_STATUSES.CONFLICTING) {
    return {
      status: DATA_QUALITY_STATUSES.CONFLICTING,
      label: 'Conflicting Guidance Flagged',
      detail: source.caveat || 'Official notices show differing timelines; verify locally.',
      ageDays,
      validatedUrl,
      requiresFallback: true,
    };
  }

  if (
    source?.reportedStatus === DATA_QUALITY_STATUSES.INCOMPLETE ||
    !hasValidDate ||
    ageDays === null ||
    ageDays < 0 ||
    !validatedUrl
  ) {
    const reasons = [];
    if (!hasValidDate) reasons.push('verification date missing or invalid');
    if (ageDays !== null && ageDays < 0) reasons.push('verification date is in the future');
    if (!validatedUrl) reasons.push('URL missing or outside official host allowlist');
    if (source?.reportedStatus === DATA_QUALITY_STATUSES.INCOMPLETE && reasons.length === 0) {
      reasons.push('incomplete jurisdiction metadata');
    }
    return {
      status: DATA_QUALITY_STATUSES.INCOMPLETE,
      label: 'Incomplete Metadata / Check Needed',
      detail: reasons.join('; '),
      ageDays,
      validatedUrl,
      requiresFallback: true,
    };
  }

  if (ageDays > STALE_AFTER_DAYS) {
    return {
      status: DATA_QUALITY_STATUSES.STALE,
      label: `Stale (>${STALE_AFTER_DAYS} days)`,
      detail: `Last verified ${ageDays} days before ${refIso}. Re-check directly on the official portal.`,
      ageDays,
      validatedUrl,
      requiresFallback: true,
    };
  }

  if (ageDays > AGING_AFTER_DAYS) {
    return {
      status: DATA_QUALITY_STATUSES.AGING,
      label: `Aging (>${AGING_AFTER_DAYS} days)`,
      detail: `Last verified ${ageDays} days before ${refIso}. Confirm active helpline/portal details.`,
      ageDays,
      validatedUrl,
      requiresFallback: false,
    };
  }

  return {
    status: DATA_QUALITY_STATUSES.VERIFIED,
    label: 'Verified Snapshot',
    detail: `Verified ${ageDays} day${ageDays === 1 ? '' : 's'} before ${refIso}.`,
    ageDays,
    validatedUrl,
    requiresFallback: false,
  };
}

/**
 * Evaluates repair SLA state strictly from the user-entered official receipt
 * target date or explicit observation status. Never fabricates unverified SLA hours.
 *
 * @param {object} entry
 * @param {string} [referenceDate]
 * @returns {object}
 */
export function evaluateRepairSla(entry, referenceDate = DEFAULT_REFERENCE_DATE) {
  const refIso = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;

  if (entry?.failureType === 'electrical_hazard' && entry?.status !== 'closed_verified') {
    return {
      code: 'emergency_immediate',
      label: 'Immediate Hazard — Do Not Wait for SLA',
      tone: 'critical',
      elapsedDays: isValidIsoDate(entry.reportedDate) ? diffDays(entry.reportedDate, refIso) : null,
      daysRemaining: null,
      isRepeat: false,
      isPrematureClosure: false,
    };
  }

  const elapsedDays = isValidIsoDate(entry?.reportedDate)
    ? Math.max(0, diffDays(entry.reportedDate, refIso) ?? 0)
    : null;

  const closureGap =
    isValidIsoDate(entry?.priorClosureDate) && isValidIsoDate(entry?.reportedDate)
      ? diffDays(entry.priorClosureDate, entry.reportedDate)
      : null;

  const isPrematureClosure =
    closureGap !== null && closureGap >= 0 && closureGap <= PREMATURE_CLOSURE_DAYS;
  const isRepeat =
    entry?.failureType === 'repeat_after_closure' ||
    entry?.status === 'reopened_repeat' ||
    (closureGap !== null && closureGap >= 0 && closureGap <= REPEAT_OUTAGE_WINDOW_DAYS);

  if (entry?.status === 'closed_verified') {
    return {
      code: 'closed_verified',
      label: 'Verified Lit (Nighttime Check Done)',
      tone: 'verified',
      elapsedDays,
      daysRemaining: null,
      isRepeat,
      isPrematureClosure,
    };
  }

  if (entry?.status === 'closed_pending_check') {
    return {
      code: 'closed_pending_check',
      label: 'Closed on Portal — Nighttime Audit Pending',
      tone: 'warning',
      elapsedDays,
      daysRemaining: null,
      isRepeat,
      isPrematureClosure,
    };
  }

  if (isPrematureClosure) {
    return {
      code: 'premature_closure',
      label: `Premature Closure Flag (${closureGap}d after closure)`,
      tone: 'critical',
      elapsedDays,
      daysRemaining: null,
      isRepeat: true,
      isPrematureClosure: true,
    };
  }

  const targetDue = typeof entry?.targetDueDate === 'string' ? entry.targetDueDate.trim() : '';
  if (isValidIsoDate(targetDue)) {
    const remaining = diffDays(refIso, targetDue);
    if (remaining !== null && remaining < 0) {
      return {
        code: 'overdue',
        label: `Past Official Target (${Math.abs(remaining)}d overdue)`,
        tone: 'critical',
        elapsedDays,
        daysRemaining: remaining,
        isRepeat,
        isPrematureClosure: false,
      };
    }
    if (remaining !== null && remaining <= DUE_SOON_DAYS) {
      return {
        code: 'due_soon',
        label: remaining === 0 ? 'Due Today (Official Receipt Date)' : `Due in ${remaining}d`,
        tone: 'warning',
        elapsedDays,
        daysRemaining: remaining,
        isRepeat,
        isPrematureClosure: false,
      };
    }
    return {
      code: 'on_track',
      label: `Within Official Target (${remaining}d left)`,
      tone: 'verified',
      elapsedDays,
      daysRemaining: remaining,
      isRepeat,
      isPrematureClosure: false,
    };
  }

  return {
    code: 'no_sla_verified',
    label: 'No Official Target Date Recorded',
    tone: 'info',
    elapsedDays,
    daysRemaining: null,
    isRepeat,
    isPrematureClosure: false,
  };
}

/**
 * Summarizes failure observations at ward level for corridor/SLA monitoring.
 * Clearly separates synthetic demonstration records from local user observations.
 *
 * @param {object[]} entries
 * @param {string} [referenceDate]
 * @returns {object}
 */
export function buildWardSlaSummary(entries = [], referenceDate = DEFAULT_REFERENCE_DATE) {
  const wardMap = new Map();
  let totalDarkPoles = 0;
  let overdueCount = 0;
  let hazardCount = 0;
  let repeatCount = 0;
  let prematureClosureCount = 0;
  let pendingCheckCount = 0;
  let noSlaCount = 0;
  let syntheticCount = 0;
  let localCount = 0;

  for (const raw of entries) {
    if (!raw || typeof raw !== 'object') continue;
    const sla = evaluateRepairSla(raw, referenceDate);
    const poleCount = Number.isFinite(Number(raw.poleCount)) ? Math.max(1, Math.round(Number(raw.poleCount))) : 1;
    const isResolved = sla.code === 'closed_verified';

    if (raw.dataKind === 'synthetic_sample') syntheticCount += 1;
    else localCount += 1;

    if (!isResolved) totalDarkPoles += poleCount;
    if (sla.code === 'overdue') overdueCount += 1;
    if (sla.code === 'emergency_immediate') hazardCount += 1;
    if (sla.isRepeat) repeatCount += 1;
    if (sla.isPrematureClosure) prematureClosureCount += 1;
    if (sla.code === 'closed_pending_check') pendingCheckCount += 1;
    if (sla.code === 'no_sla_verified') noSlaCount += 1;

    const key = String(raw.wardLabel || 'Unspecified Ward').trim();
    const bucket = wardMap.get(key) || {
      wardLabel: key,
      recordCount: 0,
      activeDarkPoles: 0,
      overdueCount: 0,
      repeatCount: 0,
      hazardCount: 0,
    };
    bucket.recordCount += 1;
    if (!isResolved) bucket.activeDarkPoles += poleCount;
    if (sla.code === 'overdue') bucket.overdueCount += 1;
    if (sla.isRepeat) bucket.repeatCount += 1;
    if (sla.code === 'emergency_immediate') bucket.hazardCount += 1;
    wardMap.set(key, bucket);
  }

  const wardBreakdown = Array.from(wardMap.values()).sort(
    (a, b) =>
      b.hazardCount - a.hazardCount ||
      b.overdueCount - a.overdueCount ||
      b.activeDarkPoles - a.activeDarkPoles ||
      a.wardLabel.localeCompare(b.wardLabel),
  );

  return {
    totalRecords: entries.length,
    totalDarkPoles,
    overdueCount,
    hazardCount,
    repeatCount,
    prematureClosureCount,
    pendingCheckCount,
    noSlaCount,
    syntheticCount,
    localCount,
    wardBreakdown,
  };
}

/**
 * Resolves the state/UT profile with fallback to OTHER national baseline.
 */
function resolveStateProfile(stateCode) {
  const code = typeof stateCode === 'string' ? stateCode.toUpperCase() : 'OTHER';
  return STATE_PROFILES.find((s) => s.code === code) || STATE_PROFILES.find((s) => s.code === 'OTHER');
}

/**
 * Deterministic 4-tier jurisdiction plan builder for street lighting failures.
 *
 * @param {object} [answers]
 * @param {string} [referenceDate]
 * @returns {object}
 */
export function buildJurisdictionPlan(answers = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const refIso = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;
  const scenario =
    FAILURE_SCENARIOS.find((f) => f.id === answers.failureScenario) || FAILURE_SCENARIOS[1];
  const stateProfile = resolveStateProfile(answers.stateCode);
  const localBody =
    LOCAL_BODY_TYPES.find((l) => l.id === answers.localBodyType) || LOCAL_BODY_TYPES[0];
  const corridor =
    CORRIDOR_PRIORITIES.find((c) => c.id === answers.corridorPriority) || CORRIDOR_PRIORITIES[0];
  const role =
    COMPLAINANT_ROLES.find((r) => r.id === answers.complainantRole) || COMPLAINANT_ROLES[0];
  const receiptStatus =
    SLA_RECEIPT_OPTIONS.find((s) => s.id === answers.slaReceiptStatus) || SLA_RECEIPT_OPTIONS[2];

  const enrichedSources = OFFICIAL_SOURCES.map((source) => {
    const freshness = evaluateSourceFreshness(source, refIso);
    return {
      ...source,
      freshness,
      safeUrl: freshness.validatedUrl,
    };
  });

  const applicableSources = enrichedSources.filter(
    (s) => s.stateScope === 'ALL' || s.stateScope === stateProfile.code,
  );

  const freshnessSummary = applicableSources.reduce(
    (acc, s) => {
      acc[s.freshness.status] = (acc[s.freshness.status] || 0) + 1;
      return acc;
    },
    { verified: 0, aging: 0, stale: 0, incomplete: 0, conflicting: 0, unavailable: 0 },
  );

  const alerts = [];
  if (scenario.id === 'electrical_hazard') {
    alerts.push({
      id: 'alert_electrical_hazard',
      tone: 'critical',
      title: 'Immediate Electrical Safety Action',
      body: 'Do not approach hanging wires, sparking boxes, or wet energised poles. Call 112 (ERSS) and your local DISCOM power fault line (1912 where active) immediately. Civic Help Setu cannot dispatch crews.',
    });
  }
  if (scenario.id === 'repeat_after_closure' || receiptStatus.id === 'closed_still_dark') {
    alerts.push({
      id: 'alert_premature_closure',
      tone: 'warning',
      title: 'Repeat Outage / Premature Closure Evidence Note',
      body: 'Record masked prior ticket dates and nighttime lit/dark observations before escalating to the ward/zonal electrical engineer. Never report home addresses or personal routines.',
    });
  }
  if (['discom_feeder', 'state_pwd_highway', 'nhai_morth', 'cantonment_private', 'gram_panchayat', 'development_authority', 'unsure_authority'].includes(localBody.id)) {
    alerts.push({
      id: 'alert_non_ulb_overlap',
      tone: 'warning',
      title: `Split / Non-Standard Authority Selected: ${localBody.label}`,
      body: 'Routine municipal streetlight portals often reject poles belonging to DISCOM feeders, PWD, NHAI, Cantonment Boards, Gram Panchayats, or un-handed-over private layouts. Confirm pole stencil ownership first.',
    });
  }
  if (receiptStatus.id === 'submitted_no_deadline' || receiptStatus.id === 'not_submitted') {
    alerts.push({
      id: 'alert_no_unverified_sla',
      tone: 'info',
      title: 'No Verified Universal Repair Deadline',
      body: 'Civic Help Setu does not invent repair hour guarantees. Use the official citizen charter or printed/SMS receipt target date from your local body.',
    });
  }
  if (role.id === 'anonymous_observer' || role.id === 'night_shift_safety') {
    alerts.push({
      id: 'alert_privacy_protection',
      tone: 'warning',
      title: 'Extra Privacy & Safe Reporting Reminder',
      body: 'Use only public intersections, painted pole stencils, and feeder codes. Omit personal schedules, commute timings, door numbers, phone numbers, and photos showing residences or faces.',
    });
  }
  if (freshnessSummary.conflicting > 0 || freshnessSummary.unavailable > 0 || freshnessSummary.incomplete > 0 || freshnessSummary.stale > 0) {
    alerts.push({
      id: 'alert_source_quality',
      tone: 'warning',
      title: 'Data Freshness / Availability Flags Present',
      body: 'One or more official sources in this view are marked aging, stale, conflicting, incomplete, or unavailable. Check the Official Sources tab for caveats and offline fallback channels.',
    });
  }

  const localBodyOverride = {
    municipal_corporation: stateProfile.localBodyDesk,
    municipality_council: 'Municipality / Nagar Palika Electrical Supervisor or State Grievance Portal',
    ward_om_contractor: `ULB-Supervised O&M / LED Contractor (escalate to ${stateProfile.localBodyDesk})`,
    discom_feeder: 'Local State DISCOM Fault Desk / Feeder Pillar Crew (1912 where active)',
    development_authority: 'Development Authority / Special Planning Area Electrical Wing (verify ULB handover)',
    state_pwd_highway: 'State Public Works Department (PWD) Electrical / Highway Maintenance Division',
    nhai_morth: 'NHAI Project Implementation Unit / Corridor Concessionaire (verify NH km marker)',
    gram_panchayat: 'Gram Panchayat Office / Block Development Office (check state rural lighting programme)',
    cantonment_private: 'Cantonment Board, Railway Electrical, Campus Estate Office, or RWA Committee',
    unsure_authority: 'Confirm via pole stencil, IGOD district directory, and local ward office before filing',
  }[localBody.id];

  const sourceById = new Map(enrichedSources.map((s) => [s.id, s]));

  const localBodySourceId =
    localBody.id === 'nhai_morth'
      ? 'nhai-highways'
      : localBody.id === 'discom_feeder'
        ? 'powermin-central'
        : stateProfile.primarySourceId;

  const attachTierSource = (tierItem) => {
    const src = sourceById.get(tierItem.sourceId) || null;
    return {
      ...tierItem,
      officialUrl: src ? src.safeUrl : tierItem.officialUrl,
      geography: src ? src.geography : '',
      ruleVersion: src ? src.ruleVersion : '',
      lastVerifiedDate: src ? src.lastVerifiedDate : '',
      freshness: src ? src.freshness : null,
      fallbackChannel: src ? src.fallbackChannel : '',
    };
  };

  const authorityTiers = [
    attachTierSource({
      tier: GOVERNANCE_TIERS.CENTRAL,
      label: GOVERNANCE_TIER_LABELS.central,
      authority: 'MoHUA, Ministry of Power / CERC, MoRTH/NHAI & DARPG (CPGRAMS)',
      responsibility:
        'Sets national urban mission frameworks, Indian Electricity Act/statutory guidance via India Code, National Highway lighting ownership, and central public grievance/RTI portals.',
      slaNote: 'Central portals do not replace local municipal repair crews; verify city-level deadlines locally.',
      officialUrl: safeHttpsUrl('https://mohua.gov.in/'),
      sourceId: 'mohua-urban',
    }),
    attachTierSource({
      tier: GOVERNANCE_TIERS.STATE,
      label: GOVERNANCE_TIER_LABELS.state,
      authority: stateProfile.stateAuthority,
      responsibility: stateProfile.stateResponsibility,
      slaNote: stateProfile.slaNote,
      officialUrl: safeHttpsUrl(stateProfile.portalUrl),
      sourceId: stateProfile.primarySourceId,
    }),
    attachTierSource({
      tier: GOVERNANCE_TIERS.DISTRICT,
      label: GOVERNANCE_TIER_LABELS.district,
      authority: 'District Collector / IGOD Directory, PWD Circle, DISCOM Circle & DLSA',
      responsibility:
        'Resolves peri-urban/highway jurisdiction disputes, oversees disaster/monsoon lighting outages, and provides free legal aid awareness (NALSA/DLSA) where systemic neglect affects safety.',
      slaNote: 'Confirm active district contact channels via IGOD before in-person escalation.',
      officialUrl: safeHttpsUrl('https://igod.gov.in/districts'),
      sourceId: 'igod-districts',
    }),
    attachTierSource({
      tier: GOVERNANCE_TIERS.LOCAL_BODY,
      label: GOVERNANCE_TIER_LABELS.local_body,
      authority: localBodyOverride,
      responsibility:
        'Primary maintenance desk for ward poles, dark stretches, LED luminaires, timers, and contractor SLA supervision (when road ownership sits inside local-body limits).',
      slaNote: stateProfile.localSlaGuidance,
      officialUrl: safeHttpsUrl(stateProfile.portalUrl),
      sourceId: localBodySourceId,
    }),
  ];

  const requiredDocs = DOCUMENT_CHECKLIST.filter((doc) => {
    if (doc.onlyScenarios && !doc.onlyScenarios.includes(scenario.id)) return false;
    if (doc.onlyReceipts && !doc.onlyReceipts.includes(receiptStatus.id)) return false;
    return true;
  });

  const corridorNote = CORRIDOR_PROFILES_BY_ID[corridor.id] || '';

  return {
    schemaVersion: SCHEMA_VERSION,
    ruleVersion: CATALOG_RULE_VERSION,
    referenceDate: refIso,
    answers: {
      failureScenario: scenario.id,
      stateCode: stateProfile.code,
      localBodyType: localBody.id,
      corridorPriority: corridor.id,
      complainantRole: role.id,
      slaReceiptStatus: receiptStatus.id,
    },
    scenario,
    stateProfile,
    localBody,
    corridor,
    corridorNote,
    role,
    receiptStatus,
    alerts,
    authorityTiers,
    requiredDocs,
    processStages: PROCESS_STAGES,
    statusGlossary: STATUS_GLOSSARY,
    escalationSteps: ESCALATION_STEPS,
    sources: applicableSources,
    allSources: enrichedSources,
    freshnessSummary,
    relatedGuides: RELATED_INTERNAL_GUIDES,
  };
}

/**
 * Filters official sources by governance tier, freshness status, and keyword.
 */
export function filterSources(sources = [], { tier = 'all', status = 'all', query = '' } = {}) {
  const q = String(query || '').trim().toLowerCase();
  return sources.filter((source) => {
    if (tier !== 'all' && source.tier !== tier) return false;
    if (status !== 'all' && source.freshness?.status !== status) return false;
    if (q) {
      const hay = `${source.title} ${source.authority} ${source.geography} ${source.ruleVersion} ${source.caveat || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

/**
 * Filters failure map records by ward, status, dataKind, and keyword.
 */
export function filterMapEntries(
  entries = [],
  { ward = 'all', slaCode = 'all', dataKind = 'all', query = '' } = {},
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  const q = String(query || '').trim().toLowerCase();
  return entries
    .map((entry) => ({
      ...entry,
      sla: evaluateRepairSla(entry, referenceDate),
    }))
    .filter((item) => {
      if (ward !== 'all' && item.wardLabel !== ward) return false;
      if (slaCode !== 'all' && item.sla.code !== slaCode) return false;
      if (dataKind !== 'all' && item.dataKind !== dataKind) return false;
      if (q) {
        const hay = `${item.wardLabel} ${item.poleOrFeederLabel} ${item.publicLandmark || ''} ${item.note || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
}

/**
 * Filters document checklist items by category and keyword.
 */
export function filterDocuments(documents = [], { category = 'all', query = '' } = {}) {
  const q = String(query || '').trim().toLowerCase();
  return documents.filter((doc) => {
    if (category !== 'all' && doc.category !== category) return false;
    if (q) {
      const hay = `${doc.title} ${doc.detail} ${doc.privacyTip || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

/**
 * Produces a privacy-safe plain-text preparation summary (local only).
 */
export function buildPlainTextSummary(plan, checkedDocIds = [], localMapEntries = []) {
  const safeSet = new Set(Array.isArray(checkedDocIds) ? checkedDocIds : []);
  const lines = [
    'Street Lighting Failure Mapping & Ward-Level Repair SLA Monitor — Local Prep Summary',
    'Scope: Information and navigation aid only. Not submitted to any government body.',
    `Rule Version: ${plan.ruleVersion} | Reference Date: ${plan.referenceDate}`,
    `State/UT: ${plan.stateProfile.name} | Scenario: ${plan.scenario.label}`,
    `Authority Track: ${plan.localBody.label}`,
    `Corridor Context: ${plan.corridor.label}`,
    `Receipt / SLA Status: ${plan.receiptStatus.label}`,
    '',
  ];

  if (plan.alerts.length > 0) {
    lines.push('Active Safety / Privacy / Authority Alerts:');
    for (const alert of plan.alerts) {
      lines.push(`- [${alert.tone.toUpperCase()}] ${alert.title}: ${alert.body}`);
    }
    lines.push('');
  }

  lines.push('4-Tier Authority Map:');
  for (const t of plan.authorityTiers) {
    lines.push(`- ${t.label}: ${t.authority}`);
    lines.push(`  SLA Note: ${t.slaNote}`);
  }
  lines.push('');

  lines.push('Checklist Progress:');
  for (const doc of plan.requiredDocs) {
    lines.push(`- [${safeSet.has(doc.id) ? 'x' : ' '}] ${doc.title}`);
  }
  lines.push('');

  const flaggedSources = plan.sources.filter((s) => s.freshness?.requiresFallback);
  if (flaggedSources.length > 0) {
    lines.push('Source Caveats & Offline Fallbacks:');
    for (const src of flaggedSources) {
      lines.push(`- ${src.title} (${src.freshness.label}): ${src.fallbackChannel}`);
    }
    lines.push('');
  }

  if (localMapEntries.length > 0) {
    lines.push(`Local Pole / Corridor Observations (${localMapEntries.length} non-personal records):`);
    for (const item of localMapEntries.slice(0, 10)) {
      const sla = evaluateRepairSla(item, plan.referenceDate);
      lines.push(
        `- ${item.wardLabel} | ${item.poleOrFeederLabel} (${item.poleCount} pole${item.poleCount === 1 ? '' : 's'}) | ${sla.label}${item.maskedRef ? ` | Ref ${item.maskedRef}` : ''}`,
      );
    }
  }

  lines.push('');
  lines.push('Transmitted: false | Officially Confirmed: false');
  return lines.join('\n');
}

/**
 * Produces a strictly sanitized JSON export payload (local only).
 * Strips forbidden keys recursively and re-sanitizes every map and tracker record.
 */
export function buildJsonExportPayload(plan, workspaceState = {}) {
  const safeState = stripForbiddenKeys(workspaceState || {});
  const checkedDocs = Array.isArray(safeState.checkedDocs)
    ? Array.from(
        new Set(
          safeState.checkedDocs
            .filter((id) => typeof id === 'string')
            .map((id) => id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64))
            .filter(Boolean),
        ),
      )
    : [];

  const localMapEntries = Array.isArray(safeState.localMapEntries)
    ? safeState.localMapEntries
        .map((e) => sanitizeMapEntry(stripForbiddenKeys(e)).entry)
        .filter(Boolean)
    : [];

  const trackerEntries = Array.isArray(safeState.trackerEntries)
    ? safeState.trackerEntries
        .map((e) => sanitizeTrackerEntry(stripForbiddenKeys(e)).entry)
        .filter(Boolean)
    : [];

  return {
    schemaVersion: SCHEMA_VERSION,
    ruleVersion: plan.ruleVersion,
    referenceDate: plan.referenceDate,
    transmitted: false,
    officiallyConfirmed: false,
    scopeNotice:
      'Information and navigation aid only. Civic Help Setu does not submit or verify government grievances.',
    jurisdiction: {
      stateCode: plan.stateProfile.code,
      stateName: plan.stateProfile.name,
      localBodyType: plan.localBody.id,
      failureScenario: plan.scenario.id,
      corridorPriority: plan.corridor.id,
      slaReceiptStatus: plan.receiptStatus.id,
    },
    freshnessSummary: plan.freshnessSummary,
    checkedDocs,
    localMapEntries,
    trackerEntries,
  };
}

/**
 * Builds a local-only, PII-redacted source correction report draft.
 */
export function buildLocalCorrectionDraft(rawDraft, referenceDate = DEFAULT_REFERENCE_DATE) {
  const sanitized = sanitizeCorrectionDraftInput(rawDraft);
  if (!sanitized.draft) {
    return { draft: null, error: sanitized.error, redactedKinds: sanitized.redactedKinds };
  }

  const refIso = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;
  const source = OFFICIAL_SOURCES.find((s) => s.id === sanitized.draft.sourceId);
  const redactedSummary = redactSensitiveText(sanitized.draft.summary, 360);

  return {
    draft: {
      isLocalDraftOnly: true,
      transmitted: false,
      officiallyConfirmed: false,
      preparedOn: refIso,
      sourceId: sanitized.draft.sourceId,
      sourceTitle: source ? source.title : sanitized.draft.sourceId,
      currentRuleVersion: source ? source.ruleVersion : 'unknown',
      issueKind: sanitized.draft.issueKind,
      summary: redactedSummary.text,
      suggestedUrl: sanitized.draft.suggestedUrl || '',
      redactedKinds: Array.from(
        new Set([...sanitized.redactedKinds, ...redactedSummary.redactedKinds]),
      ),
      nextStep:
        'Copy this redacted draft manually into a Civic Help Setu GitHub issue after double-checking that no personal details appear.',
    },
    error: '',
    redactedKinds: sanitized.redactedKinds,
  };
}

export {
  MAP_RECORD_STATUSES,
  TRACKER_STATUSES,
};
