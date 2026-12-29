/**
 * @file engine.js
 * @description Pure, deterministic routing, freshness evaluation, admin override merging,
 * redacted draft generation, and OWASP formula-safe CSV export for #7301.
 */

import {
  ESCALATION_LADDER,
  JURISDICTIONS,
  OFFICIAL_SOURCES,
  WORKFLOW_META,
  WORKFLOW_TRACKS,
} from './catalog.js';
import { csvSafeCell, redactExamText, safeHttpsUrl } from './privacy.js';
import {
  isValidIsoDate,
  parseIsoDateUtc,
  validateAdminOverride,
  validateGapReport,
  validateRoutingInput,
} from './schema.js';

const MS_PER_DAY = 86_400_000;

/**
 * Computes effective freshness status for a source/calendar record using real UTC calendar math.
 */
export function evaluateSourceFreshness(source, referenceDate = WORKFLOW_META.referenceDate) {
  if (!source || typeof source !== 'object') {
    return {
      effectiveStatus: 'missing',
      ageDays: null,
      isExpired: false,
      isStale: false,
      safeUrl: '',
      transparencyNote: 'Record is missing or unreadable.',
    };
  }

  const refMs = parseIsoDateUtc(referenceDate) ?? parseIsoDateUtc(WORKFLOW_META.referenceDate);
  const verifiedMs = parseIsoDateUtc(source.lastVerifiedDate);
  const expiryMs = parseIsoDateUtc(source.expiresOn);
  const safeUrl = safeHttpsUrl(source.url);

  const isExpired = expiryMs !== null && refMs !== null && expiryMs < refMs;
  const ageDays =
    verifiedMs !== null && refMs !== null ? Math.floor((refMs - verifiedMs) / MS_PER_DAY) : null;
  const isStale = ageDays !== null && ageDays > WORKFLOW_META.staleAfterDays;

  let effectiveStatus = source.dataStatus || 'missing';
  let transparencyNote = source.disclosure || '';

  if (source.dataStatus === 'unavailable') {
    effectiveStatus = 'unavailable';
    transparencyNote =
      source.disclosure || 'Live status is unavailable because no official integration is connected.';
  } else if (source.dataStatus === 'conflicting') {
    effectiveStatus = 'conflicting';
    transparencyNote =
      source.disclosure || 'Conflicting rules reported. Confirm directly with the Controller of Examinations.';
  } else if (isExpired || source.dataStatus === 'expired') {
    effectiveStatus = 'expired';
    transparencyNote = source.expiresOn
      ? `Cycle expired on ${source.expiresOn}. Check for a newer official notification.`
      : source.disclosure || 'Prior examination cycle has expired.';
  } else if (source.dataStatus === 'missing' || (!safeUrl && source.dataStatus === 'verified')) {
    effectiveStatus = 'missing';
    transparencyNote = !safeUrl
      ? 'Official HTTPS URL is missing or rejected; verify directly on the university site.'
      : source.disclosure || 'Verified source metadata is missing.';
  } else if (isStale || source.dataStatus === 'stale') {
    effectiveStatus = 'stale';
    transparencyNote =
      ageDays !== null
        ? `Last verified ${ageDays} days ago (${source.lastVerifiedDate}) — exceeds ${WORKFLOW_META.staleAfterDays}-day review threshold.`
        : source.disclosure || 'Record needs re-verification against the active official notice.';
  } else if (effectiveStatus === 'verified' && !verifiedMs) {
    effectiveStatus = 'stale';
    transparencyNote = 'Last-verified date is missing or invalid; treat as needing verification.';
  }

  return {
    effectiveStatus,
    ageDays,
    isExpired,
    isStale,
    safeUrl,
    transparencyNote,
  };
}

/**
 * Merges validated local administrator overrides onto the base catalog sources.
 */
export function applyAdminOverrides(
  baseSources = OFFICIAL_SOURCES,
  adminOverrides = {},
  referenceDate = WORKFLOW_META.referenceDate,
) {
  return baseSources.map((source) => {
    const override = adminOverrides && adminOverrides[source.id];
    const hasOverride = Boolean(override && typeof override === 'object');
    const merged = hasOverride
      ? {
          ...source,
          dataStatus: override.dataStatus || source.dataStatus,
          url: override.url !== undefined ? override.url : source.url,
          cycleLabel: override.cycleLabel || source.cycleLabel,
          feePolicyNote: override.feePolicyNote || source.feePolicyNote,
          deadlineNote: override.deadlineNote || source.deadlineNote,
          lastVerifiedDate:
            override.lastVerifiedDate !== undefined
              ? override.lastVerifiedDate
              : source.lastVerifiedDate,
          expiresOn: override.expiresOn !== undefined ? override.expiresOn : source.expiresOn,
          disclosure: override.changeNote
            ? `Local override: ${override.changeNote}`
            : source.disclosure,
          overriddenLocally: true,
          overrideUpdatedAt: override.updatedAt || '',
        }
      : { ...source, overriddenLocally: false, overrideUpdatedAt: '' };

    const freshness = evaluateSourceFreshness(merged, referenceDate);
    return { ...merged, ...freshness };
  });
}

