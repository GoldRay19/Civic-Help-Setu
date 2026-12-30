/**
 * @file engine.js
 * @description Pure, deterministic domain engine for freshness evaluation,
 * jurisdiction routing, conflict/gap aggregation, checklist readiness,
 * public-only CSV/JSON exports, and Issue-template correction drafts (#6893).
 */

import {
  CENTRAL_SOURCE_IDS,
  GAP_SOURCE_IDS,
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  escapeCsvCell,
  isAllowedOfficialUrl,
  projectPublicSource,
  sanitizeCorrectionDraft,
} from './privacy.js';
import {
  CATALOG_VERSION,
  DEFAULT_REFERENCE_DATE,
  FEATURE_ISSUE,
  FRESHNESS_THRESHOLDS_DAYS,
  isValidIsoDate,
  toUtcDayNumber,
  validateWorkflowInput,
} from './schema.js';
import {
  APPEAL_LADDER_TEMPLATE,
  CASE_STATUS_OPTIONS,
  DOCUMENT_LIBRARY,
  LAND_CONTEXT_OPTIONS,
  MATTER_OPTIONS,
  PROCESS_STAGES,
} from './workflows.js';

const SOURCE_BY_ID = new Map(OFFICIAL_SOURCES.map((s) => [s.sourceId, s]));
const JURISDICTION_BY_CODE = new Map(JURISDICTION_PROFILES.map((j) => [j.code, j]));
const MATTER_BY_ID = new Map(MATTER_OPTIONS.map((m) => [m.id, m]));
const CONTEXT_BY_ID = new Map(LAND_CONTEXT_OPTIONS.map((c) => [c.id, c]));
const STATUS_BY_ID = new Map(CASE_STATUS_OPTIONS.map((s) => [s.id, s]));

export function getKnownStateCodes() {
  return JURISDICTION_PROFILES.map((j) => j.code);
}

/**
 * Evaluates source freshness relative to an injectable referenceDate (YYYY-MM-DD).
 * Preserves non-fresh verification statuses (`unavailable`, `out_of_scope`,
 * `conflicting`, `partial`, `outdated`) and rejects invalid/future dates.
 * @param {Record<string, unknown>} source
 * @param {string} referenceDate
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source || typeof source !== 'object') {
    return {
      state: 'unavailable',
      label: 'Unavailable',
      ageDays: null,
      detail: 'Source record is missing.',
      isReliable: false,
      needsVerification: true,
    };
  }

  if (source.verificationStatus === 'unavailable') {
    return {
      state: 'unavailable',
      label: 'Not indexed here',
      ageDays: null,
      detail: source.conflictOrGapNote || 'No centrally indexed source; verify locally.',
      isReliable: false,
      needsVerification: true,
    };
  }

  if (source.verificationStatus === 'out_of_scope') {
    return {
      state: 'out_of_scope',
      label: 'Out of appeal scope',
      ageDays: isValidIsoDate(source.lastVerifiedDate) && isValidIsoDate(referenceDate)
        ? Math.max(0, toUtcDayNumber(referenceDate) - toUtcDayNumber(source.lastVerifiedDate))
        : null,
      detail: source.conflictOrGapNote || 'Not a statutory appeal channel for State land revenue.',
      isReliable: false,
      needsVerification: true,
    };
  }

  if (!source.lastVerifiedDate || !isValidIsoDate(source.lastVerifiedDate)) {
    return {
      state: 'invalid_date',
      label: 'Unverified date',
      ageDays: null,
      detail: 'Verification date is missing or invalid; confirm directly on the official domain.',
      isReliable: false,
      needsVerification: true,
    };
  }

  const refDay = isValidIsoDate(referenceDate)
    ? toUtcDayNumber(referenceDate)
    : toUtcDayNumber(DEFAULT_REFERENCE_DATE);
  const verifiedDay = toUtcDayNumber(source.lastVerifiedDate);
  const ageDays = refDay - verifiedDay;

  if (ageDays < 0) {
    return {
      state: 'future_date',
      label: 'Date anomaly',
      ageDays,
      detail: `Listed verification date (${source.lastVerifiedDate}) is ahead of reference date (${referenceDate}). Re-verify directly.`,
      isReliable: false,
      needsVerification: true,
    };
  }

  const thresholds = FRESHNESS_THRESHOLDS_DAYS[source.sourceType] || {
    agingAfterDays: 30,
    outdatedAfterDays: 60,
  };

  if (source.verificationStatus === 'conflicting') {
    return {
      state: 'conflicting',
      label: 'Conflicting / transitioning',
      ageDays,
      detail: source.conflictOrGapNote || 'Multiple or transitioning official portals detected.',
      isReliable: false,
      needsVerification: true,
    };
  }

  if (source.verificationStatus === 'outdated' || ageDays > thresholds.outdatedAfterDays) {
    return {
      state: 'outdated',
      label: 'Outdated — re-verify',
      ageDays,
      detail:
        source.conflictOrGapNote ||
        `Last verified ${ageDays} days ago (threshold: ${thresholds.outdatedAfterDays} days). Confirm on official site.`,
      isReliable: false,
      needsVerification: true,
    };
  }

  if (source.verificationStatus === 'partial') {
    return {
      state: 'partial',
      label: 'Partial coverage',
      ageDays,
      detail: source.conflictOrGapNote || 'Covers only a subset of areas in this jurisdiction.',
      isReliable: false,
      needsVerification: true,
    };
  }

  if (ageDays > thresholds.agingAfterDays) {
    return {
      state: 'aging',
      label: 'Aging — check updates',
      ageDays,
      detail: `Last verified ${ageDays} days ago (aging threshold: ${thresholds.agingAfterDays} days).`,
      isReliable: true,
      needsVerification: true,
    };
  }

  return {
    state: 'verified',
    label: 'Recently checked',
    ageDays,
    detail: `Last verified ${ageDays} days ago (${source.verificationProvenance || 'repo-vetted-reference'}).`,
    isReliable: true,
    needsVerification: false,
  };
}

/**
 * Enriches a projected public source with computed freshness metadata.
 */
