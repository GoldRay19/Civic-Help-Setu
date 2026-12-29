/**
 * @file explorerEngine.js
 * @description Layer-separated timeline builder, superseded-document preservation,
 * conflict/stale surfacing, multi-filter matching, low-bandwidth brief builder,
 * and safe JSON/CSV export generators (#5611).
 */

import {
  CATALOG_REFERENCE_DATE,
  DATA_LAYERS,
  DOCUMENT_CATEGORIES,
  DOCUMENT_CATEGORY_LABELS,
  HEALTH_STATE_LABELS,
  HEALTH_STATES,
  LIFECYCLE_STATE_LABELS,
  evaluateEffectivePeriod,
  parseTimestampMs,
} from './schemas.js';
import {
  ROLES,
  buildSafeExportBundle,
  csvSafeCell,
} from './privacy.js';
import {
  deriveCaseLifecycleState,
  runSourceHealthChecks,
} from './ingestion.js';

function buildProvenanceClaim(record, claimText, extra = {}) {
  const prov = record?.provenance || {};
  return {
    recordId: record?.id || 'missing',
    authorityId: record?.authorityId || '',
    claimText,
    dataLayer: record?.dataLayer || DATA_LAYERS.OFFICIAL,
    sourceName: prov.sourceName || 'Source not listed',
    sourceUrl: prov.sourceUrl || '',
    referenceNumber: prov.referenceNumber || 'UNLINKED',
    publishedAt: prov.publishedAt || '',
    retrievedAt: prov.retrievedAt || '',
    lastVerifiedDate: prov.lastVerifiedDate || '',
    documentVersion: prov.documentVersion || '1.0.0',
    checksum: prov.checksum ?? null,
    previousChecksum: prov.previousChecksum ?? null,
    checksumUnavailableReason: prov.checksumUnavailableReason || '',
    retrievalStatus: prov.retrievalStatus || 'missing_provenance',
    availabilityNote: prov.availabilityNote || '',
    ...extra,
  };
}

function computeDerivedCaseIndicators({
  documents,
  periods,
  hasConflict,
  hasUnavailable,
  referenceDate,
}) {
  const supersededDocs = documents.filter((d) => d.isSuperseded);
  if (hasConflict) {
    return {
      dataLayer: DATA_LAYERS.DERIVED,
      isOfficialFact: false,
      estimateStatus: 'withheld_conflict',
      withheldReason:
        'Derived floor/revision summaries are withheld because active official municipal notices conflict without supersession linkage.',
      totalNoticesCount: documents.length,
      supersededCount: supersededDocs.length,
      revisionCount: null,
      inspectionCount: null,
      permittedConditionsCount: null,
      daysSinceOldestVerification: null,
      expiredPeriodCount: periods.filter((p) => p.evaluation.isExpired).length,
    };
  }

  if (hasUnavailable) {
    return {
      dataLayer: DATA_LAYERS.DERIVED,
      isOfficialFact: false,
      estimateStatus: 'withheld_unavailable',
      withheldReason:
        'Derived plan scale indicators are withheld while a linked municipal notice PDF is unavailable.',
      totalNoticesCount: documents.length,
      supersededCount: supersededDocs.length,
      revisionCount: null,
      inspectionCount: null,
      permittedConditionsCount: null,
      daysSinceOldestVerification: null,
      expiredPeriodCount: periods.filter((p) => p.evaluation.isExpired).length,
    };
  }

  const refMs = parseTimestampMs(referenceDate);
  const ages = documents
    .map((d) => parseTimestampMs(d.provenance?.lastVerifiedDate))
    .filter((ms) => !Number.isNaN(ms) && !Number.isNaN(refMs))
    .map((ms) => Math.max(0, Math.floor((refMs - ms) / 86_400_000)));

  const revisionCount = documents.filter(
    (d) =>
      d.documentCategory === DOCUMENT_CATEGORIES.REVISED_PLAN_APPROVAL ||
      d.documentCategory === DOCUMENT_CATEGORIES.RENEWAL_EXTENSION,
  ).length;

  const inspectionCount = documents.filter(
    (d) =>
      d.documentCategory === DOCUMENT_CATEGORIES.INSPECTION_SUMMARY ||
      d.documentCategory === DOCUMENT_CATEGORIES.COMMENCEMENT_CERTIFICATE,
  ).length;

  const permittedConditionsCount = documents.reduce((acc, doc) => {
    const count = Array.isArray(doc.issuedConditions) ? doc.issuedConditions.length : 0;
    return acc + count;
  }, 0);

  return {
    dataLayer: DATA_LAYERS.DERIVED,
    isOfficialFact: false,
    estimateStatus: 'computed',
    withheldReason: '',
    totalNoticesCount: documents.length,
    supersededCount: supersededDocs.length,
    revisionCount,
    inspectionCount,
    permittedConditionsCount,
    daysSinceOldestVerification: ages.length > 0 ? Math.max(...ages) : null,
    expiredPeriodCount: periods.filter((p) => p.evaluation.isExpired).length,
  };
}

