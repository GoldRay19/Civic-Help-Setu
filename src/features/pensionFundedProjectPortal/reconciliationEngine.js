/**
 * @file reconciliationEngine.js
 * @description Deterministic funding-to-outcome explorer engine linking authorities,
 * implementing agencies, locations, reporting periods, and ordered evidentiary documents.
 *
 * Strictly keeps allocated, released, and utilized figures distinct and frames every
 * variance neutrally (never treating gaps as proof of misuse).
 */

import {
  detectProgrammeContradictions,
  evaluateSourceHealth,
  verifyAuthorityJurisdiction,
} from './ingestion.js';
import {
  DATA_LAYERS,
  DOCUMENT_STAGE_LABELS,
  DOCUMENT_STAGE_ORDER,
  NON_MISUSE_DISCLAIMER,
  formatInrLakhs,
} from './schemas.js';

function round2(value) {
  return Math.round(value * 100) / 100;
}

/**
 * Computes distinct funding stage reconciliation metrics without collapsing missing values
 * to zero or inferring misuse from gaps.
 */
export function computeFundingReconciliation(programme) {
  const allocated =
    typeof programme?.allocatedAmountLakhs === 'number' ? programme.allocatedAmountLakhs : null;
  const released =
    typeof programme?.releasedAmountLakhs === 'number' ? programme.releasedAmountLakhs : null;
  const utilized =
    typeof programme?.utilizedAmountLakhs === 'number' ? programme.utilizedAmountLakhs : null;

  const unreleasedGapLakhs =
    allocated !== null && released !== null ? round2(allocated - released) : null;
  const unutilizedGapLakhs =
    released !== null && utilized !== null ? round2(released - utilized) : null;
  const allocToUtilGapLakhs =
    allocated !== null && utilized !== null ? round2(allocated - utilized) : null;

  const releaseRatioPct =
    allocated !== null && allocated > 0 && released !== null
      ? round2((released / allocated) * 100)
      : null;
  const utilizationRatioPct =
    released !== null && released > 0 && utilized !== null
      ? round2((utilized / released) * 100)
      : null;

  const missingStages = [];
  if (allocated === null) missingStages.push('allocated');
  if (released === null) missingStages.push('released');
  if (utilized === null) missingStages.push('utilized');

  return {
    dataLayer: DATA_LAYERS.DERIVED,
    allocatedAmountLakhs: allocated,
    releasedAmountLakhs: released,
    utilizedAmountLakhs: utilized,
    unreleasedGapLakhs,
    unutilizedGapLakhs,
    allocToUtilGapLakhs,
    releaseRatioPct,
    utilizationRatioPct,
    missingStages,
    gapInterpretation: 'pending_verification_or_timing_lag_not_proof_of_misuse',
    gapNote: NON_MISUSE_DISCLAIMER,
  };
}

/**
 * Builds enriched project dossiers linking all 5 normalized entity types into a single
 * funding-to-outcome view.
 */
export function buildProjectDossiers(records = [], options = {}) {
  const authoritiesById = new Map();
  const locationsById = new Map();
  const periodsById = new Map();
  const documentsByProgramme = new Map();
  const programmes = [];

  for (const rec of records) {
    if (!rec) continue;
    if (rec.entityType === 'authority') authoritiesById.set(rec.id, rec);
    else if (rec.entityType === 'location') locationsById.set(rec.id, rec);
    else if (rec.entityType === 'reporting_period') periodsById.set(rec.id, rec);
    else if (rec.entityType === 'programme') programmes.push(rec);
    else if (rec.entityType === 'document') {
      const list = documentsByProgramme.get(rec.programmeId) || [];
      list.push(rec);
      documentsByProgramme.set(rec.programmeId, list);
    }
  }

  return programmes.map((programme) => {
    const sanctioningAuthority = authoritiesById.get(programme.sanctioningAuthorityId) || null;
    const implementingAgency = authoritiesById.get(programme.implementingAgencyId) || null;
    const location = locationsById.get(programme.locationId) || null;
    const reportingPeriod = periodsById.get(programme.reportingPeriodId) || null;

    const rawDocs = documentsByProgramme.get(programme.id) || [];
    const timeline = [...rawDocs]
      .sort((a, b) => {
        const da = Date.parse(a.provenance?.publishedAt || '') || 0;
        const db = Date.parse(b.provenance?.publishedAt || '') || 0;
        if (da !== db) return da - db;
        return (DOCUMENT_STAGE_ORDER[a.stage] || 99) - (DOCUMENT_STAGE_ORDER[b.stage] || 99);
      })
      .map((doc) => ({
        ...doc,
        stageLabel: DOCUMENT_STAGE_LABELS[doc.stage] || doc.stage,
        issuerName: authoritiesById.get(doc.issuerAuthorityId)?.name || doc.issuerAuthorityId,
        health: evaluateSourceHealth(doc, { now: options.now }),
      }));

    const reconciliation = computeFundingReconciliation(programme);
    const contradictions = detectProgrammeContradictions(programme, rawDocs);
    const health = evaluateSourceHealth(programme, {
      now: options.now,
      contradictions,
      reportingPeriod,
    });

    const sanctionJurisdiction = verifyAuthorityJurisdiction(sanctioningAuthority, location);
    const implementingJurisdiction = verifyAuthorityJurisdiction(implementingAgency, location);

    return {
      programme,
      sanctioningAuthority,
      implementingAgency,
      location,
      reportingPeriod,
      timeline,
      reconciliation,
      contradictions,
      health,
      jurisdictionCheck: {
        sanctioning: sanctionJurisdiction,
        implementing: implementingJurisdiction,
        allMatched: sanctionJurisdiction.matched && implementingJurisdiction.matched,
      },
      dataLayerSummary: {
        primary: programme.dataLayer,
        officialDocCount: rawDocs.filter((d) => d.dataLayer === DATA_LAYERS.OFFICIAL).length,
        derivedMetricsCount: 1,
        communityDocCount: rawDocs.filter((d) => d.dataLayer === DATA_LAYERS.COMMUNITY_SUBMITTED).length,
      },
    };
  });
}

