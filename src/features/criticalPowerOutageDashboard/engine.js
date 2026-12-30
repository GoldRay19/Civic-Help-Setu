/**
 * Pure deterministic domain engine for the Critical Public-Service Power Outage
 * Reporting & Restoration Communication Dashboard (#8349).
 *
 * Covers:
 * - Configurable escalation rules & service-impact categories
 * - Location-aware report validation (graceful missing feeder handling)
 * - Utility & multi-department routing
 * - Grouping reports by area/feeder & linking multiple reports to a common incident
 * - Acknowledgement tracking, escalation timers & idempotent escalation advancement
 * - Complete immutable status history
 * - Public updates with mandatory source, timestamp, confidence & verification state
 * - Essential-service impact register sanitization (no sensitive operational details)
 * - Low-bandwidth offline plain-text summary
 */

import { getCurrentActor, roleOf } from '../../services/accessControl.js';
import {
  ALLOWED_STATUS_TRANSITIONS,
  CONFIDENCE_LEVELS,
  DASHBOARD_META,
  DEFAULT_ESCALATION_RULES,
  DEFAULT_SERVICE_IMPACT_CATEGORIES,
  DEPARTMENTS,
  INCIDENT_CATEGORIES,
  INCIDENT_STATUSES,
  SERVICE_AREAS,
  STATUS_LABELS,
  UTILITIES,
  VERIFICATION_LABELS,
  VERIFICATION_STATES,
} from './catalog.js';
import {
  assertOutagePermission,
  projectPublicReport,
} from './permissions.js';
import {
  detectSensitiveRedactions,
  detectUnsafeTechnicalInstructions,
  detectUnverifiedRestorationEstimate,
  redactPublicText,
  safeOfficialUrl,
  stripSensitiveOperationalFields,
  validateEvidenceMetadata,
} from './privacy.js';

const MINUTE_MS = 60 * 1000;

let seqCounter = 1;
function nextId(prefix) {
  seqCounter += 1;
  return `${prefix}_${Date.now()}_${seqCounter}`;
}

function parseIsoMs(iso) {
  if (typeof iso !== 'string') return NaN;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : NaN;
}

function addMinutesIso(baseIso, minutes) {
  const baseMs = parseIsoMs(baseIso);
  if (!Number.isFinite(baseMs)) return null;
  return new Date(baseMs + minutes * MINUTE_MS).toISOString();
}

function deepFreezeCloneHistory(history = []) {
  return Array.isArray(history) ? history.map((entry) => ({ ...entry })) : [];
}

function createHistoryEntry({
  fromStatus = null,
  toStatus,
  timestamp,
  actorLabel,
  actorRole = 'system',
  sourceLabel,
  verificationState = 'unverified_report',
  confidence = 'low',
  note = '',
}) {
  return {
    id: nextId('hist'),
    fromStatus,
    toStatus,
    timestamp,
    actorLabel: redactPublicText(actorLabel || 'System', { max: 100, multiline: false }),
    actorRole,
    sourceLabel: redactPublicText(sourceLabel || 'Local preview workflow', { max: 140, multiline: false }),
    verificationState: VERIFICATION_STATES.includes(verificationState)
      ? verificationState
      : 'unverified_report',
    confidence: CONFIDENCE_LEVELS.includes(confidence) ? confidence : 'low',
    note: redactPublicText(note || '', { max: 400, multiline: true }),
  };
}

/**
 * Validates and merges custom escalation rules with defaults.
 * Enforces positive, monotonically non-decreasing minute thresholds.
 */
export function normalizeEscalationRules(customRules = null) {
  const result = {};
  const errors = [];

  for (const tierKey of ['critical', 'elevated', 'standard']) {
    const base = DEFAULT_ESCALATION_RULES[tierKey];
    const override = customRules?.[tierKey] || {};
    const ackTimeoutMinutes = Number(override.ackTimeoutMinutes ?? base.ackTimeoutMinutes);
    const escalationTier1Minutes = Number(override.escalationTier1Minutes ?? base.escalationTier1Minutes);
    const escalationTier2Minutes = Number(override.escalationTier2Minutes ?? base.escalationTier2Minutes);
    const restorationReviewMinutes = Number(
      override.restorationReviewMinutes ?? base.restorationReviewMinutes,
    );

    if (!Number.isFinite(ackTimeoutMinutes) || ackTimeoutMinutes < 5) {
      errors.push(`${tierKey}: ackTimeoutMinutes must be at least 5 minutes.`);
    }
    if (!Number.isFinite(escalationTier1Minutes) || escalationTier1Minutes < ackTimeoutMinutes) {
      errors.push(`${tierKey}: escalationTier1Minutes must be >= ackTimeoutMinutes.`);
    }
    if (!Number.isFinite(escalationTier2Minutes) || escalationTier2Minutes < escalationTier1Minutes) {
      errors.push(`${tierKey}: escalationTier2Minutes must be >= escalationTier1Minutes.`);
    }
    if (!Number.isFinite(restorationReviewMinutes) || restorationReviewMinutes < 15) {
      errors.push(`${tierKey}: restorationReviewMinutes must be at least 15 minutes.`);
    }

    const chain = Array.isArray(override.chain) && override.chain.length >= 2
      ? override.chain.map((step) => redactPublicText(step, { max: 60, multiline: false })).filter(Boolean)
      : [...base.chain];

    result[tierKey] = {
      ...base,
      ackTimeoutMinutes: Number.isFinite(ackTimeoutMinutes) && ackTimeoutMinutes >= 5 ? ackTimeoutMinutes : base.ackTimeoutMinutes,
      escalationTier1Minutes:
        Number.isFinite(escalationTier1Minutes) && escalationTier1Minutes >= ackTimeoutMinutes
          ? escalationTier1Minutes
          : base.escalationTier1Minutes,
      escalationTier2Minutes:
        Number.isFinite(escalationTier2Minutes) && escalationTier2Minutes >= escalationTier1Minutes
          ? escalationTier2Minutes
          : base.escalationTier2Minutes,
      restorationReviewMinutes:
        Number.isFinite(restorationReviewMinutes) && restorationReviewMinutes >= 15
          ? restorationReviewMinutes
          : base.restorationReviewMinutes,
      chain,
    };
  }

  return {
    valid: errors.length === 0,
    errors,
    rules: result,
  };
}

