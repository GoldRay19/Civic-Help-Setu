/**
 * Explorer Graph Engine: joins normalized entities, computes derived DLP
 * windows cleanly separated from contract facts, enforces neutral missing-certificate
 * guarantees, checks jurisdiction boundaries, builds provenance-aware timelines,
 * and powers search, filtering, and low-bandwidth text briefs.
 */

import { buildHealthSummary, buildTraceabilityReport } from './ingestion.js';
import {
  COMPLETION_CERTIFICATE_LABELS,
  DATA_LAYERS,
  DLP_CONTRACT_STATUS_LABELS,
  HANDOVER_STATUS_LABELS,
  HEALTH_STATUSES,
  HEALTH_STATUS_LABELS,
  WORK_CATEGORY_LABELS,
  WORK_ORDER_STATUS_LABELS,
  checkJurisdictionBoundary,
  isValidIsoDateTime,
  parseTimestampMs,
} from './schemas.js';

const MS_PER_DAY = 86_400_000;

/**
 * Deterministically adds calendar months to an ISO YYYY-MM-DD date in UTC.
 * Used exclusively for derived DLP window estimates (never alters contract facts).
 */
export function addCalendarMonthsIso(isoDate, months) {
  if (!isoDate || !isValidIsoDateTime(isoDate)) return null;
  if (typeof months !== 'number' || Number.isNaN(months) || months < 0) return null;
  const [y, m, d] = String(isoDate).slice(0, 10).split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + months, d));
  // Clamp month overflow (e.g. Jan 31 + 1 month -> Feb 28/29)
  const targetMonth = (m - 1 + months) % 12;
  if (dt.getUTCMonth() !== targetMonth) {
    dt.setUTCDate(0);
  }
  return dt.toISOString().slice(0, 10);
}

/**
 * Computes derived DLP timeline metrics strictly separated from official contract facts.
 * - Never invents a completion date or DLP duration if absent or unavailable.
 * - Marks conflicting DLP clauses as unresolved rather than picking a winner.
 * - Treats missing completion certificates neutrally (never proof of irregularity).
 */
