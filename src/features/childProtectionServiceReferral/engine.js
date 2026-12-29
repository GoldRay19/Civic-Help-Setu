/**
 * @file engine.js
 * @description Pure domain engine for Child Protection Service Referral and Case-Safe
 * Follow-Up Directory (Issues #6859 & #6879): freshness evaluation, jurisdiction
 * variation resolution, checklist/source filtering, input validation, redacted
 * session-only packet generation, public-safe preview sanitization, and issue reporting.
 */

import {
  AUTHORITIES_MATRIX,
  BASELINE_ISSUE_ID,
  CHECKLIST_GROUPS,
  CONFLICT_AND_GAP_NOTICES,
  DEFAULT_REFERENCE_DATE,
  EXPIRE_AFTER_DAYS,
  FEATURE_TITLE,
  FRESHNESS_STATUSES,
  ISSUE_ID,
  JURISDICTION_PROFILES,
  LOCAL_BODY_SETTINGS,
  PROCESS_STAGES,
  REFERRAL_CATEGORIES,
  SOURCE_CATALOG,
  SOURCE_MAP,
  STALE_AFTER_DAYS,
} from './catalog.js';
import {
  detectSensitiveData,
  redactSensitiveText,
  safeOfficialHttpsUrl,
  sanitizePublicRecord,
  validateMaskedReference,
} from './privacy.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function parseIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return null;
  const [y, m, d] = value.trim().split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    Number.isNaN(dt.getTime()) ||
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return dt;
}

export function daysBetween(fromIso, toIso) {
  const from = parseIsoDate(fromIso);
  const to = parseIsoDate(toIso);
  if (!from || !to) return null;
  return Math.floor((to.getTime() - from.getTime()) / 86400000);
}

/**
 * Evaluates a source's effective freshness status relative to `referenceDate`.
 * Non-active editorial flags (conflicting, incomplete, unavailable, unverified,
 * superseded) remain visible; active entries automatically degrade to `stale`
 * after 180 days and `expired` after 365 days.
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source) {
    return {
      status: 'unavailable',
      meta: FRESHNESS_STATUSES.unavailable,
      ageDays: null,
      safeUrl: null,
      safeReplacementUrl: null,
      degradedByAge: false,
    };
  }

  const baseStatus = FRESHNESS_STATUSES[source.freshnessStatus] ? source.freshnessStatus : 'unverified';
  const ageDays = daysBetween(source.lastVerified, referenceDate);
  let effectiveStatus = baseStatus;
  let degradedByAge = false;

  if (baseStatus === 'active' && ageDays !== null) {
    if (ageDays > EXPIRE_AFTER_DAYS) {
      effectiveStatus = 'expired';
      degradedByAge = true;
    } else if (ageDays > STALE_AFTER_DAYS) {
      effectiveStatus = 'stale';
      degradedByAge = true;
    }
  } else if (baseStatus === 'stale' && ageDays !== null && ageDays > EXPIRE_AFTER_DAYS) {
    effectiveStatus = 'expired';
    degradedByAge = true;
  }

  return {
    status: effectiveStatus,
    meta: FRESHNESS_STATUSES[effectiveStatus] || FRESHNESS_STATUSES.unverified,
    ageDays,
    safeUrl: safeOfficialHttpsUrl(source.url),
    safeReplacementUrl: safeOfficialHttpsUrl(source.replacementUrl),
    degradedByAge,
  };
}

export function getEnrichedSources(referenceDate = DEFAULT_REFERENCE_DATE) {
  return SOURCE_CATALOG.map((source) => ({
    ...source,
    freshness: evaluateSourceFreshness(source, referenceDate),
  }));
}

export function filterSources(sources, { query = '', status = 'all', level = 'all' } = {}) {
  const q = String(query || '').trim().toLowerCase();
  return sources.filter((source) => {
    const effectiveStatus = source.freshness ? source.freshness.status : source.freshnessStatus;
    if (status !== 'all' && effectiveStatus !== status) return false;
    if (level !== 'all' && source.level !== level) return false;
    if (!q) return true;
    const haystack = [
      source.name,
      source.issuingAuthority,
      source.applicableGeography,
      source.ruleVersion,
      source.summary,
      source.gapNote || '',
      effectiveStatus,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

export function filterStatuses(statuses, query = '') {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return statuses;
  return statuses.filter((entry) =>
    `${entry.label} ${entry.meaning} ${entry.nextSafeAction}`.toLowerCase().includes(q),
  );
}

export function filterChecklistGroups(groups, { query = '', level = 'All' } = {}) {
  const q = String(query || '').trim().toLowerCase();
  return groups
    .filter((group) => level === 'All' || group.level === level || group.level === 'All')
    .map((group) => ({
      ...group,
      items: q
        ? group.items.filter((item) =>
            `${group.heading} ${item.text}`.toLowerCase().includes(q),
          )
        : group.items,
    }))
    .filter((group) => group.items.length > 0);
}

export function computeChecklistProgress(groups, checkedMap = {}) {
  let total = 0;
  let completed = 0;
  groups.forEach((group) => {
    group.items.forEach((item) => {
      total += 1;
      if (checkedMap[item.id]) completed += 1;
    });
  });
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
  return { total, completed, percent };
}

/**
 * Resolves central, state/UT, district, and local-body guidance along with
 * evaluated source freshness and contextual conflict/gap alerts.
 */
