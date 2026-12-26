/**
 * @file trackerEngine.js
 * @description Indexing, filtering, timeline assembly, accessible plain-text
 * summary generation, and safe CSV/JSON exports for the Municipal Park Closure
 * & Restoration Accountability Tracker (#5511).
 */

import {
  CLOSURE_REASON_LABELS,
  CLOSURE_SCOPE_LABELS,
  CONFIDENCE_STATUS_LABELS,
  DOCUMENT_TYPE_LABELS,
  PARK_AMENITY_LABELS,
  SOURCE_HEALTH_LABELS,
} from './schemas.js';
import {
  compareMilestonesAndCompletions,
  detectConflictingReopeningNotices,
  deriveParkConfidenceStatus,
  evaluateSourceHealth,
  extractContractorChanges,
} from './ingestion.js';
import { csvEscape, redactSensitiveText } from './privacy.js';

export function buildParkTrackerIndex(records = [], options = {}) {
  const now = options.now || new Date().toISOString();
  const referenceDate = now.slice(0, 10);

  const authoritiesById = new Map();
  const parksById = new Map();
  const closureNotices = [];
  const contracts = [];
  const workOrders = [];
  const completionNotices = [];
  const citizenObservations = [];

  for (const record of records) {
    if (!record || !record.id) continue;
    switch (record.entityType) {
      case 'authority':
        authoritiesById.set(record.id, record);
        break;
      case 'park':
        parksById.set(record.id, record);
        break;
      case 'closure_notice':
        closureNotices.push(record);
        break;
      case 'contract':
        contracts.push(record);
        break;
      case 'work_order':
        workOrders.push(record);
        break;
      case 'completion_notice':
        completionNotices.push(record);
        break;
      case 'citizen_observation':
        citizenObservations.push(record);
        break;
      default:
        break;
    }
  }

  const conflicts = detectConflictingReopeningNotices(closureNotices);
  const conflictNoticeIds = new Set();
  const conflictsByPark = new Map();
  for (const conflict of conflicts) {
    if (!conflictsByPark.has(conflict.parkId)) conflictsByPark.set(conflict.parkId, []);
    conflictsByPark.get(conflict.parkId).push(conflict);
    for (const n of conflict.notices) {
      conflictNoticeIds.add(n.noticeId);
    }
  }

  const healthById = new Map();
  for (const record of records) {
    if (record.dataLayer === 'official_record') {
      healthById.set(
        record.id,
        evaluateSourceHealth(record, { now, conflictNoticeIds }),
      );
    }
  }

  const allMilestoneComparisons = compareMilestonesAndCompletions({
    contracts,
    workOrders,
    completionNotices,
    referenceDate,
  });

  const allContractorChanges = extractContractorChanges(contracts);

  const enrichedParks = Array.from(parksById.values()).map((park) => {
    const authority = authoritiesById.get(park.authorityId) || null;
    const parkNotices = closureNotices
      .filter((n) => n.parkId === park.id)
      .sort((a, b) =>
        String(b.provenance?.publishedAt || '').localeCompare(
          String(a.provenance?.publishedAt || ''),
        ),
      );
    const activeNotices = parkNotices.filter((n) => !n.provenance?.supersededBy);
    const primaryNotice = activeNotices[0] || parkNotices[0] || null;
    const parkContracts = contracts.filter((c) => c.parkId === park.id);
    const parkWorkOrders = workOrders.filter((w) => w.parkId === park.id);
    const parkCompletions = completionNotices.filter((c) => c.parkId === park.id);
    const parkConflicts = conflictsByPark.get(park.id) || [];
    const parkComparisons = allMilestoneComparisons.filter((m) => m.parkId === park.id);
    const parkContractorChanges = allContractorChanges.filter((c) => c.parkId === park.id);
    const parkObservations = citizenObservations
      .filter((o) => o.parkId === park.id)
      .sort((a, b) => String(b.observedDate || '').localeCompare(String(a.observedDate || '')));

    const officialDocs = [
      ...parkNotices,
      ...parkContracts,
      ...parkWorkOrders,
      ...parkCompletions,
    ];
    const healthStates = officialDocs
      .map((d) => healthById.get(d.id)?.state)
      .filter(Boolean);

    const priority = [
      'missing_provenance',
      'conflicting',
      'unavailable',
      'stale',
      'review_due_soon',
      'healthy',
    ];
    let effectiveHealth = 'healthy';
    for (const st of priority) {
      if (healthStates.includes(st)) {
        effectiveHealth = st;
        break;
      }
    }

    const confidenceStatus = deriveParkConfidenceStatus({
      closureNotices: parkNotices,
      contracts: parkContracts,
      conflicts: parkConflicts,
      healthStates,
    });

    const hasScheduleRevision = parkContracts.some(
      (c) => Array.isArray(c.revisedCompletionDates) && c.revisedCompletionDates.length > 0,
    );
    const isEmergency = activeNotices.some(
      (n) => n.closureScope === 'emergency_closure' || n.statedReasonCategory === 'emergency_maintenance',
    );
    const isPartialClosure = activeNotices.some((n) => n.closureScope === 'partial_closure');

    return {
      ...park,
      authority,
      officialLayer: {
        closureNotices: parkNotices,
        activeNotices,
        primaryNotice,
        contracts: parkContracts,
        workOrders: parkWorkOrders,
        completionNotices: parkCompletions,
      },
      derivedLayer: {
        confidenceStatus,
        confidenceLabel: CONFIDENCE_STATUS_LABELS[confidenceStatus] || confidenceStatus,
        healthState: effectiveHealth,
        healthLabel: SOURCE_HEALTH_LABELS[effectiveHealth] || effectiveHealth,
        conflicts: parkConflicts,
        milestoneComparisons: parkComparisons,
        contractorChanges: parkContractorChanges,
        hasScheduleRevision,
        hasContractorChange: parkContractorChanges.length > 0,
        hasConflictingNotices: parkConflicts.length > 0,
        isEmergency,
        isPartialClosure,
        breachInferred: false,
      },
      citizenObservationLayer: {
        observations: parkObservations,
        verifiedOfficial: false,
      },
    };
  });

  return {
    authoritiesById,
    parksById,
    enrichedParks,
    conflicts,
    healthById,
    allMilestoneComparisons,
    allContractorChanges,
  };
}

