/**
 * @file engine.js
 * @description Pure, deterministic branching and verification engine for the
 * Government Scheme Beneficiary Data Correction and Identity Mismatch Hub (#7334).
 *
 * Handles:
 *  - Scheme × mismatch type × jurisdiction routing
 *  - Authoritative agency mapping (who can vs cannot edit each record)
 *  - Lifetime update limit branching (UIDAI Name ≤ 2, DoB ≤ 1)
 *  - Missing / conflicting / expired / unavailable record transparency
 *  - Source freshness & validUntil expiration evaluation
 *  - Pre-save privacy/credential validation
 *  - Redacted plain-text and JSON export summaries
 */

import {
  AGENCIES,
  CREDENTIAL_SAFETY_RULES,
  DATA_CONDITION_GUIDANCE,
  HUB_META,
  JURISDICTIONS,
  MISMATCH_TYPES,
  OFFICIAL_SOURCES,
  SCHEMES,
} from './catalog.js';
import {
  detectSensitiveData,
  redactDraftObject,
  redactHubText,
  safeHttpUrl,
} from './privacy.js';
import {
  isValidIsoDate,
  SOURCE_STALE_AFTER_DAYS,
  validateWorkflowInput,
} from './schema.js';

const MS_PER_DAY = 86_400_000;

