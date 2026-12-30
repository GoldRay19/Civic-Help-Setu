/**
 * @file engine.js
 * @description Pure domain logic for jurisdiction-mismatch detection, evidence
 * completeness checks, source-freshness resolution, complaint routing &
 * escalation guidance, redacted plain-text summary generation, and
 * formula-safe CSV export (#7864).
 */

import {
  DEFAULT_REFERENCE_DATE,
  HOUSEHOLD_IMPACT_BANDS,
  INTERRUPTION_TYPES,
  NOTICE_CHECK_STATUSES,
  evaluateSourceFreshness,
  isValidIsoDate,
  validateLogEntry,
} from './schema.js';
import {
  AUTHORITY_BY_ID,
  AUTHORITY_PROFILES,
  EVIDENCE_PROMPTS,
  GUIDE_META,
  SOURCE_BY_ID,
  STATE_OPTIONS,
} from './catalog.js';
import {
  escapeCsvCell,
  maskReferenceId,
  scrubSensitiveText,
} from './privacy.js';

const STATE_NAME_BY_CODE = Object.freeze(
  Object.fromEntries(STATE_OPTIONS.map((s) => [s.code, s.name]))
);

/**
 * Normalizes a free-text keyword hint for safe substring comparison.
 */
function normalizeText(value) {
  return String(value ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
}

/**
 * Detects mismatches between the selected State/UT, area type, local body /
 * authority, and optional ward/corridor label so residents avoid filing with
 * the wrong authority.
 */
export function detectJurisdictionMismatch(selection = {}) {
  const stateCode = selection.stateCode || '';
  const areaType = selection.areaType || '';
  const authorityId = selection.authorityId || '';
  const corridorHint = normalizeText(selection.corridorHint);

  const authority = AUTHORITY_BY_ID[authorityId] || null;
  const issues = [];

  if (!stateCode || !areaType || !authority) {
    return {
      isComplete: false,
      hasMismatch: false,
      severity: 'incomplete',
      blocking: true,
      issues: [
        {
          code: 'selection_incomplete',
          severity: 'info',
          title: 'Finish selecting your service area',
          message: 'Choose a State/UT, area type, and local body so routing checks can run.',
          suggestedAuthorityId: null,
        },
      ],
    };
  }

  // 1. State vs authority mismatch (for state-specific authorities)
  if (
    authority.stateCode !== 'ALL' &&
    stateCode !== authority.stateCode
  ) {
    const suggested =
      areaType === 'rural_gp'
        ? 'rural-gp-jjm'
        : areaType === 'cantonment_parastatal'
          ? 'cantonment-parastatal-check'
          : AUTHORITY_PROFILES.find(
              (a) => a.stateCode === stateCode && a.areaTypes.includes(areaType)
            )?.id ||
            AUTHORITY_PROFILES.find((a) => a.stateCode === stateCode)?.id ||
            'national-other-fallback';

    issues.push({
      code: 'state_authority_mismatch',
      severity: 'error',
      title: 'State / UT does not match selected local body',
      message: `You selected ${STATE_NAME_BY_CODE[stateCode] || stateCode}, but ${authority.name} only serves ${authority.stateName}. Filing there can cause your complaint to be rejected or closed as out-of-jurisdiction.`,
      suggestedAuthorityId: suggested,
    });
  }

  // 2. Area type vs authority jurisdiction mismatch
  if (areaType === 'unsure') {
    issues.push({
      code: 'jurisdiction_unsure',
      severity: 'warning',
      title: 'Confirm who owns your water line before filing',
      message:
        'Check the issuer name on a recent water bill, Panchayat register, or official IGOD directory before submitting so your complaint is not misrouted.',
      suggestedAuthorityId: 'national-other-fallback',
    });
  } else if (!authority.areaTypes.includes(areaType)) {
    let suggested = 'national-other-fallback';
    let title = 'Area type does not match selected authority';
    let message = `${authority.name} does not typically serve the selected area type.`;

    if (areaType === 'rural_gp') {
      suggested = 'rural-gp-jjm';
      title = 'Rural village selected with an urban water body';
      message = `Rural piped-water complaints go to the Gram Panchayat / VWSC or State PHED (Jal Jeevan Mission), not ${authority.name}.`;
    } else if (areaType === 'cantonment_parastatal') {
      suggested = 'cantonment-parastatal-check';
      title = 'Cantonment / special-area boundary selected with a regular city body';
      message = `Cantonment boards and township utilities often run pipes separate from ${authority.name}. Confirm ownership before filing.`;
    } else if (authority.id === 'rural-gp-jjm') {
      suggested =
        AUTHORITY_PROFILES.find(
          (a) => a.stateCode === stateCode && a.areaTypes.includes(areaType)
        )?.id ||
        AUTHORITY_PROFILES.find((a) => a.stateCode === stateCode)?.id ||
        'national-other-fallback';
      title = 'Urban area selected with a rural Gram Panchayat route';
      message =
        'Urban metro/municipal piped-water complaints usually go to a city water board or municipal corporation (ULB), not a rural Gram Panchayat.';
    } else if (authority.id === 'cantonment-parastatal-check') {
      suggested =
        AUTHORITY_PROFILES.find(
          (a) => a.stateCode === stateCode && a.areaTypes.includes(areaType)
        )?.id ||
        AUTHORITY_PROFILES.find((a) => a.stateCode === stateCode)?.id ||
        'national-other-fallback';
      title = 'Regular city area selected with a cantonment / special-area route';
      message =
        'If your street is billed by a municipal corporation or metro water board, switch to that city authority.';
    }

    issues.push({
      code: 'area_type_mismatch',
      severity: 'error',
      title,
      message,
      suggestedAuthorityId: suggested,
    });
  }

  // 3. Corridor / locality hint conflicts with chosen authority
  if (corridorHint) {
    // Check explicit rural or cantonment keywords against regular urban authority
    if (
      authority.id !== 'rural-gp-jjm' &&
      authority.id !== 'national-other-fallback' &&
      /\b(gram panchayat|vwsc|village)\b/.test(corridorHint)
    ) {
      issues.push({
        code: 'locality_hint_mismatch',
        severity: 'warning',
        title: 'Location note mentions a village / Gram Panchayat',
        message: `Your location note sounds rural, which may fall outside ${authority.name}. Confirm whether your habitation is under a Gram Panchayat / PHED instead.`,
        suggestedAuthorityId: 'rural-gp-jjm',
      });
    } else if (
      authority.id !== 'cantonment-parastatal-check' &&
      authority.id !== 'national-other-fallback' &&
      /\b(cantonment|cantt|ndmc|railway colony|industrial estate)\b/.test(corridorHint)
    ) {
      issues.push({
        code: 'locality_hint_mismatch',
        severity: 'warning',
        title: 'Location note mentions a cantonment or special-area boundary',
        message: `Areas like cantonments, NDMC, or township colonies often have separate water utilities from ${authority.name}. Confirm the exact agency on your bill or IGOD.`,
        suggestedAuthorityId: 'cantonment-parastatal-check',
      });
    } else if (authority.stateCode !== 'ALL') {
      // Check if location note clearly names a different city served by another profile
      const conflictingAuthority = AUTHORITY_PROFILES.find(
        (candidate) =>
          candidate.id !== authority.id &&
          candidate.stateCode !== 'ALL' &&
          candidate.matchKeywords.some((kw) => corridorHint.includes(kw))
      );

      if (conflictingAuthority) {
        issues.push({
          code: 'locality_hint_mismatch',
          severity: 'error',
          title: 'Location note appears to belong to a different city',
          message: `Your location note matches ${conflictingAuthority.cityLabel}, while you selected ${authority.name}. Switch authorities or verify the boundary before filing.`,
          suggestedAuthorityId: conflictingAuthority.id,
        });
      }
    }
  }

  // 4. Fallback authority always prompts manual verification
  if (authority.id === 'national-other-fallback' && issues.length === 0) {
    issues.push({
      code: 'fallback_unlisted_body',
      severity: 'warning',
      title: 'Local body not pre-listed — manual verification required',
      message:
        'This guide will not invent portal links or helplines for unlisted municipalities. Confirm the genuine local body on igod.gov.in or services.india.gov.in.',
      suggestedAuthorityId: null,
    });
  }

  const hasError = issues.some((item) => item.severity === 'error');
  const hasWarning = issues.some((item) => item.severity === 'warning');

  return {
    isComplete: true,
    hasMismatch: hasError || hasWarning,
    severity: hasError ? 'error' : hasWarning ? 'warning' : 'ok',
    blocking: hasError && !selection.boundaryOverrideConfirmed,
    issues,
  };
}

/**
 * Resolves the routed authority, evaluated official sources, and escalation
 * ladder without inventing URLs, helplines, fees, or response-time guarantees.
 */
export function resolveRoutingAndEscalation(
  selection = {},
  referenceDate = DEFAULT_REFERENCE_DATE
) {
  const mismatch = detectJurisdictionMismatch(selection);
  const authority =
    AUTHORITY_BY_ID[selection.authorityId] || AUTHORITY_BY_ID['national-other-fallback'];

  const evaluatedSources = authority.sourceIds
    .map((id) => SOURCE_BY_ID[id])
    .filter(Boolean)
    .map((source) => ({
      ...source,
      freshness: evaluateSourceFreshness(source, referenceDate),
    }));

  const escalationSteps = authority.escalationLadder.map((step) => {
    const src = SOURCE_BY_ID[step.sourceId] || null;
    const freshness = evaluateSourceFreshness(src, referenceDate);
    return {
      ...step,
      source: src,
      freshness,
    };
  });

  const hasAnyUnavailableOrStale = evaluatedSources.some(
    (s) =>
      s.freshness.status === 'unavailable' ||
      s.freshness.status === 'stale' ||
      s.freshness.status === 'missing_date' ||
      s.freshness.status === 'invalid_url' ||
      s.freshness.status === 'jurisdiction_unverified'
  );

  return {
    authority,
    mismatch,
    evaluatedSources,
    escalationSteps,
    hasAnyUnavailableOrStale,
    isRoutingVerifiedForPrep: mismatch.isComplete && !mismatch.blocking,
  };
}

/**
 * Validates the complaint evidence draft, runs live PII scrubbing on free-text
 * fields, checks required prompts, and returns urgent health-safety triage
 * flags when quality/odour issues are reported.
 */
export function evaluateComplaintDraft(draft = {}) {
  const errors = {};
  const privacyWarnings = [];

  if (!INTERRUPTION_TYPES.includes(draft.interruptionType)) {
    errors.interruptionType = 'Select the type of water supply interruption.';
  }

  if (!HOUSEHOLD_IMPACT_BANDS.includes(draft.impactBand)) {
    errors.impactBand = 'Choose how widely the interruption appears to affect the area.';
  }

  if (!NOTICE_CHECK_STATUSES.includes(draft.noticeStatus)) {
    errors.noticeStatus = 'Record whether you checked for an official interruption notice.';
  }

  if (!isValidIsoDate(draft.startDate)) {
    errors.startDate = 'Enter a valid start date (YYYY-MM-DD).';
  }

  if (draft.endDate && !isValidIsoDate(draft.endDate)) {
    errors.endDate = 'Enter a valid end date (YYYY-MM-DD), or leave blank if ongoing.';
  } else if (
    isValidIsoDate(draft.startDate) &&
    draft.endDate &&
    isValidIsoDate(draft.endDate) &&
    draft.endDate < draft.startDate
  ) {
    errors.endDate = 'End date cannot be earlier than the start date.';
  }

  const scrubbedCorridor = scrubSensitiveText(draft.corridorHint || '');
  if (scrubbedCorridor.hasRedactions) {
    privacyWarnings.push(
      `Location note redacted: ${scrubbedCorridor.findings.join(', ')}.`
    );
  }
  if (!scrubbedCorridor.text) {
    errors.corridorHint = 'Enter a non-sensitive ward, zone, or public landmark label.';
  }

  const scrubbedSlot = scrubSensitiveText(draft.expectedSlot || '');
  if (scrubbedSlot.hasRedactions) {
    privacyWarnings.push(
      `Expected supply slot redacted: ${scrubbedSlot.findings.join(', ')}.`
    );
  }

  const scrubbedNotes = scrubSensitiveText(draft.notes || '');
  if (scrubbedNotes.hasRedactions) {
    privacyWarnings.push(
      `Draft notes redacted: ${scrubbedNotes.findings.join(', ')}.`
    );
  }

  const maskedRef = maskReferenceId(draft.priorComplaintRef || '');

  const checks = draft.evidenceChecks || {};
  const requiredPrompts = EVIDENCE_PROMPTS.filter((p) => p.required);
  const completedRequired = requiredPrompts.filter((p) => Boolean(checks[p.id]));
  const missingRequired = requiredPrompts.filter((p) => !checks[p.id]);
  const completedTotal = EVIDENCE_PROMPTS.filter((p) => Boolean(checks[p.id])).length;

  const isUrgentQuality =
    draft.interruptionType === 'quality_or_odour' ||
    /\b(sewage|sewer|foul|chemical|fuel|diesel|muddy|brown|dirty|worms|illness|diarrhoea|vomit)\b/i.test(
      scrubbedNotes.text
    );

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    privacyWarnings,
    hasPrivacyRedactions: privacyWarnings.length > 0,
    scrubbed: {
      corridorHint: scrubbedCorridor.text,
      expectedSlot: scrubbedSlot.text,
      notes: scrubbedNotes.text,
      maskedRef,
    },
    evidenceProgress: {
      completedRequired: completedRequired.length,
      totalRequired: requiredPrompts.length,
      completedTotal,
      totalPrompts: EVIDENCE_PROMPTS.length,
      missingRequired,
      readyForOfficialFiling:
        Object.keys(errors).length === 0 && missingRequired.length === 0,
    },
    isUrgentQuality,
  };
}

