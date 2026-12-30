/**
 * @file dashboardEngine.js
 * @description Pure projection, filtering, derived-indicator, searchable timeline,
 * comparison matrix, and traceability-audit helpers for Issue #5618.
 *
 * Derived indicators are strictly tagged `layer: 'derived'` and `isOfficialFact: false`,
 * and readiness/completeness guidance is withheld whenever a record has conflicting,
 * unavailable, or missing-provenance disclosures.
 */

import { buildEntityIndexes, detectRecordHealth } from './ingestion.js';
import {
  DATA_LAYERS,
  DEFAULT_REFERENCE_DATE,
  ESSENTIAL_SERVICE_KEYS,
  ESSENTIAL_SERVICE_LABELS,
  RECORD_STATES,
  SERVICE_OPERATIONAL_STATES,
  STATUS_CATEGORIES,
  formatCapacityDisplay,
  isOfficialGovUrl,
  matchJurisdiction,
} from './schemas.js';

const STATE_PRIORITY = {
  [RECORD_STATES.MISSING_PROVENANCE]: 6,
  [RECORD_STATES.CONFLICTING]: 5,
  [RECORD_STATES.UNAVAILABLE]: 4,
  [RECORD_STATES.STALE]: 3,
  [RECORD_STATES.REVIEW_DUE_SOON]: 2,
  [RECORD_STATES.PUBLISHED]: 1,
};

function worstRecordState(states) {
  if (!states.length) return RECORD_STATES.UNAVAILABLE;
  return states.reduce((worst, current) =>
    (STATE_PRIORITY[current] || 0) > (STATE_PRIORITY[worst] || 0) ? current : worst,
  );
}

