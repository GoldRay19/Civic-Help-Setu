/**
 * @file engine.js
 * @description Deterministic domain logic for source-health evaluation, authority
 * routing across state/district/department/service variations, non-binding
 * Section 12 informational guidance, declarations & document checklist assembly,
 * public process milestone tracking, delay/inaccessibility report generation,
 * filtering, and safe TXT/CSV/JSON exports (#6437).
 */

import {
  APPLICATION_CHANNELS,
  AUTHORITY_TIERS,
  DEPARTMENT_FORUMS,
  DOCUMENT_CHECKLIST_ITEMS,
  ELIGIBILITY_CATEGORIES,
  ESCALATION_LADDER,
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
  PORTAL_META,
  PUBLIC_PROCESS_MILESTONES,
  REFERENCE_DATE,
  REPORT_ISSUE_TYPES,
  REQUIRED_DECLARATIONS,
  REVIEW_DUE_SOON_DAYS,
  SERVICE_TYPES,
  STALE_AFTER_DAYS,
  SYNTHETIC_TRANSPARENCY_SAMPLES,
} from './catalog.js';
import { formatMaskedLocalRef, safeOfficialLink, sanitizeCsvCell, scrubSensitiveText } from './privacy.js';
import {
  isOfficialGovUrl,
  isValidIsoDate,
  parseIsoDateUtc,
  validateIssueReportInput,
} from './schemas.js';

const MS_PER_DAY = 86_400_000;

/**
 * Evaluates source freshness and health using strict precedence:
 *   1. missing_provenance  (invalid/non-gov URL, missing jurisdiction, invalid date)
 *   2. conflicting         (conflicting official endpoints/disclosures)
 *   3. unavailable         (upstream endpoint marked unavailable/withdrawn)
 *   4. stale               (lastVerifiedDate > staleAfterDays old)
 *   5. due_soon            (reviewDueSoonDays < age <= staleAfterDays, OR future date clock skew)
 *   6. incomplete          (verified portal, but local detail coverage explicitly incomplete)
 *   7. healthy             (verified within threshold against official HTTPS .gov.in/.nic.in)
 */
export function evaluateSourceHealth(
  source,
  {
    referenceDate = REFERENCE_DATE,
    staleAfterDays = STALE_AFTER_DAYS,
    reviewDueSoonDays = REVIEW_DUE_SOON_DAYS,
  } = {},
) {
  if (!source || typeof source !== 'object') {
    return {
      status: 'missing_provenance',
      badge: '[MISSING SOURCE]',
      ageDays: null,
      reason: 'Source metadata is missing.',
      isReliableForTimeSensitiveClaims: false,
    };
  }

  const refMs = parseIsoDateUtc(referenceDate);
  const verMs = parseIsoDateUtc(source.lastVerifiedDate);
  const validGovUrl = isOfficialGovUrl(source.url);
  const hasJurisdiction = Boolean(String(source.jurisdiction || '').trim());

  if (!validGovUrl || !hasJurisdiction || verMs === null || refMs === null) {
    return {
      status: 'missing_provenance',
      badge: '[MISSING SOURCE]',
      ageDays: null,
      reason: 'Official HTTPS .gov.in/.nic.in URL, jurisdiction, or valid ISO verification date is missing.',
      isReliableForTimeSensitiveClaims: false,
    };
  }

  const ageDays = Math.round((refMs - verMs) / MS_PER_DAY);

  if (source.conflictFlag === true) {
    return {
      status: 'conflicting',
      badge: '[CONFLICT]',
      ageDays,
      reason: source.conflictNote || 'Multiple official references disagree; confirm directly before acting.',
      isReliableForTimeSensitiveClaims: false,
    };
  }

  if (source.availabilityStatus === 'unavailable' || source.availabilityStatus === 'withdrawn') {
    return {
      status: 'unavailable',
      badge: '[UNAVAILABLE]',
      ageDays,
      reason: source.unavailableReason || 'Source endpoint is currently unavailable; use official fallback channels.',
      isReliableForTimeSensitiveClaims: false,
    };
  }

  if (ageDays > staleAfterDays) {
    return {
      status: 'stale',
      badge: '[STALE]',
      ageDays,
      reason: `Last verified ${ageDays} days ago (exceeds ${staleAfterDays}-day review threshold). Re-verify directly on the official portal.`,
      isReliableForTimeSensitiveClaims: false,
    };
  }

  if (ageDays < 0) {
    return {
      status: 'due_soon',
      badge: '[DATE CHECK]',
      ageDays,
      reason: 'Verification date is ahead of the current reference date (clock skew). Double-check directly.',
      isReliableForTimeSensitiveClaims: false,
    };
  }

  if (ageDays > reviewDueSoonDays) {
    return {
      status: 'due_soon',
      badge: '[REVIEW DUE]',
      ageDays,
      reason: `Last verified ${ageDays} days ago (approaching ${staleAfterDays}-day review limit).`,
      isReliableForTimeSensitiveClaims: true,
    };
  }

  if (source.coverageStatus === 'incomplete') {
    return {
      status: 'incomplete',
      badge: '[INCOMPLETE]',
      ageDays,
      reason: 'Official portal verified; granular district/taluk schedules or state thresholds are not cached locally.',
      isReliableForTimeSensitiveClaims: true,
    };
  }

  return {
    status: 'healthy',
    badge: '[VERIFIED PORTAL]',
    ageDays,
    reason: `Verified ${ageDays} day${ageDays === 1 ? '' : 's'} ago against official government domain.`,
    isReliableForTimeSensitiveClaims: true,
  };
}

