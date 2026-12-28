/**
 * @file engine.js
 * @description Pure domain logic for Municipal Cremation Ground and Burial
 * Service Records Access Guide (#6967): freshness checks, jurisdiction-aware
 * authority resolution across central/state/district/local-body tiers,
 * document checklist tailoring, process stages, safe escalation routing,
 * source filtering, data-health summaries, enquiry note validation, and
 * redacted export/correction-report builders.
 */

import {
  DOCUMENT_CHECKLIST_ITEMS,
  ESCALATION_TIERS,
  GUIDE_META,
  JURISDICTION_TIERS,
  MANAGING_BODIES,
  OFFICIAL_SOURCES,
  PROCESS_STAGES,
  RECORD_TYPES,
  STATE_PROFILES,
} from './catalog.js';
import {
  cleanLine,
  cleanParagraph,
  findSensitiveDataIssues,
  hasDisallowedUpload,
  redactDraftObject,
  redactGuideText,
} from './privacy.js';
import { isValidIsoDate, validateCorrectionReport } from './schema.js';

const MS_PER_DAY = 86_400_000;

export function daysSinceIso(dateStr, referenceDate = GUIDE_META.defaultReferenceDate) {
  if (!isValidIsoDate(dateStr) || !isValidIsoDate(referenceDate)) return null;
  const start = Date.parse(`${dateStr}T00:00:00Z`);
  const end = Date.parse(`${referenceDate}T00:00:00Z`);
  return Math.floor((end - start) / MS_PER_DAY);
}

/**
 * Evaluates source freshness transparently, honoring explicit conflict,
 * unavailable, and incomplete flags as well as >180-day staleness.
 */
export function evaluateSourceStatus(
  source,
  referenceDate = GUIDE_META.defaultReferenceDate,
  maxAgeDays = GUIDE_META.maxFreshAgeDays,
) {
  if (!source) {
    return { status: 'unavailable', badge: '[UNAVAILABLE]', ageDays: null };
  }
  if (source.freshnessState === 'conflicting') {
    return { status: 'conflicting', badge: '[CONFLICT]', ageDays: daysSinceIso(source.lastVerifiedAt, referenceDate) };
  }
  if (source.freshnessState === 'unavailable') {
    return { status: 'unavailable', badge: '[UNAVAILABLE]', ageDays: daysSinceIso(source.lastVerifiedAt, referenceDate) };
  }
  if (source.freshnessState === 'incomplete') {
    return { status: 'incomplete', badge: '[INCOMPLETE]', ageDays: daysSinceIso(source.lastVerifiedAt, referenceDate) };
  }
  const ageDays = daysSinceIso(source.lastVerifiedAt, referenceDate);
  if (ageDays === null || source.freshnessState === 'outdated' || ageDays > maxAgeDays) {
    return { status: 'outdated', badge: '[OUTDATED]', ageDays };
  }
  return { status: 'verified', badge: '[VERIFIED]', ageDays };
}

export function getSourceById(sourceId, sources = OFFICIAL_SOURCES) {
  return sources.find((entry) => entry.id === sourceId) || null;
}

/**
 * Resolves the recommended authority pathway across central, state, district,
 * and local-body tiers based on user decision-point selections.
 */