/**
 * Summarizes source health counts for the admin dashboard and transparency header.
 */
export function buildAuditSummary(sources = []) {
  const counts = {
    total: sources.length,
    verified: 0,
    stale: 0,
    missing: 0,
    conflicting: 0,
    expired: 0,
    unavailable: 0,
    overriddenLocally: 0,
  };
  for (const src of sources) {
    if (Object.prototype.hasOwnProperty.call(counts, src.effectiveStatus)) {
      counts[src.effectiveStatus] += 1;
    }
    if (src.overriddenLocally) counts.overriddenLocally += 1;
  }
  return counts;
}

/**
 * Builds a complete, jurisdiction-aware navigation plan with explicit branching notices,
 * document/evidence checklist, linked official sources, and follow-up escalation steps.
 */
export function buildNavigationPlan(
  formInput,
  mergedSources = applyAdminOverrides(),
  referenceDate = WORKFLOW_META.referenceDate,
) {
  const validation = validateRoutingInput(formInput);
  if (!validation.valid) {
    return { valid: false, errors: validation.errors, plan: null };
  }

  const track = WORKFLOW_TRACKS.find((t) => t.id === formInput.track) || WORKFLOW_TRACKS[0];
  const jurisdiction =
    JURISDICTIONS.find((j) => j.id === formInput.jurisdiction) ||
    JURISDICTIONS.find((j) => j.id === 'OTHER');

  const sourceMap = new Map(mergedSources.map((s) => [s.id, s]));
  const linkedSources = jurisdiction.sourceIds
    .map((id) => sourceMap.get(id))
    .filter(Boolean);

  const warnings = [];
  const nextSteps = [];
  const checklist = track.documents.map((doc) => ({ ...doc }));

  // Branch 1: Paper type exclusions
  if (formInput.paperType === 'practical_viva' || formInput.paperType === 'internal_assessment') {
    warnings.push({
      severity: 'warning',
      code: 'component_exclusion',
      title: 'Possible revaluation exclusion',
      detail:
        'Many universities exclude practicals, viva-voce, and internal assessments from revaluation. Check your ordinance before paying any fee — if internal marks are missing or wrongly posted, use Result Correction instead.',
    });
    checklist.push({
      id: 'branch-internal-memo',
      label: 'Written confirmation from department/college exam cell verifying internal or practical marks dispatch',
      required: true,
    });
  } else if (formInput.paperType === 'project_dissertation') {
    warnings.push({
      severity: 'warning',
      code: 'project_exclusion',
      title: 'Project / dissertation special rule',
      detail:
        'Dissertation and project evaluations are frequently governed by separate review rules rather than routine theory revaluation. Confirm directly with the Controller of Examinations.',
    });
  }

  // Branch 2: Answer-script prerequisite sequencing
  if (formInput.track === 'revaluation' && formInput.scriptPrerequisiteStatus === 'required_pending') {
    warnings.push({
      severity: 'important',
      code: 'prerequisite_pending',
      title: 'Complete answer-script copy prerequisite first',
      detail:
        'Where a university requires obtaining the evaluated answer script before revaluation, submitting revaluation prematurely may be rejected or delay processing.',
    });
    nextSteps.push('Request the evaluated answer-script photocopy/scanned copy on the official portal first and save the acknowledgement.');
  } else if (formInput.scriptPrerequisiteStatus === 'not_offered') {
    warnings.push({
      severity: 'info',
      code: 'script_not_offered',
      title: 'Script access not offered under current exam circular',
      detail:
        'Confirm whether scrutiny/retotalling or formal revaluation is available directly, or check published university records-access rules if you need script disclosure.',
    });
  } else if (formInput.scriptPrerequisiteStatus === 'obtained') {
    checklist.push({
      id: 'branch-script-copy',
      label: 'Copy of received answer script and question-wise discrepancy notes (keep personal copy offline)',
      required: true,
    });
  }

  // Branch 3: Application window status & declared date context
  if (formInput.windowStatus === 'missed_expired') {
    warnings.push({
      severity: 'critical',
      code: 'window_missed',
      title: 'Application window reported closed / expired',
      detail:
        'Do not pay fees through unofficial agents or outdated payment links. Check whether your university publishes a late-fee extension circular; otherwise consult the Grievance Escalation track only for documented portal outages or institutional delays.',
    });
    nextSteps.push('Capture dated evidence if an official portal outage prevented timely filing, then contact the Controller of Examinations in writing.');
  } else if (formInput.windowStatus === 'unknown_check_circular') {
    warnings.push({
      severity: 'warning',
      code: 'window_unverified',
      title: 'Confirm active calendar window before paying',
      detail:
        'Civic Help Setu does not preload live exam dates. Verify the exact opening and closing dates on the official examination branch circular for your cycle.',
    });
  }

  if (formInput.resultDeclaredDate && isValidIsoDate(formInput.resultDeclaredDate)) {
    const declaredMs = parseIsoDateUtc(formInput.resultDeclaredDate);
    const refMs = parseIsoDateUtc(referenceDate);
    if (declaredMs !== null && refMs !== null) {
      const daysSinceDeclared = Math.floor((refMs - declaredMs) / MS_PER_DAY);
      if (daysSinceDeclared < 0) {
        warnings.push({
          severity: 'warning',
          code: 'future_declared_date',
          title: 'Future result declaration date entered',
          detail:
            'The entered result declaration date is later than the guide reference date. Double-check the date printed on your official result notice.',
        });
      } else if (daysSinceDeclared > 45) {
        warnings.push({
          severity: 'warning',
          code: 'aged_result_cycle',
          title: `Result declared ${daysSinceDeclared} days ago (relative to ${referenceDate})`,
          detail:
            'Standard university revaluation windows are often shorter than 45 days. Verify whether the cycle is still open or if a grievance/correction channel is more appropriate.',
        });
      }
    }
  }

  // Branch 4: Student mode routing
  if (formInput.studentMode === 'regular_affiliated') {
    nextSteps.push('Check whether your affiliated college requires principal/exam-cell forwarding and keep a stamped receipt.');
  } else if (formInput.studentMode === 'private_external') {
    nextSteps.push('Private/external and distance candidates typically submit directly through the university examination division or notified regional centre.');
  } else {
    nextSteps.push('University department students should check department noticeboards and the central COE portal for parallel instructions.');
  }

  // Branch 5: Dispute-specific routing suggestions
  if (formInput.disputeType === 'totalling_mismatch' && formInput.track === 'revaluation') {
    warnings.push({
      severity: 'info',
      code: 'consider_scrutiny',
      title: 'Consider Scrutiny / Retotalling for totalling errors',
      detail:
        'A totalling mismatch or missed posting is typically handled via Scrutiny/Verification, which is distinct from academic re-marking.',
    });
  } else if (formInput.disputeType === 'absent_despite_present') {
    warnings.push({
      severity: 'important',
      code: 'absent_use_correction',
      title: 'Use Result Correction for Absent / Withheld errors',
      detail:
        'Being marked absent despite attending is a clerical/attendance record error — obtain an attendance verification memo rather than paying a revaluation fee.',
    });
    checklist.push({
      id: 'branch-attendance-proof',
      label: 'Exam-centre attendance sheet confirmation memo (signed by centre/college authority)',
      required: true,
    });
  } else if (formInput.disputeType === 'name_metadata_error') {
    warnings.push({
      severity: 'info',
      code: 'metadata_correction',
      title: 'Follow marksheet metadata correction procedure',
      detail:
        'Name, parent name, or subject-code spelling mistakes require enrollment/admission record proof through Result Correction, not revaluation.',
    });
  } else if (formInput.disputeType === 'delayed_result') {
    nextSteps.push('Build a dated chronology of reminders and follow the SGRC → Ombudsperson → UGC e-Samadhaan ladder.');
  }

  // Branch 6: Transparent warnings for non-verified linked sources
  const nonVerified = linkedSources.filter((src) => src.effectiveStatus !== 'verified');
  for (const src of nonVerified) {
    warnings.push({
      severity: src.effectiveStatus === 'expired' || src.effectiveStatus === 'conflicting' ? 'critical' : 'warning',
      code: `source_${src.effectiveStatus}`,
      title: `${src.effectiveStatus.toUpperCase()}: ${src.title}`,
      detail: src.transparencyNote,
    });
  }

  // Append jurisdiction-specific fallback note
  if (jurisdiction.id === 'AUTONOMOUS') {
    warnings.push({
      severity: 'important',
      code: 'autonomous_rule',
      title: 'Autonomous institution calendar applies',
      detail:
        'Do not apply on the parent university revaluation portal unless explicitly directed in writing by your college Controller of Examinations.',
    });
  } else if (jurisdiction.id === 'OTHER') {
    warnings.push({
      severity: 'warning',
      code: 'unlisted_university',
      title: 'Unlisted university — verify every rule directly',
      detail:
        'This institution is not indexed in our static catalog. Never assume another university’s fees, portal links, or deadlines apply.',
    });
  }

  // Always append core steps and grievance follow-up boundary
  const orderedSteps = [
    ...track.coreSteps,
    ...nextSteps.filter((step) => !track.coreSteps.includes(step)),
    'Civic Help Setu has no live portal integration — re-check official HTTPS notifications for final revised results and refund updates.',
  ];

  // Filter escalation ladder with safe linked source metadata
  const escalation = ESCALATION_LADDER.map((step) => ({
    ...step,
    linkedSource: step.sourceId ? sourceMap.get(step.sourceId) || null : null,
  }));

  return {
    valid: true,
    errors: {},
    plan: {
      ruleVersion: WORKFLOW_META.ruleVersion,
      referenceDate,
      track,
      jurisdiction,
      programLevel: formInput.programLevel,
      paperType: formInput.paperType,
      studentMode: formInput.studentMode,
      scriptPrerequisiteStatus: formInput.scriptPrerequisiteStatus,
      windowStatus: formInput.windowStatus,
      disputeType: formInput.disputeType,
      warnings,
      checklist,
      orderedSteps,
      linkedSources,
      escalation,
      calendarSummary: {
        calendarNote: jurisdiction.calendarNote,
        feeSourceNote: jurisdiction.feeSourceNote,
        scriptAccessPolicy: jurisdiction.scriptAccessPolicy,
        affiliatedNote: jurisdiction.affiliatedNote,
      },
    },
  };
}

