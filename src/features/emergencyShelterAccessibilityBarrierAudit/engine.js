/**
 * Pure verification, duplicate detection, contradiction detection, authority
 * escalation routing, and redacted packet generation logic (#8052).
 *
 * Core safety invariants:
 * 1. NEVER certify a shelter as accessible from a single self-report.
 * 2. Keep unverified reports strictly separate from official inspection records.
 * 3. Collapse duplicate reports so repeated submissions do not inflate proof.
 * 4. Surface contradictory claims side by side rather than silently overwriting.
 * 5. Never invent contacts, live availability, or authority timelines.
 */

import {
  BARRIER_CATEGORIES,
  CLAIM_TYPES,
  OFFICIAL_SOURCES,
  STATE_PROFILES,
  WORKFLOW_META,
} from './catalog.js';
import {
  applyApproximateLocation,
  maskReferenceId,
  redactAuditText,
  safeOfficialUrl,
} from './privacy.js';
import { isValidIsoDate } from './schema.js';

const MS_PER_DAY = 86400000;
const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'was', 'are', 'that', 'this', 'from', 'have',
  'has', 'near', 'side', 'block', 'zone', 'ward', 'into', 'onto', 'shelter',
  'reported', 'report', 'during', 'still', 'also', 'very',
]);

const CLAIM_POLARITY = new Map(CLAIM_TYPES.map((c) => [c.id, c.polarity]));
const BARRIER_LABEL_MAP = new Map(BARRIER_CATEGORIES.map((b) => [b.id, b.label]));

