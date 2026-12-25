/**
 * @file registryEngine.js
 * @description Cross-source search, filtering, version comparison, chronological timeline,
 * official-order traceability, and reference export utilities for the Public State Government
 * Service Charter Revision and Department Compliance Disclosure Portal (#5646).
 *
 * Guarantees:
 *   - Historical service and document versions remain accessible.
 *   - Every material statement traces back to an official source, order number, and review date.
 *   - Official data, derived indexes/comparisons, and public submissions remain separated.
 *   - NO compliance score, grade, ranking, or accreditation is ever calculated or inferred.
 */

import {
  CATALOG_REFERENCE_DATE,
  DATA_LAYERS,
  GOVERNANCE_METADATA,
  HEALTH_STATES,
  NO_SCORE_POLICY_NOTICE,
  OUT_OF_SCOPE_NOTICE,
  RECORD_STATUS_CODES,
  assertNoComplianceScore,
} from './schemas.js';
import { csvSafeCell } from './privacy.js';
import { detectServiceConflicts, runSourceHealthChecks } from './ingestion.js';

/**
 * Builds a read-only derived snapshot joining metadata for display while keeping
 * official records, derived assessments, and public submissions strictly separated.
 */
export function buildRegistrySnapshot(state, options = {}) {
  const referenceDate = options.referenceDate || state.referenceDate || CATALOG_REFERENCE_DATE;
  const authorityById = new Map((state.authorities || []).map((a) => [a.id, a]));
  const locationById = new Map((state.locations || []).map((l) => [l.id, l]));
  const documentById = new Map((state.documents || []).map((d) => [d.id, d]));
  const projectById = new Map((state.projects || []).map((p) => [p.id, p]));

  const healthReport = runSourceHealthChecks(state.documents || [], { referenceDate });
  const healthByDocId = new Map(healthReport.checks.map((c) => [c.documentId, c]));
  const conflicts = detectServiceConflicts(state.services || []);
  const conflictingServiceIds = new Set(conflicts.flatMap((c) => c.conflictingRecordIds));

  const enrichedServices = (state.services || []).map((svc) => {
    const officialOrder = documentById.get(svc.officialOrderDocumentId) || null;
    const orderHealth = officialOrder ? healthByDocId.get(officialOrder.id) : null;
    let derivedHealth = HEALTH_STATES.HEALTHY;

    if (conflictingServiceIds.has(svc.id) || svc.statusCode === RECORD_STATUS_CODES.CONFLICTING) {
      derivedHealth = HEALTH_STATES.CONFLICTING;
    } else if (
      svc.statusCode === RECORD_STATUS_CODES.UNAVAILABLE ||
      orderHealth?.healthState === HEALTH_STATES.UNAVAILABLE
    ) {
      derivedHealth = HEALTH_STATES.UNAVAILABLE;
    } else if (
      svc.statusCode === RECORD_STATUS_CODES.STALE ||
      orderHealth?.healthState === HEALTH_STATES.STALE
    ) {
      derivedHealth = HEALTH_STATES.STALE;
    } else if (!officialOrder || orderHealth?.healthState === HEALTH_STATES.MISSING_PROVENANCE) {
      derivedHealth = HEALTH_STATES.MISSING_PROVENANCE;
    }

    return {
      officialRecord: svc,
      derivedContext: {
        dataLayer: DATA_LAYERS.DERIVED,
        authorityName: authorityById.get(svc.authorityId)?.name || svc.authorityId,
        stateCode: authorityById.get(svc.authorityId)?.stateCode || '',
        locationLabel: locationById.get(svc.locationId)?.label || svc.locationId,
        projectTitle: projectById.get(svc.projectId)?.title || svc.projectId,
        officialOrderRef: officialOrder?.referenceNumber || 'UNLINKED',
        officialOrderTitle: officialOrder?.title || 'Missing Official Order',
        officialOrderUrl: officialOrder?.sourceUrl || '',
        officialOrderPublishedAt: officialOrder?.publishedAt || '',
        officialOrderAvailability: officialOrder?.availability || 'unavailable',
        derivedHealth,
        healthReasons: orderHealth?.reasons || [],
      },
    };
  });

  const snapshot = {
    referenceDate,
    schemaVersion: state.schemaVersion,
    governance: GOVERNANCE_METADATA,
    layers: {
      official: {
        authorities: state.authorities || [],
        locations: state.locations || [],
        projects: state.projects || [],
        documents: state.documents || [],
        services: state.services || [],
      },
      derived: {
        statuses: state.statuses || [],
        healthReport,
        conflicts,
        enrichedServices,
      },
      publicSubmissions: state.correctionQueue || [],
    },
    auditLog: state.auditLog || [],
    maps: {
      authorityById,
      locationById,
      documentById,
      projectById,
      healthByDocId,
    },
  };

  assertNoComplianceScore(snapshot.layers.official);
  return snapshot;
}

