/**
 * @file schemas.js
 * @description Normalized, versioned data models (v1.0.0) for the Public Municipal Drainage
 * Project Outfall and Maintenance Responsibility Directory (#5629).
 *
 * Enforces:
 * - Five normalized entity types: authority, asset, document, location, reportingPeriod.
 * - Distinct data-layer tagging: official, derived, community_submitted.
 * - Structured provenance on every material record (sourceUrl, publishedAt, retrievedAt,
 *   lastVerifiedAt, documentVersion, retrievalStatus, checksumSha256, supersededBy).
 * - Strict separation between official responsibility and inferred/disputed/unassigned boundaries.
 * - Exclusion of sensitive critical infrastructure details and personal data.
 * - Pure, non-mutating migration from v0.9.0 to v1.0.0 and deterministic field-level diffing.
 */

export const SCHEMA_VERSION = '1.0.0';
export const LEGACY_SCHEMA_VERSION = '0.9.0';

export const ENTITY_TYPES = Object.freeze([
  'authority',
  'asset',
  'document',
  'location',
  'reportingPeriod',
]);

export const DATA_LAYERS = Object.freeze({
  OFFICIAL: 'official',
  DERIVED: 'derived',
  COMMUNITY: 'community_submitted',
});

export const DATA_LAYER_LIST = Object.freeze([
  DATA_LAYERS.OFFICIAL,
  DATA_LAYERS.DERIVED,
  DATA_LAYERS.COMMUNITY,
]);

export const DATA_LAYER_LABELS = Object.freeze({
  [DATA_LAYERS.OFFICIAL]: '[OFFICIAL]',
  [DATA_LAYERS.DERIVED]: '[DERIVED]',
  [DATA_LAYERS.COMMUNITY]: '[COMMUNITY]',
});

export const DATA_LAYER_DESCRIPTIONS = Object.freeze({
  [DATA_LAYERS.OFFICIAL]: 'Supported by published government orders, plans, or official portals.',
  [DATA_LAYERS.DERIVED]:
    'System-computed summaries, inferred boundaries, comparisons, timelines, or health checks (not official findings).',
  [DATA_LAYERS.COMMUNITY]:
    'Sanitized resident or maintainer submissions queued for editorial review (unverified until confirmed against official records).',
});

export const ASSET_TYPES = Object.freeze([
  'outfall',
  'trunk_drain',
  'secondary_drain',
  'box_culvert',
  'interceptor_segment',
  'retention_basin_outlet',
  'sluice_gate_segment',
]);

export const ASSET_TYPE_LABELS = Object.freeze({
  outfall: 'Stormwater Outfall',
  trunk_drain: 'Trunk Drain Segment',
  secondary_drain: 'Secondary Drain Segment',
  box_culvert: 'Box Culvert Crossing',
  interceptor_segment: 'Interceptor Segment',
  retention_basin_outlet: 'Retention Basin Outlet',
  sluice_gate_segment: 'Sluice Gate Maintenance Segment',
});

export const JURISDICTION_BASES = Object.freeze([
  'official_order',
  'official_handover_notice',
  'inferred_boundary',
  'disputed_overlap',
  'unassigned_missing',
]);

export const JURISDICTION_BASIS_LABELS = Object.freeze({
  official_order: 'Official Order (Confirmed)',
  official_handover_notice: 'Official Handover Notice (Confirmed)',
  inferred_boundary: 'Inferred Boundary (Not Officially Confirmed)',
  disputed_overlap: 'Conflicting / Disputed Overlap',
  unassigned_missing: 'Missing Official Assignment',
});

export const DOCUMENT_TYPES = Object.freeze([
  'jurisdiction_order',
  'maintenance_plan',
  'desilting_schedule',
  'handover_notice',
  'boundary_notification',
  'complaint_charter',
  'tender_summary',
  'corrigendum',
  'withdrawal_notice',
]);