export function resolveAuthorityPathway(inputs = {}, sources = OFFICIAL_SOURCES) {
  const stateId = inputs.stateId || 'national_generic';
  const managingBody = inputs.managingBody || 'municipal_corp';
  const recordType = inputs.recordType || 'cremation_slip';
  const registerStatus = inputs.registerStatus || 'recent_within_1yr';

  const stateProfile =
    STATE_PROFILES.find((entry) => entry.id === stateId) || STATE_PROFILES[0];
  const bodyMeta =
    MANAGING_BODIES.find((entry) => entry.id === managingBody) || MANAGING_BODIES[0];
  const recordMeta =
    RECORD_TYPES.find((entry) => entry.id === recordType) || RECORD_TYPES[0];

  const uncertaintyFlags = [];

  if (stateProfile.dataQuality === 'incomplete') {
    uncertaintyFlags.push({
      code: 'incomplete',
      badge: '[INCOMPLETE]',
      message:
        'State-specific municipal cremation/burial record rules are not catalogued here. Confirm local rules on the official State/UT portal before applying.',
    });
  }
  if (stateProfile.dataQuality === 'conflicting' || managingBody === 'unsure') {
    uncertaintyFlags.push({
      code: 'conflicting',
      badge: '[CONFLICT]',
      message:
        'Custody may be split or disputed between overlapping bodies (e.g., municipal ward, Gram Panchayat, Cantonment, or Trust). Obtain written confirmation of the custodian.',
    });
  }
  if (registerStatus === 'record_missing_or_denied') {
    uncertaintyFlags.push({
      code: 'unavailable',
      badge: '[UNAVAILABLE]',
      message:
        'Reported missing, damaged, or denied records cannot be resolved through this guide. Request a written non-availability or refusal note and use the safe escalation ladder.',
    });
  }
  if (registerStatus === 'older_archived' || registerStatus === 'unknown_date') {
    uncertaintyFlags.push({
      code: 'incomplete',
      badge: '[INCOMPLETE]',
      message:
        'Older or undated registers may sit in zonal archives or have variable retention rules. Ask for the record-room transfer status and approximate volume period.',
    });
  }

  let primaryTier = 'local_body';
  let primaryAuthority = stateProfile.primaryAuthority;
  let primarySourceId;
  let secondaryAuthorities;
  let separationWarning = '';

  if (managingBody === 'cantonment') {
    primaryAuthority = 'Cantonment Board Office (eChhawani / DGDE, Ministry of Defence)';
    primarySourceId = 'src-cantt';
    secondaryAuthorities = [
      'Central RTI Online Portal (rtionline.gov.in) — Cantonment Boards are central public authorities',
      'Local Registrar of Births & Deaths (for statutory Death Certificate)',
    ];
  } else if (managingBody === 'waqf_or_trust') {
    primaryAuthority = 'Local Managing Committee / Mutawalli & State Waqf Board (if notified Waqf)';
    primarySourceId = 'src-waqf';
    secondaryAuthorities = [
      'Municipal Health Wing / Gram Panchayat (for statutory death registration or civic oversight)',
      'State Waqf Board / Charity Commissioner (as applicable under state rules)',
    ];
  } else if (managingBody === 'gram_panchayat') {
    primaryAuthority = 'Gram Panchayat Office / Panchayat Secretary';
    primarySourceId = stateId === 'uttar_pradesh' ? 'src-up-panchayat' : 'src-india-states';
    secondaryAuthorities = [
      'Block Development Office (BDO) / Sub-Divisional Magistrate (SDM)',
      'District Registrar of Births & Deaths (for delayed/reconciled civil death registration)',
    ];
  } else if (managingBody === 'unsure') {
    primaryTier = 'district';
    primaryAuthority = 'District Collector / SDM Office or Municipal Ward Desk (written custody check)';
    primarySourceId = 'src-india-states';
    secondaryAuthorities = [
      'Adjacent Municipal Corporation / Council Health Wing',
      'Gram Panchayat / Cantonment Board (depending on notified boundary)',
    ];
  } else {
    // Municipal corporation / council
    if (stateId === 'delhi') primarySourceId = 'src-mcd';
    else if (stateId === 'maharashtra') primarySourceId = 'src-mcgm';
    else if (stateId === 'karnataka') primarySourceId = 'src-bbmp';
    else if (stateId === 'uttar_pradesh') primarySourceId = 'src-up-panchayat';
    else primarySourceId = 'src-india-states';

    secondaryAuthorities = [
      'Local Registrar of Births & Deaths (for statutory Death Certificate under RBD Act, 1969)',
      'State Grievance Portal / District Magistrate (for unresolved escalation)',
    ];
  }

  if (recordType === 'death_cert_link' || recordType === 'correction_mismatch') {
    separationWarning =
      'Cremation/burial facility slips are operational acknowledgements — they are separate from the statutory Death Certificate issued by the Registrar of Births & Deaths (CRS / RBD Act, 1969).';
    if (!secondaryAuthorities.some((item) => item.includes('CRS'))) {
      secondaryAuthorities.unshift(
        'Registrar of Births & Deaths / Civil Registration System (crsorgi.gov.in)',
      );
    }
  } else if (recordType === 'land_vs_register') {
    primaryTier = 'district';
    separationWarning =
      'Burial/cremation register custody does NOT prove land title or plot ownership. Underlying land survey/khasra records sit separately with District Revenue / Tehsildar / Municipal Estate offices.';
    secondaryAuthorities.unshift(
      stateId === 'uttar_pradesh'
        ? 'Board of Revenue — UP Bhulekh (upbhulekh.gov.in) for land survey records'
        : 'District Revenue / Tehsildar Land Records Office (for underlying land survey records)',
    );
  }

  const primarySource =
    getSourceById(primarySourceId, sources) || getSourceById('src-india-states', sources);
  const freshness = evaluateSourceStatus(primarySource);
  if (freshness.status === 'outdated') {
    uncertaintyFlags.push({
      code: 'outdated',
      badge: '[OUTDATED]',
      message:
        'The matched official source record is older than 180 days since last review. Verify current instructions directly on the official portal.',
    });
  }

  return {
    stateProfile,
    bodyMeta,
    recordMeta,
    registerStatus,
    primaryTier,
    tierMeta: JURISDICTION_TIERS.find((t) => t.id === primaryTier) || JURISDICTION_TIERS[3],
    primaryAuthority,
    secondaryAuthorities,
    separationWarning,
    uncertaintyFlags,
    provenance: {
      authority: primarySource?.authority || primaryAuthority,
      sourceUrl: primarySource?.sourceUrl || stateProfile.sourceUrl,
      lastVerifiedAt: primarySource?.lastVerifiedAt || stateProfile.lastVerifiedAt,
      geography: primarySource?.geography || stateProfile.label,
      ruleVersion: stateProfile.ruleVersion,
      freshnessStatus: freshness.status,
      freshnessBadge: freshness.badge,
    },
    grievanceUrl: stateProfile.grievanceUrl,
  };
}

