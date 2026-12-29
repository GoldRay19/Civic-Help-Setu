/**
 * @file engine.js
 * @description Pure, deterministic domain engine for Issue #6440:
 * freshness evaluation, multi-axis filtering, advisory workflow triage,
 * attendance shortfall math (non-eligibility), checklist progress, escalation
 * routing, chronology ordering/duplicate checks, and privacy-safe exports.
 */

import { CATALOG_AS_OF_DATE, STALE_AFTER_DAYS, WORKFLOW_TRACKS } from './catalog.js';
import { csvCell, scanAndRedactSensitiveText } from './privacy.js';
import { validateAttendanceInputs } from './schemas.js';

const DAY_MS = 24 * 60 * 60 * 1000;

export const NON_SUBMISSION_DISCLAIMER =
  'Independent civic-information workbench: Civic Help Setu does not submit scholarship applications, check live portal status, verify legal or technical eligibility, or approve attendance exceptions.';

export function normalizeText(value) {
  return String(value ?? '').normalize('NFKC').trim().toLowerCase();
}

function parseIsoDayMs(value) {
  if (!value || typeof value !== 'string') return NaN;
  const parsed = Date.parse(value.length === 10 ? `${value}T00:00:00Z` : value);
  return Number.isFinite(parsed) ? parsed : NaN;
}

/**
 * Evaluates effective freshness state for a scheme or source record.
 * Explicit operational flags (`unavailable`, `conflicting`, `superseded`) take
 * precedence so stale/broken sources are never misrepresented as current.
 */
export function evaluateFreshness(
  record,
  { now = `${CATALOG_AS_OF_DATE}T00:00:00Z`, staleAfterDays = STALE_AFTER_DAYS } = {}
) {
  const nowMs = typeof now === 'number' ? now : parseIsoDayMs(now);
  const declared = record?.declaredStatus || record?.status || 'unverified';

  if (declared === 'unavailable') {
    return {
      status: 'unavailable',
      badgeLabel: 'Source unavailable',
      daysSinceVerification: computeDays(record?.lastVerifiedAt, nowMs),
      needsLiveCheck: true,
      warning:
        record?.availabilityNote ||
        'Current-cycle official document is unavailable in this snapshot. Check the official portal directly.',
    };
  }
  if (declared === 'conflicting') {
    return {
      status: 'conflicting',
      badgeLabel: 'Conflicting notices',
      daysSinceVerification: computeDays(record?.lastVerifiedAt, nowMs),
      needsLiveCheck: true,
      warning:
        record?.conflictNote ||
        'Conflicting or overlapping department notices flagged. Confirm the latest overriding circular.',
    };
  }
  if (declared === 'superseded') {
    return {
      status: 'superseded',
      badgeLabel: 'Superseded',
      daysSinceVerification: computeDays(record?.lastVerifiedAt, nowMs),
      needsLiveCheck: true,
      warning: 'This record has been superseded by a newer official circular.',
    };
  }

  const verifiedMs = parseIsoDayMs(record?.lastVerifiedAt);
  if (!Number.isFinite(verifiedMs) || !Number.isFinite(nowMs) || verifiedMs > nowMs) {
    return {
      status: 'unverified',
      badgeLabel: 'Unverified date',
      daysSinceVerification: null,
      needsLiveCheck: true,
      warning:
        'No valid past verification date is recorded. Treat this entry as reference links only and verify on the live official portal.',
    };
  }

  const ageDays = Math.floor((nowMs - verifiedMs) / DAY_MS);
  if (declared === 'stale' || ageDays > staleAfterDays) {
    return {
      status: 'stale',
      badgeLabel: `Stale (${ageDays}d old)`,
      daysSinceVerification: ageDays,
      needsLiveCheck: true,
      warning: `Last verified ${ageDays} days ago (threshold: ${staleAfterDays} days). Re-check live academic-year rules and dates.`,
    };
  }

  return {
    status: 'current',
    badgeLabel: `Verified ${record.lastVerifiedAt}`,
    daysSinceVerification: ageDays,
    needsLiveCheck: false,
    warning: '',
  };
}

function computeDays(isoDate, nowMs) {
  const ms = parseIsoDayMs(isoDate);
  if (!Number.isFinite(ms) || !Number.isFinite(nowMs) || ms > nowMs) return null;
  return Math.floor((nowMs - ms) / DAY_MS);
}

