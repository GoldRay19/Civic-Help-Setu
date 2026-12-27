/**
 * @file coordinatorEngine.js
 * @description Deterministic engine for Government Office Accessibility Accommodation
 * Request and Visit Readiness Coordinator (#5507).
 *
 * Guarantees:
 * - Never infers accessibility from photographs (photo-only records stay unverified/unknown).
 * - Distinguishes legally required accommodations from voluntarily reported amenities.
 * - Never requires a medical diagnosis; strips/flags PII, medical details, and staff/visitor names.
 * - Generates neutral advance requests, tailored readiness checklists, and auditable correction workflows.
 */

import {
  ACCOMMODATION_NEED_OPTIONS,
  CORRECTION_REASONS,
  EVIDENCE_BASIS_OPTIONS,
  FACILITY_FEATURE_CATALOG,
  FEATURE_STATUS,
  FEATURE_STATUS_META,
  GOVERNMENT_OFFICE_RECORDS,
  LEGAL_BASELINE_SOURCES,
  OBLIGATION_TIERS,
  OBLIGATION_TIER_META,
} from './catalog.js';
import {
  inspectPrivacyAndDiagnosisRisks,
  redactPrivateAndStaffDetails,
  sanitizeOfficialSourceUrl,
} from './privacy.js';
import { sanitizePlainText } from '../../utils/safeContent.js';

export const STALE_VERIFICATION_DAYS = 180;

export const CORRECTION_STATUS = Object.freeze({
  SUBMITTED: 'submitted',
  PENDING_OFFICIAL_VERIFICATION: 'pending_official_verification',
  TRIAGED_PENDING_VERIFICATION: 'triaged_pending_verification',
  TEMPORARY_OUTAGE_POSTED: 'temporary_outage_posted',
  VERIFIED_SOURCE_UPDATED: 'verified_source_updated',
  CLOSED_UNVERIFIED: 'closed_unverified',
});

export const ALLOWED_CORRECTION_TRANSITIONS = Object.freeze({
  [CORRECTION_STATUS.SUBMITTED]: [
    CORRECTION_STATUS.TRIAGED_PENDING_VERIFICATION,
    CORRECTION_STATUS.TEMPORARY_OUTAGE_POSTED,
    CORRECTION_STATUS.VERIFIED_SOURCE_UPDATED,
    CORRECTION_STATUS.CLOSED_UNVERIFIED,
  ],
  [CORRECTION_STATUS.PENDING_OFFICIAL_VERIFICATION]: [
    CORRECTION_STATUS.TRIAGED_PENDING_VERIFICATION,
    CORRECTION_STATUS.VERIFIED_SOURCE_UPDATED,
    CORRECTION_STATUS.CLOSED_UNVERIFIED,
  ],
  [CORRECTION_STATUS.TRIAGED_PENDING_VERIFICATION]: [
    CORRECTION_STATUS.TEMPORARY_OUTAGE_POSTED,
    CORRECTION_STATUS.VERIFIED_SOURCE_UPDATED,
    CORRECTION_STATUS.CLOSED_UNVERIFIED,
  ],
  [CORRECTION_STATUS.TEMPORARY_OUTAGE_POSTED]: [
    CORRECTION_STATUS.VERIFIED_SOURCE_UPDATED,
    CORRECTION_STATUS.CLOSED_UNVERIFIED,
  ],
  [CORRECTION_STATUS.VERIFIED_SOURCE_UPDATED]: [],
  [CORRECTION_STATUS.CLOSED_UNVERIFIED]: [],
});

export function todayIsoDate() {
  const now = new Date();
  const offsetMs = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offsetMs).toISOString().slice(0, 10);
}

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

export function evaluateSourceFreshness(
  verificationDate,
  referenceDate = todayIsoDate(),
  maxAgeDays = STALE_VERIFICATION_DAYS,
) {
  if (!isValidIsoDate(verificationDate)) {
    return {
      state: 'unverified',
      label: 'Unverified / undated',
      plainLabel: 'No verified check date',
      isStale: true,
      ageDays: null,
    };
  }
  const ref = isValidIsoDate(referenceDate) ? referenceDate : todayIsoDate();
  const verMs = Date.parse(`${verificationDate}T00:00:00Z`);
  const refMs = Date.parse(`${ref}T00:00:00Z`);
  const ageDays = Math.floor((refMs - verMs) / (24 * 60 * 60 * 1000));

  if (ageDays < 0) {
    return {
      state: 'unverified',
      label: 'Future verification date flagged',
      plainLabel: 'Check date looks wrong — confirm with office',
      isStale: true,
      ageDays,
    };
  }

  if (ageDays > maxAgeDays) {
    return {
      state: 'stale',
      label: `Stale (${ageDays} days old — re-verify)`,
      plainLabel: `Old check (${ageDays} days ago) — call office to check`,
      isStale: true,
      ageDays,
    };
  }

  return {
    state: 'current',
    label: `Current (${verificationDate})`,
    plainLabel: `Checked on ${verificationDate}`,
    isStale: false,
    ageDays,
  };
}