/**
 * Tailors the upload-free document preparation checklist to the user's selections.
 */
export function buildDocumentChecklist(inputs = {}) {
  const recordType = inputs.recordType || 'cremation_slip';
  const managingBody = inputs.managingBody || 'municipal_corp';
  const registerStatus = inputs.registerStatus || 'recent_within_1yr';

  return DOCUMENT_CHECKLIST_ITEMS.filter((item) => {
    const matchesRecord =
      item.recordTypes.includes('all') || item.recordTypes.includes(recordType);
    const matchesBody =
      item.managingBodies.includes('all') ||
      item.managingBodies.includes(managingBody);
    const matchesStatus =
      !item.registerStatuses || item.registerStatuses.includes(registerStatus);
    return matchesRecord && matchesBody && matchesStatus;
  });
}

/**
 * Returns process stages enriched with official source provenance metadata.
 */
export function getProcessStagesWithProvenance(sources = OFFICIAL_SOURCES) {
  return PROCESS_STAGES.map((stage) => {
    const source = getSourceById(stage.sourceId, sources);
    const status = evaluateSourceStatus(source);
    return {
      ...stage,
      provenance: {
        authority: source?.authority || 'Confirm locally',
        sourceUrl: source?.sourceUrl || 'https://www.india.gov.in/official-website-states-and-union-territories',
        lastVerifiedAt: source?.lastVerifiedAt || GUIDE_META.defaultReferenceDate,
        geography: source?.geography || 'India',
        ruleVersion: source?.ruleVersion || GUIDE_META.defaultRuleVersion,
        freshnessStatus: status.status,
        freshnessBadge: status.badge,
      },
    };
  });
}

/**
 * Returns tiered safe escalation routes enriched with source provenance.
 * Automatically surfaces state grievance portals (e.g., Jansunwai for UP) and
 * central RTI note for Cantonment Boards.
 */
export function getEscalationRoutes(inputs = {}, sources = OFFICIAL_SOURCES) {
  const stateId = inputs.stateId || 'national_generic';
  const managingBody = inputs.managingBody || 'municipal_corp';

  return ESCALATION_TIERS.map((entry) => {
    let sourceId = entry.sourceId;
    let title = entry.title;
    let note = '';

    if (entry.level === 4 && stateId === 'uttar_pradesh') {
      sourceId = 'src-up-jansunwai';
      title = 'Jansunwai / IGRS Uttar Pradesh State Grievance Portal';
      note = 'Primary state-level escalation route for UP local-body and district records enquiries.';
    } else if (entry.level === 5 && managingBody === 'cantonment') {
      note = 'Cantonment Boards are central public authorities; RTI Online (rtionline.gov.in) applies directly.';
    } else if (entry.level === 5) {
      note = 'Municipal corporations and Gram Panchayats fall under respective State RTI portals/rules rather than the central RTI Online portal.';
    }

    const source = getSourceById(sourceId, sources);
    const status = evaluateSourceStatus(source);
    return {
      ...entry,
      title,
      note,
      provenance: {
        authority: source?.authority || 'Official authority',
        sourceUrl: source?.sourceUrl || 'https://pgportal.gov.in/',
        lastVerifiedAt: source?.lastVerifiedAt || GUIDE_META.defaultReferenceDate,
        geography: source?.geography || 'India',
        ruleVersion: source?.ruleVersion || GUIDE_META.defaultRuleVersion,
        freshnessStatus: status.status,
        freshnessBadge: status.badge,
      },
    };
  });
}

/**
 * Filter official & illustrative sources by tier, freshness state, kind, and query.
 */
