/**
 * @file traceabilityEngine.js
 * @description Builds the school-level public record traceability graph connecting
 * sanctioned works, procurement notices, contractor disclosures, progress certificates,
 * and completion records; isolates derived values & labelled estimates from official records;
 * enforces jurisdiction boundaries; and provides search, filters, low-bandwidth digests,
 * and formula-safe exports (#5601).
 */

import {
  CATALOG_REFERENCE_DATE,
  COMPLETION_TYPE_LABELS,
  DATA_LAYERS,
  HEALTH_STATES,
  OUT_OF_SCOPE_NOTICE,
  PROCUREMENT_STATUS_LABELS,
  WORK_CATEGORY_LABELS,
  WORK_STATUS_LABELS,
  assertNoForbiddenDecisionClaims,
  checkJurisdictionBoundary,
} from './schemas.js';
import {
  assessRecordHealth,
  buildEditorialReviewQueue,
  detectDatasetConflicts,
  diffRecordVersions,
  runSourceHealthChecks,
} from './ingestion.js';
import { ROLES, buildSafeExportBundle, csvSafeCell } from './privacy.js';

export function formatInrAmount(amount) {
  if (typeof amount !== 'number' || Number.isNaN(amount)) return 'Not reported';
  return `INR ${amount.toLocaleString('en-IN')}`;
}

function buildCitation(record, labelFallback = 'Official Disclosure') {
  if (!record || !record.provenance) {
    return {
      recordId: record?.id || 'missing',
      referenceNumber: 'UNLINKED',
      sourceName: labelFallback,
      sourceUrl: '',
      publishedAt: '',
      effectiveDate: '',
      lastVerifiedDate: '',
      documentVersion: '',
      retrievalStatus: 'unavailable',
      contentHash: '',
    };
  }
  return {
    recordId: record.id,
    referenceNumber:
      record.provenance.referenceNumber ||
      record.sanctionOrderNumber ||
      record.tenderReferenceNumber ||
      record.workOrderNumber ||
      record.certificateNumber ||
      record.completionCertificateNumber ||
      record.id,
    sourceName: record.provenance.sourceName || labelFallback,
    sourceUrl: record.provenance.sourceUrl || '',
    publishedAt: record.provenance.publishedAt || '',
    effectiveDate: record.effectiveFrom || record.effectiveDate || record.sanctionDate || '',
    lastVerifiedDate: record.provenance.lastVerifiedDate || '',
    documentVersion: record.provenance.documentVersion || '1.0.0',
    retrievalStatus: record.provenance.retrievalStatus || 'verified',
    availabilityNote: record.provenance.availabilityNote || '',
    contentHash: record.provenance.contentHash || '',
  };
}

/**
 * Computes strictly separated derived financial deltas, graph completeness, and labelled estimates.
 * Withholds derived estimates whenever official records are conflicting or unavailable.
 */