/**
 * Validates and merges configurable service-impact categories.
 */
export function normalizeServiceImpactCategories(customCategories = null) {
  if (!Array.isArray(customCategories) || customCategories.length === 0) {
    return { valid: true, errors: [], categories: DEFAULT_SERVICE_IMPACT_CATEGORIES.map((c) => ({ ...c })) };
  }

  const errors = [];
  const seenIds = new Set();
  const categories = [];

  for (const raw of customCategories) {
    const id = String(raw?.id || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
    const label = redactPublicText(raw?.label || '', { max: 80, multiline: false });
    const shortLabel = redactPublicText(raw?.shortLabel || label, { max: 32, multiline: false });
    const severityWeight = Number(raw?.severityWeight);
    const priorityBoostMinutes = Number(raw?.priorityBoostMinutes ?? 0);

    if (!id || seenIds.has(id)) {
      errors.push(`Category id "${id || '(empty)'}" must be non-empty and unique.`);
      continue;
    }
    if (!label) {
      errors.push(`Category "${id}" requires a label.`);
      continue;
    }
    if (!Number.isFinite(severityWeight) || severityWeight < 1 || severityWeight > 5) {
      errors.push(`Category "${id}" severityWeight must be between 1 and 5.`);
      continue;
    }
    if (!Number.isFinite(priorityBoostMinutes) || priorityBoostMinutes < 0 || priorityBoostMinutes > 120) {
      errors.push(`Category "${id}" priorityBoostMinutes must be between 0 and 120.`);
      continue;
    }

    seenIds.add(id);
    categories.push({
      id,
      label,
      shortLabel,
      severityWeight,
      critical: Boolean(raw?.critical ?? severityWeight >= 4),
      defaultDepartmentId: raw?.defaultDepartmentId || 'dept_municipal',
      priorityBoostMinutes,
      redactionNotice: redactPublicText(
        raw?.redactionNotice || 'Sensitive operational details are withheld from public display.',
        { max: 180, multiline: false },
      ),
    });
  }

  return {
    valid: errors.length === 0 && categories.length > 0,
    errors: categories.length === 0 ? ['At least one service-impact category is required.'] : errors,
    categories: categories.length > 0 ? categories : DEFAULT_SERVICE_IMPACT_CATEGORIES.map((c) => ({ ...c })),
  };
}

/**
 * Resolves the responsible utility and coordinating departments for a report or incident.
 */
export function resolveUtilityRouting({
  areaId,
  incidentCategoryId,
  serviceImpactIds = [],
  areas = SERVICE_AREAS,
  utilities = UTILITIES,
  departments = DEPARTMENTS,
  categories = DEFAULT_SERVICE_IMPACT_CATEGORIES,
} = {}) {
  const area = areas.find((a) => a.id === areaId) || null;
  const incidentCategory = INCIDENT_CATEGORIES.find((c) => c.id === incidentCategoryId) || null;

  let utility = utilities.find((u) => u.id === area?.primaryUtilityId) || null;
  if (incidentCategory?.defaultUtilityScope === 'transmission') {
    utility = utilities.find((u) => u.scope === 'transmission') || utility;
  }

  const departmentIds = new Set();
  for (const impactId of serviceImpactIds) {
    const cat = categories.find((c) => c.id === impactId);
    if (cat?.defaultDepartmentId) {
      departmentIds.add(cat.defaultDepartmentId);
    }
  }
  if (incidentCategory?.defaultUtilityScope === 'emergency') {
    departmentIds.add('dept_ddma');
  }

  const resolvedDepartments = Array.from(departmentIds)
    .map((id) => departments.find((d) => d.id === id))
    .filter(Boolean);

  return {
    area,
    utility,
    jurisdictionCode: area?.jurisdictionCode || utility?.jurisdictionCode || '',
    feederPubliclyAvailable: Boolean(area?.feederPubliclyAvailable),
    feederUnavailableNote: area?.feederUnavailableNote || '',
    departmentIds: resolvedDepartments.map((d) => d.id),
    departments: resolvedDepartments,
    routingStatus: utility ? 'assigned' : 'fallback_helpline',
  };
}

/**
 * Computes the deterministic grouping key for clustering reports by area
 * (and feeder when publicly available).
 */
export function computeReportGroupKey(report = {}) {
  const areaPart = String(report.areaId || 'unknown_area').trim().toLowerCase();
  const feederPart = report.feederId
    ? String(report.feederId).trim().toUpperCase()
    : 'NO_PUBLIC_FEEDER';
  return `${areaPart}::${feederPart}`;
}

/**
 * Groups outage reports by area (and public feeder when present) with
 * aggregate impact counts, highest severity, and unlinked report counts.
 */
export function groupReportsByArea(
  reports = [],
  {
    areas = SERVICE_AREAS,
    categories = DEFAULT_SERVICE_IMPACT_CATEGORIES,
  } = {},
) {
  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const areaMap = new Map(areas.map((a) => [a.id, a]));
  const groupMap = new Map();

  for (const raw of reports) {
    if (!raw || typeof raw !== 'object') continue;
    const report = projectPublicReport(raw);
    const key = computeReportGroupKey(report);

    if (!groupMap.has(key)) {
      const area = areaMap.get(report.areaId) || null;
      groupMap.set(key, {
        groupKey: key,
        areaId: report.areaId,
        areaLabel: area?.label || report.areaId,
        feederId: report.feederId || null,
        feederPubliclyAvailable: Boolean(report.feederId || area?.feederPubliclyAvailable),
        reportIds: [],
        unlinkedReportIds: [],
        linkedIncidentIds: [],
        serviceImpactIds: [],
        maxSeverityWeight: 1,
        hasCriticalImpact: false,
        earliestReportedAt: report.reportedAt || null,
        latestReportedAt: report.reportedAt || null,
      });
    }

    const group = groupMap.get(key);
    group.reportIds.push(report.id);
    if (report.linkedIncidentId) {
      if (!group.linkedIncidentIds.includes(report.linkedIncidentId)) {
        group.linkedIncidentIds.push(report.linkedIncidentId);
      }
    } else {
      group.unlinkedReportIds.push(report.id);
    }

    for (const impactId of report.serviceImpactIds) {
      if (!group.serviceImpactIds.includes(impactId)) {
        group.serviceImpactIds.push(impactId);
      }
      const cat = categoryMap.get(impactId);
      if (cat) {
        group.maxSeverityWeight = Math.max(group.maxSeverityWeight, cat.severityWeight);
        if (cat.critical) group.hasCriticalImpact = true;
      }
    }

    if (
      report.reportedAt &&
      (!group.earliestReportedAt || parseIsoMs(report.reportedAt) < parseIsoMs(group.earliestReportedAt))
    ) {
      group.earliestReportedAt = report.reportedAt;
    }
    if (
      report.reportedAt &&
      (!group.latestReportedAt || parseIsoMs(report.reportedAt) > parseIsoMs(group.latestReportedAt))
    ) {
      group.latestReportedAt = report.reportedAt;
    }
  }

  return Array.from(groupMap.values())
    .map((g) => ({
      ...g,
      reportCount: g.reportIds.length,
      unlinkedCount: g.unlinkedReportIds.length,
    }))
    .sort((a, b) => {
      if (b.maxSeverityWeight !== a.maxSeverityWeight) return b.maxSeverityWeight - a.maxSeverityWeight;
      return b.reportCount - a.reportCount;
    });
}

/**
 * Finds candidate common incidents for a report by area + feeder (or area + category).
 */
export function suggestCommonIncidentMatches(report, incidents = []) {
  if (!report || !Array.isArray(incidents)) return [];
  return incidents.filter((inc) => {
    if (!inc || inc.status === 'closed' || inc.status === 'suppressed') return false;
    if (inc.areaId !== report.areaId) return false;
    if (report.feederId && inc.feederId && report.feederId === inc.feederId) return true;
    return inc.incidentCategoryId === report.incidentCategoryId;
  });
}

/**
 * Validates the resident outage reporting draft with inline accessible errors,
 * unsafe technical instruction blocking, and unverified ETA blocking.
 */
export function validateOutageReportDraft(draft = {}, { areas = SERVICE_AREAS } = {}) {
  const fieldErrors = {};
  const warnings = [];
  const area = areas.find((a) => a.id === draft.areaId);

  if (!area) {
    fieldErrors.areaId = 'Select an affected service area.';
  }
  if (!INCIDENT_CATEGORIES.some((c) => c.id === draft.incidentCategoryId)) {
    fieldErrors.incidentCategoryId = 'Select an outage incident category.';
  }
  const durationMinutes = Number(draft.durationMinutes);
  if (!Number.isFinite(durationMinutes) || durationMinutes < 1 || durationMinutes > 43200) {
    fieldErrors.durationMinutes = 'Enter outage duration between 1 and 43200 minutes.';
  }

  const rawLandmark = String(draft.landmarkSummary || '').trim();
  if (rawLandmark.length < 8) {
    fieldErrors.landmarkSummary = 'Describe the public area or landmark in at least 8 characters (no house numbers).';
  }

  const unsafeCheck = detectUnsafeTechnicalInstructions(rawLandmark);
  if (unsafeCheck.unsafe) {
    fieldErrors.landmarkSummary = unsafeCheck.matches.map((m) => m.message).join(' ');
  }

  const etaCheck = detectUnverifiedRestorationEstimate(rawLandmark, {
    verificationState: 'unverified_report',
  });
  if (etaCheck.blocked) {
    fieldErrors.landmarkSummary = etaCheck.reason;
  }

  const redactionCheck = detectSensitiveRedactions(rawLandmark, { max: 280, multiline: false });
  if (redactionCheck.changed) {
    warnings.push('Personal details, IDs, or addresses were automatically redacted from the public summary.');
  }

  let sanitizedEvidence = [];
  if (draft.evidenceFileName) {
    const ev = validateEvidenceMetadata({
      fileName: draft.evidenceFileName,
      mimeType: draft.evidenceMimeType || 'image/jpeg',
      sizeBytes: draft.evidenceSizeBytes ?? 250000,
    });
    if (!ev.valid) {
      fieldErrors.evidenceFileName = ev.errors.join(' ');
    } else if (ev.sanitized) {
      sanitizedEvidence = [ev.sanitized];
    }
  }

  if (draft.contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(draft.contactEmail).trim())) {
    fieldErrors.contactEmail = 'Enter a valid email address or leave blank.';
  }

  if (!draft.safetyConfirmed) {
    fieldErrors.safetyConfirmed =
      'Confirm you are not reporting live-wire contact instructions or posting someone else’s personal data publicly.';
  }

  return {
    valid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
    warnings,
    redactedLandmark: redactionCheck.redacted,
    sanitizedEvidence,
  };
}