/**
 * Enriches all sources with computed health status and produces an audit summary.
 */
export function auditSources(sources = OFFICIAL_SOURCES, options = {}) {
  const enriched = sources.map((source) => ({
    ...source,
    safeUrl: safeOfficialLink(source.url),
    health: evaluateSourceHealth(source, options),
  }));

  const counts = {
    total: enriched.length,
    healthy: 0,
    incomplete: 0,
    due_soon: 0,
    stale: 0,
    unavailable: 0,
    conflicting: 0,
    missing_provenance: 0,
  };

  enriched.forEach((s) => {
    const key = s.health.status;
    counts[key] = (counts[key] || 0) + 1;
  });

  const attentionCount =
    counts.stale + counts.unavailable + counts.conflicting + counts.missing_provenance + counts.due_soon;

  return { sources: enriched, counts, attentionCount };
}

/**
 * Resolves the appropriate legal services authority, channels, state/district/department/service
 * variation notes, and linked official sources without hard-coding one locality.
 */
export function resolveAuthorityRoute({
  jurisdictionId = 'all_india',
  customState = '',
  customDistrict = '',
  tier = '',
  departmentId = 'district_civil_court',
  serviceId = 'advice_notice',
  sources = OFFICIAL_SOURCES,
  referenceDate = REFERENCE_DATE,
} = {}) {
  const profile =
    JURISDICTION_PROFILES.find((j) => j.id === jurisdictionId) || JURISDICTION_PROFILES[0];
  const department =
    DEPARTMENT_FORUMS.find((d) => d.id === departmentId) || DEPARTMENT_FORUMS[0];
  const service =
    SERVICE_TYPES.find((s) => s.id === serviceId) || SERVICE_TYPES[0];

  const effectiveTierId = tier || service.tierHint || department.tierHint || 'district';
  const tierInfo =
    AUTHORITY_TIERS.find((t) => t.id === effectiveTierId) || AUTHORITY_TIERS[1];

  const cleanedCustomState = scrubSensitiveText(customState, { max: 80, multiline: false });
  const cleanedCustomDistrict = scrubSensitiveText(customDistrict, { max: 80, multiline: false });

  const displayState =
    jurisdictionId === 'custom'
      ? cleanedCustomState || 'Custom State / UT (enter name)'
      : profile.stateName;
  const displayDistrict = cleanedCustomDistrict || 'District not specified (confirm locally)';

  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  const profileSources = profile.sourceIds
    .map((id) => sourceMap.get(id))
    .filter(Boolean)
    .map((s) => ({
      ...s,
      safeUrl: safeOfficialLink(s.url),
      health: evaluateSourceHealth(s, { referenceDate }),
    }));

  const fallbackSource = sourceMap.get('src_nalsa_directory');
  if (profileSources.length === 0 && fallbackSource) {
    profileSources.push({
      ...fallbackSource,
      safeUrl: safeOfficialLink(fallbackSource.url),
      health: evaluateSourceHealth(fallbackSource, { referenceDate }),
    });
  }

  const matchedChannels = APPLICATION_CHANNELS.filter((c) =>
    c.tiers.includes(tierInfo.id),
  ).map((channel) => {
    const src = sourceMap.get(channel.sourceId);
    return {
      ...channel,
      safeOfficialUrl: safeOfficialLink(channel.officialUrl),
      safeAltUrl: channel.altUrl ? safeOfficialLink(channel.altUrl) : '',
      sourceHealth: src ? evaluateSourceHealth(src, { referenceDate }) : evaluateSourceHealth(null),
      lastVerifiedDate: src?.lastVerifiedDate || '',
    };
  });

  const hasUnreliableSource = profileSources.some((s) =>
    ['stale', 'unavailable', 'conflicting', 'missing_provenance'].includes(s.health.status),
  );

  // Recommend checking department/service tier mismatch (e.g., High Court matter routed to TLSC)
  let tierMismatchNotice = '';
  if (department.id === 'supreme_court' && tierInfo.id !== 'central') {
    tierMismatchNotice =
      'Supreme Court SLPs/appeals are handled by SCLSC (Central tier), not a local TLSC or DLSA.';
  } else if (department.id === 'high_court' && (tierInfo.id === 'local' || tierInfo.id === 'district')) {
    tierMismatchNotice =
      'High Court appeals/writs are handled by the High Court Legal Services Committee (HCLSC — State tier), not a TLSC/DLSA.';
  }

  return {
    displayState,
    displayDistrict,
    profile,
    tierInfo,
    department,
    service,
    tierMismatchNotice,
    hasUnreliableSource,
    sources: profileSources,
    channels: matchedChannels,
    isOfficialRoutingDecision: false,
    submitsExternally: false,
  };
}