function computeDerivedBudgetAndProgress({
  primaryWork,
  contractorDisclosures,
  progressCertificates,
  completionRecords,
  hasConflict,
  hasUnavailable,
}) {
  const latestProgress = [...progressCertificates].sort((a, b) =>
    String(a.inspectionDate || '').localeCompare(String(b.inspectionDate || '')),
  ).at(-1) || null;
  const primaryCompletion = completionRecords[0] || null;
  const primaryContractor = contractorDisclosures[0] || null;

  const sanctioned = primaryWork?.sanctionedAmountInr ?? null;
  const released = primaryWork?.releasedAmountInr ?? null;
  const utilized = primaryWork?.utilizedAmountInr ?? null;

  const stagesLinked = {
    sanctionedWork: Boolean(primaryWork),
    procurementNotice: false, // filled by caller with procurement count
    contractorDisclosure: Boolean(primaryContractor),
    progressCertificate: progressCertificates.length > 0,
    completionRecord:
      Boolean(primaryCompletion) &&
      primaryCompletion.completionType !== 'not_issued' &&
      primaryCompletion.provenance?.retrievalStatus !== 'unavailable',
  };

  let unspentReleasedBalanceInr = null;
  let pendingSanctionReleaseInr = null;
  let estimateStatus = 'computed';
  let withheldReason = '';

  if (hasConflict) {
    estimateStatus = 'withheld_conflict';
    withheldReason =
      'Derived balance estimates withheld because active official disclosures report conflicting sanctioned or completion figures.';
  } else if (hasUnavailable) {
    estimateStatus = 'withheld_unavailable';
    withheldReason =
      'Derived completion balance withheld while a linked official disclosure endpoint is unavailable.';
  } else {
    if (typeof released === 'number' && typeof utilized === 'number') {
      unspentReleasedBalanceInr = Math.max(0, released - utilized);
    }
    if (typeof sanctioned === 'number' && typeof released === 'number') {
      pendingSanctionReleaseInr = Math.max(0, sanctioned - released);
    }
  }

  const missingCompletionNeutralNote =
    !primaryCompletion || primaryCompletion.completionType === 'not_issued'
      ? 'No final completion certificate is linked yet. Ongoing work or pending portal upload is not proof of irregularity or contractor default.'
      : null;

  return {
    dataLayer: DATA_LAYERS.DERIVED,
    isOfficialFact: false,
    latestMeasuredProgressPct: latestProgress?.physicalProgressPct ?? null,
    latestCertifiedBillInr: latestProgress?.certifiedBillAmountInr ?? null,
    unspentReleasedBalanceInr,
    pendingSanctionReleaseInr,
    estimatedUnitRateCostInr:
      hasConflict || hasUnavailable ? null : (primaryWork?.estimatedUnitRateCostInr ?? null),
    unitRateEstimateBasis: primaryWork?.unitRateBasis || '',
    isEstimate: true,
    estimateStatus,
    withheldReason,
    missingCompletionNeutralNote,
    timingLagDisclosure:
      'Differences between sanctioned, released, and certified bill amounts reflect tranche timing or pending measurement books—never proof of irregularity.',
    stagesLinked,
  };
}

/**
 * Builds the full school-level traceability graph snapshot across all normalized entities.
 */