/**
 * Creates a sanitized report record with restricted contact & evidence kept
 * strictly in the private sub-object (never returned by `projectPublicReport`).
 */
export function submitOutageReport({
  draft,
  actor = getCurrentActor(),
  areas = SERVICE_AREAS,
  nowIso = DASHBOARD_META.referenceAsOf,
} = {}) {
  const validation = validateOutageReportDraft(draft, { areas });
  if (!validation.valid) {
    return { ok: false, fieldErrors: validation.fieldErrors, warnings: validation.warnings, report: null };
  }

  const area = areas.find((a) => a.id === draft.areaId);
  const allowedFeeder =
    area?.feederPubliclyAvailable && area.feeders.some((f) => f.id === draft.feederId)
      ? draft.feederId
      : null;

  const hasPrivateContact = Boolean(draft.contactName || draft.contactPhone || draft.contactEmail);
  const report = {
    id: nextId('rpt'),
    reporterUserId: actor?.id || 'local_anonymous_reporter',
    areaId: draft.areaId,
    feederId: allowedFeeder,
    incidentCategoryId: draft.incidentCategoryId,
    serviceImpactIds: Array.isArray(draft.serviceImpactIds) && draft.serviceImpactIds.length > 0
      ? [...new Set(draft.serviceImpactIds)]
      : ['street_lighting'],
    durationMinutes: Math.round(Number(draft.durationMinutes)),
    landmarkSummary: validation.redactedLandmark,
    observedAt: nowIso,
    reportedAt: nowIso,
    status: 'reported',
    linkedIncidentId: null,
    verificationState: 'unverified_report',
    confidence: 'low',
    privateContact: hasPrivateContact
      ? {
          contactName: String(draft.contactName || '').trim().slice(0, 80),
          phone: String(draft.contactPhone || '').trim().slice(0, 24),
          email: String(draft.contactEmail || '').trim().slice(0, 120),
        }
      : null,
    evidence: validation.sanitizedEvidence.map((item) => ({ ...item, uploadedAt: nowIso })),
    statusHistory: [
      createHistoryEntry({
        fromStatus: null,
        toStatus: 'reported',
        timestamp: nowIso,
        actorLabel: actor?.id ? `Reporter (${actor.id})` : 'Local preview reporter',
        actorRole: actor ? roleOf(actor) : 'citizen',
        sourceLabel: 'Resident report submission',
        verificationState: 'unverified_report',
        confidence: 'low',
        note: allowedFeeder
          ? `Report submitted for feeder ${allowedFeeder}.`
          : 'Report submitted using area label (public feeder unavailable or unspecified).',
      }),
    ],
    dataKind: 'illustrative_demo',
  };

  return { ok: true, fieldErrors: {}, warnings: validation.warnings, report };
}