/**
 * Filters schemes across state, department, freshness status, and keyword query.
 */
export function filterSchemes(
  schemes,
  {
    state = 'all',
    departmentQuery = '',
    status = 'all',
    searchQuery = '',
    now = `${CATALOG_AS_OF_DATE}T00:00:00Z`,
    staleAfterDays = STALE_AFTER_DAYS,
  } = {}
) {
  const deptTerm = normalizeText(departmentQuery);
  const queryTerm = normalizeText(searchQuery);

  return schemes.filter((scheme) => {
    const freshness = evaluateFreshness(scheme, { now, staleAfterDays });
    if (state !== 'all' && scheme.state !== state) return false;
    if (status !== 'all' && freshness.status !== status) return false;
    if (deptTerm && !normalizeText(`${scheme.department} ${scheme.serviceVariation}`).includes(deptTerm)) {
      return false;
    }
    if (queryTerm) {
      const haystack = normalizeText(
        [
          scheme.name,
          scheme.schemeCode,
          scheme.state,
          scheme.districtScope,
          scheme.department,
          scheme.serviceVariation,
          scheme.portalName,
        ].join(' ')
      );
      if (!haystack.includes(queryTerm)) return false;
    }
    return true;
  });
}

/**
 * Computes strictly informational attendance shortfall metrics.
 * Never claims legal/technical eligibility or condonation approval.
 */
export function computeAttendanceAssessment(scheme, attendanceInput = {}) {
  const defaultThreshold = scheme?.attendanceRules?.defaultThresholdPercent ?? 75;
  const thresholdRaw = String(attendanceInput.customThreshold ?? '').trim();
  const requiredPercent = thresholdRaw ? Number(thresholdRaw) : defaultThreshold;

  const validation = validateAttendanceInputs({
    attendedClasses: attendanceInput.attendedClasses,
    totalClasses: attendanceInput.totalClasses,
    requiredPercent,
  });

  if (validation.empty) {
    return {
      status: 'empty',
      validation,
      requiredPercent,
      usingCustomThreshold: Boolean(thresholdRaw),
      currentPercent: null,
      shortfallClasses: 0,
      exceptionReady: false,
      summary: 'Enter class counts from your official college attendance extract to see an informational percentage check.',
      advisoryOnly: true,
    };
  }

  if (!validation.valid) {
    return {
      status: 'invalid',
      validation,
      requiredPercent,
      usingCustomThreshold: Boolean(thresholdRaw),
      currentPercent: null,
      shortfallClasses: 0,
      exceptionReady: false,
      summary: validation.errors.join(' '),
      advisoryOnly: true,
    };
  }

  const attended = Number(attendanceInput.attendedClasses);
  const total = Number(attendanceInput.totalClasses);
  const currentPercent = Math.round((attended / total) * 1000) / 10;
  const requiredClasses = Math.ceil((requiredPercent / 100) * total);
  const shortfallClasses = Math.max(0, requiredClasses - attended);
  const meetsThreshold = currentPercent >= requiredPercent;
  const exceptionReady =
    !meetsThreshold &&
    attendanceInput.exceptionReason !== 'none' &&
    Boolean(attendanceInput.hasMedicalCert || attendanceInput.hasHoiLetter);

  let status = 'meets_reference';
  let summary = `Informational check: ${currentPercent}% meets the ${requiredPercent}% reference threshold (${attended}/${total}). Confirm exact scheme wording and live portal verification by your institution.`;

  if (!meetsThreshold) {
    status = exceptionReady ? 'exception_packet_started' : 'below_reference';
    summary = exceptionReady
      ? `Informational check: ${currentPercent}% is below the ${requiredPercent}% reference threshold (${shortfallClasses} class(es) short of ${requiredClasses}/${total}). Supporting exception documents are noted — final condonation rests solely with your Head of Institute and competent authority.`
      : `Informational check: ${currentPercent}% is below the ${requiredPercent}% reference threshold (${shortfallClasses} class(es) short of ${requiredClasses}/${total}). Check whether the scheme PDF permits a medical/official exception and prepare documentation offline for Head of Institute review.`;
  }

  return {
    status,
    validation,
    requiredPercent,
    usingCustomThreshold: Boolean(thresholdRaw),
    currentPercent,
    requiredClasses,
    shortfallClasses,
    exceptionReady,
    summary,
    advisoryOnly: true,
  };
}