export function resolveJurisdictionRouting({
  profileId = 'mh-state',
  localBodySettingId = 'urban-municipal',
  categoryId = 'care-protection',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const profile =
    JURISDICTION_PROFILES.find((item) => item.id === profileId) ||
    JURISDICTION_PROFILES.find((item) => item.id === 'other-unverified');
  const localSetting =
    LOCAL_BODY_SETTINGS.find((item) => item.id === localBodySettingId) ||
    LOCAL_BODY_SETTINGS.find((item) => item.id === 'unsure');
  const category =
    REFERRAL_CATEGORIES.find((item) => item.id === categoryId) ||
    REFERRAL_CATEGORIES.find((item) => item.id === 'care-protection');

  const sourceIdSet = new Set([
    ...(profile?.sourceIds || []),
    ...(localSetting?.extraSourceIds || []),
    ...(category?.sourceIds || []),
  ]);

  const sources = Array.from(sourceIdSet)
    .map((id) => SOURCE_MAP[id])
    .filter(Boolean)
    .map((source) => ({
      ...source,
      freshness: evaluateSourceFreshness(source, referenceDate),
    }));

  const alerts = [];
  if (category.isEmergency) {
    alerts.push({
      id: 'emergency-first',
      severity: 'alert',
      title: 'Immediate Safety Priority: Contact 112 or 1098 First',
      body: 'Civic Help Setu is not an emergency dispatch system. If a child is in immediate danger, call 112 now, or 1098 for child care and protection distress. Verify local routing on official portals.',
    });
  }
  if (profile.verificationStatus === 'incomplete') {
    alerts.push({
      id: 'state-portal-incomplete',
      severity: 'warn',
      title: `Incomplete Official Link Notice (${profile.stateName})`,
      body: 'This State WCD portal lacks a directly confirmed HTTPS URL in our current catalog. Insecure HTTP links are intentionally withheld; verify via Mission Vatsalya or your district administration website.',
    });
  }
  if (profile.verificationStatus === 'unverified') {
    alerts.push({
      id: 'state-portal-unverified',
      severity: 'warn',
      title: `Unverified Reference Notice (${profile.stateName})`,
      body: 'At least one state portal reference linked here is marked unverified. Confirm availability directly before relying on it for case follow-up.',
    });
  }
  if (profile.verificationStatus === 'unavailable') {
    alerts.push({
      id: 'state-rules-not-preloaded',
      severity: 'warn',
      title: 'Rules Not Pre-Loaded for This Jurisdiction',
      body: 'No State/UT-specific bench schedules, local forms, or phone numbers are assumed here. Verify directly through official State WCD and district portals.',
    });
  }
  if (category.triggersConflictId) {
    const conflict = CONFLICT_AND_GAP_NOTICES.find((item) => item.id === 'jj-2021-dm-conflict');
    if (conflict) alerts.push(conflict);
  }
  if (category.id === 'online-exploitation' || category.id === 'institutional-safeguarding' || localSetting.id === 'school-institution') {
    const boundary = CONFLICT_AND_GAP_NOTICES.find((item) => item.id === 'mandatory-reporting-boundary');
    if (boundary) alerts.push(boundary);
  }
  const transition = CONFLICT_AND_GAP_NOTICES.find((item) => item.id === 'childline-transition');
  if (transition) alerts.push(transition);

  const expiredOrStaleSources = sources.filter(
    (s) => s.freshness.status === 'stale' || s.freshness.status === 'expired',
  );
  if (expiredOrStaleSources.length > 0) {
    alerts.push({
      id: 'freshness-review-needed',
      severity: 'warn',
      title: `${expiredOrStaleSources.length} Referenced Source${expiredOrStaleSources.length === 1 ? '' : 's'} Stale or Expired`,
      body: 'Re-verify listed URLs, helpline routing, and rules directly on the issuing authority portal before acting.',
    });
  }

  return {
    profile,
    localSetting,
    category,
    authorities: AUTHORITIES_MATRIX,
    sources,
    alerts,
    disclaimer:
      'Information and navigation aid only — not a government service, legal determination, emergency dispatch system, mandatory-reporting ruling, or guarantee of outcome.',
  };
}

/**
 * Validates workflow inputs with explicit field-level errors and non-blocking
 * privacy warnings when sensitive patterns are detected inside optional notes.
 */
export function validateWorkflowInputs(values = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const fieldErrors = {};
  const privacyWarnings = [];

  if (!values.profileId || !JURISDICTION_PROFILES.some((p) => p.id === values.profileId)) {
    fieldErrors.profileId = 'Select a State / UT / Central jurisdiction profile (or "Other / Not Pre-Loaded").';
  }
  if (!values.localBodySettingId || !LOCAL_BODY_SETTINGS.some((s) => s.id === values.localBodySettingId)) {
    fieldErrors.localBodySettingId = 'Select a local-body setting (or "Unsure / Jurisdiction Unclear").';
  }
  if (!values.categoryId || !REFERRAL_CATEGORIES.some((c) => c.id === values.categoryId)) {
    fieldErrors.categoryId = 'Select the closest referral situation.';
  }
  if (!values.stageId || !PROCESS_STAGES.some((st) => st.id === values.stageId)) {
    fieldErrors.stageId = 'Select the current referral or follow-up stage.';
  }

  const refCheck = validateMaskedReference(values.maskedReference);
  if (!refCheck.valid) {
    fieldErrors.maskedReference = refCheck.error;
  }

  if (values.lastContactDate && String(values.lastContactDate).trim()) {
    const dt = parseIsoDate(values.lastContactDate);
    if (!dt) {
      fieldErrors.lastContactDate = 'Enter a valid date in YYYY-MM-DD format, or leave blank.';
    } else {
      const diff = daysBetween(values.lastContactDate, referenceDate);
      if (diff !== null && diff < 0) {
        fieldErrors.lastContactDate = 'Date cannot be in the future relative to the reference date.';
      }
    }
  }

  if (values.localDistrictNote && String(values.localDistrictNote).trim()) {
    const check = detectSensitiveData(values.localDistrictNote);
    if (check.hasSensitive) {
      privacyWarnings.push({
        field: 'localDistrictNote',
        types: check.types,
        message: `Sensitive or identifying pattern detected (${check.types.join(', ')}) in District / Locality label. It will be redacted in exports and excluded from public views.`,
      });
    }
  }

  if (values.nonIdentifyingSummary && String(values.nonIdentifyingSummary).trim()) {
    const check = detectSensitiveData(values.nonIdentifyingSummary);
    if (check.hasSensitive) {
      privacyWarnings.push({
        field: 'nonIdentifyingSummary',
        types: check.types,
        message: `Sensitive or child-identifying pattern detected (${check.types.join(', ')}) in Follow-Up Note. Remove personal details (JJ Act Sec 74) — patterns are automatically redacted in packets.`,
      });
    }
  }

  return {
    isValid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
    privacyWarnings,
  };
}

/**
 * Generates a session-only, redacted, printable personal follow-up packet.
 */
export function buildPreparationPacket(
  values = {},
  checkedMap = {},
  routing = null,
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  const resolved =
    routing ||
    resolveJurisdictionRouting({
      profileId: values.profileId,
      localBodySettingId: values.localBodySettingId,
      categoryId: values.categoryId,
      referenceDate,
    });
  const stage =
    PROCESS_STAGES.find((st) => st.id === values.stageId) || PROCESS_STAGES[0];
  const progress = computeChecklistProgress(CHECKLIST_GROUPS, checkedMap);
  const safeDistrict = redactSensitiveText(String(values.localDistrictNote || '').trim()) || 'Not provided';
  const safeRef = validateMaskedReference(values.maskedReference);
  const safeRefLabel = safeRef.valid && safeRef.value ? safeRef.value : 'Not provided (or withheld pending cleanup)';
  const safeDate = parseIsoDate(values.lastContactDate) ? String(values.lastContactDate).trim() : 'Not provided';
  const safeSummary =
    redactSensitiveText(String(values.nonIdentifyingSummary || '').trim()) ||
    'Not provided (keep child-identifying details strictly outside this packet)';

  const lines = [
    FEATURE_TITLE.toUpperCase(),
    `Issues: #${BASELINE_ISSUE_ID} / #${ISSUE_ID} | Session-only personal organisation packet`,
    `Reference Date: ${referenceDate}`,
    '',
    'EMERGENCY FIRST',
    '- Immediate danger: Call 112 (ERSS) — verify local routing on https://112.gov.in/',
    '- Child care & protection distress: Call 1098 (Mission Vatsalya / integrated WCD control room)',
    '',
    'JURISDICTION & REFERRAL PATHWAY',
    `- State / UT / Central Profile: ${resolved.profile.stateName}`,
    `- Verification Status: ${resolved.profile.verificationStatus.toUpperCase()}`,
    `- Local-Body Setting: ${resolved.localSetting.label}`,
    `- Referral Category: ${resolved.category.label}`,
    `- Official Pathway: ${resolved.category.primaryPath}`,
    `- Current Stage: ${stage.order}. ${stage.title} (${stage.authority})`,
    `- General District / Block (Redacted): ${safeDistrict}`,
    `- Masked Local Reference Label: ${safeRefLabel}`,
    `- Last Contact Date (Optional): ${safeDate}`,
    '',
    'NON-IDENTIFYING FOLLOW-UP NOTE (REDACTED)',
    safeSummary,
    '',
    'AUTHORITY & ESCALATION MATRIX',
    ...resolved.authorities.map((a) => `- [${a.level}] ${a.body}: ${a.role}`),
    '',
    `CHECKLIST PROGRESS (${progress.completed}/${progress.total} completed — ${progress.percent}%)`,
  ];

  CHECKLIST_GROUPS.forEach((group) => {
    lines.push(`[${group.heading}]`);
    group.items.forEach((item) => {
      lines.push(`${checkedMap[item.id] ? '- [x]' : '- [ ]'} ${item.text}`);
    });
  });

  lines.push('', 'OFFICIAL SOURCES & FRESHNESS STATUS');
  resolved.sources.forEach((source) => {
    const urlText = source.freshness.safeUrl || 'No verified HTTPS link stored';
    lines.push(
      `- [${source.freshness.meta.label.toUpperCase()}] ${source.name} | Verified: ${source.lastVerified || 'unknown'} | ${source.ruleVersion} | ${urlText}`,
    );
  });

  if (resolved.alerts.length > 0) {
    lines.push('', 'ACTIVE CONFLICTS, GAPS & CAVEATS');
    resolved.alerts.forEach((alert) => {
      lines.push(`- ${alert.title}: ${alert.body}`);
    });
  }

  lines.push(
    '',
    'PRIVACY & SCOPE NOTICE',
    'JJ Act Section 74 prohibits disclosing the name, photograph, address, school, or identity of a child in need of care and protection or in conflict with law in any public media.',
    resolved.disclaimer,
  );

  return lines.join('\n');
}

/**
 * Produces a strictly sanitized public-safe summary demonstrating that sensitive
 * submission fields (notes, masked refs, district specifics, child identifiers)
 * are completely excluded from public views.
 */
export function buildPublicSafePreview(values = {}, routing = null, checkedMap = {}) {
  const resolved =
    routing ||
    resolveJurisdictionRouting({
      profileId: values.profileId,
      localBodySettingId: values.localBodySettingId,
      categoryId: values.categoryId,
    });
  const stage =
    PROCESS_STAGES.find((st) => st.id === values.stageId) || PROCESS_STAGES[0];
  const progress = computeChecklistProgress(CHECKLIST_GROUPS, checkedMap);

  const rawCandidate = {
    jurisdictionTier: resolved.profile.stateName,
    localBodyCategory: resolved.localSetting.label,
    referralTopic: resolved.category.label,
    processStage: `${stage.order}. ${stage.title}`,
    checklistProgress: `${progress.completed}/${progress.total}`,
    sourceVerificationStatus: resolved.profile.verificationStatus,
    // Intentionally included here solely to prove sanitizePublicRecord strips forbidden keys:
    maskedReference: values.maskedReference,
    localDistrictNote: values.localDistrictNote,
    nonIdentifyingSummary: values.nonIdentifyingSummary,
    summaryNotes: values.summaryNotes,
    childName: values.childName,
    schoolName: values.schoolName,
    homeAddress: values.homeAddress,
  };

  return sanitizePublicRecord(rawCandidate);
}

/**
 * Builds a redacted template for reporting broken, outdated, conflicting, or
 * incorrect official source information via GitHub Issues.
 */
export function buildIssueReportTemplate({
  sourceId = '',
  issueType = 'outdated',
  details = '',
  replacementUrl = '',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const source = SOURCE_MAP[sourceId];
  const safeReplacement = safeOfficialHttpsUrl(replacementUrl);
  const replacementText = replacementUrl.trim()
    ? safeReplacement || '[Withheld — provide an official HTTPS .gov.in/.nic.in URL only]'
    : 'Not provided';
  const redactedDetails =
    redactSensitiveText(String(details || '').trim()) ||
    'Describe which rule, link, contact, or freshness label appears outdated, conflicting, or broken.';

  return [
    `[Source Correction] ${FEATURE_TITLE} (#${ISSUE_ID})`,
    `Date: ${referenceDate}`,
    `Issue Type: ${issueType}`,
    `Affected Source: ${source ? `${source.name} (${source.id})` : 'General directory / jurisdiction gap'}`,
    `Current Recorded Status: ${source ? source.freshnessStatus : 'N/A'}`,
    `Proposed Official Replacement URL: ${replacementText}`,
    '',
    'Redacted Details:',
    redactedDetails,
    '',
    'Safety Check: Confirmed no child names, photos, addresses, schools, phone numbers, Aadhaar/PAN, or case narratives are included.',
  ].join('\n');
}
