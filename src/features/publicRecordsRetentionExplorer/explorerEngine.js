/**
 * Cross-department explorer graph builder, jurisdiction boundary resolver,
 * search & multi-facet filtering, version diffing, disposal timeline, and
 * material-claim provenance inspection (#5597).
 */

import { assessSourceHealth } from './ingestion.js';
import {
  DATA_LAYERS,
  DISPOSAL_STAGE_LABELS,
  diffRecordVersions,
  isScheduleApplicableToJurisdiction,
} from './schemas.js';

/**
 * Build the joined cross-department transparency graph linking each record class
 * to its jurisdiction, authority, retention schedule(s), authority orders,
 * archival transfer rule, destruction notices (proposed vs completed), source
 * documents, source-health classification, and material-claim provenance list.
 */
export function buildRetentionExplorerGraph(records = [], asOf = new Date().toISOString()) {
  const healthReport = assessSourceHealth(records, { asOf });

  const jurisdictions = new Map();
  const authorities = new Map();
  const schedules = new Map();
  const orders = new Map();
  const archivalRules = new Map();
  const documents = new Map();
  const notices = [];
  const recordClasses = [];

  records.forEach((rec) => {
    if (!rec || typeof rec !== 'object') return;
    if (rec.entityType === 'jurisdiction') jurisdictions.set(rec.id, rec);
    else if (rec.entityType === 'authority') authorities.set(rec.id, rec);
    else if (rec.entityType === 'retention_schedule') schedules.set(rec.id, rec);
    else if (rec.entityType === 'authority_order') orders.set(rec.id, rec);
    else if (rec.entityType === 'archival_transfer_rule') archivalRules.set(rec.id, rec);
    else if (rec.entityType === 'document') documents.set(rec.id, rec);
    else if (rec.entityType === 'destruction_notice') notices.push(rec);
    else if (rec.entityType === 'record_class') recordClasses.push(rec);
  });

  const schedulesList = Array.from(schedules.values());

  const chains = recordClasses.map((recordClass) => {
    const jurisdiction = jurisdictions.get(recordClass.jurisdictionId) || null;
    const authority = authorities.get(recordClass.authorityId) || null;

    // Collect every active official schedule referencing this record class within its jurisdiction.
    const matchingSchedules = schedulesList.filter((sched) => {
      const referencesClass =
        sched.id === recordClass.retentionScheduleId ||
        (Array.isArray(sched.recordClassIds) && sched.recordClassIds.includes(recordClass.id));
      if (!referencesClass) return false;
      const scopeCheck = isScheduleApplicableToJurisdiction(sched, jurisdiction);
      return scopeCheck.applicable;
    });

    const primarySchedule =
      schedules.get(recordClass.retentionScheduleId) || matchingSchedules[0] || null;

    const authorityOrderIds = new Set();
    matchingSchedules.forEach((sched) => {
      (sched.authorityOrderIds || []).forEach((id) => authorityOrderIds.add(id));
    });

    const linkedOrders = Array.from(authorityOrderIds)
      .map((id) => orders.get(id))
      .filter(Boolean);

    const archivalRule = recordClass.archivalTransferRuleId
      ? archivalRules.get(recordClass.archivalTransferRuleId) || null
      : null;

    const linkedNotices = notices
      .filter(
        (n) =>
          Array.isArray(n.recordClassIds) &&
          n.recordClassIds.includes(recordClass.id) &&
          n.jurisdictionId === recordClass.jurisdictionId
      )
      .sort((a, b) =>
        String(b.provenance?.publishedAt || '').localeCompare(String(a.provenance?.publishedAt || ''))
      );

    const proposedNotices = linkedNotices.filter((n) => n.disposalStage === 'proposed');
    const completedNotices = linkedNotices.filter((n) => n.disposalStage === 'completed');
    const stayedNotices = linkedNotices.filter((n) => n.disposalStage === 'stayed');

    const docIds = new Set();
    linkedOrders.forEach((o) => {
      if (o.documentId) docIds.add(o.documentId);
    });
    if (archivalRule?.documentId) docIds.add(archivalRule.documentId);
    const linkedDocuments = Array.from(docIds)
      .map((id) => documents.get(id))
      .filter(Boolean);

    const health =
      (primarySchedule && healthReport.healthById[primarySchedule.id]) ||
      healthReport.healthById[recordClass.id] || {
        status: 'missing_provenance',
        reason: 'Health status unavailable.',
        ageDays: null,
      };

    const conflicts = healthReport.conflicts.filter(
      (c) =>
        Array.isArray(c.recordClassIds) &&
        c.recordClassIds.includes(recordClass.id) &&
        c.jurisdictionId === recordClass.jurisdictionId
    );

    let disposalSummaryStage = 'none';
    if (proposedNotices.length > 0 && completedNotices.length > 0) {
      disposalSummaryStage = 'proposed';
    } else if (stayedNotices.length > 0) {
      disposalSummaryStage = 'stayed';
    } else if (proposedNotices.length > 0) {
      disposalSummaryStage = 'proposed';
    } else if (completedNotices.length > 0) {
      disposalSummaryStage = 'completed';
    } else if (recordClass.scheduleStatus === 'unknown') {
      disposalSummaryStage = 'unknown';
    }

    const disposalSummaryLabel =
      proposedNotices.length > 0 && completedNotices.length > 0
        ? `Both Proposed (${proposedNotices.length}) & Completed (${completedNotices.length}) Notices`
        : DISPOSAL_STAGE_LABELS[disposalSummaryStage];

    const materialClaims = buildMaterialClaimsForChain({
      recordClass,
      matchingSchedules,
      linkedOrders,
      archivalRule,
      linkedNotices,
      linkedDocuments,
    });

    const primarySourceUrl =
      primarySchedule?.provenance?.sourceUrl ||
      linkedOrders[0]?.provenance?.sourceUrl ||
      recordClass.provenance?.sourceUrl ||
      '';

    const lastVerifiedDate =
      primarySchedule?.provenance?.lastVerifiedDate ||
      recordClass.provenance?.lastVerifiedDate ||
      '';

    return {
      recordClass,
      jurisdiction,
      authority,
      schedule: primarySchedule,
      allSchedules: matchingSchedules,
      authorityOrders: linkedOrders,
      archivalRule,
      notices: linkedNotices,
      proposedNotices,
      completedNotices,
      stayedNotices,
      documents: linkedDocuments,
      health,
      conflicts,
      disposalSummaryStage,
      disposalSummaryLabel,
      materialClaims,
      primarySourceUrl,
      lastVerifiedDate,
      isDerivedSummaryLayer: DATA_LAYERS.DERIVED,
    };
  });

  return {
    chains,
    jurisdictions: Array.from(jurisdictions.values()),
    authorities: Array.from(authorities.values()),
    schedules: schedulesList,
    orders: Array.from(orders.values()),
    archivalRules: Array.from(archivalRules.values()),
    notices,
    documents: Array.from(documents.values()),
    healthReport,
    kpis: computeExplorerKpis(chains, healthReport),
  };
}