/**
 * Generates a redacted plain-text preparation draft or grievance timeline template.
 */
export function buildRedactedDraft(plan, userNotes = '', followUpLog = []) {
  if (!plan) return '';
  const safeNotes = redactExamText(userNotes, { max: 1200, multiline: true });
  const lines = [
    `Civic Help Setu — Preparation Summary (NOT an official application)`,
    `Rule version: ${plan.ruleVersion} | Reference date: ${plan.referenceDate}`,
    `Track: ${plan.track.label}`,
    `Jurisdiction: ${plan.jurisdiction.label} (${plan.jurisdiction.level})`,
    `Competent Authority: ${plan.jurisdiction.competentAuthority}`,
    `Candidate Mode: ${plan.studentMode} | Paper Type: ${plan.paperType}`,
    '',
    'IMPORTANT: Insert roll/seat/PRN/receipt details ONLY on the official university portal or physical form — never in this guide.',
    '',
    'Key Notices & Calendar/Fee Disclosures:',
    `- Calendar: ${plan.calendarSummary.calendarNote}`,
    `- Fee Source: ${plan.calendarSummary.feeSourceNote}`,
    `- Script Access: ${plan.calendarSummary.scriptAccessPolicy}`,
    '',
    'Document & Evidence Checklist:',
    ...plan.checklist.map((item) => `- [${item.required ? 'Required' : 'If applicable'}] ${item.label}`),
    '',
    'Recommended Steps:',
    ...plan.orderedSteps.map((step, i) => `${i + 1}. ${step}`),
  ];

  if (safeNotes) {
    lines.push('', 'Personal Non-Sensitive Notes (Redacted):', safeNotes);
  }

  if (Array.isArray(followUpLog) && followUpLog.length > 0) {
    lines.push('', 'Local Follow-Up Chronology (Redacted):');
    for (const entry of followUpLog) {
      lines.push(
        `- ${entry.date} | ${redactExamText(entry.channel, { max: 80, multiline: false })} | ${entry.outcome} | ${redactExamText(entry.summary, { max: 300, multiline: false })}`,
      );
    }
  }

  lines.push(
    '',
    'Official Sources Linked:',
    ...plan.linkedSources.map(
      (s) =>
        `- ${s.title} [${s.effectiveStatus}] | Last verified: ${s.lastVerifiedDate || 'not recorded'} | ${s.safeUrl || 'No verified HTTPS URL'}`,
    ),
    '',
    WORKFLOW_META.disclaimer,
  );

  return lines.join('\n');
}

