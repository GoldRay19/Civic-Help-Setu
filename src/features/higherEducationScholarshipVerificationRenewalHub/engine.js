/**
 * @file engine.js
 * @description Pure, deterministic routing, freshness evaluation, admin override merging,
 * privacy-safe drafting, and export logic for Issue #7302:
 * Higher Education Scholarship Institute Verification and Renewal Hub.
 */

import {
  ESCALATION_LADDER,
  HUB_META,
  JURISDICTIONS,
  OFFICIAL_SOURCES,
  SCHEMES,
  WORKFLOW_TRACKS,
} from './catalog.js';
import {
  escapeCsvCell,
  safeHttpsUrl,
  sanitizeAndRedactText,
} from './privacy.js';
import {
  isValidIsoDate,
  parseIsoDateUtc,
  validateAdminOverride,
  validateGapReport,
  validateRoutingInput,
} from './schema.js';

const MS_PER_DAY = 86_400_000;

/**
 * Evaluates source provenance and freshness relative to referenceDate.
 *
 * @param {Record<string, any>} source
 * @param {string} [referenceDate]
 */
export function evaluateSourceFreshness(source, referenceDate = HUB_META.referenceDate) {
  const safeRefDate = isValidIsoDate(referenceDate) ? referenceDate : HUB_META.referenceDate;
  const refMs = parseIsoDateUtc(safeRefDate);
  const url = safeHttpsUrl(source?.url || '');
  const declaredStatus = source?.dataStatus || 'missing';
  const warnings = [];

  let ageDays = null;
  if (source?.lastVerifiedDate && isValidIsoDate(source.lastVerifiedDate)) {
    const verMs = parseIsoDateUtc(source.lastVerifiedDate);
    ageDays = Math.floor((refMs - verMs) / MS_PER_DAY);
  }

  let effectiveStatus = declaredStatus;

  if (declaredStatus === 'unavailable') {
    effectiveStatus = 'unavailable';
    warnings.push('No live portal/API integration is connected.');
  } else if (declaredStatus === 'conflicting') {
    effectiveStatus = 'conflicting';
    warnings.push('Conflicting official or local guidance detected; confirm in writing with the competent authority.');
  } else if (declaredStatus === 'expired') {
    effectiveStatus = 'expired';
    warnings.push('Notice belongs to a prior academic cycle and must not be treated as active.');
  } else if (!url && declaredStatus !== 'missing') {
    effectiveStatus = 'missing';
    warnings.push('Official HTTPS link is missing or invalid.');
  } else if (declaredStatus === 'missing') {
    effectiveStatus = 'missing';
    warnings.push('No verified current-year rule or HTTPS portal URL is indexed here.');
  }

  if (source?.expiresOn && isValidIsoDate(source.expiresOn)) {
    const expMs = parseIsoDateUtc(source.expiresOn);
    if (expMs < refMs && effectiveStatus !== 'unavailable') {
      effectiveStatus = 'expired';
      warnings.push(`Expired on ${source.expiresOn}. Verify whether a newer academic-year notice replaces it.`);
    }
  }

  if (ageDays !== null && ageDays < 0) {
    warnings.push(`Last-verified date (${source.lastVerifiedDate}) is ahead of reference date (${safeRefDate}).`);
  }

  if (
    effectiveStatus === 'verified' &&
    (ageDays === null || ageDays > HUB_META.staleAfterDays)
  ) {
    effectiveStatus = 'stale';
    if (ageDays === null) {
      warnings.push('Missing last-verified date — treated as stale.');
    } else {
      warnings.push(`Last verified ${ageDays} days ago (exceeds ${HUB_META.staleAfterDays}-day freshness window).`);
    }
  } else if (declaredStatus === 'stale' && ageDays !== null && ageDays > HUB_META.staleAfterDays) {
    warnings.push(`Last verified ${ageDays} days ago (exceeds ${HUB_META.staleAfterDays}-day freshness window).`);
  }

  return {
    ...source,
    safeUrl: url,
    isHttps: Boolean(url),
    ageDays,
    effectiveStatus,
    isTrustworthy: effectiveStatus === 'verified' && Boolean(url),
    warnings,
  };
}

