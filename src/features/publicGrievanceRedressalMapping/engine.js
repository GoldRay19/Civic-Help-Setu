/**
 * @file engine.js
 * @description Pure deterministic rules-based engine for classifying civic
 * complaints, evaluating source freshness, routing across versioned
 * jurisdiction mappings, blocking unsupported/conflicting/expired routes,
 * computing escalation steps, and managing admin version updates/rollbacks
 * (#7307).
 */

import {
  COMPLAINT_CATEGORIES,
  DEFAULT_MAPPING_RULES,
  ENGINE_META,
  OFFICIAL_SOURCES,
  STATE_PROFILES,
} from './catalog.js';
import { escapeCsvCell, redactCivicText, safeShareableHttpsUrl } from './privacy.js';
import {
  ALLOWED_SEMVER,
  daysBetweenIsoDates,
  DEFAULT_REFERENCE_DATE,
  isValidIsoDate,
  STALE_THRESHOLD_DAYS,
  validateAdminMappingRule,
  validateComplaintIntake,
} from './schema.js';

/**
 * Evaluates source freshness and transparency flags relative to `referenceDate`.
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source) {
    return {
      effectiveStatus: 'unavailable',
      ageDays: null,
      isStale: false,
      warnings: ['No official source record linked. Verify directly before relying on this entry.'],
    };
  }
  const ref = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;
  const ageDays = source.lastVerifiedDate ? daysBetweenIsoDates(source.lastVerifiedDate, ref) : null;
  const warnings = [];
  let effectiveStatus = source.dataStatus || 'unavailable';

  if (effectiveStatus === 'expired' || effectiveStatus === 'superseded') {
    warnings.push('This source or rule has expired/been superseded. Do not file using retired details.');
  } else if (effectiveStatus === 'conflicting') {
    warnings.push('Conflicting statutory mandates recorded. Single-department routing is blocked.');
  } else if (effectiveStatus === 'unavailable') {
    warnings.push('Official source link or details are currently unavailable.');
  }

  if (!source.url) {
    warnings.push('No official HTTPS URL is currently available for this record.');
  }

  const isStale = ageDays !== null && ageDays > STALE_THRESHOLD_DAYS;
  if (isStale && effectiveStatus === 'verified') {
    effectiveStatus = 'stale';
    warnings.push(`Last verified ${ageDays} days ago (exceeds ${STALE_THRESHOLD_DAYS}-day review window).`);
  }

  return {
    effectiveStatus,
    ageDays,
    isStale,
    warnings,
  };
}

/**
 * Deterministic keyword-based complaint classifier (no opaque AI/ML).
 * Returns ranked category matches with matched keywords so users understand why.
 */
export function classifyComplaintText(text, categories = COMPLAINT_CATEGORIES) {
  if (typeof text !== 'string' || !text.trim()) return [];
  const normalized = redactCivicText(text, { max: 1000, multiline: true }).toLowerCase();
  const matches = [];

  for (const cat of categories) {
    const matchedKeywords = (cat.keywords || []).filter((kw) =>
      normalized.includes(kw.toLowerCase()),
    );
    if (matchedKeywords.length > 0) {
      const score = matchedKeywords.reduce(
        (sum, kw) => sum + (kw.includes(' ') ? 2 : 1),
        0,
      );
      matches.push({
        categoryId: cat.id,
        label: cat.label,
        supported: cat.supported !== false,
        score,
        matchedKeywords,
      });
    }
  }

  return matches.sort((a, b) => b.score - a.score || a.label.localeCompare(b.label));
}

/**
 * Computes the next patch/minor version bump cleanly.
 */
export function bumpMinorVersion(version = ENGINE_META.activeVersion) {
  const cleaned = String(version).replace(/^v/, '');
  if (!ALLOWED_SEMVER.test(cleaned)) return '2.2.0';
  const [maj, min] = cleaned.split('.').map(Number);
  return `${maj}.${min + 1}.0`;
}

/**
 * Helper to look up official source object by ID.
 */
export function getSourceById(sourceId, sources = OFFICIAL_SOURCES) {
  if (!sourceId) return null;
  return sources.find((s) => s.id === sourceId) || null;
}

/**
 * Core jurisdiction-aware routing engine.
 * Explicitly refuses unsupported routing, unmapped jurisdictions, conflicting
 * mandates, and expired/superseded rules rather than guessing a department.
 */