export function buildPortalSnapshot(
  dataset,
  {
    referenceDate = dataset.referenceDate || CATALOG_REFERENCE_DATE,
    communitySubmissions = null,
    reviewOverrides = [],
  } = {},
) {
  assertNoForbiddenDecisionClaims(dataset, 'SchoolTraceabilityDataset');

  const mergedDataset = {
    ...dataset,
    communitySubmissions: communitySubmissions || dataset.communitySubmissions || [],
  };

  const authorityById = new Map((mergedDataset.authorities || []).map((a) => [a.id, a]));
  const jurisdictionById = new Map((mergedDataset.jurisdictions || []).map((j) => [j.id, j]));
  const healthReport = runSourceHealthChecks(mergedDataset, { referenceDate });
  const healthById = new Map(healthReport.checks.map((c) => [c.recordId, c]));
  const conflicts = healthReport.conflicts;

  const schoolGraphs = (mergedDataset.schools || []).map((school) => {
    const jurisdiction = jurisdictionById.get(school.jurisdictionId) || null;
    const authority = authorityById.get(school.authorityId) || null;
    const works = (mergedDataset.sanctionedWorks || []).filter((w) => w.schoolId === school.id);
    const procurements = (mergedDataset.procurementNotices || []).filter(
      (p) => p.schoolId === school.id,
    );
    const contractors = (mergedDataset.contractorDisclosures || []).filter(
      (c) => c.schoolId === school.id,
    );
    const progressCerts = (mergedDataset.progressCertificates || []).filter(
      (p) => p.schoolId === school.id,
    );
    const completionRecords = (mergedDataset.completionRecords || []).filter(
      (c) => c.schoolId === school.id,
    );

    const schoolConflicts = conflicts.filter((c) => c.schoolId === school.id);
    const hasConflict = schoolConflicts.length > 0;

    const allSchoolRecords = [
      school,
      ...works,
      ...procurements,
      ...contractors,
      ...progressCerts,
      ...completionRecords,
    ];
    const recordHealthList = allSchoolRecords.map(
      (rec) =>
        healthById.get(rec.id) ||
        assessRecordHealth(rec, { referenceDate, isConflicting: hasConflict }),
    );
    const hasUnavailable = recordHealthList.some(
      (h) => h.healthState === HEALTH_STATES.UNAVAILABLE,
    );
    const hasStale = recordHealthList.some((h) => h.healthState === HEALTH_STATES.STALE);
    const hasMissingProv = recordHealthList.some(
      (h) => h.healthState === HEALTH_STATES.MISSING_PROVENANCE,
    );

    let overallHealth = HEALTH_STATES.HEALTHY;
    if (hasMissingProv) overallHealth = HEALTH_STATES.MISSING_PROVENANCE;
    else if (hasConflict) overallHealth = HEALTH_STATES.CONFLICTING;
    else if (hasUnavailable) overallHealth = HEALTH_STATES.UNAVAILABLE;
    else if (hasStale) overallHealth = HEALTH_STATES.STALE;
    else if (recordHealthList.some((h) => h.healthState === HEALTH_STATES.REVIEW_DUE_SOON)) {
      overallHealth = HEALTH_STATES.REVIEW_DUE_SOON;
    }

    // Jurisdiction boundary validation across school, primary authority, and linked records
    const boundaryChecks = works.map((w) => {
      const workAuth = authorityById.get(w.authorityId) || authority;
      const workJur = jurisdictionById.get(w.jurisdictionId) || jurisdiction;
      return checkJurisdictionBoundary({
        schoolJurisdiction: jurisdiction,
        authority: workAuth,
        targetJurisdiction: workJur,
        authorizedCrossDistrictTransfer: Boolean(w.authorizedCrossDistrictTransfer),
      });
    });
    const jurisdictionBoundary = boundaryChecks.every((b) => b.withinBoundary)
      ? checkJurisdictionBoundary({ schoolJurisdiction: jurisdiction, authority })
      : boundaryChecks.find((b) => !b.withinBoundary);

    // Explicit Graph Nodes & Directed Traceability Edges
    const nodes = [
      {
        nodeId: school.id,
        entityType: 'school',
        label: school.schoolName,
        subLabel: `UDISE+ ${school.udiseCode}`,
        dataLayer: DATA_LAYERS.OFFICIAL,
        citation: buildCitation(school),
      },
      ...works.map((w) => ({
        nodeId: w.id,
        entityType: 'sanctioned_work',
        label: `${w.sanctionOrderNumber} (${formatInrAmount(w.sanctionedAmountInr)})`,
        subLabel: WORK_STATUS_LABELS[w.workStatus] || w.workStatus,
        dataLayer: DATA_LAYERS.OFFICIAL,
        citation: buildCitation(w),
      })),
      ...procurements.map((p) => ({
        nodeId: p.id,
        entityType: 'procurement_notice',
        label: `${p.tenderReferenceNumber}`,
        subLabel: PROCUREMENT_STATUS_LABELS[p.procurementStatus] || p.procurementStatus,
        dataLayer: DATA_LAYERS.OFFICIAL,
        citation: buildCitation(p),
      })),
      ...contractors.map((c) => ({
        nodeId: c.id,
        entityType: 'contractor_disclosure',
        label: c.contractorLegalEntityName,
        subLabel: `Work Order ${c.workOrderNumber}`,
        dataLayer: DATA_LAYERS.OFFICIAL,
        citation: buildCitation(c),
      })),
      ...progressCerts.map((p) => ({
        nodeId: p.id,
        entityType: 'progress_certificate',
        label: `${p.certificateNumber} (${p.physicalProgressPct ?? 'N/A'}%)`,
        subLabel: p.milestoneStage,
        dataLayer: DATA_LAYERS.OFFICIAL,
        citation: buildCitation(p),
      })),
      ...completionRecords.map((c) => ({
        nodeId: c.id,
        entityType: 'completion_record',
        label: c.completionCertificateNumber,
        subLabel: COMPLETION_TYPE_LABELS[c.completionType] || c.completionType,
        dataLayer: DATA_LAYERS.OFFICIAL,
        citation: buildCitation(c),
      })),
    ];

    const edges = [];
    for (const w of works) {
      edges.push({
        edgeId: `edge-${school.id}-${w.id}`,
        sourceId: school.id,
        targetId: w.id,
        relation: 'SANCTIONED_FOR_SCHOOL',
        dataLayer: DATA_LAYERS.DERIVED,
      });
    }
    for (const p of procurements) {
      edges.push({
        edgeId: `edge-${p.sanctionedWorkId}-${p.id}`,
        sourceId: p.sanctionedWorkId,
        targetId: p.id,
        relation: 'TENDERED_UNDER',
        dataLayer: DATA_LAYERS.DERIVED,
      });
    }
    for (const c of contractors) {
      edges.push({
        edgeId: `edge-${c.procurementNoticeId}-${c.id}`,
        sourceId: c.procurementNoticeId || c.sanctionedWorkId,
        targetId: c.id,
        relation: 'AWARDED_TO_CONTRACTOR',
        dataLayer: DATA_LAYERS.DERIVED,
      });
    }
    for (const pr of progressCerts) {
      edges.push({
        edgeId: `edge-${pr.contractorDisclosureId}-${pr.id}`,
        sourceId: pr.contractorDisclosureId || pr.sanctionedWorkId,
        targetId: pr.id,
        relation: 'MEASURED_BY_PROGRESS',
        dataLayer: DATA_LAYERS.DERIVED,
      });
    }
    for (const comp of completionRecords) {
      const parentId =
        comp.linkedProgressCertificateIds?.[0] || comp.contractorDisclosureId || comp.sanctionedWorkId;
      edges.push({
        edgeId: `edge-${parentId}-${comp.id}`,
        sourceId: parentId,
        targetId: comp.id,
        relation: 'COMPLETED_BY_RECORD',
        dataLayer: DATA_LAYERS.DERIVED,
      });
    }

    const primaryWork = works[0] || null;
    const derived = computeDerivedBudgetAndProgress({
      primaryWork,
      contractorDisclosures: contractors,
      progressCertificates: progressCerts,
      completionRecords,
      hasConflict,
      hasUnavailable,
    });
    derived.stagesLinked.procurementNotice = procurements.length > 0;

    const linkedStageCount = Object.values(derived.stagesLinked).filter(Boolean).length;
    derived.linkedStageCount = linkedStageCount;
    derived.totalStages = 5;

    // Immutable version history diffs across all school records
    const versionHistory = [];
    for (const rec of allSchoolRecords) {
      const archived = rec.archivedHistory || [];
      for (const prior of archived) {
        versionHistory.push({
          logicalSeriesId: rec.logicalSeriesId || rec.id,
          entityType: rec.entityType,
          priorId: prior.id,
          priorVersion: prior.provenance?.documentVersion || '1.0.0',
          priorEffectiveFrom: prior.effectiveFrom || prior.sanctionDate || '',
          priorEffectiveTo: prior.effectiveTo || '',
          currentId: rec.id,
          currentVersion: rec.provenance?.documentVersion || '1.0.0',
          currentEffectiveFrom: rec.effectiveFrom || rec.sanctionDate || '',
          diffs: diffRecordVersions(prior, rec),
          priorCitation: buildCitation(prior),
          currentCitation: buildCitation(rec),
        });
      }
    }

    // Material claims registry so every displayed rupee & progress claim has verifiable source + date
    const materialClaims = [];
    for (const w of works) {
      materialClaims.push({
        claimId: `claim-sanction-${w.id}`,
        claimType: 'Sanctioned Budget',
        valueDisplay: formatInrAmount(w.sanctionedAmountInr),
        isEstimate: false,
        dataLayer: DATA_LAYERS.OFFICIAL,
        citation: buildCitation(w),
      });
      materialClaims.push({
        claimId: `claim-released-${w.id}`,
        claimType: 'Funds Released',
        valueDisplay: formatInrAmount(w.releasedAmountInr),
        isEstimate: false,
        dataLayer: DATA_LAYERS.OFFICIAL,
        citation: buildCitation(w),
      });
      if (w.estimatedUnitRateCostInr !== null && w.estimatedUnitRateCostInr !== undefined) {
        materialClaims.push({
          claimId: `claim-estimate-${w.id}`,
          claimType: 'Derived Schedule Rate Benchmark [ESTIMATE]',
          valueDisplay:
            hasConflict || hasUnavailable
              ? 'Withheld (Conflict / Source Unavailable)'
              : formatInrAmount(w.estimatedUnitRateCostInr),
          isEstimate: true,
          estimateBasis: w.unitRateBasis || 'Schedule rate derivation',
          dataLayer: DATA_LAYERS.DERIVED,
          citation: buildCitation(w),
        });
      }
    }
    for (const p of procurements) {
      materialClaims.push({
        claimId: `claim-award-${p.id}`,
        claimType: 'Awarded Tender Contract Value',
        valueDisplay: formatInrAmount(p.awardedContractValueInr),
        isEstimate: false,
        dataLayer: DATA_LAYERS.OFFICIAL,
        citation: buildCitation(p),
      });
    }
    for (const pr of progressCerts) {
      materialClaims.push({
        claimId: `claim-progress-${pr.id}`,
        claimType: `Physical Progress (${pr.certificateNumber})`,
        valueDisplay:
          typeof pr.physicalProgressPct === 'number'
            ? `${pr.physicalProgressPct}% (${formatInrAmount(pr.certifiedBillAmountInr)})`
            : 'Not reported',
        isEstimate: Boolean(pr.isEstimatedProgress),
        dataLayer: DATA_LAYERS.OFFICIAL,
        citation: buildCitation(pr),
      });
    }
    for (const comp of completionRecords) {
      materialClaims.push({
        claimId: `claim-completion-${comp.id}`,
        claimType: 'Completion & Final Expenditure',
        valueDisplay: `${COMPLETION_TYPE_LABELS[comp.completionType] || comp.completionType} (${formatInrAmount(comp.finalCertifiedExpenditureInr)})`,
        isEstimate: false,
        dataLayer: DATA_LAYERS.OFFICIAL,
        citation: buildCitation(comp),
      });
    }
    if (derived.unspentReleasedBalanceInr !== null) {
      materialClaims.push({
        claimId: `claim-derived-unspent-${school.id}`,
        claimType: 'Derived Unspent Released Balance [ESTIMATE]',
        valueDisplay: formatInrAmount(derived.unspentReleasedBalanceInr),
        isEstimate: true,
        estimateBasis: 'Calculated locally as Released Amount minus Utilized Expenditure.',
        dataLayer: DATA_LAYERS.DERIVED,
        citation: buildCitation(primaryWork),
      });
    }

    const schoolCommunityNotes = (mergedDataset.communitySubmissions || []).filter(
      (sub) => sub.schoolId === school.id,
    );

    return {
      school,
      authority,
      jurisdiction,
      works,
      primaryWork,
      procurements,
      contractors,
      progressCerts,
      completionRecords,
      nodes,
      edges,
      derived,
      versionHistory,
      materialClaims,
      schoolConflicts,
      overallHealth,
      recordHealthList,
      jurisdictionBoundary,
      communityNotes: schoolCommunityNotes,
    };
  });

  const reviewQueue = buildEditorialReviewQueue(mergedDataset, {
    referenceDate,
    existingOverrides: reviewOverrides,
  });

  return {
    schemaVersion: mergedDataset.schemaVersion,
    referenceDate,
    outOfScopeNotice: OUT_OF_SCOPE_NOTICE,
    schoolGraphs,
    healthReport,
    conflicts,
    reviewQueue,
    communitySubmissions: mergedDataset.communitySubmissions,
  };
}