/**
 * Evaluates acknowledgement deadlines, escalation tier thresholds, and
 * restoration-estimate staleness for an incident or report.
 */
export function evaluateEscalationStatus(
  record = {},
  {
    rules = DEFAULT_ESCALATION_RULES,
    categories = DEFAULT_SERVICE_IMPACT_CATEGORIES,
    nowIso = DASHBOARD_META.referenceAsOf,
  } = {},
) {
  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const impacts = Array.isArray(record.serviceImpactIds) ? record.serviceImpactIds : [];
  let maxSeverityWeight = 1;
  let maxPriorityBoost = 0;

  for (const impactId of impacts) {
    const cat = categoryMap.get(impactId);
    if (!cat) continue;
    maxSeverityWeight = Math.max(maxSeverityWeight, cat.severityWeight);
    maxPriorityBoost = Math.max(maxPriorityBoost, cat.priorityBoostMinutes || 0);
  }

  const rule =
    maxSeverityWeight >= rules.critical.minSeverityWeight
      ? rules.critical
      : maxSeverityWeight >= rules.elevated.minSeverityWeight
        ? rules.elevated
        : rules.standard;

  const reportedMs = parseIsoMs(record.reportedAt);
  const nowMs = parseIsoMs(nowIso);
  const elapsedMinutes =
    Number.isFinite(reportedMs) && Number.isFinite(nowMs)
      ? Math.max(0, Math.floor((nowMs - reportedMs) / MINUTE_MS))
      : 0;

  const effectiveAckMinutes = Math.max(5, rule.ackTimeoutMinutes - Math.min(maxPriorityBoost, Math.floor(rule.ackTimeoutMinutes / 3)));
  const ackDueAt = addMinutesIso(record.reportedAt, effectiveAckMinutes);
  const isTerminal = record.status === 'resolved' || record.status === 'closed' || record.status === 'suppressed';
  const ackOverdue = !isTerminal && !record.acknowledgedAt && elapsedMinutes >= effectiveAckMinutes;
  const ackRemainingMinutes = Math.max(0, effectiveAckMinutes - elapsedMinutes);

  const tier1DueAt = addMinutesIso(record.reportedAt, rule.escalationTier1Minutes);
  const tier2DueAt = addMinutesIso(record.reportedAt, rule.escalationTier2Minutes);

  let requiredTier = 'initial_desk';
  if (!isTerminal && elapsedMinutes >= rule.escalationTier2Minutes) {
    requiredTier = 'tier_2_district_control';
  } else if (!isTerminal && (elapsedMinutes >= rule.escalationTier1Minutes || ackOverdue)) {
    requiredTier = 'tier_1_exec_engineer';
  }

  const tierRank = {
    initial_desk: 0,
    tier_1_exec_engineer: 1,
    tier_2_district_control: 2,
  };
  const currentTier = record.escalatedTier || 'initial_desk';
  const shouldEscalate = !isTerminal && (tierRank[requiredTier] ?? 0) > (tierRank[currentTier] ?? 0);

  const nextEscalationAt =
    isTerminal
      ? null
      : currentTier === 'initial_desk'
        ? tier1DueAt
        : currentTier === 'tier_1_exec_engineer'
          ? tier2DueAt
          : null;

  const nextEscalationInMinutes =
    nextEscalationAt && Number.isFinite(nowMs)
      ? Math.max(0, Math.ceil((parseIsoMs(nextEscalationAt) - nowMs) / MINUTE_MS))
      : 0;

  const estMs = parseIsoMs(record.restorationEstimate?.estimatedAt);
  const restorationEstimateStale =
    Boolean(record.restorationEstimate) &&
    Number.isFinite(estMs) &&
    Number.isFinite(nowMs) &&
    nowMs - estMs >= rule.restorationReviewMinutes * MINUTE_MS;

  return {
    ruleTierId: rule.tierId,
    ruleLabel: rule.label,
    maxSeverityWeight,
    elapsedMinutes,
    effectiveAckMinutes,
    ackDueAt,
    ackOverdue,
    ackRemainingMinutes,
    currentTier,
    requiredTier,
    shouldEscalate,
    isEscalated: (tierRank[currentTier] ?? 0) > 0,
    escalationChain: [...rule.chain],
    nextEscalationAt,
    nextEscalationInMinutes,
    restorationEstimateStale,
    isTerminal,
  };
}