export function enrichSourceRecord(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  const projected = projectPublicSource(source);
  if (!projected) {
    return null;
  }
  return {
    ...projected,
    freshness: evaluateSourceFreshness(projected, referenceDate),
    hasSafeUrl: Boolean(projected.sourceUrl && isAllowedOfficialUrl(projected.sourceUrl)),
  };
}

export function resolveJurisdiction(stateCode) {
  return JURISDICTION_BY_CODE.get(stateCode) || JURISDICTION_BY_CODE.get('OTHER');
}

export function getPublicCatalogSources(referenceDate = DEFAULT_REFERENCE_DATE) {
  return OFFICIAL_SOURCES.map((s) => enrichSourceRecord(s, referenceDate)).filter(Boolean);
}

/**
 * Builds the complete guided workflow result for the resident's selected decision points.
 */
export function buildWorkflowGuidance(rawInput, referenceDate = DEFAULT_REFERENCE_DATE) {
  const knownCodes = getKnownStateCodes();
  const validation = validateWorkflowInput(rawInput, knownCodes);
  const jurisdiction = resolveJurisdiction(rawInput?.stateCode || 'OTHER');
  const matter = MATTER_BY_ID.get(rawInput?.matterType) || MATTER_OPTIONS[0];
  const landContext = CONTEXT_BY_ID.get(rawInput?.landContext) || LAND_CONTEXT_OPTIONS[0];
  const caseStatus = STATUS_BY_ID.get(rawInput?.caseStatus) || CASE_STATUS_OPTIONS[0];

  const primarySourceIds = Array.from(
    new Set([
      ...jurisdiction.sourceIds,
      ...CENTRAL_SOURCE_IDS,
      ...GAP_SOURCE_IDS,
    ]),
  );

  const relevantSources = primarySourceIds
    .map((id) => SOURCE_BY_ID.get(id))
    .filter(Boolean)
    .map((source) => enrichSourceRecord(source, referenceDate))
    .filter(Boolean);

  const stateSources = jurisdiction.sourceIds
    .map((id) => SOURCE_BY_ID.get(id))
    .filter(Boolean)
    .map((source) => enrichSourceRecord(source, referenceDate))
    .filter(Boolean);

  const alerts = [];
  if (jurisdiction.code === 'OTHER') {
    alerts.push({
      severity: 'warning',
      title: 'Unlisted State or Union Territory',
      message:
        'This navigator intentionally refuses to substitute another State’s rules. Use IGOD and DILRMP links below to locate your official .gov.in or .nic.in revenue portal.',
    });
  }
  if (landContext.needsLocalBodyCheck) {
    alerts.push({
      severity: 'info',
      title: 'Separate local-body / authority check likely required',
      message: landContext.routingHint,
    });
  }
  if (landContext.id === 'forest_tribal_scheduled') {
    alerts.push({
      severity: 'warning',
      title: 'Special statutory land protections may apply',
      message:
        'Scheduled, tribal, ceiling, or forest-rights parcels face restrictions on alienation and mutation. Verify with the District Collectorate or District Legal Services Authority before submitting.',
    });
  }
  if (
    rawInput?.isCoOwnerDisputed === 'yes' ||
    matter.id === 'inheritance_contested_or_will' ||
    caseStatus.id === 'objection_filed' ||
    caseStatus.id === 'disputed_referred'
  ) {
    alerts.push({
      severity: 'warning',
      title: 'Contested matter — fiscal mutation vs legal title',
      message:
        'Revenue officers record fiscal possession/tax responsibility and generally cannot adjudicate disputed title, Will validity, or complex heirship. Civil-court relief and NALSA legal aid information are shown in the escalation ladder.',
    });
  }
  if (rawInput?.hasRegisteredDeedOrOrder === 'no' && matter.id === 'registered_sale_deed') {
    alerts.push({
      severity: 'warning',
      title: 'Unregistered sale instrument warning',
      message:
        'Revenue offices normally decline mutation for immovable property sales lacking a duly registered conveyance deed. Verify registration requirements under the Registration Act / India Code.',
    });
  }

  for (const src of stateSources) {
    if (['conflicting', 'outdated', 'partial', 'future_date', 'invalid_date'].includes(src.freshness.state)) {
      alerts.push({
        severity: src.freshness.state === 'conflicting' || src.freshness.state === 'outdated' ? 'warning' : 'info',
        title: `${src.title}: ${src.freshness.label}`,
        message: src.freshness.detail,
      });
    }
  }

  const elapsedDays = (() => {
    if (!rawInput?.applicationDate || !isValidIsoDate(rawInput.applicationDate) || !isValidIsoDate(referenceDate)) {
      return null;
    }
    const diff = toUtcDayNumber(referenceDate) - toUtcDayNumber(rawInput.applicationDate);
    return diff >= 0 ? diff : null;
  })();

  const noticeElapsedDays = (() => {
    if (!rawInput?.noticeDate || !isValidIsoDate(rawInput.noticeDate) || !isValidIsoDate(referenceDate)) {
      return null;
    }
    const diff = toUtcDayNumber(referenceDate) - toUtcDayNumber(rawInput.noticeDate);
    return diff >= 0 ? diff : null;
  })();

  const tailoredDocuments = DOCUMENT_LIBRARY.filter((doc) => {
    const matchesMatter = doc.matters.includes('ALL') || doc.matters.includes(matter.id);
    const matchesContext = doc.contexts.includes('ALL') || doc.contexts.includes(landContext.id);
    return matchesMatter && matchesContext;
  });

  const appealLadder = APPEAL_LADDER_TEMPLATE.map((entry) => {
    if (entry.step === 2) {
      return { ...entry, forumTemplate: jurisdiction.firstAppealAuthority };
    }
    if (entry.step === 3) {
      return { ...entry, forumTemplate: jurisdiction.secondOrRevisionAuthority };
    }
    return { ...entry };
  });

  const activeStageIndex = (() => {
    switch (caseStatus.id) {
      case 'not_started':
        return 0;
      case 'pending_intake':
        return 1;
      case 'notice_issued':
        return 2;
      case 'objection_filed':
      case 'disputed_referred':
        return 3;
      case 'order_passed_unupdated':
      case 'mutation_updated':
        return 4;
      case 'rejected_or_returned':
        return 5;
      default:
        return 0;
    }
  })();

  const stages = PROCESS_STAGES.map((stage, idx) => ({
    ...stage,
    status: idx < activeStageIndex ? 'completed_or_prior' : idx === activeStageIndex ? 'current' : 'upcoming',
  }));

  const summary = {
    catalogVersion: CATALOG_VERSION,
    referenceDate,
    primaryFieldAuthority: jurisdiction.fieldAuthority,
    localRecordTerm: jurisdiction.localRecordTerm,
    mutationTerm: jurisdiction.mutationTerm,
    stateSourceCount: stateSources.length,
    flaggedStateSources: stateSources.filter((s) => s.freshness.needsVerification).length,
    elapsedDays,
    noticeElapsedDays,
  };

  return {
    validation,
    jurisdiction,
    matter,
    landContext,
    caseStatus,
    stateSources,
    relevantSources,
    alerts,
    tailoredDocuments,
    stages,
    appealLadder,
    summary,
  };
}