export const DOCUMENT_TYPE_LABELS = Object.freeze({
  jurisdiction_order: 'Jurisdiction Order',
  maintenance_plan: 'Maintenance Plan',
  desilting_schedule: 'Desilting Schedule',
  handover_notice: 'Handover Notice',
  boundary_notification: 'Boundary Notification',
  complaint_charter: 'Complaint Charter',
  tender_summary: 'Tender / Work Summary',
  corrigendum: 'Corrigendum',
  withdrawal_notice: 'Withdrawal Notice',
});

export const RETRIEVAL_STATUSES = Object.freeze([
  'ok',
  'stale',
  'broken',
  'pending',
  'missing',
  'archived',
]);

export const MAINTENANCE_STATUSES = Object.freeze([
  'scheduled',
  'in_progress',
  'completed',
  'delayed',
  'missing_plan',
  'disputed',
]);

export const AUTHORITY_TYPES = Object.freeze([
  'municipal_swd',
  'irrigation_flood_control',
  'highway_authority',
  'railways_drainage',
  'pollution_control_board',
  'urban_development_authority',
]);

export const OUT_OF_SCOPE_NOTICE =
  'Directory notice: This tool provides no official certification, no legal entitlement decision, and no automatic government transaction. Sensitive critical-infrastructure details (internal schematics, SCADA/telemetry endpoints, gate override codes, restricted access points, and personal contact records) are excluded.';

/**
 * Keys forbidden across all stored, ingested, and exported records to prevent
 * accidental inclusion of sensitive critical infrastructure, PII, or out-of-scope claims.
 */
export const FORBIDDEN_SENSITIVE_KEYS = Object.freeze([
  'scadaEndpoint',
  'scadaUrl',
  'telemetryKey',
  'telemetryEndpoint',
  'plcAddress',
  'gateControlCode',
  'overrideCode',
  'floodgateOverride',
  'valvePassword',
  'restrictedSchematic',
  'subsurfaceBlueprint',
  'blueprintUrl',
  'securityVulnerability',
  'vulnerabilityNotes',
  'exactAccessPin',
  'cctvFeedUrl',
  'exactCoordinates',
  'latLng',
  'latitude',
  'longitude',
  'manholeAccessCode',
  'pumpRoomKey',
  'personalPhone',
  'personalEmail',
  'mobileNumber',
  'aadhaar',
  'aadhaarNumber',
  'pan',
  'panNumber',
  'homeAddress',
  'residentName',
  'complainantName',
  'officialCertification',
  'legalEntitlement',
  'autoSubmit',
  'autoTransaction',
  'complianceCertificate',
]);

const ENTITY_TYPE_ALIASES = Object.freeze({
  agency: 'authority',
  department: 'authority',
  drainage_asset: 'asset',
  outfall: 'asset',
  segment: 'asset',
  plan: 'document',
  order: 'document',
  notice: 'document',
  ward: 'location',
  catchment: 'location',
  zone: 'location',
  reporting_period: 'reportingPeriod',
  period: 'reportingPeriod',
  cycle: 'reportingPeriod',
});

const LAYER_ALIASES = Object.freeze({
  official: DATA_LAYERS.OFFICIAL,
  official_record: DATA_LAYERS.OFFICIAL,
  derived: DATA_LAYERS.DERIVED,
  computed: DATA_LAYERS.DERIVED,
  inferred: DATA_LAYERS.DERIVED,
  community: DATA_LAYERS.COMMUNITY,
  community_submitted: DATA_LAYERS.COMMUNITY,
  user_submitted: DATA_LAYERS.COMMUNITY,
});

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function cloneValue(value) {
  if (Array.isArray(value)) return value.map(cloneValue);
  if (isPlainObject(value)) {
    const out = {};
    for (const [key, val] of Object.entries(value)) {
      out[key] = cloneValue(val);
    }
    return out;
  }
  return value;
}