/**
 * Links one or more reports to an existing or newly created common incident.
 * Requires `powerOutage.manageIncident` permission within matching scope.
 */
export function linkReportsToIncident({
  incidents = [],
  reports = [],
  reportIds = [],
  targetIncidentId = null,
  newIncidentDraft = null,
  actor = getCurrentActor(),
  nowIso = DASHBOARD_META.referenceAsOf,
  areas = SERVICE_AREAS,
  categories = DEFAULT_SERVICE_IMPACT_CATEGORIES,
} = {}) {
  const selectedReports = reports.filter((r) => reportIds.includes(r.id));
  if (selectedReports.length === 0) {
    throw new Error('Select at least one report to link.');
  }

  const primaryReport = selectedReports[0];
  const routing = resolveUtilityRouting({
    areaId: primaryReport.areaId,
    incidentCategoryId: primaryReport.incidentCategoryId,
    serviceImpactIds: selectedReports.flatMap((r) => r.serviceImpactIds || []),
    areas,
    categories,
  });

  assertOutagePermission('powerOutage.manageIncident', actor, {
    jurisdictionCode: routing.jurisdictionCode,
    utilityId: routing.utility?.id || '',
  });

  let updatedIncidents = incidents.map((inc) => ({
    ...inc,
    linkedReportIds: [...(inc.linkedReportIds || [])],
    serviceImpactIds: [...(inc.serviceImpactIds || [])],
    departmentIds: [...(inc.departmentIds || [])],
    statusHistory: deepFreezeCloneHistory(inc.statusHistory),
  }));

  let target = targetIncidentId
    ? updatedIncidents.find((inc) => inc.id === targetIncidentId)
    : null;

  if (!target) {
    if (!newIncidentDraft?.title) {
      throw new Error('Provide an incident title when creating a new common incident.');
    }
    const unsafeCheck = detectUnsafeTechnicalInstructions(newIncidentDraft.title);
    if (unsafeCheck.unsafe) {
      throw new Error(unsafeCheck.matches[0].message);
    }

    const earliestReportedAt = selectedReports
      .map((r) => r.reportedAt)
      .filter(Boolean)
      .sort()[0] || nowIso;

    target = {
      id: nextId('inc'),
      title: redactPublicText(newIncidentDraft.title, { max: 160, multiline: false }),
      areaId: primaryReport.areaId,
      feederId: primaryReport.feederId || null,
      incidentCategoryId: primaryReport.incidentCategoryId,
      serviceImpactIds: Array.from(new Set(selectedReports.flatMap((r) => r.serviceImpactIds || []))),
      utilityId: routing.utility?.id || null,
      departmentIds: routing.departmentIds,
      status: 'reported',
      reportedAt: earliestReportedAt,
      acknowledgedAt: null,
      escalatedTier: 'initial_desk',
      restorationEstimate: null,
      linkedReportIds: [],
      statusHistory: [
        createHistoryEntry({
          fromStatus: null,
          toStatus: 'reported',
          timestamp: nowIso,
          actorLabel: actor.label || actor.id,
          actorRole: roleOf(actor),
          sourceLabel: routing.utility?.name || 'Utility Incident Desk',
          verificationState: 'corroborated',
          confidence: 'medium',
          note: `Common incident created by grouping ${selectedReports.length} report(s).`,
        }),
      ],
      dataKind: 'illustrative_demo',
    };
    updatedIncidents = [target, ...updatedIncidents];
  }

  for (const rep of selectedReports) {
    if (!target.linkedReportIds.includes(rep.id)) {
      target.linkedReportIds.push(rep.id);
    }
    for (const impactId of rep.serviceImpactIds || []) {
      if (!target.serviceImpactIds.includes(impactId)) {
        target.serviceImpactIds.push(impactId);
      }
    }
  }

  const updatedRouting = resolveUtilityRouting({
    areaId: target.areaId,
    incidentCategoryId: target.incidentCategoryId,
    serviceImpactIds: target.serviceImpactIds,
    areas,
    categories,
  });
  target.departmentIds = Array.from(new Set([...target.departmentIds, ...updatedRouting.departmentIds]));

  target.statusHistory.push(
    createHistoryEntry({
      fromStatus: target.status,
      toStatus: target.status,
      timestamp: nowIso,
      actorLabel: actor.label || actor.id,
      actorRole: roleOf(actor),
      sourceLabel: updatedRouting.utility?.name || 'Utility Incident Desk',
      verificationState: 'corroborated',
      confidence: target.linkedReportIds.length >= 2 ? 'medium' : 'low',
      note: `Linked report(s): ${selectedReports.map((r) => r.id).join(', ')}.`,
    }),
  );

  const selectedIdSet = new Set(selectedReports.map((r) => r.id));
  const updatedReports = reports.map((r) => {
    if (!selectedIdSet.has(r.id)) return r;
    const nextHistory = deepFreezeCloneHistory(r.statusHistory);
    nextHistory.push(
      createHistoryEntry({
        fromStatus: r.status,
        toStatus: target.status,
        timestamp: nowIso,
        actorLabel: actor.label || actor.id,
        actorRole: roleOf(actor),
        sourceLabel: updatedRouting.utility?.name || 'Utility Incident Desk',
        verificationState: 'corroborated',
        confidence: target.linkedReportIds.length >= 2 ? 'medium' : 'low',
        note: `Linked to common incident ${target.id}.`,
      }),
    );
    return {
      ...r,
      linkedIncidentId: target.id,
      status: target.status,
      verificationState: target.linkedReportIds.length >= 2 ? 'corroborated' : r.verificationState,
      confidence: target.linkedReportIds.length >= 2 ? 'medium' : r.confidence,
      statusHistory: nextHistory,
    };
  });

  return {
    incident: target,
    incidents: updatedIncidents,
    reports: updatedReports,
  };
}