/**
 * Evaluates a single facility feature record with strict non-inference from photographs
 * and explicit source/date/obligation classification.
 */
export function evaluateFeatureRecord(
  featureDef,
  rawFeature,
  referenceDate = todayIsoDate(),
) {
  const obligationTier =
    rawFeature?.obligationTier === OBLIGATION_TIERS.VOLUNTARILY_REPORTED
      ? OBLIGATION_TIERS.VOLUNTARILY_REPORTED
      : featureDef.defaultObligationTier;
  const obligationMeta = OBLIGATION_TIER_META[obligationTier];

  const isPhotoOnly =
    rawFeature?.evidenceType === 'photograph_only' ||
    rawFeature?.inferredFromPhoto === true;

  const safeSourceUrl = sanitizeOfficialSourceUrl(rawFeature?.sourceUrl || '');
  const hasValidDate = isValidIsoDate(rawFeature?.verificationDate);
  const rawStatus = rawFeature?.status;

  let resolvedStatus;
  let missingEvidence = false;

  if (isPhotoOnly) {
    // Hard invariant: never infer accessibility from photographs.
    resolvedStatus = FEATURE_STATUS.UNKNOWN;
    missingEvidence = true;
  } else if (rawStatus === FEATURE_STATUS.TEMPORARILY_OUT_OF_SERVICE) {
    resolvedStatus = FEATURE_STATUS.TEMPORARILY_OUT_OF_SERVICE;
  } else if (
    rawStatus === FEATURE_STATUS.VERIFIED_AVAILABLE ||
    rawStatus === FEATURE_STATUS.VERIFIED_UNAVAILABLE
  ) {
    if (safeSourceUrl && hasValidDate) {
      resolvedStatus = rawStatus;
    } else {
      resolvedStatus = FEATURE_STATUS.UNKNOWN;
      missingEvidence = true;
    }
  } else {
    resolvedStatus = FEATURE_STATUS.UNKNOWN;
  }

  const statusMeta = FEATURE_STATUS_META[resolvedStatus];
  const freshness = evaluateSourceFreshness(rawFeature?.verificationDate, referenceDate);

  const sanitizedDetail = redactPrivateAndStaffDetails(rawFeature?.detail || '');
  const detail = isPhotoOnly
    ? sanitizedDetail ||
      'Photograph submitted; accessibility is NOT inferred from photographs. Confirm directly with the office.'
    : missingEvidence
      ? 'Status cannot be marked verified because source URL or verification date is missing.'
      : sanitizedDetail || 'No verified public detail on record.';

  return {
    key: featureDef.key,
    label: featureDef.label,
    plainLabel: featureDef.plainLabel,
    description: featureDef.description,
    plainDescription: featureDef.plainDescription,
    status: resolvedStatus,
    statusLabel: statusMeta.label,
    statusPlainLabel: statusMeta.plainLabel,
    badgeTone: statusMeta.badgeTone,
    obligationTier,
    obligationLabel: obligationMeta.label,
    obligationPlainLabel: obligationMeta.plainLabel,
    obligationDescription: obligationMeta.description,
    detail,
    evidenceType: rawFeature?.evidenceType || 'unverified',
    photoInferenceBlocked: isPhotoOnly,
    missingEvidence,
    sourceUrl: safeSourceUrl,
    verificationDate: hasValidDate ? rawFeature.verificationDate : null,
    freshness,
    outageNoticeDate: isValidIsoDate(rawFeature?.outageNoticeDate)
      ? rawFeature.outageNoticeDate
      : null,
    fallbackPlan: redactPrivateAndStaffDetails(rawFeature?.fallbackPlan || ''),
    spokenLanguages: Array.isArray(rawFeature?.spokenLanguages)
      ? rawFeature.spokenLanguages.map((lang) => sanitizePlainText(lang, { max: 40 }))
      : [],
    signLanguageStatus: rawFeature?.signLanguageStatus || FEATURE_STATUS.UNKNOWN,
  };
}

/**
 * Normalizes a full government office record with provenance, obligation separation,
 * non-inference guarantees, and sanitized staff/visitor-free metadata.
 */