/**
 * Computes checklist completion counts for the tailored documents list.
 */
export function computeChecklistReadiness(tailoredDocuments, checkedDocIds = []) {
  const checkedSet = new Set(Array.isArray(checkedDocIds) ? checkedDocIds : []);
  const requiredDocs = tailoredDocuments.filter((d) => d.group === 'required');
  const requiredDone = requiredDocs.filter((d) => checkedSet.has(d.docId)).length;
  const totalDone = tailoredDocuments.filter((d) => checkedSet.has(d.docId)).length;
  const total = tailoredDocuments.length;
  return {
    total,
    totalDone,
    requiredTotal: requiredDocs.length,
    requiredDone,
    percentComplete: total > 0 ? Math.round((totalDone / total) * 100) : 0,
    requiredReady: requiredDocs.length > 0 && requiredDone === requiredDocs.length,
  };
}

/**
 * Filters public catalog sources strictly via projectPublicSource (excludes any private data).
 */
export function filterPublicSources(
  sources,
  { query = '', tier = 'all', stateCode = 'ALL', freshnessFilter = 'all' } = {},
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  const normalizedQuery = String(query || '').trim().toLowerCase();
  const list = Array.isArray(sources) ? sources : OFFICIAL_SOURCES;

  return list
    .map((item) => enrichSourceRecord(item, referenceDate))
    .filter(Boolean)
    .filter((item) => {
      if (tier !== 'all' && item.authorityTier !== tier) {
        return false;
      }
      if (stateCode && stateCode !== 'ALL') {
        const matchesState = item.stateCodes.includes('ALL') || item.stateCodes.includes(stateCode);
        if (!matchesState) return false;
      }
      if (freshnessFilter === 'flagged') {
        if (!item.freshness.needsVerification) return false;
      } else if (freshnessFilter !== 'all' && item.freshness.state !== freshnessFilter) {
        return false;
      }
      if (normalizedQuery) {
        const haystack = [
          item.sourceId,
          item.title,
          item.issuingAuthority,
          item.applicableGeography,
          item.ruleOrNoticeVersion,
          item.conflictOrGapNote || '',
          item.scopeBoundary || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(normalizedQuery)) {
          return false;
        }
      }
      return true;
    });
}

