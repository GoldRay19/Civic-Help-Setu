import {
  AMBIGUITY_ALLOWED_TRANSITIONS,
  AMBIGUITY_STATES,
  CONFIDENTIALITY_LEVELS,
  CONFIDENTIALITY_RULES,
  GUIDANCE_VERSION_HISTORY,
  JURISDICTION_PROFILES,
  LOCATION_NEXUS_OPTIONS,
  NAVIGATOR_META,
  OFFICIAL_SOURCES,
  READINESS_CHECKLIST_TEMPLATES,
  SERVICE_PATHWAYS,
  USER_ROLES,
} from './catalog.js';
import {
  isOfficialGovHttpsUrl,
  safeHttpsUrl,
  safeShareableOfficialUrl,
  sanitizeAndRedactText,
  sanitizeExportPayload,
  scanForSensitiveContent,
} from './privacy.js';
import {
  isValidIsoDate,
  validateAmbiguityInput,
  validateCorrectionDraftInput,
} from './schema.js';

const MS_PER_DAY = 86_400_000;

export function diffDaysUtc(fromIso, toIso) {
  if (!isValidIsoDate(fromIso) || !isValidIsoDate(toIso)) return null;
  const [fy, fm, fd] = fromIso.split('-').map(Number);
  const [ty, tm, td] = toIso.split('-').map(Number);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / MS_PER_DAY);
}

/**
 * Evaluates source freshness deterministically against referenceDate.
 * Automatically promotes 'verified' sources older than maxAgeDays (180d) to
 * 'outdated'. Preserves conflicting, incomplete, and unavailable states.
 */
export function evaluateFreshness(
  record,
  referenceDate = NAVIGATOR_META.referenceDate,
  maxAgeDays = NAVIGATOR_META.freshnessMaxAgeDays,
) {
  const baseState = record?.freshnessState || 'incomplete';
  const verifiedAt = record?.lastVerifiedAt || '';

  if (!isValidIsoDate(verifiedAt) || !isValidIsoDate(referenceDate)) {
    return {
      status: baseState === 'unavailable' ? 'unavailable' : 'incomplete',
      badge: baseState === 'unavailable' ? '[UNAVAILABLE]' : '[INCOMPLETE]',
      ageDays: null,
      warning: 'Verification date is missing or invalid; verify directly with the official authority.',
    };
  }

  const ageDays = diffDaysUtc(verifiedAt, referenceDate);
  if (ageDays < 0) {
    return {
      status: 'incomplete',
      badge: '[DATE CHECK]',
      ageDays,
      warning: `Source date (${verifiedAt}) is ahead of reference date (${referenceDate}); confirm current circular.`,
    };
  }

  if (baseState === 'unavailable') {
    return {
      status: 'unavailable',
      badge: '[UNAVAILABLE]',
      ageDays,
      warning: 'Official notice could not be confirmed or is unreachable; do not rely on stale summaries.',
    };
  }

  if (baseState === 'conflicting') {
    return {
      status: 'conflicting',
      badge: '[CONFLICT]',
      ageDays,
      warning: 'Conflicting official circulars or local handoff rules flagged; confirm active authority directly.',
    };
  }

  if (baseState === 'incomplete') {
    return {
      status: 'incomplete',
      badge: '[INCOMPLETE]',
      ageDays,
      warning: 'Jurisdiction-specific rules are incomplete; check official state/UT directories.',
    };
  }

  if (ageDays > maxAgeDays) {
    return {
      status: 'outdated',
      badge: '[OUTDATED]',
      ageDays,
      warning: `Last verified ${ageDays} days ago (exceeds ${maxAgeDays}-day review threshold). Re-verify against current official notice.`,
    };
  }

  return {
    status: 'verified',
    badge: '[VERIFIED]',
    ageDays,
    warning: '',
  };
}

export function getRoleById(roleId) {
  return USER_ROLES.find((role) => role.id === roleId) || USER_ROLES[0];
}

