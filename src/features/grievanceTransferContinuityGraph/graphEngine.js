/**
 * Continuity graph builder, duplicate evidence request detector, jurisdiction
 * boundary evaluator, user-confirmed handoff recorder, search/filter engine,
 * and provenance-inspector builder (#5598).
 */

import {
  DEFAULT_STALE_AFTER_DAYS,
  computeDataState,
  evaluateJurisdictionBoundary,
  isValidIsoDate,
  isValidIsoTimestamp,
} from './models.js';
import { assessSourceHealth } from './ingestion.js';
import { redactSensitiveText, sanitizeCaseAlias } from './governance.js';

/**
 * Index lookup maps for normalized entities.
 */
export function buildLookupMaps(dataset) {
  return {
    jurisdictionsById: new Map((dataset?.jurisdictions || []).map((j) => [j.id, j])),
    departmentsById: new Map((dataset?.departments || []).map((d) => [d.id, d])),
    documentsById: new Map((dataset?.documents || []).map((d) => [d.id, d])),
    evidenceById: new Map((dataset?.evidenceCatalog || []).map((e) => [e.id, e])),
  };
}

/**
 * Derive chronological handoffs, current office ownership, ping-pong loops,
 * duplicate evidence alerts, response dependencies, and inspectable material claims.
 */