/**
 * Exports strictly public catalog sources as JSON (never includes private notes or drafts).
 */
export function exportPublicSourcesJson(sources, referenceDate = DEFAULT_REFERENCE_DATE) {
  const sanitized = (Array.isArray(sources) ? sources : OFFICIAL_SOURCES)
    .map((record) => enrichSourceRecord(record, referenceDate))
    .filter(Boolean)
    .map((item) => ({
      sourceId: item.sourceId,
      title: item.title,
      issuingAuthority: item.issuingAuthority,
      authorityTier: item.authorityTier,
      sourceUrl: item.sourceUrl,
      lastVerifiedDate: item.lastVerifiedDate,
      publicationDate: item.publicationDate,
      applicableGeography: item.applicableGeography,
      ruleOrNoticeVersion: item.ruleOrNoticeVersion,
      verificationStatus: item.verificationStatus,
      freshnessState: item.freshness.state,
      conflictOrGapNote: item.conflictOrGapNote,
      scopeBoundary: item.scopeBoundary,
    }));

  return JSON.stringify(
    {
      issue: FEATURE_ISSUE,
      catalogVersion: CATALOG_VERSION,
      referenceDate,
      containsPersonalData: false,
      disclaimer:
        'Public official-source metadata only. Informational aid; not a government service or legal determination.',
      sources: sanitized,
    },
    null,
    2,
  );
}

/**
 * Exports strictly public catalog sources as CWE-1236 formula-safe CSV.
 */