/**
 * Generates ordered, non-authoritative workflow guidance combining triage
 * selections across all five scholarship renewal tracks.
 */
export function buildWorkflowGuidance(scheme, triage = {}, freshness = null) {
  const actions = [];
  let recommendedTrack = 'renewal_deadlines';
  let primaryAuthority = scheme?.escalationPath?.[0] || null;
  const effectiveFreshness = freshness || evaluateFreshness(scheme);

  if (effectiveFreshness.needsLiveCheck) {
    actions.push({
      priority: 'high',
      track: 'renewal_deadlines',
      title: `Verify live circular (${effectiveFreshness.badgeLabel})`,
      detail: effectiveFreshness.warning,
    });
  }

  if (triage.isSameCourse === 'no') {
    recommendedTrack = 'renewal_deadlines';
    actions.push({
      priority: 'high',
      track: 'renewal_deadlines',
      title: 'Check Fresh vs Renewal filing rule',
      detail:
        'You indicated a course or institution change. Many portals require a Fresh application rather than Renewal — verify the exact clause on the official portal.',
    });
  }

  if (triage.applicationStatus === 'rejected') {
    recommendedTrack = 'rejection_correction';
    primaryAuthority = scheme?.escalationPath?.[1] || scheme?.escalationPath?.[0] || null;
    actions.push({
      priority: 'high',
      track: 'rejection_correction',
      title: 'Review final rejection remark before taking action',
      detail:
        'Rejected applications often cannot be revived in the same cycle. Obtain the exact written remark from the institute/district desk and prepare a dated factual chronology if you believe an error occurred.',
    });
  } else if (triage.applicationStatus === 'defective') {
    recommendedTrack = 'rejection_correction';
    actions.push({
      priority: 'high',
      track: 'rejection_correction',
      title: 'Correct flagged fields during the official window',
      detail:
        'Defective / Returned / Suspect applications require editing flagged fields, re-locking, and resubmitting for institute re-verification before the published cutoff.',
    });
  }

  if (triage.bankStatus === 'unmapped' || triage.applicationStatus === 'bank_failed') {
    recommendedTrack =
      triage.applicationStatus === 'rejected' ? 'rejection_correction' : 'bank_validation';
    primaryAuthority =
      scheme?.escalationPath?.find((step) => step.jurisdictionLevel === 'bank_agency') ||
      primaryAuthority;
    actions.push({
      priority: 'high',
      track: 'bank_validation',
      title: 'Separate bank/DBT validation failure from eligibility',
      detail:
        'Check Aadhaar-bank seeding directly on UIDAI myAadhaar and NPCI BASE. An unmapped/frozen DBT account is a payment-rail issue, not automatically an eligibility rejection.',
    });
  }

  if (triage.attendanceBand === 'below_threshold') {
    recommendedTrack =
      recommendedTrack === 'renewal_deadlines' ? 'attendance_exception' : recommendedTrack;
    actions.push({
      priority: 'medium',
      track: 'attendance_exception',
      title: 'Prepare attendance exception evidence for HoI review',
      detail:
        scheme?.attendanceRules?.exceptionPathway ||
        'Gather an official attendance extract and prescribed medical certificate if scheme rules allow exceptions.',
    });
  }

  if (triage.instituteStatus === 'pending') {
    if (recommendedTrack === 'renewal_deadlines') {
      recommendedTrack = 'institution_verification';
    }
    actions.push({
      priority: 'medium',
      track: 'institution_verification',
      title: 'Follow up with the Institute Nodal Officer (INO) before cutoff',
      detail:
        'Online student submission alone does not advance an application. Obtain a dated inward acknowledgement and confirm L1 digital forwarding.',
    });
  }

  if (actions.length === 0) {
    actions.push({
      priority: 'normal',
      track: 'renewal_deadlines',
      title: 'Walk through the five-track preparation checklist',
      detail:
        'Select your current situation above to highlight priority actions, or review Renewal Deadlines, Attendance, Institution, Bank/DBT, and Correction checklists in order.',
    });
  }

  return {
    recommendedTrack,
    primaryAuthority,
    actions,
    disclaimer: NON_SUBMISSION_DISCLAIMER,
    isEligibilityDetermination: false,
  };
}

/**
 * Computes completion counts across all 5 tracks for the active scheme.
 */