export function filterSources(
  sources = OFFICIAL_SOURCES,
  filters = {},
  referenceDate = GUIDE_META.defaultReferenceDate,
) {
  const q = String(filters.query || '').trim().toLowerCase();
  const tier = filters.tier || 'all';
  const status = filters.status || 'all';
  const dataKind = filters.dataKind || 'all';

  return sources
    .map((src) => ({
      ...src,
      evaluated: evaluateSourceStatus(src, referenceDate),
    }))
    .filter((src) => {
      if (tier !== 'all' && src.tier !== tier) return false;
      if (dataKind !== 'all' && src.dataKind !== dataKind) return false;
      if (status !== 'all' && src.evaluated.status !== status) return false;
      if (q) {
        const haystack = [
          src.title,
          src.authority,
          src.geography,
          src.ruleVersion,
          src.summary,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
}

/**
 * Summarize source freshness and data-quality counts for transparency banners.
 */
export function summarizeDataHealth(
  sources = OFFICIAL_SOURCES,
  referenceDate = GUIDE_META.defaultReferenceDate,
) {
  const counts = {
    total: sources.length,
    officialCount: 0,
    demoCount: 0,
    verified: 0,
    outdated: 0,
    conflicting: 0,
    unavailable: 0,
    incomplete: 0,
  };

  for (const src of sources) {
    if (src.dataKind === 'illustrative_demo') counts.demoCount += 1;
    else counts.officialCount += 1;
    const { status } = evaluateSourceStatus(src, referenceDate);
    counts[status] = (counts[status] || 0) + 1;
  }
  return counts;
}

/**
 * Validate local enquiry preparation notes against privacy minimization rules.
 */
export function validateEnquiryDraft(draft = {}) {
  const errors = [];
  if (hasDisallowedUpload(draft)) {
    errors.push('File uploads are not accepted in this guide.');
  }
  const notes = String(draft.notes || '');
  const facilityLabel = String(draft.facilityLabel || '');
  const sensitiveIssues = [
    ...findSensitiveDataIssues(notes),
    ...findSensitiveDataIssues(facilityLabel),
  ];
  return {
    valid: errors.length === 0 && sensitiveIssues.length === 0,
    errors,
    sensitiveIssues: Array.from(new Set(sensitiveIssues)),
  };
}

/**
 * Build a privacy-safe, redacted preparation summary for export (.txt / .json).
 */
export function buildRedactedSummary({
  inputs = {},
  checkedDocIds = [],
  draft = {},
  sources = OFFICIAL_SOURCES,
} = {}) {
  const pathway = resolveAuthorityPathway(inputs, sources);
  const checklist = buildDocumentChecklist(inputs);
  const { draft: redactedDraft, redactedFields } = redactDraftObject(draft);

  return {
    schemaVersion: GUIDE_META.schemaVersion,
    officialStatus: 'local_preparation_guide_not_submitted',
    generatedOn: GUIDE_META.defaultReferenceDate,
    disclaimer: GUIDE_META.disclaimerBody,
    jurisdiction: {
      state: pathway.stateProfile.label,
      managingBody: pathway.bodyMeta.label,
      recordType: pathway.recordMeta.label,
      registerStatus: pathway.registerStatus,
      tier: pathway.tierMeta.label,
      primaryAuthority: pathway.primaryAuthority,
      sourceUrl: pathway.provenance.sourceUrl,
      lastVerifiedAt: pathway.provenance.lastVerifiedAt,
      ruleVersion: pathway.provenance.ruleVersion,
      freshnessStatus: pathway.provenance.freshnessStatus,
    },
    uncertaintyFlags: pathway.uncertaintyFlags,
    checklist: checklist.map((item) => ({
      id: item.id,
      label: item.label,
      checked: checkedDocIds.includes(item.id),
    })),
    notes: redactGuideText(cleanParagraph(redactedDraft.notes || '', 500), 500),
    facilityLabel: redactGuideText(cleanLine(redactedDraft.facilityLabel || '', 120), 120),
    redactedFields,
  };
}

/**
 * Build a redacted, non-submitted correction report payload ready for user review.
 */
export function buildCorrectionReportDraft(rawReport = {}) {
  const validation = validateCorrectionReport(rawReport);
  const sensitiveIssues = [
    ...findSensitiveDataIssues(String(rawReport.summary || '')),
    ...findSensitiveDataIssues(String(rawReport.geography || '')),
  ];

  if (!validation.valid) {
    return {
      ok: false,
      errors: validation.errors,
      sensitiveIssues: Array.from(new Set(sensitiveIssues)),
      payload: null,
    };
  }

  return {
    ok: true,
    errors: {},
    sensitiveIssues: Array.from(new Set(sensitiveIssues)),
    payload: {
      schemaVersion: GUIDE_META.schemaVersion,
      officialStatus: 'local_correction_draft_not_sent',
      issueType: cleanLine(rawReport.issueType, 60),
      geography: redactGuideText(cleanLine(rawReport.geography, 120), 120),
      officialUrl: cleanLine(rawReport.officialUrl || '', 240),
      summary: redactGuideText(cleanParagraph(rawReport.summary, 600), 600),
      createdOn: GUIDE_META.defaultReferenceDate,
      note: 'Review and remove any personal details before sharing with repository maintainers via an issue or PR.',
    },
  };
}