/**
 * Applies local browser-only maintainer overrides on top of the bundled OFFICIAL_SOURCES catalog.
 * Invalid overrides are skipped safely.
 *
 * @param {Array<Record<string, any>>} baseSources
 * @param {Record<string, Record<string, any>>} overrides
 */
export function applyAdminOverrides(baseSources = OFFICIAL_SOURCES, overrides = {}) {
  const safeOverrides = overrides && typeof overrides === 'object' ? overrides : {};
  return baseSources.map((source) => {
    const rawOverride = safeOverrides[source.id];
    if (!rawOverride) return { ...source, hasLocalOverride: false };
    const check = validateAdminOverride({ ...rawOverride, sourceId: source.id });
    if (!check.valid || !check.override) return { ...source, hasLocalOverride: false };
    return {
      ...source,
      url: check.override.url,
      lastVerifiedDate: check.override.lastVerifiedDate,
      expiresOn: check.override.expiresOn,
      dataStatus: check.override.dataStatus,
      notes: check.override.notes || source.notes,
      hasLocalOverride: true,
    };
  });
}

/**
 * Builds freshness KPI summary across all sources for the Local Admin Maintenance Console.
 *
 * @param {Array<Record<string, any>>} sources
 * @param {string} [referenceDate]
 */
export function buildAuditSummary(sources = OFFICIAL_SOURCES, referenceDate = HUB_META.referenceDate) {
  const evaluated = sources.map((src) => evaluateSourceFreshness(src, referenceDate));
  const counts = {
    total: evaluated.length,
    verified: 0,
    stale: 0,
    missing: 0,
    conflicting: 0,
    expired: 0,
    unavailable: 0,
    withLocalOverride: 0,
  };
  for (const item of evaluated) {
    if (Object.prototype.hasOwnProperty.call(counts, item.effectiveStatus)) {
      counts[item.effectiveStatus] += 1;
    }
    if (item.hasLocalOverride) counts.withLocalOverride += 1;
  }
  return { counts, evaluated };
}

/**
 * Core jurisdiction-aware, scheme-branching navigation planner.
 *
 * @param {Record<string, any>} rawInput
 * @param {Array<Record<string, any>>} [sources]
 * @param {string} [referenceDate]
 */