export function analyzeCaseContinuity(caseRecord, dataset, options = {}) {
  const {
    referenceDate = dataset?.meta?.referenceDate || new Date().toISOString().slice(0, 10),
    staleAfterDays = dataset?.meta?.staleAfterDays || DEFAULT_STALE_AFTER_DAYS,
    maps: prebuiltMaps,
  } = options;

  const maps = prebuiltMaps || buildLookupMaps(dataset);
  const jurisdiction = maps.jurisdictionsById.get(caseRecord.jurisdictionId) || null;
  const sortedEdges = [...(caseRecord.handoffEdges || [])].sort((a, b) =>
    String(a.transferredAt).localeCompare(String(b.transferredAt))
  );

  const handoffs = [];
  const visitedDepts = new Set();
  const loopDepartments = new Set();
  const seenEvidence = new Map();
  const duplicateEvidenceAlerts = [];
  const linkedDocIds = new Set();

  sortedEdges.forEach((edge, idx) => {
    const fromDept = maps.departmentsById.get(edge.fromDepartmentId) || null;
    const toDept = maps.departmentsById.get(edge.toDepartmentId) || null;
    const sourceDoc = edge.sourceDocumentId ? maps.documentsById.get(edge.sourceDocumentId) || null : null;
    if (sourceDoc) linkedDocIds.add(sourceDoc.id);

    const boundary = evaluateJurisdictionBoundary(fromDept, toDept, maps.jurisdictionsById);

    if (idx === 0 && edge.fromDepartmentId) {
      visitedDepts.add(edge.fromDepartmentId);
    }
    if (visitedDepts.has(edge.toDepartmentId)) {
      loopDepartments.add(toDept?.name || edge.toDepartmentId);
    }
    visitedDepts.add(edge.toDepartmentId);

    const requestedEvidence = (edge.requestedEvidenceIds || []).map((evId) => {
      const ev = maps.evidenceById.get(evId);
      const label = ev?.label || evId;
      const canonicalKey = ev?.canonicalKey || evId;
      const firstSeen = seenEvidence.get(canonicalKey);
      if (firstSeen) {
        duplicateEvidenceAlerts.push({
          id: `dup-${caseRecord.id}-${idx + 1}-${canonicalKey}`,
          evidenceId: evId,
          canonicalKey,
          evidenceLabel: label,
          originallyRequestedAtHop: firstSeen.hopNumber,
          originallyProvidedToDepartment: firstSeen.departmentName,
          originalConfirmedAt: firstSeen.confirmedAt,
          originalRefAlias: firstSeen.acknowledgedRefAlias,
          reRequestedAtHop: idx + 1,
          reRequestedByDepartment: toDept?.name || edge.toDepartmentId,
          carryoverAdvice: `Already logged at Hop #${firstSeen.hopNumber} (${firstSeen.departmentName}, ref ${firstSeen.acknowledgedRefAlias || 'user log'}). Cite prior upload instead of re-collecting.`,
        });
      } else {
        seenEvidence.set(canonicalKey, {
          hopNumber: idx + 1,
          departmentName: toDept?.name || edge.toDepartmentId,
          confirmedAt: edge.confirmedAt || edge.transferredAt,
          acknowledgedRefAlias: edge.acknowledgedRefAlias || caseRecord.caseReferenceAlias,
        });
      }
      return {
        id: evId,
        label,
        canonicalKey,
        isDuplicateRequest: Boolean(firstSeen),
      };
    });

    const docState = sourceDoc ? computeDataState(sourceDoc, { referenceDate, staleAfterDays }) : null;

    handoffs.push({
      ...edge,
      sequence: idx + 1,
      fromDepartmentName: fromDept?.name || edge.fromDepartmentId,
      fromDepartmentShort: fromDept?.shortCode || edge.fromDepartmentId,
      toDepartmentName: toDept?.name || edge.toDepartmentId,
      toDepartmentShort: toDept?.shortCode || edge.toDepartmentId,
      toDepartmentPortalUrl: toDept?.portalUrl || '',
      boundary,
      requestedEvidence,
      sourceDocument: sourceDoc
        ? {
            id: sourceDoc.id,
            title: sourceDoc.title,
            referenceCode: sourceDoc.referenceCode,
            sourceUrl: sourceDoc.sourceUrl,
            retrievedAt: sourceDoc.retrievedAt,
            lastVerifiedDate: sourceDoc.lastVerifiedDate,
            version: sourceDoc.version,
            sourceStatus: sourceDoc.sourceStatus || 'available',
            unavailableReason: sourceDoc.unavailableReason || null,
            checksum: sourceDoc.checksum || null,
            dataState: docState,
          }
        : null,
      lastVerifiedDate: edge.lastVerifiedDate || sourceDoc?.lastVerifiedDate || caseRecord.lastVerifiedDate,
    });
  });

  // Determine effective data state factoring in linked official documents
  const linkedDocs = [...linkedDocIds].map((id) => maps.documentsById.get(id)).filter(Boolean);
  const docStates = linkedDocs.map((d) => computeDataState(d, { referenceDate, staleAfterDays }));
  let effectiveDataState = computeDataState(caseRecord, { referenceDate, staleAfterDays });
  if (effectiveDataState === 'current') {
    if (docStates.includes('conflicting')) effectiveDataState = 'conflicting';
    else if (docStates.includes('unavailable')) effectiveDataState = 'unavailable';
    else if (docStates.includes('stale')) effectiveDataState = 'stale';
    else if (docStates.includes('missing')) effectiveDataState = 'missing';
  }

  const lastHop = handoffs[handoffs.length - 1] || null;
  const currentOwnerDepartment = lastHop ? maps.departmentsById.get(lastHop.toDepartmentId) || null : null;
  const currentOwnerLabel =
    effectiveDataState === 'conflicting'
      ? `Contested (${currentOwnerDepartment?.name || 'Multiple Offices'} — conflict flagged)`
      : currentOwnerDepartment?.name || 'Unassigned';

  const dependencies = (caseRecord.dependencies || []).map((dep) => {
    const ownerDept = maps.departmentsById.get(dep.ownerDepartmentId) || null;
    const dependentDept = maps.departmentsById.get(dep.dependentDepartmentId) || null;
    const sourceDoc = dep.sourceDocumentId ? maps.documentsById.get(dep.sourceDocumentId) || null : null;
    return {
      ...dep,
      ownerDepartmentName: ownerDept?.name || dep.ownerDepartmentId,
      dependentDepartmentName: dependentDept?.name || dep.dependentDepartmentId,
      sourceUrl: sourceDoc?.sourceUrl || ownerDept?.portalUrl || '',
      sourceReferenceCode: sourceDoc?.referenceCode || 'Department dependency note',
      lastVerifiedDate: dep.lastVerifiedDate || sourceDoc?.lastVerifiedDate || caseRecord.lastVerifiedDate,
    };
  });

  const escalationGuidance = (caseRecord.escalationGuidance || []).map((esc) => {
    const sourceDoc = esc.sourceDocumentId ? maps.documentsById.get(esc.sourceDocumentId) || null : null;
    return {
      ...esc,
      sourceUrl: sourceDoc?.sourceUrl || currentOwnerDepartment?.portalUrl || '',
      sourceReferenceCode: sourceDoc?.referenceCode || 'Charter escalation path',
      lastVerifiedDate: esc.lastVerifiedDate || sourceDoc?.lastVerifiedDate || caseRecord.lastVerifiedDate,
    };
  });

  // Build material claims provenance list (AC-2: inspect source + last-verified date per material claim)
  const primaryDoc = linkedDocs[0] || null;
  const materialClaims = [
    {
      claimId: `${caseRecord.id}-claim-owner`,
      claimType: 'Current Derived Ownership',
      claimText: currentOwnerLabel,
      provenance: 'derived',
      sourceTitle: primaryDoc?.title || caseRecord.sourceSummary,
      sourceReferenceCode: primaryDoc?.referenceCode || caseRecord.caseReferenceAlias,
      sourceUrl: primaryDoc?.sourceUrl || currentOwnerDepartment?.portalUrl || '',
      sourceStatus: primaryDoc?.sourceStatus || 'available',
      unavailableReason: primaryDoc?.unavailableReason || null,
      lastVerifiedDate: primaryDoc?.lastVerifiedDate || caseRecord.lastVerifiedDate,
      version: caseRecord.version,
      dataState: effectiveDataState,
    },
    ...handoffs.map((h) => ({
      claimId: `${caseRecord.id}-claim-hop-${h.sequence}`,
      claimType: `Handoff #${h.sequence}`,
      claimText: `${h.fromDepartmentShort} -> ${h.toDepartmentShort}: ${h.transferReason}`,
      provenance: h.sourceDocument ? 'official' : 'derived',
      sourceTitle: h.sourceDocument?.title || 'User-confirmed transfer record',
      sourceReferenceCode: h.sourceDocument?.referenceCode || h.acknowledgedRefAlias || caseRecord.caseReferenceAlias,
      sourceUrl: h.sourceDocument?.sourceUrl || h.toDepartmentPortalUrl || '',
      sourceStatus: h.sourceDocument?.sourceStatus || 'available',
      unavailableReason: h.sourceDocument?.unavailableReason || null,
      lastVerifiedDate: h.lastVerifiedDate,
      version: h.version || '1.0',
      dataState: h.sourceDocument?.dataState || effectiveDataState,
    })),
    ...dependencies.map((d) => ({
      claimId: `${caseRecord.id}-claim-${d.id}`,
      claimType: 'Response Dependency',
      claimText: `${d.title} [${d.status}]`,
      provenance: 'official',
      sourceTitle: d.sourceReferenceCode,
      sourceReferenceCode: d.sourceReferenceCode,
      sourceUrl: d.sourceUrl,
      sourceStatus: primaryDoc?.sourceStatus || 'available',
      unavailableReason: primaryDoc?.unavailableReason || null,
      lastVerifiedDate: d.lastVerifiedDate,
      version: caseRecord.version,
      dataState: effectiveDataState,
    })),
    ...escalationGuidance.map((esc) => ({
      claimId: `${caseRecord.id}-claim-esc-${esc.step}`,
      claimType: `Escalation Step #${esc.step}`,
      claimText: `${esc.targetOffice}: ${esc.action}`,
      provenance: 'official',
      sourceTitle: esc.sourceReferenceCode,
      sourceReferenceCode: esc.sourceReferenceCode,
      sourceUrl: esc.sourceUrl,
      sourceStatus: primaryDoc?.sourceStatus || 'available',
      unavailableReason: primaryDoc?.unavailableReason || null,
      lastVerifiedDate: esc.lastVerifiedDate,
      version: caseRecord.version,
      dataState: effectiveDataState,
    })),
  ];

  // Collect unique graph nodes for visualization & low-bandwidth rendering
  const graphNodeIds = [];
  for (const h of handoffs) {
    if (!graphNodeIds.includes(h.fromDepartmentId)) graphNodeIds.push(h.fromDepartmentId);
    if (!graphNodeIds.includes(h.toDepartmentId)) graphNodeIds.push(h.toDepartmentId);
  }
  const graphNodes = graphNodeIds.map((deptId, idx) => {
    const dept = maps.departmentsById.get(deptId);
    const jur = dept ? maps.jurisdictionsById.get(dept.jurisdictionId) : null;
    const isCurrentOwner = currentOwnerDepartment?.id === deptId;
    return {
      id: deptId,
      stepIndex: idx + 1,
      name: dept?.name || deptId,
      shortCode: dept?.shortCode || deptId,
      tier: dept?.tier || 'field_office',
      jurisdictionKey: jur?.jurisdictionKey || '',
      isCurrentOwner,
      isDisputed: isCurrentOwner && effectiveDataState === 'conflicting',
      isLoopTarget: loopDepartments.has(dept?.name || deptId),
    };
  });

  return {
    ...caseRecord,
    jurisdiction,
    effectiveDataState,
    linkedDocuments: linkedDocs.map((d) => ({
      ...d,
      dataState: computeDataState(d, { referenceDate, staleAfterDays }),
    })),
    primarySourceUrl: primaryDoc?.sourceUrl || currentOwnerDepartment?.portalUrl || '',
    handoffs,
    graphNodes,
    currentOwnerDepartment,
    currentOwnerLabel,
    hasPingPongLoop: loopDepartments.size > 0,
    loopDepartments: [...loopDepartments],
    hasCrossJurisdictionHandoff: handoffs.some((h) => h.boundary.boundaryCrossed),
    hasAmbiguousBoundary: handoffs.some((h) => h.boundary.status === 'overlapping_ambiguous'),
    duplicateEvidenceAlerts,
    dependencies,
    blockingDependenciesCount: dependencies.filter(
      (d) => d.status === 'blocking_handoff' || d.status === 'disputed'
    ).length,
    escalationGuidance,
    materialClaims,
  };
}