export function filterDossiers(dossiers = [], filters = {}) {
  const query = String(filters.query || '').trim().toLowerCase();
  const state = filters.state || 'all';
  const authorityId = filters.authorityId || 'all';
  const category = filters.category || 'all';
  const fiscalYear = filters.fiscalYear || 'all';
  const healthStatus = filters.healthStatus || 'all';
  const dataLayer = filters.dataLayer || 'all';
  const sortBy = filters.sortBy || 'title_asc';

  const filtered = dossiers.filter((d) => {
    if (state !== 'all' && d.location?.state !== state) return false;
    if (
      authorityId !== 'all' &&
      d.programme.sanctioningAuthorityId !== authorityId &&
      d.programme.implementingAgencyId !== authorityId
    ) {
      return false;
    }
    if (category !== 'all' && d.programme.category !== category) return false;
    if (fiscalYear !== 'all' && d.reportingPeriod?.fiscalYear !== fiscalYear) return false;
    if (healthStatus !== 'all' && d.health.status !== healthStatus) return false;
    if (dataLayer !== 'all' && d.programme.dataLayer !== dataLayer) return false;

    if (query) {
      const haystack = [
        d.programme.id,
        d.programme.title,
        d.programme.summary,
        d.location?.state,
        d.location?.district,
        d.location?.siteName,
        d.sanctioningAuthority?.name,
        d.sanctioningAuthority?.shortCode,
        d.implementingAgency?.name,
        d.implementingAgency?.shortCode,
        d.reportingPeriod?.fiscalYear,
        ...d.timeline.map((t) => `${t.title} ${t.provenance?.referenceNumber || ''}`),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    if (sortBy === 'allocated_desc') {
      return (b.reconciliation.allocatedAmountLakhs ?? -1) - (a.reconciliation.allocatedAmountLakhs ?? -1);
    }
    if (sortBy === 'released_desc') {
      return (b.reconciliation.releasedAmountLakhs ?? -1) - (a.reconciliation.releasedAmountLakhs ?? -1);
    }
    if (sortBy === 'utilized_desc') {
      return (b.reconciliation.utilizedAmountLakhs ?? -1) - (a.reconciliation.utilizedAmountLakhs ?? -1);
    }
    if (sortBy === 'verified_desc') {
      return String(b.programme.provenance?.reviewedAt || '').localeCompare(
        String(a.programme.provenance?.reviewedAt || ''),
      );
    }
    if (sortBy === 'health_priority') {
      const priority = {
        missing_provenance: 0,
        conflicting: 1,
        unavailable: 2,
        stale: 3,
        review_due_soon: 4,
        healthy: 5,
      };
      return (priority[a.health.status] ?? 9) - (priority[b.health.status] ?? 9);
    }
    return String(a.programme.title).localeCompare(String(b.programme.title));
  });

  return sorted;
}

export function buildComparisonRows(dossiers = []) {
  return dossiers.map((d) => ({
    id: d.programme.id,
    title: d.programme.title,
    state: d.location?.state || 'Unknown',
    district: d.location?.district || 'Unknown',
    fiscalYear: d.reportingPeriod?.fiscalYear || 'Unassigned',
    sanctioningAuthority: d.sanctioningAuthority?.shortCode || d.sanctioningAuthority?.name || 'Missing',
    implementingAgency: d.implementingAgency?.shortCode || d.implementingAgency?.name || 'Missing',
    allocatedAmountLakhs: d.reconciliation.allocatedAmountLakhs,
    releasedAmountLakhs: d.reconciliation.releasedAmountLakhs,
    utilizedAmountLakhs: d.reconciliation.utilizedAmountLakhs,
    unreleasedGapLakhs: d.reconciliation.unreleasedGapLakhs,
    unutilizedGapLakhs: d.reconciliation.unutilizedGapLakhs,
    releaseRatioPct: d.reconciliation.releaseRatioPct,
    utilizationRatioPct: d.reconciliation.utilizationRatioPct,
    completionClaimStatus: d.programme.outcomeClaim?.completionClaimStatus || 'unreported',
    outcomeEvidenceStatus: d.programme.outcomeClaim?.outcomeEvidenceStatus || 'missing',
    outcomeMetricLabel: d.programme.outcomeClaim?.reportedMetric || 'Not reported',
    healthStatus: d.health.status,
    dataLayer: d.programme.dataLayer,
    lastVerifiedAt: d.programme.provenance?.reviewedAt || null,
    sourceUrl: d.programme.provenance?.sourceUrl || null,
    checksumStatus: d.programme.provenance?.checksumStatus || 'unavailable',
    contradictionCount: d.contradictions.length,
    documentCount: d.timeline.length,
  }));
}

export function computeKpiRollups(dossiers = []) {
  let totalAllocated = 0;
  let totalReleased = 0;
  let totalUtilized = 0;
  let allocatedCount = 0;
  let releasedCount = 0;
  let utilizedCount = 0;
  let openContradictions = 0;

  const healthCounts = {
    healthy: 0,
    review_due_soon: 0,
    stale: 0,
    unavailable: 0,
    conflicting: 0,
    missing_provenance: 0,
  };

  for (const d of dossiers) {
    if (typeof d.reconciliation.allocatedAmountLakhs === 'number') {
      totalAllocated += d.reconciliation.allocatedAmountLakhs;
      allocatedCount += 1;
    }
    if (typeof d.reconciliation.releasedAmountLakhs === 'number') {
      totalReleased += d.reconciliation.releasedAmountLakhs;
      releasedCount += 1;
    }
    if (typeof d.reconciliation.utilizedAmountLakhs === 'number') {
      totalUtilized += d.reconciliation.utilizedAmountLakhs;
      utilizedCount += 1;
    }
    openContradictions += d.contradictions.length;
    healthCounts[d.health.status] = (healthCounts[d.health.status] || 0) + 1;
  }

  return {
    dataLayer: DATA_LAYERS.DERIVED,
    totalProgrammes: dossiers.length,
    totalAllocatedLakhs: round2(totalAllocated),
    totalReleasedLakhs: round2(totalReleased),
    totalUtilizedLakhs: round2(totalUtilized),
    allocatedReportedCount: allocatedCount,
    releasedReportedCount: releasedCount,
    utilizedReportedCount: utilizedCount,
    openContradictions,
    healthCounts,
  };
}

export function buildAccessibleSummaryText(dossiers = []) {
  const kpis = computeKpiRollups(dossiers);
  const lines = [
    'Public Government Pension Funded Project Disclosure and Outcome Reconciliation Portal (#5627)',
    'NOTE: Derived plain-text accessible summary. Not an official certification or audit verdict.',
    NON_MISUSE_DISCLAIMER,
    '',
    `Programmes in view: ${kpis.totalProgrammes}`,
    `Total Allocated (distinct stage, ${kpis.allocatedReportedCount} reporting): ${formatInrLakhs(kpis.totalAllocatedLakhs)}`,
    `Total Released (distinct stage, ${kpis.releasedReportedCount} reporting): ${formatInrLakhs(kpis.totalReleasedLakhs)}`,
    `Total Utilized (distinct stage, ${kpis.utilizedReportedCount} reporting): ${formatInrLakhs(kpis.totalUtilizedLakhs)}`,
    `Open Contradictions: ${kpis.openContradictions}`,
    '',
    '--- Project Summaries ---',
  ];

  for (const d of dossiers) {
    lines.push(
      `[${d.programme.id}] ${d.programme.title} (${d.location?.district || 'Unknown'}, ${d.location?.state || 'Unknown'})`,
    );
    lines.push(
      `  Funds -> Allocated: ${formatInrLakhs(d.reconciliation.allocatedAmountLakhs)} | Released: ${formatInrLakhs(d.reconciliation.releasedAmountLakhs)} | Utilized: ${formatInrLakhs(d.reconciliation.utilizedAmountLakhs)}`,
    );
    lines.push(
      `  Status -> Health: ${d.health.status} | Completion: ${d.programme.outcomeClaim?.completionClaimStatus || 'unreported'} | Contradictions: ${d.contradictions.length}`,
    );
    lines.push(
      `  Provenance -> Verified: ${d.programme.provenance?.reviewedAt || 'missing'} | Source: ${d.programme.provenance?.sourceUrl || 'missing'}`,
    );
    lines.push('');
  }

  return lines.join('\n');
}