export function resolveGrievanceRoute(
  intake,
  {
    rules = DEFAULT_MAPPING_RULES,
    sources = OFFICIAL_SOURCES,
    categories = COMPLAINT_CATEGORIES,
    states = STATE_PROFILES,
    referenceDate = DEFAULT_REFERENCE_DATE,
    activeVersion = ENGINE_META.activeVersion,
  } = {},
) {
  const validation = validateComplaintIntake(intake);
  if (!validation.valid) {
    return {
      status: 'invalid_input',
      routable: false,
      activeVersion,
      errors: validation.errors,
      explanation: 'Fix the highlighted input fields before computing a jurisdiction route.',
    };
  }

  const category = categories.find((c) => c.id === intake.categoryId);
  const state = states.find((s) => s.id === intake.stateId);

  if (!category) {
    return {
      status: 'unsupported',
      routable: false,
      reasonCode: 'unknown_category',
      activeVersion,
      explanation:
        'The selected complaint category is not recognized in the active versioned mapping. Unsupported routing is blocked to prevent wrong-department filings.',
      checklist: [],
      escalationSteps: [],
      warnings: ['Category not found in active rules catalog.'],
    };
  }

  // Emergency triage always takes priority over routine portal routing.
  if (intake.isEmergency) {
    return {
      status: 'emergency_redirect',
      routable: false,
      reasonCode: 'immediate_safety_risk',
      activeVersion,
      category,
      state,
      explanation:
        'Immediate safety, fire, crime, medical, or live-wire emergencies must not wait for a routine grievance portal. Contact official emergency services directly right now.',
      emergencyContacts: [
        { label: 'National Emergency Response', number: '112' },
        { label: 'Ambulance / Medical Emergency', number: '108' },
        { label: 'Fire Service', number: '101' },
        { label: 'Police', number: '100' },
      ],
      checklist: category.checklist || [],
      escalationSteps: [],
      warnings: ['Civic Help Setu does not dispatch emergency responders or monitor live calls.'],
    };
  }

  // Explicitly refuse unsupported non-civic disputes.
  if (category.supported === false) {
    const altSource = getSourceById(category.safeAlternative?.sourceId, sources);
    return {
      status: 'unsupported',
      routable: false,
      reasonCode: 'out_of_scope_category',
      activeVersion,
      category,
      state,
      explanation:
        category.unsupportedReason ||
        'This matter falls outside executive civic department grievance routing.',
      safeAlternative: category.safeAlternative
        ? {
            ...category.safeAlternative,
            url: safeShareableHttpsUrl(altSource?.url || ''),
            source: altSource,
          }
        : null,
      checklist: category.checklist || [],
      escalationSteps: [],
      warnings: ['Unsupported routing prevented — no civic department was guessed.'],
    };
  }

  // Block unmapped jurisdictions explicitly.
  if (intake.stateId === 'unmapped' || intake.localityType === 'unmapped') {
    return {
      status: 'unsupported',
      routable: false,
      reasonCode: 'unmapped_jurisdiction',
      activeVersion,
      category,
      state,
      explanation:
        'Your state or locality type is marked unmapped. This engine refuses to guess a local authority without confirmed jurisdiction details.',
      safeAlternative: {
        title: 'Identify Local Authority on CPGRAMS / State Directory',
        description:
          'Confirm whether your area falls under a Municipal Corporation, Council, Gram Panchayat, or Cantonment Board before lodging a grievance.',
        url: 'https://pgportal.gov.in/',
        source: getSourceById('src-cpgrams', sources),
      },
      checklist: category.checklist || [],
      escalationSteps: [],
      warnings: ['Jurisdiction is unmapped; auto-routing disabled to avoid wrong-department closure.'],
    };
  }

  // Cantonment boards have distinct Ministry of Defence governance (unless a rule explicitly matches).
  const candidateRules = (rules || []).filter((rule) => {
    const catMatch = rule.categoryId === intake.categoryId;
    const stateMatch = rule.stateId === intake.stateId || rule.stateId === '*';
    const localityMatch =
      Array.isArray(rule.localityTypes) && rule.localityTypes.includes(intake.localityType);
    return catMatch && stateMatch && localityMatch;
  });

  if (candidateRules.length === 0) {
    return {
      status: 'unsupported',
      routable: false,
      reasonCode: intake.localityType === 'cantonment' ? 'cantonment_no_verified_rule' : 'no_matching_rule',
      activeVersion,
      category,
      state,
      explanation:
        intake.localityType === 'cantonment'
          ? 'Cantonment Board areas are administered separately from standard municipal ULBs, and no verified rule exists for this category in the active catalog. Verify your local Cantonment Board office directly.'
          : 'No verified jurisdiction rule matches this combination of state, locality type, and complaint category. Routing is paused rather than guessing a department.',
      safeAlternative: {
        title: 'Check Official CPGRAMS Directory',
        description: 'Verify the competent authority directly before submitting a grievance.',
        url: 'https://pgportal.gov.in/',
        source: getSourceById('src-cpgrams', sources),
      },
      checklist: category.checklist || [],
      escalationSteps: [],
      warnings: ['No matching active rule found in versioned mapping.'],
    };
  }

  // Rank rules: state-specific > wildcard fallback, then highest priority, then verified > non-verified.
  const ranked = [...candidateRules].sort((a, b) => {
    const aExact = a.stateId === intake.stateId ? 1 : 0;
    const bExact = b.stateId === intake.stateId ? 1 : 0;
    if (aExact !== bExact) return bExact - aExact;
    const aPri = Number(a.priority || 0);
    const bPri = Number(b.priority || 0);
    if (aPri !== bPri) return bPri - aPri;
    return String(a.id).localeCompare(String(b.id));
  });

  const selected = ranked[0];
  const source = getSourceById(selected.sourceId, sources);
  const effectiveSource = source || {
    id: selected.sourceId || 'inline-source',
    title: selected.department,
    jurisdiction: selected.jurisdiction,
    url: selected.sourceUrl || selected.portalUrl || '',
    lastVerifiedDate: selected.lastVerifiedDate || '',
    dataStatus: selected.dataStatus || 'unavailable',
  };
  const freshness = evaluateSourceFreshness(
    {
      ...effectiveSource,
      dataStatus: selected.dataStatus || effectiveSource.dataStatus,
      lastVerifiedDate: selected.lastVerifiedDate || effectiveSource.lastVerifiedDate,
      url: selected.sourceUrl || effectiveSource.url || '',
    },
    referenceDate,
  );

  // Determine recommended escalation tier from prior filing status.
  let recommendedLevel = 1;
  if (intake.priorFilingStatus === 'overdue_no_response') recommendedLevel = 2;
  if (intake.priorFilingStatus === 'unsatisfactory_closure') recommendedLevel = 2;
  if (intake.priorFilingStatus === 'wrong_department_closed') recommendedLevel = 2;
  if (
    intake.priorFilingStatus === 'overdue_no_response' &&
    intake.daysSinceFiled !== '' &&
    Number(intake.daysSinceFiled) >= 30
  ) {
    recommendedLevel = 3;
  }

  const warnings = [...freshness.warnings];
  if (selected.stateId === '*') {
    warnings.push('Matched national/general fallback rule because no state-specific verified rule exists for this combination.');
  }

  const safePortalUrl =
    freshness.effectiveStatus === 'expired' ||
    freshness.effectiveStatus === 'superseded' ||
    freshness.effectiveStatus === 'conflicting'
      ? ''
      : safeShareableHttpsUrl(selected.portalUrl || effectiveSource.url || '');

  const escalationSteps = (selected.escalationTiers || []).map((tier) => {
    const tierSource = getSourceById(tier.sourceId, sources);
    return {
      ...tier,
      isRecommended: tier.level === recommendedLevel,
      sourceTitle: tierSource?.title || selected.jurisdiction,
      sourceUrl: safeShareableHttpsUrl(tierSource?.url || ''),
      lastVerifiedDate: tierSource?.lastVerifiedDate || selected.lastVerifiedDate || '',
    };
  });

  if (freshness.effectiveStatus === 'expired' || freshness.effectiveStatus === 'superseded') {
    return {
      status: 'blocked_expired',
      routable: false,
      reasonCode: 'expired_rule',
      activeVersion,
      rule: selected,
      source: effectiveSource,
      freshness,
      category,
      state,
      portalUrl: '',
      recommendedLevel,
      explanation:
        'The matched jurisdiction rule is marked expired or superseded. Routing to retired portal links is intentionally blocked until a maintainer verifies and updates the mapping.',
      checklist: category.checklist || [],
      escalationSteps,
      warnings,
      matchedCriteria: [
        `Rule ID: ${selected.id}`,
        `Rule version: v${selected.version || activeVersion}`,
        `Status: ${freshness.effectiveStatus}`,
      ],
    };
  }

  if (freshness.effectiveStatus === 'conflicting') {
    return {
      status: 'blocked_conflicting',
      routable: false,
      reasonCode: 'conflicting_mandate',
      activeVersion,
      rule: selected,
      source: effectiveSource,
      freshness,
      category,
      state,
      portalUrl: '',
      recommendedLevel,
      conflictCandidates: (selected.conflictCandidates || []).map((c) => {
        const cSource = getSourceById(c.sourceId, sources);
        return {
          ...c,
          sourceUrl: safeShareableHttpsUrl(cSource?.url || ''),
          lastVerifiedDate: cSource?.lastVerifiedDate || '',
        };
      }),
      explanation:
        'Multiple authorities hold overlapping or disputed responsibility for this issue. Auto-routing to one department is blocked to prevent wrong-department closures. Use the candidate checks and nodal coordination channel below.',
      checklist: category.checklist || [],
      escalationSteps,
      warnings,
      matchedCriteria: [
        `Rule ID: ${selected.id}`,
        `Rule version: v${selected.version || activeVersion}`,
        'Conflict guard active',
      ],
    };
  }

  return {
    status: freshness.effectiveStatus === 'stale' ? 'routed_stale_warning' : 'routed',
    routable: true,
    reasonCode: selected.stateId === '*' ? 'matched_fallback_rule' : 'matched_state_rule',
    activeVersion,
    rule: selected,
    source: effectiveSource,
    freshness,
    category,
    state,
    portalUrl: safePortalUrl,
    recommendedLevel,
    explanation: `Matched ${selected.stateId === '*' ? 'general fallback' : 'state-specific'} rule "${selected.id}" (v${selected.version || activeVersion}) for ${state?.name || intake.stateId} / ${intake.localityType}.`,
    checklist: category.checklist || [],
    escalationSteps,
    warnings,
    matchedCriteria: [
      `Rule ID: ${selected.id} (v${selected.version || activeVersion})`,
      `Match scope: ${selected.stateId === '*' ? 'National fallback (*)' : `Exact state (${state?.name || selected.stateId})`}`,
      `Locality match: ${intake.localityType}`,
      `Recommended tier: Level ${recommendedLevel} (${intake.priorFilingStatus || 'not_filed'})`,
    ],
  };
}