/**
 * Builds informational Section 12 guidance plus applicable declarations and
 * document checklist. Explicitly NEVER determines legal or financial eligibility.
 */
export function buildEligibilityAndDocsGuide({
  categoryId = 'unsure',
  serviceId = 'advice_notice',
  jurisdictionId = 'all_india',
} = {}) {
  const category =
    ELIGIBILITY_CATEGORIES.find((c) => c.id === categoryId) || ELIGIBILITY_CATEGORIES[ELIGIBILITY_CATEGORIES.length - 1];
  const service = SERVICE_TYPES.find((s) => s.id === serviceId) || SERVICE_TYPES[0];
  const profile =
    JURISDICTION_PROFILES.find((j) => j.id === jurisdictionId) || JURISDICTION_PROFILES[0];

  const declarations = REQUIRED_DECLARATIONS.filter((d) => {
    if (d.onlyIncomePath && !category.requiresIncomeThreshold) return false;
    return true;
  });

  const requiredDocIds = new Set(['doc_intake_form', 'doc_identity', ...(service.documentsHint || [])]);
  if (category.id !== 'unsure') requiredDocIds.add('doc_category_proof');
  if (service.id === 'criminal_defense' || service.id === 'custody_prison_aid') {
    requiredDocIds.add('doc_custody_fir');
  }
  if (service.id === 'lawyer_change_followup') {
    requiredDocIds.add('doc_acknowledgement');
  }

  const documents = DOCUMENT_CHECKLIST_ITEMS.map((doc) => ({
    ...doc,
    recommendedForSelection: requiredDocIds.has(doc.id) || doc.appliesTo === 'all',
  }));

  return {
    category,
    incomeThresholdNote: category.requiresIncomeThreshold
      ? profile.incomeRuleNote
      : 'Category listed irrespective of income ceiling under statutory text, subject to formal verification by the competent Legal Services Authority.',
    declarations,
    documents,
    verifiesEligibility: false,
    isLegalDetermination: false,
  };
}

/**
 * Filters official sources by category, health status, and search query.
 */