export function buildNavigationPlan(
  rawInput,
  sources = OFFICIAL_SOURCES,
  referenceDate = HUB_META.referenceDate,
) {
  const validation = validateRoutingInput(rawInput);
  if (!validation.valid) {
    return {
      valid: false,
      errors: validation.errors,
      plan: null,
    };
  }

  const input = validation.normalized;
  const track = WORKFLOW_TRACKS.find((t) => t.id === input.track) || WORKFLOW_TRACKS[0];
  const scheme = SCHEMES.find((s) => s.id === input.schemeId) || SCHEMES[SCHEMES.length - 1];
  const jurisdiction = JURISDICTIONS.find((j) => j.id === input.jurisdiction) || JURISDICTIONS[0];

  const evaluatedMap = new Map();
  for (const src of sources) {
    evaluatedMap.set(src.id, evaluateSourceFreshness(src, referenceDate));
  }

  // Collect relevant official sources with deduplication
  const relatedIds = new Set([
    ...track.sourceIds,
    scheme.portalSourceId,
    jurisdiction.primarySourceId,
    'src-edge-live-unavailable',
  ]);
  if (input.schemeId === 'post_matric_sc_st_obc') {
    relatedIds.add('src-dosje');
    relatedIds.add('src-tribal');
    relatedIds.add('src-depwd');
  }
  if (input.track === 'bank_validation' || input.schemeId === 'state_portal_general') {
    relatedIds.add('src-pfms');
    relatedIds.add('src-dbt');
  }

  const linkedSources = Array.from(relatedIds)
    .map((id) => evaluatedMap.get(id))
    .filter(Boolean);

  // Build layered explanations separating policy, scheme guidelines, and local execution
  const layerNotes = {
    statutory_or_national_policy: [],
    scheme_guideline: [...scheme.branchNotes],
    local_implementation: [jurisdiction.localNote],
  };

  if (input.applicationType === 'renewal') {
    layerNotes.scheme_guideline.push(
      'Renewal check: confirm previous-year sanction, promotion/passing record, and that the portal routes you to Renewal instead of a Fresh application.',
    );
  } else if (input.applicationType === 'fresh') {
    layerNotes.scheme_guideline.push(
      'Fresh application check: ensure institute KYC, course mapping, and active academic-year documents are verified before final closing.',
    );
  } else {
    layerNotes.scheme_guideline.push(
      'Application type unsure: verify on your portal login whether continuing students must file a Renewal or Fresh application.',
    );
  }

  if (input.courseMode === 'lateral_entry') {
    layerNotes.scheme_guideline.push(
      'Lateral-entry branching: duration, fresh vs. renewal classification, and diploma-to-degree eligibility differ by scheme (e.g., AICTE schemes vs. PM-USP CSSS). Verify directly in the scheme guideline PDF.',
    );
  } else if (input.courseMode === 'integrated') {
    layerNotes.scheme_guideline.push(
      'Integrated course branching: confirm whether 4th/5th-year funding and UG-to-PG transition rules require fresh approval or continued renewal endorsement.',
    );
  } else if (input.courseMode === 'diploma') {
    layerNotes.scheme_guideline.push(
      'Diploma branching: not all central higher-education schemes cover diploma courses (for example, check scheme-specific exclusions before applying).',
    );
  } else if (input.courseMode === 'odl_online') {
    layerNotes.scheme_guideline.push(
      'ODL / Online mode warning: many scholarship schemes restrict eligibility to full-time regular courses. Confirm explicit ODL/online inclusion in the official PDF before relying on benefits.',
    );
  }

  if (input.instituteType === 'private_recognized') {
    layerNotes.local_implementation.push(
      'Private recognized institution: confirm active university/AICTE/UGC recognition AND active portal institute KYC for the current session.',
    );
  } else if (input.instituteType === 'central_university_ini') {
    layerNotes.local_implementation.push(
      'Central University / INI: check whether your institute uses a dedicated scholarship cell or Ministry-specific verification path alongside NSP.',
    );
  }

  if (input.attendanceBand === 'borderline_or_low') {
    layerNotes.local_implementation.push(
      'Attendance shortfall alert: do not assume an automatic pass or universal percentage. Request the department attendance record privately and verify the scheme’s exact clause and condonation authority.',
    );
  } else if (input.attendanceBand === 'medical_leave') {
    layerNotes.local_implementation.push(
      'Medical leave note: keep dated institutional/medical documents strictly offline for in-person inspection only; ask whether condonation is permitted under both university rules and the scholarship scheme.',
    );
  }

  if (input.track === 'bank_validation') {
    layerNotes.statutory_or_national_policy.push(
      'DBT/NPCI separation: bank account KYC, account active status, and NPCI Aadhaar mapper seeding are separate checks from scholarship academic eligibility.',
    );
  } else {
    layerNotes.statutory_or_national_policy.push(
      'Independent informational boundary: only the official portal and designated nodal officers can verify status, fees, deadlines, or decisions.',
    );
  }

  // Dynamic follow-up steps (no invented SLAs)
  const followUpSteps = [
    `Start with the published official portal for ${jurisdiction.label}: ${jurisdiction.portalName}.`,
    ...scheme.specialChecks,
    'Prepare a masked summary (zero Aadhaar, PAN, bank account number, OTP, or password) before contacting your Institute Nodal Officer.',
  ];

  if (input.pendingDays !== null && input.pendingDays >= 30) {
    followUpSteps.push(
      `You indicated ${input.pendingDays} days pending. Civic Help Setu does not invent statutory SLA deadlines, but after repeated documented college follow-ups you may prepare a masked enquiry for the District/State Nodal Officer or official helpdesk listed on the portal.`,
    );
  } else if (input.pendingDays !== null && input.pendingDays >= 14) {
    followUpSteps.push(
      `You indicated ${input.pendingDays} days pending. Ask the Institute Nodal Officer for a dated written/email confirmation of whether your file is queued, awaiting course/KYC update, or marked defective.`,
    );
  }

  // Surface any transparent warnings from linked sources
  const transparencyAlerts = linkedSources
    .filter((src) => src.effectiveStatus !== 'verified')
    .map((src) => ({
      sourceId: src.id,
      title: src.title,
      status: src.effectiveStatus,
      detail: src.warnings[0] || src.notes,
      safeUrl: src.safeUrl,
    }));

  // Tailored checklist (track checklist + conditional items)
  const checklist = [...track.evidenceChecklist];
  if (input.attendanceBand === 'borderline_or_low' || input.attendanceBand === 'medical_leave') {
    if (!checklist.some((item) => item.id === 'cond-extra-att')) {
      checklist.push({
        id: 'cond-extra-att',
        required: true,
        label: 'Obtain written confirmation of whether attendance condonation is accepted by this specific scheme guideline.',
      });
    }
  }
  if (input.courseMode === 'lateral_entry' || input.courseMode === 'diploma') {
    checklist.push({
      id: 'cond-extra-mode',
      required: true,
      label: `Confirm in writing that "${input.courseMode.replace('_', ' ')}" entry is eligible under the selected scheme PDF.`,
    });
  }

  // Escalation ladder enriched with safe official links
  const escalation = ESCALATION_LADDER.map((step) => {
    const src = evaluatedMap.get(step.sourceId);
    return {
      ...step,
      sourceTitle: src?.title || 'Official portal',
      safeUrl: src?.safeUrl || '',
      sourceStatus: src?.effectiveStatus || 'missing',
    };
  });

  return {
    valid: true,
    errors: {},
    plan: {
      input,
      track,
      scheme,
      jurisdiction,
      checklist,
      layerNotes,
      followUpSteps,
      linkedSources,
      transparencyAlerts,
      escalation,
      generatedOn: referenceDate,
      ruleVersion: HUB_META.ruleVersion,
    },
  };
}