/**
 * Generates a privacy-safe plain-language complaint preparation draft.
 * Redacts personal data before inclusion.
 */
export function buildPrivacySafeComplaintDraft(intake, routeResult) {
  const safeDesc = redactCivicText(intake?.description || '', { max: 800, multiline: true });
  const lines = [
    '[OFFLINE PREPARATION DRAFT — NOT SUBMITTED TO ANY GOVERNMENT PORTAL]',
    `Civic Help Setu Rule Version: v${routeResult?.activeVersion || ENGINE_META.activeVersion}`,
    `Category: ${routeResult?.category?.label || intake?.categoryId || 'Not selected'}`,
    `Jurisdiction: ${routeResult?.rule?.jurisdiction || routeResult?.state?.name || intake?.stateId || 'Not specified'}`,
    `Target Department: ${routeResult?.routable ? routeResult.rule.department : 'Verify competent authority before filing'}`,
    `Local Authority: ${routeResult?.routable ? routeResult.rule.localAuthority : 'Pending verification'}`,
    `Prior Filing Status: ${intake?.priorFilingStatus || 'not_filed'}`,
    '',
    'Issue Summary (Personal data redacted):',
    safeDesc || '(Add a concise description without Aadhaar, phone numbers, emails, bank accounts, or house numbers.)',
    '',
    'Prepared Evidence Checklist:',
    ...(routeResult?.checklist || []).map((item) => `- [ ] ${item}`),
    '',
    'Reminder: Submit only on the verified official portal directly. Never share OTPs or passwords.',
  ];
  return lines.join('\n');
}