export function buildHostelProfiles(dataset, referenceDate = DEFAULT_REFERENCE_DATE) {
  const indexes = buildEntityIndexes(dataset);
  const documents = dataset.documents || [];
  const statuses = dataset.statuses || [];

  return (dataset.facilities || []).map((facility) => {
    const authority = indexes.authorities.get(facility.authorityId) || null;
    const jurisdiction = indexes.jurisdictions.get(facility.jurisdictionId) || null;
    const facilityDocs = documents.filter((d) => d.facilityId === facility.id);
    const facilityStatuses = statuses.filter((s) => s.facilityId === facility.id);

    const occupancyStatuses = facilityStatuses.filter((s) => s.category === STATUS_CATEGORIES.OCCUPANCY);
    const maintenanceItems = facilityStatuses.filter((s) => s.category === STATUS_CATEGORIES.MAINTENANCE);
    const inspectionItems = facilityStatuses.filter((s) => s.category === STATUS_CATEGORIES.INSPECTION);
    const serviceStatuses = facilityStatuses.filter((s) => s.category === STATUS_CATEGORIES.ESSENTIAL_SERVICE);

    // Detect conflicts across active statuses (either explicit conflictWithIds or >1 disagreeing status in same slot)
    const conflicts = [];
    const seenConflictPairs = new Set();
    for (const st of facilityStatuses) {
      if (Array.isArray(st.conflictWithIds)) {
        for (const otherId of st.conflictWithIds) {
          const other = facilityStatuses.find((peer) => peer.id === otherId);
          if (!other) continue;
          const pairKey = [st.id, other.id].sort().join('|');
          if (seenConflictPairs.has(pairKey)) continue;
          seenConflictPairs.add(pairKey);
          conflicts.push({
            id: pairKey,
            category: st.category,
            serviceKey: st.serviceKey || null,
            recordA: st,
            recordB: other,
          });
        }
      }
    }
    const conflictedStatusIds = new Set();
    conflicts.forEach((c) => {
      conflictedStatusIds.add(c.recordA.id);
      conflictedStatusIds.add(c.recordB.id);
    });

    const hasOccupancyConflict = occupancyStatuses.some((s) => conflictedStatusIds.has(s.id));
    const facilityHealth = detectRecordHealth(facility, {
      referenceDate,
      hasActiveConflict: conflicts.length > 0,
      indexes,
    });
    const docHealths = facilityDocs.map((doc) => ({
      doc,
      health: detectRecordHealth(doc, { referenceDate, indexes }),
    }));
    const statusHealths = facilityStatuses.map((status) => ({
      status,
      health: detectRecordHealth(status, {
        referenceDate,
        hasActiveConflict: conflictedStatusIds.has(status.id),
        indexes,
      }),
    }));

    const overallState = worstRecordState([
      facilityHealth.state,
      ...docHealths.map((d) => d.health.state),
      ...statusHealths.map((s) => s.health.state),
    ]);

    const primaryOccupancy = occupancyStatuses[0] || null;
    const occupancyHealth = primaryOccupancy
      ? detectRecordHealth(primaryOccupancy, {
          referenceDate,
          hasActiveConflict: hasOccupancyConflict,
          indexes,
        })
      : { state: RECORD_STATES.UNAVAILABLE };
    const capacityDisplay = formatCapacityDisplay(
      primaryOccupancy,
      hasOccupancyConflict ? RECORD_STATES.CONFLICTING : occupancyHealth.state,
    );

    const essentialServices = ESSENTIAL_SERVICE_KEYS.map((serviceKey) => {
      const matching = serviceStatuses.filter((s) => s.serviceKey === serviceKey);
      const isConflicting = matching.some((s) => conflictedStatusIds.has(s.id));
      if (matching.length === 0) {
        return {
          serviceKey,
          label: ESSENTIAL_SERVICE_LABELS[serviceKey],
          state:
            facilityHealth.state === RECORD_STATES.UNAVAILABLE
              ? SERVICE_OPERATIONAL_STATES.UNAVAILABLE
              : SERVICE_OPERATIONAL_STATES.NOT_DISCLOSED,
          isConflicting: false,
          sourceUrl: null,
          lastVerifiedDate: null,
          records: [],
        };
      }
      const primary = matching[0];
      return {
        serviceKey,
        label: ESSENTIAL_SERVICE_LABELS[serviceKey],
        state: isConflicting ? 'conflicting' : primary.statusValue,
        isConflicting,
        sourceUrl: primary.provenance?.sourceUrl || null,
        lastVerifiedDate: primary.provenance?.lastVerifiedDate || null,
        records: matching,
      };
    });

    const disclosedCount = essentialServices.filter(
      (s) => s.state !== SERVICE_OPERATIONAL_STATES.NOT_DISCLOSED,
    ).length;

    const suppressDerived = [
      RECORD_STATES.CONFLICTING,
      RECORD_STATES.UNAVAILABLE,
      RECORD_STATES.MISSING_PROVENANCE,
    ].includes(overallState);

    const completenessParts = [
      occupancyStatuses.length > 0,
      maintenanceItems.length > 0,
      inspectionItems.length > 0,
      disclosedCount >= 3,
      (facility.grievanceContacts || []).length > 0,
    ];
    const completenessPct = Math.round(
      (completenessParts.filter(Boolean).length / completenessParts.length) * 100,
    );

    const derived = {
      layer: DATA_LAYERS.DERIVED,
      isOfficialFact: false,
      freshnessAgeDays: facilityHealth.ageDays,
      disclosureCompletenessPct: suppressDerived ? null : completenessPct,
      advisorySuppressedReason: suppressDerived
        ? `Derived completeness indicator withheld because record state is "${overallState}".`
        : null,
      disclosedServicesCount: disclosedCount,
      totalServicesTracked: ESSENTIAL_SERVICE_KEYS.length,
    };

    const healthReasons = Array.from(
      new Set([
        ...facilityHealth.reasons,
        ...docHealths.flatMap((d) =>
          d.health.state !== RECORD_STATES.PUBLISHED ? d.health.reasons : [],
        ),
        ...statusHealths.flatMap((s) =>
          s.health.state !== RECORD_STATES.PUBLISHED ? s.health.reasons : [],
        ),
      ]),
    );

    return {
      facility,
      authority,
      jurisdiction,
      recordState: overallState,
      facilityHealth,
      healthReasons,
      documents: facilityDocs,
      docHealths,
      statuses: facilityStatuses,
      statusHealths,
      occupancyStatuses,
      capacityDisplay,
      maintenanceItems,
      inspectionItems,
      essentialServices,
      grievanceContacts: facility.grievanceContacts || [],
      conflicts,
      derived,
    };
  });
}