export function exportPublicSourcesCsv(sources, referenceDate = DEFAULT_REFERENCE_DATE) {
  const headers = [
    'sourceId',
    'title',
    'issuingAuthority',
    'authorityTier',
    'sourceUrl',
    'lastVerifiedDate',
    'publicationDate',
    'applicableGeography',
    'ruleOrNoticeVersion',
    'verificationStatus',
    'freshnessState',
    'conflictOrGapNote',
  ];

  const rows = (Array.isArray(sources) ? sources : OFFICIAL_SOURCES)
    .map((record) => enrichSourceRecord(record, referenceDate))
    .filter(Boolean)
    .map((item) =>
      [
        item.sourceId,
        item.title,
        item.issuingAuthority,
        item.authorityTier,
        item.sourceUrl || '',
        item.lastVerifiedDate || '',
        item.publicationDate || '',
        item.applicableGeography,
        item.ruleOrNoticeVersion,
        item.verificationStatus,
        item.freshness.state,
        item.conflictOrGapNote || '',
      ]
        .map(escapeCsvCell)
        .join(','),
    );

  return [headers.map(escapeCsvCell).join(','), ...rows].join('\n');
}

/**
 * Generates a plain-text personal preparation checklist (zero personal identifiers).
 */
export function buildChecklistSummaryText(guidance, checkedDocIds = []) {
  const checkedSet = new Set(Array.isArray(checkedDocIds) ? checkedDocIds : []);
  const lines = [
    `LAND RECORD MUTATION, INHERITANCE & APPEAL GUIDE (#${FEATURE_ISSUE})`,
    `Catalog: ${guidance.summary.catalogVersion} | Jurisdiction: ${guidance.jurisdiction.name}`,
    `Land context: ${guidance.landContext.label}`,
    `Matter: ${guidance.matter.label}`,
    `Current status: ${guidance.caseStatus.label}`,
    '',
    'PRIMARY AUTHORITY & TERMINOLOGY',
    `- Record term: ${guidance.summary.localRecordTerm}`,
    `- Mutation term: ${guidance.summary.mutationTerm}`,
    `- Field authority: ${guidance.summary.primaryFieldAuthority}`,
    `- First appeal: ${guidance.jurisdiction.firstAppealAuthority}`,
    `- Second / revision: ${guidance.jurisdiction.secondOrRevisionAuthority}`,
    '',
    'DOCUMENT PREPARATION CHECKLIST',
    ...guidance.tailoredDocuments.map(
      (doc) => `${checkedSet.has(doc.docId) ? '[x]' : '[ ]'} (${doc.group}) ${doc.label}`,
    ),
    '',
    'OFFICIAL SOURCES TO VERIFY',
    ...guidance.stateSources.map(
      (src) =>
        `- ${src.title} [${src.freshness.label}] (${src.lastVerifiedDate || 'no verified date'}): ${src.sourceUrl || 'Verify locally'}`,
    ),
    '',
    'DISCLAIMER',
    'Information and navigation aid only. Not a government service, legal determination, or guarantee of outcome.',
    'Do NOT add Aadhaar, PAN, OTP, PIN, passwords, or bank account numbers to this checklist.',
  ];
  return lines.join('\n');
}

/**
 * Formats a sanitized, local-only markdown report aligned with
 * `.github/ISSUE_TEMPLATE/incorrect_information.md`.
 */
export function buildCorrectionIssueMarkdown(rawDraft) {
  const { draft, warnings, urlRejected } = sanitizeCorrectionDraft(rawDraft);
  const target = draft.sourceId ? SOURCE_BY_ID.get(draft.sourceId) : null;
  const categoryLabels = {
    outdated_information: 'Outdated information',
    incorrect_requirement: 'Incorrect requirement',
    broken_link: 'Broken link',
    missing_information: 'Missing information',
    conflicting_portal: 'Other (conflicting/transitioning portal)',
    other: 'Other',
  };

  const lines = [
    `**Service Name**`,
    target
      ? `${target.title} (${target.sourceId})`
      : 'Land Record Mutation, Inheritance and Appeal Guide (#6893)',
    '',
    '**What is wrong?**',
    ...Object.entries(categoryLabels).map(([key, label]) =>
      `- [${draft.category === key ? 'x' : ' '}] ${label}`,
    ),
    '',
    '**Describe the incorrect information**',
    draft.description || '(Add a brief, non-personal description before opening the issue.)',
    '',
    '**Provide the correct information (if known)**',
    draft.proposedCorrection || '(Not provided)',
    '',
    '**Official Source**',
    draft.officialSourceUrl || '(Add an official HTTPS .gov.in / .nic.in link if available.)',
    '',
    '---',
    '_Prepared locally in Civic Help Setu (#6893). Not auto-submitted. Please verify no personal data appears above before pasting into GitHub._',
  ];

  return {
    draft,
    warnings,
    urlRejected,
    markdown: lines.join('\n'),
  };
}