/**
 * Cross-source search & multi-facet filter across services and documents.
 */
export function searchRegistry(snapshot, filters = {}) {
  const {
    query = '',
    authorityId = 'all',
    locationId = 'all',
    projectId = 'all',
    category = 'all',
    status = 'all',
    health = 'all',
    legalForce = 'all',
    includeSuperseded = true,
  } = filters;

  const q = String(query ?? '').trim().toLowerCase();

  const matchingServices = snapshot.layers.derived.enrichedServices.filter((entry) => {
    const { officialRecord: svc, derivedContext: ctx } = entry;
    if (!includeSuperseded && svc.statusCode === RECORD_STATUS_CODES.SUPERSEDED) return false;
    if (authorityId !== 'all' && svc.authorityId !== authorityId) return false;
    if (locationId !== 'all' && svc.locationId !== locationId) return false;
    if (projectId !== 'all' && svc.projectId !== projectId) return false;
    if (category !== 'all' && svc.serviceCategory !== category) return false;
    if (status !== 'all' && svc.statusCode !== status) return false;
    if (health !== 'all' && ctx.derivedHealth !== health) return false;
    if (legalForce !== 'all' && svc.legalForce !== legalForce) return false;

    if (q) {
      const haystack = [
        svc.serviceName,
        svc.serviceCategory,
        svc.documentVersion,
        svc.feeStatement,
        svc.grievanceRoute?.designatedOfficer,
        svc.grievanceRoute?.appellateAuthority,
        ctx.authorityName,
        ctx.stateCode,
        ctx.locationLabel,
        ctx.officialOrderRef,
        ctx.officialOrderTitle,
        ...svc.requiredDocuments,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  const matchingDocuments = snapshot.layers.official.documents.filter((doc) => {
    const healthCheck = snapshot.maps.healthByDocId.get(doc.id);
    if (!includeSuperseded && doc.statusCode === RECORD_STATUS_CODES.SUPERSEDED) return false;
    if (authorityId !== 'all' && doc.authorityId !== authorityId) return false;
    if (locationId !== 'all' && doc.locationId !== locationId) return false;
    if (status !== 'all' && doc.statusCode !== status) return false;
    if (health !== 'all' && healthCheck?.healthState !== health) return false;

    if (q) {
      const authorityName = snapshot.maps.authorityById.get(doc.authorityId)?.name || '';
      const haystack = [
        doc.title,
        doc.referenceNumber,
        doc.documentKind,
        doc.documentVersion,
        doc.summary,
        authorityName,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  return {
    services: matchingServices,
    documents: matchingDocuments,
  };
}

/**
 * Compares two versioned service records side by side and traces every change
 * directly to its official order document and review date.
 */
export function compareServiceVersions(snapshot, baseVersionId, targetVersionId) {
  const services = snapshot.layers.official.services;
  const base = services.find((s) => s.id === baseVersionId);
  const target = services.find((s) => s.id === targetVersionId);

  if (!base || !target) {
    return null;
  }

  const baseOrder = snapshot.maps.documentById.get(base.officialOrderDocumentId) || null;
  const targetOrder = snapshot.maps.documentById.get(target.officialOrderDocumentId) || null;

  const baseDocs = new Set(base.requiredDocuments);
  const targetDocs = new Set(target.requiredDocuments);
  const addedDocuments = target.requiredDocuments.filter((d) => !baseDocs.has(d));
  const removedDocuments = base.requiredDocuments.filter((d) => !targetDocs.has(d));
  const unchangedDocuments = target.requiredDocuments.filter((d) => baseDocs.has(d));

  const changes = [];
  if (base.timelineDays !== target.timelineDays || base.timelineUnit !== target.timelineUnit) {
    changes.push({
      field: 'Service Standard Timeline',
      before: `${base.timelineDays} ${base.timelineUnit.replace('_', ' ')}`,
      after: `${target.timelineDays} ${target.timelineUnit.replace('_', ' ')}`,
      tracedToOrderRef: targetOrder?.referenceNumber || 'UNLINKED',
      tracedToOrderUrl: targetOrder?.sourceUrl || '',
      reviewDate: target.provenance.reviewedAt,
    });
  }
  if (addedDocuments.length > 0 || removedDocuments.length > 0) {
    changes.push({
      field: 'Required Documents',
      before: `${base.requiredDocuments.length} document(s)`,
      after: `${target.requiredDocuments.length} document(s) (+${addedDocuments.length} / -${removedDocuments.length})`,
      tracedToOrderRef: targetOrder?.referenceNumber || 'UNLINKED',
      tracedToOrderUrl: targetOrder?.sourceUrl || '',
      reviewDate: target.provenance.reviewedAt,
    });
  }
  if (base.feeStatement !== target.feeStatement) {
    changes.push({
      field: 'Fee Statement',
      before: base.feeStatement,
      after: target.feeStatement,
      tracedToOrderRef: targetOrder?.referenceNumber || 'UNLINKED',
      tracedToOrderUrl: targetOrder?.sourceUrl || '',
      reviewDate: target.provenance.reviewedAt,
    });
  }
  if (
    base.grievanceRoute.designatedOfficer !== target.grievanceRoute.designatedOfficer ||
    base.grievanceRoute.appellateAuthority !== target.grievanceRoute.appellateAuthority ||
    (base.grievanceRoute.secondAppellateAuthority || '') !== (target.grievanceRoute.secondAppellateAuthority || '')
  ) {
    changes.push({
      field: 'Grievance & Appellate Route',
      before: `${base.grievanceRoute.designatedOfficer} → ${base.grievanceRoute.appellateAuthority}`,
      after: `${target.grievanceRoute.designatedOfficer} → ${target.grievanceRoute.appellateAuthority}${target.grievanceRoute.secondAppellateAuthority ? ` → ${target.grievanceRoute.secondAppellateAuthority}` : ''}`,
      tracedToOrderRef: targetOrder?.referenceNumber || 'UNLINKED',
      tracedToOrderUrl: targetOrder?.sourceUrl || '',
      reviewDate: target.provenance.reviewedAt,
    });
  }
  if (base.legalForce !== target.legalForce) {
    changes.push({
      field: 'Legal Force Classification',
      before: base.legalForce,
      after: target.legalForce,
      tracedToOrderRef: targetOrder?.referenceNumber || 'UNLINKED',
      tracedToOrderUrl: targetOrder?.sourceUrl || '',
      reviewDate: target.provenance.reviewedAt,
    });
  }

  return {
    dataLayer: DATA_LAYERS.DERIVED,
    sameSeries: base.seriesId === target.seriesId,
    serviceName: target.serviceName,
    base: { record: base, officialOrder: baseOrder },
    target: { record: target, officialOrder: targetOrder },
    documentDiff: { addedDocuments, removedDocuments, unchangedDocuments },
    changes,
    hasChanges: changes.length > 0,
    noScoreStatement: NO_SCORE_POLICY_NOTICE,
  };
}

/**
 * Builds a chronological timeline spanning official revision orders, service effective dates,
 * compliance disclosures, and optional public submissions (clearly layer-tagged).
 */
export function buildRevisionTimeline(snapshot, options = {}) {
  const { includePublicSubmissions = false, authorityId = 'all' } = options;
  const events = [];

  for (const doc of snapshot.layers.official.documents) {
    if (authorityId !== 'all' && doc.authorityId !== authorityId) continue;
    events.push({
      id: `tl-doc-${doc.id}`,
      date: doc.effectiveDate || doc.publishedAt,
      publishedAt: doc.publishedAt,
      reviewedAt: doc.reviewedAt,
      dataLayer: DATA_LAYERS.OFFICIAL,
      eventType: doc.documentKind,
      title: doc.title,
      reference: doc.referenceNumber,
      version: doc.documentVersion,
      statusCode: doc.statusCode,
      availability: doc.availability,
      sourceUrl: doc.sourceUrl,
      authorityName: snapshot.maps.authorityById.get(doc.authorityId)?.name || doc.authorityId,
    });
  }

  for (const svc of snapshot.layers.official.services) {
    if (authorityId !== 'all' && svc.authorityId !== authorityId) continue;
    const order = snapshot.maps.documentById.get(svc.officialOrderDocumentId);
    events.push({
      id: `tl-svc-${svc.id}`,
      date: svc.effectiveDate,
      publishedAt: svc.provenance.publishedAt,
      reviewedAt: svc.provenance.reviewedAt,
      dataLayer: DATA_LAYERS.OFFICIAL,
      eventType: 'service_standard_version',
      title: `${svc.serviceName} v${svc.documentVersion} (${svc.timelineDays} ${svc.timelineUnit.replace('_', ' ')})`,
      reference: order?.referenceNumber || 'UNLINKED',
      version: svc.documentVersion,
      statusCode: svc.statusCode,
      availability: order?.availability || 'unavailable',
      sourceUrl: order?.sourceUrl || svc.provenance.sourceUrl,
      authorityName: snapshot.maps.authorityById.get(svc.authorityId)?.name || svc.authorityId,
    });
  }

  if (includePublicSubmissions) {
    for (const sub of snapshot.layers.publicSubmissions) {
      events.push({
        id: `tl-sub-${sub.id}`,
        date: sub.submittedAt.slice(0, 10),
        publishedAt: sub.submittedAt.slice(0, 10),
        reviewedAt: null,
        dataLayer: DATA_LAYERS.PUBLIC_SUBMISSION,
        eventType: 'public_correction_submission',
        title: `[Public Submission] ${sub.issueType}: ${sub.summary.slice(0, 90)}`,
        reference: sub.citedReferenceNumber || sub.id,
        version: 'unverified',
        statusCode: sub.status,
        availability: 'available',
        sourceUrl: sub.citedOfficialUrl || '',
        authorityName: 'Public Queue (Unverified)',
      });
    }
  }

  return events.sort((a, b) => b.date.localeCompare(a.date));
}

/**
 * Verifies that every material statement on a service record traces to an official
 * order, publication date, retrieval timestamp, and review date.
 */
export function buildServiceTraceabilityReport(snapshot, serviceId) {
  const entry = snapshot.layers.derived.enrichedServices.find((e) => e.officialRecord.id === serviceId);
  if (!entry) return null;
  const { officialRecord: svc, derivedContext: ctx } = entry;
  const order = snapshot.maps.documentById.get(svc.officialOrderDocumentId) || null;

  const traceStatements = [
    {
      label: 'Service Standard Timeline',
      statement: `${svc.timelineDays} ${svc.timelineUnit.replace('_', ' ')}`,
      orderReference: order?.referenceNumber || null,
      sourceUrl: order?.sourceUrl || null,
      publishedAt: order?.publishedAt || null,
      retrievedAt: order?.retrievedAt || null,
      reviewedAt: svc.provenance.reviewedAt,
      traced: Boolean(order && order.sourceUrl && svc.provenance.reviewedAt),
    },
    {
      label: 'Required Documents List',
      statement: `${svc.requiredDocuments.length} itemized requirement(s)`,
      orderReference: order?.referenceNumber || null,
      sourceUrl: order?.sourceUrl || null,
      publishedAt: order?.publishedAt || null,
      retrievedAt: order?.retrievedAt || null,
      reviewedAt: svc.provenance.reviewedAt,
      traced: Boolean(order && order.sourceUrl && svc.provenance.reviewedAt),
    },
    {
      label: 'Fee Statement',
      statement: svc.feeStatement,
      orderReference: order?.referenceNumber || null,
      sourceUrl: order?.sourceUrl || null,
      publishedAt: order?.publishedAt || null,
      retrievedAt: order?.retrievedAt || null,
      reviewedAt: svc.provenance.reviewedAt,
      traced: Boolean(order && order.sourceUrl && svc.provenance.reviewedAt),
    },
    {
      label: 'Grievance & Appellate Route',
      statement: `${svc.grievanceRoute.designatedOfficer} → ${svc.grievanceRoute.appellateAuthority}`,
      orderReference: order?.referenceNumber || null,
      sourceUrl: order?.sourceUrl || null,
      publishedAt: order?.publishedAt || null,
      retrievedAt: order?.retrievedAt || null,
      reviewedAt: svc.provenance.reviewedAt,
      traced: Boolean(order && order.sourceUrl && svc.provenance.reviewedAt),
    },
  ];

  return {
    serviceId: svc.id,
    serviceName: svc.serviceName,
    documentVersion: svc.documentVersion,
    derivedHealth: ctx.derivedHealth,
    allStatementsTraced: traceStatements.every((s) => s.traced),
    statements: traceStatements,
  };
}

/**
 * Exports clean, provenance-rich reference records as JSON (excludes public submissions by default).
 */
export function exportReferencesJson(snapshot, options = {}) {
  const { includePublicSubmissions = false } = options;
  const payload = {
    exportSchemaVersion: snapshot.schemaVersion,
    exportedAtReferenceDate: snapshot.referenceDate,
    notices: [OUT_OF_SCOPE_NOTICE, NO_SCORE_POLICY_NOTICE],
    infersComplianceScore: false,
    layersIncluded: includePublicSubmissions
      ? [DATA_LAYERS.OFFICIAL, DATA_LAYERS.DERIVED, DATA_LAYERS.PUBLIC_SUBMISSION]
      : [DATA_LAYERS.OFFICIAL, DATA_LAYERS.DERIVED],
    officialServices: snapshot.layers.derived.enrichedServices.map((entry) => ({
      id: entry.officialRecord.id,
      seriesId: entry.officialRecord.seriesId,
      authority: entry.derivedContext.authorityName,
      location: entry.derivedContext.locationLabel,
      serviceName: entry.officialRecord.serviceName,
      version: entry.officialRecord.documentVersion,
      effectiveDate: entry.officialRecord.effectiveDate,
      timelineDays: entry.officialRecord.timelineDays,
      timelineUnit: entry.officialRecord.timelineUnit,
      statusCode: entry.officialRecord.statusCode,
      derivedHealth: entry.derivedContext.derivedHealth,
      officialOrderRef: entry.derivedContext.officialOrderRef,
      officialOrderUrl: entry.derivedContext.officialOrderUrl,
      publishedAt: entry.officialRecord.provenance.publishedAt,
      retrievedAt: entry.officialRecord.provenance.retrievedAt,
      reviewedAt: entry.officialRecord.provenance.reviewedAt,
      dataLayer: entry.officialRecord.dataLayer,
    })),
    officialDocuments: snapshot.layers.official.documents.map((doc) => ({
      id: doc.id,
      referenceNumber: doc.referenceNumber,
      title: doc.title,
      documentKind: doc.documentKind,
      version: doc.documentVersion,
      publishedAt: doc.publishedAt,
      effectiveDate: doc.effectiveDate,
      retrievedAt: doc.retrievedAt,
      reviewedAt: doc.reviewedAt,
      availability: doc.availability,
      statusCode: doc.statusCode,
      sourceUrl: doc.sourceUrl,
      disclosureMetricsRaw: doc.disclosureMetricsRaw || null,
      dataLayer: doc.dataLayer,
    })),
    ...(includePublicSubmissions
      ? { publicSubmissionsUnverified: snapshot.layers.publicSubmissions }
      : {}),
  };

  assertNoComplianceScore(payload);
  return JSON.stringify(payload, null, 2);
}

/**
 * Exports formula-injection-safe CSV references of service charter versions.
 */
export function exportReferencesCsv(snapshot) {
  const headers = [
    'id',
    'seriesId',
    'authority',
    'location',
    'serviceName',
    'version',
    'effectiveDate',
    'timeline',
    'legalForce',
    'statusCode',
    'derivedHealth',
    'officialOrderRef',
    'officialOrderUrl',
    'publishedAt',
    'retrievedAt',
    'reviewedAt',
    'dataLayer',
  ];

  const rows = snapshot.layers.derived.enrichedServices.map(({ officialRecord: svc, derivedContext: ctx }) =>
    [
      svc.id,
      svc.seriesId,
      ctx.authorityName,
      ctx.locationLabel,
      svc.serviceName,
      svc.documentVersion,
      svc.effectiveDate,
      `${svc.timelineDays} ${svc.timelineUnit}`,
      svc.legalForce,
      svc.statusCode,
      ctx.derivedHealth,
      ctx.officialOrderRef,
      ctx.officialOrderUrl,
      svc.provenance.publishedAt,
      svc.provenance.retrievedAt,
      svc.provenance.reviewedAt,
      svc.dataLayer,
    ]
      .map(csvSafeCell)
      .join(','),
  );

  return [headers.map(csvSafeCell).join(','), ...rows].join('\n');
}

/**
 * Exports plain-text citation summary for civic reporting / research packets.
 */
export function exportCitationText(snapshot) {
  const lines = [
    GOVERNANCE_METADATA.portalName,
    `Schema Version: ${snapshot.schemaVersion} | Reference Date: ${snapshot.referenceDate}`,
    '',
    OUT_OF_SCOPE_NOTICE,
    NO_SCORE_POLICY_NOTICE,
    '',
    '=== Official Service Charter Versions ===',
  ];

  for (const { officialRecord: svc, derivedContext: ctx } of snapshot.layers.derived.enrichedServices) {
    lines.push(
      `- ${svc.serviceName} v${svc.documentVersion} [${svc.statusCode.toUpperCase()} / Health: ${ctx.derivedHealth.toUpperCase()}]`,
      `  Authority: ${ctx.authorityName} (${ctx.locationLabel})`,
      `  Standard: ${svc.timelineDays} ${svc.timelineUnit.replace('_', ' ')} | Effective: ${svc.effectiveDate}`,
      `  Official Order: ${ctx.officialOrderRef} (${ctx.officialOrderUrl || 'Unavailable'})`,
      `  Provenance: Published ${svc.provenance.publishedAt} | Retrieved ${svc.provenance.retrievedAt} | Reviewed ${svc.provenance.reviewedAt}`,
      '',
    );
  }

  return lines.join('\n');
}