export function computeDerivedTimelineAndDlp({
  workOrder,
  certificates = [],
  dlpClauses = [],
  handovers = [],
  asOf = new Date().toISOString(),
}) {
  const activeCerts = certificates.filter(
    (c) => c.provenance?.retrievalStatus === 'verified' && !c.provenance?.supersededBy
  );
  const activeDlps = dlpClauses.filter(
    (d) => d.provenance?.retrievalStatus === 'verified' && !d.provenance?.supersededBy
  );

  const hasUnavailableCc = certificates.some(
    (c) => c.provenance?.retrievalStatus === 'unavailable' || c.provenance?.retrievalStatus === 'withdrawn'
  );
  const hasUnavailableDlp = dlpClauses.some(
    (d) => d.provenance?.retrievalStatus === 'unavailable' || d.provenance?.retrievalStatus === 'withdrawn'
  );

  const primaryCert =
    activeCerts.find((c) => c.certificateType === 'final') || activeCerts[0] || null;

  const missingInputs = [];
  if (!primaryCert || !primaryCert.effectiveCompletionDate) {
    missingInputs.push('effectiveCompletionDate');
  }
  if (activeDlps.length === 0 || activeDlps[0].dlpDurationMonths === null) {
    missingInputs.push('dlpDurationMonths');
  }

  // Detect conflicting durations or dates before computing
  const distinctDurations = new Set(
    activeDlps.map((d) => d.dlpDurationMonths).filter((v) => v !== null && v !== undefined)
  );
  const distinctCertDates = new Set(
    activeCerts.map((c) => c.effectiveCompletionDate).filter(Boolean)
  );

  let derivedDlpStartDate = null;
  let computedDlpEndDate = null;
  let daysRemainingInDlp = null;
  let derivedDlpState = 'not_computable';
  let derivationBasis = 'Derived calculation withheld until verified contract inputs are available.';

  if (distinctDurations.size > 1 || distinctCertDates.size > 1) {
    derivedDlpState = 'conflicting_inputs';
    derivationBasis =
      'Multiple active official records report conflicting DLP durations or completion dates; derived end date withheld.';
  } else if (hasUnavailableCc || hasUnavailableDlp) {
    derivedDlpState = 'source_unavailable';
    derivationBasis =
      'Official completion certificate or DLP clause is unavailable/withdrawn; derived dates are never inferred.';
  } else if (activeDlps.length > 0 && primaryCert?.effectiveCompletionDate) {
    const clause = activeDlps[0];
    derivedDlpStartDate =
      clause.contractualDlpStartDate || primaryCert.effectiveCompletionDate;
    computedDlpEndDate =
      clause.contractualDlpEndDate ||
      addCalendarMonthsIso(derivedDlpStartDate, clause.dlpDurationMonths);

    if (computedDlpEndDate) {
      const asOfMs = parseTimestampMs(asOf);
      const endMs = parseTimestampMs(computedDlpEndDate);
      if (!Number.isNaN(asOfMs) && !Number.isNaN(endMs)) {
        daysRemainingInDlp = Math.ceil((endMs - asOfMs) / MS_PER_DAY);
        derivedDlpState = daysRemainingInDlp >= 0 ? 'derived_active' : 'derived_elapsed';
      }
      derivationBasis = clause.contractualDlpEndDate
        ? `Matches contractual end date (${clause.contractualDlpEndDate}) in ${clause.clauseReference}.`
        : `Derived by adding ${clause.dlpDurationMonths} months (${clause.dlpStartBasis}) to completion date ${derivedDlpStartDate}. Not an official determination.`;
    }
  } else if (workOrder.completionCertificateStatus === 'not_issued') {
    derivedDlpState = 'awaiting_completion_certificate';
    derivationBasis =
      'Work order does not yet have an issued completion certificate; DLP window has not started.';
  }

  const missingCertificateNeutralNote =
    workOrder.completionCertificateStatus === 'not_issued' ||
    workOrder.completionCertificateStatus === 'unavailable'
      ? 'Missing or unlinked completion certificate is not proof of irregularity, delay, or contractor default. Check the linked authority portal for extensions, ongoing works, or pending uploads.'
      : null;

  const activeHandovers = handovers.filter(
    (h) => h.provenance?.retrievalStatus === 'verified' && !h.provenance?.supersededBy
  );
  const handoverGapNote =
    primaryCert && activeHandovers.length === 0
      ? 'Completion certificate is linked, but no official post-completion maintenance handover order is linked yet.'
      : derivedDlpState === 'derived_elapsed' &&
          workOrder.handoverStatus !== 'final_handover_completed'
        ? 'Derived DLP window has elapsed while permanent maintenance handover remains pending or unlinked.'
        : null;

  return {
    dataLayer: DATA_LAYERS.DERIVED,
    isOfficialFact: false,
    derivedDlpStartDate,
    computedDlpEndDate,
    daysRemainingInDlp,
    derivedDlpState,
    derivationBasis,
    missingInputs,
    missingCertificateNeutralNote,
    handoverGapNote,
  };
}

export function evaluateJurisdictionConsistency(node, authoritiesById, jurisdictionsById) {
  const authority = node.authority;
  const jurisdiction = node.jurisdiction;
  const workOrderBoundary = checkJurisdictionBoundary(authority, jurisdiction);

  const handoverBoundaries = (node.maintenanceHandovers || []).map((ho) => {
    const fromAuth = authoritiesById.get(ho.fromAuthorityId) || authority;
    const toAuth = authoritiesById.get(ho.toAuthorityId) || null;
    const toJur = jurisdictionsById.get(ho.toJurisdictionId) || jurisdiction;
    const check = checkJurisdictionBoundary(fromAuth, toJur, {
      allowCrossJurisdictionHandover: Boolean(ho.interAgencyTransferAuthorized),
      handoverToAuthority: toAuth,
    });
    return {
      handoverId: ho.id,
      handoverOrderNumber: ho.handoverOrderNumber,
      fromAuthorityName: fromAuth?.name || ho.fromAuthorityId,
      toAuthorityName: toAuth?.name || ho.toAuthorityId,
      ...check,
    };
  });

  const hasMismatch =
    !workOrderBoundary.withinBoundary || handoverBoundaries.some((b) => !b.withinBoundary);

  return {
    workOrderBoundary,
    handoverBoundaries,
    hasMismatch,
  };
}