export function createProvenance({
  sourceName = '',
  sourceUrl = null,
  publishedAt = null,
  retrievedAt = null,
  lastVerifiedAt = null,
  documentVersion = '1.0.0',
  retrievalStatus = 'pending',
  checksumSha256 = null,
  supersededBy = null,
  notes = null,
} = {}) {
  return {
    sourceName: String(sourceName || '').trim(),
    sourceUrl: sourceUrl ? String(sourceUrl).trim() : null,
    publishedAt: publishedAt ? String(publishedAt).trim() : null,
    retrievedAt: retrievedAt ? String(retrievedAt).trim() : null,
    lastVerifiedAt: lastVerifiedAt ? String(lastVerifiedAt).trim() : null,
    documentVersion: String(documentVersion || '1.0.0').trim(),
    retrievalStatus: RETRIEVAL_STATUSES.includes(retrievalStatus) ? retrievalStatus : 'pending',
    checksumSha256: checksumSha256 ? String(checksumSha256).trim() : null,
    supersededBy: supersededBy ? String(supersededBy).trim() : null,
    notes: notes ? String(notes).trim() : null,
  };
}

export function createAuthority(input = {}) {
  return {
    id: String(input.id || '').trim(),
    entityType: 'authority',
    schemaVersion: SCHEMA_VERSION,
    dataLayer: input.dataLayer || DATA_LAYERS.OFFICIAL,
    name: String(input.name || '').trim(),
    shortCode: String(input.shortCode || '').trim(),
    authorityType: input.authorityType || 'municipal_swd',
    jurisdictionScope: String(input.jurisdictionScope || '').trim(),
    mandateSummary: String(input.mandateSummary || '').trim(),
    officialPortalUrl: input.officialPortalUrl || null,
    grievancePortalUrl: input.grievancePortalUrl || null,
    rtiPortalUrl: input.rtiPortalUrl || null,
    helplineLabel: input.helplineLabel || null,
    escalationTier: input.escalationTier || null,
    responseSlaDays: Number.isFinite(input.responseSlaDays) ? input.responseSlaDays : null,
    active: input.active !== false,
    provenance: createProvenance(input.provenance),
  };
}

export function createLocation(input = {}) {
  return {
    id: String(input.id || '').trim(),
    entityType: 'location',
    schemaVersion: SCHEMA_VERSION,
    dataLayer: input.dataLayer || DATA_LAYERS.OFFICIAL,
    code: String(input.code || '').trim(),
    name: String(input.name || '').trim(),
    catchmentName: String(input.catchmentName || '').trim(),
    municipalZone: String(input.municipalZone || '').trim(),
    wardsCovered: Array.isArray(input.wardsCovered) ? [...input.wardsCovered] : [],
    crossesWardBoundary: Boolean(input.crossesWardBoundary),
    crossesAgencyBoundary: Boolean(input.crossesAgencyBoundary),
    adjacentJurisdictions: Array.isArray(input.adjacentJurisdictions)
      ? [...input.adjacentJurisdictions]
      : [],
    boundaryNote: String(input.boundaryNote || '').trim(),
    sensitivityNotice:
      input.sensitivityNotice ||
      'Area-level administrative boundary only; precise access points and restricted blueprints excluded.',
    provenance: createProvenance(input.provenance),
  };
}

export function createReportingPeriod(input = {}) {
  return {
    id: String(input.id || '').trim(),
    entityType: 'reportingPeriod',
    schemaVersion: SCHEMA_VERSION,
    dataLayer: input.dataLayer || DATA_LAYERS.OFFICIAL,
    code: String(input.code || '').trim(),
    label: String(input.label || '').trim(),
    financialYear: String(input.financialYear || '').trim(),
    season: input.season || 'pre_monsoon',
    startDate: String(input.startDate || '').trim(),
    endDate: String(input.endDate || '').trim(),
    isActive: Boolean(input.isActive),
    provenance: createProvenance(input.provenance),
  };
}