export function getJurisdictionById(jurisdictionId) {
  return (
    JURISDICTION_PROFILES.find((item) => item.id === jurisdictionId) ||
    JURISDICTION_PROFILES[0]
  );
}

export function getSourceById(sourceId) {
  return OFFICIAL_SOURCES.find((src) => src.id === sourceId) || null;
}

export function getConfidentialityRuleById(ruleId) {
  return CONFIDENTIALITY_RULES.find((rule) => rule.id === ruleId) || null;
}

/**
 * Evaluates jurisdiction profile and combines it with source freshness &
 * explicit uncertainty indicators.
 */
export function evaluateJurisdictionContext(
  jurisdictionId,
  referenceDate = NAVIGATOR_META.referenceDate,
) {
  const profile = getJurisdictionById(jurisdictionId);
  const freshness = evaluateFreshness(profile, referenceDate);
  const linkedSources = profile.sourceIds
    .map((id) => getSourceById(id))
    .filter(Boolean)
    .map((source) => ({
      ...source,
      safeUrl: safeHttpsUrl(source.sourceUrl),
      isOfficial: isOfficialGovHttpsUrl(source.sourceUrl),
      freshness: evaluateFreshness(source, referenceDate),
    }));

  const hasSourceWarning = linkedSources.some((src) => src.freshness.status !== 'verified');
  return {
    profile,
    freshness,
    linkedSources,
    hasUncertainty: freshness.status !== 'verified' || hasSourceWarning || Boolean(profile.ambiguityFlag),
  };
}

/**
 * Routes official external support pathways based on domain, location nexus,
 * urgency, and jurisdiction. Attaches confidentiality metadata & provenance.
 */
export function routeSupportPathways({
  jurisdictionId = 'national',
  domain = 'all',
  locationNexus = 'unsure_location',
  urgency = 'planning_support',
  referenceDate = NAVIGATOR_META.referenceDate,
} = {}) {
  const jurisdictionContext = evaluateJurisdictionContext(jurisdictionId, referenceDate);
  const nexusOption =
    LOCATION_NEXUS_OPTIONS.find((item) => item.id === locationNexus) ||
    LOCATION_NEXUS_OPTIONS[LOCATION_NEXUS_OPTIONS.length - 1];

  const tierPriority = {
    emergency: urgency === 'immediate_danger' ? 0 : 3,
    district: urgency === 'immediate_danger' ? 1 : 1,
    workplace_local: domain === 'workplace_harassment' ? 0 : 2,
    central: domain === 'cyber_harassment' ? 0 : 2,
    state: 4,
  };

  const matched = SERVICE_PATHWAYS.filter((pathway) => {
    const domainMatch = domain === 'all' || pathway.domains.includes(domain);
    const nexusMatch =
      locationNexus === 'unsure_location' || pathway.nexusTypes.includes(locationNexus);
    const urgencyMatch =
      urgency === 'immediate_danger'
        ? pathway.urgencies.includes('immediate_danger') || pathway.id === 'path-181-osc'
        : true;
    return domainMatch && nexusMatch && urgencyMatch;
  })
    .map((pathway) => {
      const confRule = getConfidentialityRuleById(pathway.confidentialityRuleId);
      const confLevel = confRule
        ? CONFIDENTIALITY_LEVELS[confRule.levelId] || CONFIDENTIALITY_LEVELS.jurisdiction_uncertain
        : CONFIDENTIALITY_LEVELS.jurisdiction_uncertain;
      const sources = pathway.sourceIds
        .map((id) => getSourceById(id))
        .filter(Boolean)
        .map((src) => ({
          ...src,
          safeUrl: safeHttpsUrl(src.sourceUrl),
          freshness: evaluateFreshness(src, referenceDate),
        }));

      const score =
        (tierPriority[pathway.tier] ?? 5) +
        (pathway.urgencies.includes(urgency) ? -0.5 : 0.5) +
        (pathway.domains.includes(domain) ? -0.5 : 0);

      return {
        ...pathway,
        score,
        confidentialityRule: confRule,
        confidentialityLevel: confLevel,
        sources,
        hasSourceUncertainty:
          jurisdictionContext.hasUncertainty ||
          sources.some((src) => src.freshness.status !== 'verified'),
      };
    })
    .sort((a, b) => a.score - b.score || a.title.localeCompare(b.title));

  return {
    jurisdictionContext,
    nexusOption,
    pathways: matched,
    emergencyBannerRequired: urgency === 'immediate_danger' || urgency === 'urgent_48h',
    nonDecisionBanner: NAVIGATOR_META.infoOnlyNotice,
  };
}