export function computeChecklistProgress(scheme, checkedIds = []) {
  const checkedSet = new Set(checkedIds);
  const byTrack = {};
  let total = 0;
  let completed = 0;
  let requiredTotal = 0;
  let requiredCompleted = 0;

  for (const track of WORKFLOW_TRACKS) {
    const items = scheme?.checklists?.[track.id] || [];
    const done = items.filter((item) => checkedSet.has(item.id)).length;
    const req = items.filter((item) => item.required).length;
    const reqDone = items.filter((item) => item.required && checkedSet.has(item.id)).length;
    byTrack[track.id] = { total: items.length, completed: done, requiredTotal: req, requiredCompleted: reqDone };
    total += items.length;
    completed += done;
    requiredTotal += req;
    requiredCompleted += reqDone;
  }

  return {
    total,
    completed,
    requiredTotal,
    requiredCompleted,
    percent: total > 0 ? Math.round((completed / total) * 100) : 0,
    byTrack,
  };
}

/**
 * Checks chronology entries for out-of-order dates and duplicate entries.
 */
export function analyzeChronology(events = []) {
  const warnings = [];
  const seenKeys = new Set();
  const sorted = [...events].sort((a, b) => String(a.date).localeCompare(String(b.date)));

  for (let i = 0; i < events.length; i += 1) {
    const current = events[i];
    const key = `${current.date}|${current.stage}|${normalizeText(current.summary)}`;
    if (seenKeys.has(key)) {
      warnings.push(`Duplicate chronology entry detected on ${current.date} (${current.stage}).`);
    }
    seenKeys.add(key);

    if (i > 0 && String(current.date) < String(events[i - 1].date)) {
      warnings.push(
        `Entry on ${current.date} was added after ${events[i - 1].date}; exported summaries sort chronologically.`
      );
    }
  }

  return { sorted, warnings };
}

/**
 * Flattens and deduplicates official source records across the catalog.
 */
export function collectSourceRegister(schemes, { now = `${CATALOG_AS_OF_DATE}T00:00:00Z` } = {}) {
  const byId = new Map();
  for (const scheme of schemes) {
    for (const source of scheme.officialSources || []) {
      const existing = byId.get(source.id);
      if (!existing) {
        byId.set(source.id, {
          ...source,
          freshness: evaluateFreshness(source, { now }),
          linkedSchemes: [scheme.schemeCode],
        });
      } else if (!existing.linkedSchemes.includes(scheme.schemeCode)) {
        existing.linkedSchemes.push(scheme.schemeCode);
      }
    }
  }
  return Array.from(byId.values());
}

/**
 * Builds a privacy-scrubbed text summary separating official references from
 * user-entered preparation notes.
 */
export function buildTextSummary({
  scheme,
  freshness,
  customDistrict = '',
  customDepartment = '',
  customServiceVariation = '',
  caseAlias = '',
  academicYear = '',
  progress,
  attendanceAssessment,
  guidance,
  chronology = [],
  notes = '',
}) {
  const cleanNotes = scanAndRedactSensitiveText(notes).redactedText;
  const cleanAlias = scanAndRedactSensitiveText(caseAlias).redactedText;
  const lines = [
    'STATE SCHOLARSHIP RENEWAL, ATTENDANCE & VERIFICATION — PREPARATION SUMMARY',
    '=========================================================================',
    `DISCLAIMER: ${NON_SUBMISSION_DISCLAIMER}`,
    '',
    '--- OFFICIAL REFERENCE CONTEXT (origin: official_source_reference) ---',
    `Scheme: ${scheme.name} (${scheme.schemeCode})`,
    `State / Scope: ${scheme.state}`,
    `Department: ${customDepartment || scheme.department}`,
    `District Scope: ${customDistrict || scheme.districtScope}`,
    `Service Variation: ${customServiceVariation || scheme.serviceVariation}`,
    `Official Portal: ${scheme.portalUrl}`,
    `Source Status: ${freshness.badgeLabel}`,
    `Last Verified: ${scheme.lastVerifiedAt || 'Not recorded (verify live)'}`,
    `Effective Period: ${scheme.effectivePeriod}`,
    ...(freshness.warning ? [`Source Warning: ${freshness.warning}`] : []),
    '',
    '--- USER-ENTERED PREPARATION DATA (origin: user_entered, NOT officially confirmed) ---',
    `Masked Case Alias: ${cleanAlias || '(none)'}`,
    `Academic Year: ${academicYear || '(unspecified)'}`,
    `Checklist Progress: ${progress.completed}/${progress.total} (${progress.percent}%)`,
    `Attendance Informational Check: ${attendanceAssessment.summary}`,
    '',
    'Priority Next Steps (Advisory):',
    ...guidance.actions.map((a, idx) => `  ${idx + 1}. [${a.priority.toUpperCase()}] ${a.title} — ${a.detail}`),
    '',
    'Ordered Escalation Ladder:',
    ...(scheme.escalationPath || []).map(
      (step) =>
        `  L${step.level}. ${step.authority} (${step.jurisdictionLevel}) — ${step.role}${step.portalUrl ? ` [${step.portalUrl}]` : ''}`
    ),
    '',
    'User Chronology (Redacted):',
    ...(chronology.length > 0
      ? chronology.map(
          (evt) =>
            `  - ${evt.date} [${evt.stage}] ${scanAndRedactSensitiveText(evt.summary).redactedText}${evt.referenceAlias ? ` (ref: ${scanAndRedactSensitiveText(evt.referenceAlias).redactedText})` : ''}`
        )
      : ['  (no entries recorded)']),
    '',
    `Private Notes (Redacted): ${cleanNotes || '(none)'}`,
  ];
  return lines.join('\n');
}