export function createDocument(input = {}) {
  return {
    id: String(input.id || '').trim(),
    entityType: 'document',
    schemaVersion: SCHEMA_VERSION,
    dataLayer: input.dataLayer || DATA_LAYERS.OFFICIAL,
    logicalSeriesId: String(input.logicalSeriesId || input.id || '').trim(),
    title: String(input.title || '').trim(),
    documentType: input.documentType || 'maintenance_plan',
    referenceNumber: String(input.referenceNumber || '').trim(),
    issuingAuthorityId: input.issuingAuthorityId || null,
    reportingPeriodId: input.reportingPeriodId || null,
    locationIds: Array.isArray(input.locationIds) ? [...input.locationIds] : [],
    assetIds: Array.isArray(input.assetIds) ? [...input.assetIds] : [],
    summary: String(input.summary || '').trim(),
    effectiveFrom: input.effectiveFrom || null,
    effectiveTo: input.effectiveTo || null,
    status: input.status || 'current',
    archivedHistory: Array.isArray(input.archivedHistory)
      ? input.archivedHistory.map(cloneValue)
      : [],
    provenance: createProvenance(input.provenance),
  };
}

export function createAsset(input = {}) {
  const jurisdictionBasis = JURISDICTION_BASES.includes(input.jurisdictionBasis)
    ? input.jurisdictionBasis
    : 'unassigned_missing';
  const dataLayer =
    jurisdictionBasis === 'inferred_boundary'
      ? DATA_LAYERS.DERIVED
      : input.dataLayer || DATA_LAYERS.OFFICIAL;

  return {
    id: String(input.id || '').trim(),
    entityType: 'asset',
    schemaVersion: SCHEMA_VERSION,
    dataLayer,
    code: String(input.code || '').trim(),
    name: String(input.name || '').trim(),
    assetType: ASSET_TYPES.includes(input.assetType) ? input.assetType : 'trunk_drain',
    locationId: input.locationId || null,
    wardsCrossed: Array.isArray(input.wardsCrossed) ? [...input.wardsCrossed] : [],
    crossesWardBoundary:
      typeof input.crossesWardBoundary === 'boolean'
        ? input.crossesWardBoundary
        : Array.isArray(input.wardsCrossed) && input.wardsCrossed.length > 1,
    crossesAgencyBoundary: Boolean(input.crossesAgencyBoundary),
    managingAuthorityId:
      jurisdictionBasis === 'inferred_boundary' || jurisdictionBasis === 'unassigned_missing'
        ? null
        : input.managingAuthorityId || null,
    handoffAuthorityIds: Array.isArray(input.handoffAuthorityIds)
      ? [...input.handoffAuthorityIds]
      : [],
    candidateAuthorityIds: Array.isArray(input.candidateAuthorityIds)
      ? [...input.candidateAuthorityIds]
      : [],
    jurisdictionBasis,
    jurisdictionRationale: String(input.jurisdictionRationale || '').trim(),
    upstreamSegmentLabel: String(input.upstreamSegmentLabel || '').trim(),
    downstreamReceiverLabel: String(input.downstreamReceiverLabel || '').trim(),
    publicExtentSummary: String(input.publicExtentSummary || '').trim(),
    maintenancePlanId: input.maintenancePlanId || null,
    supportingDocumentIds: Array.isArray(input.supportingDocumentIds)
      ? [...input.supportingDocumentIds]
      : [],
    reportingPeriodId: input.reportingPeriodId || null,
    maintenanceStatus: MAINTENANCE_STATUSES.includes(input.maintenanceStatus)
      ? input.maintenanceStatus
      : 'missing_plan',
    maintenanceScheduleWindow: input.maintenanceScheduleWindow || null,
    maintenanceSummary: String(input.maintenanceSummary || '').trim(),
    complaintChannel: input.complaintChannel
      ? {
          channelName: String(input.complaintChannel.channelName || '').trim(),
          categoryLabel: String(input.complaintChannel.categoryLabel || '').trim(),
          portalUrl: input.complaintChannel.portalUrl || null,
          helplineLabel: input.complaintChannel.helplineLabel || null,
          escalationStep: String(input.complaintChannel.escalationStep || '').trim(),
          slaDays: Number.isFinite(input.complaintChannel.slaDays)
            ? input.complaintChannel.slaDays
            : null,
        }
      : null,
    conflictIds: Array.isArray(input.conflictIds) ? [...input.conflictIds] : [],
    statusUpdatedAt: input.statusUpdatedAt || null,
    provenance: createProvenance(input.provenance),
  };
}