export function normalizeOfficeRecord(rawOffice, referenceDate = todayIsoDate()) {
  const sourceUrl = sanitizeOfficialSourceUrl(rawOffice?.source?.url || '');
  const portalUrl = sanitizeOfficialSourceUrl(rawOffice?.officialChannel?.portalUrl || '');
  const grievanceUrl = sanitizeOfficialSourceUrl(rawOffice?.officialChannel?.grievanceUrl || '');
  const freshness = evaluateSourceFreshness(rawOffice?.verificationDate, referenceDate);

  const featuresList = FACILITY_FEATURE_CATALOG.map((def) =>
    evaluateFeatureRecord(def, rawOffice?.features?.[def.key], referenceDate),
  );

  const featuresByKey = Object.fromEntries(featuresList.map((f) => [f.key, f]));

  const counts = {
    verifiedAvailable: featuresList.filter(
      (f) => f.status === FEATURE_STATUS.VERIFIED_AVAILABLE,
    ).length,
    verifiedUnavailable: featuresList.filter(
      (f) => f.status === FEATURE_STATUS.VERIFIED_UNAVAILABLE,
    ).length,
    temporaryOutage: featuresList.filter(
      (f) => f.status === FEATURE_STATUS.TEMPORARILY_OUT_OF_SERVICE,
    ).length,
    unknown: featuresList.filter((f) => f.status === FEATURE_STATUS.UNKNOWN).length,
    legallyRequired: featuresList.filter(
      (f) => f.obligationTier === OBLIGATION_TIERS.LEGALLY_REQUIRED,
    ).length,
    voluntarilyReported: featuresList.filter(
      (f) => f.obligationTier === OBLIGATION_TIERS.VOLUNTARILY_REPORTED,
    ).length,
  };

  const hasPhotoOnlyFeature = featuresList.some((f) => f.photoInferenceBlocked);
  const hasTemporaryLiftOutage =
    featuresByKey.lifts?.status === FEATURE_STATUS.TEMPORARILY_OUT_OF_SERVICE;
  const isAppointmentOnly = rawOffice?.appointmentMode === 'appointment_only';

  const workflowHistory = Array.isArray(rawOffice?.correctionWorkflow?.history)
    ? rawOffice.correctionWorkflow.history.map((item) => ({
        date: isValidIsoDate(item?.date) ? item.date : null,
        status: sanitizePlainText(item?.status || 'unverified', { max: 60 }),
        note: redactPrivateAndStaffDetails(item?.note || ''),
      }))
    : [];

  return {
    id: sanitizePlainText(rawOffice?.id || '', { max: 80 }),
    name: redactPrivateAndStaffDetails(rawOffice?.name || 'Government Office'),
    department: redactPrivateAndStaffDetails(rawOffice?.department || ''),
    jurisdiction: redactPrivateAndStaffDetails(rawOffice?.jurisdiction || ''),
    scenarioTag: sanitizePlainText(rawOffice?.scenarioTag || '', { max: 60 }),
    officeHours: redactPrivateAndStaffDetails(rawOffice?.officeHours || 'Confirm office hours locally'),
    appointmentMode: rawOffice?.appointmentMode || 'unknown',
    appointmentSummary: redactPrivateAndStaffDetails(rawOffice?.appointmentSummary || ''),
    officialChannel: {
      deskTitle: redactPrivateAndStaffDetails(
        rawOffice?.officialChannel?.deskTitle || 'Citizen Facilitation & Accessibility Helpdesk',
      ),
      helpline: sanitizePlainText(rawOffice?.officialChannel?.helpline || '', { max: 30 }),
      portalUrl,
      grievanceUrl,
    },
    source: {
      authority: redactPrivateAndStaffDetails(rawOffice?.source?.authority || 'Not verified'),
      label: redactPrivateAndStaffDetails(rawOffice?.source?.label || 'Unverified facility record'),
      url: sourceUrl,
    },
    verificationDate: isValidIsoDate(rawOffice?.verificationDate)
      ? rawOffice.verificationDate
      : null,
    freshness,
    photoSubmissionNotice: redactPrivateAndStaffDetails(
      rawOffice?.photoSubmissionNotice || '',
    ),
    correctionWorkflow: {
      status: sanitizePlainText(
        rawOffice?.correctionWorkflow?.status || 'pending_official_verification',
        { max: 60 },
      ),
      channel: redactPrivateAndStaffDetails(
        rawOffice?.correctionWorkflow?.channel || 'Official Office Helpdesk / CPGRAMS',
      ),
      slaNote: redactPrivateAndStaffDetails(rawOffice?.correctionWorkflow?.slaNote || ''),
      history: workflowHistory,
    },
    featuresList,
    featuresByKey,
    counts,
    hasPhotoOnlyFeature,
    hasTemporaryLiftOutage,
    isAppointmentOnly,
  };
}

