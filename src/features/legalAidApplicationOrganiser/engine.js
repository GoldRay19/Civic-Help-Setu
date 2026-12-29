/**
 * @file engine.js
 * @description Pure deterministic logic for the Legal Aid Application Readiness
 * and Case Document Organiser (#7505): source freshness evaluation, authority
 * routing, Section 12 pre-check, metadata-only document organiser & readiness
 * scoring, ambiguity review triage (role-guarded), packet revision history,
 * redacted exports, and local correction report drafts.
 */

import {
  AMBIGUITY_CATEGORIES,
  AMBIGUITY_RESOLUTION_STATES,
  AUTHORITY_TIERS,
  DOCUMENT_SLOT_STATUSES,
  DOCUMENT_SLOT_TEMPLATES,
  GUIDANCE_VERSION_HISTORY,
  JURISDICTION_PROFILES,
  MATTER_TYPES,
  OFFICIAL_SOURCES,
  ORGANISER_META,
  SECTION_12_CATEGORIES,
  USER_ROLES,
  WORKFLOW_STAGES,
} from './catalog.js';
import {
  detectSensitiveData,
  redactDraftObject,
  redactOrganiserText,
  sanitizePlainText,
} from './privacy.js';
import {
  isValidIsoDate,
  validateAmbiguityEntry,
  validateCorrectionReport,
  validateDocumentSlotInput,
} from './schema.js';

const BADGE_META = Object.freeze({
  verified: { code: '[VERIFIED]', label: 'Verified official reference', tone: 'verified' },
  outdated: { code: '[OUTDATED]', label: 'Outdated — re-verification due', tone: 'outdated' },
  conflicting: { code: '[CONFLICT]', label: 'Conflicting guidance reported', tone: 'conflict' },
  incomplete: { code: '[INCOMPLETE]', label: 'Incomplete jurisdiction coverage', tone: 'incomplete' },
  unavailable: { code: '[UNAVAILABLE]', label: 'Official source unavailable', tone: 'unavailable' },
});

const MS_PER_DAY = 86_400_000;

export function daysBetweenIso(fromIso, toIso) {
  if (!isValidIsoDate(fromIso) || !isValidIsoDate(toIso)) return null;
  const from = Date.parse(`${fromIso}T00:00:00Z`);
  const to = Date.parse(`${toIso}T00:00:00Z`);
  return Math.floor((to - from) / MS_PER_DAY);
}

export function evaluateSourceStatus(source, referenceDate = ORGANISER_META.referenceDate) {
  const ageDays = daysBetweenIso(source?.lastVerifiedAt, referenceDate);
  const declaredState = source?.freshnessState || 'incomplete';
  const isStale =
    typeof ageDays === 'number' && ageDays > ORGANISER_META.staleThresholdDays;

  let effectiveState = declaredState;
  if (declaredState === 'verified' && isStale) {
    effectiveState = 'outdated';
  }

  const badge = BADGE_META[effectiveState] || BADGE_META.incomplete;
  return {
    effectiveState,
    declaredState,
    ageDays,
    isStale,
    isDemo: source?.dataKind === 'illustrative_demo',
    badgeCode: badge.code,
    badgeLabel: badge.label,
    tone: badge.tone,
  };
}

export function getSourceById(sourceId) {
  return OFFICIAL_SOURCES.find((s) => s.id === sourceId) || OFFICIAL_SOURCES[0];
}

export function getRoleById(roleId) {
  return USER_ROLES.find((r) => r.id === roleId) || USER_ROLES[0];
}