/**
 * Returns true ONLY when asset responsibility is directly backed by an official record,
 * not an inferred boundary, disputed claim, or unassigned gap.
 */
export function hasOfficialResponsibilityBasis(asset) {
  if (!asset || asset.entityType !== 'asset') return false;
  const officialBasis =
    asset.jurisdictionBasis === 'official_order' ||
    asset.jurisdictionBasis === 'official_handover_notice';
  return Boolean(
    asset.dataLayer === DATA_LAYERS.OFFICIAL &&
      officialBasis &&
      asset.managingAuthorityId &&
      asset.provenance &&
      asset.provenance.sourceUrl &&
      asset.provenance.lastVerifiedAt,
  );
}

/**
 * Classifies how an asset's maintenance responsibility must be labelled in UI and exports.
 */
export function getResponsibilityClassification(asset) {
  if (!asset) {
    return {
      code: 'unassigned_missing',
      label: JURISDICTION_BASIS_LABELS.unassigned_missing,
      isOfficial: false,
      layer: DATA_LAYERS.DERIVED,
    };
  }
  if (asset.jurisdictionBasis === 'disputed_overlap' || (asset.conflictIds || []).length > 0) {
    return {
      code: 'disputed_overlap',
      label: JURISDICTION_BASIS_LABELS.disputed_overlap,
      isOfficial: false,
      layer: asset.dataLayer || DATA_LAYERS.OFFICIAL,
    };
  }
  if (asset.jurisdictionBasis === 'inferred_boundary') {
    return {
      code: 'inferred_boundary',
      label: JURISDICTION_BASIS_LABELS.inferred_boundary,
      isOfficial: false,
      layer: DATA_LAYERS.DERIVED,
    };
  }
  if (hasOfficialResponsibilityBasis(asset)) {
    return {
      code: asset.jurisdictionBasis,
      label: JURISDICTION_BASIS_LABELS[asset.jurisdictionBasis],
      isOfficial: true,
      layer: DATA_LAYERS.OFFICIAL,
    };
  }
  return {
    code: 'unassigned_missing',
    label: JURISDICTION_BASIS_LABELS.unassigned_missing,
    isOfficial: false,
    layer: asset.dataLayer || DATA_LAYERS.DERIVED,
  };
}

/**
 * Pure, immutable migration from legacy v0.9.0 records (flat provenance, aliased types,
 * legacy boundary flags) into normalized v1.0.0 schema.
 */