export function getCatalogOffices(referenceDate = todayIsoDate(), rawRecords = GOVERNMENT_OFFICE_RECORDS) {
  return rawRecords.map((record) => normalizeOfficeRecord(record, referenceDate));
}

export function filterOfficeRecords(
  offices,
  { query = '', requiredFeatureKey = 'all', scenarioFilter = 'all', hideUnverified = false } = {},
) {
  const q = String(query || '').trim().toLowerCase();
  return offices.filter((office) => {
    if (hideUnverified && !office.verificationDate) return false;
    if (scenarioFilter !== 'all' && office.scenarioTag !== scenarioFilter) return false;
    if (requiredFeatureKey !== 'all') {
      const feature = office.featuresByKey[requiredFeatureKey];
      // Unknown or temporarily out-of-service features never pass a verified-need filter.
      if (!feature || feature.status !== FEATURE_STATUS.VERIFIED_AVAILABLE) {
        return false;
      }
    }
    if (q) {
      const haystack = `${office.name} ${office.department} ${office.jurisdiction} ${office.appointmentSummary}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

/**
 * Evaluates a user's selected accommodation needs against a facility record
 * without requiring or storing any medical diagnosis.
 */
export function generateVisitChecklist({
  office,
  selectedNeedIds = [],
  preferredLanguage = 'English',
  visitDate = '',
  checkedIds = [],
  plainLanguage = false,
} = {}) {
  if (!office) {
    return { items: [], readinessAlerts: [], stats: { total: 0, completed: 0, percent: 0 } };
  }

  const selectedSet = new Set(Array.isArray(selectedNeedIds) ? selectedNeedIds : []);
  const checkedSet = new Set(Array.isArray(checkedIds) ? checkedIds : []);
  const items = [];
  const readinessAlerts = [];

  const addItem = (item) => {
    items.push({
      ...item,
      checked: checkedSet.has(item.id),
    });
  };

  // Global office readiness warnings
  if (office.hasTemporaryLiftOutage) {
    const lift = office.featuresByKey.lifts;
    const toiletUnavailable =
      office.featuresByKey.accessibleToilets?.status === FEATURE_STATUS.VERIFIED_UNAVAILABLE;
    const message = plainLanguage
      ? `Lift is out of service (notice ${lift.outageNoticeDate || 'active'}). Ask for a ground-floor counter before you go.`
      : `Temporary lift outage posted (${lift.outageNoticeDate || 'active notice'}). ${lift.fallbackPlan || 'Request ground-floor counter service in advance.'}`;
    readinessAlerts.push({
      id: 'alert-lift-outage',
      tone: 'outage',
      title: plainLanguage ? 'Lift out of service' : 'Temporary lift outage alert',
      detail: toiletUnavailable
        ? `${message} Accessible toilet on upper floor is also unreachable during this outage.`
        : message,
    });
    addItem({
      id: 'check-lift-outage-fallback',
      title: plainLanguage
        ? 'Ask for ground-floor service while the lift is broken'
        : 'Confirm ground-floor counter transfer due to temporary lift outage',
      detail: lift.fallbackPlan || 'Confirm that your work can be completed on the ground floor.',
      priority: 'urgent',
      obligationTier: OBLIGATION_TIERS.LEGALLY_REQUIRED,
      status: FEATURE_STATUS.TEMPORARILY_OUT_OF_SERVICE,
    });
  }

  if (office.isAppointmentOnly) {
    readinessAlerts.push({
      id: 'alert-appointment-only',
      tone: 'info',
      title: plainLanguage ? 'You must book a slot first' : 'Appointment-only counter rules apply',
      detail: office.appointmentSummary,
    });
    addItem({
      id: 'check-appointment-slot',
      title: plainLanguage
        ? 'Book an appointment slot and check if a helper can come with you'
        : 'Verify advance appointment slot and companion/helper entry clearance',
      detail: office.featuresByKey.appointmentProcedures?.detail || office.appointmentSummary,
      priority: 'high',
      obligationTier: OBLIGATION_TIERS.LEGALLY_REQUIRED,
      status: office.featuresByKey.appointmentProcedures?.status || FEATURE_STATUS.UNKNOWN,
    });
  }

  if (office.hasPhotoOnlyFeature || office.photoSubmissionNotice) {
    readinessAlerts.push({
      id: 'alert-photo-non-inference',
      tone: 'unknown',
      title: plainLanguage ? 'Do not trust photos alone' : 'Photos do not confirm accessibility',
      detail:
        office.photoSubmissionNotice ||
        'One or more features only have photograph submissions and remain marked unknown until inspected.',
    });
  }

  if (office.freshness?.isStale) {
    readinessAlerts.push({
      id: 'alert-stale-record',
      tone: 'warn',
      title: plainLanguage ? 'Old or unchecked office details' : 'Verification record requires re-confirmation',
      detail: `${office.freshness.label}. Contact ${office.officialChannel.deskTitle} before travelling.`,
    });
  }

  // Per-selected-need checklist entries
  for (const need of ACCOMMODATION_NEED_OPTIONS) {
    if (!selectedSet.has(need.id)) continue;
    const feature = office.featuresByKey[need.featureKey];
    const status = feature?.status || FEATURE_STATUS.UNKNOWN;
    const tier = feature?.obligationTier || need.obligationTier;

    let priority = 'normal';
    let actionDetail;

    if (need.id === 'spoken_language_assistance') {
      const langs = feature?.spokenLanguages || [];
      const langMatched =
        langs.length > 0 &&
        langs.some((l) => l.toLowerCase() === String(preferredLanguage || '').trim().toLowerCase());
      if (langs.length === 0 || status === FEATURE_STATUS.UNKNOWN) {
        priority = 'high';
        actionDetail = plainLanguage
          ? `We do not know if ${preferredLanguage} help is at the desk. Ask before visiting.`
          : `Spoken-language coverage for ${preferredLanguage} is unverified. Confirm with the desk before travel.`;
      } else if (!langMatched) {
        priority = 'high';
        actionDetail = plainLanguage
          ? `Verified languages here are ${langs.join(', ')}. Ask if someone can help in ${preferredLanguage}.`
          : `Verified desk languages: ${langs.join(', ')}. Request ${preferredLanguage} assistance in advance.`;
      } else {
        actionDetail = plainLanguage
          ? `${preferredLanguage} helpdesk is listed (${langs.join(', ')}). Confirm counter timing.`
          : `${preferredLanguage} helpdesk coverage is listed in verified records (${langs.join(', ')}).`;
      }
    } else if (need.id === 'sign_language_interpreter') {
      const islStatus = feature?.signLanguageStatus || FEATURE_STATUS.UNKNOWN;
      if (islStatus !== FEATURE_STATUS.VERIFIED_AVAILABLE) {
        priority = 'high';
        actionDetail = plainLanguage
          ? 'Sign-language interpreter is not confirmed. Send the request message ahead or ask for written help.'
          : 'Sign-language interpretation is unverified or scheduled only on notice. Request in advance or confirm written communication support.';
      } else {
        actionDetail = feature.detail;
      }
    } else if (status === FEATURE_STATUS.TEMPORARILY_OUT_OF_SERVICE) {
      priority = 'urgent';
      actionDetail = plainLanguage
        ? `Out of service right now: ${feature.detail}`
        : `Temporary outage: ${feature.detail}`;
    } else if (status === FEATURE_STATUS.VERIFIED_UNAVAILABLE) {
      priority = 'urgent';
      actionDetail = plainLanguage
        ? `Not available here: ${feature.detail} Ask for another way to use the counter.`
        : `Verified unavailable: ${feature.detail} Request a reasonable alternative accommodation.`;
    } else if (status === FEATURE_STATUS.UNKNOWN) {
      priority = 'high';
      actionDetail = feature?.photoInferenceBlocked
        ? plainLanguage
          ? 'Only a photo was shared — not proof of access. Call the office to check.'
          : 'Photograph-only report cannot verify access. Confirm directly with the office.'
        : plainLanguage
          ? 'Not checked yet. Ask the office before travelling.'
          : 'Feature status is unknown / unverified. Confirm with the official helpdesk before travel.';
    } else {
      actionDetail = feature.detail;
    }

    addItem({
      id: `need-${need.id}`,
      title: plainLanguage ? need.plainLabel : need.label,
      detail: actionDetail,
      priority,
      obligationTier: tier,
      obligationLabel: OBLIGATION_TIER_META[tier].label,
      obligationPlainLabel: OBLIGATION_TIER_META[tier].plainLabel,
      status,
    });
  }

  // Standard baseline visit readiness step when visit date is set or needs selected
  if (visitDate || items.length > 0) {
    addItem({
      id: 'check-official-channel-confirmation',
      title: plainLanguage
        ? 'Save your written reply or reference number from the office'
        : 'Retain written acknowledgement or helpdesk call reference before travel',
      detail: office.officialChannel.helpline
        ? `Official desk: ${office.officialChannel.deskTitle} (Helpline ${office.officialChannel.helpline}).`
        : `Official desk: ${office.officialChannel.deskTitle}.`,
      priority: 'normal',
      obligationTier: OBLIGATION_TIERS.LEGALLY_REQUIRED,
      status: FEATURE_STATUS.VERIFIED_AVAILABLE,
    });
  }

  const completed = items.filter((item) => item.checked).length;
  const total = items.length;
  const percent = total ? Math.round((completed / total) * 100) : 0;

  return {
    items,
    readinessAlerts,
    stats: { total, completed, percent },
  };
}

/**
 * Generates a neutral, non-accusatory, diagnosis-free advance request message
 * addressed strictly to the generic official office helpdesk.
 */
export function buildNeutralAdvanceRequestMessage({
  office,
  selectedNeedIds = [],
  preferredLanguage = 'English',
  preferredReplyFormat = 'Written email or large-print reply',
  visitDate = '',
  appointmentWindow = '',
  practicalNote = '',
  plainLanguage = false,
} = {}) {
  const targetOfficeName = office?.name || 'Government Public Facilitation Office';
  const deskTitle = office?.officialChannel?.deskTitle || 'Citizen Facilitation & Accessibility Helpdesk';

  const selectedNeeds = ACCOMMODATION_NEED_OPTIONS.filter((n) =>
    selectedNeedIds.includes(n.id),
  );
  const legallyRequiredRequests = selectedNeeds.filter(
    (n) => n.obligationTier === OBLIGATION_TIERS.LEGALLY_REQUIRED,
  );
  const voluntaryAmenityChecks = selectedNeeds.filter(
    (n) => n.obligationTier === OBLIGATION_TIERS.VOLUNTARILY_REPORTED,
  );

  const rawNoteRisk = inspectPrivacyAndDiagnosisRisks(practicalNote);
  const safeLanguage = redactPrivateAndStaffDetails(preferredLanguage || 'English');
  const safeReplyFormat = redactPrivateAndStaffDetails(
    preferredReplyFormat || 'Written email or large-print reply',
  );
  const safeWindow = redactPrivateAndStaffDetails(appointmentWindow || '');
  const safePracticalNote = redactPrivateAndStaffDetails(practicalNote || '');

  const safeDate = isValidIsoDate(visitDate) ? visitDate : '[Planned visit date]';

  const lines = [];
  const subject = plainLanguage
    ? `Advance visit help request - ${targetOfficeName} (${safeDate})`
    : `Advance Accessibility & Visit Accommodation Request — ${targetOfficeName} (${safeDate})`;

  lines.push(`To: ${deskTitle}, ${targetOfficeName}`);
  lines.push(`Subject: ${subject}`);
  if (office?.isAppointmentOnly) {
    lines.push(
      `Appointment / Slot Window: ${safeWindow || '[Enter booking/ARN reference without personal ID numbers]'}`,
    );
  } else if (safeWindow) {
    lines.push(`Planned Time Window: ${safeWindow}`);
  }
  lines.push(`Planned Visit Date: ${safeDate}`);
  lines.push('');

  if (plainLanguage) {
    lines.push('Hello,');
    lines.push(
      `I plan to visit ${targetOfficeName} on ${safeDate}. Please help confirm the items below before I travel.`,
    );
    lines.push('I do not need to share a medical diagnosis to ask for practical access support.');
  } else {
    lines.push('Dear Facilitation & Accessibility Desk,');
    lines.push(
      `I am planning a public-service visit to ${targetOfficeName} on ${safeDate} and am writing in advance to request practical access arrangements through your official channel.`,
    );
    lines.push(
      'Note: No medical diagnosis, disability certificate, or sensitive personal ID is enclosed; this request describes visit barriers and practical adjustments only.',
    );
  }

  lines.push('');
  lines.push(
    plainLanguage
      ? 'Access arrangements requested (under disability access rules):'
      : '1. Requested Reasonable Accommodations & Mandatory Access Checks:',
  );

  if (legallyRequiredRequests.length === 0) {
    lines.push(
      plainLanguage
        ? '- Please confirm how to enter step-free and reach the right counter.'
        : '- Please confirm step-free entrance access, counter floor location, and any current lift or facility notices.',
    );
  } else {
    for (const req of legallyRequiredRequests) {
      if (req.id === 'spoken_language_assistance') {
        lines.push(`- ${req.requestPhrase} (${safeLanguage})`);
      } else {
        lines.push(`- ${req.requestPhrase}`);
      }
    }
  }

  if (office?.hasTemporaryLiftOutage) {
    lines.push(
      plainLanguage
        ? '- Your notice says the lift is out of service. Please confirm a ground-floor counter for my work.'
        : '- Because a temporary lift outage is noted for this building, please confirm ground-floor counter service and accessible washroom availability during the visit.',
    );
  }

  if (voluntaryAmenityChecks.length > 0) {
    lines.push('');
    lines.push(
      plainLanguage
        ? 'Extra comfort checks (if available at the office):'
        : '2. Voluntary Visitor Amenity Checks (helpful if available):',
    );
    for (const item of voluntaryAmenityChecks) {
      lines.push(`- ${item.requestPhrase}`);
    }
  }

  if (safePracticalNote) {
    lines.push('');
    lines.push(
      plainLanguage ? `Practical visit note: ${safePracticalNote}` : `Practical Visit Context: ${safePracticalNote}`,
    );
  }

  lines.push('');
  lines.push(
    plainLanguage
      ? `Please reply using: ${safeReplyFormat}. If something is not working or unavailable, please let me know what alternative desk or slot can be arranged.`
      : `Please reply in writing (preferred format: ${safeReplyFormat}) confirming which arrangements are available or what alternative desk/slot can be provided.`,
  );
  lines.push(
    plainLanguage
      ? 'Thank you. Sent by: [Your first name or initials only if you choose]'
      : 'Thank you. Sender reference: [Visitor initials or appointment reference if already issued]',
  );

  return {
    subject,
    message: lines.join('\n'),
    privacyAudit: rawNoteRisk,
    includedLegallyRequiredCount: legallyRequiredRequests.length,
    includedVoluntaryCount: voluntaryAmenityChecks.length,
    diagnosisRequired: false,
  };
}

/**
 * Records user feedback about outdated, inaccurate, or broken facility features
 * without exposing staff/visitor details or auto-verifying unverified/photo claims.
 */
export function submitFacilityCorrection({
  office,
  featureKey,
  reasonId,
  evidenceBasis,
  observationNote,
  officialNoticeUrl = '',
  submittedDate = todayIsoDate(),
} = {}) {
  if (!office?.id) {
    return { ok: false, error: 'Select a valid government office record first.' };
  }

  const featureDef = FACILITY_FEATURE_CATALOG.find((f) => f.key === featureKey);
  if (!featureDef) {
    return { ok: false, error: 'Choose the facility feature that needs correction.' };
  }

  const reasonDef = CORRECTION_REASONS.find((r) => r.id === reasonId);
  if (!reasonDef) {
    return { ok: false, error: 'Choose a reason for the facility correction.' };
  }

  const basisDef = EVIDENCE_BASIS_OPTIONS.find((b) => b.id === evidenceBasis);
  if (!basisDef) {
    return { ok: false, error: 'Choose how this facility update was observed.' };
  }

  const cleanNote = sanitizePlainText(observationNote, { max: 500, multiline: true });
  if (cleanNote.length < 10) {
    return {
      ok: false,
      error: 'Enter at least 10 characters describing the infrastructure or procedure change.',
    };
  }

  const risks = inspectPrivacyAndDiagnosisRisks(cleanNote);
  if (risks.hasSensitivePii || risks.hasDiagnosisOrMedicalDetail || risks.hasIndividualPersonDetail) {
    return {
      ok: false,
      error: risks.warnings.join(' '),
      risks,
    };
  }

  let safeNoticeUrl = '';
  if (officialNoticeUrl && String(officialNoticeUrl).trim()) {
    safeNoticeUrl = sanitizeOfficialSourceUrl(officialNoticeUrl);
    if (!safeNoticeUrl) {
      return {
        ok: false,
        error: 'Official notice URL must be a valid http:// or https:// link without credentials.',
      };
    }
  } else if (evidenceBasis === 'official_notice_cited') {
    return {
      ok: false,
      error: 'Provide the official HTTPS portal or notice URL when citing an official notice.',
    };
  }

  const isPhotoOnly = evidenceBasis === 'photograph_only';
  const initialStatus = isPhotoOnly
    ? CORRECTION_STATUS.PENDING_OFFICIAL_VERIFICATION
    : CORRECTION_STATUS.SUBMITTED;
  const dateStamp = isValidIsoDate(submittedDate) ? submittedDate : todayIsoDate();

  const correctionRecord = {
    id: `corr-${office.id}-${featureKey}-${Date.now().toString(36)}`,
    officeId: office.id,
    officeName: office.name,
    featureKey,
    featureLabel: featureDef.label,
    reasonId: reasonDef.id,
    reasonLabel: reasonDef.label,
    evidenceBasis: basisDef.id,
    evidenceBasisLabel: basisDef.label,
    observationNote: cleanNote,
    officialNoticeUrl: safeNoticeUrl,
    photoInferenceBlocked: isPhotoOnly,
    // Safeguard: feedback NEVER marks a feature verified automatically.
    appliedFeatureStatus: FEATURE_STATUS.UNKNOWN,
    workflowStatus: initialStatus,
    submittedDate: dateStamp,
    auditTrail: [
      {
        date: dateStamp,
        status: initialStatus,
        note: isPhotoOnly
          ? 'Submitted with photograph-only reference. Accessibility cannot be inferred from photos; queued for on-site verification.'
          : 'Feedback logged for official source review; public facility record unchanged pending confirmation.',
      },
    ],
  };

  return { ok: true, correction: correctionRecord };
}

/**
 * Advances a facility correction workflow record along allowed transitions only.
 */
export function transitionCorrectionWorkflow(
  correction,
  { nextStatus, reviewerNote = '', verifiedSourceUrl = '', updatedDate = todayIsoDate() } = {},
) {
  if (!correction || !correction.workflowStatus) {
    return { ok: false, error: 'Invalid correction record.' };
  }
  const allowed = ALLOWED_CORRECTION_TRANSITIONS[correction.workflowStatus] || [];
  if (!allowed.includes(nextStatus)) {
    return {
      ok: false,
      error: `Cannot move correction from "${correction.workflowStatus}" to "${nextStatus}".`,
    };
  }

  const cleanReviewerNote = sanitizePlainText(reviewerNote, { max: 300 });
  const risks = inspectPrivacyAndDiagnosisRisks(cleanReviewerNote);
  if (risks.hasSensitivePii || risks.hasDiagnosisOrMedicalDetail || risks.hasIndividualPersonDetail) {
    return { ok: false, error: risks.warnings.join(' ') };
  }

  let safeVerifiedUrl = sanitizeOfficialSourceUrl(verifiedSourceUrl);
  if (nextStatus === CORRECTION_STATUS.VERIFIED_SOURCE_UPDATED && !safeVerifiedUrl) {
    return {
      ok: false,
      error: 'Updating a verified facility record requires a valid official HTTPS source URL.',
    };
  }

  const dateStamp = isValidIsoDate(updatedDate) ? updatedDate : todayIsoDate();
  const nextRecord = {
    ...correction,
    workflowStatus: nextStatus,
    verifiedSourceUrl: safeVerifiedUrl || correction.officialNoticeUrl || '',
    auditTrail: [
      ...(correction.auditTrail || []),
      {
        date: dateStamp,
        status: nextStatus,
        note:
          cleanReviewerNote ||
          `Workflow updated to ${nextStatus} without exposing personal staff or visitor details.`,
      },
    ],
  };

  return { ok: true, correction: nextRecord };
}

export function buildRedactedVisitPack({
  office,
  checklist,
  requestDraft,
  corrections = [],
} = {}) {
  const lines = [
    'GOVERNMENT OFFICE ACCESSIBILITY & VISIT READINESS SUMMARY',
    '==========================================================',
    `Office: ${office?.name || 'Not selected'}`,
    `Jurisdiction: ${office?.jurisdiction || 'Not verified'}`,
    `Source: ${office?.source?.label || 'Unverified'} (${office?.source?.url || 'No URL'})`,
    `Verification Date: ${office?.verificationDate || 'Unverified / undated'}`,
    `Freshness: ${office?.freshness?.label || 'Unverified'}`,
    'Medical diagnosis stored or required: No',
    '',
    'CHECKLIST ITEMS',
    ...(checklist?.items?.length
      ? checklist.items.map(
          (item) =>
            `${item.checked ? '[x]' : '[ ]'} [${item.obligationLabel}] ${item.title} — ${item.detail}`,
        )
      : ['- No checklist items selected']),
    '',
    'NEUTRAL ADVANCE REQUEST MESSAGE',
    requestDraft?.message || 'No advance message generated.',
    '',
    'FACILITY FEEDBACK / CORRECTION QUEUE (REDACTED)',
    ...(corrections.length
      ? corrections.map(
          (c) =>
            `- ${c.submittedDate} | ${c.featureLabel} | ${c.workflowStatus} | ${redactPrivateAndStaffDetails(c.observationNote)}`,
        )
      : ['- No local facility corrections logged.']),
    '',
    `Legal Baseline References: ${LEGAL_BASELINE_SOURCES.map((s) => `${s.label} (${s.url})`).join('; ')}`,
  ];

  return lines.join('\n');
}
