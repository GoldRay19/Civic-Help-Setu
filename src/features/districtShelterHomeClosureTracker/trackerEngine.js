/**
 * @file trackerEngine.js
 * @description Joins normalized authority, location, effective-period, document,
 * recommendation, and status records into the Public District Shelter Home
 * Inspection Recommendation Closure Tracker; strictly separates published
 * recommendations from verified closures and separates official, derived, and
 * public-submission layers; exposes provenance & last-verified dates on every
 * material claim; and builds timelines, filters, low-bandwidth digests, and exports (#5614).
 */

import {
  CATALOG_REFERENCE_DATE,
  DATA_LAYERS,
  DOCUMENT_TYPE_LABELS,
  FINDING_CATEGORY_LABELS,
  HEALTH_STATES,
  HOME_CATEGORY_LABELS,
  OUT_OF_SCOPE_NOTICE,
  SEVERITY_BAND_LABELS,
  TRACKING_STATES,
  TRACKING_STATE_META,
  assertNoForbiddenOutOfScopeClaims,
} from './schemas.js';
import {
  assessRecordHealth,
  buildEditorialReviewQueue,
  diffRecordVersions,
  runSourceHealthChecks,
} from './ingestion.js';
import { ROLES, buildSafeExportBundle, csvSafeCell } from './privacy.js';

function buildCitation(record, labelFallback = 'Official Government Disclosure') {
  if (!record || !record.provenance) {
    return {
      recordId: record?.id || 'missing',
      referenceNumber: 'UNLINKED',
      sourceName: labelFallback,
      sourceUrl: '',
      publishedAt: '',
      retrievedAt: '',
      lastVerifiedDate: '',
      documentVersion: '',
      checksum: '',
      checksumUnavailableReason: 'Provenance record missing.',
      contentHash: '',
      retrievalStatus: 'missing_provenance',
      availabilityNote: 'Provenance record missing.',
    };
  }
  return {
    recordId: record.id,
    referenceNumber: record.provenance.referenceNumber || record.referenceNumber || record.id,
    sourceName: record.provenance.sourceName || labelFallback,
    sourceUrl: record.provenance.sourceUrl || '',
    publishedAt: record.provenance.publishedAt || '',
    retrievedAt: record.provenance.retrievedAt || '',
    lastVerifiedDate: record.provenance.lastVerifiedDate || '',
    documentVersion: record.provenance.documentVersion || '1.0.0',
    checksum: record.provenance.checksum || '',
    checksumUnavailableReason: record.provenance.checksumUnavailableReason || '',
    contentHash: record.provenance.contentHash || '',
    retrievalStatus: record.provenance.retrievalStatus || 'verified',
    availabilityNote: record.provenance.availabilityNote || '',
  };
}