/**
 * Builds the complete provenance-aware disclosure graph across all normalized entities.
 */
export function buildProjectDisclosureGraph(records = [], asOf = new Date().toISOString(), options = {}) {
  const healthSummary = buildHealthSummary(records, asOf, options);
  const traceability = buildTraceabilityReport(records);

  const authorities = new Map();
  const jurisdictions = new Map();
  const workOrders = [];
  const certsByWo = new Map();
  const inspectionsByWo = new Map();
  const dlpsByWo = new Map();
  const handoversByWo = new Map();
  const derivedByWo = new Map();

  const pushTo = (map, key, val) => {
    if (!key) return;
    const list = map.get(key) || [];
    list.push(val);
    map.set(key, list);
  };

  records.forEach((rec) => {
    if (rec.entityType === 'authority') authorities.set(rec.id, rec);
    if (rec.entityType === 'jurisdiction') jurisdictions.set(rec.id, rec);
    if (rec.entityType === 'work_order') workOrders.push(rec);
    if (rec.entityType === 'completion_certificate') pushTo(certsByWo, rec.workOrderId, rec);
    if (rec.entityType === 'inspection_record') pushTo(inspectionsByWo, rec.workOrderId, rec);
    if (rec.entityType === 'defect_liability_clause') pushTo(dlpsByWo, rec.workOrderId, rec);
    if (rec.entityType === 'maintenance_handover') pushTo(handoversByWo, rec.workOrderId, rec);
    if (rec.entityType === 'derived_assessment') pushTo(derivedByWo, rec.workOrderId, rec);
  });

  const conflictsByWo = new Map();
  healthSummary.conflicts.forEach((c) => pushTo(conflictsByWo, c.workOrderId, c));

  const sortLatest = (list) =>
    [...list].sort((a, b) =>
      String(b.provenance?.publishedAt || '').localeCompare(String(a.provenance?.publishedAt || ''))
    );

  const nodes = workOrders.map((workOrder) => {
    const authority = authorities.get(workOrder.authorityId) || null;
    const supervisingAuthority = authorities.get(workOrder.supervisingAuthorityId) || authority;
    const jurisdiction = jurisdictions.get(workOrder.jurisdictionId) || null;
    const completionCertificates = sortLatest(certsByWo.get(workOrder.id) || []);
    const inspectionRecords = sortLatest(inspectionsByWo.get(workOrder.id) || []);
    const defectLiabilityClauses = sortLatest(dlpsByWo.get(workOrder.id) || []);
    const maintenanceHandovers = sortLatest(handoversByWo.get(workOrder.id) || []);
    const derivedAssessments = sortLatest(derivedByWo.get(workOrder.id) || []);
    const conflicts = conflictsByWo.get(workOrder.id) || [];
    const health = healthSummary.healthById[workOrder.id] || {
      status: HEALTH_STATUSES.MISSING_PROVENANCE,
      reason: 'Source health unavailable.',
      ageDays: null,
    };

    // Determine effective node health considering linked unavailable/stale records
    const linkedRecords = [
      workOrder,
      ...completionCertificates,
      ...inspectionRecords,
      ...defectLiabilityClauses,
      ...maintenanceHandovers,
    ];
    const linkedStatuses = linkedRecords.map(
      (r) => healthSummary.healthById[r.id]?.status || HEALTH_STATUSES.CURRENT
    );
    let effectiveHealth = health;
    if (conflicts.length > 0) {
      effectiveHealth = {
        status: HEALTH_STATUSES.CONFLICTING,
        reason: `${conflicts.length} active official conflict(s) detected across linked records.`,
        ageDays: health.ageDays,
      };
    } else if (linkedStatuses.includes(HEALTH_STATUSES.UNAVAILABLE)) {
      effectiveHealth = {
        status: HEALTH_STATUSES.UNAVAILABLE,
        reason: 'One or more linked official records are unavailable or withdrawn; no data inferred.',
        ageDays: health.ageDays,
      };
    } else if (
      health.status === HEALTH_STATUSES.CURRENT &&
      linkedStatuses.includes(HEALTH_STATUSES.STALE)
    ) {
      effectiveHealth = {
        status: HEALTH_STATUSES.STALE,
        reason: 'One or more linked official disclosures exceed the 90-day verification window.',
        ageDays: health.ageDays,
      };
    }

    const derivedTimeline = computeDerivedTimelineAndDlp({
      workOrder,
      certificates: completionCertificates,
      dlpClauses: defectLiabilityClauses,
      handovers: maintenanceHandovers,
      asOf,
    });

    const nodeBase = {
      workOrder,
      authority,
      supervisingAuthority,
      jurisdiction,
      completionCertificates,
      inspectionRecords,
      defectLiabilityClauses,
      maintenanceHandovers,
      derivedAssessments,
      derivedTimeline,
      conflicts,
      health: effectiveHealth,
      allLinkedRecords: linkedRecords,
    };

    const jurisdictionCheck = evaluateJurisdictionConsistency(
      nodeBase,
      authorities,
      jurisdictions
    );

    return {
      ...nodeBase,
      jurisdictionCheck,
    };
  });

  const kpis = {
    totalWorkOrders: nodes.length,
    certifiedComplete: nodes.filter(
      (n) =>
        n.workOrder.completionCertificateStatus === 'final_issued' ||
        n.workOrder.completionCertificateStatus === 'provisional_issued'
    ).length,
    activeDlpContractual: nodes.filter(
      (n) => n.workOrder.dlpStatusContractFact === 'active_per_contract'
    ).length,
    missingOrPendingCc: nodes.filter(
      (n) =>
        n.workOrder.completionCertificateStatus === 'not_issued' ||
        n.workOrder.completionCertificateStatus === 'unavailable'
    ).length,
    conflictingProjects: nodes.filter((n) => n.health.status === HEALTH_STATUSES.CONFLICTING).length,
    staleProjects: nodes.filter((n) => n.health.status === HEALTH_STATUSES.STALE).length,
    unavailableProjects: nodes.filter((n) => n.health.status === HEALTH_STATUSES.UNAVAILABLE).length,
    boundaryIssues: nodes.filter((n) => n.jurisdictionCheck.hasMismatch).length,
  };

  return {
    nodes,
    authorities: Array.from(authorities.values()),
    jurisdictions: Array.from(jurisdictions.values()),
    healthSummary,
    traceability,
    kpis,
  };
}