export function migrateRecordToCurrentVersion(record) {
  if (!isPlainObject(record)) {
    throw new TypeError('Record must be a plain object to migrate.');
  }
  const source = cloneValue(record);
  const rawType = String(source.entityType || source.type || '').trim();
  const entityType = ENTITY_TYPES.includes(rawType)
    ? rawType
    : ENTITY_TYPE_ALIASES[rawType.toLowerCase()] || rawType;

  const rawLayer = String(source.dataLayer || source.layer || DATA_LAYERS.OFFICIAL).trim();
  const dataLayer = LAYER_ALIASES[rawLayer.toLowerCase()] || DATA_LAYERS.OFFICIAL;

  if (source.schemaVersion === SCHEMA_VERSION && isPlainObject(source.provenance)) {
    return {
      ...source,
      entityType,
      dataLayer,
      schemaVersion: SCHEMA_VERSION,
      provenance: createProvenance(source.provenance),
    };
  }

  const provenance = isPlainObject(source.provenance)
    ? createProvenance(source.provenance)
    : createProvenance({
        sourceName: source.sourceName || source.source || 'Legacy migrated record',
        sourceUrl: source.sourceUrl || source.officialUrl || null,
        publishedAt: source.publishedAt || source.publishedDate || null,
        retrievedAt: source.retrievedAt || source.fetchedAt || null,
        lastVerifiedAt: source.lastVerifiedAt || source.lastVerified || null,
        documentVersion: source.documentVersion || source.docVersion || '0.9.0',
        retrievalStatus: source.retrievalStatus || source.healthStatus || 'stale',
        checksumSha256: source.checksumSha256 || source.checksum || null,
        supersededBy: source.supersededBy || null,
      });

  const base = {
    ...source,
    entityType,
    dataLayer,
    schemaVersion: SCHEMA_VERSION,
    provenance,
  };

  // Strip legacy flat provenance aliases after migration.
  [
    'type',
    'layer',
    'sourceName',
    'source',
    'sourceUrl',
    'officialUrl',
    'publishedDate',
    'fetchedAt',
    'lastVerified',
    'docVersion',
    'healthStatus',
    'checksum',
  ].forEach((legacyKey) => {
    delete base[legacyKey];
  });

  if (entityType === 'asset') {
    const legacyBasis = source.boundaryType || source.jurisdictionBasis;
    const jurisdictionBasis = JURISDICTION_BASES.includes(legacyBasis)
      ? legacyBasis
      : source.isInferred
        ? 'inferred_boundary'
        : source.managingAuthorityId
          ? 'official_order'
          : 'unassigned_missing';
    return createAsset({
      ...base,
      jurisdictionBasis,
      statusUpdatedAt: source.statusUpdatedAt || source.maintenanceUpdatedAt || null,
      wardsCrossed: source.wardsCrossed || source.wards || [],
      handoffAuthorityIds: source.handoffAuthorityIds || source.secondaryAuthorityIds || [],
    });
  }
  if (entityType === 'authority') return createAuthority(base);
  if (entityType === 'document') return createDocument(base);
  if (entityType === 'location') return createLocation(base);
  if (entityType === 'reportingPeriod') return createReportingPeriod(base);
  return base;
}

function flattenForDiff(value, prefix = '', out = {}) {
  if (Array.isArray(value)) {
    out[prefix] = JSON.stringify(value);
    return out;
  }
  if (isPlainObject(value)) {
    const keys = Object.keys(value).sort();
    if (keys.length === 0 && prefix) {
      out[prefix] = '{}';
      return out;
    }
    for (const key of keys) {
      if (key === 'archivedHistory') continue;
      const nextPrefix = prefix ? `${prefix}.${key}` : key;
      flattenForDiff(value[key], nextPrefix, out);
    }
    return out;
  }
  out[prefix] = value === undefined ? null : value;
  return out;
}

/**
 * Computes a deterministic, sorted field-level diff between two normalized record versions.
 */
export function diffRecordVersions(previousRecord, nextRecord) {
  const before = flattenForDiff(isPlainObject(previousRecord) ? previousRecord : {});
  const after = flattenForDiff(isPlainObject(nextRecord) ? nextRecord : {});
  const allKeys = Array.from(new Set([...Object.keys(before), ...Object.keys(after)])).sort();
  const changes = [];

  for (const field of allKeys) {
    const prevVal = Object.prototype.hasOwnProperty.call(before, field) ? before[field] : null;
    const nextVal = Object.prototype.hasOwnProperty.call(after, field) ? after[field] : null;
    if (prevVal !== nextVal) {
      changes.push({ field, before: prevVal, after: nextVal });
    }
  }
  return changes;
}