export function buildPlanExplorerSnapshot(
  dataset,
  { referenceDate = dataset?.referenceDate || CATALOG_REFERENCE_DATE } = {},
) {
  const healthSummary = runSourceHealthChecks(dataset, { referenceDate });
  const authoritiesById = new Map((dataset.authorities || []).map((a) => [a.id, a]));
  const locationsById = new Map((dataset.locations || []).map((l) => [l.id, l]));
  const periodsById = new Map((dataset.effectivePeriods || []).map((p) => [p.id, p]));
  const statusesById = new Map((dataset.statuses || []).map((s) => [s.id, s]));
  const allDocuments = dataset.documents || [];
  const documentsById = new Map(allDocuments.map((d) => [d.id, d]));

  const cases = (dataset.planCases || []).map((planCase) => {
    const authority = authoritiesById.get(planCase.authorityId) || null;
    const location = locationsById.get(planCase.locationId) || null;
    const statusRecord = statusesById.get(planCase.statusId) || null;

    const rawDocs = allDocuments
      .filter((d) => d.planCaseId === planCase.id || (planCase.documentIds || []).includes(d.id))
      .filter((doc, idx, arr) => arr.findIndex((x) => x.id === doc.id) === idx);

    const supersededLookup = new Map();
    for (const d of rawDocs) {
      if (d.supersedesDocumentId) {
        supersededLookup.set(d.supersedesDocumentId, d);
      }
      if (d.supersededByDocumentId && documentsById.has(d.supersededByDocumentId)) {
        supersededLookup.set(d.id, documentsById.get(d.supersededByDocumentId));
      }
    }

    const timeline = rawDocs
      .map((doc) => {
        const supersedingDoc = supersededLookup.get(doc.id) || null;
        const isSuperseded = Boolean(supersedingDoc || doc.supersededByDocumentId);
        const docAuthority = authoritiesById.get(doc.authorityId) || authority;
        const docPeriod = periodsById.get(doc.effectivePeriodId) || null;
        const health = healthSummary.healthById[doc.id] || {
          status: HEALTH_STATES.MISSING_PROVENANCE,
          reasons: [],
          daysSinceVerified: null,
        };
        const provenanceClaim = buildProvenanceClaim(
          doc,
          `${DOCUMENT_CATEGORY_LABELS[doc.documentCategory] || doc.documentCategory}: ${doc.title}`,
          {
            isSuperseded,
            supersededByApprovalNumber: supersedingDoc?.approvalNumber || null,
          },
        );
        return {
          ...doc,
          authorityName: docAuthority?.name || 'Unlinked Authority',
          authorityPortalUrl: docAuthority?.portalUrl || '',
          effectivePeriod: docPeriod
            ? { ...docPeriod, evaluation: evaluateEffectivePeriod(docPeriod, referenceDate) }
            : null,
          isSuperseded,
          supersededByApprovalNumber: supersedingDoc?.approvalNumber || null,
          supersededByTitle: supersedingDoc?.title || null,
          health,
          provenanceClaim,
        };
      })
      .sort((a, b) =>
        String(a.provenance?.publishedAt || '').localeCompare(String(b.provenance?.publishedAt || '')),
      );

    const periods = (planCase.effectivePeriodIds || [])
      .map((id) => periodsById.get(id))
      .filter(Boolean)
      .map((p) => ({
        ...p,
        evaluation: evaluateEffectivePeriod(p, referenceDate),
      }));

    const conflictEntry = healthSummary.conflictsByCaseId[planCase.id] || null;
    const hasConflict = Boolean(conflictEntry);
    const hasUnavailable = timeline.some(
      (d) => d.health.status === HEALTH_STATES.UNAVAILABLE,
    );
    const hasStale = timeline.some(
      (d) => d.health.status === HEALTH_STATES.STALE,
    );
    const hasMissingProvenance = timeline.some(
      (d) => d.health.status === HEALTH_STATES.MISSING_PROVENANCE,
    );
    const hasReviewDueSoon = timeline.some(
      (d) => d.health.status === HEALTH_STATES.REVIEW_DUE_SOON,
    );

    const aggregateHealth = hasMissingProvenance
      ? HEALTH_STATES.MISSING_PROVENANCE
      : hasConflict
        ? HEALTH_STATES.CONFLICTING
        : hasUnavailable
          ? HEALTH_STATES.UNAVAILABLE
          : hasStale
            ? HEALTH_STATES.STALE
            : hasReviewDueSoon
              ? HEALTH_STATES.REVIEW_DUE_SOON
              : HEALTH_STATES.HEALTHY;

    const lifecycleState =
      statusRecord?.lifecycleState ||
      deriveCaseLifecycleState(timeline, periods, healthSummary);

    const derivedIndicators = computeDerivedCaseIndicators({
      documents: timeline,
      periods,
      hasConflict,
      hasUnavailable,
      referenceDate,
    });

    const publicSubmissions = (dataset.publicSubmissions || []).filter(
      (s) => s.planCaseId === planCase.id,
    );

    const latestVerifiedDate = timeline
      .map((d) => d.provenance?.lastVerifiedDate)
      .filter(Boolean)
      .sort()
      .slice(-1)[0] || planCase.provenance?.lastVerifiedDate || '';

    const supersededDocuments = timeline.filter((d) => d.isSuperseded);
    const activeDocuments = timeline.filter((d) => !d.isSuperseded);

    return {
      ...planCase,
      authority,
      location,
      statusRecord,
      lifecycleState,
      lifecycleLabel: LIFECYCLE_STATE_LABELS[lifecycleState] || lifecycleState,
      aggregateHealth,
      healthLabel: HEALTH_STATE_LABELS[aggregateHealth] || aggregateHealth,
      conflictDetails: conflictEntry,
      hasConflict,
      hasUnavailable,
      hasStale,
      periods,
      timeline,
      activeDocuments,
      supersededDocuments,
      derivedIndicators,
      publicSubmissions,
      latestVerifiedDate,
      provenanceClaim: buildProvenanceClaim(planCase, planCase.projectTitle),
    };
  });

  const kpis = {
    totalCases: cases.length,
    totalDocuments: allDocuments.length,
    supersededDocumentsCount: cases.reduce((acc, c) => acc + c.supersededDocuments.length, 0),
    conflictingCasesCount: cases.filter((c) => c.hasConflict).length,
    staleCasesCount: cases.filter((c) => c.hasStale).length,
    unavailableCasesCount: cases.filter((c) => c.hasUnavailable).length,
    healthCounts: healthSummary.counts,
  };

  return {
    referenceDate,
    cases,
    kpis,
    healthSummary,
  };
}