/**
 * Enumerate every material claim (retention rule, authority order, archival
 * transfer rule, and destruction notice) with its explicit source & last-verified date.
 */
export function buildMaterialClaimsForChain({
  recordClass,
  matchingSchedules = [],
  linkedOrders = [],
  archivalRule = null,
  linkedNotices = [],
  linkedDocuments = [],
}) {
  const claims = [];

  if (recordClass.scheduleStatus === 'unknown' || matchingSchedules.length === 0) {
    claims.push({
      id: `claim-unknown-${recordClass.id}`,
      claimType: 'Retention Schedule',
      statement: 'Retention schedule status is UNKNOWN — no official schedule linked.',
      sourceName: recordClass.provenance?.sourceName || 'Missing official schedule',
      sourceUrl: recordClass.provenance?.sourceUrl || '',
      lastVerifiedDate: recordClass.provenance?.lastVerifiedDate || 'Unknown',
      documentVersion: recordClass.provenance?.documentVersion || 'n/a',
      retrievalStatus: recordClass.provenance?.retrievalStatus || 'missing_provenance',
      checksum: null,
    });
  } else {
    matchingSchedules.forEach((sched) => {
      claims.push({
        id: `claim-sched-${sched.id}`,
        claimType: 'Retention Rule',
        statement: `${sched.title}: ${
          sched.retentionYears === 'permanent' ? 'Permanent' : `${sched.retentionYears} years`
        } (${sched.retentionTrigger}) -> ${sched.disposalAction}`,
        sourceName: sched.provenance?.sourceName || '',
        sourceUrl: sched.provenance?.sourceUrl || '',
        lastVerifiedDate: sched.provenance?.lastVerifiedDate || 'Unknown',
        documentVersion: sched.provenance?.documentVersion || '1.0.0',
        retrievalStatus: sched.provenance?.retrievalStatus || 'verified',
        checksum: sched.provenance?.checksum || null,
      });
    });
  }

  linkedOrders.forEach((order) => {
    const doc = linkedDocuments.find((d) => d.id === order.documentId);
    claims.push({
      id: `claim-order-${order.id}`,
      claimType: 'Authority Order',
      statement: `${order.orderNumber} (Effective ${order.effectiveFrom}): ${order.title}`,
      sourceName: order.provenance?.sourceName || '',
      sourceUrl: order.provenance?.sourceUrl || '',
      lastVerifiedDate: order.provenance?.lastVerifiedDate || 'Unknown',
      documentVersion: order.provenance?.documentVersion || '1.0.0',
      retrievalStatus: order.provenance?.retrievalStatus || 'verified',
      checksum: doc?.provenance?.checksum || null,
    });
  });

  if (archivalRule) {
    claims.push({
      id: `claim-archival-${archivalRule.id}`,
      claimType: 'Archival Transfer Rule',
      statement: `${archivalRule.title} (Trigger: ${archivalRule.transferTriggerYears ?? 'Appraisal'} yrs)`,
      sourceName: archivalRule.provenance?.sourceName || '',
      sourceUrl: archivalRule.provenance?.sourceUrl || '',
      lastVerifiedDate: archivalRule.provenance?.lastVerifiedDate || 'Unknown',
      documentVersion: archivalRule.provenance?.documentVersion || '1.0.0',
      retrievalStatus: archivalRule.provenance?.retrievalStatus || 'verified',
      checksum: null,
    });
  }

  linkedNotices.forEach((notice) => {
    claims.push({
      id: `claim-notice-${notice.id}`,
      claimType:
        notice.disposalStage === 'completed'
          ? 'Completed Disposal Certificate'
          : notice.disposalStage === 'proposed'
            ? 'Proposed Destruction Notice'
            : 'Disposal Stay / Notice',
      statement: `${notice.noticeNumber} [${notice.disposalStage.toUpperCase()}]: ${notice.title}`,
      sourceName: notice.provenance?.sourceName || '',
      sourceUrl: notice.provenance?.sourceUrl || '',
      lastVerifiedDate: notice.provenance?.lastVerifiedDate || 'Unknown',
      documentVersion: notice.provenance?.documentVersion || '1.0.0',
      retrievalStatus: notice.provenance?.retrievalStatus || 'verified',
      checksum: notice.provenance?.checksum || null,
    });
  });

  return claims;
}