/**
 * Builds a structured JSON export strictly segregating official references and
 * user-entered data.
 */
export function buildJsonExport(params) {
  const { scheme, freshness, attendanceAssessment, progress, guidance, chronology = [], notes = '' } = params;
  return JSON.stringify(
    {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      disclaimer: NON_SUBMISSION_DISCLAIMER,
      officialReference: {
        origin: 'official_source_reference',
        officiallyConfirmedSubmission: false,
        schemeId: scheme.id,
        schemeCode: scheme.schemeCode,
        name: scheme.name,
        state: scheme.state,
        jurisdiction: scheme.jurisdiction,
        department: scheme.department,
        portalUrl: scheme.portalUrl,
        lastVerifiedAt: scheme.lastVerifiedAt,
        freshnessStatus: freshness.status,
        freshnessWarning: freshness.warning || null,
        sources: (scheme.officialSources || []).map((s) => ({
          label: s.label,
          authority: s.authority,
          jurisdiction: s.jurisdiction,
          url: s.url,
          lastVerifiedAt: s.lastVerifiedAt,
          status: s.status,
        })),
      },
      userPreparation: {
        origin: 'user_entered',
        officiallyConfirmed: false,
        caseAlias: scanAndRedactSensitiveText(params.caseAlias || '').redactedText,
        customDistrict: scanAndRedactSensitiveText(params.customDistrict || '').redactedText,
        customDepartment: scanAndRedactSensitiveText(params.customDepartment || '').redactedText,
        customServiceVariation: scanAndRedactSensitiveText(params.customServiceVariation || '').redactedText,
        academicYear: params.academicYear || '',
        checklistProgress: progress,
        attendanceCheck: {
          advisoryOnly: true,
          status: attendanceAssessment.status,
          currentPercent: attendanceAssessment.currentPercent,
          requiredPercent: attendanceAssessment.requiredPercent,
          shortfallClasses: attendanceAssessment.shortfallClasses,
        },
        advisoryNextSteps: guidance.actions,
        chronology: chronology.map((evt) => ({
          date: evt.date,
          stage: evt.stage,
          summary: scanAndRedactSensitiveText(evt.summary).redactedText,
          referenceAlias: scanAndRedactSensitiveText(evt.referenceAlias || '').redactedText,
        })),
        notes: scanAndRedactSensitiveText(notes).redactedText,
      },
    },
    null,
    2
  );
}

/**
 * Exports the official source register as formula-safe CSV.
 */
export function buildSourcesCsv(sources) {
  const headers = [
    'id',
    'label',
    'authority',
    'jurisdiction',
    'url',
    'lastVerifiedAt',
    'effectiveStatus',
    'linkedSchemes',
    'note',
  ];
  const rows = sources.map((s) =>
    [
      s.id,
      s.label,
      s.authority,
      s.jurisdiction,
      s.url,
      s.lastVerifiedAt || '',
      s.freshness?.status || s.status || 'unverified',
      Array.isArray(s.linkedSchemes) ? s.linkedSchemes.join('; ') : '',
      s.note || '',
    ]
      .map(csvCell)
      .join(',')
  );
  return [headers.map(csvCell).join(','), ...rows].join('\n');
}