export function resolveAuthorityContext({
  jurisdictionId = 'national_central',
  tierId = 'district',
  categoryId = 'unsure',
  matterTypeId = 'civil_property',
  referenceDate = ORGANISER_META.referenceDate,
} = {}) {
  const jurisdiction =
    JURISDICTION_PROFILES.find((j) => j.id === jurisdictionId) || JURISDICTION_PROFILES[0];
  const tier = AUTHORITY_TIERS.find((t) => t.id === tierId) || AUTHORITY_TIERS[2];
  const category =
    SECTION_12_CATEGORIES.find((c) => c.id === categoryId) ||
    SECTION_12_CATEGORIES[SECTION_12_CATEGORIES.length - 1];
  const matter = MATTER_TYPES.find((m) => m.id === matterTypeId) || MATTER_TYPES[1];

  const primarySource = getSourceById(jurisdiction.primarySourceId);
  const sourceStatus = evaluateSourceStatus(primarySource, referenceDate);

  let competentAuthority = jurisdiction.districtBodyLabel;
  if (tier.id === 'central') {
    competentAuthority = 'NALSA / Supreme Court Legal Services Committee (SCLSC)';
  } else if (tier.id === 'state') {
    competentAuthority = `${jurisdiction.authorityName} / High Court LSC`;
  } else if (tier.id === 'local_body') {
    competentAuthority = jurisdiction.localBodyLabel;
  }

  const warnings = [];
  if (sourceStatus.effectiveState === 'outdated') {
    warnings.push(
      `[OUTDATED] Primary reference for ${jurisdiction.label} is older than ${ORGANISER_META.staleThresholdDays} days (${sourceStatus.ageDays}d). Verify current circulars directly.`
    );
  } else if (sourceStatus.effectiveState === 'conflicting') {
    warnings.push(
      `[CONFLICT] ${jurisdiction.uncertaintyNote || 'Conflicting local notices reported.'}`
    );
  } else if (sourceStatus.effectiveState === 'incomplete') {
    warnings.push(
      `[INCOMPLETE] ${jurisdiction.uncertaintyNote || 'State-specific rules are not yet mapped.'}`
    );
  } else if (sourceStatus.effectiveState === 'unavailable') {
    warnings.push('[UNAVAILABLE] Official source could not be confirmed online.');
  }

  if (tier.id === 'local_body') {
    warnings.push(
      'Local TLSC schedules and sitting days frequently update offline — confirm hours at the court complex before travelling.'
    );
  }

  if (matter.urgencyDefault === 'urgent') {
    warnings.push(
      'Urgent matter type selected (bail, remand, or appeal deadline): contact the DLSA Front Office / Duty Counsel immediately rather than waiting on checklist perfection.'
    );
  }

  if (category.id === 'unsure') {
    warnings.push(
      'Do not self-reject when unsure about Section 12 eligibility. Request screening by the Front Office / Duty Counsel.'
    );
  }

  return {
    jurisdiction,
    tier,
    category,
    matter,
    competentAuthority,
    primarySource,
    sourceStatus,
    warnings,
    decisionBoundary:
      'Informational readiness guidance only — statutory eligibility and counsel assignment are decided exclusively by the Legal Services Authority.',
  };
}