function computeExplorerKpis(chains, healthReport) {
  return {
    totalRecordClasses: chains.length,
    unknownSchedules: chains.filter((c) => c.recordClass.scheduleStatus === 'unknown').length,
    proposedNotices: chains.reduce((acc, c) => acc + c.proposedNotices.length, 0),
    completedNotices: chains.reduce((acc, c) => acc + c.completedNotices.length, 0),
    stayedNotices: chains.reduce((acc, c) => acc + c.stayedNotices.length, 0),
    conflictingChains: chains.filter((c) => c.conflicts.length > 0).length,
    staleRecords: healthReport.counts.stale || 0,
    unavailableRecords: healthReport.counts.unavailable || 0,
  };
}

export function getExplorerFilterOptions(graph) {
  const departments = new Set();
  const states = new Set();
  const jurisdictions = [];
  const healthStatuses = new Set();

  (graph.chains || []).forEach((chain) => {
    if (chain.recordClass.department) departments.add(chain.recordClass.department);
    if (chain.jurisdiction?.state) states.add(chain.jurisdiction.state);
    healthStatuses.add(chain.health.status);
  });

  (graph.jurisdictions || []).forEach((jur) => {
    jurisdictions.push({ id: jur.id, name: jur.name, stateCode: jur.stateCode });
  });

  return {
    departments: Array.from(departments).sort(),
    states: Array.from(states).sort(),
    jurisdictions: jurisdictions.sort((a, b) => a.name.localeCompare(b.name)),
    healthStatuses: Array.from(healthStatuses).sort(),
  };
}