/**
 * Filter analyzed case graphs using search query and faceted filters.
 */
export function filterCaseGraphs(dataset, filters = {}, options = {}) {
  const {
    query = '',
    stateCode = 'all',
    departmentId = 'all',
    dataState = 'all',
    provenance = 'all',
    onlyDuplicateEvidence = false,
    onlyBoundaryCrossings = false,
  } = filters;

  const maps = buildLookupMaps(dataset);
  const normQuery = query.trim().toLowerCase();

  return (dataset?.caseGraphs || [])
    .map((c) => analyzeCaseContinuity(c, dataset, { ...options, maps }))
    .filter((item) => {
      if (stateCode !== 'all' && item.jurisdiction?.stateCode !== stateCode) return false;
      if (
        departmentId !== 'all' &&
        !item.graphNodes.some((n) => n.id === departmentId)
      ) {
        return false;
      }
      if (dataState !== 'all' && item.effectiveDataState !== dataState) return false;
      if (provenance !== 'all' && item.provenance !== provenance) return false;
      if (onlyDuplicateEvidence && item.duplicateEvidenceAlerts.length === 0) return false;
      if (onlyBoundaryCrossings && !item.hasCrossJurisdictionHandoff) return false;

      if (normQuery) {
        const haystack = [
          item.title,
          item.caseReferenceAlias,
          item.category,
          item.sourceSummary,
          item.jurisdiction?.state || '',
          item.jurisdiction?.district || '',
          item.jurisdiction?.name || '',
          item.jurisdiction?.jurisdictionKey || '',
          ...item.graphNodes.flatMap((n) => [n.name, n.shortCode]),
          ...item.handoffs.flatMap((h) => [h.transferReason, h.acknowledgedRefAlias || '']),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(normQuery)) return false;
      }

      return true;
    });
}

