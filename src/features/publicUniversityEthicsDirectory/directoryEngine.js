/**
 * @file directoryEngine.js
 * @description Joins normalized authority, location, committee, document, status,
 * and effective-period records into the Public University Research Ethics Committee
 * Directory; separates official records, derived indicators, and public submissions;
 * exposes provenance & last-verified dates on every material claim; and builds
 * timelines, multi-criteria filters, low-bandwidth digests, and public exports (#5612).
 */

import {
  CATALOG_REFERENCE_DATE,
  COMMITTEE_TYPE_LABELS,
  DATA_LAYERS,
  DOCUMENT_TYPE_LABELS,
  DOCUMENT_TYPES,
  HEALTH_STATES,
  OUT_OF_SCOPE_NOTICE,
  PROCESS_STATE_META,
  PROCESS_STATES,
  RECOGNITION_STATUS_LABELS,
  RECOGNITION_STATUSES,
  STUDY_REVIEW_SCOPE_LABELS,
  assertNoForbiddenOutOfScopeClaims,
} from './schemas.js';
import {
  assessRecordHealth,
  buildEditorialReviewQueue,
  diffRecordVersions,
  runSourceHealthChecks,
} from './ingestion.js';
import { ROLES, buildSafeExportBundle, csvSafeCell } from './privacy.js';