export function filterRecordChains(chains = [], filters = {}) {
  const {
    query = '',
    department = 'all',
    state = 'all',
    scheduleStatus = 'all',
    disposalStage = 'all',
    healthStatus = 'all',
  } = filters;

  const q = query.trim().toLowerCase();

  return chains.filter((chain) => {
    if (department !== 'all' && chain.recordClass.department !== department) return false;
    if (state !== 'all' && chain.jurisdiction?.state !== state) return false;
    if (scheduleStatus !== 'all' && chain.recordClass.scheduleStatus !== scheduleStatus) {
      return false;
    }
    if (healthStatus !== 'all' && chain.health.status !== healthStatus) return false;

    if (disposalStage !== 'all') {
      if (disposalStage === 'proposed' && chain.proposedNotices.length === 0) return false;
      if (disposalStage === 'completed' && chain.completedNotices.length === 0) return false;
      if (disposalStage === 'stayed' && chain.stayedNotices.length === 0) return false;
      if (disposalStage === 'none' && chain.notices.length > 0) return false;
    }

    if (q) {
      const haystack = [
        chain.recordClass.id,
        chain.recordClass.title,
        chain.recordClass.department,
        chain.recordClass.recordCategory,
        chain.recordClass.summary,
        chain.jurisdiction?.name || '',
        chain.jurisdiction?.jurisdictionKey || '',
        chain.authority?.name || '',
        chain.schedule?.title || '',
        ...chain.authorityOrders.map((o) => `${o.orderNumber} ${o.title}`),
        ...chain.notices.map((n) => `${n.noticeNumber} ${n.title} ${n.disposalStage}`),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    return true;
  });
}

/**
 * Resolve schedules strictly within a requested jurisdiction boundary.
 * Never leaks another state/municipality's schedule or Central schedule
 * unless an explicit adoption order links it.
 */
export function resolveJurisdictionBoundary(query = {}, graph) {
  const { stateCode = '', district = '', department = '' } = query;
  const normState = stateCode.trim().toUpperCase();
  const normDistrict = district.trim().toLowerCase();
  const normDept = department.trim().toLowerCase();

  const matchedJurisdictions = (graph.jurisdictions || []).filter((jur) => {
    if (normState && jur.stateCode.toUpperCase() !== normState) return false;
    if (normDistrict && !String(jur.district || '').toLowerCase().includes(normDistrict)) {
      return false;
    }
    return true;
  });

  if (matchedJurisdictions.length === 0) {
    return {
      status: 'boundary_not_indexed',
      matchedJurisdictions: [],
      matchedChains: [],
      excludedOutOfBoundaryCount: (graph.chains || []).length,
      message:
        'No indexed retention jurisdiction matches this state/district combination. Cross-jurisdiction schedules are intentionally withheld to avoid applying another state or body rule.',
    };
  }

  const matchedJurIds = new Set(matchedJurisdictions.map((j) => j.id));
  const matchedChains = (graph.chains || []).filter((chain) => {
    if (!chain.jurisdiction || !matchedJurIds.has(chain.jurisdiction.id)) return false;
    if (normDept && !chain.recordClass.department.toLowerCase().includes(normDept)) return false;
    return true;
  });

  return {
    status: matchedChains.length > 0 ? 'matched_within_boundary' : 'department_not_indexed',
    matchedJurisdictions,
    matchedChains,
    excludedOutOfBoundaryCount: (graph.chains || []).length - matchedChains.length,
    message:
      matchedChains.length > 0
        ? `Matched ${matchedChains.length} record class(es) strictly within ${matchedJurisdictions.map((j) => j.jurisdictionKey).join(', ')}.`
        : 'Jurisdiction found, but no record classes match the specified department.',
  };
}

/**
 * Build chronological lifecycle events (order issue, schedule versions,
 * proposed notices, stays, completed disposals, and archival transfer trigger).
 */
export function buildDisposalTimeline(chain) {
  if (!chain) return [];
  const events = [];

  chain.authorityOrders.forEach((order) => {
    events.push({
      id: `tl-ord-${order.id}`,
      date: order.effectiveFrom,
      kind: 'Authority Order Effective',
      label: `${order.orderNumber} — ${order.title}`,
      sourceUrl: order.provenance?.sourceUrl,
      lastVerifiedDate: order.provenance?.lastVerifiedDate,
      dataLayer: DATA_LAYERS.OFFICIAL,
    });
  });

  (chain.schedule?.versionHistory || []).forEach((snap, idx) => {
    events.push({
      id: `tl-ver-${idx}-${snap.provenance?.documentVersion}`,
      date: snap.effectiveFrom || snap.provenance?.publishedAt,
      kind: `Superseded Schedule v${snap.provenance?.documentVersion}`,
      label: `Retention: ${snap.retentionYears} (${snap.disposalAction}) — superseded by v${snap.supersededBy}`,
      sourceUrl: snap.provenance?.sourceUrl,
      lastVerifiedDate: snap.provenance?.lastVerifiedDate,
      dataLayer: DATA_LAYERS.OFFICIAL,
    });
  });

  if (chain.schedule) {
    events.push({
      id: `tl-sched-${chain.schedule.id}`,
      date: chain.schedule.effectiveFrom,
      kind: `Active Schedule v${chain.schedule.provenance?.documentVersion}`,
      label: `${chain.schedule.title} (${
        chain.schedule.retentionYears === 'permanent'
          ? 'Permanent'
          : `${chain.schedule.retentionYears} yrs`
      })`,
      sourceUrl: chain.schedule.provenance?.sourceUrl,
      lastVerifiedDate: chain.schedule.provenance?.lastVerifiedDate,
      dataLayer: DATA_LAYERS.OFFICIAL,
    });
  }

  chain.notices.forEach((notice) => {
    events.push({
      id: `tl-notice-${notice.id}`,
      date: notice.completedDate || notice.provenance?.publishedAt,
      kind:
        notice.disposalStage === 'completed'
          ? 'Completed Disposal Certificate'
          : notice.disposalStage === 'proposed'
            ? 'Proposed Destruction Notice'
            : 'Disposal Stay Notice',
      label: `${notice.noticeNumber} — ${notice.title}`,
      sourceUrl: notice.provenance?.sourceUrl,
      lastVerifiedDate: notice.provenance?.lastVerifiedDate,
      dataLayer: DATA_LAYERS.OFFICIAL,
    });
  });

  if (chain.archivalRule) {
    events.push({
      id: `tl-archival-${chain.archivalRule.id}`,
      date: chain.archivalRule.provenance?.publishedAt,
      kind: 'Archival Transfer Rule',
      label: `${chain.archivalRule.title} (${chain.archivalRule.transferTriggerYears ?? 'Appraisal'} yrs)`,
      sourceUrl: chain.archivalRule.provenance?.sourceUrl,
      lastVerifiedDate: chain.archivalRule.provenance?.lastVerifiedDate,
      dataLayer: DATA_LAYERS.OFFICIAL,
    });
  }

  return events.sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
}

/**
 * Compute version history diffs for a versioned schedule or document.
 */
export function buildScheduleVersionComparisons(schedule) {
  if (!schedule || !Array.isArray(schedule.versionHistory) || schedule.versionHistory.length === 0) {
    return [];
  }
  const snapshots = [...schedule.versionHistory, schedule];
  const diffs = [];
  for (let i = 1; i < snapshots.length; i += 1) {
    const prev = snapshots[i - 1];
    const curr = snapshots[i];
    diffs.push({
      fromVersion: prev.provenance?.documentVersion || 'prior',
      toVersion: curr.provenance?.documentVersion || 'current',
      effectiveFrom: curr.effectiveFrom || curr.provenance?.publishedAt || '',
      changes: diffRecordVersions(prev, curr),
    });
  }
  return diffs;
}