/**
 * Applies an administrator rule addition/update to the versioned mapping list.
 * Validates strictly and returns a new immutable version snapshot + diff entry.
 */
export function applyAdminRuleUpdate(
  currentRules,
  currentHistory,
  ruleInput,
  { effectiveDate = DEFAULT_REFERENCE_DATE } = {},
) {
  const validation = validateAdminMappingRule(ruleInput);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors };
  }

  const normalizedId = String(ruleInput.id).trim();
  const latestVersion =
    currentHistory?.[currentHistory.length - 1]?.version || ENGINE_META.activeVersion;
  const nextVersion =
    ruleInput.expectedVersion && ALLOWED_SEMVER.test(ruleInput.expectedVersion.trim())
      ? ruleInput.expectedVersion.trim().replace(/^v/, '')
      : bumpMinorVersion(latestVersion);

  const sanitizedRule = {
    id: normalizedId,
    version: nextVersion,
    categoryId: String(ruleInput.categoryId).trim(),
    stateId: String(ruleInput.stateId).trim(),
    localityTypes: [...ruleInput.localityTypes],
    jurisdiction: redactCivicText(ruleInput.jurisdiction, { max: 140, multiline: false }),
    department: redactCivicText(ruleInput.department, { max: 140, multiline: false }),
    localAuthority: redactCivicText(ruleInput.localAuthority, { max: 160, multiline: false }),
    portalUrl: safeShareableHttpsUrl(ruleInput.portalUrl || ''),
    sourceId: ruleInput.sourceId ? String(ruleInput.sourceId).trim() : `admin-${normalizedId}`,
    sourceUrl: safeShareableHttpsUrl(ruleInput.sourceUrl || ''),
    lastVerifiedDate: isValidIsoDate(ruleInput.lastVerifiedDate) ? ruleInput.lastVerifiedDate : '',
    dataStatus: ruleInput.dataStatus,
    eligibilityNote: redactCivicText(
      ruleInput.eligibilityNote || 'Updated in local administrator preview workspace.',
      { max: 400, multiline: true },
    ),
    feeInfo: redactCivicText(
      ruleInput.feeInfo || 'Not verified — check official portal.',
      { max: 200, multiline: false },
    ),
    deadlineInfo: redactCivicText(
      ruleInput.deadlineInfo || 'Not verified — check official portal.',
      { max: 200, multiline: false },
    ),
    deadlineDays: null,
    priority: Number.isFinite(Number(ruleInput.priority))
      ? Math.max(1, Math.min(200, Math.round(Number(ruleInput.priority))))
      : 100,
    escalationTiers:
      Array.isArray(ruleInput.escalationTiers) && ruleInput.escalationTiers.length > 0
        ? ruleInput.escalationTiers
        : [
            {
              level: 1,
              role: redactCivicText(ruleInput.localAuthority, { max: 120, multiline: false }),
              channel: safeShareableHttpsUrl(ruleInput.portalUrl || '') || 'Official department portal',
              trigger: 'First-time complaint',
              sourceId: '',
            },
            {
              level: 2,
              role: 'Appellate / Nodal Grievance Officer',
              channel: 'Official state grievance escalation channel',
              trigger: 'Overdue or unsatisfactory closure',
              sourceId: 'src-cpgrams',
            },
          ],
  };

  const existingIndex = (currentRules || []).findIndex((r) => r.id === normalizedId);
  const action = existingIndex >= 0 ? 'updated' : 'added';
  const nextRules =
    existingIndex >= 0
      ? currentRules.map((r, idx) => (idx === existingIndex ? sanitizedRule : r))
      : [sanitizedRule, ...(currentRules || [])];

  const snapshot = {
    version: nextVersion,
    effectiveDate: isValidIsoDate(effectiveDate) ? effectiveDate : DEFAULT_REFERENCE_DATE,
    author: 'Local Admin Preview (Browser Sandbox)',
    changeNote: redactCivicText(ruleInput.changeNote, { max: 260, multiline: false }),
    action,
    changedRuleId: normalizedId,
    ruleCount: nextRules.length,
    rulesSnapshot: nextRules.map((r) => ({ ...r })),
  };

  return {
    ok: true,
    action,
    nextVersion,
    nextRules,
    nextHistory: [...(currentHistory || []), snapshot],
    snapshot,
  };
}