function buildCitation(record, labelFallback = 'Official Institutional Disclosure') {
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

function computeDerivedCommitteeIndicators({
  primaryStatus,
  activeStatuses,
  documents,
  committee,
  effectivePeriod,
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
      'Derived indicators withheld because active official institutional and statutory sources disagree.';
  } else if (hasUnavailable) {
    indicatorStatus = 'withheld_unavailable';
    withheldReason =
      'Derived indicators withheld because an official committee document or status endpoint is unavailable.';
  } else if (hasMissing) {
    indicatorStatus = 'withheld_missing_provenance';
    withheldReason =
      'Derived indicators withheld because official source provenance or last-verified date is missing.';
  }

  const lastVerifiedDate = primaryStatus?.provenance?.lastVerifiedDate || '';
  const daysSinceLastVerification =
    indicatorStatus === 'computed' && lastVerifiedDate && referenceDate
      ? Math.floor(
          (Date.parse(`${referenceDate}T00:00:00Z`) - Date.parse(`${lastVerifiedDate}T00:00:00Z`)) /
            86_400_000,
        )
      : null;

  const meetingDocs = documents.filter((d) => d.documentType === DOCUMENT_TYPES.MEETING_NOTICE);
  const upcomingMeetingDoc =
    meetingDocs
      .filter((d) => d.meetingDate && d.meetingDate >= referenceDate)
      .sort((a, b) => a.meetingDate.localeCompare(b.meetingDate))[0] || null;

  const daysUntilSubmissionCutoff =
    indicatorStatus === 'computed' && upcomingMeetingDoc?.submissionCutoffDate
      ? Math.ceil(
          (Date.parse(`${upcomingMeetingDoc.submissionCutoffDate}T00:00:00Z`) -
            Date.parse(`${referenceDate}T00:00:00Z`)) /
            86_400_000,
        )
      : null;

  const isEffectivePeriodExpired =
    Boolean(effectivePeriod?.effectiveTo) && effectivePeriod.effectiveTo < referenceDate;

  const evidenceCompleteness = {
    hasSubmissionSop: documents.some((d) => d.documentType === DOCUMENT_TYPES.SUBMISSION_SOP),
    hasMeetingNotice: meetingDocs.length > 0,
    hasPublicProcessContact: Boolean(committee?.publicProcessContact?.deskTitle),
    hasRegistrationRef: Boolean(committee?.registrationReference),
  };

  let routingNote =
    'Confirm submission packet format, fee-waiver norms, and upcoming agenda cutoffs directly with the committee secretariat.';
  if (hasConflict) {
    routingNote =
      'Official university and statutory registry notices conflict; review both side-by-side and contact the institutional secretariat before submitting.';
  } else if (hasUnavailable || hasMissing) {
    routingNote =
      'Official documentation is unavailable or missing verification dates; contact the public process desk directly.';
  } else if (primaryStatus?.processState === PROCESS_STATES.RECONSTITUTION_OR_PAUSED) {
    routingNote =
      'Committee intake is paused or under reconstitution; inquire with the secretariat regarding interim or alternate review arrangements.';
  } else if (upcomingMeetingDoc?.submissionCutoffDate) {
    routingNote = `Next published meeting (${upcomingMeetingDoc.meetingDate}) lists procedural submission cutoff on ${upcomingMeetingDoc.submissionCutoffDate}.`;
  }

  return {
    dataLayer: DATA_LAYERS.DERIVED,
    isOfficialFact: false,
    isEstimate: true,
    doesNotApproveResearch: true,
    indicatorStatus,
    withheldReason,
    daysSinceLastVerification,
    daysUntilSubmissionCutoff,
    isEffectivePeriodExpired,
    activeStatusCount: activeStatuses.length,
    evidenceCompleteness,
    routingNote,
  };
}

/**
 * Builds the complete directory snapshot separating official records, derived indicators,
 * and unverified public submissions, with provenance on every material claim.
 */
export function buildEthicsDirectorySnapshot(
  dataset,
  {
    referenceDate = dataset.referenceDate || CATALOG_REFERENCE_DATE,
    publicSubmissions = null,
    reviewOverrides = [],
  } = {},
) {
  assertNoForbiddenOutOfScopeClaims(dataset, 'PublicUniversityEthicsDataset');

  const mergedDataset = {
    ...dataset,
    publicSubmissions: publicSubmissions || dataset.publicSubmissions || [],
  };

  const health = runSourceHealthChecks(mergedDataset, { referenceDate });
  const authMap = new Map((mergedDataset.authorities || []).map((a) => [a.id, a]));
  const locMap = new Map((mergedDataset.locations || []).map((l) => [l.id, l]));
  const epMap = new Map((mergedDataset.effectivePeriods || []).map((p) => [p.id, p]));

  const docsByCommittee = new Map();
  for (const doc of mergedDataset.documents || []) {
    if (doc.provenance?.supersededBy) continue;
    const list = docsByCommittee.get(doc.committeeId) || [];
    list.push(doc);
    docsByCommittee.set(doc.committeeId, list);
  }

  const statusesByCommittee = new Map();
  for (const status of mergedDataset.statuses || []) {
    if (status.provenance?.supersededBy) continue;
    const list = statusesByCommittee.get(status.committeeId) || [];
    list.push(status);
    statusesByCommittee.set(status.committeeId, list);
  }

  const processCounts = {
    [PROCESS_STATES.ACCEPTING_SUBMISSIONS]: 0,
    [PROCESS_STATES.SCHEDULED_REVIEW_CYCLE]: 0,
    [PROCESS_STATES.RECONSTITUTION_OR_PAUSED]: 0,
    [PROCESS_STATES.UNVERIFIED]: 0,
  };

  const healthOrder = [
    HEALTH_STATES.CONFLICTING,
    HEALTH_STATES.MISSING_PROVENANCE,
    HEALTH_STATES.UNAVAILABLE,
    HEALTH_STATES.STALE,
    HEALTH_STATES.REVIEW_DUE_SOON,
    HEALTH_STATES.HEALTHY,
  ];

  const committeeItems = (mergedDataset.committees || []).map((committee) => {
    const authority = authMap.get(committee.authorityId) || null;
    const location = locMap.get(committee.locationId) || null;
    const effectivePeriod = epMap.get(committee.effectivePeriodId) || null;
    const documents = (docsByCommittee.get(committee.id) || []).sort((a, b) =>
      String(b.provenance?.publishedAt || '').localeCompare(String(a.provenance?.publishedAt || '')),
    );
    const statuses = (statusesByCommittee.get(committee.id) || []).sort((a, b) =>
      String(b.provenance?.lastVerifiedDate || '').localeCompare(
        String(a.provenance?.lastVerifiedDate || ''),
      ),
    );
    const verifiedStatuses = statuses.filter(
      (s) => s.provenance?.retrievalStatus === 'verified',
    );
    const conflictRecord = health.conflicts.find((c) => c.committeeId === committee.id) || null;
    const primaryStatus = statuses[0] || null;

    const committeeHealth =
      health.healthByRecordId[committee.id]?.healthState || HEALTH_STATES.HEALTHY;
    const statusHealths = statuses.map(
      (s) => health.healthByRecordId[s.id]?.healthState || HEALTH_STATES.MISSING_PROVENANCE,
    );
    const docHealths = documents.map(
      (d) => health.healthByRecordId[d.id]?.healthState || HEALTH_STATES.MISSING_PROVENANCE,
    );
    const candidateStates = [committeeHealth, ...statusHealths, ...docHealths];
    const overallHealth =
      healthOrder.find((state) => candidateStates.includes(state)) || HEALTH_STATES.HEALTHY;

    const effectiveProcessState =
      conflictRecord ||
      overallHealth === HEALTH_STATES.UNAVAILABLE ||
      overallHealth === HEALTH_STATES.MISSING_PROVENANCE ||
      !primaryStatus
        ? PROCESS_STATES.UNVERIFIED
        : primaryStatus.processState;

    const effectiveRecognitionStatus =
      conflictRecord ||
      overallHealth === HEALTH_STATES.MISSING_PROVENANCE ||
      !primaryStatus
        ? RECOGNITION_STATUSES.UNVERIFIED
        : primaryStatus.recognitionStatus;

    processCounts[effectiveProcessState] += 1;

    const sopDoc =
      documents.find((d) => d.documentType === DOCUMENT_TYPES.SUBMISSION_SOP) ||
      documents[0] ||
      null;
    const meetingDoc =
      documents.find((d) => d.documentType === DOCUMENT_TYPES.MEETING_NOTICE) || null;

    const materialClaims = [
      {
        claimType: 'Committee Process & Review Cycle Status',
        claimValue: PROCESS_STATE_META[effectiveProcessState]?.label || effectiveProcessState,
        dataLayer: DATA_LAYERS.OFFICIAL,
        citation: buildCitation(primaryStatus, 'Official Committee Status Notice'),
      },
      {
        claimType: 'Institutional / Statutory Recognition Status',
        claimValue:
          RECOGNITION_STATUS_LABELS[effectiveRecognitionStatus] || effectiveRecognitionStatus,
        dataLayer: DATA_LAYERS.OFFICIAL,
        citation: buildCitation(primaryStatus || committee, 'Official Registration Disclosure'),
      },
      {
        claimType: 'Published Submission Guidance / SOP',
        claimValue: sopDoc ? `${sopDoc.title} (${sopDoc.referenceNumber})` : 'No published SOP linked',
        dataLayer: DATA_LAYERS.OFFICIAL,
        citation: buildCitation(sopDoc, 'Published Submission Guidance'),
      },
      {
        claimType: 'Meeting & Cutoff Notice',
        claimValue: meetingDoc
          ? `${meetingDoc.title}${meetingDoc.meetingDate ? ` · Meeting: ${meetingDoc.meetingDate}` : ''}`
          : 'No active meeting notice linked',
        dataLayer: DATA_LAYERS.OFFICIAL,
        citation: buildCitation(meetingDoc, 'Committee Meeting Notice'),
      },
      {
        claimType: 'Public Process Contact Desk',
        claimValue: `${committee.publicProcessContact?.deskTitle || 'Secretariat'} (${committee.publicProcessContact?.deskEmail || 'See portal'})`,
        dataLayer: DATA_LAYERS.OFFICIAL,
        citation: buildCitation(committee, 'University Committee Directory'),
      },
    ];

    const derived = computeDerivedCommitteeIndicators({
      primaryStatus,
      activeStatuses: verifiedStatuses,
      documents,
      committee,
      effectivePeriod,
      overallHealth,
      referenceDate,
    });

    const archivedSnapshots = [];
    for (const rec of [committee, ...statuses, ...documents]) {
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
      (sub) => sub.committeeId === committee.id,
    );

    return {
      committee,
      authority,
      location,
      effectivePeriod,
      primaryStatus,
      statuses,
      documents,
      effectiveProcessState,
      effectiveRecognitionStatus,
      overallHealth,
      conflict: conflictRecord,
      materialClaims,
      derived,
      archivedSnapshots,
      communityNotes,
      committeeTypeLabel: COMMITTEE_TYPE_LABELS[committee.committeeType] || committee.committeeType,
      reviewScopeLabels: (committee.reviewScopes || []).map(
        (scope) => STUDY_REVIEW_SCOPE_LABELS[scope] || scope,
      ),
    };
  });

  const timeline = [];
  for (const item of committeeItems) {
    for (const doc of item.documents) {
      const healthInfo = health.healthByRecordId[doc.id] || assessRecordHealth(doc, { referenceDate });
      timeline.push({
        id: `tl-doc-${doc.id}`,
        committeeId: item.committee.id,
        committeeName: item.committee.committeeName,
        institutionName: item.authority?.shortName || item.authority?.name || '',
        timestamp: doc.provenance?.publishedAt || item.effectivePeriod?.effectiveFrom || referenceDate,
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
        committeeId: item.committee.id,
        committeeName: item.committee.committeeName,
        institutionName: item.authority?.shortName || item.authority?.name || '',
        timestamp:
          status.provenance?.publishedAt || status.effectiveFrom || referenceDate,
        eventKind: 'Process / Recognition Status Notice',
        title: `${PROCESS_STATE_META[status.processState]?.shortLabel || status.processState} — ${RECOGNITION_STATUS_LABELS[status.recognitionStatus] || status.recognitionStatus}`,
        summary: status.stateSummary,
        dataLayer: DATA_LAYERS.OFFICIAL,
        healthState: healthInfo.healthState,
        citation: buildCitation(status),
      });
    }
    for (const arch of item.archivedSnapshots) {
      timeline.push({
        id: `tl-arch-${arch.previousRecord.id}`,
        committeeId: item.committee.id,
        committeeName: item.committee.committeeName,
        institutionName: item.authority?.shortName || item.authority?.name || '',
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
    states: Array.from(new Set(committeeItems.map((i) => i.location?.state).filter(Boolean))).sort(),
    committeeTypes: Object.keys(COMMITTEE_TYPE_LABELS),
    reviewScopes: Object.keys(STUDY_REVIEW_SCOPE_LABELS),
    processStates: Object.keys(PROCESS_STATE_META),
    healthStates: Object.values(HEALTH_STATES),
  };

  return {
    schemaVersion: mergedDataset.schemaVersion,
    referenceDate,
    disclaimer: OUT_OF_SCOPE_NOTICE,
    committeeItems,
    timeline,
    health,
    processCounts,
    moderationQueue,
    publicSubmissions: mergedDataset.publicSubmissions,
    filterOptions,
  };
}

/**
 * Filters directory committee entries by query, state, committee type, study scope,
 * process state, and source health (stale/missing records stay visible unless filtered).
 */
export function filterDirectoryCommittees(
  items = [],
  {
    query = '',
    state = 'all',
    committeeType = 'all',
    reviewScope = 'all',
    processState = 'all',
    healthState = 'all',
    hideStaleOrMissing = false,
  } = {},
) {
  const q = String(query || '').trim().toLowerCase();

  return items.filter((item) => {
    if (state !== 'all' && item.location?.state !== state) return false;
    if (committeeType !== 'all' && item.committee.committeeType !== committeeType) return false;
    if (
      reviewScope !== 'all' &&
      !(item.committee.reviewScopes || []).includes(reviewScope)
    ) {
      return false;
    }
    if (processState !== 'all' && item.effectiveProcessState !== processState) return false;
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
      item.committee.committeeName,
      item.committee.committeeCode,
      item.committee.registrationReference,
      item.authority?.name,
      item.authority?.shortName,
      item.location?.campusOrUnitName,
      item.location?.state,
      item.location?.district,
      item.committee.publicProcessContact?.deskTitle,
      item.committee.publicProcessContact?.deskEmail,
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
 * preserving official source URLs, checksums, last-verified dates, and disclaimers.
 */
export function buildLowBandwidthCommitteeDigest(item) {
  if (!item) return '';
  const contact = item.committee.publicProcessContact || {};
  const lines = [
    `${item.committee.committeeName} (${item.committee.committeeCode})`,
    `University: ${item.authority?.name || 'N/A'} | Campus: ${item.location?.campusOrUnitName || 'N/A'} (${item.location?.state || ''})`,
    `Registration Ref: ${item.committee.registrationReference || 'Not disclosed'}`,
    `Process Status (Official): ${PROCESS_STATE_META[item.effectiveProcessState]?.label || item.effectiveProcessState}`,
    `Recognition Status (Official): ${RECOGNITION_STATUS_LABELS[item.effectiveRecognitionStatus] || item.effectiveRecognitionStatus}`,
    `Source Health: ${item.overallHealth}`,
    `Public Process Contact: ${contact.deskTitle || 'N/A'} | ${contact.deskEmail || 'No email'} | ${contact.officeHours || ''}`,
    `Derived Note (Not Official Fact): ${item.derived.indicatorStatus === 'computed' ? item.derived.routingNote : item.derived.withheldReason}`,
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
 * Exports filtered directory items as RFC-4180 formula-safe CSV preserving source references and disclaimers.
 */
export function exportDirectoryCsv(items = []) {
  const headers = [
    'committee_id',
    'committee_code',
    'committee_name',
    'university_authority',
    'state',
    'committee_type',
    'process_status_official',
    'recognition_status_official',
    'source_health',
    'public_process_contact_desk',
    'public_process_email',
    'last_verified_date',
    'document_version',
    'source_url',
    'checksum',
    'disclaimer',
  ];

  const rows = [headers.join(',')];

  for (const item of items) {
    const primaryCitation = item.materialClaims[0]?.citation || {};
    rows.push(
      [
        item.committee.id,
        item.committee.committeeCode,
        item.committee.committeeName,
        item.authority?.name || '',
        item.location?.state || '',
        item.committee.committeeType,
        item.effectiveProcessState,
        item.effectiveRecognitionStatus,
        item.overallHealth,
        item.committee.publicProcessContact?.deskTitle || '',
        item.committee.publicProcessContact?.deskEmail || '',
        primaryCitation.lastVerifiedDate || 'MISSING',
        primaryCitation.documentVersion || '',
        primaryCitation.sourceUrl || 'UNAVAILABLE',
        primaryCitation.checksum || primaryCitation.checksumUnavailableReason || 'UNAVAILABLE',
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
export function exportDirectoryJson(
  snapshot,
  { includePublicSubmissions = false, role = ROLES.PUBLIC_VIEWER, exportedAt } = {},
) {
  const officialRecords = snapshot.committeeItems.map((item) => ({
    committeeId: item.committee.id,
    committeeCode: item.committee.committeeCode,
    committeeName: item.committee.committeeName,
    authority: item.authority?.name || '',
    location: item.location?.campusOrUnitName || '',
    effectivePeriod: item.effectivePeriod?.label || '',
    processState: item.effectiveProcessState,
    recognitionStatus: item.effectiveRecognitionStatus,
    publicProcessContact: item.committee.publicProcessContact,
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

  const derivedIndicators = snapshot.committeeItems.map((item) => ({
    committeeId: item.committee.id,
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