function parseUtcDate(isoDate) {
  if (!isValidIsoDate(isoDate)) return null;
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/**
 * Deterministic 32-bit FNV-1a checksum for local packet integrity verification.
 */
export function fnv1aChecksum(text = '') {
  let hash = 0x811c9dc5;
  const str = String(text);
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/**
 * Evaluates date freshness against a reference date.
 */
export function evaluateFreshness(
  isoDate,
  {
    referenceDate = WORKFLOW_META.referenceDate,
    agingAfterDays = WORKFLOW_META.reportAgingAfterDays,
    staleAfterDays = WORKFLOW_META.reportStaleAfterDays,
  } = {},
) {
  const refMs = parseUtcDate(referenceDate);
  const dateMs = parseUtcDate(isoDate);
  if (refMs === null || dateMs === null) {
    return { state: 'unknown', ageDays: null, label: 'Date unknown — verify locally' };
  }
  const ageDays = Math.max(0, Math.round((refMs - dateMs) / MS_PER_DAY));
  if (ageDays > staleAfterDays) {
    return {
      state: 'stale',
      ageDays,
      label: `Stale (${ageDays}d old; older than ${staleAfterDays}d window)`,
    };
  }
  if (ageDays > agingAfterDays) {
    return {
      state: 'aging',
      ageDays,
      label: `Aging (${ageDays}d old; re-check soon)`,
    };
  }
  return {
    state: 'fresh',
    ageDays,
    label: ageDays === 0 ? 'Current (today)' : `Current (${ageDays}d old)`,
  };
}

/**
 * Tokenizes plain-language text into normalized meaningful words for duplicate detection.
 */
export function tokenizeSummary(text = '') {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((tok) => tok.length >= 3 && !STOP_WORDS.has(tok));
}

/**
 * Computes Jaccard token similarity (0 to 1) between two descriptions.
 */
export function tokenJaccardSimilarity(textA = '', textB = '') {
  const normA = String(textA || '').trim().toLowerCase();
  const normB = String(textB || '').trim().toLowerCase();
  if (!normA || !normB) return 0;
  if (normA === normB) return 1;

  const setA = new Set(tokenizeSummary(normA));
  const setB = new Set(tokenizeSummary(normB));
  if (setA.size === 0 || setB.size === 0) return 0;

  let intersection = 0;
  for (const tok of setA) {
    if (setB.has(tok)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

/**
 * Checks whether two unverified reports describe the same underlying observation.
 */
export function areReportsDuplicate(reportA, reportB, { similarityThreshold = 0.45 } = {}) {
  if (!reportA || !reportB) return false;
  if (reportA.shelterId !== reportB.shelterId) return false;
  if (reportA.barrierCategory !== reportB.barrierCategory) return false;
  if (reportA.claimType !== reportB.claimType) return false;

  const summaryScore = tokenJaccardSimilarity(reportA.summary, reportB.summary);
  if (summaryScore >= similarityThreshold) return true;

  // Fallback for exact same redacted area + very close wording
  const sameArea =
    reportA.approximateArea &&
    reportB.approximateArea &&
    reportA.approximateArea.trim().toLowerCase() === reportB.approximateArea.trim().toLowerCase();
  return Boolean(sameArea && summaryScore >= 0.3);
}

/**
 * Groups unverified reports into duplicate clusters so repeated submissions
 * are counted once as a cluster rather than inflating independent verification.
 */
export function detectDuplicateClusters(reports = [], options = {}) {
  const unverified = reports.filter((r) => r.sourceKind !== 'official_authority_inspection');
  const clusters = [];
  const reportToCluster = {};

  for (const rep of unverified) {
    const match = clusters.find((cluster) =>
      cluster.reports.some((existing) => areReportsDuplicate(existing, rep, options)),
    );
    if (match) {
      match.reports.push(rep);
      reportToCluster[rep.id] = match.clusterId;
    } else {
      const clusterId = `dup-${clusters.length + 1}`;
      clusters.push({
        clusterId,
        shelterId: rep.shelterId,
        barrierCategory: rep.barrierCategory,
        claimType: rep.claimType,
        reports: [rep],
      });
      reportToCluster[rep.id] = clusterId;
    }
  }

  const duplicateClusters = clusters.filter((c) => c.reports.length > 1);
  return {
    allClusters: clusters,
    duplicateClusters,
    duplicateReportCount: duplicateClusters.reduce((sum, c) => sum + (c.reports.length - 1), 0),
    reportToCluster,
    effectiveIndependentCount: clusters.length,
  };
}

/**
 * Detects contradictory claims for the same (shelterId, barrierCategory).
 */
export function detectContradictions(reports = []) {
  const grouped = new Map();
  for (const rep of reports) {
    const key = `${rep.shelterId}::${rep.barrierCategory}`;
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(rep);
  }

  const conflicts = [];
  for (const [key, items] of grouped.entries()) {
    const barrierReports = items.filter((r) => CLAIM_POLARITY.get(r.claimType) === 'barrier');
    const clearReports = items.filter((r) => CLAIM_POLARITY.get(r.claimType) === 'clear');
    if (barrierReports.length > 0 && clearReports.length > 0) {
      const [shelterId, barrierCategory] = key.split('::');
      conflicts.push({
        key,
        shelterId,
        barrierCategory,
        barrierLabel: BARRIER_LABEL_MAP.get(barrierCategory) || barrierCategory,
        barrierReports,
        clearReports,
      });
    }
  }
  return conflicts;
}

/**
 * Evaluates verification status for a single shelter + barrier category.
 * Guarantees strict separation of official inspection records from unverified
 * reports and NEVER certifies accessibility from any single self-report.
 */
export function evaluateBarrierVerification(
  shelterId,
  barrierCategory,
  reports = [],
  { referenceDate = WORKFLOW_META.referenceDate } = {},
) {
  const relevant = reports.filter(
    (r) => r.shelterId === shelterId && r.barrierCategory === barrierCategory,
  );
  const officialRecords = relevant.filter(
    (r) => r.sourceKind === 'official_authority_inspection',
  );
  const unverifiedReports = relevant.filter(
    (r) => r.sourceKind !== 'official_authority_inspection',
  );

  const dupAnalysis = detectDuplicateClusters(unverifiedReports);
  const contradictions = detectContradictions(relevant);
  const hasContradiction = contradictions.length > 0;

  if (relevant.length === 0) {
    return {
      shelterId,
      barrierCategory,
      state: 'no_reports',
      certifiedAccessible: false,
      certificationBlockedReason: 'No official inspection record exists.',
      officialRecords: [],
      unverifiedReports: [],
      duplicateClusters: [],
      effectiveIndependentUnverifiedCount: 0,
      hasContradiction: false,
      contradictionDetail: null,
      latestDate: '',
    };
  }

  const sortedDates = relevant
    .map((r) => r.observedDate)
    .filter(isValidIsoDate)
    .sort()
    .reverse();
  const latestDate = sortedDates[0] || '';

  if (hasContradiction) {
    return {
      shelterId,
      barrierCategory,
      state: 'contradictory',
      certifiedAccessible: false,
      certificationBlockedReason:
        'Contradictory reports exist; cannot mark resolved or accessible until official on-site verification.',
      officialRecords,
      unverifiedReports,
      duplicateClusters: dupAnalysis.duplicateClusters,
      effectiveIndependentUnverifiedCount: dupAnalysis.effectiveIndependentCount,
      hasContradiction: true,
      contradictionDetail: contradictions[0],
      latestDate,
    };
  }

  if (officialRecords.length > 0) {
    const latestOfficial = [...officialRecords].sort((a, b) =>
      String(b.observedDate).localeCompare(String(a.observedDate)),
    )[0];
    const polarity = CLAIM_POLARITY.get(latestOfficial.claimType);
    if (polarity === 'barrier') {
      return {
        shelterId,
        barrierCategory,
        state: 'authority_confirmed_barrier',
        certifiedAccessible: false,
        certificationBlockedReason: 'Official inspection record reports an active barrier.',
        officialRecords,
        unverifiedReports,
        duplicateClusters: dupAnalysis.duplicateClusters,
        effectiveIndependentUnverifiedCount: dupAnalysis.effectiveIndependentCount,
        hasContradiction: false,
        contradictionDetail: null,
        latestDate,
      };
    }
    return {
      shelterId,
      barrierCategory,
      state: 'authority_confirmed_no_barrier',
      certifiedAccessible: false,
      certificationBlockedReason:
        'This tool never issues formal accessibility certification. Re-verify live conditions with the authority during active emergencies.',
      officialRecords,
      unverifiedReports,
      duplicateClusters: dupAnalysis.duplicateClusters,
      effectiveIndependentUnverifiedCount: dupAnalysis.effectiveIndependentCount,
      hasContradiction: false,
      contradictionDetail: null,
      latestDate,
    };
  }

  const freshness = evaluateFreshness(latestDate, { referenceDate });
  if (freshness.state === 'stale' || freshness.state === 'unknown') {
    return {
      shelterId,
      barrierCategory,
      state: 'stale_unverified',
      certifiedAccessible: false,
      certificationBlockedReason:
        'Latest unverified report is stale beyond the 7-day emergency audit window.',
      officialRecords: [],
      unverifiedReports,
      duplicateClusters: dupAnalysis.duplicateClusters,
      effectiveIndependentUnverifiedCount: dupAnalysis.effectiveIndependentCount,
      hasContradiction: false,
      contradictionDetail: null,
      latestDate,
    };
  }

  if (unverifiedReports.length === 1) {
    return {
      shelterId,
      barrierCategory,
      state: 'unverified_single_report',
      certifiedAccessible: false,
      certificationBlockedReason:
        'A single self-report cannot verify a barrier or certify a shelter as accessible.',
      officialRecords: [],
      unverifiedReports,
      duplicateClusters: [],
      effectiveIndependentUnverifiedCount: 1,
      hasContradiction: false,
      contradictionDetail: null,
      latestDate,
    };
  }

  if (dupAnalysis.effectiveIndependentCount <= 1) {
    return {
      shelterId,
      barrierCategory,
      state: 'unverified_duplicate_only',
      certifiedAccessible: false,
      certificationBlockedReason:
        'Multiple similar reports were collapsed into one duplicate cluster; independent verification is still missing.',
      officialRecords: [],
      unverifiedReports,
      duplicateClusters: dupAnalysis.duplicateClusters,
      effectiveIndependentUnverifiedCount: dupAnalysis.effectiveIndependentCount,
      hasContradiction: false,
      contradictionDetail: null,
      latestDate,
    };
  }

  return {
    shelterId,
    barrierCategory,
    state: 'unverified_corroborated_pending_authority',
    certifiedAccessible: false,
    certificationBlockedReason:
      'Distinct unverified reports align, but official authority inspection is still required.',
    officialRecords: [],
    unverifiedReports,
    duplicateClusters: dupAnalysis.duplicateClusters,
    effectiveIndependentUnverifiedCount: dupAnalysis.effectiveIndependentCount,
    hasContradiction: false,
    contradictionDetail: null,
    latestDate,
  };
}

/**
 * Checks linked sources for staleness or upstream unavailability.
 */
export function evaluateLinkedSources(
  sourceIds = [],
  sources = OFFICIAL_SOURCES,
  referenceDate = WORKFLOW_META.referenceDate,
) {
  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  const staleSources = [];
  const unavailableSources = [];

  for (const sid of sourceIds) {
    const source = sourceMap.get(sid);
    if (!source) continue;
    if (source.status === 'unavailable') {
      unavailableSources.push(source);
      continue;
    }
    const fresh = evaluateFreshness(source.lastVerifiedAt, {
      referenceDate,
      agingAfterDays: Math.floor((source.freshnessSlaDays || WORKFLOW_META.sourceStaleAfterDays) / 2),
      staleAfterDays: source.freshnessSlaDays || WORKFLOW_META.sourceStaleAfterDays,
    });
    if (source.status === 'stale' || fresh.state === 'stale' || fresh.state === 'unknown') {
      staleSources.push(source);
    }
  }

  return { staleSources, unavailableSources };
}

/**
 * Builds the complete audit summary for one shelter.
 */
export function evaluateShelterAuditSummary(
  shelter,
  reports = [],
  sources = OFFICIAL_SOURCES,
  referenceDate = WORKFLOW_META.referenceDate,
) {
  const shelterReports = reports.filter((r) => r.shelterId === shelter.id);
  const officialRecords = shelterReports.filter(
    (r) => r.sourceKind === 'official_authority_inspection',
  );
  const unverifiedReports = shelterReports.filter(
    (r) => r.sourceKind !== 'official_authority_inspection',
  );
  const barrierEvaluations = BARRIER_CATEGORIES.map((cat) =>
    evaluateBarrierVerification(shelter.id, cat.id, shelterReports, { referenceDate }),
  ).filter((ev) => ev.state !== 'no_reports');

  const sourceHealth = evaluateLinkedSources(shelter.sourceIds, sources, referenceDate);
  const shelterFreshness = evaluateFreshness(shelter.lastVerifiedAt, { referenceDate });
  const dupAnalysis = detectDuplicateClusters(unverifiedReports);
  const contradictions = detectContradictions(shelterReports);

  return {
    shelterId: shelter.id,
    totalReports: shelterReports.length,
    officialCount: officialRecords.length,
    unverifiedCount: unverifiedReports.length,
    officialRecords,
    unverifiedReports,
    barrierEvaluations,
    duplicateClusters: dupAnalysis.duplicateClusters,
    duplicateReportCount: dupAnalysis.duplicateReportCount,
    contradictions,
    staleSources: sourceHealth.staleSources,
    unavailableSources: sourceHealth.unavailableSources,
    shelterFreshness,
    certifiedAccessible: false,
    hasAnyStaleData:
      shelterFreshness.state === 'stale' ||
      sourceHealth.staleSources.length > 0 ||
      barrierEvaluations.some((ev) => ev.state === 'stale_unverified'),
    hasUnavailableSource: sourceHealth.unavailableSources.length > 0,
  };
}

/**
 * Resolves responsible disaster-management and escalation authorities without
 * inventing phone numbers, emails, officers, or SLA timelines.
 */
export function resolveEscalationRoute({
  stateId = 'odisha',
  barrierCategory = 'entrance_access',
  hasContradiction = false,
  isCritical = false,
  hasUnavailableSource = false,
  states = STATE_PROFILES,
  sources = OFFICIAL_SOURCES,
} = {}) {
  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  const profile = states.find((s) => s.id === stateId) || states[0];
  const statePortal = sourceMap.get(profile.statePortalId) || null;
  const grievancePortal = sourceMap.get(profile.stateGrievancePortalId) || null;
  const cpgrams = sourceMap.get('pgportal-cpgrams') || null;
  const depwd = sourceMap.get('depwd-barrier-free') || null;
  const sachet = sourceMap.get('sachet-ndma') || null;
  const rti = sourceMap.get('rtionline-main') || null;

  const steps = [
    {
      tier: 'Step 1 — Immediate shelter desk & local body',
      authority: profile.primaryAuthority,
      action:
        isCritical
          ? 'Share redacted barrier details immediately with the shelter nodal officer and DDMA control room. Verify alternate accessible shelter before travel.'
          : 'Share the redacted barrier note with the shelter nodal officer / ULB-PRI desk to request verification and repair.',
      portalUrl: safeOfficialUrl(statePortal?.url || ''),
      portalLabel: statePortal?.title || 'Official state portal',
    },
    {
      tier: 'Step 2 — District & State Disaster Authority',
      authority: profile.stateAuthority,
      action: hasContradiction
        ? 'Flag the contradictory reports and request a dated on-site verification note. Do not treat informal claims as resolved.'
        : 'Escalate persistent or unaddressed barriers through the official state disaster or public grievance portal.',
      portalUrl: safeOfficialUrl(grievancePortal?.url || ''),
      portalLabel: grievancePortal?.title || 'Official state grievance portal',
    },
    {
      tier: 'Step 3 — Accessibility standards & systemic escalation',
      authority: 'DEPwD / CPGRAMS / RTI (no unverified timelines claimed)',
      action:
        'Reference national barrier-free guidance. For systemic or repeat failures, use CPGRAMS or request published inspection records through the applicable RTI portal.',
      portalUrl: safeOfficialUrl(cpgrams?.url || ''),
      portalLabel: cpgrams?.title || 'CPGRAMS Public Grievance Portal',
    },
  ];

  const fallbackSources = [sachet, depwd, rti, cpgrams]
    .filter(Boolean)
    .map((s) => ({
      id: s.id,
      title: s.title,
      url: safeOfficialUrl(s.url),
      jurisdiction: s.jurisdiction,
      lastVerifiedAt: s.lastVerifiedAt,
    }));

  return {
    stateName: profile.name,
    barrierLabel: BARRIER_LABEL_MAP.get(barrierCategory) || barrierCategory,
    primaryAuthority: profile.primaryAuthority,
    stateAuthority: profile.stateAuthority,
    escalationNote: profile.escalationNote,
    urgencyNote: hasContradiction
      ? 'Disputed / contradictory reports require authority verification before updating status.'
      : isCritical
        ? 'Potential life-safety barrier — verify active evacuation alternatives via SACHET and official DDMA announcements.'
        : hasUnavailableSource
          ? 'Upstream source feed unavailable — use official fallback links below.'
          : 'Escalation timelines vary by district and emergency phase; no unverified timeline is promised here.',
    steps,
    fallbackSources,
  };
}

/**
 * Generates a deterministic local-only tracking reference (never an official docket).
 */
export function buildLocalReferenceId(draft = {}) {
  const seed = [
    draft.shelterId || '',
    draft.barrierCategory || '',
    draft.observedDate || '',
    redactAuditText(draft.summary || '', { max: 200, multiline: false }),
  ].join('|');
  const code = fnv1aChecksum(seed).slice(0, 6).toUpperCase();
  return `LOCAL-ESAB-${code}`;
}

/**
 * Builds a redacted, checksum-tagged escalation packet strictly flagged local-only.
 */
export function buildAuditPacket(
  draft = {},
  shelter = null,
  sources = OFFICIAL_SOURCES,
  existingReports = [],
) {
  const approx = applyApproximateLocation(
    draft.approximateArea || shelter?.approximateZone || '',
    draft.locationPrecision || 'ward_zone',
  );
  const cleanSummary = redactAuditText(draft.summary || '', { max: 1200, multiline: true });
  const cleanEvidenceNote = redactAuditText(draft.evidenceNote || '', { max: 500, multiline: true });
  const cleanEvidenceUrl = safeOfficialUrl(draft.evidenceUrl || '');
  const externalRefMasked = maskReferenceId(draft.externalReference || '');

  const candidateReport = {
    id: draft.id || `rep-local-${fnv1aChecksum(`${cleanSummary}|${Date.now()}`)}`,
    shelterId: shelter?.id || draft.shelterId || '',
    barrierCategory: draft.barrierCategory || 'entrance_access',
    claimType: draft.claimType || 'barrier_present',
    severity: draft.severity || 'unknown',
    sourceKind: 'unverified_report',
    observedDate: draft.observedDate || WORKFLOW_META.referenceDate,
    locationPrecision: approx.precision,
    approximateArea: approx.approximateArea,
    summary: cleanSummary,
  };

  const combined = [...existingReports, candidateReport];
  const dupCheck = detectDuplicateClusters(combined);
  const matchedCluster = dupCheck.duplicateClusters.find((c) =>
    c.reports.some((r) => r.id === candidateReport.id),
  );
  const contradictions = detectContradictions(
    combined.filter(
      (r) =>
        r.shelterId === candidateReport.shelterId &&
        r.barrierCategory === candidateReport.barrierCategory,
    ),
  );

  const routing = resolveEscalationRoute({
    stateId: shelter?.stateId || 'odisha',
    barrierCategory: candidateReport.barrierCategory,
    hasContradiction: contradictions.length > 0,
    isCritical: candidateReport.severity === 'critical_safety',
    sources,
  });

  const referenceCode = draft.referenceCode || buildLocalReferenceId({
    shelterId: candidateReport.shelterId,
    barrierCategory: candidateReport.barrierCategory,
    observedDate: candidateReport.observedDate,
    summary: cleanSummary,
  });

  const payloadForHash = JSON.stringify({
    referenceCode,
    shelterId: candidateReport.shelterId,
    barrierCategory: candidateReport.barrierCategory,
    claimType: candidateReport.claimType,
    observedDate: candidateReport.observedDate,
    locationPrecision: approx.precision,
    approximateArea: approx.approximateArea,
    summary: cleanSummary,
  });

  const checksum = fnv1aChecksum(payloadForHash);

  const plainTextBrief = [
    `EMERGENCY SHELTER ACCESSIBILITY BARRIER AUDIT (LOCAL DRAFT — NOT SUBMITTED)`,
    `Local Tracking Ref: ${referenceCode} (NOT an official government docket)`,
    `Integrity Checksum: ${checksum}`,
    `Shelter: ${shelter?.name || candidateReport.shelterId}`,
    `Approximate Location (${approx.precision}): ${approx.approximateArea}`,
    `Barrier Category: ${BARRIER_LABEL_MAP.get(candidateReport.barrierCategory) || candidateReport.barrierCategory}`,
    `Claim Type: ${candidateReport.claimType} (UNVERIFIED — never certifies accessibility)`,
    `Impact Level: ${candidateReport.severity}`,
    `Observed Date: ${candidateReport.observedDate}`,
    `Summary (Redacted): ${cleanSummary}`,
    cleanEvidenceNote ? `Evidence Note (Redacted): ${cleanEvidenceNote}` : '',
    cleanEvidenceUrl ? `Official Notice URL: ${cleanEvidenceUrl}` : '',
    externalRefMasked ? `External Portal Ref (masked): ${externalRefMasked}` : '',
    matchedCluster ? `Duplicate Warning: Matches ${matchedCluster.reports.length - 1} existing similar report(s).` : '',
    contradictions.length > 0 ? `Contradiction Warning: Opposing claims exist for this shelter barrier — request on-site verification.` : '',
    `Primary Authority: ${routing.primaryAuthority}`,
    `State Authority: ${routing.stateAuthority}`,
    `Disclaimer: Civic Help Setu did not transmit this packet. Submit directly on the official authority portal.`,
  ]
    .filter(Boolean)
    .join('\n');

  return {
    id: candidateReport.id,
    referenceCode,
    shelterId: candidateReport.shelterId,
    shelterName: shelter?.name || candidateReport.shelterId,
    barrierCategory: candidateReport.barrierCategory,
    claimType: candidateReport.claimType,
    severity: candidateReport.severity,
    sourceKind: 'unverified_report',
    reporterRole: redactAuditText(draft.reporterRole || 'Community observer', {
      max: 80,
      multiline: false,
    }),
    observedDate: candidateReport.observedDate,
    locationPrecision: approx.precision,
    approximateArea: approx.approximateArea,
    wasLocationCoarsened: approx.wasCoarsened,
    summary: cleanSummary,
    evidenceNote: cleanEvidenceNote,
    evidenceUrl: cleanEvidenceUrl,
    externalReferenceMasked: externalRefMasked,
    duplicateMatchCount: matchedCluster ? matchedCluster.reports.length - 1 : 0,
    contradictionDetected: contradictions.length > 0,
    followupStatus: draft.followupStatus || 'draft_local',
    followupLog: Array.isArray(draft.followupLog) ? draft.followupLog : [],
    checksum,
    submissionState: 'NOT_SUBMITTED_LOCAL_ONLY',
    certifiedAccessible: false,
    routing,
    plainTextBrief,
    dataKind: 'unverified_report',
  };
}

/**
 * Checks a live draft against existing reports before saving so users receive
 * transparent duplicate or contradiction alerts right away.
 */
export function previewDraftConflicts(draft = {}, existingReports = []) {
  if (!draft.shelterId || !draft.barrierCategory || !draft.summary || draft.summary.trim().length < 10) {
    return { duplicateMatches: [], contradictionMatches: [] };
  }
  const approx = applyApproximateLocation(draft.approximateArea || '', draft.locationPrecision || 'ward_zone');
  const candidate = {
    id: '__draft__',
    shelterId: draft.shelterId,
    barrierCategory: draft.barrierCategory,
    claimType: draft.claimType || 'barrier_present',
    locationPrecision: approx.precision,
    approximateArea: approx.approximateArea,
    summary: redactAuditText(draft.summary, { max: 1200, multiline: true }),
    sourceKind: 'unverified_report',
  };
  const scoped = existingReports.filter(
    (r) => r.shelterId === candidate.shelterId && r.barrierCategory === candidate.barrierCategory,
  );
  const duplicateMatches = scoped.filter(
    (r) => r.sourceKind !== 'official_authority_inspection' && areReportsDuplicate(r, candidate),
  );
  const candidatePolarity = CLAIM_POLARITY.get(candidate.claimType);
  const contradictionMatches = scoped.filter(
    (r) => CLAIM_POLARITY.get(r.claimType) !== candidatePolarity,
  );
  return { duplicateMatches, contradictionMatches };
}

/**
 * Builds high-level metrics across all shelters and reports for the overview strip.
 */
export function buildDatasetOverview(
  shelters = [],
  reports = [],
  sources = OFFICIAL_SOURCES,
  referenceDate = WORKFLOW_META.referenceDate,
) {
  const officialCount = reports.filter((r) => r.sourceKind === 'official_authority_inspection').length;
  const unverifiedCount = reports.filter((r) => r.sourceKind !== 'official_authority_inspection').length;
  const dupAnalysis = detectDuplicateClusters(reports);
  const contradictions = detectContradictions(reports);

  let staleSourceCount = 0;
  let unavailableSourceCount = 0;
  for (const s of sources) {
    if (s.status === 'unavailable') {
      unavailableSourceCount += 1;
      continue;
    }
    const fresh = evaluateFreshness(s.lastVerifiedAt, {
      referenceDate,
      agingAfterDays: Math.floor((s.freshnessSlaDays || WORKFLOW_META.sourceStaleAfterDays) / 2),
      staleAfterDays: s.freshnessSlaDays || WORKFLOW_META.sourceStaleAfterDays,
    });
    if (s.status === 'stale' || fresh.state === 'stale' || fresh.state === 'unknown') {
      staleSourceCount += 1;
    }
  }

  return {
    shelterCount: shelters.length,
    officialRecordCount: officialCount,
    unverifiedReportCount: unverifiedCount,
    duplicateClusterCount: dupAnalysis.duplicateClusters.length,
    duplicateCollapsedCount: dupAnalysis.duplicateReportCount,
    contradictionCount: contradictions.length,
    staleSourceCount,
    unavailableSourceCount,
    sheltersCertifiedFromSelfReport: 0,
  };
}