/**
 * Records utility acknowledgement for an incident with immutable status history.
 */
export function acknowledgeIncident({
  incident,
  actor = getCurrentActor(),
  note = '',
  nowIso = DASHBOARD_META.referenceAsOf,
  areas = SERVICE_AREAS,
} = {}) {
  const area = areas.find((a) => a.id === incident?.areaId);
  assertOutagePermission('powerOutage.acknowledge', actor, {
    jurisdictionCode: area?.jurisdictionCode || '',
    utilityId: incident?.utilityId || '',
  });

  const nextStatus = incident.status === 'reported' ? 'acknowledged' : incident.status;
  const nextHistory = deepFreezeCloneHistory(incident.statusHistory);
  nextHistory.push(
    createHistoryEntry({
      fromStatus: incident.status,
      toStatus: nextStatus,
      timestamp: nowIso,
      actorLabel: actor.label || actor.id,
      actorRole: roleOf(actor),
      sourceLabel: incident.utilityId || 'Assigned utility desk',
      verificationState: 'verified_official',
      confidence: 'high',
      note: note || 'Incident acknowledged by responsible utility desk.',
    }),
  );

  return {
    ...incident,
    status: nextStatus,
    acknowledgedAt: incident.acknowledgedAt || nowIso,
    acknowledgedBy: actor.id,
    statusHistory: nextHistory,
  };
}

/**
 * Advances escalation tier when timer thresholds are crossed (idempotent).
 */
export function advanceEscalationIfDue({
  incident,
  rules = DEFAULT_ESCALATION_RULES,
  categories = DEFAULT_SERVICE_IMPACT_CATEGORIES,
  nowIso = DASHBOARD_META.referenceAsOf,
} = {}) {
  const evaluation = evaluateEscalationStatus(incident, { rules, categories, nowIso });
  if (!evaluation.shouldEscalate) {
    return { changed: false, incident, evaluation };
  }

  const nextHistory = deepFreezeCloneHistory(incident.statusHistory);
  nextHistory.push(
    createHistoryEntry({
      fromStatus: incident.status,
      toStatus: incident.status,
      timestamp: nowIso,
      actorLabel: 'Escalation Timer Engine',
      actorRole: 'system',
      sourceLabel: `Escalation rule (${evaluation.ruleTierId})`,
      verificationState: 'utility_advisory',
      confidence: 'medium',
      note: `Auto-escalated from ${evaluation.currentTier} to ${evaluation.requiredTier} after ${evaluation.elapsedMinutes} minutes (${evaluation.ackOverdue ? 'acknowledgement overdue' : 'threshold exceeded'}).`,
    }),
  );

  const updated = {
    ...incident,
    escalatedTier: evaluation.requiredTier,
    escalatedAt: nowIso,
    statusHistory: nextHistory,
  };

  return {
    changed: true,
    incident: updated,
    evaluation: evaluateEscalationStatus(updated, { rules, categories, nowIso }),
  };
}

/**
 * Performs a validated incident status transition and appends an immutable
 * status-history entry, blocking unsafe instructions and unverified ETAs.
 */