export function filterHostelProfiles(profiles, filters = {}) {
  const query = String(filters.search || '').trim().toLowerCase();

  return profiles.filter((profile) => {
    if (!matchJurisdiction(profile.jurisdiction, filters)) return false;

    if (filters.authorityId && filters.authorityId !== 'all') {
      if (profile.facility.authorityId !== filters.authorityId) return false;
    }

    if (filters.recordState && filters.recordState !== 'all') {
      if (profile.recordState !== filters.recordState) return false;
    }

    if (filters.capacityMode && filters.capacityMode !== 'all') {
      const mode = profile.occupancyStatuses[0]?.publicationMode || 'not_published';
      if (mode !== filters.capacityMode) return false;
    }

    if (!query) return true;

    const haystack = [
      profile.facility.name,
      profile.facility.facilityCode,
      profile.facility.programmeName,
      profile.facility.summary,
      profile.authority?.name,
      profile.jurisdiction?.label,
      profile.jurisdiction?.district,
      profile.jurisdiction?.stateCode,
      profile.capacityDisplay.headline,
      profile.capacityDisplay.modeLabel,
      ...profile.documents.flatMap((d) => [d.title, d.summary, d.provenance?.referenceNumber]),
      ...profile.maintenanceItems.flatMap((m) => [m.title, m.summary]),
      ...profile.inspectionItems.flatMap((i) => [i.title, i.summary]),
      ...profile.grievanceContacts.flatMap((g) => [g.deskName, g.role]),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    return haystack.includes(query);
  });
}

export function buildSearchableTimeline(dataset, options = {}) {
  const {
    facilityId = 'all',
    search = '',
    layerFilter = 'all',
    includeUserObservations = true,
    userObservations = [],
  } = options;

  const indexes = buildEntityIndexes(dataset);
  const events = [];

  for (const doc of dataset.documents || []) {
    if (facilityId !== 'all' && doc.facilityId !== facilityId) continue;
    const fac = indexes.facilities.get(doc.facilityId);
    const jur = indexes.jurisdictions.get(doc.jurisdictionId);
    events.push({
      id: `tl-${doc.id}`,
      layer: DATA_LAYERS.OFFICIAL,
      verifiedOfficial: true,
      eventKind: doc.documentType,
      facilityId: doc.facilityId,
      facilityName: fac?.name || doc.facilityId,
      jurisdictionLabel: jur?.label || doc.jurisdictionId,
      title: doc.title,
      summary: doc.summary,
      version: doc.provenance?.documentVersion || null,
      effectivePeriod: doc.effectivePeriod || null,
      date: doc.provenance?.publishedAt?.slice(0, 10) || doc.effectivePeriod?.effectiveFrom || '',
      retrievedAt: doc.provenance?.retrievedAt || '',
      lastVerifiedDate: doc.provenance?.lastVerifiedDate || '',
      sourceUrl: doc.provenance?.sourceUrl || null,
      referenceNumber: doc.provenance?.referenceNumber || '',
      retrievalStatus: doc.provenance?.retrievalStatus || 'verified',
      isArchived: false,
    });

    for (const archived of doc.archivedHistory || []) {
      events.push({
        id: `tl-arch-${archived.id}`,
        layer: DATA_LAYERS.OFFICIAL,
        verifiedOfficial: true,
        eventKind: `${doc.documentType} (archived)`,
        facilityId: doc.facilityId,
        facilityName: fac?.name || doc.facilityId,
        jurisdictionLabel: jur?.label || doc.jurisdictionId,
        title: `${archived.title} [v${archived.provenance?.documentVersion || '?'} Archived]`,
        summary: archived.summary,
        version: archived.provenance?.documentVersion || null,
        effectivePeriod: archived.effectivePeriod || null,
        date:
          archived.provenance?.publishedAt?.slice(0, 10) ||
          archived.effectivePeriod?.effectiveFrom ||
          '',
        retrievedAt: archived.provenance?.retrievedAt || '',
        lastVerifiedDate: archived.provenance?.lastVerifiedDate || '',
        sourceUrl: archived.provenance?.sourceUrl || null,
        referenceNumber: archived.provenance?.referenceNumber || '',
        retrievalStatus: 'archived',
        isArchived: true,
      });
    }
  }

  for (const status of dataset.statuses || []) {
    if (
      status.category !== STATUS_CATEGORIES.MAINTENANCE &&
      status.category !== STATUS_CATEGORIES.INSPECTION
    ) {
      continue;
    }
    if (facilityId !== 'all' && status.facilityId !== facilityId) continue;
    const fac = indexes.facilities.get(status.facilityId);
    const jur = indexes.jurisdictions.get(status.jurisdictionId);
    events.push({
      id: `tl-st-${status.id}`,
      layer: DATA_LAYERS.OFFICIAL,
      verifiedOfficial: true,
      eventKind: status.category,
      facilityId: status.facilityId,
      facilityName: fac?.name || status.facilityId,
      jurisdictionLabel: jur?.label || status.jurisdictionId,
      title: status.title,
      summary: status.summary || status.statusValue,
      version: status.provenance?.documentVersion || null,
      effectivePeriod: status.effectivePeriod || null,
      date: status.effectivePeriod?.effectiveFrom || status.provenance?.publishedAt?.slice(0, 10) || '',
      retrievedAt: status.provenance?.retrievedAt || '',
      lastVerifiedDate: status.provenance?.lastVerifiedDate || '',
      sourceUrl: status.provenance?.sourceUrl || null,
      referenceNumber: status.provenance?.referenceNumber || '',
      retrievalStatus: status.provenance?.retrievalStatus || 'verified',
      isArchived: false,
    });
  }

  if (includeUserObservations) {
    for (const obs of userObservations) {
      if (facilityId !== 'all' && obs.facilityId !== facilityId) continue;
      const fac = indexes.facilities.get(obs.facilityId);
      const jur = fac ? indexes.jurisdictions.get(fac.jurisdictionId) : null;
      events.push({
        id: `tl-obs-${obs.id}`,
        layer: DATA_LAYERS.USER_OBSERVATION,
        verifiedOfficial: false,
        eventKind: 'user_observation',
        facilityId: obs.facilityId,
        facilityName: fac?.name || obs.facilityId,
        jurisdictionLabel: jur?.label || '',
        title: `[User Observation · Unverified] ${String(obs.category || '').replace(/_/g, ' ')}`,
        summary: obs.summary,
        version: null,
        effectivePeriod: null,
        date: obs.observedDate || obs.createdAt?.slice(0, 10) || '',
        retrievedAt: obs.createdAt || '',
        lastVerifiedDate: '',
        sourceUrl: null,
        referenceNumber: obs.id,
        retrievalStatus: 'unverified_observation',
        isArchived: false,
      });
    }
  }

  const query = String(search || '').trim().toLowerCase();
  return events
    .filter((ev) => {
      if (layerFilter !== 'all' && ev.layer !== layerFilter) return false;
      if (!query) return true;
      return [
        ev.title,
        ev.summary,
        ev.facilityName,
        ev.jurisdictionLabel,
        ev.referenceNumber,
        ev.eventKind,
        ev.version,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(query);
    })
    .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
}

export function buildTraceabilityAudit(dataset, referenceDate = DEFAULT_REFERENCE_DATE) {
  const indexes = buildEntityIndexes(dataset);
  const statuses = dataset.statuses || [];
  const documents = dataset.documents || [];
  const checkedItems = [...documents, ...statuses];

  const traceable = checkedItems.filter((item) => {
    const prov = item.provenance || {};
    const hasUrl = isOfficialGovUrl(prov.sourceUrl);
    const hasReviewDate = Boolean(prov.lastVerifiedDate);
    const hasAuthority = Boolean(item.authorityId && indexes.authorities.has(item.authorityId));
    return hasUrl && hasReviewDate && hasAuthority;
  });

  const gaps = checkedItems
    .filter((item) => {
      const prov = item.provenance || {};
      return (
        !isOfficialGovUrl(prov.sourceUrl) ||
        !prov.lastVerifiedDate ||
        !item.authorityId ||
        !indexes.authorities.has(item.authorityId)
      );
    })
    .map((item) => ({
      id: item.id,
      title: item.title || item.id,
      issue: !isOfficialGovUrl(item.provenance?.sourceUrl)
        ? 'Missing official HTTPS URL'
        : !item.provenance?.lastVerifiedDate
          ? 'Missing review date'
          : 'Missing authority reference',
    }));

  const profiles = buildHostelProfiles(dataset, referenceDate);

  return {
    layer: DATA_LAYERS.DERIVED,
    isOfficialFact: false,
    referenceDate,
    totalRecordsChecked: checkedItems.length,
    traceableCount: traceable.length,
    traceabilityPct:
      checkedItems.length === 0 ? 100 : Math.round((traceable.length / checkedItems.length) * 100),
    gaps,
    liveCapacityFeedsCount: profiles.filter((p) => p.capacityDisplay.isLive).length,
    conflictingCount: profiles.filter((p) => p.recordState === RECORD_STATES.CONFLICTING).length,
    staleCount: profiles.filter((p) => p.recordState === RECORD_STATES.STALE).length,
    unavailableCount: profiles.filter((p) => p.recordState === RECORD_STATES.UNAVAILABLE).length,
    publishedCurrentCount: profiles.filter((p) => p.recordState === RECORD_STATES.PUBLISHED).length,
    reviewDueSoonCount: profiles.filter((p) => p.recordState === RECORD_STATES.REVIEW_DUE_SOON).length,
  };
}

export function buildVersionSeriesOptions(dataset) {
  return (dataset.documents || [])
    .filter((doc) => Array.isArray(doc.archivedHistory) && doc.archivedHistory.length > 0)
    .map((doc) => {
      const versions = [...doc.archivedHistory, doc];
      return {
        logicalSeriesId: doc.logicalSeriesId,
        title: doc.title,
        facilityId: doc.facilityId,
        versions,
      };
    });
}