/**
 * Validates and sanitizes a single supply-slot log entry before adding it to
 * the resident's local interruption log.
 */
export function prepareLogEntry(rawEntry) {
  const scrubbedNote = scrubSensitiveText(rawEntry?.observation || '');
  const candidate = {
    id: rawEntry?.id || `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    date: String(rawEntry?.date || '').trim(),
    startTime: String(rawEntry?.startTime || '').trim(),
    endTime: String(rawEntry?.endTime || '').trim(),
    interruptionType: rawEntry?.interruptionType || 'intermittent_supply',
    observation: scrubbedNote.text,
    hadRedactions: scrubbedNote.hasRedactions,
    redactionFindings: scrubbedNote.findings,
  };

  const validation = validateLogEntry(candidate);
  return {
    entry: candidate,
    validation,
  };
}

/**
 * Builds a plain-language, redacted complaint preparation summary suitable for
 * copying or downloading as .txt. Clearly states it is NOT submitted to any
 * government portal and includes verified source URLs + last-verified dates.
 */
export function buildComplaintSummary({
  selection = {},
  draft = {},
  logEntries = [],
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const routing = resolveRoutingAndEscalation(selection, referenceDate);
  const evaluation = evaluateComplaintDraft({
    ...draft,
    corridorHint: draft.corridorHint ?? selection.corridorHint ?? '',
  });

  const lines = [
    GUIDE_META.title,
    '='.repeat(GUIDE_META.title.length),
    `Prepared on (reference date): ${referenceDate}`,
    'STATUS: DRAFT ONLY — NOT submitted to any government portal or authority.',
    'GUARANTEE DISCLAIMER: No restoration deadline, fee exemption, or outcome is guaranteed.',
    '',
    '1. JURISDICTION & ROUTING',
    `Selected State/UT: ${selection.stateCode || 'Not selected'}`,
    `Area type: ${selection.areaType || 'Not selected'}`,
    `Target local body: ${routing.authority.name}`,
    `Jurisdiction label: ${routing.authority.jurisdictionLabel}`,
    `Mismatch check: ${
      routing.mismatch.hasMismatch
        ? `WARNING (${routing.mismatch.severity.toUpperCase()}) — review boundary before submitting`
        : 'No mismatch detected from provided inputs'
    }`,
    `Ward / public landmark (redacted): ${evaluation.scrubbed.corridorHint || 'Not provided'}`,
    routing.authority.helpline
      ? `Published helpline: ${routing.authority.helpline} (${routing.authority.helplineNote})`
      : `Published helpline: Not pre-filled — ${routing.authority.helplineNote}`,
    '',
    '2. INTERRUPTION SUMMARY (RESIDENT-ENTERED DRAFT)',
    `Type: ${draft.interruptionType || 'Not selected'}`,
    `Affected dates: ${draft.startDate || 'Not provided'} to ${draft.endDate || 'Ongoing / not provided'}`,
    `Expected supply window: ${evaluation.scrubbed.expectedSlot || 'Not provided'}`,
    `Estimated impact band: ${draft.impactBand || 'Not selected'}`,
    `Official notice check: ${draft.noticeStatus || 'Not checked'}`,
    `Prior complaint reference (masked): ${evaluation.scrubbed.maskedRef || 'None'}`,
    `Observations (redacted): ${evaluation.scrubbed.notes || 'None entered'}`,
  ];

  if (evaluation.isUrgentQuality) {
    lines.push(
      '',
      'SAFETY FLAG: Possible water quality or contamination concern reported. Stop drinking/cooking with affected tap water and contact 112 / local health services and your water authority directly.'
    );
  }

  lines.push('', '3. EVIDENCE CHECKLIST');
  EVIDENCE_PROMPTS.forEach((prompt) => {
    const done = Boolean(draft.evidenceChecks?.[prompt.id]);
    lines.push(`${done ? '[x]' : '[ ]'} ${prompt.label}${prompt.required ? ' (required)' : ''}`);
  });

  lines.push('', '4. SUPPLY INTERRUPTION LOG');
  if (logEntries.length === 0) {
    lines.push('No individual supply-slot log entries added.');
  } else {
    logEntries.forEach((entry, index) => {
      const slot =
        entry.startTime || entry.endTime
          ? ` ${entry.startTime || '?'}–${entry.endTime || '?'}`
          : '';
      lines.push(
        `${index + 1}. ${entry.date}${slot} | ${entry.interruptionType} | ${
          scrubSensitiveText(entry.observation || '').text || 'No note'
        }`
      );
    });
  }

  lines.push('', '5. ESCALATION PATH');
  routing.escalationSteps.forEach((step) => {
    const srcText =
      step.freshness.isClickable && step.freshness.safeUrl
        ? `${step.freshness.safeUrl} (verified: ${step.source?.lastVerifiedDate || 'missing'})`
        : 'Link unavailable — verify directly via IGOD or local office';
    lines.push(`- ${step.level}: ${step.role} — ${step.action} [${srcText}]`);
  });

  lines.push('', '6. OFFICIAL SOURCES & LAST-VERIFIED DATES');
  routing.evaluatedSources.forEach((source) => {
    const urlLabel = source.freshness.isClickable
      ? source.freshness.safeUrl
      : '[Link disabled — unavailable or invalid]';
    lines.push(
      `- ${source.title}: ${urlLabel} | Last verified: ${source.lastVerifiedDate || 'Missing'} | Status: ${source.freshness.badge}`
    );
  });

  lines.push(
    '',
    'PRIVACY REMINDER: Do not share Aadhaar, PAN, OTPs, passwords, bank/UPI details, phone numbers, or flat/house numbers in public copies.'
  );

  return lines.join('\n');
}

/**
 * Generates a formula-safe redacted CSV export of the resident's interruption log.
 */
export function buildCsvExport({
  selection = {},
  logEntries = [],
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const routing = resolveRoutingAndEscalation(selection, referenceDate);
  const corridor = scrubSensitiveText(selection.corridorHint || '').text;
  const header = [
    'reference_date',
    'authority',
    'state_code',
    'area_type',
    'ward_or_landmark',
    'entry_date',
    'start_time',
    'end_time',
    'interruption_type',
    'observation_redacted',
    'draft_only_notice',
  ];

  const rows = logEntries.map((entry) => [
    referenceDate,
    routing.authority.name,
    selection.stateCode || '',
    selection.areaType || '',
    corridor,
    entry.date,
    entry.startTime || '',
    entry.endTime || '',
    entry.interruptionType,
    scrubSensitiveText(entry.observation || '').text,
    'DRAFT ONLY - NOT OFFICIAL RECORD',
  ]);

  return [header, ...rows]
    .map((cols) => cols.map(escapeCsvCell).join(','))
    .join('\n');
}