export function transitionIncidentStatus({
  incident,
  nextStatus,
  note = '',
  actor = getCurrentActor(),
  sourceLabel = '',
  verificationState = 'verified_official',
  confidence = 'high',
  restorationEstimateText = '',
  nowIso = DASHBOARD_META.referenceAsOf,
  areas = SERVICE_AREAS,
} = {}) {
  const area = areas.find((a) => a.id === incident?.areaId);
  assertOutagePermission('powerOutage.manageIncident', actor, {
    jurisdictionCode: area?.jurisdictionCode || '',
    utilityId: incident?.utilityId || '',
  });

  if (!INCIDENT_STATUSES.includes(nextStatus)) {
    throw new Error(`Unknown incident status: ${nextStatus}`);
  }
  const allowed = ALLOWED_STATUS_TRANSITIONS[incident.status] || [];
  if (!allowed.includes(nextStatus)) {
    throw new Error(`Invalid status transition from "${incident.status}" to "${nextStatus}".`);
  }

  const unsafeNote = detectUnsafeTechnicalInstructions(note);
  if (unsafeNote.unsafe) {
    throw new Error(unsafeNote.matches[0].message);
  }
  const unsafeEta = detectUnsafeTechnicalInstructions(restorationEstimateText);
  if (unsafeEta.unsafe) {
    throw new Error(unsafeEta.matches[0].message);
  }

  if (restorationEstimateText) {
    const etaCheck = detectUnverifiedRestorationEstimate(restorationEstimateText, {
      verificationState,
      hasVerifiedEta: true,
    });
    if (etaCheck.blocked) {
      throw new Error(etaCheck.reason);
    }
  }

  const nextHistory = deepFreezeCloneHistory(incident.statusHistory);
  nextHistory.push(
    createHistoryEntry({
      fromStatus: incident.status,
      toStatus: nextStatus,
      timestamp: nowIso,
      actorLabel: actor.label || actor.id,
      actorRole: roleOf(actor),
      sourceLabel: sourceLabel || incident.utilityId || 'Assigned utility desk',
      verificationState,
      confidence,
      note: note || `Status changed from ${STATUS_LABELS[incident.status] || incident.status} to ${STATUS_LABELS[nextStatus] || nextStatus}.`,
    }),
  );

  return {
    ...incident,
    status: nextStatus,
    acknowledgedAt:
      nextStatus === 'acknowledged' && !incident.acknowledgedAt
        ? nowIso
        : incident.acknowledgedAt,
    restorationEstimate: restorationEstimateText
      ? {
          text: redactPublicText(restorationEstimateText, { max: 240, multiline: false }),
          estimatedAt: nowIso,
          sourceLabel: redactPublicText(sourceLabel || incident.utilityId || 'Utility desk', { max: 120, multiline: false }),
          verificationState,
          confidence,
        }
      : incident.restorationEstimate,
    statusHistory: nextHistory,
  };
}

/**
 * Publishes a public outage update with mandatory source, timestamp,
 * confidence, and verification state plus safety & unverified-ETA checks.
 */
export function publishPublicUpdate({
  updates = [],
  draft = {},
  actor = getCurrentActor(),
  nowIso = DASHBOARD_META.referenceAsOf,
  areas = SERVICE_AREAS,
} = {}) {
  const area = areas.find((a) => a.id === draft.areaId);
  assertOutagePermission('powerOutage.publishUpdate', actor, {
    jurisdictionCode: area?.jurisdictionCode || '',
    utilityId: draft.utilityId || area?.primaryUtilityId || '',
  });

  const title = redactPublicText(draft.title || '', { max: 140, multiline: false });
  const summary = redactPublicText(draft.summary || '', { max: 500, multiline: true });
  const sourceLabel = redactPublicText(draft.sourceLabel || '', { max: 120, multiline: false });
  const restorationNote = redactPublicText(draft.restorationNote || '', { max: 240, multiline: false });
  const verificationState = VERIFICATION_STATES.includes(draft.verificationState)
    ? draft.verificationState
    : 'utility_advisory';
  const confidence = CONFIDENCE_LEVELS.includes(draft.confidence)
    ? draft.confidence
    : 'medium';

  if (title.length < 6) throw new Error('Update title must be at least 6 characters.');
  if (summary.length < 12) throw new Error('Update summary must be at least 12 characters.');
  if (!sourceLabel) throw new Error('Public updates must specify a verified source label.');

  const combinedText = `${title}\n${summary}\n${restorationNote}`;
  const unsafeCheck = detectUnsafeTechnicalInstructions(combinedText);
  if (unsafeCheck.unsafe) {
    throw new Error(unsafeCheck.matches[0].message);
  }

  const etaCheck = detectUnverifiedRestorationEstimate(combinedText, {
    verificationState,
    hasVerifiedEta: Boolean(draft.hasVerifiedEta),
  });
  if (etaCheck.blocked) {
    throw new Error(etaCheck.reason);
  }

  const cleanUrl = draft.sourceUrl ? safeOfficialUrl(draft.sourceUrl) : '';
  if (draft.sourceUrl && !cleanUrl) {
    throw new Error('Source URL must be a valid http:// or https:// link.');
  }

  const update = {
    id: nextId('upd'),
    incidentId: draft.incidentId || null,
    areaId: draft.areaId || '',
    feederId: draft.feederId || null,
    title,
    summary,
    sourceLabel,
    sourceUrl: cleanUrl,
    timestamp: draft.timestamp || nowIso,
    confidence,
    verificationState,
    restorationStatus: redactPublicText(draft.restorationStatus || 'monitoring', { max: 60, multiline: false }),
    hasVerifiedEta: verificationState === 'verified_official' && Boolean(draft.hasVerifiedEta),
    restorationNote: restorationNote || 'No confirmed restoration estimate published yet.',
    dataKind: 'illustrative_demo',
  };

  return { update, updates: [update, ...updates] };
}

/**
 * Strips sensitive operational details from the essential-service impact register.
 */