function diffDays(startIso, endIso) {
  if (!startIso || !endIso) return null;
  const startMs = Date.parse(`${startIso.slice(0, 10)}T00:00:00Z`);
  const endMs = Date.parse(`${endIso.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) return null;
  return Math.floor((endMs - startMs) / 86_400_000);
}

function computeDerivedTrackerIndicators({
  recommendation,
  primaryStatus,
  recommendationDoc,
  authorityResponseDoc,
  followUpDoc,
  overallHealth,
  referenceDate,
}) {
  const hasConflict = overallHealth === HEALTH_STATES.CONFLICTING;
  const hasUnavailable = overallHealth === HEALTH_STATES.UNAVAILABLE;
  const hasMissing = overallHealth === HEALTH_STATES.MISSING_PROVENANCE;

  let indicatorStatus = 'computed';
  let withheldReason = '';
  if (hasConflict) {
    indicatorStatus = 'withheld_conflict';
    withheldReason =
      'Derived indicators withheld because active official authority and inspection committee records conflict.';
  } else if (hasUnavailable) {
    indicatorStatus = 'withheld_unavailable';
    withheldReason =
      'Derived indicators withheld because a linked official inspection or follow-up document is unavailable.';
  } else if (hasMissing) {
    indicatorStatus = 'withheld_missing_provenance';
    withheldReason =
      'Derived indicators withheld because official source URL or last-verified date is missing.';
  }

  const lastVerifiedDate = primaryStatus?.provenance?.lastVerifiedDate || '';
  const daysSinceLastVerification =
    indicatorStatus === 'computed' ? diffDays(lastVerifiedDate, referenceDate) : null;
  const daysSinceIssued =
    indicatorStatus === 'computed' ? diffDays(recommendation?.issuedDate, referenceDate) : null;
  const responseLagDays =
    indicatorStatus === 'computed' && primaryStatus?.authorityActionDate
      ? diffDays(recommendation?.issuedDate, primaryStatus.authorityActionDate)
      : null;

  const documentationCompleteness = {
    hasInitialInspection: Boolean(recommendationDoc),
    hasAuthorityResponse: Boolean(authorityResponseDoc),
    hasFollowUpInspection: Boolean(followUpDoc),
    hasVerifiedClosureMemo: Boolean(primaryStatus?.verifiedClosureRecorded && followUpDoc),
  };

  let trackingAdvisory =
    'Check the linked district inspection portal for updated action responses and follow-up visits.';
  if (hasConflict) {
    trackingAdvisory =
      'Conflicting official disclosures exist; inspect both authority and committee records side-by-side.';
  } else if (hasUnavailable || hasMissing) {
    trackingAdvisory =
      'Follow-up document unavailable or provenance incomplete; closure cannot be inferred.';
  } else if (primaryStatus?.trackingState === TRACKING_STATES.VERIFIED_CLOSURE) {
    trackingAdvisory =
      'Subsequent inspection document verified closure of this recommendation; Civic Help Setu does not certify overall shelter facility safety.';
  } else if (primaryStatus?.trackingState === TRACKING_STATES.AUTHORITY_RESPONSE_RECORDED) {
    trackingAdvisory =
      'Responsible authority recorded an action date, but independent follow-up inspection is still required before closure is verified.';
  } else if (primaryStatus?.trackingState === TRACKING_STATES.FOLLOW_UP_PENDING_VERIFICATION) {
    trackingAdvisory =
      'Subsequent inspection recorded partial progress; follow-up closure remains pending.';
  } else if (primaryStatus?.trackingState === TRACKING_STATES.RECOMMENDATION_PUBLISHED) {
    trackingAdvisory =
      'Published recommendation has no recorded authority action response or subsequent inspection yet.';
  }

  return {
    dataLayer: DATA_LAYERS.DERIVED,
    isOfficialFact: false,
    isEstimate: true,
    doesNotCertifySafety: true,
    indicatorStatus,
    withheldReason,
    daysSinceLastVerification,
    daysSinceIssued,
    responseLagDays,
    documentationCompleteness,
    trackingAdvisory,
  };
}

/**
 * Builds the complete tracker snapshot separating recommendations from verified closures,
 * separating official/derived/public layers, and exposing provenance on every material claim.
 */
export function buildShelterClosureSnapshot(
  dataset,
  {
    referenceDate = dataset.referenceDate || CATALOG_REFERENCE_DATE,
    publicSubmissions = null,
    reviewOverrides = [],
  } = {},
) {
  assertNoForbiddenOutOfScopeClaims(dataset, 'DistrictShelterClosureDataset');

  const mergedDataset = {
    ...dataset,
    publicSubmissions: publicSubmissions || dataset.publicSubmissions || [],
  };

  const health = runSourceHealthChecks(mergedDataset, { referenceDate });
  const authMap = new Map((mergedDataset.authorities || []).map((a) => [a.id, a]));
  const locMap = new Map((mergedDataset.locations || []).map((l) => [l.id, l]));
  const epMap = new Map((mergedDataset.effectivePeriods || []).map((p) => [p.id, p]));
  const docMap = new Map((mergedDataset.documents || []).map((d) => [d.id, d]));

  const docsByRecommendation = new Map();
  for (const doc of mergedDataset.documents || []) {
    if (doc.provenance?.supersededBy) continue;
    if (!doc.recommendationId) continue;
    const list = docsByRecommendation.get(doc.recommendationId) || [];
    list.push(doc);
    docsByRecommendation.set(doc.recommendationId, list);
  }

  const statusesByRecommendation = new Map();
  for (const status of mergedDataset.statuses || []) {
    if (status.provenance?.supersededBy) continue;
    const list = statusesByRecommendation.get(status.recommendationId) || [];
    list.push(status);
    statusesByRecommendation.set(status.recommendationId, list);
  }

  const trackingCounts = {
    [TRACKING_STATES.RECOMMENDATION_PUBLISHED]: 0,
    [TRACKING_STATES.AUTHORITY_RESPONSE_RECORDED]: 0,
    [TRACKING_STATES.FOLLOW_UP_PENDING_VERIFICATION]: 0,
    [TRACKING_STATES.VERIFIED_CLOSURE]: 0,
    [TRACKING_STATES.UNVERIFIED]: 0,
  };

  const healthOrder = [
    HEALTH_STATES.CONFLICTING,
    HEALTH_STATES.MISSING_PROVENANCE,
    HEALTH_STATES.UNAVAILABLE,
    HEALTH_STATES.STALE,
    HEALTH_STATES.REVIEW_DUE_SOON,
    HEALTH_STATES.HEALTHY,
  ];

  const items = (mergedDataset.recommendations || []).map((recommendation) => {
    const location = locMap.get(recommendation.locationId) || null;
    const responsibleAuthority = authMap.get(recommendation.responsibleAuthorityId) || null;
    const oversightAuthority = authMap.get(recommendation.oversightAuthorityId) || null;
    const effectivePeriod = epMap.get(recommendation.effectivePeriodId) || null;

    const documents = (docsByRecommendation.get(recommendation.id) || []).sort((a, b) =>
      String(b.provenance?.publishedAt || '').localeCompare(String(a.provenance?.publishedAt || '')),
    );
    const statuses = (statusesByRecommendation.get(recommendation.id) || []).sort((a, b) =>
      String(b.provenance?.lastVerifiedDate || '').localeCompare(
        String(a.provenance?.lastVerifiedDate || ''),
      ),
    );
    const conflictRecord =
      health.conflicts.find((c) => c.recommendationId === recommendation.id) || null;
    const primaryStatus = statuses[0] || null;

    const recommendationDoc =
      docMap.get(
        primaryStatus?.recommendationDocumentId || recommendation.sourceInspectionDocumentId,
      ) || null;
    const authorityResponseDoc = primaryStatus?.authorityResponseDocumentId
      ? docMap.get(primaryStatus.authorityResponseDocumentId) || null
      : null;
    const followUpDoc = primaryStatus?.followUpInspectionDocumentId
      ? docMap.get(primaryStatus.followUpInspectionDocumentId) || null
      : null;

    const recHealth =
      health.healthByRecordId[recommendation.id]?.healthState || HEALTH_STATES.HEALTHY;
    const statusHealths = statuses.map(
      (s) => health.healthByRecordId[s.id]?.healthState || HEALTH_STATES.MISSING_PROVENANCE,
    );
    const docHealths = documents.map(
      (d) => health.healthByRecordId[d.id]?.healthState || HEALTH_STATES.MISSING_PROVENANCE,
    );
    const candidateStates = [recHealth, ...statusHealths, ...docHealths];
    const overallHealth =
      healthOrder.find((state) => candidateStates.includes(state)) || HEALTH_STATES.HEALTHY;

    const effectiveTrackingState =
      conflictRecord ||
      overallHealth === HEALTH_STATES.UNAVAILABLE ||
      overallHealth === HEALTH_STATES.MISSING_PROVENANCE ||
      !primaryStatus
        ? TRACKING_STATES.UNVERIFIED
        : primaryStatus.trackingState;

    const verifiedClosureRecorded =
      effectiveTrackingState === TRACKING_STATES.VERIFIED_CLOSURE &&
      Boolean(primaryStatus?.verifiedClosureRecorded) &&
      Boolean(followUpDoc);

    trackingCounts[effectiveTrackingState] += 1;

    const materialClaims = [
      {
        claimType: 'Published Inspection Recommendation',
        claimValue: `${recommendation.recommendationCode}: ${recommendation.title} (Issued ${recommendation.issuedDate})`,
        dataLayer: DATA_LAYERS.OFFICIAL,
        citation: buildCitation(recommendationDoc || recommendation, 'Inspection Recommendation'),
      },
      {
        claimType: 'Responsible Authority Response & Action Date',
        claimValue: primaryStatus?.authorityActionDate
          ? `Action recorded on ${primaryStatus.authorityActionDate} (${authorityResponseDoc?.referenceNumber || 'See status notice'})`
          : 'No responsible authority action response recorded yet',
        dataLayer: DATA_LAYERS.OFFICIAL,
        citation: buildCitation(
          authorityResponseDoc || primaryStatus || recommendation,
          'Responsible Authority Response',
        ),
      },
      {
        claimType: 'Subsequent Inspection / Verified Closure Status',
        claimValue: verifiedClosureRecorded
          ? `Verified Closure on ${primaryStatus.followUpInspectionDate} (${followUpDoc.referenceNumber})`
          : TRACKING_STATE_META[effectiveTrackingState]?.label || effectiveTrackingState,
        dataLayer: DATA_LAYERS.OFFICIAL,
        citation: buildCitation(
          followUpDoc || primaryStatus || recommendation,
          'Subsequent Inspection / Closure Status',
        ),
      },
      {
        claimType: 'Shelter Home Jurisdiction & Public Enquiry Desk',
        claimValue: `${location?.homeName || 'Unknown'} (${location?.facilityCode || ''}) · ${location?.publicEnquiryDesk?.deskTitle || 'Official Desk'}`,
        dataLayer: DATA_LAYERS.OFFICIAL,
        citation: buildCitation(location, 'District Shelter Home Registry'),
      },
    ];

    const derived = computeDerivedTrackerIndicators({
      recommendation,
      primaryStatus,
      recommendationDoc,
      authorityResponseDoc,
      followUpDoc,
      overallHealth,
      referenceDate,
    });

    const archivedSnapshots = [];
    for (const rec of [recommendation, ...statuses, ...documents]) {
      const history = Array.isArray(rec.archivedHistory) ? rec.archivedHistory : [];
      for (const snap of history) {
        archivedSnapshots.push({
          seriesId: rec.logicalSeriesId,
          entityType: rec.entityType,
          previousRecord: snap,
          currentRecord: rec,
          diffs: diffRecordVersions(snap, rec),
        });
      }
    }

    const communityNotes = (mergedDataset.publicSubmissions || []).filter(
      (sub) => sub.recommendationId === recommendation.id,
    );

    return {
      recommendation,
      location,
      responsibleAuthority,
      oversightAuthority,
      effectivePeriod,
      primaryStatus,
      statuses,
      documents,
      recommendationDoc,
      authorityResponseDoc,
      followUpDoc,
      effectiveTrackingState,
      verifiedClosureRecorded,
      overallHealth,
      conflict: conflictRecord,
      materialClaims,
      derived,
      archivedSnapshots,
      communityNotes,
      homeCategoryLabel: HOME_CATEGORY_LABELS[location?.homeCategory] || location?.homeCategory || '',
      findingCategoryLabel:
        FINDING_CATEGORY_LABELS[recommendation.findingCategory] || recommendation.findingCategory,
      severityLabel:
        SEVERITY_BAND_LABELS[recommendation.severityBand] || recommendation.severityBand,
    };
  });

  const timeline = [];
  for (const item of items) {
    for (const doc of item.documents) {
      const healthInfo = health.healthByRecordId[doc.id] || assessRecordHealth(doc, { referenceDate });
      const eventDate =
        doc.followUpInspectionDate ||
        doc.actionRecordedDate ||
        doc.inspectionDate ||
        doc.provenance?.publishedAt ||
        referenceDate;
      timeline.push({
        id: `tl-doc-${doc.id}`,
        recommendationId: item.recommendation.id,
        recommendationCode: item.recommendation.recommendationCode,
        homeName: item.location?.homeName || '',
        district: item.location?.district || '',
        timestamp: eventDate,
        eventKind: DOCUMENT_TYPE_LABELS[doc.documentType] || doc.documentType,
        title: doc.title,
        summary: doc.summary,
        dataLayer: DATA_LAYERS.OFFICIAL,
        healthState: healthInfo.healthState,
        citation: buildCitation(doc),
      });
    }
    for (const status of item.statuses) {
      const healthInfo =
        health.healthByRecordId[status.id] || assessRecordHealth(status, { referenceDate });
      timeline.push({
        id: `tl-status-${status.id}`,
        recommendationId: item.recommendation.id,
        recommendationCode: item.recommendation.recommendationCode,
        homeName: item.location?.homeName || '',
        district: item.location?.district || '',
        timestamp: status.provenance?.publishedAt || status.effectiveFrom || referenceDate,
        eventKind: status.verifiedClosureRecorded
          ? 'Verified Closure Recorded'
          : 'Authority / Committee Tracking Update',
        title: TRACKING_STATE_META[status.trackingState]?.label || status.trackingState,
        summary: status.statusSummary,
        dataLayer: DATA_LAYERS.OFFICIAL,
        healthState: healthInfo.healthState,
        citation: buildCitation(status),
      });
    }
    for (const arch of item.archivedSnapshots) {
      timeline.push({
        id: `tl-arch-${arch.previousRecord.id}`,
        recommendationId: item.recommendation.id,
        recommendationCode: item.recommendation.recommendationCode,
        homeName: item.location?.homeName || '',
        district: item.location?.district || '',
        timestamp: arch.previousRecord.provenance?.publishedAt || referenceDate,
        eventKind: `Archived v${arch.previousRecord.provenance?.documentVersion || '1.0.0'}`,
        title: `Superseded by ${arch.currentRecord.id} (v${arch.currentRecord.provenance?.documentVersion})`,
        summary: `${arch.diffs.length} field/provenance change(s) preserved in history.`,
        dataLayer: DATA_LAYERS.OFFICIAL,
        healthState: HEALTH_STATES.HEALTHY,
        citation: buildCitation(arch.previousRecord),
      });
    }
  }

  timeline.sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp)));

  const moderationQueue = buildEditorialReviewQueue(mergedDataset, {
    referenceDate,
    publicSubmissions: mergedDataset.publicSubmissions,
    existingOverrides: reviewOverrides,
    healthReport: health,
  });

  const filterOptions = {
    states: Array.from(new Set(items.map((i) => i.location?.state).filter(Boolean))).sort(),
    homeCategories: Object.keys(HOME_CATEGORY_LABELS),
    findingCategories: Object.keys(FINDING_CATEGORY_LABELS),
    trackingStates: Object.keys(TRACKING_STATE_META),
    healthStates: Object.values(HEALTH_STATES),
  };

  return {
    schemaVersion: mergedDataset.schemaVersion,
    referenceDate,
    disclaimer: OUT_OF_SCOPE_NOTICE,
    items,
    timeline,
    health,
    trackingCounts,
    moderationQueue,
    publicSubmissions: mergedDataset.publicSubmissions,
    filterOptions,
  };
}

/**
 * Filters recommendation closure items by text query, state, shelter category,
 * finding category, tracking state, and source health (stale/missing visible by default).
 */
export function filterTrackerRecommendations(
  items = [],
  {
    query = '',
    state = 'all',
    homeCategory = 'all',
    findingCategory = 'all',
    trackingState = 'all',
    healthState = 'all',
    hideStaleOrMissing = false,
  } = {},
) {
  const q = String(query || '').trim().toLowerCase();

  return items.filter((item) => {
    if (state !== 'all' && item.location?.state !== state) return false;
    if (homeCategory !== 'all' && item.location?.homeCategory !== homeCategory) return false;
    if (findingCategory !== 'all' && item.recommendation.findingCategory !== findingCategory) {
      return false;
    }
    if (trackingState !== 'all' && item.effectiveTrackingState !== trackingState) return false;
    if (healthState !== 'all' && item.overallHealth !== healthState) return false;
    if (
      hideStaleOrMissing &&
      [
        HEALTH_STATES.STALE,
        HEALTH_STATES.UNAVAILABLE,
        HEALTH_STATES.MISSING_PROVENANCE,
        HEALTH_STATES.CONFLICTING,
      ].includes(item.overallHealth)
    ) {
      return false;
    }

    if (!q) return true;
    const haystack = [
      item.recommendation.recommendationCode,
      item.recommendation.title,
      item.recommendation.recommendationSummary,
      item.recommendation.inspectionReferenceNumber,
      item.location?.homeName,
      item.location?.facilityCode,
      item.location?.district,
      item.location?.state,
      item.responsibleAuthority?.name,
      item.responsibleAuthority?.shortName,
      ...item.documents.map((d) => `${d.title} ${d.referenceNumber}`),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    return haystack.includes(q);
  });
}

/**
 * Generates a compact plain-text brief for low-bandwidth / Save-Data users,
 * separating recommendation vs verified closure and preserving source URLs,
 * checksums, last-verified dates, and out-of-scope disclaimers.
 */
export function buildLowBandwidthTrackerDigest(item) {
  if (!item) return '';
  const desk = item.location?.publicEnquiryDesk || {};
  const lines = [
    `${item.recommendation.recommendationCode}: ${item.recommendation.title}`,
    `Shelter Home: ${item.location?.homeName || 'N/A'} (${item.location?.facilityCode || ''}) | ${item.location?.district || ''}, ${item.location?.state || ''}`,
    `Responsible Authority: ${item.responsibleAuthority?.name || 'N/A'}`,
    `Published Recommendation Date: ${item.recommendation.issuedDate} (Target: ${item.recommendation.targetActionDate || 'N/A'})`,
    `Authority Action Date: ${item.primaryStatus?.authorityActionDate || 'None recorded'}`,
    `Follow-Up Inspection Date: ${item.primaryStatus?.followUpInspectionDate || 'None recorded'}`,
    `Closure Tracking State (Official): ${TRACKING_STATE_META[item.effectiveTrackingState]?.label || item.effectiveTrackingState} | Verified Closure Recorded: ${item.verifiedClosureRecorded ? 'YES' : 'NO'}`,
    `Source Health: ${item.overallHealth}`,
    `Public Enquiry Desk: ${desk.deskTitle || 'N/A'} | ${desk.deskEmail || 'See portal'} | ${desk.officeHours || ''}`,
    `Derived Note (Not Official Fact): ${item.derived.indicatorStatus === 'computed' ? item.derived.trackingAdvisory : item.derived.withheldReason}`,
    'Material Claim Provenance:',
    ...item.materialClaims.map(
      (claim) =>
        `- ${claim.claimType}: ${claim.citation.sourceName} [${claim.citation.referenceNumber}] | Verified: ${claim.citation.lastVerifiedDate || 'Missing'} | URL: ${claim.citation.sourceUrl || 'Unavailable'} | Checksum: ${claim.citation.checksum || claim.citation.checksumUnavailableReason || 'Unavailable'}`,
    ),
    OUT_OF_SCOPE_NOTICE,
  ];
  return lines.join('\n');
}

/**
 * Exports filtered tracker entries as RFC-4180 formula-safe CSV preserving source URLs,
 * action/follow-up dates, checksums, last-verified dates, and disclaimers.
 */
export function exportTrackerCsv(items = []) {
  const headers = [
    'recommendation_id',
    'recommendation_code',
    'recommendation_title',
    'shelter_home_code',
    'shelter_home_name',
    'district',
    'state',
    'responsible_authority',
    'issued_date',
    'authority_action_date',
    'follow_up_inspection_date',
    'tracking_state_official',
    'verified_closure_recorded',
    'source_health',
    'last_verified_date',
    'document_version',
    'source_url',
    'checksum',
    'disclaimer',
  ];

  const rows = [headers.join(',')];

  for (const item of items) {
    const closureCitation = item.materialClaims[2]?.citation || item.materialClaims[0]?.citation || {};
    rows.push(
      [
        item.recommendation.id,
        item.recommendation.recommendationCode,
        item.recommendation.title,
        item.location?.facilityCode || '',
        item.location?.homeName || '',
        item.location?.district || '',
        item.location?.state || '',
        item.responsibleAuthority?.name || '',
        item.recommendation.issuedDate || '',
        item.primaryStatus?.authorityActionDate || 'NONE_RECORDED',
        item.primaryStatus?.followUpInspectionDate || 'NONE_RECORDED',
        item.effectiveTrackingState,
        item.verifiedClosureRecorded ? 'true' : 'false',
        item.overallHealth,
        closureCitation.lastVerifiedDate || 'MISSING',
        closureCitation.documentVersion || '',
        closureCitation.sourceUrl || 'UNAVAILABLE',
        closureCitation.checksum || closureCitation.checksumUnavailableReason || 'UNAVAILABLE',
        OUT_OF_SCOPE_NOTICE,
      ]
        .map(csvSafeCell)
        .join(','),
    );
  }

  return rows.join('\n');
}

/**
 * Exports a layer-separated JSON bundle with full provenance, retention policy, and disclaimers.
 */
export function exportTrackerJson(
  snapshot,
  { includePublicSubmissions = false, role = ROLES.PUBLIC_VIEWER, exportedAt } = {},
) {
  const officialRecords = snapshot.items.map((item) => ({
    recommendationId: item.recommendation.id,
    recommendationCode: item.recommendation.recommendationCode,
    title: item.recommendation.title,
    facilityCode: item.location?.facilityCode || '',
    homeName: item.location?.homeName || '',
    district: item.location?.district || '',
    state: item.location?.state || '',
    responsibleAuthority: item.responsibleAuthority?.name || '',
    effectivePeriod: item.effectivePeriod?.label || '',
    issuedDate: item.recommendation.issuedDate,
    authorityActionDate: item.primaryStatus?.authorityActionDate || null,
    followUpInspectionDate: item.primaryStatus?.followUpInspectionDate || null,
    trackingState: item.effectiveTrackingState,
    verifiedClosureRecorded: item.verifiedClosureRecorded,
    publicEnquiryDesk: item.location?.publicEnquiryDesk || {},
    sourceReferences: item.materialClaims.map((claim) => ({
      claimType: claim.claimType,
      sourceName: claim.citation.sourceName,
      sourceUrl: claim.citation.sourceUrl,
      referenceNumber: claim.citation.referenceNumber,
      documentVersion: claim.citation.documentVersion,
      retrievedAt: claim.citation.retrievedAt,
      lastVerifiedDate: claim.citation.lastVerifiedDate,
      checksum: claim.citation.checksum,
      checksumUnavailableReason: claim.citation.checksumUnavailableReason,
      retrievalStatus: claim.citation.retrievalStatus,
    })),
  }));

  const derivedIndicators = snapshot.items.map((item) => ({
    recommendationId: item.recommendation.id,
    overallHealth: item.overallHealth,
    ...item.derived,
    sourceReferences: item.materialClaims.map((c) => ({
      sourceUrl: c.citation.sourceUrl,
      lastVerifiedDate: c.citation.lastVerifiedDate,
    })),
  }));

  const bundle = buildSafeExportBundle({
    officialRecords,
    derivedIndicators,
    publicSubmissions: snapshot.publicSubmissions,
    includePublicSubmissions,
    role,
    exportedAt,
  });

  return JSON.stringify(bundle, null, 2);
}