export function buildDocumentOrganiserSlots({
  categoryId = 'unsure',
  matterTypeId = 'civil_property',
  slotStates = {},
  customSlots = [],
} = {}) {
  const statusMap = new Map(DOCUMENT_SLOT_STATUSES.map((s) => [s.id, s]));

  const applicableTemplates = DOCUMENT_SLOT_TEMPLATES.filter((tpl) => {
    const categoryMatch =
      tpl.appliesToCategories === 'all' ||
      tpl.appliesToCategories.includes(categoryId);
    const matterMatch =
      tpl.appliesToMatters === 'all' || tpl.appliesToMatters.includes(matterTypeId);
    return categoryMatch && matterMatch;
  }).map((tpl) => ({
    ...tpl,
    isCustom: false,
    source: getSourceById(tpl.sourceId),
  }));

  const normalizedCustom = Array.isArray(customSlots)
    ? customSlots
        .filter((item) => item && typeof item === 'object' && item.id && item.title)
        .map((item) => ({
          ...item,
          isCustom: true,
          issuingAuthority: item.issuingAuthority || 'Applicant-added offline item',
          privacyWarning:
            item.privacyWarning ||
            'Metadata readiness note only — do not upload files or type IDs/passwords.',
          source: getSourceById('nalsa-legal-aid'),
        }))
    : [];

  const merged = [...applicableTemplates, ...normalizedCustom].map((slot) => {
    const saved = slotStates?.[slot.id] || {};
    const statusId = statusMap.has(saved.status)
      ? saved.status
      : statusMap.has(slot.status)
        ? slot.status
        : 'not_started';
    const statusMeta = statusMap.get(statusId) || DOCUMENT_SLOT_STATUSES[0];
    return {
      ...slot,
      status: statusId,
      statusMeta,
      note: sanitizePlainText(saved.note ?? slot.note ?? '', { max: 400 }),
      offlineLocation: sanitizePlainText(saved.offlineLocation || '', {
        max: 100,
        multiline: false,
      }),
    };
  });

  const total = merged.length;
  const mandatorySlots = merged.filter((s) => s.mandatory);
  const mandatoryTotal = mandatorySlots.length;
  const mandatoryReady = mandatorySlots.filter((s) => s.status === 'gathered').length;
  const readyCount = merged.filter((s) => s.status === 'gathered').length;
  const mismatchCount = merged.filter((s) => s.status === 'mismatch_flagged').length;
  const certifiedCopyCount = merged.filter(
    (s) => s.status === 'certified_copy_needed'
  ).length;
  const missingCount = merged.filter((s) => s.status === 'missing_unavailable').length;

  const readinessScore =
    mandatoryTotal > 0
      ? Math.round((mandatoryReady / mandatoryTotal) * 100)
      : total > 0
        ? Math.round((readyCount / total) * 100)
        : 0;

  let readinessBand = 'early_preparation';
  if (mismatchCount > 0 || missingCount > 0) {
    readinessBand = 'needs_triage';
  } else if (readinessScore === 100 && certifiedCopyCount === 0) {
    readinessBand = 'ready_for_front_office';
  } else if (readinessScore >= 50) {
    readinessBand = 'in_progress';
  }

  return {
    slots: merged,
    stats: {
      total,
      mandatoryTotal,
      mandatoryReady,
      readyCount,
      mismatchCount,
      certifiedCopyCount,
      missingCount,
      readinessScore,
      readinessBand,
    },
  };
}

export function createCustomDocumentSlot(input = {}, existingIds = []) {
  const check = validateDocumentSlotInput(input);
  if (!check.valid) {
    return { ok: false, errors: check.errors, slot: null };
  }
  const existingSet = new Set(existingIds);
  let seq = existingIds.length + 1;
  let id = `custom-slot-${seq}`;
  while (existingSet.has(id)) {
    seq += 1;
    id = `custom-slot-${seq}`;
  }
  return {
    ok: true,
    errors: [],
    slot: {
      id,
      ...check.sanitized,
      isCustom: true,
    },
  };
}

export function createAmbiguityItem(input = {}, existingItems = [], nowDate = ORGANISER_META.referenceDate) {
  const check = validateAmbiguityEntry(input);
  if (!check.valid) {
    return { ok: false, errors: check.errors, item: null };
  }
  const existingIds = new Set(existingItems.map((i) => i.id));
  let seq = existingItems.length + 1;
  let id = `amb-${seq}`;
  while (existingIds.has(id)) {
    seq += 1;
    id = `amb-${seq}`;
  }
  const categoryObj = AMBIGUITY_CATEGORIES.find((c) => c.id === check.sanitized.category);
  const resObj = AMBIGUITY_RESOLUTION_STATES.find(
    (r) => r.id === check.sanitized.resolutionState
  );

  return {
    ok: true,
    errors: [],
    item: {
      id,
      ...check.sanitized,
      categoryLabel: categoryObj?.label || check.sanitized.category,
      resolutionLabel: resObj?.label || check.sanitized.resolutionState,
      createdAt: isValidIsoDate(nowDate) ? nowDate : ORGANISER_META.referenceDate,
      updatedAt: isValidIsoDate(nowDate) ? nowDate : ORGANISER_META.referenceDate,
      officialDecisionEffect: 'none',
    },
  };
}