export function filterSources(
  sources = OFFICIAL_SOURCES,
  { category = 'all', status = 'all', query = '', referenceDate = REFERENCE_DATE } = {},
) {
  const q = String(query || '').trim().toLowerCase();
  const audited = auditSources(sources, { referenceDate }).sources;
  return audited.filter((source) => {
    if (category !== 'all' && source.category !== category) return false;
    if (status !== 'all' && source.health.status !== status) return false;
    if (q) {
      const haystack = `${source.title} ${source.authority} ${source.jurisdiction} ${source.summary} ${source.url}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

/**
 * Filters synthetic district transparency sample records.
 * When `showDemoSamples` is false, hides synthetic sample rows cleanly.
 */
export function filterTransparencySamples(
  samples = SYNTHETIC_TRANSPARENCY_SAMPLES,
  {
    showDemoSamples = true,
    jurisdictionId = 'all',
    tier = 'all',
    serviceId = 'all',
    query = '',
    referenceDate = REFERENCE_DATE,
    sources = OFFICIAL_SOURCES,
  } = {},
) {
  if (!showDemoSamples) return [];
  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  const q = String(query || '').trim().toLowerCase();

  return samples
    .map((sample) => {
      const src = sourceMap.get(sample.sourceId);
      return {
        ...sample,
        safeSourceUrl: src ? safeOfficialLink(src.url) : '',
        sourceTitle: src?.title || 'Official Source Reference',
        sourceHealth: src ? evaluateSourceHealth(src, { referenceDate }) : evaluateSourceHealth(null),
      };
    })
    .filter((sample) => {
      if (jurisdictionId !== 'all' && jurisdictionId !== 'all_india' && jurisdictionId !== 'custom') {
        if (sample.jurisdictionId !== jurisdictionId) return false;
      }
      if (tier !== 'all' && sample.tier !== tier) return false;
      if (serviceId !== 'all' && sample.serviceTypeId !== serviceId) return false;
      if (q) {
        const haystack = `${sample.state} ${sample.district} ${sample.channelLabel} ${sample.accessibilityNote} ${sample.delayFlagNote}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
}

/**
 * Creates a sanitized local milestone follow-up note (never transmitted).
 */
export function createMilestoneEntry({ milestoneId, localRef, recordedDate, note, classification = 'observation' }) {
  const milestone = PUBLIC_PROCESS_MILESTONES.find((m) => m.id === milestoneId);
  if (!milestone) {
    return { ok: false, error: 'Select a valid process milestone.' };
  }
  const cleanNote = scrubSensitiveText(note, { max: 500, multiline: false });
  if (cleanNote.length < 5) {
    return { ok: false, error: 'Enter a short neutral follow-up note (at least 5 characters).' };
  }
  const safeDate = isValidIsoDate(recordedDate) ? recordedDate.trim() : '';
  const maskedRef = formatMaskedLocalRef(localRef);
  const allowedClassifications = new Set(['official_copy', 'observation', 'private_note']);
  const safeClass = allowedClassifications.has(classification) ? classification : 'observation';

  return {
    ok: true,
    entry: {
      id: `msnote_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      milestoneId: milestone.id,
      milestoneTitle: milestone.title,
      maskedRef,
      recordedDate: safeDate,
      classification: safeClass,
      note: cleanNote,
      verifiedOfficial: false,
      submittedExternally: false,
    },
  };
}

/**
 * Validates and builds an unsent, privacy-scrubbed report checklist draft for
 * inaccessible services or unexplained delays.
 */
export function buildUnsentIssueDraft(rawInput, { referenceDate = REFERENCE_DATE } = {}) {
  const validIssueIds = new Set(REPORT_ISSUE_TYPES.map((t) => t.id));
  const validation = validateIssueReportInput(rawInput, { validIssueIds, referenceDate });
  if (!validation.valid) {
    return { ok: false, errors: validation.errors };
  }
  const issue = REPORT_ISSUE_TYPES.find((t) => t.id === rawInput.issueType);
  const tier = AUTHORITY_TIERS.find((t) => t.id === rawInput.authorityLevel);

  return {
    ok: true,
    draft: {
      id: `draft_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      issueType: issue.id,
      issueLabel: issue.label,
      escalationPrimary: issue.escalationPrimary,
      authorityLevel: tier ? tier.shortLabel : scrubSensitiveText(rawInput.authorityLevel, { max: 60, multiline: false }),
      stateOrUt: scrubSensitiveText(rawInput.stateOrUt, { max: 80, multiline: false }),
      district: scrubSensitiveText(rawInput.district || '', { max: 80, multiline: false }),
      observedDate: isValidIsoDate(rawInput.observedDate) ? rawInput.observedDate.trim() : '',
      maskedRef: formatMaskedLocalRef(rawInput.localRef || ''),
      summary: scrubSensitiveText(rawInput.summary, { max: 1000, multiline: true }),
      createdAt: referenceDate,
      submitsExternally: false,
      isLegalComplaint: false,
    },
  };
}

/**
 * Generates a plain-text, privacy-safe summary suitable for copying or printing.
 */
export function buildPlainTextSummary({ route, guide, milestoneNotes = [], reportDrafts = [] }) {
  const lines = [
    PORTAL_META.title,
    `Schema: ${PORTAL_META.schemaVersion} | Reference Date: ${PORTAL_META.referenceDate}`,
    '',
    `NOTICE: ${PORTAL_META.nonGovernmentNotice}`,
    `BOUNDARY: ${PORTAL_META.nonSubmissionNotice}`,
    '',
    '--- AUTHORITY & CHANNEL ROUTE ---',
    `State / UT: ${route.displayState}`,
    `District: ${route.displayDistrict}`,
    `Authority Tier: ${route.tierInfo.primaryAuthority}`,
    `Department / Forum: ${route.department.label}`,
    `Service Type: ${route.service.label}`,
    '',
    '--- OFFICIAL SOURCES & DATES ---',
    ...route.sources.map(
      (s) => `- ${s.title} (${s.health.badge}) | ${s.jurisdiction} | Verified: ${s.lastVerifiedDate} | ${s.safeUrl}`,
    ),
    '',
    '--- INFORMATIONAL SECTION 12 CATEGORY (NOT VERIFIED) ---',
    `Category: ${guide.category.label} (${guide.category.sectionRef})`,
    `Note: ${guide.incomeThresholdNote}`,
    '',
    '--- CHECKLIST: DECLARATIONS & DOCUMENTS ---',
    ...guide.declarations.map((d) => `- [Declaration] ${d.title}`),
    ...guide.documents.filter((d) => d.recommendedForSelection).map((d) => `- [Document] ${d.label}`),
  ];

  // Include only non-private notes in default summary export
  const exportableNotes = milestoneNotes.filter((n) => n.classification !== 'private_note');
  if (exportableNotes.length > 0) {
    lines.push('', '--- LOCAL FOLLOW-UP NOTES (UNVERIFIED) ---');
    exportableNotes.forEach((n) => {
      lines.push(
        `- ${n.milestoneTitle} | Ref: ${n.maskedRef || 'none'} | Date: ${n.recordedDate || 'unspecified'} | ${n.note}`,
      );
    });
  }

  if (reportDrafts.length > 0) {
    lines.push('', '--- UNSENT DELAY / ACCESSIBILITY DRAFTS ---');
    reportDrafts.forEach((d) => {
      lines.push(
        `- [${d.issueLabel}] ${d.stateOrUt}${d.district ? ` / ${d.district}` : ''} | Ref: ${d.maskedRef || 'none'} | ${d.summary}`,
      );
    });
  }

  lines.push('', '--- ESCALATION REFERENCES ---');
  ESCALATION_LADDER.forEach((step) => {
    lines.push(`${step.level}. ${step.authority} — ${step.officialUrl}`);
  });

  return lines.join('\n');
}

/**
 * Generates a formula-safe CSV of official sources with visible dates & disclaimers.
 */
export function buildSourcesCsv(sources = OFFICIAL_SOURCES, options = {}) {
  const audited = auditSources(sources, options).sources;
  const headers = [
    'title',
    'authority',
    'jurisdiction',
    'category',
    'rule_version',
    'health_status',
    'last_verified_date',
    'official_url',
    'disclaimer',
  ];
  const rows = audited.map((s) =>
    [
      s.title,
      s.authority,
      s.jurisdiction,
      s.category,
      s.ruleVersion,
      s.health.badge,
      s.lastVerifiedDate,
      s.safeUrl,
      PORTAL_META.nonSubmissionNotice,
    ]
      .map(sanitizeCsvCell)
      .join(','),
  );
  return [headers.join(','), ...rows].join('\n');
}

/**
 * Generates a privacy-safe JSON export preserving official metadata and disclaimers.
 */
export function buildPortalJsonExport({ route, sources = OFFICIAL_SOURCES, reportDrafts = [], referenceDate = REFERENCE_DATE }) {
  const audited = auditSources(sources, { referenceDate }).sources;
  return JSON.stringify(
    {
      portal: PORTAL_META.title,
      schemaVersion: PORTAL_META.schemaVersion,
      referenceDate,
      submitsExternally: false,
      verifiesEligibility: false,
      liveStatusAvailable: false,
      disclaimer: PORTAL_META.nonSubmissionNotice,
      selectedRoute: {
        state: route.displayState,
        district: route.displayDistrict,
        authorityTier: route.tierInfo.id,
        department: route.department.label,
        service: route.service.label,
      },
      officialSources: audited.map((s) => ({
        id: s.id,
        title: s.title,
        authority: s.authority,
        jurisdiction: s.jurisdiction,
        ruleVersion: s.ruleVersion,
        url: s.safeUrl,
        lastVerifiedDate: s.lastVerifiedDate,
        healthStatus: s.health.status,
      })),
      unsentLocalDrafts: reportDrafts.map((d) => ({
        issueType: d.issueType,
        issueLabel: d.issueLabel,
        stateOrUt: d.stateOrUt,
        district: d.district,
        maskedRef: d.maskedRef,
        observedDate: d.observedDate,
        summary: scrubSensitiveText(d.summary),
        submitsExternally: false,
      })),
    },
    null,
    2,
  );
}