/**
 * Evaluates confidentiality rules for the selected domain/pathways, surfacing
 * statutory limits, consent rules, mandatory reporting notes, and uncertainty.
 */
export function evaluateConfidentialityOverview({
  domain = 'all',
  jurisdictionId = 'national',
  referenceDate = NAVIGATOR_META.referenceDate,
} = {}) {
  const routed = routeSupportPathways({
    jurisdictionId,
    domain,
    locationNexus: 'unsure_location',
    urgency: 'planning_support',
    referenceDate,
  });

  const relevantIds = new Set(routed.pathways.map((p) => p.confidentialityRuleId));
  const rules = CONFIDENTIALITY_RULES.filter(
    (rule) => domain === 'all' || relevantIds.has(rule.id) || rule.id === 'conf-local-uncertain',
  ).map((rule) => {
    const level = CONFIDENTIALITY_LEVELS[rule.levelId] || CONFIDENTIALITY_LEVELS.jurisdiction_uncertain;
    const sources = rule.sourceIds
      .map((id) => getSourceById(id))
      .filter(Boolean)
      .map((src) => ({
        ...src,
        safeUrl: safeHttpsUrl(src.sourceUrl),
        freshness: evaluateFreshness(src, referenceDate),
      }));
    return {
      ...rule,
      level,
      sources,
      jurisdictionUncertainty:
        routed.jurisdictionContext.hasUncertainty ||
        rule.freshnessState !== 'verified' ||
        sources.some((s) => s.freshness.status !== 'verified'),
    };
  });

  return {
    rules,
    jurisdictionFreshness: routed.jurisdictionContext.freshness,
    uncertaintySummary: routed.jurisdictionContext.hasUncertainty
      ? 'Selected jurisdiction includes outdated, conflicting, or incomplete guidance. Ask the official officer directly about disclosure and retention rules before sharing identity.'
      : 'Central statutory confidentiality baselines are verified, but local office retention periods vary and cannot be guaranteed by this app.',
  };
}

/**
 * Returns non-identifying readiness checklist templates merged with user state.
 */
export function buildReadinessChecklist(domain = 'all', statusMap = {}) {
  const allowedStates = new Set(['pending', 'ready_offline', 'ask_authority', 'not_applicable']);
  const items = READINESS_CHECKLIST_TEMPLATES.filter(
    (item) => item.domains.includes('all') || domain === 'all' || item.domains.includes(domain),
  ).map((item) => {
    const rawState = statusMap?.[item.id];
    const status = allowedStates.has(rawState) ? rawState : 'pending';
    return { ...item, status };
  });

  const applicable = items.filter((item) => item.status !== 'not_applicable');
  const completed = applicable.filter((item) => item.status === 'ready_offline').length;
  const needAuthority = applicable.filter((item) => item.status === 'ask_authority').length;
  const percent = applicable.length > 0 ? Math.round((completed / applicable.length) * 100) : 0;

  return {
    items,
    summary: {
      total: items.length,
      applicable: applicable.length,
      completed,
      needAuthority,
      pending: applicable.length - completed - needAuthority,
      percent,
    },
  };
}

/**
 * Creates a validated, non-identifying ambiguity flag record.
 */