/**
 * Builds a provenance-aware chronological project timeline linking work order,
 * inspections, completion certificates, DLP clauses, maintenance handovers,
 * derived calculations (flagged non-official), and archived revisions.
 */
export function buildProjectTimeline(node) {
  if (!node) return [];
  const events = [];
  const wo = node.workOrder;

  if (wo.awardEffectiveDate) {
    events.push({
      id: `tl-wo-award-${wo.id}`,
      date: wo.awardEffectiveDate,
      kind: 'work_order_award',
      label: 'Public Work Order Awarded',
      title: `${wo.workOrderNumber} (${wo.tenderReferenceId || 'Tender ref not disclosed'})`,
      summary: `Contracting authority: ${node.authority?.name || wo.authorityId}. Stipulated completion: ${wo.stipulatedCompletionDate || 'Not stated'}.`,
      dataLayer: wo.dataLayer,
      isOfficialFact: true,
      sourceName: wo.provenance?.sourceName || '',
      sourceUrl: wo.provenance?.sourceUrl || '',
      lastVerifiedDate: wo.provenance?.lastVerifiedDate || '',
      documentVersion: wo.provenance?.documentVersion || '',
      retrievalStatus: wo.provenance?.retrievalStatus || 'verified',
      checksum: wo.provenance?.checksum || '',
    });
  }

  node.defectLiabilityClauses.forEach((dlp) => {
    events.push({
      id: `tl-dlp-${dlp.id}`,
      date: dlp.provenance?.publishedAt || dlp.effectiveFrom || '',
      kind: 'defect_liability_clause',
      label: 'Defect Liability Clause Recorded',
      title: dlp.clauseReference,
      summary: `Contract DLP: ${dlp.dlpDurationMonths ?? 'Unavailable'} months (${dlp.dlpStartBasis}). ${dlp.maintenanceObligationSummary}`,
      dataLayer: dlp.dataLayer,
      isOfficialFact: true,
      sourceName: dlp.provenance?.sourceName || '',
      sourceUrl: dlp.provenance?.sourceUrl || '',
      lastVerifiedDate: dlp.provenance?.lastVerifiedDate || '',
      documentVersion: dlp.provenance?.documentVersion || '',
      retrievalStatus: dlp.provenance?.retrievalStatus || 'verified',
      checksum: dlp.provenance?.checksum || '',
    });
  });

  node.inspectionRecords.forEach((insp) => {
    events.push({
      id: `tl-insp-${insp.id}`,
      date: insp.inspectionDate || insp.provenance?.publishedAt || '',
      kind: 'inspection_record',
      label: `Inspection (${insp.inspectionStage.replace(/_/g, ' ')})`,
      title: `${insp.inspectionNumber} — ${insp.outcome.replace(/_/g, ' ')}`,
      summary: insp.observationsSummary,
      dataLayer: insp.dataLayer,
      isOfficialFact: true,
      sourceName: insp.provenance?.sourceName || '',
      sourceUrl: insp.provenance?.sourceUrl || '',
      lastVerifiedDate: insp.provenance?.lastVerifiedDate || '',
      documentVersion: insp.provenance?.documentVersion || '',
      retrievalStatus: insp.provenance?.retrievalStatus || 'verified',
      checksum: insp.provenance?.checksum || '',
    });
  });

  node.completionCertificates.forEach((cc) => {
    events.push({
      id: `tl-cc-${cc.id}`,
      date: cc.issuedDate || cc.effectiveCompletionDate || cc.provenance?.publishedAt || '',
      kind: 'completion_certificate',
      label: `Completion Certificate (${cc.certificateType})`,
      title: `${cc.certificateNumber} — Effective completion: ${cc.effectiveCompletionDate || 'Unavailable'}`,
      summary: cc.certifiedScopeNote,
      dataLayer: cc.dataLayer,
      isOfficialFact: true,
      sourceName: cc.provenance?.sourceName || '',
      sourceUrl: cc.provenance?.sourceUrl || '',
      lastVerifiedDate: cc.provenance?.lastVerifiedDate || '',
      documentVersion: cc.provenance?.documentVersion || '',
      retrievalStatus: cc.provenance?.retrievalStatus || 'verified',
      checksum: cc.provenance?.checksum || '',
    });
  });

  node.maintenanceHandovers.forEach((ho) => {
    events.push({
      id: `tl-ho-${ho.id}`,
      date: ho.handoverEffectiveDate || ho.provenance?.publishedAt || '',
      kind: 'maintenance_handover',
      label: `Maintenance Handover (${ho.handoverPhase.replace(/_/g, ' ')})`,
      title: `${ho.handoverOrderNumber} → ${ho.maintenanceWingTitle}`,
      summary: ho.outstandingSnagsNoted || 'Post-completion maintenance transfer order.',
      dataLayer: ho.dataLayer,
      isOfficialFact: true,
      sourceName: ho.provenance?.sourceName || '',
      sourceUrl: ho.provenance?.sourceUrl || '',
      lastVerifiedDate: ho.provenance?.lastVerifiedDate || '',
      documentVersion: ho.provenance?.documentVersion || '',
      retrievalStatus: ho.provenance?.retrievalStatus || 'verified',
      checksum: ho.provenance?.checksum || '',
    });
  });

  if (node.derivedTimeline?.computedDlpEndDate) {
    events.push({
      id: `tl-derived-dlp-${wo.id}`,
      date: node.derivedTimeline.computedDlpEndDate,
      kind: 'derived_dlp_window',
      label: 'Derived DLP End Estimate (Not Official Fact)',
      title: `Estimated DLP end: ${node.derivedTimeline.computedDlpEndDate}`,
      summary: node.derivedTimeline.derivationBasis,
      dataLayer: DATA_LAYERS.DERIVED,
      isOfficialFact: false,
      sourceName: 'Derived from linked official CC & DLP clause',
      sourceUrl: wo.provenance?.sourceUrl || '',
      lastVerifiedDate: wo.provenance?.lastVerifiedDate || '',
      documentVersion: wo.provenance?.documentVersion || '',
      retrievalStatus: 'verified',
      checksum: '',
    });
  }

  (wo.archivedHistory || []).forEach((rev, idx) => {
    events.push({
      id: `tl-arch-${wo.id}-${idx}`,
      date: rev.provenance?.publishedAt || rev.effectiveFrom || '',
      kind: 'archived_revision',
      label: 'Archived Record Revision (Immutable)',
      title: `Work order v${rev.provenance?.documentVersion || '0.0.0'} superseded`,
      summary: `Status was ${rev.workOrderStatus}, CC: ${rev.completionCertificateStatus}. Effective ${rev.effectiveFrom || 'n/a'} to ${rev.effectiveTo || 'superseded'}.`,
      dataLayer: rev.dataLayer,
      isOfficialFact: true,
      sourceName: rev.provenance?.sourceName || '',
      sourceUrl: rev.provenance?.sourceUrl || '',
      lastVerifiedDate: rev.provenance?.lastVerifiedDate || '',
      documentVersion: rev.provenance?.documentVersion || '',
      retrievalStatus: 'archived',
      checksum: rev.provenance?.checksum || '',
    });
  });

  return events.sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

export function getFilterOptions(graph) {
  const states = new Set();
  const districts = new Set();
  const authorities = new Map();
  const workCategories = new Set();
  const ccStatuses = new Set();
  const dlpStatuses = new Set();
  const handoverStatuses = new Set();
  const healthStatuses = new Set();

  graph.nodes.forEach((node) => {
    if (node.jurisdiction?.state) states.add(node.jurisdiction.state);
    if (node.jurisdiction?.district) districts.add(node.jurisdiction.district);
    if (node.authority) authorities.set(node.authority.id, node.authority.name);
    workCategories.add(node.workOrder.workCategory);
    ccStatuses.add(node.workOrder.completionCertificateStatus);
    dlpStatuses.add(node.workOrder.dlpStatusContractFact);
    handoverStatuses.add(node.workOrder.handoverStatus);
    healthStatuses.add(node.health.status);
  });

  return {
    states: Array.from(states).sort(),
    districts: Array.from(districts).sort(),
    authorities: Array.from(authorities.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    workCategories: Array.from(workCategories).sort(),
    ccStatuses: Array.from(ccStatuses).sort(),
    dlpStatuses: Array.from(dlpStatuses).sort(),
    handoverStatuses: Array.from(handoverStatuses).sort(),
    healthStatuses: Array.from(healthStatuses).sort(),
  };
}

export function filterWorkOrderNodes(nodes = [], filters = {}) {
  const query = typeof filters.query === 'string' ? filters.query.trim().toLowerCase() : '';
  const state = filters.state || 'all';
  const authorityId = filters.authorityId || 'all';
  const workCategory = filters.workCategory || 'all';
  const ccStatus = filters.ccStatus || 'all';
  const dlpStatus = filters.dlpStatus || 'all';
  const handoverStatus = filters.handoverStatus || 'all';
  const healthStatus = filters.healthStatus || 'all';

  return nodes.filter((node) => {
    if (state !== 'all' && node.jurisdiction?.state !== state) return false;
    if (authorityId !== 'all' && node.authority?.id !== authorityId) return false;
    if (workCategory !== 'all' && node.workOrder.workCategory !== workCategory) return false;
    if (ccStatus !== 'all' && node.workOrder.completionCertificateStatus !== ccStatus) return false;
    if (dlpStatus !== 'all' && node.workOrder.dlpStatusContractFact !== dlpStatus) return false;
    if (handoverStatus !== 'all' && node.workOrder.handoverStatus !== handoverStatus) return false;
    if (healthStatus !== 'all' && node.health.status !== healthStatus) return false;

    if (query) {
      const haystack = [
        node.workOrder.id,
        node.workOrder.workOrderNumber,
        node.workOrder.tenderReferenceId,
        node.workOrder.title,
        node.workOrder.contractorDisplayName,
        node.authority?.name,
        node.jurisdiction?.state,
        node.jurisdiction?.district,
        node.jurisdiction?.wardOrZone,
        node.jurisdiction?.corridorOrAssetArea,
        node.jurisdiction?.jurisdictionKey,
        ...node.completionCertificates.map((c) => `${c.certificateNumber} ${c.certifiedScopeNote}`),
        ...node.defectLiabilityClauses.map((d) => `${d.clauseReference} ${d.maintenanceObligationSummary}`),
        ...node.maintenanceHandovers.map((h) => `${h.handoverOrderNumber} ${h.maintenanceWingTitle}`),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    return true;
  });
}

/**
 * Generates an ultra-compact plain-text project brief for low-bandwidth views and downloads.
 */
export function buildLowBandwidthProjectBrief(node) {
  if (!node) return '';
  const wo = node.workOrder;
  const cc = node.completionCertificates[0];
  const dlp = node.defectLiabilityClauses[0];
  const ho = node.maintenanceHandovers[0];

  return [
    `WORK ORDER: ${wo.workOrderNumber} — ${wo.title}`,
    `AUTHORITY: ${node.authority?.name || wo.authorityId}`,
    `JURISDICTION: ${node.jurisdiction?.wardOrZone || ''}, ${node.jurisdiction?.district || ''}, ${node.jurisdiction?.state || ''} [${node.jurisdiction?.jurisdictionKey || ''}]`,
    `CATEGORY: ${WORK_CATEGORY_LABELS[wo.workCategory] || wo.workCategory}`,
    `WORK ORDER STATUS (OFFICIAL): ${WORK_ORDER_STATUS_LABELS[wo.workOrderStatus] || wo.workOrderStatus}`,
    `COMPLETION CERTIFICATE (OFFICIAL): ${COMPLETION_CERTIFICATE_LABELS[wo.completionCertificateStatus] || wo.completionCertificateStatus}${cc ? ` | ${cc.certificateNumber} (${cc.effectiveCompletionDate || 'date unavailable'})` : ''}`,
    `DLP CONTRACT FACT (OFFICIAL): ${DLP_CONTRACT_STATUS_LABELS[wo.dlpStatusContractFact] || wo.dlpStatusContractFact}${dlp ? ` | ${dlp.dlpDurationMonths ?? 'unspecified'} months (${dlp.clauseReference})` : ''}`,
    `DERIVED DLP ESTIMATE (NON-OFFICIAL): ${node.derivedTimeline?.computedDlpEndDate || 'Not computed'} — ${node.derivedTimeline?.derivationBasis || ''}`,
    `HANDOVER STATUS (OFFICIAL): ${HANDOVER_STATUS_LABELS[wo.handoverStatus] || wo.handoverStatus}${ho ? ` | ${ho.handoverOrderNumber} -> ${ho.maintenanceWingTitle}` : ''}`,
    `SOURCE HEALTH: ${HEALTH_STATUS_LABELS[node.health?.status] || node.health?.status} (${node.health?.reason || ''})`,
    `LAST VERIFIED: ${wo.provenance?.lastVerifiedDate || 'Not recorded'} | SOURCE: ${wo.provenance?.sourceUrl || 'Unavailable'}`,
    'DISCLAIMER: Reference disclosure only; no legal determination, irregularity verdict, or official endorsement.',
  ].join('\n');
}