export function sanitizeEssentialServiceRegister(facilities = []) {
  return (Array.isArray(facilities) ? facilities : [])
    .filter(Boolean)
    .map((facility) => {
      const cleaned = stripSensitiveOperationalFields(facility);
      return {
        ...cleaned,
        sourceUrl: cleaned.sourceUrl ? safeOfficialUrl(cleaned.sourceUrl) : '',
        verificationState: VERIFICATION_STATES.includes(cleaned.verificationState)
          ? cleaned.verificationState
          : 'unverified_report',
        confidence: CONFIDENCE_LEVELS.includes(cleaned.confidence)
          ? cleaned.confidence
          : 'low',
      };
    });
}

/**
 * Builds the complete public-safe dashboard view model.
 */
export function buildPublicDashboardView({
  updates = [],
  incidents = [],
  reports = [],
  facilities = [],
  categories = DEFAULT_SERVICE_IMPACT_CATEGORIES,
  rules = DEFAULT_ESCALATION_RULES,
  filters = {},
  nowIso = DASHBOARD_META.referenceAsOf,
} = {}) {
  const areaFilter = filters.areaId || 'ALL';
  const verificationFilter = filters.verificationState || 'ALL';
  const searchQuery = String(filters.search || '').trim().toLowerCase();

  const matchesSearch = (text) => !searchQuery || text.toLowerCase().includes(searchQuery);

  const sanitizedUpdates = updates.map((u) => ({
    ...u,
    title: redactPublicText(u.title, { max: 160, multiline: false }),
    summary: redactPublicText(u.summary, { max: 500, multiline: true }),
    sourceLabel: redactPublicText(u.sourceLabel, { max: 120, multiline: false }),
    sourceUrl: u.sourceUrl ? safeOfficialUrl(u.sourceUrl) : '',
  }));

  const filteredUpdates = sanitizedUpdates.filter((u) => {
    if (areaFilter !== 'ALL' && u.areaId !== areaFilter) return false;
    if (verificationFilter !== 'ALL' && u.verificationState !== verificationFilter) return false;
    return matchesSearch(`${u.title} ${u.summary} ${u.sourceLabel} ${u.feederId || ''}`);
  });

  const publicReports = reports.map(projectPublicReport).filter(Boolean);
  const groupedAreas = groupReportsByArea(publicReports, { categories });

  const evaluatedIncidents = incidents.map((inc) => {
    const escalation = evaluateEscalationStatus(inc, { rules, categories, nowIso });
    const routing = resolveUtilityRouting({
      areaId: inc.areaId,
      incidentCategoryId: inc.incidentCategoryId,
      serviceImpactIds: inc.serviceImpactIds,
      categories,
    });
    return {
      ...inc,
      title: redactPublicText(inc.title, { max: 180, multiline: false }),
      escalation,
      routing,
    };
  });

  const filteredIncidents = evaluatedIncidents.filter((inc) => {
    if (areaFilter !== 'ALL' && inc.areaId !== areaFilter) return false;
    return matchesSearch(`${inc.title} ${inc.feederId || ''} ${inc.routing.utility?.name || ''}`);
  });

  const safeFacilities = sanitizeEssentialServiceRegister(facilities);
  const disruptedFacilities = safeFacilities.filter((f) => f.status !== 'normal');

  return {
    updates: filteredUpdates,
    allUpdates: sanitizedUpdates,
    incidents: filteredIncidents,
    allIncidents: evaluatedIncidents,
    publicReports,
    groupedAreas,
    facilities: safeFacilities,
    stats: {
      verifiedUpdates: sanitizedUpdates.filter((u) => u.verificationState === 'verified_official').length,
      activeIncidents: evaluatedIncidents.filter((i) => !i.escalation.isTerminal).length,
      overdueEscalations: evaluatedIncidents.filter((i) => i.escalation.ackOverdue || i.escalation.shouldEscalate).length,
      disruptedEssentialServices: disruptedFacilities.length,
      unlinkedReports: publicReports.filter((r) => !r.linkedIncidentId).length,
    },
  };
}

/**
 * Generates an accessible low-bandwidth plain-text summary of active outages,
 * essential service impacts, and official emergency numbers.
 */
export function buildOfflinePlainTextSummary(view, { areas = SERVICE_AREAS } = {}) {
  const areaMap = new Map(areas.map((a) => [a.id, a.label]));
  const lines = [
    'CRITICAL PUBLIC-SERVICE POWER OUTAGE SUMMARY (LOCAL PREVIEW)',
    `Disclaimer: ${DASHBOARD_META.disclaimer}`,
    '',
    `Verified official notices: ${view.stats.verifiedUpdates}`,
    `Active incidents: ${view.stats.activeIncidents}`,
    `Disrupted essential services: ${view.stats.disruptedEssentialServices}`,
    '',
    'PUBLIC OUTAGE UPDATES:',
  ];

  for (const upd of view.updates.slice(0, 6)) {
    lines.push(
      `- [${VERIFICATION_LABELS[upd.verificationState] || upd.verificationState} | confidence: ${upd.confidence}] ${upd.title} (${areaMap.get(upd.areaId) || upd.areaId}) — Source: ${upd.sourceLabel} @ ${upd.timestamp}`,
    );
  }

  lines.push(
    '',
    'EMERGENCY HELPLINES (INDIA):',
    '- 112: National Emergency Response (life-safety / live wire hazard)',
    '- 1912: Electricity Fault Helpline',
    '- 108: Emergency Ambulance (assistive equipment failure)',
    '- 1070 / 1077: State / District Disaster Control Room',
  );

  return lines.join('\n');
}
