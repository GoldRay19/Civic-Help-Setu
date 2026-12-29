/**
 * @file engine.js
 * @description Pure, deterministic routing, freshness evaluation, scheme discovery,
 * redacted brief builder, gap-report validation, and local-admin override engine
 * for the Informal Worker e-Shram Profile Correction and Benefit Discovery hub (#7298).
 */

import {
  AUTHORITY_TIERS,
  ESCALATION_LADDER,
  EVIDENCE_CHECKLIST,
  HUB_META,
  JURISDICTION_PROFILES,
  LINKED_SCHEMES,
  OFFICIAL_SOURCES,
  SERVICE_TRACKS,
  URGENT_HELPLINES,
  WORKER_CATEGORIES,
} from './catalog.js';
import {
  buildSafeCsv,
  detectSensitiveCategories,
  redactForCitizenHub,
  safeOfficialUrl,
} from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  FRESHNESS_THRESHOLDS,
  VALID_GAP_STATUSES,
  VALID_GAP_TYPES,
  isValidIsoDate,
  validateAdminOverrideInput,
  validateFollowUpDraft,
} from './schema.js';

function parseUtcMidnight(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/**
 * Computes signed whole days from `fromIso` to `toIso`.
 * Returns null if either date is not a valid calendar ISO date.
 */
export function daysBetweenIso(fromIso, toIso) {
  if (!isValidIsoDate(fromIso) || !isValidIsoDate(toIso)) return null;
  const diffMs = parseUtcMidnight(toIso) - parseUtcMidnight(fromIso);
  return Math.round(diffMs / 86400000);
}

/**
 * Evaluates a single source record's effective freshness relative to referenceDate.
 * Automatically promotes aged (>90d) and stale (>180d) verified records, and marks
 * records past `expiresOn` as `expired`.
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  const refDate = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;
  const ageDays = daysBetweenIso(source.lastVerifiedDate, refDate);
  const expiredByDate =
    source.expiresOn && isValidIsoDate(source.expiresOn) && source.expiresOn < refDate;

  let effectiveStatus = source.freshnessState;
  const reasons = [];

  if (source.dataKind === 'illustrative_edge_case') {
    reasons.push('Illustrative edge-case record (not an active government notice).');
  }

  if (expiredByDate) {
    effectiveStatus = 'expired';
    reasons.push(`Past expiry date (${source.expiresOn}). Verify whether any replacement notice exists.`);
  } else if (source.freshnessState === 'unavailable') {
    effectiveStatus = 'unavailable';
    reasons.push('Live status integration is not available; check the official portal directly.');
  } else if (source.freshnessState === 'missing') {
    effectiveStatus = 'missing';
    reasons.push('Direct official URL or SLA timeline is not yet indexed — intentionally not guessed.');
  } else if (source.freshnessState === 'conflicting') {
    effectiveStatus = 'conflicting';
    reasons.push('Known divergence between central and State/local requirements; confirm current circular.');
  } else if (source.freshnessState === 'verified' || source.freshnessState === 'aging') {
    if (ageDays !== null && ageDays > FRESHNESS_THRESHOLDS.staleDays) {
      effectiveStatus = 'stale';
      reasons.push(`Last verified ${ageDays} days ago (> ${FRESHNESS_THRESHOLDS.staleDays}-day stale threshold).`);
    } else if (ageDays !== null && ageDays > FRESHNESS_THRESHOLDS.agingDays) {
      effectiveStatus = 'aging';
      reasons.push(`Last verified ${ageDays} days ago (> ${FRESHNESS_THRESHOLDS.agingDays}-day review threshold).`);
    }
  }

  const safeUrl = source.sourceUrl ? safeOfficialUrl(source.sourceUrl) : '';
  const hasUnsafeUrl = Boolean(source.sourceUrl && !safeUrl);
  if (hasUnsafeUrl) {
    reasons.push('Source URL failed HTTPS allowlist validation and is disabled.');
  }

  return {
    ...source,
    ageDays: ageDays === null ? 0 : ageDays,
    isExpired: Boolean(expiredByDate),
    effectiveStatus,
    safeUrl,
    hasUnsafeUrl,
    reasons,
  };
}

/**
 * Merges optional local-admin overrides onto OFFICIAL_SOURCES and evaluates freshness.
 */
export function getEvaluatedSources(adminOverrides = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const safeOverrides = adminOverrides && typeof adminOverrides === 'object' ? adminOverrides : {};
  return OFFICIAL_SOURCES.map((baseSource) => {
    const override = safeOverrides[baseSource.id];
    const merged = override
      ? {
          ...baseSource,
          freshnessState: override.freshnessState || baseSource.freshnessState,
          lastVerifiedDate: override.lastVerifiedDate || baseSource.lastVerifiedDate,
          expiresOn: override.expiresOn === '' ? null : (override.expiresOn ?? baseSource.expiresOn),
          sourceUrl: override.sourceUrl === '' ? null : (override.sourceUrl ?? baseSource.sourceUrl),
          adminNote: redactForCitizenHub(override.reviewerNote || '', { max: 400 }),
          isLocallyOverridden: true,
          overrideUpdatedAt: override.updatedAt || referenceDate,
        }
      : { ...baseSource, isLocallyOverridden: false };
    return evaluateSourceFreshness(merged, referenceDate);
  });
}

/**
 * Computes summary KPIs across evaluated source records.
 */
export function computeSourceKpis(evaluatedSources = []) {
  const counts = {
    total: 0,
    verified: 0,
    aging: 0,
    stale: 0,
    conflicting: 0,
    missing: 0,
    expired: 0,
    unavailable: 0,
    overridden: 0,
  };
  for (const src of evaluatedSources) {
    counts.total += 1;
    if (Object.hasOwn(counts, src.effectiveStatus)) {
      counts[src.effectiveStatus] += 1;
    }
    if (src.isLocallyOverridden) counts.overridden += 1;
  }
  return counts;
}

/**
 * Resolves the jurisdiction-aware 4-tier routing plan, urgent alerts, checklist,
 * and source disclosures for the citizen's selected inputs.
 */
export function resolveCitizenPlan(inputs = {}, evaluatedSources = []) {
  const sources = evaluatedSources.length ? evaluatedSources : getEvaluatedSources();
  const sourceMap = new Map(sources.map((s) => [s.id, s]));

  const track = SERVICE_TRACKS.find((t) => t.id === inputs.trackId) || SERVICE_TRACKS[1];
  const worker =
    WORKER_CATEGORIES.find((w) => w.id === inputs.workerCategoryId) || WORKER_CATEGORIES[0];
  const jurisdiction =
    JURISDICTION_PROFILES.find((j) => j.code === inputs.jurisdictionCode) ||
    JURISDICTION_PROFILES[JURISDICTION_PROFILES.length - 1];

  const hasAadhaarMobileAccess = inputs.hasAadhaarMobileAccess !== false;
  const alreadyHasUan = Boolean(inputs.alreadyHasUan);
  const hasStateBoardCard = Boolean(inputs.hasStateBoardCard);
  const hasExclusionFlag = Boolean(inputs.hasExclusionFlag);
  const suspectedFraudOrFeeDemand = Boolean(inputs.suspectedFraudOrFeeDemand);

  const alerts = [];
  if (suspectedFraudOrFeeDemand) {
    alerts.push({
      id: 'alert_fraud',
      severity: 'critical',
      title: 'Possible Scam, APK Link, OTP Theft, or Illegal Fee Demand',
      detail:
        'Stop immediately. Do NOT share OTPs, PINs, Aadhaar photos, or UPI payments. Report to Cybercrime Helpline 1930 (cybercrime.gov.in). For immediate physical threats, call 112.',
      helplines: URGENT_HELPLINES.filter((h) => h.id === 'cybercrime_helpline' || h.id === 'emergency_112'),
    });
  }
  if (hasExclusionFlag) {
    alerts.push({
      id: 'alert_exclusion',
      severity: 'warning',
      title: 'EPFO / ESIC / Income-Tax Exclusion Flag Branch',
      detail:
        'Active EPFO/ESIC members and income-tax payers are statutorily ineligible for e-Shram. Verify actual status on epfindia.gov.in / esic.gov.in first. Never submit false self-declarations. If a former employer record was closed or misreported, raise an e-Shram GMS ticket (14434).',
      helplines: URGENT_HELPLINES.filter((h) => h.id === 'eshram_helpline'),
    });
  }
  if (!hasAadhaarMobileAccess) {
    alerts.push({
      id: 'alert_no_otp',
      severity: 'warning',
      title: 'No Active Aadhaar-Linked Mobile SIM — Upstream Recovery Required',
      detail:
        'Self-service OTP updates will fail without your Aadhaar-linked mobile. Visit an authorised Aadhaar Seva Kendra (ASK) to link your current mobile, OR visit a verified Common Service Centre (CSC) for biometric/iris-assisted e-Shram updates.',
      helplines: URGENT_HELPLINES.filter((h) => h.id === 'eshram_helpline'),
    });
  }
  if (alreadyHasUan && track.id === 'registration_support') {
    alerts.push({
      id: 'alert_duplicate_uan',
      severity: 'info',
      title: 'Avoid Duplicate e-Shram Registration',
      detail:
        'You indicated an e-Shram UAN may already exist. Every eligible worker holds only one permanent 12-digit UAN — use "Already Registered → Update Profile / Know Your UAN" on register.eshram.gov.in instead of registering again.',
      helplines: [],
    });
  }
  if (hasStateBoardCard) {
    alerts.push({
      id: 'alert_state_board_separate',
      severity: 'info',
      title: 'Separate State Welfare Board Card Detected',
      detail:
        'Updating or correcting e-Shram does NOT update, renew, or replace your State BOCW, TNUWWB, domestic, or gig-worker welfare board membership. Keep both cards separate.',
      helplines: [],
    });
  }
  if (jurisdiction.freshnessState !== 'verified') {
    alerts.push({
      id: 'alert_jurisdiction_data_state',
      severity: 'data',
      title: `Jurisdiction Data Notice (${jurisdiction.name}: ${jurisdiction.freshnessState.toUpperCase()})`,
      detail: jurisdiction.caveat,
      helplines: [],
    });
  }

  // Build 4-tier routing path
  const tierRoutes = AUTHORITY_TIERS.map((tier) => {
    let action = tier.handles;
    let source = null;

    if (tier.id === 'central') {
      if (track.id === 'bank_npci_update') {
        action =
          'Update bank details on register.eshram.gov.in AND separately check NPCI Aadhaar DBT seeding on myaadhaar.uidai.gov.in/bank-seeding-status.';
        source = sourceMap.get('src_uidai_bank_seeding') || null;
      } else if (track.id === 'mobile_update' && !hasAadhaarMobileAccess) {
        action =
          'Self-service OTP is blocked without your Aadhaar-linked SIM. Use UIDAI information to locate an Aadhaar Seva Kendra first.';
        source = sourceMap.get('src_uidai_myaadhaar') || null;
      } else if (hasExclusionFlag) {
        action =
          'Check active EPF/ESIC coverage on epfindia.gov.in / esic.gov.in before raising an e-Shram GMS ticket for misreported exits.';
        source = sourceMap.get('src_epfo') || null;
      } else if (track.id === 'benefit_discovery') {
        action =
          'Review central social-security scheme links and apply separately on each scheme’s official portal — e-Shram alone gives no payout.';
        source = sourceMap.get('src_eshram_schemes') || null;
      } else {
        action = `${track.authorityNote}`;
        source = sourceMap.get('src_eshram_register') || null;
      }
    } else if (tier.id === 'state') {
      action = jurisdiction.stateBoardNote;
      source = sourceMap.get(jurisdiction.statePortalSourceId) || sourceMap.get('src_clc_states') || null;
    } else if (tier.id === 'district') {
      action =
        'Contact your District Labour Office / ALC for stuck State board renewals or contractor verification, and DLSA (15100) for free legal aid.';
      source = sourceMap.get(jurisdiction.grievanceSourceId) || sourceMap.get('src_clc_states') || null;
    } else if (tier.id === 'local_body') {
      action = !hasAadhaarMobileAccess
        ? `Visit a verified CSC (biometric/iris) or ASK. ${jurisdiction.localBodyNote}`
        : jurisdiction.localBodyNote;
      source = sourceMap.get('src_csc_portal') || null;
    }

    return { ...tier, action, source };
  });

  // Filter tailored evidence checklist
  const checklist = EVIDENCE_CHECKLIST.filter((item) => {
    const trackMatch = item.tracks.includes(track.id);
    const workerMatch = item.workers.includes('all') || item.workers.includes(worker.id);
    return trackMatch && workerMatch;
  });

  // Attach evaluated source records referenced by the track
  const trackSources = track.sourceIds
    .map((id) => sourceMap.get(id))
    .filter(Boolean);

  // Recommend linked schemes relevant to the worker category
  const recommendedSchemes = LINKED_SCHEMES.filter((scheme) =>
    scheme.workerFit.includes(worker.id)
  ).map((scheme) => ({
    ...scheme,
    source: sourceMap.get(scheme.sourceId) || null,
  }));

  const escalationSteps = ESCALATION_LADDER.map((step) => ({
    ...step,
    source: sourceMap.get(step.sourceId) || null,
  }));

  return {
    track,
    worker,
    jurisdiction,
    alerts,
    tierRoutes,
    checklist,
    trackSources,
    recommendedSchemes,
    escalationSteps,
    liveStatusAvailable: false,
    liveStatusNote:
      'Live e-Shram UAN status, NPCI mapper confirmation, and DBT payout tracking are unavailable here. Always check official .gov.in portals directly.',
  };
}

/**
 * Filters linked schemes by worker category and optional keyword search.
 */
export function filterLinkedSchemes(
  { workerCategoryId = 'all', query = '' } = {},
  evaluatedSources = []
) {
  const sources = evaluatedSources.length ? evaluatedSources : getEvaluatedSources();
  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  const needle = typeof query === 'string' ? query.trim().toLowerCase() : '';

  return LINKED_SCHEMES.filter((scheme) => {
    if (workerCategoryId !== 'all' && !scheme.workerFit.includes(workerCategoryId)) {
      return false;
    }
    if (!needle) return true;
    const hay = `${scheme.name} ${scheme.category} ${scheme.whoMayCheck} ${scheme.keyCaveat} ${scheme.authority}`.toLowerCase();
    return hay.includes(needle);
  }).map((scheme) => ({
    ...scheme,
    source: sourceMap.get(scheme.sourceId) || null,
  }));
}

/**
 * Builds a clean, redacted plain-text preparation brief for offline printing or copying.
 * Contains zero Aadhaar/UAN/OTP/bank/phone/email values.
 */
export function buildRedactedPrepBrief(inputs = {}, plan = null) {
  const resolved = plan || resolveCitizenPlan(inputs);
  const checkedSet = new Set(Array.isArray(inputs.checkedEvidenceIds) ? inputs.checkedEvidenceIds : []);
  const lines = [
    `Civic Help Setu — Informal Worker e-Shram Preparation Brief (#${HUB_META.issueNumber})`,
    `Reference Date: ${HUB_META.referenceDate} | Rule Version: ${HUB_META.ruleVersion}`,
    'Notice: Independent informational preparation sheet only. NOT a government filing or benefit guarantee.',
    '',
    `Service Track: ${resolved.track.label}`,
    `Worker Category: ${resolved.worker.label}`,
    `Jurisdiction: ${resolved.jurisdiction.name} (Data state: ${resolved.jurisdiction.freshnessState.toUpperCase()})`,
    `Aadhaar-linked Mobile Accessible: ${inputs.hasAadhaarMobileAccess === false ? 'No (ASK / CSC biometric branch)' : 'Yes (OTP self-service eligible)'}`,
    `Fee Rule: ${resolved.track.feeRule}`,
    `Deadline Note: ${resolved.track.deadlineRule}`,
    '',
    'CHECKLIST:',
    ...resolved.checklist.map(
      (item) => `[${checkedSet.has(item.id) ? 'x' : ' '}] ${item.label}`
    ),
    '',
    'ROUTING PATH:',
    ...resolved.tierRoutes.map(
      (t) => `- ${t.shortLabel}: ${t.action}${t.source?.safeUrl ? ` (${t.source.safeUrl})` : ' (Direct URL unavailable/missing)'}`
    ),
    '',
    'PRIVACY REMINDER: Do NOT write your Aadhaar, 12-digit UAN, OTP, PIN, bank account, IFSC, UPI, or phone number on shared copies.',
    'OFFICIAL HELPLINES: e-Shram 14434 / 1800-889-6811 | Cybercrime 1930 | Legal Aid 15100 | Emergency 112',
  ];
  return redactForCitizenHub(lines.join('\n'), { max: 6000, multiline: true });
}

/**
 * Validates and builds a local follow-up diary entry.
 * Rejects sensitive strings WITHOUT echoing them back in error messages.
 */
export function buildFollowUpEntry(draft, referenceDate = DEFAULT_REFERENCE_DATE) {
  const schemaCheck = validateFollowUpDraft(draft);
  const errors = [...schemaCheck.errors];

  const sensitiveInLabel = detectSensitiveCategories(draft?.label || '');
  const sensitiveInNote = detectSensitiveCategories(draft?.note || '');
  const detected = [...new Set([...sensitiveInLabel, ...sensitiveInNote])];
  if (detected.length > 0) {
    errors.push(
      `Remove sensitive information before saving (${detected.join(', ')}). Do not enter real IDs, OTPs, bank numbers, phone numbers, or emails.`
    );
  }

  if (errors.length > 0) {
    return { valid: false, errors, entry: null };
  }

  return {
    valid: true,
    errors: [],
    entry: {
      id: `fu_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      label: redactForCitizenHub(draft.label, { max: 80, multiline: false }),
      channelId: draft.channelId,
      trackId: draft.trackId,
      status: draft.status,
      actionDate: draft.actionDate || referenceDate,
      nextCheckDate: draft.nextCheckDate || '',
      note: redactForCitizenHub(draft.note || '', { max: 400, multiline: true }),
      createdAt: referenceDate,
    },
  };
}

/**
 * Validates a citizen gap / outdated-source report and returns a local unsent draft.
 * Sensitive data is blocked without echoing the sensitive input.
 */
export function validateAndBuildGapReport(draft, referenceDate = DEFAULT_REFERENCE_DATE) {
  const errors = [];
  if (!draft || typeof draft !== 'object') {
    return { valid: false, errors: ['Gap report must be an object.'], report: null };
  }
  if (!VALID_GAP_TYPES.includes(draft.gapType)) {
    errors.push('Select a valid issue category.');
  }
  const jurisdiction = typeof draft.jurisdiction === 'string' ? draft.jurisdiction.trim() : '';
  if (jurisdiction.length < 2 || jurisdiction.length > 80) {
    errors.push('Specify the affected State/UT or "All India".');
  }
  const summary = typeof draft.summary === 'string' ? draft.summary.trim() : '';
  if (summary.length < 15 || summary.length > 500) {
    errors.push('Provide a brief plain-language summary between 15 and 500 characters.');
  }
  const optionalUrl = typeof draft.suggestedUrl === 'string' ? draft.suggestedUrl.trim() : '';
  if (optionalUrl && !safeOfficialUrl(optionalUrl)) {
    errors.push('Suggested URL must be blank or an allowlisted HTTPS official authority URL.');
  }

  const detected = [
    ...new Set([
      ...detectSensitiveCategories(summary),
      ...detectSensitiveCategories(jurisdiction),
    ]),
  ];
  if (detected.length > 0) {
    errors.push(
      `Privacy block: remove sensitive data (${detected.join(', ')}) before queuing this local report.`
    );
  }

  if (errors.length > 0) {
    return { valid: false, errors, report: null };
  }

  return {
    valid: true,
    errors: [],
    report: {
      id: `gap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      gapType: draft.gapType,
      jurisdiction: redactForCitizenHub(jurisdiction, { max: 80, multiline: false }),
      suggestedUrl: optionalUrl ? safeOfficialUrl(optionalUrl) : '',
      summary: redactForCitizenHub(summary, { max: 500, multiline: true }),
      status: 'open_local',
      createdAt: isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE,
      transmissionStatus: 'unsent_local_draft',
    },
  };
}

/**
 * Applies a validated local-admin metadata override to a source record and appends an audit entry.
 */
export function applyAdminOverride(state, input, referenceDate = DEFAULT_REFERENCE_DATE) {
  const check = validateAdminOverrideInput(input);
  const errors = [...check.errors];
  const exists = OFFICIAL_SOURCES.some((s) => s.id === input?.sourceId);
  if (input?.sourceId && !exists) {
    errors.push(`Unknown source ID: ${String(input.sourceId)}.`);
  }
  const detected = detectSensitiveCategories(input?.reviewerNote || '');
  if (detected.length > 0) {
    errors.push(`Remove sensitive data from reviewer note (${detected.join(', ')}).`);
  }

  if (errors.length > 0) {
    return { ok: false, errors, nextState: state };
  }

  const safeNote = redactForCitizenHub(input.reviewerNote, { max: 400, multiline: true });
  const normalizedUrl = input.sourceUrl && input.sourceUrl.trim() ? safeOfficialUrl(input.sourceUrl) : '';
  const updatedAt = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;

  const nextOverrides = {
    ...(state.adminOverrides || {}),
    [input.sourceId]: {
      freshnessState: input.freshnessState,
      lastVerifiedDate: input.lastVerifiedDate,
      expiresOn: input.expiresOn || '',
      sourceUrl: normalizedUrl,
      reviewerNote: safeNote,
      updatedAt,
    },
  };

  const auditEntry = {
    id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: updatedAt,
    action: 'override_applied',
    targetId: input.sourceId,
    summary: `Set ${input.sourceId} to ${input.freshnessState} (verified ${input.lastVerifiedDate}): ${safeNote}`,
  };

  return {
    ok: true,
    errors: [],
    nextState: {
      ...state,
      adminOverrides: nextOverrides,
      adminAuditLog: [auditEntry, ...(state.adminAuditLog || [])].slice(0, 50),
    },
  };
}

/**
 * Reverts a single local-admin source override back to the catalog baseline.
 */
export function revertAdminOverride(state, sourceId, referenceDate = DEFAULT_REFERENCE_DATE) {
  const existing = state.adminOverrides || {};
  if (!Object.hasOwn(existing, sourceId)) return state;
  const nextOverrides = { ...existing };
  delete nextOverrides[sourceId];
  const auditEntry = {
    id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE,
    action: 'override_reverted',
    targetId: sourceId,
    summary: `Reverted ${sourceId} to catalog baseline.`,
  };
  return {
    ...state,
    adminOverrides: nextOverrides,
    adminAuditLog: [auditEntry, ...(state.adminAuditLog || [])].slice(0, 50),
  };
}

/**
 * Updates the local review status of a queued citizen gap report.
 */
export function updateGapReportStatus(state, gapId, nextStatus, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!VALID_GAP_STATUSES.includes(nextStatus)) return state;
  const reports = Array.isArray(state.gapReports) ? state.gapReports : [];
  let changed = false;
  const nextReports = reports.map((r) => {
    if (r.id !== gapId) return r;
    changed = true;
    return { ...r, status: nextStatus };
  });
  if (!changed) return state;
  const auditEntry = {
    id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE,
    action: 'gap_status_updated',
    targetId: gapId,
    summary: `Updated gap report ${gapId} status to ${nextStatus}.`,
  };
  return {
    ...state,
    gapReports: nextReports,
    adminAuditLog: [auditEntry, ...(state.adminAuditLog || [])].slice(0, 50),
  };
}