/**
 * Generates an OWASP formula-safe CSV audit export of sources, statuses, overrides, and dates.
 */
export function buildAuditCsv(sources = [], auditLog = []) {
  const header = [
    'record_id',
    'title',
    'jurisdiction',
    'authority',
    'category',
    'effective_status',
    'https_url',
    'cycle_label',
    'last_verified_date',
    'expires_on',
    'age_days',
    'overridden_locally',
    'transparency_note',
  ].map(csvSafeCell);

  const rows = [header.join(',')];

  for (const src of sources) {
    rows.push(
      [
        src.id,
        src.title,
        src.jurisdiction,
        src.authority,
        src.category,
        src.effectiveStatus,
        src.safeUrl || '',
        src.cycleLabel || '',
        src.lastVerifiedDate || '',
        src.expiresOn || '',
        src.ageDays === null || src.ageDays === undefined ? '' : String(src.ageDays),
        src.overriddenLocally ? 'yes' : 'no',
        src.transparencyNote || '',
      ]
        .map(csvSafeCell)
        .join(','),
    );
  }

  if (auditLog.length > 0) {
    rows.push('');
    rows.push(['audit_id', 'timestamp', 'action', 'target_id', 'detail'].map(csvSafeCell).join(','));
    for (const entry of auditLog) {
      rows.push(
        [entry.id, entry.at, entry.action, entry.targetId, entry.detail].map(csvSafeCell).join(','),
      );
    }
  }

  return rows.join('\n');
}