/**
 * Rolls back the active mapping to an earlier version snapshot from history.
 */
export function rollbackToVersion(history, targetVersion) {
  const match = (history || []).find((h) => h.version === targetVersion);
  if (!match || !Array.isArray(match.rulesSnapshot)) {
    return { ok: false, error: `Version ${targetVersion} snapshot was not found.` };
  }
  return {
    ok: true,
    version: match.version,
    rules: match.rulesSnapshot.map((r) => ({ ...r })),
    snapshot: match,
  };
}

/**
 * Exports follow-up entries as formula-injection-safe CSV.
 */
export function exportFollowUpsToCsv(entries = []) {
  const header = ['Date', 'Title', 'Stage', 'Department', 'Note'].map(escapeCsvCell).join(',');
  const rows = entries.map((e) =>
    [e.date, e.title, e.stage, e.department, e.note].map(escapeCsvCell).join(','),
  );
  return [header, ...rows].join('\n');
}

/**
 * Exports active versioned mapping rules as clean JSON patch text for review.
 */
export function exportMappingPatchJson(version, rules, history) {
  return JSON.stringify(
    {
      schema: 'civic-help-setu.grievance-mapping.v1',
      notice: 'Local browser preview export — requires maintainer review before production merge.',
      activeVersion: version,
      exportedCount: rules.length,
      latestChange: history?.[history.length - 1]?.changeNote || '',
      rules,
    },
    null,
    2,
  );
}