export function filterSchoolGraphs(
  schoolGraphs = [],
  {
    query = '',
    stateCode = 'all',
    district = 'all',
    workCategory = 'all',
    financialYear = 'all',
    healthState = 'all',
    chainFilter = 'all',
  } = {},
) {
  const q = String(query || '').trim().toLowerCase();
  return schoolGraphs.filter((g) => {
    if (stateCode !== 'all' && g.jurisdiction?.stateCode !== stateCode) return false;
    if (district !== 'all' && g.jurisdiction?.district !== district) return false;
    if (
      workCategory !== 'all' &&
      !g.works.some((w) => w.workCategory === workCategory)
    ) {
      return false;
    }
    if (
      financialYear !== 'all' &&
      !g.works.some((w) => w.financialYear === financialYear)
    ) {
      return false;
    }
    if (healthState !== 'all' && g.overallHealth !== healthState) return false;
    if (chainFilter === 'complete' && g.derived.linkedStageCount < 5) return false;
    if (chainFilter === 'incomplete' && g.derived.linkedStageCount === 5) return false;

    if (q) {
      const searchable = [
        g.school.schoolName,
        g.school.udiseCode,
        ...(g.school.alternateNames || []),
        g.jurisdiction?.district,
        g.jurisdiction?.stateName,
        ...g.works.map((w) => `${w.workTitle} ${w.sanctionOrderNumber} ${w.schemeName}`),
        ...g.procurements.map((p) => p.tenderReferenceNumber),
        ...g.contractors.map((c) => `${c.contractorLegalEntityName} ${c.workOrderNumber}`),
        ...g.progressCerts.map((p) => `${p.certificateNumber} ${p.milestoneStage}`),
        ...g.completionRecords.map((c) => c.completionCertificateNumber),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!searchable.includes(q)) return false;
    }
    return true;
  });
}