export function filterPlanCases(cases = [], filters = {}) {
  const {
    query = '',
    stateCode = 'all',
    lifecycleState = 'all',
    healthState = 'all',
    documentCategory = 'all',
    dataLayer = 'all',
    includeSuperseded = true,
  } = filters;

  const q = String(query || '').trim().toLowerCase();

  return cases
    .map((item) => {
      const visibleTimeline = includeSuperseded
        ? item.timeline
        : item.timeline.filter((doc) => !doc.isSuperseded);
      return {
        ...item,
        visibleTimeline,
      };
    })
    .filter((item) => {
      if (stateCode !== 'all' && item.location?.stateCode !== stateCode) return false;
      if (lifecycleState !== 'all' && item.lifecycleState !== lifecycleState) return false;
      if (healthState !== 'all' && item.aggregateHealth !== healthState) return false;
      if (
        documentCategory !== 'all' &&
        !item.timeline.some((d) => d.documentCategory === documentCategory)
      ) {
        return false;
      }
      if (dataLayer === DATA_LAYERS.PUBLIC_SUBMISSION && item.publicSubmissions.length === 0) {
        return false;
      }
      if (q) {
        const haystack = [
          item.caseNumber,
          item.projectTitle,
          item.proposedFloorsOrScale,
          item.authority?.name,
          item.location?.ulbName,
          item.location?.wardOrZone,
          item.location?.surveyOrPlotReference,
          ...item.timeline.map((d) => `${d.approvalNumber} ${d.title} ${d.sanctionedScaleSummary}`),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
}

export function buildLowBandwidthPlanBrief(cases = [], referenceDate = CATALOG_REFERENCE_DATE) {
  return cases.map((c) => {
    const noticeSummary = c.timeline
      .map(
        (doc) =>
          `[${doc.provenance?.publishedAt || 'n/a'}] ${doc.approvalNumber} (${doc.revisionSequence}${
            doc.isSuperseded ? ' — SUPERSEDED' : ''
          }) · Verified ${doc.provenance?.lastVerifiedDate || 'Unverified'}`,
      )
      .join(' | ');
    return {
      caseId: c.id,
      caseNumber: c.caseNumber,
      projectTitle: c.projectTitle,
      authorityName: c.authority?.name || 'Unlinked Authority',
      locationSummary: `${c.location?.ulbName || ''} · ${c.location?.wardOrZone || ''}`,
      lifecycleLabel: c.lifecycleLabel,
      healthLabel: c.healthLabel,
      latestVerifiedDate: c.latestVerifiedDate || 'Unverified',
      referenceDate,
      supersededCount: c.supersededDocuments.length,
      noticeSummary,
    };
  });
}

export function exportPlanExplorerJson(
  snapshot,
  {
    publicSubmissions = [],
    includePublicSubmissions = false,
    role = ROLES.PUBLIC_VIEWER,
  } = {},
) {
  const officialRecords = (snapshot.cases || []).flatMap((c) =>
    c.timeline.map((doc) => ({
      id: doc.id,
      planCaseId: c.id,
      caseNumber: c.caseNumber,
      authorityId: doc.authorityId,
      authorityName: doc.authorityName,
      locationWard: c.location?.wardOrZone || '',
      documentCategory: doc.documentCategory,
      approvalNumber: doc.approvalNumber,
      revisionSequence: doc.revisionSequence,
      isSuperseded: doc.isSuperseded,
      supersededByDocumentId: doc.supersededByDocumentId,
      publicationPermitted: doc.publicationPermitted,
      sanctionedScaleSummary: doc.sanctionedScaleSummary,
      issuedConditions: doc.issuedConditions,
      inspectionOutcome: doc.inspectionOutcome,
      provenance: doc.provenance,
    })),
  );

  const derivedIndicators = (snapshot.cases || []).map((c) => ({
    planCaseId: c.id,
    caseNumber: c.caseNumber,
    lifecycleState: c.lifecycleState,
    aggregateHealth: c.aggregateHealth,
    ...c.derivedIndicators,
  }));

  const sourceReferences = officialRecords.map((doc) => ({
    recordId: doc.id,
    authorityId: doc.authorityId,
    sourceName: doc.provenance?.sourceName || '',
    sourceUrl: doc.provenance?.sourceUrl || '',
    documentVersion: doc.provenance?.documentVersion || '1.0.0',
    lastVerifiedDate: doc.provenance?.lastVerifiedDate || '',
    checksum: doc.provenance?.checksum ?? null,
    retrievalStatus: doc.provenance?.retrievalStatus || 'missing_provenance',
  }));

  return buildSafeExportBundle({
    officialRecords,
    derivedIndicators,
    publicSubmissions,
    sourceReferences,
    includePublicSubmissions,
    role,
    referenceDate: snapshot.referenceDate,
  });
}

export function exportPlanExplorerCsv(snapshot) {
  const header = [
    'Case Number',
    'Issuing Authority',
    'Ward / Zone',
    'Notice Ref',
    'Document Category',
    'Revision / Superseded',
    'Publication Permitted',
    'Source Health',
    'Source URL',
    'Document Version',
    'Last Verified Date',
    'SHA-256 Checksum',
    'Non-Determination Disclaimer',
  ].map(csvSafeCell);

  const disclaimer =
    'Reference only: NO automatic approval, certification, payment processing, or legal determination by Civic Help Setu.';
  const rows = [header.join(',')];

  for (const planCase of snapshot.cases || []) {
    for (const doc of planCase.timeline || []) {
      const cells = [
        planCase.caseNumber,
        doc.authorityName,
        planCase.location?.wardOrZone || '',
        doc.approvalNumber,
        DOCUMENT_CATEGORY_LABELS[doc.documentCategory] || doc.documentCategory,
        doc.isSuperseded
          ? `${doc.revisionSequence} (Superseded by ${doc.supersededByApprovalNumber || doc.supersededByDocumentId || 'later notice'})`
          : doc.revisionSequence,
        doc.publicationPermitted ? 'Permitted' : 'Restricted Summary Only',
        HEALTH_STATE_LABELS[doc.health?.status] || doc.health?.status || '',
        doc.provenance?.sourceUrl || '',
        doc.provenance?.documentVersion || '',
        doc.provenance?.lastVerifiedDate || '',
        doc.provenance?.checksum || doc.provenance?.checksumUnavailableReason || 'Unavailable',
        disclaimer,
      ].map(csvSafeCell);
      rows.push(cells.join(','));
    }
  }

  return rows.join('\n');
}
