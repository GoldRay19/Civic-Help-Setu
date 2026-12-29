/**
 * @file engine.js
 * @description Core workflow decision engine, jurisdiction-aware routing, source
 * freshness evaluation, transparency alerts, and safe CSV/JSON/text exports (#6873).
 */

import {
  DOCUMENT_PREPARATION_ITEMS,
  OFFICIAL_SOURCES,
  STATE_PROFILES,
} from './catalog.js';
import {
  escapeCsvCell,
  projectPublicSourceRecord,
  sanitizeCorrectionDraft,
  sanitizePrivateDraft,
} from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  FRESHNESS_THRESHOLDS_DAYS,
  NON_GOVERNMENT_NOTICE,
  PROCESS_STATUS_EXPLANATIONS,
  SCHEMA_VERSION,
  CATALOG_VERSION,
  isValidIsoDate,
  validateWorkflowInput,
} from './schema.js';

function parseUtcMidnight(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/**
 * Computes whole calendar days from `fromIso` to `toIso`.
 * Returns null if either input is not a valid calendar YYYY-MM-DD string.
 */
export function daysBetweenIsoDates(fromIso, toIso) {
  if (!isValidIsoDate(fromIso) || !isValidIsoDate(toIso)) return null;
  return Math.round((parseUtcMidnight(toIso) - parseUtcMidnight(fromIso)) / 86400000);
}

/**
 * Evaluates source freshness deterministically against `referenceDate`.
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  const thresholds =
    FRESHNESS_THRESHOLDS_DAYS[source?.category] ||
    FRESHNESS_THRESHOLDS_DAYS.ror_mutation_portal;

  if (!source || source.verificationStatus === 'unavailable' || !source.lastVerifiedDate) {
    return {
      state: 'unverified',
      ageDays: null,
      thresholds,
      reason: 'No verified check date available; confirm directly with the issuing authority.',
      isAttentionRequired: true,
    };
  }

  const ageDays = daysBetweenIsoDates(source.lastVerifiedDate, referenceDate);
  if (ageDays === null) {
    return {
      state: 'unverified',
      ageDays: null,
      thresholds,
      reason: 'Invalid or unrecognized verification date recorded.',
      isAttentionRequired: true,
    };
  }

  if (ageDays < 0) {
    return {
      state: 'unverified',
      ageDays,
      thresholds,
      reason: 'Verification date is ahead of the current reference date — re-check clock/source metadata.',
      isAttentionRequired: true,
    };
  }

  if (source.verificationStatus === 'outdated' || ageDays > thresholds.outdatedAfter) {
    return {
      state: 'outdated',
      ageDays,
      thresholds,
      reason: `Last checked ${ageDays} day(s) ago (exceeds ${thresholds.outdatedAfter}-day review window).`,
      isAttentionRequired: true,
    };
  }

  if (ageDays > thresholds.agingAfter) {
    return {
      state: 'aging',
      ageDays,
      thresholds,
      reason: `Last checked ${ageDays} day(s) ago (review recommended after ${thresholds.agingAfter} days).`,
      isAttentionRequired: source.verificationStatus !== 'verified',
    };
  }

  return {
    state: 'current',
    ageDays,
    thresholds,
    reason: `Verified within the ${thresholds.agingAfter}-day window (${ageDays} day(s) ago).`,
    isAttentionRequired:
      source.verificationStatus === 'conflicting' ||
      source.verificationStatus === 'partial' ||
      source.verificationStatus === 'out_of_scope',
  };
}

/**
 * Returns the jurisdiction profile for `stateCode`, falling back strictly to `OTHER`
 * so no other State's statutory rules are applied silently.
 */
export function getStateProfile(stateCode) {
  const code = String(stateCode || '').trim().toUpperCase();
  return (
    STATE_PROFILES.find((profile) => profile.code === code) ||
    STATE_PROFILES.find((profile) => profile.code === 'OTHER')
  );
}

/**
 * Projects and filters official public sources only (drops any non-public / private records).
 */
export function resolveSourcesForJurisdiction(
  rawSources = OFFICIAL_SOURCES,
  {
    stateCode = 'ALL',
    level = 'all',
    status = 'all',
    category = 'all',
    query = '',
    referenceDate = DEFAULT_REFERENCE_DATE,
    includeCentralAndGaps = true,
  } = {}
) {
  const normalizedState = String(stateCode || 'ALL').trim().toUpperCase();
  const q = String(query || '').trim().toLowerCase();

  const projected = (Array.isArray(rawSources) ? rawSources : [])
    .map((entry) => projectPublicSourceRecord(entry))
    .filter(Boolean)
    .map((record) => ({
      ...record,
      freshness: evaluateSourceFreshness(record, referenceDate),
    }));

  const scoped = projected.filter((record) => {
    if (normalizedState && normalizedState !== 'ALL') {
      const matchesState = record.stateCodes.includes(normalizedState);
      const isShared = record.stateCodes.includes('ALL');
      if (!matchesState && !(includeCentralAndGaps && isShared)) {
        return false;
      }
    }
    if (level !== 'all' && record.authorityLevel !== level) return false;
    if (status !== 'all' && record.verificationStatus !== status) return false;
    if (category !== 'all' && record.category !== category) return false;
    if (q) {
      const haystack = [
        record.title,
        record.authorityName,
        record.applicableGeography,
        record.ruleOrNoticeVersion,
        record.conflictOrGapNote || '',
        record.notes || '',
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  const statusCounts = {
    total: scoped.length,
    verified: 0,
    partial: 0,
    conflicting: 0,
    outdated: 0,
    unavailable: 0,
    out_of_scope: 0,
    attentionCount: 0,
  };

  for (const item of scoped) {
    if (Object.prototype.hasOwnProperty.call(statusCounts, item.verificationStatus)) {
      statusCounts[item.verificationStatus] += 1;
    }
    if (item.freshness.isAttentionRequired) {
      statusCounts.attentionCount += 1;
    }
  }

  return {
    sources: scoped,
    statusCounts,
  };
}

/**
 * Resolves tailored document checklist items for the chosen pathway and land category.
 */
export function resolveDocumentsForWorkflow(pathway, landCategory) {
  return DOCUMENT_PREPARATION_ITEMS.filter((item) => {
    const pathwayMatch = item.pathways.includes('ALL') || item.pathways.includes(pathway);
    const categoryMatch =
      item.landCategories.includes('ALL') || item.landCategories.includes(landCategory);
    return pathwayMatch && categoryMatch;
  });
}

function buildProcessStages({ profile, pathway, landCategory, disputeStatus, docReadiness }) {
  const isCivilTitle = pathway === 'title_dispute' || disputeStatus === 'title_or_fraud_claim';
  const isContested =
    pathway === 'inheritance_contested' || disputeStatus === 'objection_pending';
  const isAppeal = disputeStatus === 'rejected_or_delayed';
  const isMapIssue = pathway === 'boundary_map_mismatch';
  const isSeparateLocalBody =
    landCategory === 'urban_municipal' ||
    landCategory === 'rural_residential_abadi' ||
    landCategory === 'unknown_unsure';

  const stages = [
    {
      step: 1,
      id: 'verify-jurisdiction-record',
      title: 'Confirm parcel classification & pull latest official extract',
      authorityTier: 'local_body',
      summary: `Verify whether your parcel uses ${profile.recordTerms}. Download the current Record of Rights extract before making any filing decision.`,
      statusTag: docReadiness === 'partial_missing' ? 'prepare_docs_first' : 'start_here',
    },
    {
      step: 2,
      id: 'prepare-documents',
      title:
        docReadiness === 'returned_defect'
          ? 'Cure written defect memo items before resubmitting'
          : 'Assemble pathway-specific documents offline',
      authorityTier: 'local_body',
      summary:
        docReadiness === 'returned_defect'
          ? 'Review the specific defect reasons recorded by the officer and respond cleanly to that docket instead of filing duplicate requests.'
          : 'Prepare certified copies, identity proofs, and succession/transfer documents offline for the official portal or counter — never upload them here.',
      statusTag: 'preparation',
    },
  ];

  if (isCivilTitle) {
    stages.push(
      {
        step: 3,
        id: 'screen-revenue-vs-civil',
        title: 'Assess whether dispute exceeds revenue mutation authority',
        authorityTier: 'district',
        summary:
          'Revenue mutation officers generally maintain fiscal entries and cannot adjudicate forged deeds, disputed Wills, or substantive legal title.',
        statusTag: 'escalation_boundary',
      },
      {
        step: 4,
        id: 'civil-court-and-legal-aid',
        title: 'Consult qualified counsel or District Legal Services Authority (DLSA / NALSA)',
        authorityTier: 'central',
        summary:
          'Explore civil declaratory/injunction remedies, probate (where required), and free legal aid eligibility. Track judicial filings on eCourts.',
        statusTag: 'civil_referral',
      }
    );
  } else if (isMapIssue) {
    stages.push(
      {
        step: 3,
        id: 'compare-cadastral-map',
        title: 'Compare parcel sketch / area against official cadastral map',
        authorityTier: 'district',
        summary:
          'Boundary/area discrepancies (Bhu-Naksha / Tippan / FMB) commonly require a Survey & Land Records measurement request separate from routine name mutation.',
        statusTag: 'survey_track',
      },
      {
        step: 4,
        id: 'file-map-demarcation',
        title: 'Submit official survey / correction request & retain receipt',
        authorityTier: 'district',
        summary:
          'Wait for official demarcation notice to adjoining holders; verify appeal/revision steps under your State revenue code if survey order is disputed.',
        statusTag: 'official_filing',
      }
    );
  } else {
    stages.push({
      step: 3,
      id: 'official-intake',
      title: `Submit ${profile.mutationTerms} via official State portal or authorized counter`,
      authorityTier: profile.authorityLadder[0]?.level || 'local_body',
      summary: `Initial intake/field verification typically starts with: ${profile.authorityLadder[0]?.role || 'jurisdictional field office'}. Save the acknowledgement receipt and diary number.`,
      statusTag: 'official_filing',
    });

    stages.push({
      step: 4,
      id: 'public-notice-window',
      title: isContested
        ? 'Contested hearing & objection response'
        : 'Public notice / proclamation & objection window',
      authorityTier: profile.authorityLadder[1]?.level || 'district',
      summary: isContested
        ? 'With an objection or competing claim pending, expect formal hearing dates before the competent revenue officer/court. Prepare neutral written points backed by certified copies.'
        : 'Allow the mandatory notice/objection window under State rules to complete. Verify the exact notice period directly on the official portal.',
      statusTag: isContested ? 'contested_hearing' : 'notice_window',
    });
  }

  if (isAppeal && !isCivilTitle) {
    stages.push({
      step: stages.length + 1,
      id: 'statutory-appeal',
      title: 'Obtain certified order copy & follow statutory appeal ladder',
      authorityTier: 'district',
      summary: profile.appealNote,
      statusTag: 'appeal_required',
    });
  } else if (!isCivilTitle) {
    stages.push({
      step: stages.length + 1,
      id: 'post-order-verify',
      title: 'Verify updated official extract after final order',
      authorityTier: 'state',
      summary:
        'After approval, download a fresh RoR extract directly from the official portal and verify spelling, shares, survey/khata number, and area. Remember mutation does not by itself decide legal title.',
      statusTag: 'verification',
    });
  }

  if (isSeparateLocalBody) {
    stages.push({
      step: stages.length + 1,
      id: 'separate-local-body-update',
      title:
        landCategory === 'rural_residential_abadi'
          ? 'Check Gram Panchayat / Abadi property register separately'
          : landCategory === 'urban_municipal'
            ? 'Check Urban Municipal Property Tax / Khata transfer separately'
            : 'Confirm whether Gram Panchayat or Municipal tax records also need updating',
      authorityTier: 'local_body',
      summary:
        landCategory === 'rural_residential_abadi'
          ? 'Rural residential plots (e.g. Karnataka e-Swathu Form 9/11) often use Panchayat portals distinct from agricultural revenue RoR.'
          : 'Updating revenue RoR does NOT automatically change municipal property-tax assessment/Khata, City Survey Card, or utility billing names.',
      statusTag: 'local_body_track',
    });
  }

  return stages;
}

/**
 * Generates the complete guided workflow response for the user's selections.
 */
export function buildGuidedWorkflow(input, { referenceDate = DEFAULT_REFERENCE_DATE } = {}) {
  const validation = validateWorkflowInput(input);
  const profile = getStateProfile(input?.stateCode);
  const pathway = input?.pathway || 'inheritance_undisputed';
  const landCategory = input?.landCategory || 'agricultural_rural';
  const disputeStatus = input?.disputeStatus || 'none_uncontested';
  const docReadiness = input?.docReadiness || 'ready_core';
  const currentStatusId = input?.currentStatusId || 'not_started';

  const isCivilTitle = pathway === 'title_dispute' || disputeStatus === 'title_or_fraud_claim';
  const isContested =
    pathway === 'inheritance_contested' || disputeStatus === 'objection_pending';
  const isAppeal = disputeStatus === 'rejected_or_delayed';
  const isMapIssue = pathway === 'boundary_map_mismatch';

  let trackType = 'routine_revenue_mutation';
  if (isCivilTitle) trackType = 'civil_title_referral';
  else if (isAppeal) trackType = 'appeal_statutory_track';
  else if (isMapIssue) trackType = 'boundary_survey_track';
  else if (isContested) trackType = 'contested_revenue_hearing';
  else if (landCategory === 'urban_municipal' || landCategory === 'rural_residential_abadi') {
    trackType = 'local_body_dual_track';
  }

  const stateSourcesResult = resolveSourcesForJurisdiction(OFFICIAL_SOURCES, {
    stateCode: profile.code,
    referenceDate,
    includeCentralAndGaps: true,
  });

  const pointOfUseSources = stateSourcesResult.sources.filter(
    (src) =>
      profile.sourceIds.includes(src.id) ||
      src.id === 'central-cpgrams-boundary' ||
      src.id === 'district-cause-list-gap' ||
      (landCategory !== 'agricultural_rural' && src.id === 'local-municipal-khata-gap')
  );

  const transparencyAlerts = [];
  if (profile.code === 'OTHER') {
    transparencyAlerts.push({
      severity: 'warning',
      code: 'fallback_jurisdiction',
      title: 'State-specific rules not bundled — no universal rules applied',
      detail:
        'Civic Help Setu does NOT substitute another State’s forms, deadlines, or appeal authorities for your State/UT. Use the official IGOD and DILRMP links below to confirm your State revenue portal.',
    });
  }

  for (const src of pointOfUseSources) {
    if (src.verificationStatus === 'conflicting') {
      transparencyAlerts.push({
        severity: 'warning',
        code: `conflict_${src.id}`,
        title: `Conflicting / transitioning source: ${src.title}`,
        detail: src.conflictOrGapNote || 'Conflicting official references exist; verify directly with the issuing authority.',
      });
    } else if (src.verificationStatus === 'partial') {
      transparencyAlerts.push({
        severity: 'info',
        code: `partial_${src.id}`,
        title: `Partial coverage: ${src.title}`,
        detail: src.conflictOrGapNote || 'Coverage varies across local zones/villages within this jurisdiction.',
      });
    } else if (src.freshness.state === 'outdated' || src.verificationStatus === 'outdated') {
      transparencyAlerts.push({
        severity: 'warning',
        code: `outdated_${src.id}`,
        title: `Outdated verification warning: ${src.title}`,
        detail: src.conflictOrGapNote || src.freshness.reason,
      });
    } else if (src.verificationStatus === 'out_of_scope') {
      transparencyAlerts.push({
        severity: 'info',
        code: `scope_${src.id}`,
        title: `Scope boundary: ${src.title}`,
        detail: src.conflictOrGapNote || 'This central portal does not adjudicate State land mutation orders.',
      });
    }
  }

  const hasUnavailableDistrictData = pointOfUseSources.some(
    (src) => src.id === 'district-cause-list-gap'
  );
  if (hasUnavailableDistrictData) {
    transparencyAlerts.push({
      severity: 'info',
      code: 'unavailable_district_notices',
      title: 'District cause lists, camp notices & fees are unavailable here',
      detail:
        'Exact hearing schedules, local challan/copy fees, and district notices change frequently and are not indexed here. Check your official State portal or Tehsil notice board.',
    });
  }

  const statusExplanation =
    PROCESS_STATUS_EXPLANATIONS.find((item) => item.id === currentStatusId) ||
    PROCESS_STATUS_EXPLANATIONS[0];

  const documents = resolveDocumentsForWorkflow(pathway, landCategory);
  const processStages = buildProcessStages({
    profile,
    pathway,
    landCategory,
    disputeStatus,
    docReadiness,
  });

  const dualPortalConflictDetected = pointOfUseSources.some(
    (src) => src.verificationStatus === 'conflicting'
  );

  return {
    validation,
    referenceDate,
    trackType,
    profile,
    decisionHighlights: {
      mutationIsNotTitle: true,
      separateLocalBodyCheckRequired:
        landCategory === 'urban_municipal' ||
        landCategory === 'rural_residential_abadi' ||
        landCategory === 'unknown_unsure',
      statutoryAppealRecommended: isAppeal && !isCivilTitle,
      civilCourtReferral: isCivilTitle,
      dualPortalConflictDetected,
      isFallbackJurisdiction: profile.code === 'OTHER',
    },
    statusExplanation,
    processStages,
    documents,
    escalationLadder: profile.authorityLadder,
    pointOfUseSources,
    statusCounts: stateSourcesResult.statusCounts,
    transparencyAlerts,
  };
}

/**
 * Generates a plain-text, privacy-redacted preparation summary for printing or copying.
 */
export function buildPlainTextSummary(workflow, checkedDocIds = [], rawDraft = {}) {
  const { draft, wasRedacted, redactedLabels } = sanitizePrivateDraft(rawDraft);
  const checkedSet = new Set(Array.isArray(checkedDocIds) ? checkedDocIds : []);

  const lines = [
    'LAND RECORD MUTATION, INHERITANCE & APPEAL WORKFLOW SUMMARY',
    `Catalog v${CATALOG_VERSION} | Reference date: ${workflow.referenceDate} | Issue #6873`,
    'Personal preparation note only (NOT a government submission or legal determination)',
    '',
    `JURISDICTION: ${workflow.profile.name} (${workflow.profile.code})`,
    `APPLICABLE STATUTE: ${workflow.profile.statuteName}`,
    `LOCAL RECORD TERMS: ${workflow.profile.recordTerms}`,
    `WORKFLOW TRACK: ${workflow.trackType}`,
    `CURRENT STATUS: ${workflow.statusExplanation.label}`,
    '',
  ];

  if (draft.caseLabel || draft.maskedReference || draft.notes) {
    lines.push('PRIVATE CASE NOTE (NON-PUBLIC, LOCAL ONLY)');
    if (draft.caseLabel) lines.push(`- Case label: ${draft.caseLabel}`);
    if (draft.maskedReference) lines.push(`- Masked reference: ${draft.maskedReference}`);
    if (draft.notes) lines.push(`- Notes: ${draft.notes}`);
    if (wasRedacted) {
      lines.push(`- [Privacy guard redacted: ${redactedLabels.join(', ')}]`);
    }
    lines.push('');
  }

  lines.push('OFFICIAL PROCESS STAGES');
  for (const stage of workflow.processStages) {
    lines.push(`${stage.step}. ${stage.title} — ${stage.summary}`);
  }
  lines.push('');

  lines.push('DOCUMENT PREPARATION CHECKLIST');
  for (const doc of workflow.documents) {
    lines.push(`${checkedSet.has(doc.id) ? '[x]' : '[ ]'} (${doc.requirementLevel}) ${doc.label}`);
  }
  lines.push('');

  lines.push('AUTHORITY & ESCALATION LADDER');
  workflow.escalationLadder.forEach((entry, idx) => {
    lines.push(`${idx + 1}. [${entry.level}] ${entry.role} — ${entry.responsibility}`);
  });
  lines.push('');

  lines.push('OFFICIAL SOURCES & FRESHNESS');
  for (const src of workflow.pointOfUseSources) {
    lines.push(
      `- ${src.title} | Status: ${src.verificationStatus} | Freshness: ${src.freshness.state} | Verified: ${src.lastVerifiedDate || 'unavailable'} | URL: ${src.url || 'unavailable locally'}`
    );
  }
  lines.push('');
  lines.push('DISCLAIMER');
  lines.push(NON_GOVERNMENT_NOTICE);

  return lines.join('\n');
}

/**
 * Exports public official source records to CSV with formula-injection neutralization (CWE-1236).
 * Structurally excludes any private draft or user-submitted note.
 */
export function buildSourcesCsv(sources = OFFICIAL_SOURCES, referenceDate = DEFAULT_REFERENCE_DATE) {
  const { sources: safeSources } = resolveSourcesForJurisdiction(sources, {
    stateCode: 'ALL',
    referenceDate,
  });
  const header = [
    'id',
    'title',
    'authorityName',
    'authorityLevel',
    'applicableGeography',
    'url',
    'ruleOrNoticeVersion',
    'publicationDate',
    'lastVerifiedDate',
    'verificationStatus',
    'freshnessState',
    'conflictOrGapNote',
  ];
  const rows = safeSources.map((src) => [
    src.id,
    src.title,
    src.authorityName,
    src.authorityLevel,
    src.applicableGeography,
    src.url || '',
    src.ruleOrNoticeVersion,
    src.publicationDate || '',
    src.lastVerifiedDate || '',
    src.verificationStatus,
    src.freshness.state,
    src.conflictOrGapNote || '',
  ]);
  return [header, ...rows]
    .map((row) => row.map((cell) => escapeCsvCell(cell)).join(','))
    .join('\n');
}

/**
 * Exports public official source catalog metadata as JSON (zero private drafts).
 */
export function buildSourcesJson(sources = OFFICIAL_SOURCES, referenceDate = DEFAULT_REFERENCE_DATE) {
  const { sources: safeSources, statusCounts } = resolveSourcesForJurisdiction(sources, {
    stateCode: 'ALL',
    referenceDate,
  });
  return JSON.stringify(
    {
      schemaVersion: SCHEMA_VERSION,
      catalogVersion: CATALOG_VERSION,
      referenceDate,
      disclaimer: NON_GOVERNMENT_NOTICE,
      privacyGuarantee: 'Public official source catalog only; contains zero private drafts or citizen submissions.',
      statusCounts,
      sources: safeSources,
    },
    null,
    2
  );
}

/**
 * Builds a copy-ready, PII-redacted Incorrect Information draft text for manual GitHub issue filing.
 */
export function buildCorrectionReportText(rawDraft) {
  const { report, wasRedacted, redactedLabels } = sanitizeCorrectionDraft(rawDraft);
  const lines = [
    '[Incorrect Information Report Draft — Land Record Mutation Workflow Navigator #6873]',
    `Source ID: ${report.sourceId || 'not specified'}`,
    `Issue Type: ${report.issueType || 'not specified'}`,
    `Suggested Official HTTPS URL: ${report.suggestedOfficialUrl || 'none / not allowlisted'}`,
    report.rejectedUrlWarning
      ? 'Note: Non-HTTPS or non-allowlisted URL was omitted automatically.'
      : null,
    `Description: ${report.description || 'none provided'}`,
    wasRedacted ? `Privacy guard redacted: ${redactedLabels.join(', ')}` : null,
    'Status: Local draft only (NOT submitted to server or public view). Copy manually into the repository Incorrect Information issue template.',
  ].filter(Boolean);
  return lines.join('\n');
}