export function createAmbiguityFlag(input, actorRoleId = 'citizen_seeker', nowIso = NAVIGATOR_META.referenceDate) {
  const role = getRoleById(actorRoleId);
  if (!role.permissions.canFlagAmbiguity) {
    return {
      ok: false,
      error: `Role "${role.shortLabel}" cannot flag in-app ambiguity records. Switch to Support Seeker, Facilitator, or Reviewer.`,
      sensitiveIssues: [],
    };
  }
  const validation = validateAmbiguityInput(input);
  if (!validation.valid) {
    return {
      ok: false,
      error: validation.errors.join(' '),
      sensitiveIssues: validation.sensitiveIssues,
    };
  }
  const id = `amb-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const entry = {
    id,
    jurisdictionId: getJurisdictionById(input.jurisdictionId).id,
    category: input.category,
    severity: input.severity,
    summary: validation.cleanSummary,
    status: 'open',
    flaggedByRole: role.id,
    createdAt: isValidIsoDate(nowIso) ? nowIso : NAVIGATOR_META.referenceDate,
    updatedAt: isValidIsoDate(nowIso) ? nowIso : NAVIGATOR_META.referenceDate,
    reviewerNote: '',
    officialDecisionEffect: 'none',
  };
  return { ok: true, entry };
}

/**
 * Role-guarded state machine transition for ambiguity review triage.
 * Only reviewer_triage can update advisory triage status. Official decision
 * effect is always strictly 'none'.
 */
export function transitionAmbiguityStatus({
  entry,
  nextStatus,
  reviewerNote = '',
  actorRoleId = 'citizen_seeker',
  nowIso = NAVIGATOR_META.referenceDate,
}) {
  if (!entry || typeof entry !== 'object') {
    return { ok: false, error: 'Ambiguity record not found.' };
  }
  const role = getRoleById(actorRoleId);
  if (!role.permissions.canResolveAmbiguityAdvisory) {
    return {
      ok: false,
      error: `Role "${role.shortLabel}" cannot record reviewer triage updates. Only Governance Reviewer (Advisory Triage) can update ambiguity states — and never as an official decision.`,
    };
  }
  const validStates = new Set(AMBIGUITY_STATES.map((s) => s.id));
  if (!validStates.has(nextStatus)) {
    return { ok: false, error: `Unknown target ambiguity status: ${nextStatus}` };
  }
  const allowed = AMBIGUITY_ALLOWED_TRANSITIONS[entry.status] || [];
  if (!allowed.includes(nextStatus)) {
    return {
      ok: false,
      error: `Transition from "${entry.status}" to "${nextStatus}" is not permitted.`,
    };
  }
  const noteScan = scanForSensitiveContent(String(reviewerNote ?? ''));
  if (noteScan.hasSensitiveData) {
    return {
      ok: false,
      error: `Reviewer note blocked for privacy: ${noteScan.issues.map((i) => i.label).join('; ')}.`,
      sensitiveIssues: noteScan.issues,
    };
  }
  const cleanNote = sanitizeAndRedactText(reviewerNote, { max: 350, multiline: false });
  if (nextStatus === 'resolved_informational' && cleanNote.length < 8) {
    return {
      ok: false,
      error: 'Add a short advisory rationale (at least 8 characters) explaining the informational resolution.',
    };
  }
  return {
    ok: true,
    entry: {
      ...entry,
      status: nextStatus,
      reviewerNote: cleanNote || entry.reviewerNote,
      reviewedByRole: role.id,
      updatedAt: isValidIsoDate(nowIso) ? nowIso : NAVIGATOR_META.referenceDate,
      officialDecisionEffect: 'none',
    },
  };
}

/**
 * Append-only local revision history builder (preserves all prior entries).
 */
export function appendRevisionEntry(existingLog = [], {
  actorRoleId = 'citizen_seeker',
  actionType = 'selection_updated',
  summary = '',
  changedFields = [],
  nowIso = NAVIGATOR_META.referenceDate,
} = {}) {
  const safeLog = Array.isArray(existingLog) ? [...existingLog] : [];
  const nextNumber = safeLog.length + 1;
  const entry = {
    id: `rev-${nextNumber}`,
    revision: `local-r${nextNumber}`,
    recordedAt: isValidIsoDate(nowIso) ? nowIso : NAVIGATOR_META.referenceDate,
    actorRole: getRoleById(actorRoleId).id,
    actionType: sanitizeAndRedactText(actionType, { max: 48, multiline: false }),
    summary: sanitizeAndRedactText(summary, { max: 260, multiline: false }),
    changedFields: Array.isArray(changedFields)
      ? changedFields.slice(0, 8).map((f) => sanitizeAndRedactText(String(f), { max: 40, multiline: false }))
      : [],
    officialDecisionEffect: 'none',
  };
  return [entry, ...safeLog];
}

export function getCombinedVersionHistory(localRevisions = []) {
  return {
    catalogVersions: GUIDANCE_VERSION_HISTORY,
    localRevisions: Array.isArray(localRevisions) ? localRevisions : [],
  };
}

/**
 * Filters official sources and returns health counts.
 */
export function filterOfficialSources({
  query = '',
  tier = 'all',
  freshness = 'all',
  dataKind = 'all',
  referenceDate = NAVIGATOR_META.referenceDate,
} = {}) {
  const q = sanitizeAndRedactText(query, { max: 80, multiline: false }).toLowerCase();
  const enriched = OFFICIAL_SOURCES.map((source) => ({
    ...source,
    safeUrl: safeHttpsUrl(source.sourceUrl),
    isOfficial: isOfficialGovHttpsUrl(source.sourceUrl),
    freshness: evaluateFreshness(source, referenceDate),
  }));

  const health = enriched.reduce(
    (acc, src) => {
      acc.total += 1;
      acc[src.freshness.status] = (acc[src.freshness.status] || 0) + 1;
      if (src.dataKind === 'illustrative_demo') acc.demo += 1;
      return acc;
    },
    { total: 0, verified: 0, outdated: 0, conflicting: 0, incomplete: 0, unavailable: 0, demo: 0 },
  );

  const items = enriched.filter((src) => {
    if (tier !== 'all' && src.tier !== tier) return false;
    if (freshness !== 'all' && src.freshness.status !== freshness) return false;
    if (dataKind !== 'all' && src.dataKind !== dataKind) return false;
    if (q) {
      const hay = `${src.title} ${src.authority} ${src.geography} ${src.scopeNote} ${src.ruleVersion}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return { items, health };
}