function parseIsoUtc(isoDate) {
  if (!isValidIsoDate(isoDate)) return null;
  const [y, m, d] = isoDate.trim().split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function evaluateSourceFreshness(source, asOfDate = HUB_META.lastReviewed) {
  const verifiedMs = parseIsoUtc(source?.lastVerified);
  const asOfMs = parseIsoUtc(asOfDate) ?? parseIsoUtc(HUB_META.lastReviewed);

  if (!source || verifiedMs === null || asOfMs === null) {
    return {
      status: 'UNAVAILABLE',
      daysSinceVerified: null,
      isExpired: false,
      isStale: false,
      badgeLabel: '[UNAVAILABLE]',
    };
  }

  const daysSinceVerified = Math.max(0, Math.floor((asOfMs - verifiedMs) / MS_PER_DAY));
  const validUntilMs = source.validUntil ? parseIsoUtc(source.validUntil) : null;
  const isExpired = validUntilMs !== null && asOfMs > validUntilMs;
  const isStale = daysSinceVerified > SOURCE_STALE_AFTER_DAYS;

  let status = source.tag || 'UNVERIFIED';
  if (isExpired) {
    status = 'EXPIRED';
  } else if (isStale && status === 'VERIFIED') {
    status = 'UNVERIFIED';
  }

  return {
    status,
    daysSinceVerified,
    isExpired,
    isStale,
    badgeLabel: `[${status}]`,
  };
}

export function getSourcesByIds(sourceIds = [], asOfDate = HUB_META.lastReviewed) {
  const idSet = new Set(Array.isArray(sourceIds) ? sourceIds : []);
  return OFFICIAL_SOURCES.filter((src) => idSet.has(src.id)).map((src) => ({
    ...src,
    safeUrl: safeHttpUrl(src.url),
    freshness: evaluateSourceFreshness(src, asOfDate),
  }));
}

export function resolveCorrectionPlan(rawInput = {}, { asOfDate = HUB_META.lastReviewed } = {}) {
  const input = {
    jurisdictionId: rawInput.jurisdictionId || 'central_all_india',
    schemeId: rawInput.schemeId || 'pm_kisan',
    mismatchType: rawInput.mismatchType || 'name',
    channelId: rawInput.channelId || 'online_self_service',
    dataCondition: rawInput.dataCondition || 'conflicting',
    submissionDate: rawInput.submissionDate ?? '',
    priorUpdatesCount: rawInput.priorUpdatesCount ?? '',
  };

  const validation = validateWorkflowInput(input);
  if (!validation.valid) {
    return {
      ok: false,
      fieldErrors: validation.fieldErrors,
      summary: 'Fix the highlighted input errors to compute a verified correction plan.',
      warnings: [],
      agencies: [],
      checklist: [],
      followUpSteps: [],
      sources: [],
      escalation: null,
    };
  }

  const jurisdiction = JURISDICTIONS.find((j) => j.id === input.jurisdictionId);
  const scheme = SCHEMES.find((s) => s.id === input.schemeId);
  const mismatch = MISMATCH_TYPES.find((m) => m.id === input.mismatchType);
  const conditionInfo =
    DATA_CONDITION_GUIDANCE[input.dataCondition] || DATA_CONDITION_GUIDANCE.unknown;

  // Map authoritative agencies in exact recommended order
  const agencies = mismatch.primaryAgencyIds
    .map((id) => AGENCIES.find((a) => a.id === id))
    .filter(Boolean)
    .map((agency) => ({
      ...agency,
      sources: getSourcesByIds(agency.sourceIds, asOfDate),
    }));

  // Compute transparent warnings based on branching rules
  const warnings = [];

  if (input.dataCondition && DATA_CONDITION_GUIDANCE[input.dataCondition]) {
    warnings.push({
      id: `condition_${input.dataCondition}`,
      level: conditionInfo.severity,
      title: conditionInfo.label,
      message: conditionInfo.guidance,
      tag:
        input.dataCondition === 'expired'
          ? 'EXPIRED'
          : input.dataCondition === 'conflicting'
            ? 'CONFLICTING'
            : input.dataCondition === 'unavailable'
              ? 'UNAVAILABLE'
              : 'UNVERIFIED',
    });
  }

  // Jurisdiction-specific transparency warning
  if (jurisdiction.id === 'other_state_ut') {
    warnings.push({
      id: 'jurisdiction_unverified',
      level: 'alert',
      title: 'State/UT-specific portals and fees not individually catalogued',
      message:
        'Only Central baseline rules are verified for this selection. Do not assume fees, deadlines, or state portals — verify directly through india.gov.in and your State/UT department notice.',
      tag: 'UNAVAILABLE',
    });
  } else if (jurisdiction.tag === 'STATE_VARIES') {
    warnings.push({
      id: 'jurisdiction_state_varies',
      level: 'info',
      title: `${jurisdiction.name} local fees and SLAs vary by department`,
      message: `${jurisdiction.cscFeeNote} ${jurisdiction.slaNote}`,
      tag: 'STATE_VARIES',
    });
  }

  // Lifetime update limit branching (UIDAI rules)
  const parsedPrior =
    input.priorUpdatesCount === '' ? null : Number(input.priorUpdatesCount);

  let limitAlert = null;
  if (input.mismatchType === 'dob' && parsedPrior !== null && parsedPrior >= 1) {
    limitAlert = {
      id: 'uidai_dob_limit_reached',
      level: 'alert',
      title: 'Standard Aadhaar Date of Birth update limit may be reached',
      message:
        'UIDAI generally allows only 1 standard DoB update in a lifetime. Stop submitting repeat requests at local kiosks; review the official UIDAI Regional Office exception-handling procedure with original statutory birth proof.',
      tag: 'VERIFIED',
    };
    warnings.push(limitAlert);
  } else if (input.mismatchType === 'name' && parsedPrior !== null && parsedPrior >= 2) {
    limitAlert = {
      id: 'uidai_name_limit_reached',
      level: 'alert',
      title: 'Standard Aadhaar Name update limit may be reached',
      message:
        'UIDAI generally permits up to 2 standard name updates in a lifetime. Additional changes typically require a Regional Office exception request with Gazette notification or statutory proof.',
      tag: 'VERIFIED',
    };
    warnings.push(limitAlert);
  }

  // Special cross-scheme bank/DBT nuances
  if (input.mismatchType === 'bank_detail' && scheme.id === 'pmjay') {
    warnings.push({
      id: 'pmjay_no_cash_dbt',
      level: 'info',
      title: 'PM-JAY is cashless care — bank seeding is usually not required',
      message:
        'Ayushman Bharat PM-JAY provides cashless hospital coverage rather than cash transfers into a bank account. If someone asks for your bank OTP or fee for "PM-JAY bank seeding", treat it as suspicious.',
      tag: 'VERIFIED',
    });
  }

  if (input.mismatchType === 'bank_detail' && scheme.id !== 'pmjay') {
    warnings.push({
      id: 'npci_single_active_account',
      level: 'warning',
      title: 'One active NPCI DBT bank account across schemes',
      message:
        'Changing your NPCI Aadhaar-seeded bank account redirects Aadhaar-based DBT credits for OTHER schemes too (such as LPG subsidy, PM-KISAN, or scholarships) to the newly seeded bank.',
      tag: 'VERIFIED',
    });
  }

  if (input.mismatchType === 'bank_detail' && scheme.id === 'pds_ration') {
    warnings.push({
      id: 'pds_grain_vs_dbt',
      level: 'info',
      title: 'Check whether your State/UT uses grain or cash DBT',
      message:
        'Most states issue physical food grains via Fair Price Shops rather than bank transfers. Bank/NPCI mismatch rules only apply if your State/UT operates DBT cash transfers for PDS.',
      tag: 'STATE_VARIES',
    });
  }

  // Channel-specific guidance
  const channelGuidance = getChannelGuidance(input.channelId, input.mismatchType);

  // Follow-up steps + optional RBI Ombudsman 30-day milestone (without inventing SLAs)
  const followUpSteps = buildFollowUpSteps({
    mismatch,
    scheme,
    jurisdiction,
    submissionDate: input.submissionDate,
    asOfDate,
  });

  // Collect all unique official sources referenced by this route
  const sourceIdSet = new Set([
    ...mismatch.sourceIds,
    ...scheme.sourceIds,
    ...jurisdiction.sourceIds,
    ...agencies.flatMap((a) => a.sourceIds),
    'cpgrams_portal',
  ]);
  if (input.mismatchType === 'bank_detail') {
    sourceIdSet.add('rbi_ombudsman');
  }
  const sources = getSourcesByIds(Array.from(sourceIdSet), asOfDate);

  // Highlight any expired or stale sources transparently
  const expiredSources = sources.filter((s) => s.freshness.isExpired);
  if (expiredSources.length > 0) {
    warnings.push({
      id: 'expired_source_notice',
      level: 'alert',
      title: 'One or more linked references are past their validUntil date',
      message: `Re-verify current rules/fees on official portals for: ${expiredSources
        .map((s) => s.title)
        .join('; ')}.`,
      tag: 'EXPIRED',
    });
  }

  // Build evidence checklist augmented with scheme-specific check
  const checklist = [
    ...mismatch.evidenceChecklist,
    {
      id: `scheme_${scheme.id}_ref`,
      label: `Current ${scheme.name} acknowledgement / status note (redact full ID numbers and OTPs before sharing)`,
      required: false,
    },
  ];

  // Build escalation pathway
  const escalation = buildEscalationPlan({
    jurisdiction,
    mismatchType: input.mismatchType,
    submissionDate: input.submissionDate,
    asOfDate,
  });

  return {
    ok: true,
    fieldErrors: {},
    input,
    jurisdiction,
    scheme,
    mismatch,
    channelGuidance,
    agencies,
    warnings,
    limitAlert,
    checklist,
    followUpSteps,
    escalation,
    sources,
    schemeMismatchNote: scheme.typicalMismatchNotes[input.mismatchType] || '',
    credentialSafetyRules: CREDENTIAL_SAFETY_RULES,
    lastReviewed: HUB_META.lastReviewed,
    noLiveIntegrationNotice: HUB_META.noLiveIntegrationNotice,
  };
}

export function getChannelGuidance(channelId, mismatchType) {
  switch (channelId) {
    case 'online_self_service':
      if (mismatchType === 'dob' || mismatchType === 'name') {
        return {
          title: 'Online self-service (check agency eligibility first)',
          note:
            'While address updates and PoI/PoA Document Updates work online on myAadhaar, many Name/DoB corrections or bank NPCI consent forms require an in-person visit with original proof. Verify live eligibility directly on the official portal.',
          feeReminder: '₹0 extra agent fee when submitting directly on official .gov.in / .nic.in portals.',
        };
      }
      return {
        title: 'Online self-service (lowest-cost, safest)',
        note:
          'Log in directly on myAadhaar, PFMS, Protean/UTIITSL, or your scheme portal by typing the official URL yourself. Never click SMS/WhatsApp shortened links.',
        feeReminder: 'Avoids intermediary fees; official statutory fees (if any) are shown at checkout.',
      };
    case 'aadhaar_seva_kendra':
      return {
        title: 'Authorised Aadhaar Seva Kendra (ASK)',
        note:
          'Carry original supporting documents (Birth Certificate / 10th Certificate / Passport / PoA). Review the operator’s preview screen letter-by-letter BEFORE biometric confirmation, and collect the printed URN slip.',
        feeReminder: 'Standard UIDAI centre demographic update fee: ₹75 (₹125 with biometrics). Pay only against an official receipt.',
      };
    case 'bank_branch':
      return {
        title: 'Home Bank Branch Counter',
        note:
          'Request the free "Aadhaar Seeding / NPCI DBT Mapping Consent Form" (or KYC Correction Form for name mismatches). Ensure the clerk confirms active status (not dormant/frozen) and stamps your dated acknowledgement.',
        feeReminder: '₹0 (free) for KYC correction and NPCI DBT seeding consent.',
      };
    case 'csc_assisted':
      return {
        title: 'Authorised CSC / State Service Kiosk (Setu / e-Sevai / JSK / Grama One)',
        note:
          'Use only authorised centres displaying official registration. Type sensitive details yourself where possible, never share your OTP/PIN to be written down on paper, and demand a printed acknowledgement receipt with reference number.',
        feeReminder: 'Kiosk facilitation fees vary by State/UT circular — confirm official rate before paying.',
      };
    case 'scheme_nodal_office':
      return {
        title: 'Block / Taluka / District Scheme Nodal Officer',
        note:
          'Bring self-attested copies of your updated anchor documents (updated e-Aadhaar, bank passbook, PFMS failure screenshot, and prior URN slip). Request written diary/inward number for tracking.',
        feeReminder: '₹0 government fee for nodal officer verification/re-sync.',
      };
    default:
      return {
        title: 'Official Channel',
        note: 'Select a valid submission channel to view preparation advice.',
        feeReminder: 'Verify applicable fees on official portals only.',
      };
  }
}

export function buildFollowUpSteps({
  mismatch,
  scheme,
  jurisdiction,
  submissionDate = '',
  asOfDate = HUB_META.lastReviewed,
}) {
  const steps = [
    {
      id: 'step_verify_source_doc',
      label: 'Confirm your single legal "source of truth" document and keep a masked copy (hide full ID numbers when sharing).',
      stage: 'Before submitting',
    },
    {
      id: 'step_capture_receipt',
      label: 'Save the official dated acknowledgement / URN / inward slip immediately (do not rely on verbal assurances).',
      stage: 'On submission',
    },
    {
      id: 'step_check_upstream',
      label:
        mismatch.id === 'bank_detail'
          ? 'Re-check myAadhaar "Bank Seeding Status" directly after 2–7 working days to confirm NPCI mapping shows Active on your intended bank.'
          : 'Re-check the upstream agency portal directly using your official acknowledgement number until the corrected spelling/date/address reflects.',
      stage: 'After upstream update',
    },
    {
      id: 'step_sync_scheme',
      label: `Trigger e-KYC refresh or request re-verification on ${scheme.name} (${scheme.authorityLabel}) once upstream records match.`,
      stage: 'Downstream sync',
    },
    {
      id: 'step_verify_pfms_or_slip',
      label:
        scheme.id === 'pmjay'
          ? 'Confirm updated Ayushman card e-KYC on beneficiary.nha.gov.in (no live lookup exists on Civic Help Setu).'
          : 'Re-check status directly on PFMS (Know Your Payment) or the scheme portal. Do not assume approval without official confirmation.',
      stage: 'Final verification',
    },
    {
      id: 'step_escalate_if_stalled',
      label: `If unresolved beyond the department’s published acknowledgement timeline, escalate free via ${jurisdiction.grievancePortalName}.`,
      stage: 'If stalled',
    },
  ];

  // If user entered a valid submission date, compute purely informational elapsed days (NO invented SLA guarantee)
  const subMs = parseIsoUtc(submissionDate);
  const asOfMs = parseIsoUtc(asOfDate);
  if (subMs !== null && asOfMs !== null) {
    const elapsedDays = Math.floor((asOfMs - subMs) / MS_PER_DAY);
    if (elapsedDays >= 0) {
      const bankNote =
        mismatch.id === 'bank_detail'
          ? elapsedDays >= 30
            ? `Elapsed ${elapsedDays} days since ${submissionDate}: the general 30-day wait window after a written bank complaint for RBI CMS Ombudsman escalation has passed (verify your bank complaint acknowledgement date).`
            : `Elapsed ${elapsedDays} days since ${submissionDate}. RBI CMS Ombudsman generally applies after 30 days from a written bank complaint (earliest eligible date if complaint filed on ${submissionDate}: ${addDaysIso(submissionDate, 30)}).`
          : `Elapsed ${elapsedDays} days since ${submissionDate}. Check the department’s own acknowledgement slip for its notified turnaround date (no nationwide SLA is assumed here).`;
      steps.push({
        id: 'step_elapsed_reference',
        label: bankNote,
        stage: 'Date reference',
      });
    }
  }

  return steps;
}

function addDaysIso(isoDate, days) {
  const ms = parseIsoUtc(isoDate);
  if (ms === null) return '';
  return new Date(ms + days * MS_PER_DAY).toISOString().slice(0, 10);
}

export function buildEscalationPlan({
  jurisdiction,
  mismatchType,
  submissionDate = '',
  asOfDate = HUB_META.lastReviewed,
}) {
  const channels = [
    {
      id: 'esc_dept_nodal',
      level: 'Level 1 — Issuing Office / Bank Branch',
      name:
        mismatchType === 'bank_detail'
          ? 'Bank Branch Manager & Bank Nodal Grievance Officer'
          : 'Authorised Update Centre / Block or District Nodal Officer',
      cost: '₹0 (free)',
      note: 'Always submit a written complaint and retain a stamped copy or ticket ID before escalating higher.',
      url: '',
    },
    {
      id: 'esc_state_portal',
      level: 'Level 2 — State / UT Grievance Portal',
      name: jurisdiction.grievancePortalName,
      cost: '₹0 (free)',
      note: jurisdiction.slaNote,
      url: safeHttpUrl(jurisdiction.grievancePortalUrl),
    },
    {
      id: 'esc_cpgrams',
      level: 'Level 3 — Central Grievance Portal (CPGRAMS)',
      name: 'CPGRAMS (DARPG)',
      cost: '₹0 (free)',
      note: 'For unresolved Central ministry/department benefit delays (PM-KISAN, e-Shram, NSP Central schemes, UIDAI).',
      url: 'https://pgportal.gov.in/',
    },
  ];

  if (mismatchType === 'bank_detail') {
    const subMs = parseIsoUtc(submissionDate);
    const asOfMs = parseIsoUtc(asOfDate);
    const elapsedDays =
      subMs !== null && asOfMs !== null && asOfMs >= subMs
        ? Math.floor((asOfMs - subMs) / MS_PER_DAY)
        : null;
    channels.push({
      id: 'esc_rbi_ombudsman',
      level: 'Banking Escalation — RBI Integrated Ombudsman (CMS)',
      name: 'RBI Complaint Management System',
      cost: '₹0 (free)',
      note:
        elapsedDays !== null
          ? elapsedDays >= 30
            ? `30+ days (${elapsedDays} days) elapsed since ${submissionDate}. Eligible to escalate if written complaint was filed with the bank and remains unresolved/unsatisfactory.`
            : `Currently ${elapsedDays} days since ${submissionDate}. Generally wait 30 days after a written bank complaint (or receipt of an unsatisfactory reply) before filing on CMS.`
          : 'Generally requires waiting 30 days after filing a written complaint with the bank (or receiving an unsatisfactory reply).',
      url: 'https://cms.rbi.org.in/',
    });
  }

  return {
    channels,
    safeSubmissionHint:
      'When filing a grievance, attach only masked copies (hide full Aadhaar digits) and never write OTPs, PINs, or passwords in complaint text.',
  };
}

export function validateNotesPrivacy(notes = '') {
  const check = detectSensitiveData(notes);
  return {
    safe: !check.hasSensitive,
    categories: check.categories,
    redactedPreview: redactHubText(notes),
  };
}

export function buildExportText(plan, { notes = '', checkedDocIds = [], checkedStepIds = [] } = {}) {
  if (!plan || !plan.ok) {
    return 'Incomplete plan — fix highlighted input errors before exporting.';
  }
  const { draft: safeData } = redactDraftObject({ notes });
  const lines = [
    HUB_META.title,
    `Last reviewed: ${plan.lastReviewed} | Jurisdiction: ${plan.jurisdiction.name}`,
    `DISCLAIMER: ${HUB_META.disclaimer}`,
    `SAFETY WARNING: ${HUB_META.credentialWarning}`,
    '',
    `Scheme: ${plan.scheme.name}`,
    `Mismatch Type: ${plan.mismatch.label}`,
    `Record Condition: ${plan.input.dataCondition}`,
    `Submission Channel: ${plan.channelGuidance.title}`,
    '',
    'AUTHORITATIVE AGENCIES (IN ORDER):',
    ...plan.agencies.map((a, idx) => `  ${idx + 1}. ${a.name} — ${a.feeSummary} [${a.feeTag}]`),
    '',
    'GOLDEN RULE:',
    `  ${plan.mismatch.goldenRule}`,
    '',
    'EVIDENCE CHECKLIST:',
    ...plan.checklist.map(
      (item) => `  [${checkedDocIds.includes(item.id) ? 'x' : ' '}] ${item.label}`
    ),
    '',
    'FOLLOW-UP STEPS:',
    ...plan.followUpSteps.map(
      (step) => `  [${checkedStepIds.includes(step.id) ? 'x' : ' '}] (${step.stage}) ${step.label}`
    ),
    '',
    'OFFICIAL SOURCES:',
    ...plan.sources.map(
      (s) => `  - ${s.title} (${s.jurisdiction}, verified ${s.lastVerified}) ${s.freshness.badgeLabel}: ${s.safeUrl}`
    ),
  ];

  if (safeData.notes) {
    lines.push('', 'PERSONAL NOTES (REDACTED):', `  ${safeData.notes}`);
  }
  return lines.join('\n');
}

export function buildExportJson(plan, { notes = '', checkedDocIds = [], checkedStepIds = [] } = {}) {
  if (!plan || !plan.ok) return JSON.stringify({ error: 'invalid_plan' }, null, 2);
  const { draft: safeData, redactedFields } = redactDraftObject({ notes });
  return JSON.stringify(
    {
      schema: 'civic-help-setu.beneficiary-data-correction-hub.v1',
      issueId: HUB_META.issueId,
      disclaimer: HUB_META.disclaimer,
      noLiveIntegration: true,
      lastReviewed: plan.lastReviewed,
      jurisdiction: {
        id: plan.jurisdiction.id,
        name: plan.jurisdiction.name,
        tag: plan.jurisdiction.tag,
        lastVerified: plan.jurisdiction.lastVerified,
      },
      scheme: {
        id: plan.scheme.id,
        name: plan.scheme.name,
        portalUrl: safeHttpUrl(plan.scheme.portalUrl),
      },
      mismatchType: plan.mismatch.id,
      dataCondition: plan.input.dataCondition,
      agencies: plan.agencies.map((a) => ({
        id: a.id,
        name: a.name,
        feeSummary: a.feeSummary,
        feeTag: a.feeTag,
        lastVerified: a.lastVerified,
      })),
      warnings: plan.warnings.map((w) => ({
        id: w.id,
        title: w.title,
        tag: w.tag,
      })),
      checkedDocIds: [...checkedDocIds],
      checkedStepIds: [...checkedStepIds],
      sources: plan.sources.map((s) => ({
        id: s.id,
        title: s.title,
        url: s.safeUrl,
        jurisdiction: s.jurisdiction,
        lastVerified: s.lastVerified,
        tag: s.freshness.status,
      })),
      redactedNotes: safeData.notes || '',
      redactedFields,
    },
    null,
    2
  );
}