export function updateAmbiguityResolution(
  item,
  { resolutionState, reviewerNote = '', reviewerRoleId = 'applicant', updatedAt = ORGANISER_META.referenceDate } = {}
) {
  if (!item || typeof item !== 'object') {
    return { ok: false, errors: ['Ambiguity record not found.'], item: null };
  }
  const role = getRoleById(reviewerRoleId);
  if (!role.canRecordReviewNote) {
    return {
      ok: false,
      errors: [
        `Role "${role.title}" cannot record reviewer triage resolutions. Switch to Reviewer / Duty Counsel or escalate to the official authority.`,
      ],
      item: null,
    };
  }

  const resObj = AMBIGUITY_RESOLUTION_STATES.find((r) => r.id === resolutionState);
  if (!resObj) {
    return { ok: false, errors: ['Invalid resolution state.'], item: null };
  }

  const cleanedNote = sanitizePlainText(reviewerNote || '', { max: 600, multiline: true });
  const sens = detectSensitiveData(cleanedNote);
  if (sens.hasSensitive) {
    return {
      ok: false,
      errors: [
        `Remove sensitive information from reviewer note (${sens.categories.join(', ')} detected; value not echoed).`,
      ],
      item: null,
    };
  }

  return {
    ok: true,
    errors: [],
    item: {
      ...item,
      resolutionState,
      resolutionLabel: resObj.label,
      reviewerNote: cleanedNote,
      reviewedByRole: role.id,
      updatedAt: isValidIsoDate(updatedAt) ? updatedAt : ORGANISER_META.referenceDate,
      officialDecisionEffect: 'none',
    },
  };
}

export function appendRevisionEntry(
  existingLog = [],
  { authorRoleId = 'applicant', changeType = 'organiser_update', summary = '', timestamp = ORGANISER_META.referenceDate } = {}
) {
  const safeList = Array.isArray(existingLog) ? existingLog : [];
  const nextNumber = safeList.length + 1;
  const role = getRoleById(authorRoleId);
  const entry = {
    id: `rev-${nextNumber}`,
    version: `local-r${nextNumber}`,
    releasedAt: isValidIsoDate(timestamp) ? timestamp : ORGANISER_META.referenceDate,
    authorRole: role.title,
    changeType,
    summary: redactOrganiserText(summary || 'Updated local readiness workspace.'),
  };
  return [...safeList, entry].slice(-30);
}

export function computeStageProgress({
  activeStageId = 'stage-intake',
  readinessStats = {},
  ambiguityItems = [],
  consentGiven = false,
} = {}) {
  const openHighCount = ambiguityItems.filter(
    (item) => item.severity === 'high' && item.resolutionState !== 'resolved_informational'
  ).length;
  const openCount = ambiguityItems.filter(
    (item) => item.resolutionState === 'open'
  ).length;

  return WORKFLOW_STAGES.map((stage) => {
    let status = 'pending';
    if (stage.id === activeStageId) status = 'current';
    if (stage.id === 'stage-intake') status = 'complete';
    if (stage.id === 'stage-eligibility' && stage.id !== activeStageId) status = 'complete';
    if (stage.id === 'stage-organiser') {
      if ((readinessStats.mismatchCount || 0) > 0 || (readinessStats.missingCount || 0) > 0) {
        status = 'needs_attention';
      } else if ((readinessStats.readinessScore || 0) === 100) {
        status = 'complete';
      }
    }
    if (stage.id === 'stage-ambiguity' && (openHighCount > 0 || openCount > 0)) {
      status = 'needs_attention';
    }
    if (stage.id === 'stage-review' && ambiguityItems.length > 0 && openCount === 0) {
      status = 'complete';
    }
    if (stage.id === 'stage-hygiene' && !consentGiven) {
      status = 'complete';
    }
    return {
      ...stage,
      status,
    };
  });
}