/**
 * Generates a privacy-safe plain-text enquiry draft ready for copying or printing.
 * Automatically sanitizes and redacts personal identifiers in free-text notes.
 *
 * @param {Record<string, any>} plan
 * @param {Record<string, boolean>} [checkedIds]
 * @param {string} [extraNote]
 * @returns {string}
 */
export function buildFollowUpDraft(plan, checkedIds = {}, extraNote = '') {
  if (!plan || !plan.track) return '';
  const safeNote = sanitizeAndRedactText(extraNote, { max: 500, multiline: true });
  const doneCount = plan.checklist.filter((item) => Boolean(checkedIds[item.id])).length;
  const totalCount = plan.checklist.length;
  const missingItems = plan.checklist
    .filter((item) => !checkedIds[item.id])
    .map((item) => `  - [ ] ${item.label}`)
    .join('\n');

  const lines = [
    'Subject: Request for Scholarship Application Status / Guidance (Non-Sensitive Summary)',
    '',
    'To: [Institute Nodal Officer / District or State Nodal Officer / Bank Branch]',
    '',
    'Respected Sir/Madam,',
    '',
    'I am requesting guidance regarding my higher-education scholarship workflow using the masked summary below:',
    `- Workflow topic: ${plan.track.label}`,
    `- Scheme: ${plan.scheme.label}`,
    `- Jurisdiction / portal: ${plan.jurisdiction.label}`,
    `- Application type: ${plan.input.applicationType}`,
    `- Course mode: ${plan.input.courseMode.replace('_', ' ')}`,
    plan.input.pendingDays !== null ? `- Days pending (self-reported): ${plan.input.pendingDays}` : '- Days pending: Not specified',
    plan.input.statusDate ? `- Portal status date: ${plan.input.statusDate}` : '- Portal status date: Not specified',
    `- Checklist readiness: ${doneCount}/${totalCount} items reviewed`,
    '',
    'Details / question (redacted preview):',
    safeNote || 'Please confirm the current verification stage, any defective/missing requirement, and the next official step.',
    '',
    missingItems ? 'Pending items to confirm:\n' + missingItems : 'All checklist items above have been reviewed.',
    '',
    'Privacy note: Personal identifiers (Aadhaar, PAN, bank account number, IFSC, OTP, password, full application ID) are intentionally omitted from this draft and will only be shown directly inside the official portal or in person when officially required.',
    '',
    'Generated with Civic Help Setu (independent informational platform — not an official submission).',
  ];

  return lines.join('\n');
}