/**
 * Generates an OWASP CWE-1236 formula-safe CSV audit snapshot of all source records.
 */
export function buildAdminAuditCsv(evaluatedSources = []) {
  const columns = [
    { key: 'id', label: 'Source ID' },
    { key: 'title', label: 'Title' },
    { key: 'authority', label: 'Authority' },
    { key: 'jurisdiction', label: 'Jurisdiction' },
    { key: 'tier', label: 'Tier' },
    { key: 'effectiveStatus', label: 'Effective Freshness' },
    { key: 'lastVerifiedDate', label: 'Last Verified Date' },
    { key: 'expiresOn', label: 'Expires On' },
    { key: 'ruleVersion', label: 'Rule Version' },
    { key: 'dataKind', label: 'Data Kind' },
    { key: 'sourceUrl', label: 'Official URL' },
    { key: 'adminNote', label: 'Admin Note' },
  ];
  const rows = evaluatedSources.map((src) => ({
    id: src.id,
    title: src.title,
    authority: src.authority,
    jurisdiction: src.jurisdiction,
    tier: src.tier,
    effectiveStatus: src.effectiveStatus,
    lastVerifiedDate: src.lastVerifiedDate,
    expiresOn: src.expiresOn || '',
    ruleVersion: src.ruleVersion,
    dataKind: src.dataKind,
    sourceUrl: src.safeUrl || 'MISSING/UNAVAILABLE',
    adminNote: src.adminNote || '',
  }));
  return buildSafeCsv(columns, rows);
}