export function filterParks(enrichedParks = [], filters = {}) {
  const {
    query = '',
    municipality = 'all',
    closureScope = 'all',
    reasonCategory = 'all',
    amenity = 'all',
    confidenceStatus = 'all',
    scenarioFlag = 'all',
  } = filters;

  const q = String(query).trim().toLowerCase();

  return enrichedParks.filter((park) => {
    const primary = park.officialLayer.primaryNotice;
    if (municipality !== 'all' && park.municipality !== municipality) return false;
    if (closureScope !== 'all' && primary?.closureScope !== closureScope) return false;
    if (reasonCategory !== 'all' && primary?.statedReasonCategory !== reasonCategory) return false;
    if (
      amenity !== 'all' &&
      !(primary?.affectedAmenities || []).includes(amenity)
    ) {
      return false;
    }
    if (
      confidenceStatus !== 'all' &&
      park.derivedLayer.confidenceStatus !== confidenceStatus
    ) {
      return false;
    }
    if (scenarioFlag === 'partial_closure' && !park.derivedLayer.isPartialClosure) return false;
    if (scenarioFlag === 'emergency' && !park.derivedLayer.isEmergency) return false;
    if (scenarioFlag === 'revised_dates' && !park.derivedLayer.hasScheduleRevision) return false;
    if (scenarioFlag === 'contractor_change' && !park.derivedLayer.hasContractorChange) return false;
    if (scenarioFlag === 'conflicting_notices' && !park.derivedLayer.hasConflictingNotices) {
      return false;
    }

    if (q) {
      const haystack = [
        park.parkName,
        park.ward,
        park.zone,
        park.municipality,
        park.city,
        park.authority?.name,
        primary?.noticeRef,
        primary?.statedReason,
        ...park.officialLayer.contracts.map((c) => `${c.contractRef} ${c.contractorName}`),
        ...(primary?.affectedAmenities || []).map((a) => PARK_AMENITY_LABELS[a] || a),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    return true;
  });
}

export function computeTrackerKpis(enrichedParks = [], outdatedReports = []) {
  let activeClosures = 0;
  let partialClosures = 0;
  let emergencyClosures = 0;
  let revisedSchedules = 0;
  let contractorChanges = 0;
  let conflictingParks = 0;
  let citizenObservations = 0;

  for (const park of enrichedParks) {
    const scope = park.officialLayer.primaryNotice?.closureScope;
    if (scope && scope !== 'open') activeClosures += 1;
    if (park.derivedLayer.isPartialClosure) partialClosures += 1;
    if (park.derivedLayer.isEmergency) emergencyClosures += 1;
    if (park.derivedLayer.hasScheduleRevision) revisedSchedules += 1;
    if (park.derivedLayer.hasContractorChange) contractorChanges += 1;
    if (park.derivedLayer.hasConflictingNotices) conflictingParks += 1;
    citizenObservations += park.citizenObservationLayer.observations.length;
  }

  const openOutdatedReports = outdatedReports.filter(
    (r) => r.status !== 'verified_update_queued' && r.status !== 'rejected',
  ).length;

  return {
    totalParks: enrichedParks.length,
    activeClosures,
    partialClosures,
    emergencyClosures,
    revisedSchedules,
    contractorChanges,
    conflictingParks,
    citizenObservations,
    openOutdatedReports,
  };
}

export function buildParkTimeline(parkBundle) {
  if (!parkBundle) return [];
  const events = [];

  for (const notice of parkBundle.officialLayer.closureNotices) {
    events.push({
      id: `tl-${notice.id}`,
      date: notice.provenance?.publishedAt || notice.effectiveFrom || '',
      layer: 'official_record',
      docTypeLabel: DOCUMENT_TYPE_LABELS[notice.documentType || 'closure_notice'] || 'Closure Notice',
      ref: notice.noticeRef,
      title: `${CLOSURE_SCOPE_LABELS[notice.closureScope] || notice.closureScope}: ${notice.statedReason}`,
      detail: notice.expectedReopeningDate
        ? `Officially published expected reopening: ${notice.expectedReopeningDate}`
        : 'Expected reopening: Not officially published',
      sourceUrl: notice.provenance?.sourceUrl || '',
      verifiedOfficial: true,
    });
  }

  for (const contract of parkBundle.officialLayer.contracts) {
    events.push({
      id: `tl-${contract.id}`,
      date: contract.provenance?.publishedAt || contract.startDate || '',
      layer: 'official_record',
      docTypeLabel: 'Maintenance Contract Award',
      ref: contract.contractRef,
      title: `Contract awarded to ${contract.contractorName}`,
      detail: `Original completion commitment: ${contract.originalCompletionDate}`,
      sourceUrl: contract.provenance?.sourceUrl || '',
      verifiedOfficial: true,
    });

    for (const [idx, rev] of (contract.revisedCompletionDates || []).entries()) {
      events.push({
        id: `tl-${contract.id}-rev-${idx}`,
        date: rev.publishedAt || rev.date,
        layer: 'official_record',
        docTypeLabel: 'Revised Completion Date Corrigendum',
        ref: rev.noticeRef,
        title: `Completion target revised to ${rev.date}`,
        detail: `${rev.reason} (Factual revision only; no breach inferred.)`,
        sourceUrl: rev.sourceUrl || contract.provenance?.sourceUrl || '',
        verifiedOfficial: true,
      });
    }

    for (const [idx, chg] of (contract.contractorHistory || []).slice(1).entries()) {
      events.push({
        id: `tl-${contract.id}-chg-${idx}`,
        date: chg.effectiveFrom,
        layer: 'official_record',
        docTypeLabel: 'Contractor Change Order',
        ref: chg.orderRef,
        title: `Contractor reassigned to ${chg.contractorName}`,
        detail: chg.changeReason,
        sourceUrl: chg.sourceUrl || contract.provenance?.sourceUrl || '',
        verifiedOfficial: true,
      });
    }
  }

  for (const comp of parkBundle.officialLayer.completionNotices) {
    events.push({
      id: `tl-${comp.id}`,
      date: comp.issuedDate,
      layer: 'official_record',
      docTypeLabel: 'Completion / Handover Notice',
      ref: comp.noticeRef,
      title: `${comp.scopeCovered === 'partial' ? 'Partial' : 'Full'} completion notice published`,
      detail: comp.summary,
      sourceUrl: comp.provenance?.sourceUrl || '',
      verifiedOfficial: true,
    });
  }

  for (const obs of parkBundle.citizenObservationLayer.observations) {
    events.push({
      id: `tl-${obs.id}`,
      date: obs.observedDate,
      layer: 'citizen_observation',
      docTypeLabel: 'Citizen Observation (Unverified)',
      ref: obs.id,
      title: `${PARK_AMENITY_LABELS[obs.amenity] || obs.amenity} — ${obs.safeLocationNote}`,
      detail: obs.summary,
      sourceUrl: '',
      verifiedOfficial: false,
    });
  }

  return events.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
}

export function buildAccessibleStatusSummaryText(parkBundle) {
  if (!parkBundle) return '';
  const notice = parkBundle.officialLayer.primaryNotice;
  const reopening = notice?.expectedReopeningDate || 'Not officially published';
  const amenities = (notice?.affectedAmenities || [])
    .map((a) => PARK_AMENITY_LABELS[a] || a)
    .join(', ');
  return redactSensitiveText(
    [
      `Park: ${parkBundle.parkName} (${parkBundle.ward}, ${parkBundle.municipality})`,
      `Issuing Authority: ${parkBundle.authority?.name || 'Municipal Authority'}`,
      `Official Status: ${CLOSURE_SCOPE_LABELS[notice?.closureScope] || 'Unknown'}`,
      `Stated Reason: ${CLOSURE_REASON_LABELS[notice?.statedReasonCategory] || ''} — ${notice?.statedReason || 'Not listed'}`,
      `Affected Amenities: ${amenities || 'None specified'}`,
      `Expected Reopening: ${reopening}`,
      `Confidence / Verification: ${parkBundle.derivedLayer.confidenceLabel}`,
      `Official Notice Ref: ${notice?.noticeRef || 'N/A'} (${notice?.provenance?.sourceUrl || 'No link'})`,
      `Citizen Observations Logged Separately: ${parkBundle.citizenObservationLayer.observations.length} (Unverified)`,
      'Policy Note: Schedule variance does not establish contractor breach or misappropriation.',
    ].join('\n'),
  ).text;
}

export function exportParkRecordsCsv(enrichedParks = []) {
  const headers = [
    'Park ID',
    'Park Name',
    'Ward',
    'Municipality',
    'Issuing Authority',
    'Closure Scope',
    'Stated Reason',
    'Affected Amenities',
    'Expected Reopening (Official)',
    'Confidence Status',
    'Official Notice Ref',
    'Published Date',
    'Source URL',
    'Contract Refs',
    'Citizen Observations Count (Unverified)',
  ];

  const rows = enrichedParks.map((park) => {
    const notice = park.officialLayer.primaryNotice;
    return [
      park.id,
      park.parkName,
      park.ward,
      park.municipality,
      park.authority?.name || '',
      CLOSURE_SCOPE_LABELS[notice?.closureScope] || '',
      notice?.statedReason || '',
      (notice?.affectedAmenities || []).map((a) => PARK_AMENITY_LABELS[a] || a).join('; '),
      notice?.expectedReopeningDate || 'Not officially published',
      park.derivedLayer.confidenceLabel,
      notice?.noticeRef || '',
      notice?.provenance?.publishedAt || '',
      notice?.provenance?.sourceUrl || '',
      park.officialLayer.contracts.map((c) => c.contractRef).join('; '),
      park.citizenObservationLayer.observations.length,
    ]
      .map(csvEscape)
      .join(',');
  });

  return [headers.map(csvEscape).join(','), ...rows].join('\n');
}

export function exportParkRecordsJson(enrichedParks = [], options = {}) {
  const includeObservations = Boolean(options.includeObservations);
  const payload = {
    schemaVersion: '1.0.0',
    exportedAt: options.exportedAt || new Date().toISOString(),
    nonInferencePolicy:
      'Schedule variance does not establish contractor breach or misappropriation.',
    parks: enrichedParks.map((park) => ({
      id: park.id,
      parkName: park.parkName,
      ward: park.ward,
      municipality: park.municipality,
      issuingAuthority: park.authority?.name || null,
      officialClosureNotice: park.officialLayer.primaryNotice,
      officialContracts: park.officialLayer.contracts,
      derivedConfidenceStatus: park.derivedLayer.confidenceStatus,
      derivedMilestoneComparisons: park.derivedLayer.milestoneComparisons,
      ...(includeObservations
        ? { unverifiedCitizenObservations: park.citizenObservationLayer.observations }
        : {}),
    })),
  };
  return JSON.stringify(payload, null, 2);
}