export function filterSources(
  sources = OFFICIAL_SOURCES,
  { tier = 'all', state = 'all', query = '', referenceDate = ORGANISER_META.referenceDate } = {}
) {
  const q = String(query || '').trim().toLowerCase();
  return sources
    .map((source) => ({
      source,
      status: evaluateSourceStatus(source, referenceDate),
    }))
    .filter(({ source, status }) => {
      if (tier !== 'all' && source.tier !== tier) return false;
      if (state !== 'all' && status.effectiveState !== state) return false;
      if (q) {
        const hay = `${source.title} ${source.authority} ${source.geography} ${source.ruleVersion} ${source.note}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
}

export function summarizeSourceHealth(
  sources = OFFICIAL_SOURCES,
  referenceDate = ORGANISER_META.referenceDate
) {
  const counts = {
    total: sources.length,
    verified: 0,
    outdated: 0,
    conflicting: 0,
    incomplete: 0,
    unavailable: 0,
    demo: 0,
  };
  for (const source of sources) {
    const status = evaluateSourceStatus(source, referenceDate);
    if (typeof counts[status.effectiveState] === 'number') {
      counts[status.effectiveState] += 1;
    }
    if (status.isDemo) counts.demo += 1;
  }
  return counts;
}

export function validateDraftPrivacy(fields = {}) {
  const warnings = [];
  for (const [label, value] of Object.entries(fields)) {
    if (typeof value !== 'string' || !value.trim()) continue;
    const scan = detectSensitiveData(value);
    if (scan.hasSensitive) {
      warnings.push({
        field: label,
        categories: scan.categories,
        message: `Possible sensitive info or credential in "${label}" (${scan.categories.join(', ')}) — will be redacted before saving or exporting.`,
      });
    }
  }
  return {
    hasWarnings: warnings.length > 0,
    warnings,
  };
}

export function buildExportJson({
  context,
  organiser,
  ambiguityItems = [],
  revisionLog = [],
  generalNotes = '',
  referenceDate = ORGANISER_META.referenceDate,
} = {}) {
  const rawPayload = {
    tool: 'Civic Help Setu — Legal Aid Application Readiness and Case Document Organiser (#7505)',
    schemaVersion: ORGANISER_META.schemaVersion,
    exportedAt: referenceDate,
    notice: ORGANISER_META.disclaimer,
    decisionStatus: 'INFORMATIONAL_PACKET_ONLY_NOT_AN_OFFICIAL_DECISION_OR_SUBMISSION',
    jurisdiction: {
      id: context?.jurisdiction?.id,
      label: context?.jurisdiction?.label,
      competentAuthority: context?.competentAuthority,
      tier: context?.tier?.label,
      ruleVersion: context?.jurisdiction?.ruleVersion,
    },
    eligibilityPreCheck: {
      categoryId: context?.category?.id,
      categoryLabel: context?.category?.label,
      matterType: context?.matter?.label,
      nonBinding: true,
    },
    provenance: {
      sourceId: context?.primarySource?.id,
      authority: context?.primarySource?.authority,
      sourceUrl: context?.primarySource?.sourceUrl,
      lastVerifiedAt: context?.primarySource?.lastVerifiedAt,
      freshnessBadge: context?.sourceStatus?.badgeCode,
    },
    readinessSummary: organiser?.stats || {},
    documentSlots: (organiser?.slots || []).map((slot) => ({
      id: slot.id,
      title: slot.title,
      category: slot.category,
      mandatory: Boolean(slot.mandatory),
      status: slot.status,
      note: slot.note || '',
      offlineLocation: slot.offlineLocation || '',
    })),
    ambiguityQueue: ambiguityItems.map((item) => ({
      id: item.id,
      category: item.category,
      severity: item.severity,
      resolutionState: item.resolutionState,
      summary: item.summary,
      reviewerNote: item.reviewerNote || '',
      officialDecisionEffect: 'none',
    })),
    guidanceVersion: GUIDANCE_VERSION_HISTORY[0]?.version || ORGANISER_META.schemaVersion,
    localRevisionLog: revisionLog.slice(-15),
    generalNotes,
  };

  const { draft } = redactDraftObject(rawPayload);
  return JSON.stringify(draft, null, 2);
}

export function buildExportText({
  context,
  organiser,
  ambiguityItems = [],
  generalNotes = '',
  referenceDate = ORGANISER_META.referenceDate,
} = {}) {
  const lines = [
    'CIVIC HELP SETU — LEGAL AID APPLICATION READINESS PACKET (#7505)',
    `Exported: ${referenceDate} | Schema: ${ORGANISER_META.schemaVersion}`,
    'NOTICE: INFORMATIONAL ONLY — NOT AN OFFICIAL DECISION OR APPLICATION SUBMISSION.',
    'Do NOT write Aadhaar, PAN, passwords, OTPs, bank accounts, or case numbers on this sheet.',
    '',
    `Jurisdiction: ${context?.jurisdiction?.label || 'Unknown'}`,
    `Competent Authority: ${context?.competentAuthority || 'Verify via NALSA directory'}`,
    `Source Status: ${context?.sourceStatus?.badgeCode || '[INCOMPLETE]'} | Verified: ${context?.primarySource?.lastVerifiedAt || 'n/a'}`,
    `Official Reference: ${context?.primarySource?.sourceUrl || 'https://nalsa.gov.in/'}`,
    `Section 12 Pre-Check (non-binding): ${context?.category?.label || 'Unsure'}`,
    `Matter Type: ${context?.matter?.label || 'General'}`,
    '',
    `READINESS SCORE (mandatory slots): ${organiser?.stats?.readinessScore ?? 0}% (${organiser?.stats?.mandatoryReady ?? 0}/${organiser?.stats?.mandatoryTotal ?? 0})`,
    'CASE DOCUMENT ORGANISER (METADATA ONLY):',
  ];

  for (const slot of organiser?.slots || []) {
    lines.push(
      `- ${slot.statusMeta?.badge || '[PENDING]'} ${slot.title}${slot.mandatory ? ' (Mandatory)' : ''}`
    );
    if (slot.note) {
      lines.push(`    Note: ${redactOrganiserText(slot.note)}`);
    }
  }

  lines.push('', `AMBIGUITY / REVIEW QUEUE (${ambiguityItems.length}):`);
  if (ambiguityItems.length === 0) {
    lines.push('- No ambiguity items flagged.');
  } else {
    for (const item of ambiguityItems) {
      lines.push(
        `- [${String(item.severity).toUpperCase()}] [${item.resolutionState}] ${redactOrganiserText(item.summary)}`
      );
      if (item.reviewerNote) {
        lines.push(`    Advisory Reviewer Note: ${redactOrganiserText(item.reviewerNote)}`);
      }
    }
  }

  if (generalNotes && generalNotes.trim()) {
    lines.push('', `GENERAL PREPARATION NOTES: ${redactOrganiserText(generalNotes)}`);
  }

  return lines.join('\n');
}

export function buildCorrectionReportDraft(input = {}, context = {}) {
  const check = validateCorrectionReport(input);
  if (!check.valid) {
    return { ok: false, errors: check.errors, draft: null };
  }

  const draft = {
    type: 'legal_aid_organiser_correction_draft',
    status: 'LOCAL_UNSENT_DRAFT',
    issueNumber: ORGANISER_META.issueNumber,
    createdAt: ORGANISER_META.referenceDate,
    schemaVersion: ORGANISER_META.schemaVersion,
    jurisdictionContext: context?.jurisdictionId || 'national_central',
    ...check.sanitized,
    privacyNote: 'Generated locally — nothing was transmitted to any server.',
  };

  return { ok: true, errors: [], draft };
}