/**
 * Builds a local, unsent correction report draft (never transmitted).
 */
export function buildCorrectionReportDraft(input, actorRoleId = 'citizen_seeker') {
  const validation = validateCorrectionDraftInput(input);
  if (!validation.valid) {
    return {
      ok: false,
      error: validation.errors.join(' '),
      sensitiveIssues: validation.sensitiveIssues,
    };
  }
  const draft = {
    schemaVersion: NAVIGATOR_META.schemaVersion,
    draftType: 'local_unsent_source_correction',
    transmitted: false,
    officialDecisionEffect: 'none',
    createdAt: NAVIGATOR_META.referenceDate,
    actorRole: getRoleById(actorRoleId).id,
    jurisdictionId: getJurisdictionById(input.jurisdictionId).id,
    issueType: input.issueType,
    details: validation.cleanDetails,
    suggestedUrl: input.suggestedUrl ? safeShareableOfficialUrl(input.suggestedUrl) : '',
  };
  return { ok: true, draft: sanitizeExportPayload(draft) };
}

/**
 * Builds a redacted JSON export of the current informational guide.
 */
export function buildRedactedExportObject({
  jurisdictionId,
  domain,
  locationNexus,
  urgency,
  checklistStatus = {},
  ambiguities = [],
  referenceDate = NAVIGATOR_META.referenceDate,
} = {}) {
  const routed = routeSupportPathways({
    jurisdictionId,
    domain,
    locationNexus,
    urgency,
    referenceDate,
  });
  const checklist = buildReadinessChecklist(domain, checklistStatus);

  const payload = {
    tool: NAVIGATOR_META.id,
    schemaVersion: NAVIGATOR_META.schemaVersion,
    referenceDate,
    disclaimer: NAVIGATOR_META.infoOnlyNotice,
    officialDecisionEffect: 'none',
    submittedToGovernment: false,
    jurisdiction: {
      id: routed.jurisdictionContext.profile.id,
      name: routed.jurisdictionContext.profile.name,
      freshnessStatus: routed.jurisdictionContext.freshness.status,
      freshnessBadge: routed.jurisdictionContext.freshness.badge,
      lastVerifiedAt: routed.jurisdictionContext.profile.lastVerifiedAt,
      ambiguityFlag: routed.jurisdictionContext.profile.ambiguityFlag,
    },
    routingParameters: {
      domain,
      locationNexus,
      urgency,
    },
    pathways: routed.pathways.map((p) => ({
      title: p.title,
      tier: p.tier,
      helpline: p.helpline,
      confidentialityLevel: p.confidentialityLevel.badge,
      jurisdictionRule: p.jurisdictionRule,
      nonDecisionNote: p.nonDecisionNote,
      officialUrls: p.sources
        .map((s) => safeShareableOfficialUrl(s.sourceUrl))
        .filter(Boolean),
    })),
    readinessSummary: checklist.summary,
    ambiguities: ambiguities.map((a) => ({
      category: a.category,
      severity: a.severity,
      status: a.status,
      summary: a.summary,
      reviewerNote: a.reviewerNote,
      officialDecisionEffect: 'none',
    })),
  };

  return sanitizeExportPayload(payload);
}

