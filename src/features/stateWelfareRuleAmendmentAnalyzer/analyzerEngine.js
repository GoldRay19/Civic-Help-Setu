/**
 * @file analyzerEngine.js
 * @description Versioned rule comparison engine, jurisdiction boundary checker,
 * reviewable effective-date & applicant transition analyzer, search/filters,
 * low-bandwidth digest builder, and formula-safe exports (#5600).
 */

import {
  APPLICANT_COHORTS,
  APPLICANT_COHORT_LABELS,
  CATALOG_REFERENCE_DATE,
  DATA_LAYERS,
  DOCUMENT_AVAILABILITY,
  GOVERNANCE_METADATA,
  HEALTH_STATES,
  OUT_OF_SCOPE_NOTICE,
  RECORD_STATUS_CODES,
  TRANSITION_OUTCOMES,
  TRANSITION_OUTCOME_LABELS,
  assertNoForbiddenDecisionClaims,
  isValidIsoDate,
} from './schemas.js';
import { csvSafeCell } from './privacy.js';
import { detectRuleConflicts, runSourceHealthChecks } from './ingestion.js';

function compareIsoDates(a, b) {
  if (!isValidIsoDate(a) || !isValidIsoDate(b)) return null;
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function buildCitation(doc, note = '') {
  if (!doc) {
    return {
      documentId: 'missing',
      referenceNumber: 'MISSING_DOCUMENT',
      title: 'Official source document unavailable',
      sourceUrl: '',
      publishedAt: '',
      lastVerifiedDate: '',
      availability: DOCUMENT_AVAILABILITY.UNAVAILABLE,
      note: note || 'Source citation missing — confirm with authority.',
    };
  }
  return {
    documentId: doc.id,
    referenceNumber: doc.referenceNumber,
    title: doc.title,
    sourceUrl: doc.sourceUrl,
    publishedAt: doc.publishedAt,
    lastVerifiedDate: doc.lastVerifiedDate,
    availability: doc.availability,
    note: note || doc.availabilityNote || '',
  };
}

/**
 * Builds a derived, read-only snapshot from official records, derived assessments, and isolated community inputs.
 */
export function buildAnalyzerSnapshot(dataset, { referenceDate = dataset.referenceDate || CATALOG_REFERENCE_DATE } = {}) {
  assertNoForbiddenDecisionClaims(dataset, 'Analyzer dataset');

  const authorityById = new Map((dataset.authorities || []).map((a) => [a.id, a]));
  const jurisdictionById = new Map((dataset.jurisdictions || []).map((j) => [j.id, j]));
  const schemeById = new Map((dataset.schemes || []).map((s) => [s.id, s]));
  const documentById = new Map((dataset.documents || []).map((d) => [d.id, d]));
  const ruleVersionById = new Map((dataset.ruleVersions || []).map((r) => [r.id, r]));

  const healthReport = runSourceHealthChecks(dataset, { referenceDate });
  const healthByDocId = new Map(healthReport.checks.map((c) => [c.documentId, c]));
  const conflicts = detectRuleConflicts(dataset);
  const conflictAmendmentIds = new Set(conflicts.filter((c) => c.amendmentId).map((c) => c.amendmentId));

  const enrichedAmendments = (dataset.amendments || []).map((amend) => {
    const scheme = schemeById.get(amend.schemeId) || null;
    const authority = authorityById.get(amend.authorityId) || null;
    const jurisdiction = jurisdictionById.get(amend.jurisdictionId) || null;
    const baseVersion = ruleVersionById.get(amend.baseRuleVersionId) || null;
    const targetVersion = ruleVersionById.get(amend.targetRuleVersionId) || null;
    const amendDoc = documentById.get(amend.amendmentDocumentId) || null;
    const docHealth = amendDoc ? healthByDocId.get(amendDoc.id) : null;

    const hasConflict =
      conflictAmendmentIds.has(amend.id) ||
      targetVersion?.statusCode === RECORD_STATUS_CODES.CONFLICTING ||
      (amend.conflictDocumentIds && amend.conflictDocumentIds.length > 1);
    const isUnavailable =
      amendDoc?.availability === DOCUMENT_AVAILABILITY.UNAVAILABLE ||
      amendDoc?.availability === DOCUMENT_AVAILABILITY.WITHDRAWN ||
      targetVersion?.statusCode === RECORD_STATUS_CODES.UNAVAILABLE;
    const isStale =
      docHealth?.healthState === HEALTH_STATES.STALE ||
      targetVersion?.statusCode === RECORD_STATUS_CODES.STALE;

    let derivedHealth = HEALTH_STATES.HEALTHY;
    if (hasConflict) derivedHealth = HEALTH_STATES.CONFLICTING;
    else if (isUnavailable) derivedHealth = HEALTH_STATES.UNAVAILABLE;
    else if (isStale) derivedHealth = HEALTH_STATES.STALE;
    else if (docHealth?.healthState) derivedHealth = docHealth.healthState;

    return {
      officialRecord: amend,
      derivedContext: {
        dataLayer: DATA_LAYERS.DERIVED,
        schemeName: scheme?.name || amend.schemeId,
        schemeCode: scheme?.schemeCode || '',
        schemeCategory: scheme?.category || '',
        authorityName: authority?.name || amend.authorityId,
        enquiryDesk: authority?.enquiryDesk || '',
        stateCode: jurisdiction?.stateCode || authority?.stateCode || '',
        stateName: jurisdiction?.stateName || authority?.stateName || '',
        jurisdictionKey: jurisdiction?.jurisdictionKey || '',
        baseVersionCode: baseVersion?.versionCode || amend.baseRuleVersionId,
        targetVersionCode: targetVersion?.versionCode || amend.targetRuleVersionId,
        amendmentDocRef: amendDoc?.referenceNumber || 'UNLINKED',
        amendmentDocUrl: amendDoc?.sourceUrl || '',
        lastVerifiedDate: amendDoc?.lastVerifiedDate || targetVersion?.lastVerifiedDate || '',
        availability: amendDoc?.availability || DOCUMENT_AVAILABILITY.UNAVAILABLE,
        derivedHealth,
        healthReasons: docHealth?.reasons || [],
        hasConflict,
        isUnavailable,
        isStale,
      },
    };
  });

  return {
    referenceDate,
    schemaVersion: dataset.schemaVersion,
    governance: GOVERNANCE_METADATA,
    layers: {
      official: {
        authorities: dataset.authorities || [],
        jurisdictions: dataset.jurisdictions || [],
        schemes: dataset.schemes || [],
        documents: dataset.documents || [],
        ruleVersions: dataset.ruleVersions || [],
        amendments: dataset.amendments || [],
      },
      derived: {
        healthReport,
        conflicts,
        enrichedAmendments,
      },
      community: dataset.communitySubmissions || [],
    },
    editorialReviews: dataset.editorialReviews || [],
    auditLog: dataset.auditLog || [],
    maps: {
      authorityById,
      jurisdictionById,
      schemeById,
      documentById,
      ruleVersionById,
      healthByDocId,
    },
  };
}

/**
 * Multi-facet search and filter over scheme amendments and rule versions.
 */
export function searchAmendments(
  snapshot,
  {
    query = '',
    stateCode = 'all',
    category = 'all',
    healthState = 'all',
    cohort = 'all',
    includeHistorical = true,
  } = {},
) {
  const q = String(query ?? '').trim().toLowerCase();

  return snapshot.layers.derived.enrichedAmendments.filter(({ officialRecord: amend, derivedContext: ctx }) => {
    if (!includeHistorical && amend.transitionalWindowEndDate && amend.transitionalWindowEndDate < snapshot.referenceDate) {
      return false;
    }
    if (stateCode !== 'all' && ctx.stateCode !== stateCode) return false;
    if (category !== 'all' && ctx.schemeCategory !== category) return false;
    if (healthState !== 'all' && ctx.derivedHealth !== healthState) return false;
    if (cohort !== 'all') {
      const hasCohort =
        amend.transitionalProvisions.some((tp) => tp.cohort === cohort) ||
        amend.applicantFacingChanges.some((c) => (c.affectedCohorts || []).includes(cohort));
      if (!hasCohort) return false;
    }
    if (q) {
      const haystack = [
        amend.amendmentTitle,
        amend.applicantImpactSummary,
        ctx.schemeName,
        ctx.schemeCode,
        ctx.stateName,
        ctx.stateCode,
        ctx.authorityName,
        ctx.amendmentDocRef,
        ctx.baseVersionCode,
        ctx.targetVersionCode,
        ...amend.transitionalProvisions.map((t) => `${t.clauseRef} ${t.ruleText}`),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

/**
 * Compares two rule versions side-by-side and guarantees BOTH rule versions and their
 * official documents + last-verified dates are explicitly cited.
 */
export function compareRuleVersions(snapshot, baseVersionId, targetVersionId) {
  const base = snapshot.maps.ruleVersionById.get(baseVersionId) || null;
  const target = snapshot.maps.ruleVersionById.get(targetVersionId) || null;

  if (!base || !target) {
    return {
      ok: false,
      error: 'Both base and target rule versions must exist to generate a comparison.',
      citedVersions: null,
      fieldDiffs: [],
    };
  }

  const baseDoc = snapshot.maps.documentById.get(base.documentId) || null;
  const targetDoc = snapshot.maps.documentById.get(target.documentId) || null;
  const baseHealth = baseDoc ? snapshot.maps.healthByDocId.get(baseDoc.id) : null;
  const targetHealth = targetDoc ? snapshot.maps.healthByDocId.get(targetDoc.id) : null;

  const baseDocSet = new Set(base.requiredDocuments || []);
  const targetDocSet = new Set(target.requiredDocuments || []);
  const addedDocuments = (target.requiredDocuments || []).filter((d) => !baseDocSet.has(d));
  const removedDocuments = (base.requiredDocuments || []).filter((d) => !targetDocSet.has(d));

  const fieldDiffs = [
    {
      field: 'Effective Date',
      priorValue: base.effectiveDate,
      amendedValue: target.effectiveDate,
      changed: base.effectiveDate !== target.effectiveDate,
    },
    {
      field: 'Annual Income Ceiling (INR)',
      priorValue: base.incomeCeilingInr !== null ? `Rs. ${base.incomeCeilingInr.toLocaleString('en-IN')}` : 'Not income-capped',
      amendedValue: target.incomeCeilingInr !== null ? `Rs. ${target.incomeCeilingInr.toLocaleString('en-IN')}` : 'Not income-capped',
      changed: base.incomeCeilingInr !== target.incomeCeilingInr,
    },
    {
      field: 'Monthly / Quarterly Benefit (INR)',
      priorValue: base.benefitAmountInr !== null ? `Rs. ${base.benefitAmountInr.toLocaleString('en-IN')}` : 'Varies',
      amendedValue: target.benefitAmountInr !== null ? `Rs. ${target.benefitAmountInr.toLocaleString('en-IN')}` : 'Varies',
      changed: base.benefitAmountInr !== target.benefitAmountInr,
    },
    {
      field: 'Eligibility Criteria',
      priorValue: base.eligibilityCriteria.join(' | '),
      amendedValue: target.eligibilityCriteria.join(' | '),
      changed: base.eligibilityCriteria.join('|') !== target.eligibilityCriteria.join('|'),
    },
    {
      field: 'Required Documents',
      priorValue: base.requiredDocuments.join(' | '),
      amendedValue: target.requiredDocuments.join(' | '),
      changed: addedDocuments.length > 0 || removedDocuments.length > 0,
    },
    {
      field: 'Deadline & Pending Queue Rule',
      priorValue: base.applicationDeadlineRule,
      amendedValue: target.applicationDeadlineRule,
      changed: base.applicationDeadlineRule !== target.applicationDeadlineRule,
    },
  ];

  const matchingAmendment =
    snapshot.layers.official.amendments.find(
      (a) => a.baseRuleVersionId === base.id && a.targetRuleVersionId === target.id,
    ) || null;

  return {
    ok: true,
    dataLayer: DATA_LAYERS.DERIVED,
    sameScheme: base.schemeId === target.schemeId,
    citedVersions: {
      base: {
        ruleVersionId: base.id,
        versionCode: base.versionCode,
        effectiveDate: base.effectiveDate,
        statusCode: base.statusCode,
        healthState: baseHealth?.healthState || HEALTH_STATES.HEALTHY,
        citation: buildCitation(baseDoc),
      },
      target: {
        ruleVersionId: target.id,
        versionCode: target.versionCode,
        effectiveDate: target.effectiveDate,
        statusCode: target.statusCode,
        healthState: targetHealth?.healthState || HEALTH_STATES.HEALTHY,
        citation: buildCitation(targetDoc),
      },
    },
    addedDocuments,
    removedDocuments,
    fieldDiffs,
    transitionalProvisions: matchingAmendment?.transitionalProvisions || [],
    applicantFacingChanges: matchingAmendment?.applicantFacingChanges || [],
    immutableChangeHistory: [
      ...(base.changeHistory || []).map((c) => ({ ...c, fromVersion: base.versionCode })),
      ...(target.changeHistory || []).map((c) => ({ ...c, fromVersion: target.versionCode })),
    ].sort((a, b) => a.at.localeCompare(b.at)),
  };
}

/**
 * Evaluates whether an applicant's state, district, and rural/urban location fall within the scheme jurisdiction boundary.
 */
export function evaluateJurisdictionBoundary(
  jurisdiction,
  { stateCode = '', district = '', urbanRuralType = 'all' } = {},
) {
  if (!jurisdiction) {
    return {
      inBoundary: false,
      boundaryStatus: 'missing_jurisdiction',
      officialConfirmationRequired: true,
      reason: 'Jurisdiction metadata is missing; cannot verify territorial scope.',
    };
  }

  const normalizedInputState = String(stateCode || '').trim().toUpperCase();
  if (normalizedInputState && normalizedInputState !== jurisdiction.stateCode) {
    return {
      inBoundary: false,
      boundaryStatus: 'cross_state_excluded',
      officialConfirmationRequired: false,
      reason: `Scheme jurisdiction applies to ${jurisdiction.stateName} (${jurisdiction.stateCode}), not ${normalizedInputState}. ${jurisdiction.portabilityNotes || ''}`.trim(),
    };
  }

  const cleanDistrict = String(district || '').trim();
  if (cleanDistrict) {
    const excludedMatch = (jurisdiction.excludedDistricts || []).find(
      (d) => d.toLowerCase() === cleanDistrict.toLowerCase(),
    );
    if (excludedMatch) {
      return {
        inBoundary: false,
        boundaryStatus: 'district_excluded',
        officialConfirmationRequired: false,
        reason: `District / area "${cleanDistrict}" is explicitly excluded under ${jurisdiction.jurisdictionKey}.`,
      };
    }

    if (
      jurisdiction.urbanRuralScope !== 'all' &&
      Array.isArray(jurisdiction.includedDistricts) &&
      jurisdiction.includedDistricts.length > 0
    ) {
      const includedMatch = jurisdiction.includedDistricts.some(
        (d) => d.toLowerCase() === cleanDistrict.toLowerCase(),
      );
      if (!includedMatch) {
        return {
          inBoundary: false,
          boundaryStatus: 'outside_notified_districts',
          officialConfirmationRequired: true,
          reason: `"${cleanDistrict}" is not in the notified districts (${jurisdiction.includedDistricts.join(', ')}). Confirm local applicability with the department.`,
        };
      }
    }
  }

  if (
    jurisdiction.urbanRuralScope === 'rural_and_notified_ulb' &&
    urbanRuralType === 'urban_non_notified'
  ) {
    return {
      inBoundary: false,
      boundaryStatus: 'outside_ulb_scope',
      officialConfirmationRequired: true,
      reason: 'Non-notified urban local bodies fall outside the state top-up boundary; confirm ULB notification list.',
    };
  }

  return {
    inBoundary: true,
    boundaryStatus: 'within_jurisdiction',
    officialConfirmationRequired: false,
    reason: `Within ${jurisdiction.stateName} jurisdiction (${jurisdiction.jurisdictionKey}).`,
  };
}

/**
 * Analyzes how an amendment affects an existing/pending or future applicant using
 * transparent, reviewable effective-date logic, jurisdiction boundaries, and source provenance.
 */
export function analyzeApplicantTransition(
  snapshot,
  {
    amendmentId,
    applicantCohort = APPLICANT_COHORTS.PENDING_PRE_CUTOFF,
    applicationDate = '2026-06-15',
    stateCode = '',
    district = '',
    urbanRuralType = 'all',
    targetDate = snapshot.referenceDate,
  } = {},
) {
  const enriched = snapshot.layers.derived.enrichedAmendments.find(
    (entry) => entry.officialRecord.id === amendmentId,
  );
  if (!enriched) {
    return { ok: false, error: `Amendment "${amendmentId}" not found.` };
  }

  const amend = enriched.officialRecord;
  const ctx = enriched.derivedContext;
  const jurisdiction = snapshot.maps.jurisdictionById.get(amend.jurisdictionId) || null;
  const authority = snapshot.maps.authorityById.get(amend.authorityId) || null;
  const baseVersion = snapshot.maps.ruleVersionById.get(amend.baseRuleVersionId) || null;
  const targetVersion = snapshot.maps.ruleVersionById.get(amend.targetRuleVersionId) || null;
  const baseDoc = baseVersion ? snapshot.maps.documentById.get(baseVersion.documentId) : null;
  const targetDoc = targetVersion ? snapshot.maps.documentById.get(targetVersion.documentId) : null;
  const amendDoc = snapshot.maps.documentById.get(amend.amendmentDocumentId) || null;

  const effectiveStateCode = stateCode || ctx.stateCode;
  const boundaryCheck = evaluateJurisdictionBoundary(jurisdiction, {
    stateCode: effectiveStateCode,
    district,
    urbanRuralType,
  });

  const effectiveDateTrace = [];
  const uncertaintyReasons = [];

  if (!isValidIsoDate(applicationDate)) {
    uncertaintyReasons.push('Application filing date is missing or invalid; date-based grandfathering cannot be resolved.');
  } else {
    const vsCutoff = amend.pendingCutoffDate
      ? compareIsoDates(applicationDate, amend.pendingCutoffDate)
      : null;
    if (vsCutoff !== null) {
      effectiveDateTrace.push({
        step: 1,
        rule: 'Compare application date against pending cutoff date',
        comparedDates: `${applicationDate} vs pendingCutoffDate ${amend.pendingCutoffDate}`,
        result: vsCutoff <= 0 ? 'ON_OR_BEFORE_CUTOFF' : 'AFTER_CUTOFF',
        citedReference: amendDoc?.referenceNumber || amend.id,
        lastVerifiedDate: ctx.lastVerifiedDate,
      });
    }

    const vsEffective = compareIsoDates(applicationDate, amend.effectiveDate);
    effectiveDateTrace.push({
      step: effectiveDateTrace.length + 1,
      rule: 'Compare application date against amendment effective date',
      comparedDates: `${applicationDate} vs effectiveDate ${amend.effectiveDate}`,
      result: vsEffective < 0 ? 'BEFORE_EFFECTIVE_DATE' : 'ON_OR_AFTER_EFFECTIVE_DATE',
      citedReference: amendDoc?.referenceNumber || amend.id,
      lastVerifiedDate: ctx.lastVerifiedDate,
    });

    if (amend.transitionalWindowEndDate) {
      const targetVsGrace = compareIsoDates(targetDate, amend.transitionalWindowEndDate);
      effectiveDateTrace.push({
        step: effectiveDateTrace.length + 1,
        rule: 'Check whether reference evaluation date is inside transitional grace window',
        comparedDates: `${targetDate} vs transitionalWindowEndDate ${amend.transitionalWindowEndDate}`,
        result: targetVsGrace !== null && targetVsGrace <= 0 ? 'WITHIN_GRACE_WINDOW' : 'GRACE_WINDOW_ELAPSED',
        citedReference: amendDoc?.referenceNumber || amend.id,
        lastVerifiedDate: ctx.lastVerifiedDate,
      });
    }
  }

  if (ctx.hasConflict) {
    uncertaintyReasons.push('Conflicting official notices exist for transitional filings; verify which circular prevails.');
  }
  if (ctx.isUnavailable) {
    uncertaintyReasons.push('Primary amendment annexure is currently unavailable at source; confirm offline/office copy.');
  }
  if (ctx.isStale) {
    uncertaintyReasons.push(`Stored rule record is stale (last verified ${ctx.lastVerifiedDate}); verify latest amendments.`);
  }
  if (applicantCohort === APPLICANT_COHORTS.MIGRANT_CROSS_STATE) {
    uncertaintyReasons.push('Inter-state / cross-district migration cases require case-by-case domicile & portability verification.');
  }

  const matchedProvision =
    amend.transitionalProvisions.find((tp) => tp.cohort === applicantCohort) ||
    amend.transitionalProvisions[0] ||
    null;

  if (matchedProvision?.uncertaintyFlag) {
    uncertaintyReasons.push(`Matched transitional clause (${matchedProvision.clauseRef}) is explicitly marked uncertain.`);
  }

  let outcome;
  if (!boundaryCheck.inBoundary) {
    outcome = TRANSITION_OUTCOMES.OUTSIDE_JURISDICTION;
  } else if (uncertaintyReasons.length > 0) {
    outcome = TRANSITION_OUTCOMES.UNCERTAIN_OFFICIAL_CONFIRMATION;
  } else if (applicantCohort === APPLICANT_COHORTS.NEW_POST_CUTOFF || (isValidIsoDate(applicationDate) && applicationDate >= amend.effectiveDate)) {
    outcome = TRANSITION_OUTCOMES.NEW_APPLICANT_NEW_RULES;
  } else if (applicantCohort === APPLICANT_COHORTS.RENEWAL_EXISTING) {
    const insideGrace =
      !amend.transitionalWindowEndDate || targetDate <= amend.transitionalWindowEndDate;
    outcome = insideGrace
      ? TRANSITION_OUTCOMES.TRANSITIONAL_GRACE_WINDOW
      : TRANSITION_OUTCOMES.MIGRATED_TO_NEW_RULES;
  } else if (
    amend.pendingCutoffDate &&
    isValidIsoDate(applicationDate) &&
    applicationDate <= amend.pendingCutoffDate
  ) {
    outcome = TRANSITION_OUTCOMES.GRANDFATHERED_OLD_RULES;
  } else {
    outcome = TRANSITION_OUTCOMES.TRANSITIONAL_GRACE_WINDOW;
  }

  const requiresOfficialConfirmation =
    outcome === TRANSITION_OUTCOMES.UNCERTAIN_OFFICIAL_CONFIRMATION ||
    boundaryCheck.officialConfirmationRequired ||
    uncertaintyReasons.length > 0;

  const relevantChanges = amend.applicantFacingChanges.filter(
    (c) => (c.affectedCohorts || []).length === 0 || c.affectedCohorts.includes(applicantCohort),
  );

  const citations = [
    buildCitation(baseDoc, `Prior Rule Version: ${baseVersion?.versionCode || ''}`),
    buildCitation(targetDoc, `Amended Rule Version: ${targetVersion?.versionCode || ''}`),
    ...(amendDoc && amendDoc.id !== targetDoc?.id
      ? [buildCitation(amendDoc, 'Amendment Circular')]
      : []),
    ...(amend.conflictDocumentIds || [])
      .filter((id) => id !== amendDoc?.id && id !== targetDoc?.id)
      .map((id) => buildCitation(snapshot.maps.documentById.get(id), 'Conflicting Notice Citation')),
  ];

  return {
    ok: true,
    dataLayer: DATA_LAYERS.DERIVED,
    disclaimer: OUT_OF_SCOPE_NOTICE,
    amendmentId: amend.id,
    schemeName: ctx.schemeName,
    stateCode: ctx.stateCode,
    applicantCohort,
    applicantCohortLabel: APPLICANT_COHORT_LABELS[applicantCohort] || applicantCohort,
    applicationDate,
    targetDate,
    boundaryCheck,
    effectiveDateTrace,
    outcome,
    outcomeLabel: TRANSITION_OUTCOME_LABELS[outcome],
    requiresOfficialConfirmation,
    uncertaintyReasons,
    matchedProvision,
    applicantFacingChanges: relevantChanges.length > 0 ? relevantChanges : amend.applicantFacingChanges,
    enquiryDesk: authority?.enquiryDesk || 'Competent State Welfare Office',
    officialPortalUrl: authority?.officialPortalUrl || '',
    citations,
  };
}

/**
 * Builds chronological immutable change history timeline across versions, amendments, and optional community notes.
 */
export function buildImmutableTimeline(snapshot, { stateCode = 'all', includeCommunity = false } = {}) {
  const events = [];

  snapshot.layers.derived.enrichedAmendments.forEach(({ officialRecord: amend, derivedContext: ctx }) => {
    if (stateCode !== 'all' && ctx.stateCode !== stateCode) return;

    (amend.changeHistory || []).forEach((ch) => {
      events.push({
        id: ch.changeId,
        date: ch.at.slice(0, 10),
        stateCode: ctx.stateCode,
        schemeName: ctx.schemeName,
        layer: DATA_LAYERS.OFFICIAL,
        action: ch.action,
        summary: ch.summary,
        documentRef: ctx.amendmentDocRef,
        lastVerifiedDate: ctx.lastVerifiedDate,
      });
    });

    const baseVersion = snapshot.maps.ruleVersionById.get(amend.baseRuleVersionId);
    const targetVersion = snapshot.maps.ruleVersionById.get(amend.targetRuleVersionId);
    [baseVersion, targetVersion].filter(Boolean).forEach((rv) => {
      (rv.changeHistory || []).forEach((ch) => {
        events.push({
          id: `${rv.id}-${ch.changeId}`,
          date: ch.at.slice(0, 10),
          stateCode: ctx.stateCode,
          schemeName: ctx.schemeName,
          layer: DATA_LAYERS.OFFICIAL,
          action: ch.action,
          summary: `[${rv.versionCode}] ${ch.summary}`,
          documentRef: snapshot.maps.documentById.get(rv.documentId)?.referenceNumber || rv.documentId,
          lastVerifiedDate: rv.lastVerifiedDate,
        });
      });
    });
  });

  if (includeCommunity) {
    (snapshot.layers.community || []).forEach((sub) => {
      if (stateCode !== 'all' && sub.stateCode !== stateCode) return;
      events.push({
        id: sub.id,
        date: sub.submittedAt.slice(0, 10),
        stateCode: sub.stateCode || 'NA',
        schemeName: sub.targetAmendmentId,
        layer: DATA_LAYERS.COMMUNITY,
        action: 'community_submission_unverified',
        summary: `[UNVERIFIED COMMUNITY NOTE] ${sub.summary}`,
        documentRef: sub.citedOfficialUrl || 'No official order cited',
        lastVerifiedDate: 'Unverified',
      });
    });
  }

  return events.sort((a, b) => b.date.localeCompare(a.date));
}

/**
 * Compact, plain-text-friendly payload designed for low-bandwidth & mobile readers.
 */
export function buildLowBandwidthDigest(snapshot, comparison, transitionAnalysis) {
  const amendments = snapshot.layers.derived.enrichedAmendments.map(({ officialRecord: a, derivedContext: c }) => ({
    id: a.id,
    state: c.stateCode,
    scheme: c.schemeName,
    oldVer: c.baseVersionCode,
    newVer: c.targetVersionCode,
    effectiveDate: a.effectiveDate,
    health: c.derivedHealth,
    verified: c.lastVerifiedDate,
  }));

  return {
    mode: 'low_bandwidth_compact',
    referenceDate: snapshot.referenceDate,
    amendmentCount: amendments.length,
    amendments,
    activeComparison: comparison?.ok
      ? {
          from: comparison.citedVersions.base.versionCode,
          to: comparison.citedVersions.target.versionCode,
          diffs: comparison.fieldDiffs.filter((d) => d.changed).length,
        }
      : null,
    activeTransitionOutcome: transitionAnalysis?.ok
      ? {
          outcome: transitionAnalysis.outcomeLabel,
          requiresOfficialConfirmation: transitionAnalysis.requiresOfficialConfirmation,
          enquiryDesk: transitionAnalysis.enquiryDesk,
        }
      : null,
  };
}

/**
 * Formula-injection-safe CSV export of versioned amendments and provenance.
 */
export function exportAnalyzerCsv(snapshot) {
  const headers = [
    'Amendment ID',
    'State',
    'Scheme',
    'Prior Version',
    'Amended Version',
    'Effective Date',
    'Pending Cutoff',
    'Grace Window End',
    'Health State',
    'Official Reference',
    'Source URL',
    'Last Verified',
  ];
  const rows = snapshot.layers.derived.enrichedAmendments.map(({ officialRecord: a, derivedContext: c }) => [
    a.id,
    c.stateCode,
    c.schemeName,
    c.baseVersionCode,
    c.targetVersionCode,
    a.effectiveDate,
    a.pendingCutoffDate || 'None',
    a.transitionalWindowEndDate || 'None',
    c.derivedHealth,
    c.amendmentDocRef,
    c.amendmentDocUrl,
    c.lastVerifiedDate,
  ]);
  return [headers, ...rows].map((row) => row.map(csvSafeCell).join(',')).join('\n');
}

/**
 * JSON export preserving strict official / derived / community separation (community excluded by default).
 */
export function exportAnalyzerJson(snapshot, { includeCommunity = false } = {}) {
  const payload = {
    schemaVersion: snapshot.schemaVersion,
    referenceDate: snapshot.referenceDate,
    outOfScopeNotice: OUT_OF_SCOPE_NOTICE,
    officialRecords: snapshot.layers.official,
    derivedHealthAndConflicts: {
      healthSummary: snapshot.layers.derived.healthReport.summaryCounts,
      conflicts: snapshot.layers.derived.conflicts,
    },
    ...(includeCommunity
      ? {
          communitySubmissionsUnverified: snapshot.layers.community,
        }
      : {}),
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Low-bandwidth plain-text comparison and transition summary for offline/SMS/print reference.
 */
export function exportComparisonSummaryText(comparison, transitionAnalysis) {
  const lines = [
    'STATE WELFARE RULE AMENDMENT & APPLICANT TRANSITION BRIEF',
    OUT_OF_SCOPE_NOTICE,
    '',
  ];
  if (comparison?.ok) {
    lines.push(
      `Rule Comparison: ${comparison.citedVersions.base.versionCode} (${comparison.citedVersions.base.citation.referenceNumber}, verified ${comparison.citedVersions.base.citation.lastVerifiedDate}) -> ${comparison.citedVersions.target.versionCode} (${comparison.citedVersions.target.citation.referenceNumber}, verified ${comparison.citedVersions.target.citation.lastVerifiedDate})`,
    );
    comparison.fieldDiffs
      .filter((d) => d.changed)
      .forEach((d) => lines.push(`- ${d.field}: ${d.priorValue} => ${d.amendedValue}`));
  }
  if (transitionAnalysis?.ok) {
    lines.push('');
    lines.push(`Transition Analysis (${transitionAnalysis.applicantCohortLabel}, Applied ${transitionAnalysis.applicationDate}):`);
    lines.push(`Outcome: ${transitionAnalysis.outcomeLabel}`);
    lines.push(`Requires Official Confirmation: ${transitionAnalysis.requiresOfficialConfirmation ? 'YES' : 'No'}`);
    lines.push(`Enquiry Desk: ${transitionAnalysis.enquiryDesk}`);
  }
  return lines.join('\n');
}
