/**
 * @file engine.js
 * @description Pure deterministic logic for source freshness checks, directory
 * filtering with honest unavailable/fallback handling, tiered referral pathway
 * resolution, non-sensitive note validation, checklist progress, and plain-text
 * summary generation for Issue #7862.
 */

import {
  ACCESSIBLE_CONTACTS,
  AGING_THRESHOLD_DAYS,
  DEFAULT_REFERENCE_DATE,
  FALLBACK_STEPS,
  FRU_SIGNAL_FUNCTIONS_REFERENCE,
  OWNERSHIP_CAVEATS,
  REFERRAL_TIERS,
  STALE_THRESHOLD_DAYS,
} from './catalog.js';
import {
  detectSensitiveData,
  detectUnsupportedGuarantees,
  isSafeOfficialUrl,
  redactSensitiveData,
} from './privacy.js';

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

/**
 * Validates a real calendar date formatted strictly as YYYY-MM-DD (UTC).
 * Rejects rollover dates such as 2026-02-30 or 2026-13-01.
 * @param {string | null | undefined} dateStr
 * @returns {Date | null}
 */
export function parseStrictIsoDate(dateStr) {
  if (typeof dateStr !== 'string') return null;
  const trimmed = dateStr.trim();
  const match = ISO_DATE_PATTERN.exec(trimmed);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

/**
 * Computes honest freshness status for a source verification date.
 * @param {string | null | undefined} lastVerifiedDate
 * @param {string} [referenceDate]
 * @param {string | null} [explicitStatus]
 */
export function evaluateSourceFreshness(
  lastVerifiedDate,
  referenceDate = DEFAULT_REFERENCE_DATE,
  explicitStatus = null,
) {
  if (explicitStatus === 'unavailable') {
    return {
      status: 'unavailable',
      label: 'Unavailable / Not verified',
      ageDays: null,
      needsWarning: true,
      guidance:
        'Live or facility-level data is not available here. Confirm directly with the official portal or hospital desk.',
    };
  }
  if (explicitStatus === 'superseded') {
    return {
      status: 'superseded',
      label: 'Superseded notice',
      ageDays: null,
      needsWarning: true,
      guidance:
        'This notice has been replaced. Check the official portal for current instructions.',
    };
  }

  const verified = parseStrictIsoDate(lastVerifiedDate);
  const reference = parseStrictIsoDate(referenceDate) || parseStrictIsoDate(DEFAULT_REFERENCE_DATE);

  if (!verified || !reference) {
    return {
      status: 'unverified',
      label: 'Date missing or invalid',
      ageDays: null,
      needsWarning: true,
      guidance:
        'No valid verification date is available. Confirm current details directly with the responsible authority.',
    };
  }

  const ageDays = Math.floor((reference.getTime() - verified.getTime()) / MS_PER_DAY);
  if (ageDays < 0) {
    return {
      status: 'future_dated',
      label: 'Future-dated (check date)',
      ageDays,
      needsWarning: true,
      guidance:
        'This verification date is after the reference date. Treat it cautiously and confirm directly on the official portal.',
    };
  }
  if (ageDays <= AGING_THRESHOLD_DAYS) {
    return {
      status: 'fresh',
      label: 'Recently verified',
      ageDays,
      needsWarning: false,
      guidance:
        'Verified within the last 90 days; still confirm clinic timings and holidays directly before non-emergency travel.',
    };
  }
  if (ageDays <= STALE_THRESHOLD_DAYS) {
    return {
      status: 'aging',
      label: 'Aging (re-verify soon)',
      ageDays,
      needsWarning: true,
      guidance:
        'Last verified 91–180 days ago. Check the official link or call ahead to confirm details have not changed.',
    };
  }
  return {
    status: 'stale',
    label: 'Outdated (> 180 days)',
    ageDays,
    needsWarning: true,
    guidance:
      'Last verified over 180 days ago. Do not rely on these details without re-checking the official portal or hospital desk.',
  };
}

/**
 * Filters directory entries safely and signals when jurisdiction fallback or
 * unavailable/outdated warnings should be shown.
 * @param {readonly object[]} entries
 * @param {object} filters
 * @param {string} [referenceDate]
 */
export function filterDirectoryEntries(
  entries,
  filters = {},
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  const {
    jurisdictionId = 'all',
    careStage = 'all',
    channelType = 'all',
    freshnessFilter = 'all',
    query = '',
  } = filters;

  const normalizedQuery = typeof query === 'string' ? query.trim().toLowerCase() : '';
  const list = Array.isArray(entries) ? entries : [];

  const enriched = list.map((entry) => {
    const safeUrl = entry.sourceUrl && isSafeOfficialUrl(entry.sourceUrl) ? entry.sourceUrl : null;
    const freshness = evaluateSourceFreshness(
      entry.lastVerifiedDate,
      referenceDate,
      entry.explicitStatus || (entry.sourceUrl && !safeUrl ? 'unavailable' : null),
    );
    return {
      ...entry,
      safeSourceUrl: safeUrl,
      hasBlockedUnsafeUrl: Boolean(entry.sourceUrl && !safeUrl),
      freshness,
    };
  });

  const matched = enriched.filter((entry) => {
    const matchesJurisdiction =
      jurisdictionId === 'all' ||
      entry.jurisdictionId === jurisdictionId ||
      (jurisdictionId === 'central_autonomous' && entry.jurisdictionId === 'national') ||
      (jurisdictionId === 'municipal_ulb' && entry.jurisdictionId === 'national') ||
      (jurisdictionId === 'other_state_unverified' &&
        (entry.jurisdictionId === 'other_state_unverified' ||
          entry.jurisdictionId === 'national'));

    if (!matchesJurisdiction) return false;

    if (
      careStage !== 'all' &&
      (!Array.isArray(entry.careStages) || !entry.careStages.includes(careStage))
    ) {
      return false;
    }

    if (channelType !== 'all' && entry.channelType !== channelType) {
      return false;
    }

    if (freshnessFilter !== 'all') {
      if (freshnessFilter === 'unavailable') {
        if (!['unavailable', 'unverified', 'superseded'].includes(entry.freshness.status)) {
          return false;
        }
      } else if (entry.freshness.status !== freshnessFilter) {
        return false;
      }
    }

    if (normalizedQuery) {
      const haystack = [
        entry.title,
        entry.authority,
        entry.jurisdictionLabel,
        entry.plainSummary,
        entry.appointmentMethod,
        entry.limitations,
        entry.sourceUrl || '',
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(normalizedQuery)) return false;
    }

    return true;
  });

  const hasUnavailableOrGap = matched.some(
    (item) =>
      item.channelType === 'unavailable_placeholder' ||
      ['unavailable', 'unverified', 'stale', 'aging', 'future_dated'].includes(
        item.freshness.status,
      ),
  );

  const usedJurisdictionFallback =
    jurisdictionId === 'other_state_unverified' ||
    jurisdictionId === 'municipal_ulb' ||
    jurisdictionId === 'central_autonomous';

  let notice = '';
  if (matched.length === 0) {
    notice =
      'No verified entries match your current filters. Do not assume services are closed or guaranteed — clear filters or follow the fallback steps below to verify directly with official channels.';
  } else if (jurisdictionId === 'other_state_unverified') {
    notice =
      'Facility-level listings for this State/UT are not yet verified in this hub. Only central portals and honest fallback instructions are shown.';
  } else if (jurisdictionId === 'municipal_ulb') {
    notice =
      'Municipal/ULB maternity homes are managed by the local city body, not always the State Health Department. National portals shown here may not list local municipal clinics.';
  } else if (jurisdictionId === 'central_autonomous') {
    notice =
      'Central/autonomous hospitals (AIIMS, ESIC, CGHS, Railway) follow central ministry/board rules rather than State CMO channels. Confirm participating clinics directly on ORS or the hospital site.';
  }

  return {
    items: matched,
    totalMatched: matched.length,
    hasUnavailableOrGap,
    usedJurisdictionFallback,
    notice,
  };
}

/**
 * Resolves the plain-language referral pathway and ownership caveats for a
 * chosen care stage and jurisdiction without making clinical decisions.
 */
export function resolveReferralPathway({
  careStage = 'routine_anc',
  jurisdictionId = 'all',
  currentFacilityLevel = 'phc',
} = {}) {
  const isEmergency = careStage === 'emergency_labour';
  const ownershipCaveat = OWNERSHIP_CAVEATS[jurisdictionId] || OWNERSHIP_CAVEATS.all;

  let recommendedStartTierIndex = 0;
  if (currentFacilityLevel === 'chc_fru') recommendedStartTierIndex = 1;
  if (currentFacilityLevel === 'district_tertiary') recommendedStartTierIndex = 2;

  let pathwaySummary =
    'Start at your nearest Ayushman Arogya Mandir / PHC for routine registration and check-ups. Move up to a functional CHC/FRU or District Hospital whenever specialist care is advised or referred.';
  if (isEmergency) {
    pathwaySummary =
      'For active labour or obstetric danger signs, go immediately to the nearest public hospital casualty/labour room or dial 112 / 108 (or 102 where active). Do not wait for routine OPD hours, online booking, or ABHA/ID.';
  } else if (careStage === 'high_risk_referral') {
    pathwaySummary =
      'High-risk pregnancies typically need specialist follow-up at a functional FRU (CHC/SDH with obstetric care) or District / Medical College Hospital. Carry your antenatal card and written referral slip.';
  } else if (careStage === 'delivery_registration') {
    pathwaySummary =
      'Confirm delivery facility readiness directly (24/7 staffing, C-section capability, blood storage) before your expected date, and check JSSK / state scheme enrolment through your ANM/ASHA or hospital desk.';
  } else if (careStage === 'postnatal_newborn') {
    pathwaySummary =
      'Routine postnatal and newborn follow-up is coordinated across your delivery hospital, local PHC/ANM/ASHA, and emergency services (102/108/112) for infant danger signs.';
  } else if (careStage === 'grievance_records') {
    pathwaySummary =
      'Request written referral slips, itemized receipts, or discharge summaries at the facility first. Escalate unresolved issues through the hospital Medical Superintendent, owning authority (State CMO / Municipal Health Dept / Central Ministry), or CPGRAMS for central hospitals.';
  }

  return {
    isEmergency,
    pathwaySummary,
    ownershipCaveat,
    tiers: REFERRAL_TIERS.map((tier, index) => ({
      ...tier,
      isCurrentStart: index === recommendedStartTierIndex,
    })),
    fruSignalFunctions: FRU_SIGNAL_FUNCTIONS_REFERENCE,
    fallbackSteps: FALLBACK_STEPS,
  };
}

/**
 * Validates an optional, local-only facility verification note.
 * Explicitly blocks sensitive personal/health identifiers and unsupported guarantees.
 */
export function validateFacilityCheckDraft(draft = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const errors = [];
  const warnings = [];
  const facilityLabel = typeof draft.facilityLabel === 'string' ? draft.facilityLabel.trim() : '';
  const dateChecked = typeof draft.dateChecked === 'string' ? draft.dateChecked.trim() : '';
  const notes = typeof draft.notes === 'string' ? draft.notes.trim() : '';

  if (facilityLabel.length > 100) {
    errors.push('Keep the facility label under 100 characters.');
  }
  if (notes.length > 400) {
    errors.push('Keep verification notes under 400 characters.');
  }

  let dateFreshness = null;
  if (dateChecked) {
    const parsed = parseStrictIsoDate(dateChecked);
    if (!parsed) {
      errors.push('Enter a valid real calendar date in YYYY-MM-DD format (or leave blank).');
    } else {
      dateFreshness = evaluateSourceFreshness(dateChecked, referenceDate);
      if (dateFreshness.needsWarning) {
        warnings.push(`Date check (${dateFreshness.label}): ${dateFreshness.guidance}`);
      }
    }
  }

  const combinedText = `${facilityLabel} ${notes}`.trim();
  const sensitiveFindings = detectSensitiveData(combinedText);
  if (sensitiveFindings.length > 0) {
    errors.push(
      `Remove sensitive personal/health identifiers before saving or copying (${sensitiveFindings.join(', ')}). This hub does not collect personal or medical data.`,
    );
  }

  const guaranteeWarnings = detectUnsupportedGuarantees(combinedText);
  for (const reason of guaranteeWarnings) {
    warnings.push(reason);
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    dateFreshness,
    sanitized: {
      facilityLabel: redactSensitiveData(facilityLabel).slice(0, 100),
      dateChecked,
      notes: redactSensitiveData(notes).slice(0, 400),
    },
  };
}

/**
 * Calculates checklist completion cleanly without division-by-zero errors.
 */
export function calculateChecklistProgress(checkedIds, items) {
  const validIds = new Set(Array.isArray(items) ? items.map((item) => item.id) : []);
  if (validIds.size === 0) {
    return { completed: 0, total: 0, percent: 0 };
  }
  const uniqueChecked = new Set(
    (Array.isArray(checkedIds) ? checkedIds : []).filter((id) => validIds.has(id)),
  );
  const completed = uniqueChecked.size;
  const total = validIds.size;
  return {
    completed,
    total,
    percent: Math.round((completed / total) * 100),
  };
}

/**
 * Generates a plain-text, redacted verification brief safe for copy or print.
 */
export function buildPlainLanguageSummary({
  jurisdictionLabel = 'All jurisdictions',
  sourceStatusLabel = 'Not checked yet',
  facilityLabel = '',
  dateChecked = '',
  notes = '',
  directoryItems = [],
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const lines = [
    'PUBLIC MATERNITY HOSPITAL APPOINTMENT & REFERRAL BRIEF',
    'Navigation & verification aid only — NOT a government portal, medical advice, or confirmed booking.',
    '',
    `Jurisdiction: ${jurisdictionLabel}`,
    `Reference date: ${referenceDate}`,
    `User-reported official source status (not a live check): ${sourceStatusLabel}`,
    '',
    'EMERGENCY CONTACTS (do not wait for online booking or ID/ABHA):',
    ...ACCESSIBLE_CONTACTS.map(
      (c) => `- ${c.number}: ${c.name} (${c.scope})`,
    ),
  ];

  if (facilityLabel || dateChecked || notes) {
    lines.push('', 'OPTIONAL FACILITY VERIFICATION NOTE (redacted locally):');
    if (facilityLabel) lines.push(`Facility label: ${redactSensitiveData(facilityLabel)}`);
    if (dateChecked) {
      const f = evaluateSourceFreshness(dateChecked, referenceDate);
      lines.push(`Date shown / checked: ${dateChecked} (${f.label})`);
    }
    if (notes) lines.push(`Notes: ${redactSensitiveData(notes)}`);
  }

  lines.push('', 'MATCHING OFFICIAL SOURCES & STATUS:');
  const safeItems = Array.isArray(directoryItems) ? directoryItems.slice(0, 8) : [];
  if (safeItems.length === 0) {
    lines.push('- No matching verified entries. Follow fallback steps below.');
  } else {
    for (const item of safeItems) {
      const urlText = item.safeSourceUrl || 'Unavailable (no verified URL stored)';
      const dateText = item.lastVerifiedDate || 'Not verified';
      lines.push(`- ${item.title} [${item.jurisdictionLabel}] | URL: ${urlText} | Last verified: ${dateText} (${item.freshness?.label || 'Unverified'})`);
    }
  }

  lines.push('', 'FALLBACK STEPS WHEN DETAILS ARE UNAVAILABLE OR OUTDATED:');
  for (const step of FALLBACK_STEPS) {
    lines.push(`${step.step}. ${step.title}: ${step.detail}`);
  }

  return lines.join('\n');
}