/**
 * Formats a plain-text redacted summary suitable for offline reading.
 */
export function buildRedactedTextExport(options = {}) {
  const data = buildRedactedExportObject(options);
  const lines = [
    'WOMEN SUPPORT SERVICE JURISDICTION & CONFIDENTIALITY NAVIGATOR',
    `[INFO ONLY] ${data.disclaimer}`,
    `Schema: v${data.schemaVersion} | Reference Date: ${data.referenceDate}`,
    `Submitted to Government: NO | Official Decision Effect: NONE`,
    '',
    `Jurisdiction: ${data.jurisdiction.name} ${data.jurisdiction.freshnessBadge} (Verified: ${data.jurisdiction.lastVerifiedAt})`,
  ];
  if (data.jurisdiction.ambiguityFlag) {
    lines.push(`Uncertainty Note: ${data.jurisdiction.ambiguityFlag}`);
  }
  lines.push('');
  lines.push(`Emergency Numbers: 112 (Emergency) | 181 (Women/OSC) | 1098 (Childline) | 1930 (Cybercrime) | 15100 (NALSA)`);
  lines.push('');
  lines.push(`Routed External Authorities (${data.pathways.length}):`);
  data.pathways.forEach((p, idx) => {
    lines.push(`${idx + 1}. ${p.title} ${p.confidentialityLevel}`);
    lines.push(`   Helpline: ${p.helpline} | Rule: ${p.jurisdictionRule}`);
    if (p.officialUrls.length > 0) {
      lines.push(`   Official Sources: ${p.officialUrls.join(', ')}`);
    }
    lines.push(`   Note: ${p.nonDecisionNote}`);
  });
  lines.push('');
  lines.push(
    `Readiness Checklist: ${data.readinessSummary.completed}/${data.readinessSummary.applicable} offline ready (${data.readinessSummary.percent}%), ${data.readinessSummary.needAuthority} to ask authority.`,
  );
  if (data.ambiguities.length > 0) {
    lines.push('');
    lines.push(`Flagged Ambiguities (${data.ambiguities.length}, advisory only):`);
    data.ambiguities.forEach((a) => {
      lines.push(`- [${a.severity.toUpperCase()}] [${a.status}] ${a.summary}`);
    });
  }
  return lines.join('\n');
}