/**
 * Validates and creates a redacted gap report ready for the local admin review queue.
 */
export function createQueuedGapReport(input) {
  const validation = validateGapReport(input);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors, report: null };
  }
  return {
    ok: true,
    errors: {},
    report: {
      id: `gap-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      jurisdiction: input.jurisdiction,
      category: input.category,
      note: redactExamText(input.note, { max: 600, multiline: true }),
      suggestedUrl: input.suggestedUrl ? safeHttpsUrl(input.suggestedUrl) : '',
      reviewState: 'pending',
      reviewNote: '',
      createdAt: new Date().toISOString(),
    },
  };
}

/**
 * Validates and normalizes a local administrator calendar/fee/source override.
 */
export function createValidatedOverride(input) {
  const validation = validateAdminOverride(input);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors, override: null };
  }
  return {
    ok: true,
    errors: {},
    override: {
      sourceId: input.sourceId.trim(),
      dataStatus: input.dataStatus,
      url: input.url ? safeHttpsUrl(input.url) : '',
      cycleLabel: redactExamText(input.cycleLabel || '', { max: 100, multiline: false }),
      feePolicyNote: redactExamText(input.feePolicyNote || '', { max: 320, multiline: true }),
      deadlineNote: redactExamText(input.deadlineNote || '', { max: 320, multiline: true }),
      lastVerifiedDate: input.lastVerifiedDate ? input.lastVerifiedDate.trim() : '',
      expiresOn: input.expiresOn ? input.expiresOn.trim() : '',
      changeNote: redactExamText(input.changeNote, { max: 240, multiline: true }),
      updatedAt: new Date().toISOString(),
    },
  };
}

/**
 * Filters the source directory by search text, jurisdiction, and effective status.
 */
export function filterSources(sources = [], { query = '', jurisdiction = 'ALL', status = 'ALL' } = {}) {
  const needle = String(query || '').trim().toLowerCase();
  return sources.filter((src) => {
    if (jurisdiction !== 'ALL' && src.jurisdiction !== jurisdiction) return false;
    if (status !== 'ALL' && src.effectiveStatus !== status) return false;
    if (!needle) return true;
    const haystack = [
      src.title,
      src.authority,
      src.jurisdiction,
      src.category,
      src.cycleLabel,
      src.feePolicyNote,
      src.deadlineNote,
      src.transparencyNote,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(needle);
  });
}

/**
 * Exports a redacted JSON snapshot of the user's current plan and local workflow state.
 */
export function buildJsonExport(plan, state) {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      ruleVersion: WORKFLOW_META.ruleVersion,
      disclaimer: WORKFLOW_META.disclaimer,
      selectedTrack: plan?.track?.id || '',
      selectedJurisdiction: plan?.jurisdiction?.id || '',
      followUpLog: (state?.followUpLog || []).map((item) => ({
        date: item.date,
        channel: redactExamText(item.channel, { max: 80, multiline: false }),
        outcome: item.outcome,
        summary: redactExamText(item.summary, { max: 500, multiline: true }),
      })),
      localOverrideCount: Object.keys(state?.adminOverrides || {}).length,
      gapReportCount: (state?.gapReports || []).length,
    },
    null,
    2,
  );
}