export function buildLowBandwidthSchoolBrief(graph) {
  if (!graph) return '';
  const w = graph.primaryWork;
  const p = graph.procurements[0];
  const c = graph.contractors[0];
  const pr = graph.progressCerts.at(-1);
  const comp = graph.completionRecords[0];
  const lines = [
    `SCHOOL: ${graph.school.schoolName} (UDISE+ ${graph.school.udiseCode})`,
    `JURISDICTION: ${graph.jurisdiction?.stateName || ''} / ${graph.jurisdiction?.district || ''} / ${graph.jurisdiction?.blockOrWard || ''}`,
    `SOURCE HEALTH: ${graph.overallHealth.toUpperCase()} | CHAIN LINKED: ${graph.derived.linkedStageCount}/${graph.derived.totalStages} stages`,
    w
      ? `1. SANCTION [Official]: ${w.sanctionOrderNumber} | ${WORK_CATEGORY_LABELS[w.workCategory] || w.workCategory} | Sanctioned ${formatInrAmount(w.sanctionedAmountInr)} | Released ${formatInrAmount(w.releasedAmountInr)} | Verified ${w.provenance?.lastVerifiedDate} | ${w.provenance?.sourceUrl}`
      : '1. SANCTION: Not linked',
    p
      ? `2. PROCUREMENT [Official]: Tender ${p.tenderReferenceNumber} | Awarded ${formatInrAmount(p.awardedContractValueInr)} | Verified ${p.provenance?.lastVerifiedDate} | ${p.provenance?.sourceUrl}`
      : '2. PROCUREMENT: Not linked',
    c
      ? `3. CONTRACTOR [Official]: ${c.contractorLegalEntityName} | Work Order ${c.workOrderNumber} | DLP ${c.defectLiabilityPeriodMonths}m | Verified ${c.provenance?.lastVerifiedDate}`
      : '3. CONTRACTOR: Not linked',
    pr
      ? `4. PROGRESS [Official]: ${pr.certificateNumber} | ${pr.physicalProgressPct ?? 'N/A'}% | Bill ${formatInrAmount(pr.certifiedBillAmountInr)} | Verified ${pr.provenance?.lastVerifiedDate}`
      : '4. PROGRESS: No measurement certificate linked',
    comp
      ? `5. COMPLETION [Official]: ${comp.completionCertificateNumber} | ${COMPLETION_TYPE_LABELS[comp.completionType] || comp.completionType} | Verified ${comp.provenance?.lastVerifiedDate}`
      : '5. COMPLETION: Not linked',
    graph.derived.estimateStatus === 'computed'
      ? `DERIVED ESTIMATE [Estimate - Not Official]: Unspent Released Balance = ${formatInrAmount(graph.derived.unspentReleasedBalanceInr)}`
      : `DERIVED ESTIMATE: ${graph.derived.withheldReason}`,
  ];
  if (graph.schoolConflicts.length > 0) {
    lines.push(`CONFLICT ALERT: ${graph.schoolConflicts.map((cf) => cf.summary).join(' ')}`);
  }
  lines.push(`NOTE: ${OUT_OF_SCOPE_NOTICE}`);
  return lines.join('\n');
}

