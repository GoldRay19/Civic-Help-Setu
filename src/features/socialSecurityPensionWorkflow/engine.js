/**
 * @file engine.js
 * @description Deterministic routing, freshness evaluation, SLA calculation,
 * privacy-safe duplicate-report drafting, and local admin maintenance helpers
 * for the Social Security Pension Duplicate Beneficiary and Data Correction
 * Workflow (#7295).
 */

import {
  AUTHORITIES,
  CHECKLIST_ITEMS,
  DEADLINE_RULES,
  DUPLICATE_SCENARIOS,
  ELIGIBILITY_RULES,
  FEE_RULES,
  HOLD_REASONS,
  ISSUE_TRACKS,
  JURISDICTIONS,
  OFFICIAL_SOURCES,
  SAFETY_ADVISORIES,
  SCHEMES,
  WORKFLOW_META,
} from './catalog.js';
import {
  detectSensitiveData,
  escapeCsvCell,
  redactWorkflowText,
  safeHttpUrl,
} from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  isValidIsoDate,
  SOURCE_STALE_AFTER_DAYS,
  validateWorkflowInput,
} from './schema.js';

function toUtcMs(isoDate) {
  if (!isValidIsoDate(isoDate)) return null;
  const [y, m, d] = isoDate.trim().split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function addDaysIso(isoDate, days) {
  const base = toUtcMs(isoDate);
  if (base === null || !Number.isFinite(days)) return '';
  const dt = new Date(base + days * 86400000);
  return dt.toISOString().slice(0, 10);
}

export function diffDays(fromIso, toIso) {
  const a = toUtcMs(fromIso);
  const b = toUtcMs(toIso);
  if (a === null || b === null) return null;
  return Math.floor((b - a) / 86400000);
}

export function applySourceOverrides(sources = OFFICIAL_SOURCES, overrides = {}) {
  return sources.map((src) => {
    const ov = overrides && overrides[src.id];
    if (!ov || typeof ov !== 'object') return { ...src, overridden: false };
    return {
      ...src,
      tag: ov.tag || src.tag,
      lastVerified: ov.lastVerified || src.lastVerified,
      validUntil: ov.validUntil !== undefined ? ov.validUntil : src.validUntil,
      url: ov.url || src.url,
      reviewerNote: ov.reviewerNote || '',
      overridden: true,
    };
  });
}

export function evaluateSourceFreshness(source, asOfDate = DEFAULT_REFERENCE_DATE) {
  const safeAsOf = isValidIsoDate(asOfDate) ? asOfDate : DEFAULT_REFERENCE_DATE;
  const ageDays = diffDays(source.lastVerified, safeAsOf);
  const isStale = ageDays !== null && ageDays > SOURCE_STALE_AFTER_DAYS;
  const isExpired = Boolean(source.validUntil && isValidIsoDate(source.validUntil) && diffDays(source.validUntil, safeAsOf) > 0);
  const isMissingUrl = !safeHttpUrl(source.url);

  let effectiveTag = source.tag;
  let statusReason = 'Current within review window.';

  if (isMissingUrl) {
    effectiveTag = 'UNAVAILABLE';
    statusReason = 'Source link unavailable or failed https:// safety check.';
  } else if (isExpired) {
    effectiveTag = 'EXPIRED';
    statusReason = `Validity window ended on ${source.validUntil}. Confirm latest notice on the official portal.`;
  } else if (effectiveTag === 'VERIFIED' && isStale) {
    effectiveTag = 'UNVERIFIED';
    statusReason = `Last verified ${ageDays} days ago (exceeds ${SOURCE_STALE_AFTER_DAYS}-day review cadence).`;
  } else if (effectiveTag === 'STATE_VARIES') {
    statusReason = 'Rule or fee varies by State/UT notification; verify locally.';
  } else if (effectiveTag === 'UNAVAILABLE') {
    statusReason = 'State-specific data is not live-verified in this dataset.';
  } else if (effectiveTag === 'CONFLICTING') {
    statusReason = 'Conflicting portal or office information reported; confirm in writing.';
  } else if (effectiveTag === 'ESTIMATED') {
    statusReason = 'Operational estimate only — not a statutory deadline.';
  }

  return {
    ...source,
    safeUrl: safeHttpUrl(source.url),
    ageDays,
    isStale,
    isExpired,
    effectiveTag,
    statusReason,
  };
}

export function evaluateAllSources(overrides = {}, asOfDate = DEFAULT_REFERENCE_DATE) {
  return applySourceOverrides(OFFICIAL_SOURCES, overrides).map((s) =>
    evaluateSourceFreshness(s, asOfDate)
  );
}

export function computeSourceKpis(evaluatedSources = []) {
  const counts = {
    total: evaluatedSources.length,
    verified: 0,
    stateVaries: 0,
    staleOrUnverified: 0,
    expired: 0,
    unavailable: 0,
    conflicting: 0,
    overridden: 0,
  };
  for (const s of evaluatedSources) {
    if (s.overridden) counts.overridden += 1;
    switch (s.effectiveTag) {
      case 'VERIFIED':
        counts.verified += 1;
        break;
      case 'STATE_VARIES':
        counts.stateVaries += 1;
        break;
      case 'UNVERIFIED':
        counts.staleOrUnverified += 1;
        break;
      case 'EXPIRED':
        counts.expired += 1;
        break;
      case 'UNAVAILABLE':
        counts.unavailable += 1;
        break;
      case 'CONFLICTING':
        counts.conflicting += 1;
        break;
      default:
        break;
    }
  }
  return counts;
}

export function resolvePensionWorkflow(rawInput = {}, { overrides = {}, asOfDate = DEFAULT_REFERENCE_DATE } = {}) {
  const safeAsOf = isValidIsoDate(asOfDate) ? asOfDate : DEFAULT_REFERENCE_DATE;
  const input = {
    jurisdictionId: rawInput.jurisdictionId || 'central_nsap',
    schemeId: rawInput.schemeId || 'ignoaps_old_age',
    issueTrack: rawInput.issueTrack || 'duplicate_record',
    holdReasonId: rawInput.holdReasonId || 'duplicate_flag',
    duplicateScenarioId: rawInput.duplicateScenarioId || 'self_duplicate_entry',
    dataCondition: rawInput.dataCondition || 'conflicting',
    channelId: rawInput.channelId || 'official_online_portal',
    submissionDate: rawInput.submissionDate || '',
    monthsOnHold: rawInput.monthsOnHold ?? '',
  };

  const validation = validateWorkflowInput(input);
  const evaluatedSources = evaluateAllSources(overrides, safeAsOf);
  const sourceById = new Map(evaluatedSources.map((s) => [s.id, s]));

  if (!validation.valid) {
    return {
      ok: false,
      validation,
      asOfDate: safeAsOf,
      evaluatedSources,
    };
  }

  const jurisdiction = JURISDICTIONS.find((j) => j.id === input.jurisdictionId) || JURISDICTIONS[0];
  const scheme = SCHEMES.find((s) => s.id === input.schemeId) || SCHEMES[0];
  const track = ISSUE_TRACKS.find((t) => t.id === input.issueTrack) || ISSUE_TRACKS[0];
  const holdReason = HOLD_REASONS.find((h) => h.id === input.holdReasonId) || HOLD_REASONS[0];
  const duplicateScenario =
    DUPLICATE_SCENARIOS.find((d) => d.id === input.duplicateScenarioId) || DUPLICATE_SCENARIOS[0];

  const isEpfo = scheme.id === 'epfo_eps95';

  const relevantAuthorities = AUTHORITIES.filter(
    (a) => a.tracks.includes(track.id) && a.schemes.includes(scheme.id)
  )
    .sort((a, b) => a.tier - b.tier)
    .map((a) => ({
      ...a,
      safePortalUrl: safeHttpUrl(a.portalUrl),
      sources: a.sourceIds.map((id) => sourceById.get(id)).filter(Boolean),
    }));

  const checklist = CHECKLIST_ITEMS.filter((item) => {
    if (!item.appliesTo.includes(track.id)) return false;
    if (item.id === 'doc_epfo_ppo' && !isEpfo) return false;
    if (item.id === 'doc_living_memo' && holdReason.id !== 'deceased_or_ineligible_error' && track.id !== 'duplicate_record') {
      return false;
    }
    if (item.id === 'doc_death_cert_copy' && duplicateScenario.id !== 'ghost_or_deceased_record') {
      return false;
    }
    if (item.id === 'doc_life_cert_receipt' && holdReason.id !== 'life_certificate_missing' && !isEpfo) {
      return false;
    }
    return true;
  }).map((item) => ({
    ...item,
    sources: item.sourceIds.map((id) => sourceById.get(id)).filter(Boolean),
  }));

  const fees = FEE_RULES.map((fee) => {
    const expired = Boolean(fee.validUntil && diffDays(fee.validUntil, safeAsOf) > 0);
    return {
      ...fee,
      effectiveTag: expired ? 'EXPIRED' : fee.tag,
      isExpired: expired,
      sources: fee.sourceIds.map((id) => sourceById.get(id)).filter(Boolean),
    };
  });

  const deadlines = DEADLINE_RULES.map((dl) => {
    let targetDate = '';
    let elapsedDays = null;
    let isPastDue = false;
    if (dl.days && isValidIsoDate(input.submissionDate)) {
      targetDate = addDaysIso(input.submissionDate, dl.days);
      elapsedDays = diffDays(input.submissionDate, safeAsOf);
      isPastDue = elapsedDays !== null && elapsedDays > dl.days;
    }
    return {
      ...dl,
      targetDate,
      elapsedDays,
      isPastDue,
      sources: dl.sourceIds.map((id) => sourceById.get(id)).filter(Boolean),
    };
  });

  const eligibility = ELIGIBILITY_RULES.filter((rule) => {
    if (rule.id === 'rule_eps95_separate') return isEpfo;
    if (rule.id === 'rule_nsap_single_active') return !isEpfo;
    return true;
  }).map((rule) => ({
    ...rule,
    sources: rule.sourceIds.map((id) => sourceById.get(id)).filter(Boolean),
  }));

  const warnings = [];
  if (jurisdiction.stateVariationTag === 'UNAVAILABLE') {
    warnings.push({
      level: 'warning',
      tag: 'UNAVAILABLE',
      text: jurisdiction.stateVariationNote,
    });
  }
  if (input.dataCondition === 'conflicting') {
    warnings.push({
      level: 'warning',
      tag: 'CONFLICTING',
      text: 'Conflicting records detected across documents or portals. Request written discrepancy confirmation before cancelling any entry.',
    });
  } else if (input.dataCondition === 'missing') {
    warnings.push({
      level: 'info',
      tag: 'UNVERIFIED',
      text: 'Missing record or document. Collect authoritative supporting proof before submitting a final correction.',
    });
  } else if (input.dataCondition === 'expired') {
    warnings.push({
      level: 'warning',
      tag: 'EXPIRED',
      text: 'An earlier fee window or certificate may be expired. Check current portal deadlines and renewal requirements before visiting.',
    });
  } else if (input.dataCondition === 'unavailable') {
    warnings.push({
      level: 'warning',
      tag: 'UNAVAILABLE',
      text: 'Live portal status is unavailable here. Confirm directly on your official .gov.in / .nic.in portal or in person.',
    });
  }

  const monthsHeldNum = input.monthsOnHold === '' ? 0 : Number(input.monthsOnHold);
  const escalateImmediately =
    monthsHeldNum >= 2 ||
    duplicateScenario.id === 'wrong_aadhaar_or_bank_link' ||
    holdReason.id === 'deceased_or_ineligible_error';

  if (escalateImmediately) {
    warnings.push({
      level: 'alert',
      tag: 'VERIFIED',
      text:
        duplicateScenario.id === 'wrong_aadhaar_or_bank_link'
          ? 'Possible unauthorised Aadhaar/bank linkage: verify myAadhaar seeding immediately, alert DSWO in writing, and call 1930 if any debit occurred.'
          : 'Urgent review recommended: prepare written Tier-2 (DSWO) / CPGRAMS (21-day SLA) escalation with masked acknowledgements.',
    });
  }

  const followUpSteps = [
    {
      id: 'step_verify_official',
      label: isEpfo
        ? 'Confirm status on official EPFO / EPFiGMS portal (do not share OTPs or PPO publicly).'
        : 'Confirm status on NSAP / PFMS and your State portal (masked identifiers only).',
      owner: 'Citizen',
    },
    {
      id: 'step_npci_check',
      label: 'Check Bank Seeding Status on myAadhaar to confirm the single active NPCI DBT bank account.',
      owner: 'Citizen',
    },
    {
      id: 'step_submit_channel',
      label: `Submit written request via ${input.channelId.replace(/_/g, ' ')} and collect a dated acknowledgement receipt.`,
      owner: 'Nodal Office / Bank',
    },
    {
      id: 'step_track_window',
      label: 'Track resolution against the applicable 7-day bank sync estimate or 21-day CPGRAMS grievance guideline.',
      owner: 'Citizen',
    },
    {
      id: 'step_escalate_appeal',
      label: isEpfo
        ? 'If unresolved, escalate on EPFiGMS (14470), then CPGRAMS, and RBI CMS for bank seeding failures.'
        : 'If unresolved, escalate to DSWO / Collector, then CPGRAMS (21-day disposal / 30-day appeal), and RTI (₹10 / 30 days) for written hold reasons.',
      owner: 'Appellate Authority',
    },
  ];

  const usedSourceIds = new Set([
    ...jurisdiction.sourceIds,
    ...scheme.sourceIds,
    ...track.sourceIds,
    ...holdReason.sourceIds,
    ...duplicateScenario.sourceIds,
  ]);
  const activeSources = Array.from(usedSourceIds)
    .map((id) => sourceById.get(id))
    .filter(Boolean);

  return {
    ok: true,
    validation,
    asOfDate: safeAsOf,
    meta: WORKFLOW_META,
    input,
    jurisdiction: {
      ...jurisdiction,
      safeLocalPortalUrl: safeHttpUrl(jurisdiction.localPortalUrl),
    },
    scheme: {
      ...scheme,
      safePortalUrl: safeHttpUrl(scheme.portalUrl),
    },
    track,
    holdReason,
    duplicateScenario,
    authorities: relevantAuthorities,
    checklist,
    eligibility,
    fees,
    deadlines,
    warnings,
    followUpSteps,
    safetyAdvisories: SAFETY_ADVISORIES.map((adv) => ({
      ...adv,
      sources: adv.sourceIds.map((id) => sourceById.get(id)).filter(Boolean),
    })),
    activeSources,
    evaluatedSources,
    escalateImmediately,
  };
}

export function validateNotesPrivacy(text = '') {
  const result = detectSensitiveData(text);
  return {
    ...result,
    redactedPreview: redactWorkflowText(text),
  };
}

export function buildDuplicateReportDraft(plan, duplicateNotes = '') {
  if (!plan?.ok) return '';
  const safeNotes = redactWorkflowText(duplicateNotes || 'No extra notes entered.');
  return [
    '=== SUSPECTED DUPLICATE PENSION RECORD REVIEW REQUEST (DRAFT — NO PII) ===',
    `Date Prepared: ${plan.asOfDate}`,
    `Jurisdiction: ${plan.jurisdiction.name}`,
    `Scheme: ${plan.scheme.name}`,
    `Scenario: ${plan.duplicateScenario.label}`,
    `Primary Authority: ${plan.authorities[0]?.name || plan.jurisdiction.nodalOffice}`,
    `Official Portal: ${plan.jurisdiction.safeLocalPortalUrl || plan.scheme.safePortalUrl}`,
    '',
    'Redacted Summary (do NOT add Aadhaar, PPO, UAN, bank account, mobile, or OTP):',
    safeNotes,
    '',
    'Requested Official Action:',
    '- Provide written verification confirming which record is active and basis for any duplicate flag.',
    '- Do NOT close the legitimate active record without written order and appeal opportunity.',
    '- Issue a dated acknowledgement / diary number for follow-up.',
    '',
    'Note: Civic Help Setu is an independent informational tool. Submit directly to the official authority.',
  ].join('\n');
}

export function buildExportText(plan, { notes = '', duplicateNotes = '', checkedDocIds = [], checkedStepIds = [] } = {}) {
  if (!plan?.ok) return '';
  const lines = [
    'SOCIAL SECURITY PENSION DUPLICATE & CORRECTION SUMMARY (REDACTED)',
    `Generated: ${plan.asOfDate} | Platform: Civic Help Setu (Independent — Not Government)`,
    `Jurisdiction: ${plan.jurisdiction.name} [${plan.jurisdiction.stateVariationTag}]`,
    `Scheme: ${plan.scheme.name}`,
    `Issue Track: ${plan.track.label}`,
    `Hold Reason: ${plan.holdReason.label}`,
    `Official Portal: ${plan.jurisdiction.safeLocalPortalUrl || plan.scheme.safePortalUrl}`,
    '',
    'Safety Reminder: NEVER share OTP, PIN, CVV, or password. Fraud helpline: 1930 / https://cybercrime.gov.in/',
    '',
    'Checklist Progress:',
    ...plan.checklist.map((item) => `  [${checkedDocIds.includes(item.id) ? 'x' : ' '}] ${item.title}`),
    '',
    'Follow-Up Steps:',
    ...plan.followUpSteps.map((step) => `  [${checkedStepIds.includes(step.id) ? 'x' : ' '}] ${step.label}`),
    '',
    'Redacted Citizen Notes:',
    redactWorkflowText(notes || '(none)'),
  ];
  if (duplicateNotes) {
    lines.push('', 'Redacted Duplicate Report Notes:', redactWorkflowText(duplicateNotes));
  }
  return lines.join('\n');
}

export function buildExportJson(plan, { notes = '', duplicateNotes = '', checkedDocIds = [], checkedStepIds = [] } = {}) {
  if (!plan?.ok) return '{}';
  return JSON.stringify(
    {
      schemaVersion: '1.0.0',
      disclaimer: WORKFLOW_META.disclaimer,
      generatedOn: plan.asOfDate,
      jurisdiction: {
        id: plan.jurisdiction.id,
        name: plan.jurisdiction.name,
        tag: plan.jurisdiction.stateVariationTag,
        portalUrl: plan.jurisdiction.safeLocalPortalUrl,
      },
      scheme: {
        id: plan.scheme.id,
        name: plan.scheme.name,
      },
      issueTrack: plan.track.id,
      holdReason: plan.holdReason.id,
      duplicateScenario: plan.duplicateScenario.id,
      checkedDocIds,
      checkedStepIds,
      redactedNotes: redactWorkflowText(notes || ''),
      redactedDuplicateNotes: redactWorkflowText(duplicateNotes || ''),
      sources: plan.activeSources.map((s) => ({
        id: s.id,
        title: s.title,
        jurisdiction: s.jurisdiction,
        lastVerified: s.lastVerified,
        tag: s.effectiveTag,
        url: s.safeUrl,
      })),
    },
    null,
    2
  );
}

export function buildAdminAuditCsv(auditLog = []) {
  const header = ['Timestamp', 'Action', 'Target', 'Detail'].map(escapeCsvCell).join(',');
  const rows = auditLog.map((entry) =>
    [entry.timestamp || '', entry.action || '', entry.target || '', entry.detail || '']
      .map(escapeCsvCell)
      .join(',')
  );
  return [header, ...rows].join('\n');
}