/**
 * Normalizes a citizen gap report into a queued local maintenance record.
 *
 * @param {Record<string, any>} rawReport
 * @param {string} [submittedAt]
 */
export function createQueuedGapReport(rawReport, submittedAt = new Date().toISOString()) {
  const checked = validateGapReport(rawReport);
  if (!checked.valid || !checked.report) {
    return { valid: false, errors: checked.errors, item: null };
  }
  return {
    valid: true,
    errors: {},
    item: {
      id: `gap-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      ...checked.report,
      status: 'pending_review',
      submittedAt,
    },
  };
}

/**
 * Exports the active navigation plan as a privacy-safe JSON string.
 *
 * @param {Record<string, any>} plan
 * @param {Record<string, boolean>} checkedIds
 * @returns {string}
 */
export function exportPlanJson(plan, checkedIds = {}) {
  if (!plan) return '{}';
  return JSON.stringify(
    {
      platform: 'Civic Help Setu (Independent Informational Platform)',
      issueNumber: HUB_META.issueNumber,
      ruleVersion: plan.ruleVersion,
      generatedOn: plan.generatedOn,
      disclaimer: HUB_META.disclaimer,
      track: plan.track.id,
      scheme: plan.scheme.id,
      jurisdiction: plan.jurisdiction.id,
      applicationType: plan.input.applicationType,
      courseMode: plan.input.courseMode,
      checklist: plan.checklist.map((item) => ({
        id: item.id,
        label: item.label,
        required: item.required,
        checked: Boolean(checkedIds[item.id]),
      })),
      sources: plan.linkedSources.map((src) => ({
        id: src.id,
        title: src.title,
        jurisdiction: src.jurisdictionLabel,
        url: src.safeUrl || null,
        effectiveStatus: src.effectiveStatus,
        lastVerifiedDate: src.lastVerifiedDate || null,
        expiresOn: src.expiresOn || null,
      })),
    },
    null,
    2,
  );
}

/**
 * Exports source freshness audit rows as OWASP formula-safe CSV.
 *
 * @param {Array<Record<string, any>>} evaluatedSources
 * @returns {string}
 */
export function exportAuditCsv(evaluatedSources = []) {
  const header = [
    'Source ID',
    'Title',
    'Authority',
    'Jurisdiction Level',
    'Jurisdiction',
    'Official HTTPS URL',
    'Effective Status',
    'Last Verified',
    'Expires On',
    'Local Override',
    'Data Kind',
    'Notes',
  ]
    .map(escapeCsvCell)
    .join(',');

  const rows = evaluatedSources.map((src) =>
    [
      src.id,
      src.title,
      src.authority,
      src.jurisdictionLevel,
      src.jurisdictionLabel,
      src.safeUrl || '',
      src.effectiveStatus,
      src.lastVerifiedDate || '',
      src.expiresOn || '',
      src.hasLocalOverride ? 'yes' : 'no',
      src.dataKind || 'official_reference',
      src.notes || '',
    ]
      .map(escapeCsvCell)
      .join(','),
  );

  return [header, ...rows].join('\n');
}