export function exportPortalCsv(graphs = []) {
  const headers = [
    'school_id',
    'udise_code',
    'school_name',
    'state',
    'district',
    'sanction_order',
    'sanctioned_inr',
    'released_inr',
    'tender_ref',
    'contractor_entity',
    'latest_progress_pct',
    'completion_status',
    'source_health',
    'last_verified_date',
    'official_source_url',
    'data_layer_note',
  ];
  const rows = [headers.map(csvSafeCell).join(',')];
  for (const g of graphs) {
    const w = g.primaryWork;
    const p = g.procurements[0];
    const c = g.contractors[0];
    const pr = g.progressCerts.at(-1);
    const comp = g.completionRecords[0];
    const row = [
      g.school.id,
      g.school.udiseCode,
      g.school.schoolName,
      g.jurisdiction?.stateName || '',
      g.jurisdiction?.district || '',
      w?.sanctionOrderNumber || 'UNLINKED',
      w?.sanctionedAmountInr ?? '',
      w?.releasedAmountInr ?? '',
      p?.tenderReferenceNumber || 'UNLINKED',
      c?.contractorLegalEntityName || 'UNLINKED',
      pr?.physicalProgressPct ?? '',
      comp ? (COMPLETION_TYPE_LABELS[comp.completionType] || comp.completionType) : 'Not Linked',
      g.overallHealth,
      w?.provenance?.lastVerifiedDate || '',
      w?.provenance?.sourceUrl || '',
      'Official records & derived stage count; excludes unverified community notes',
    ];
    rows.push(row.map(csvSafeCell).join(','));
  }
  return rows.join('\n');
}

export function exportPortalJson(snapshot, { includeCommunity = false, role = ROLES.PUBLIC_VIEWER } = {}) {
  const officialRecords = snapshot.schoolGraphs.flatMap((g) => [
    g.school,
    ...g.works,
    ...g.procurements,
    ...g.contractors,
    ...g.progressCerts,
    ...g.completionRecords,
  ]);
  const derivedSummary = snapshot.schoolGraphs.map((g) => ({
    schoolId: g.school.id,
    udiseCode: g.school.udiseCode,
    overallHealth: g.overallHealth,
    jurisdictionBoundary: g.jurisdictionBoundary,
    derived: g.derived,
  }));
  const bundle = buildSafeExportBundle({
    officialRecords,
    derivedSummary,
    communitySubmissions: snapshot.communitySubmissions,
    includeCommunity,
    role,
  });
  return JSON.stringify(bundle, null, 2);
}

export { buildEditorialReviewQueue, detectDatasetConflicts };