/**
 * Record a new timestamped and user-confirmed handoff locally on a user-maintained
 * case reference while enforcing PII scrubbing, boundary checks, and immutable changeHistory.
 */
export function createUserMaintainedHandoff(caseRecord, input, dataset) {
  if (!caseRecord) {
    return { ok: false, error: 'Select a grievance case reference first.' };
  }
  const {
    fromDepartmentId,
    toDepartmentId,
    transferredAt,
    confirmedByUser,
    confirmedAt = new Date().toISOString(),
    transferReason = '',
    acknowledgedRefAlias = '',
    requestedEvidenceIds = [],
    sourceDocumentId = '',
  } = input || {};

  if (!fromDepartmentId || !toDepartmentId) {
    return { ok: false, error: 'Choose both sending and receiving departments.' };
  }
  if (fromDepartmentId === toDepartmentId) {
    return { ok: false, error: 'Sending and receiving departments must differ for a handoff.' };
  }
  if (!isValidIsoTimestamp(transferredAt)) {
    return {
      ok: false,
      error: 'Provide a valid ISO timestamp with timezone (e.g. 2026-12-26T14:30:00+05:30).',
    };
  }
  if (confirmedByUser !== true) {
    return {
      ok: false,
      error: 'Every handoff must be explicitly confirmed by the user before saving.',
    };
  }
  if (!isValidIsoTimestamp(confirmedAt)) {
    return { ok: false, error: 'User confirmation timestamp must be a valid ISO-8601 timestamp.' };
  }
  if (Date.parse(confirmedAt) < Date.parse(transferredAt)) {
    return { ok: false, error: 'Confirmation time cannot be earlier than the handoff timestamp.' };
  }

  const trimmedReason = String(transferReason || '').trim();
  if (trimmedReason.length < 8) {
    return { ok: false, error: 'Enter a handoff reason of at least 8 characters.' };
  }

  const reasonClean = redactSensitiveText(trimmedReason);
  let cleanRef = '';
  if (acknowledgedRefAlias && acknowledgedRefAlias.trim()) {
    const aliasCheck = sanitizeCaseAlias(acknowledgedRefAlias);
    if (!aliasCheck.ok) {
      return { ok: false, error: aliasCheck.error };
    }
    cleanRef = aliasCheck.alias;
  }

  const maps = buildLookupMaps(dataset);
  const fromDept = maps.departmentsById.get(fromDepartmentId);
  const toDept = maps.departmentsById.get(toDepartmentId);
  if (!fromDept || !toDept) {
    return { ok: false, error: 'Selected department does not exist in normalized directory.' };
  }

  const boundaryEvaluation = evaluateJurisdictionBoundary(fromDept, toDept, maps.jurisdictionsById);
  const effectiveDate = transferredAt.slice(0, 10);
  const lastVerifiedDate = isValidIsoDate(effectiveDate)
    ? effectiveDate
    : new Date().toISOString().slice(0, 10);

  const newEdge = {
    id: `hop-user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    sequence: (caseRecord.handoffEdges?.length || 0) + 1,
    fromDepartmentId,
    toDepartmentId,
    transferredAt,
    effectiveDate,
    confirmedByUser: true,
    confirmedAt,
    transferReason: reasonClean.sanitized,
    acknowledgedRefAlias: cleanRef || `${toDept.shortCode}-USER-LOG`,
    requestedEvidenceIds: Array.isArray(requestedEvidenceIds) ? [...requestedEvidenceIds] : [],
    sourceDocumentId: sourceDocumentId || caseRecord.handoffEdges?.[0]?.sourceDocumentId || null,
    lastVerifiedDate,
    version: '1.0',
    redactionApplied: reasonClean.hadSensitiveData,
    changeHistory: [
      {
        version: '1.0',
        at: confirmedAt,
        actor: 'user_confirmed_intake',
        note: reasonClean.hadSensitiveData
          ? 'User confirmed handoff; sensitive identifiers redacted automatically.'
          : 'User confirmed inter-department handoff locally.',
      },
    ],
  };

  const [majorStr, minorStr] = String(caseRecord.version || '1.0').split('.');
  const nextCaseVersion = `${Number(majorStr) || 1}.${(Number(minorStr) || 0) + 1}`;
  const updatedCase = {
    ...caseRecord,
    version: nextCaseVersion,
    lastVerifiedDate,
    handoffEdges: [...(caseRecord.handoffEdges || []), newEdge],
  };

  const analyzedAfter = analyzeCaseContinuity(updatedCase, dataset, { maps });

  return {
    ok: true,
    updatedCase,
    analyzedAfter,
    newEdge,
    boundaryEvaluation,
    duplicateEvidenceFound: analyzedAfter.duplicateEvidenceAlerts.filter(
      (a) => a.reRequestedAtHop === newEdge.sequence
    ),
    redactionApplied: reasonClean.hadSensitiveData,
  };
}

/**
 * Compute neutral, factual continuity graph summary counts.
 */
export function computeGraphSummary(dataset, options = {}) {
  const referenceDate =
    options?.referenceDate || dataset?.meta?.referenceDate || new Date().toISOString().slice(0, 10);
  const staleAfterDays =
    options?.staleAfterDays || dataset?.meta?.staleAfterDays || DEFAULT_STALE_AFTER_DAYS;
  const maps = buildLookupMaps(dataset);

  const analyzed = (dataset?.caseGraphs || []).map((c) =>
    analyzeCaseContinuity(c, dataset, { referenceDate, staleAfterDays, maps })
  );
  const sourceHealth = assessSourceHealth(dataset, { referenceDate, staleAfterDays });

  return {
    totalCases: analyzed.length,
    totalHandoffs: analyzed.reduce((acc, c) => acc + c.handoffs.length, 0),
    duplicateEvidenceCases: analyzed.filter((c) => c.duplicateEvidenceAlerts.length > 0).length,
    conflictingCases: analyzed.filter((c) => c.effectiveDataState === 'conflicting').length,
    staleCases: analyzed.filter((c) => c.effectiveDataState === 'stale').length,
    unavailableSourceCases: analyzed.filter((c) => c.effectiveDataState === 'unavailable').length,
    openEditorialReviews: (dataset?.editorialReviews || []).filter(
      (r) => r.status !== 'resolved_verified' && r.status !== 'withdrawn'
    ).length,
    communityNotesCount: (dataset?.communityNotes || []).length,
    sourceHealth,
  };
}
