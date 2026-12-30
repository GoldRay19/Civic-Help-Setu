import {
  BUSINESS_CATEGORY_OPTIONS,
  DEPARTMENT_SCOPE_OPTIONS,
  DOCUMENT_CATALOG,
  INSPECTION_READINESS_ITEMS,
  JURISDICTIONS,
  OFFICIAL_SOURCES,
  WORKFLOW_GOAL_OPTIONS,
} from './catalog.js';
import {
  LIVE_INTEGRATION,
  RULE_VERSION,
  STALE_AFTER_DAYS,
  addDaysIso,
  diffDaysIso,
  isValidIsoDate,
  todayIsoUtc,
  validateProfile,
} from './schema.js';
import {
  escapeCsvCell,
  maskReferenceLast4,
  sanitizeAndRedactText,
  sanitizeOfficialUrl,
} from './privacy.js';

export const VALID_STATE_IDS = Object.freeze(JURISDICTIONS.map((j) => j.id));

/**
 * Evaluates freshness and trust badge for a single official source record.
 */
export function evaluateSourceFreshness(source, options = {}) {
  const referenceDate = isValidIsoDate(options.referenceDate)
    ? options.referenceDate
    : todayIsoUtc();
  const forceOutdated = Boolean(options.simulateOutdatedSources);
  const forceUnavailable = Boolean(options.simulateUnavailableSources);

  const safeUrl = sanitizeOfficialUrl(source.url);
  if (!safeUrl) {
    return {
      ...source,
      safeUrl: '',
      computedStatus: 'unavailable',
      badge: '[UNAVAILABLE]',
      ageDays: null,
      warning: 'Source URL failed official HTTPS (.gov.in / .nic.in) validation and was hidden.',
    };
  }

  if (forceUnavailable || source.status === 'unavailable') {
    return {
      ...source,
      safeUrl,
      computedStatus: 'unavailable',
      badge: '[UNAVAILABLE]',
      ageDays: null,
      warning:
        source.notes ||
        'Official source data is currently unavailable or unpublished centrally. Confirm directly with your municipal office.',
    };
  }

  if (source.status === 'conflicting') {
    return {
      ...source,
      safeUrl,
      computedStatus: 'conflicting',
      badge: '[CONFLICTING]',
      ageDays: source.lastVerifiedAt ? diffDaysIso(source.lastVerifiedAt, referenceDate) : null,
      warning: 'Conflicting circulars reported; rely only on the latest signed notification from the competent authority.',
    };
  }

  if (!source.lastVerifiedAt || !isValidIsoDate(source.lastVerifiedAt)) {
    return {
      ...source,
      safeUrl,
      computedStatus: 'incomplete',
      badge: '[INCOMPLETE]',
      ageDays: null,
      warning: 'Missing valid verification date; re-verify rules and tariffs on the official portal.',
    };
  }

  const ageDays = diffDaysIso(source.lastVerifiedAt, referenceDate);
  const isStale = forceOutdated || source.status === 'outdated' || (ageDays !== null && ageDays > STALE_AFTER_DAYS);

  if (isStale) {
    return {
      ...source,
      safeUrl,
      computedStatus: 'outdated',
      badge: '[OUTDATED]',
      ageDays,
      warning: forceOutdated
        ? 'Simulated stale-source warning: verification date is treated as older than 180 days. Re-check the live official portal.'
        : `Last verified ${ageDays} days ago (exceeds ${STALE_AFTER_DAYS}-day threshold). Confirm current circular before acting.`,
    };
  }

  return {
    ...source,
    safeUrl,
    computedStatus: 'verified',
    badge: '[VERIFIED]',
    ageDays,
    warning: '',
  };
}

/**
 * Computes renewal reminder milestones, penalty-window warnings, and calendar entries
 * from a user-entered expiry date without guessing missing dates.
 */
export function computeRenewalReminders(expiryDate, referenceDate = todayIsoUtc()) {
  if (!expiryDate || !isValidIsoDate(expiryDate)) {
    return {
      available: false,
      expiryDate: '',
      daysRemaining: null,
      urgency: 'unknown',
      urgencyLabel: 'Enter a valid official expiry date',
      windowStartDate: '',
      latePenaltyStartDate: '',
      milestones: [],
      message: 'No valid expiry date entered. Copy the exact validity date printed on your trade licence or municipal notice.',
    };
  }

  const safeRef = isValidIsoDate(referenceDate) ? referenceDate : todayIsoUtc();
  const daysRemaining = diffDaysIso(safeRef, expiryDate);
  const windowStartDate = addDaysIso(expiryDate, -90);
  const latePenaltyStartDate = addDaysIso(expiryDate, 1);

  const milestones = [
    { offsetDays: -90, label: '90-day renewal window opens', date: windowStartDate },
    { offsetDays: -60, label: '60-day document & NOC check', date: addDaysIso(expiryDate, -60) },
    { offsetDays: -30, label: '30-day official portal renewal target', date: addDaysIso(expiryDate, -30) },
    { offsetDays: -7, label: '7-day urgent buffer before expiry', date: addDaysIso(expiryDate, -7) },
    { offsetDays: 0, label: 'Licence expiry date', date: expiryDate },
    { offsetDays: 1, label: 'Potential late-renewal penalty period begins', date: latePenaltyStartDate },
  ].map((m) => {
    const delta = diffDaysIso(safeRef, m.date);
    return {
      ...m,
      daysFromToday: delta,
      status: delta < 0 ? 'past' : delta === 0 ? 'today' : 'upcoming',
    };
  });

  let urgency = 'on_track';
  let urgencyLabel = 'On track (more than 90 days left)';
  let message = `Approximately ${daysRemaining} days remain until expiry. Prepare supporting records ahead of the 90-day window starting ${windowStartDate}.`;

  if (daysRemaining < 0) {
    urgency = 'overdue';
    urgencyLabel = `Overdue by ${Math.abs(daysRemaining)} day(s)`;
    message = `This expiry date passed ${Math.abs(daysRemaining)} day(s) ago. Check your official ULB portal immediately for late-renewal fees, grace circulars, or enforcement risk.`;
  } else if (daysRemaining === 0) {
    urgency = 'urgent';
    urgencyLabel = 'Expires today';
    message = 'Licence expires today. Confirm payment receipt generation on the official municipal portal.';
  } else if (daysRemaining <= 30) {
    urgency = 'urgent';
    urgencyLabel = `Urgent (${daysRemaining} day(s) left)`;
    message = `Less than 30 days remain before ${expiryDate}. Complete renewal payment and keep the acknowledgement receipt offline.`;
  } else if (daysRemaining <= 90) {
    urgency = 'window_open';
    urgencyLabel = `Renewal window open (${daysRemaining} day(s) left)`;
    message = `You are inside the typical 90-day renewal window (${windowStartDate} to ${expiryDate}). Verify any conditional NOC renewals before paying.`;
  }

  return {
    available: true,
    expiryDate,
    daysRemaining,
    urgency,
    urgencyLabel,
    windowStartDate,
    latePenaltyStartDate,
    milestones,
    message,
  };
}

/**
 * Pure deterministic planner for Issue #6455.
 */
export function buildTradeLicencePlan(rawProfile = {}, options = {}) {
  const referenceDate = isValidIsoDate(options.referenceDate)
    ? options.referenceDate
    : todayIsoUtc();
  const checkedDocSet = new Set(Array.isArray(options.checkedDocs) ? options.checkedDocs : []);
  const conditionStatusMap =
    options.conditionStatuses && typeof options.conditionStatuses === 'object'
      ? options.conditionStatuses
      : {};
  const deficiencies = Array.isArray(options.deficiencies) ? options.deficiencies : [];

  const validation = validateProfile(rawProfile, VALID_STATE_IDS);
  const profile = validation.profile;

  const jurisdiction =
    JURISDICTIONS.find((j) => j.id === profile.stateId) ||
    JURISDICTIONS.find((j) => j.id === 'other_unlisted');
  const department =
    DEPARTMENT_SCOPE_OPTIONS.find((d) => d.id === profile.departmentScope) ||
    DEPARTMENT_SCOPE_OPTIONS[0];
  const workflowGoal =
    WORKFLOW_GOAL_OPTIONS.find((g) => g.id === profile.workflowGoal) ||
    WORKFLOW_GOAL_OPTIONS[1];
  const businessCategory =
    BUSINESS_CATEGORY_OPTIONS.find((c) => c.id === profile.businessCategory) ||
    BUSINESS_CATEGORY_OPTIONS[0];

  // Trigger flags for conditional NOCs & documents
  const triggers = {
    fire:
      profile.handlesHazardousOrFlammable ||
      profile.businessCategory === 'hazardous_chemical' ||
      profile.businessCategory === 'warehousing_logistics' ||
      (profile.businessCategory === 'food_hospitality' && profile.areaBand !== 'under_500_sqft') ||
      profile.areaBand === 'over_2500_sqft',
    food: profile.servesPreparedFood || profile.businessCategory === 'food_hospitality',
    pollution:
      profile.handlesHazardousOrFlammable ||
      profile.businessCategory === 'light_manufacturing' ||
      profile.businessCategory === 'hazardous_chemical',
    power:
      profile.usesInstalledPower ||
      profile.businessCategory === 'light_manufacturing' ||
      profile.businessCategory === 'hazardous_chemical',
  };

  // Evaluate official sources linked to this jurisdiction and category
  const activeSourceIds = new Set([
    ...jurisdiction.sourceIds,
    ...businessCategory.defaultSources,
    ...(triggers.food ? ['src_fssai'] : []),
    'src_udyam',
  ]);
  const evaluatedSources = OFFICIAL_SOURCES.filter((src) => activeSourceIds.has(src.id)).map((src) =>
    evaluateSourceFreshness(src, {
      referenceDate,
      simulateOutdatedSources: profile.simulateOutdatedSources,
      simulateUnavailableSources: profile.simulateUnavailableSources,
    }),
  );

  const allSourcesEvaluated = OFFICIAL_SOURCES.map((src) =>
    evaluateSourceFreshness(src, {
      referenceDate,
      simulateOutdatedSources: profile.simulateOutdatedSources,
      simulateUnavailableSources: profile.simulateUnavailableSources,
    }),
  );

  const hasOutdatedSource = evaluatedSources.some((s) => s.computedStatus === 'outdated');
  const hasUnavailableSource = evaluatedSources.some(
    (s) => s.computedStatus === 'unavailable' || s.computedStatus === 'incomplete',
  );
  const hasConflictingSource = evaluatedSources.some((s) => s.computedStatus === 'conflicting');

  // Filter documents based on occupancy, goal, and category triggers
  const documents = DOCUMENT_CATALOG.filter((doc) => {
    if (doc.condition && doc.condition !== profile.occupancyType) return false;
    if (doc.goals && !doc.goals.includes(profile.workflowGoal)) return false;
    if (doc.triggerFlag && !triggers[doc.triggerFlag]) return false;
    return true;
  }).map((doc) => ({
    ...doc,
    checked: checkedDocSet.has(doc.id),
  }));

  const mandatoryDocs = documents.filter((d) => d.tier === 'mandatory');
  const mandatoryDoneCount = mandatoryDocs.filter((d) => d.checked).length;

  // Conditional approval checklist (base + category + trigger flags)
  const conditionMap = new Map();
  for (const cond of businessCategory.extraConditions) {
    conditionMap.set(cond.id, cond);
  }
  if (triggers.fire && !conditionMap.has('cond_fire_haz')) {
    conditionMap.set('cond_fire_trigger', {
      id: 'cond_fire_trigger',
      title: 'Check State Fire Service NOC applicability for premises size / seating / stock',
      role: 'municipal_authority',
      trigger: 'Triggered by area band, food seating, warehousing, or flammable stock',
    });
  }
  if (triggers.food && !conditionMap.has('cond_fssai')) {
    conditionMap.set('cond_food_trigger', {
      id: 'cond_food_trigger',
      title: 'FSSAI Food Safety Registration / Licence active for premises',
      role: 'applicant_preparation',
      trigger: 'Triggered by prepared-food activity toggle',
    });
  }
  if (triggers.pollution && !conditionMap.has('cond_spcb_mfg') && !conditionMap.has('cond_spcb_haz')) {
    conditionMap.set('cond_spcb_trigger', {
      id: 'cond_spcb_trigger',
      title: 'Verify SPCB / DPCC environmental consent (CTE/CTO) requirement',
      role: 'municipal_authority',
      trigger: 'Triggered by manufacturing or hazardous material flags',
    });
  }
  if (triggers.power && !conditionMap.has('cond_machine_hp')) {
    conditionMap.set('cond_power_trigger', {
      id: 'cond_power_trigger',
      title: 'Confirm electrical load / machinery HP declaration & safety certificate',
      role: 'professional_certification',
      trigger: 'Triggered by installed electric power / motors',
    });
  }
  if (profile.occupancyType === 'rented') {
    conditionMap.set('cond_landlord_noc', {
      id: 'cond_landlord_noc',
      title: 'Valid lease period and signed landlord NOC covering trade expiry window',
      role: 'applicant_preparation',
      trigger: 'Triggered by rented premises occupancy',
    });
  }

  const conditions = [...conditionMap.values()].map((cond) => ({
    ...cond,
    status: conditionStatusMap[cond.id] || 'pending',
  }));
  const clearedConditionsCount = conditions.filter(
    (c) => c.status === 'evidence_ready' || c.status === 'authority_cleared',
  ).length;

  // Ordered 6-stage pathway
  const pathway = [
    {
      step: 1,
      title: 'Land-use & Trade Classification Check',
      role: 'municipal_authority',
      detail: `Verify that "${businessCategory.label}" is permissible in your zone/road under ${jurisdiction.statute}.`,
    },
    {
      step: 2,
      title: 'Official Portal Identification',
      role: 'applicant_preparation',
      detail: `Confirm authority (${jurisdiction.authority}) and department wing (${department.label}). Avoid third-party broker lookalike sites.`,
    },
    {
      step: 3,
      title: 'Document & Conditional NOC Preparation',
      role: 'applicant_preparation',
      detail: `${mandatoryDocs.length} mandatory document items and ${conditions.length} conditional approval checks identified for your selection.`,
    },
    {
      step: 4,
      title: 'Technical Layout / Certificates (if triggered)',
      role: 'professional_certification',
      detail: triggers.power || triggers.pollution || triggers.fire
        ? 'Engage a registered architect, chartered engineer, or licensed fire/safety agency for required technical certificates.'
        : 'Confirm with your ULB whether a simple key plan sketch suffices or professional stamping is required.',
    },
    {
      step: 5,
      title: 'Departmental Scrutiny & Field Inspection',
      role: 'municipal_authority',
      detail: businessCategory.inspectionProfile,
    },
    {
      step: 6,
      title: 'Official Fee Payment, Grant & Annual Renewal',
      role: 'municipal_authority',
      detail: 'Pay only via the official ULB payment gateway, save the digitally signed licence offline, and track the next 90-day renewal window.',
    },
  ];

  // Inspection readiness & deficiency summary
  const inspectionDelta =
    profile.inspectionDate && isValidIsoDate(profile.inspectionDate)
      ? diffDaysIso(referenceDate, profile.inspectionDate)
      : null;

  const deficiencyNoticeDelta =
    profile.noticeDueDate && isValidIsoDate(profile.noticeDueDate)
      ? diffDaysIso(referenceDate, profile.noticeDueDate)
      : null;

  const deficiencySummary = {
    total: deficiencies.length,
    open: deficiencies.filter((d) => d.status === 'open').length,
    preparing: deficiencies.filter((d) => d.status === 'preparing').length,
    ready: deficiencies.filter((d) => d.status === 'ready_for_portal').length,
    resolved: deficiencies.filter((d) => d.status === 'resolved_on_portal').length,
    overdueCount: deficiencies.filter(
      (d) =>
        d.dueDate &&
        isValidIsoDate(d.dueDate) &&
        diffDaysIso(referenceDate, d.dueDate) < 0 &&
        d.status !== 'resolved_on_portal',
    ).length,
  };

  // Renewal reminders
  const renewal = computeRenewalReminders(profile.expiryDate, referenceDate);

  // Fee reference (never invents flat amounts!)
  const feeReference = {
    amountInr: null,
    displayEstimate: 'Not published as a universal flat fee — confirm exact tariff in official ULB schedule.',
    basis: jurisdiction.feeBasisSummary,
    factors: [
      { label: 'Covered Carpet Area', value: profile.areaBand.replace(/_/g, ' ') },
      { label: 'Trade Risk Category', value: businessCategory.label },
      { label: 'Installed Electric Power / Machinery', value: triggers.power ? 'Applies (confirm HP slab)' : 'Not flagged (verify on portal)' },
      { label: 'Premises Zone / Road Class', value: 'Confirm official ward/road multiplier on ULB portal' },
      { label: 'Late Renewal Surcharge', value: 'Check official grace period & penalty circular after expiry' },
    ],
    mythWarning:
      'There is no nationwide flat fee (such as a universal "Rs. 500 trade licence fee"). Always rely on the official tariff schedule published by your municipal corporation.',
    statusBadge: hasUnavailableSource
      ? '[UNAVAILABLE]'
      : hasOutdatedSource
        ? '[OUTDATED]'
        : '[VERIFIED]',
  };

  // Traceable 4-step Grievance & Escalation Path
  const grievanceLadder = [
    {
      level: 1,
      title: 'Zonal Licensing / Health Desk or Ward CFC',
      authority: `${jurisdiction.authority} — ${department.label}`,
      url: sanitizeOfficialUrl(jurisdiction.portalUrl),
      when: 'For portal glitches, unclear deficiency memos, pending site inspection scheduling, or payment receipt reconciliation.',
      keepReady: 'Masked token/application reference (last 4 digits shown here only), submission date, and screenshot of portal status.',
    },
    {
      level: 2,
      title: 'Municipal Appellate / Supervisory Authority',
      authority: jurisdiction.appellateAuthority,
      url: sanitizeOfficialUrl(jurisdiction.portalUrl),
      when: 'When the zonal desk does not respond within the notified Citizens Charter window or when you dispute a rejection/deficiency order.',
      keepReady: 'Written appeal referencing the deficiency memo date, statutory section cited, and point-wise evidence index.',
    },
    {
      level: 3,
      title: 'State Service-Delivery Guarantee / Ombudsman',
      authority:
        profile.stateId === 'karnataka_bengaluru'
          ? 'Karnataka Sakala Services Commission'
          : 'State Right to Public Services Commission / Municipal Ombudsman (where notified)',
      url:
        profile.stateId === 'karnataka_bengaluru'
          ? 'https://sakala.kar.nic.in'
          : sanitizeOfficialUrl(jurisdiction.portalUrl),
      when: 'When published SLA timelines are breached without written reasons or a valid deficiency hold.',
      keepReady: 'Acknowledgement date, elapsed working days, and copy of Level 1/2 escalation references.',
    },
    {
      level: 4,
      title: 'CPGRAMS (Central Grievance Portal Reference)',
      authority: 'DARPG — Centralized Public Grievance Redress & Monitoring System',
      url: 'https://pgportal.gov.in',
      when: 'Use as a formal escalation reference if municipal/state channels remain unresponsive (note: trade licensing is a state/ULB subject and may be forwarded).',
      keepReady: 'Concise factual timeline without uploading raw identity documents unnecessarily.',
    },
  ];

  // Warnings strip
  const warnings = [];
  if (hasUnavailableSource) {
    warnings.push({
      level: 'warning',
      code: 'SOURCE_UNAVAILABLE',
      text: 'One or more official municipal tariff or timeline records are unavailable centrally. Missing details are shown honestly rather than guessed.',
    });
  }
  if (hasOutdatedSource) {
    warnings.push({
      level: 'warning',
      code: 'SOURCE_OUTDATED',
      text: 'At least one linked source was verified more than 180 days ago. Confirm active circulars on the official portal before paying fees.',
    });
  }
  if (hasConflictingSource) {
    warnings.push({
      level: 'danger',
      code: 'SOURCE_CONFLICTING',
      text: 'Conflicting guidance detected among linked records. Rely strictly on the latest signed municipal notification.',
    });
  }
  if (businessCategory.riskTier === 'critical' || triggers.fire) {
    warnings.push({
      level: 'danger',
      code: 'SAFETY_CLEARANCE_REQUIRED',
      text: 'High-risk / fire-sensitive trade indicators detected. Do not commence restricted operations without official Fire NOC / SPCB clearances where legally mandated.',
    });
  }
  if (deficiencySummary.overdueCount > 0 || (deficiencyNoticeDelta !== null && deficiencyNoticeDelta < 0)) {
    warnings.push({
      level: 'danger',
      code: 'DEFICIENCY_OVERDUE',
      text: 'A logged deficiency response due date has passed. Check your official municipal portal immediately for show-cause or closure consequences.',
    });
  }

  return {
    meta: {
      ruleVersion: RULE_VERSION,
      liveIntegration: LIVE_INTEGRATION,
      referenceDate,
      maskedReferenceHint: maskReferenceLast4(profile.maskedReferenceHint),
    },
    validation,
    profile,
    jurisdiction,
    department,
    workflowGoal,
    businessCategory,
    triggers,
    pathway,
    documents,
    mandatoryStats: {
      completed: mandatoryDoneCount,
      total: mandatoryDocs.length,
    },
    conditions,
    conditionStats: {
      cleared: clearedConditionsCount,
      total: conditions.length,
    },
    inspectionItems: INSPECTION_READINESS_ITEMS,
    inspectionDelta,
    deficiencyNoticeDelta,
    deficiencySummary,
    renewal,
    feeReference,
    grievanceLadder,
    sources: evaluatedSources,
    allSources: allSourcesEvaluated,
    flags: {
      hasOutdatedSource,
      hasUnavailableSource,
      hasConflictingSource,
    },
    warnings,
  };
}

/**
 * Generates a privacy-safe plain-text grievance draft with redacted references and no PII.
 */
export function buildGrievanceDraftText(plan, extraNotes = '') {
  const safeNotes = sanitizeAndRedactText(extraNotes, { max: 800, multiline: true });
  const lines = [
    'DRAFT MUNICIPAL TRADE LICENCE GRIEVANCE / ESCALATION (NOT SUBMITTED)',
    '------------------------------------------------------------------',
    `Jurisdiction: ${plan.jurisdiction.label}`,
    `Authority: ${plan.jurisdiction.authority}`,
    `Department / Wing: ${plan.department.label}`,
    `Workflow Track: ${plan.workflowGoal.label}`,
    `Business Category: ${plan.businessCategory.label}`,
    `Reference (masked last 4 only): ${plan.meta.maskedReferenceHint || 'Not entered'}`,
    `Local Plan Date: ${plan.meta.referenceDate}`,
    '',
    'Issue Summary (review and fill factual dates on official portal):',
    safeNotes || '[Describe the delay, deficiency clarity issue, or fee discrepancy without sensitive IDs]',
    '',
    'Checklist Attached Separately on Official Portal (do not share publicly):',
    '- Portal acknowledgement receipt copy',
    '- Relevant deficiency memo or inspection notice (if issued)',
    '- Official fee payment reference (if already paid)',
    '',
    'Reminder: Civic Help Setu does not submit grievances or verify eligibility.',
    `Submit only through official portal: ${plan.jurisdiction.portalUrl}`,
  ];
  return lines.join('\n');
}

/**
 * Generates a plain-text summary report export.
 */
export function exportPlanAsText(plan) {
  const lines = [
    'MUNICIPAL TRADE LICENCE TRACKER SUMMARY (CIVIC HELP SETU)',
    `Generated: ${plan.meta.referenceDate} | Rule Version: ${plan.meta.ruleVersion} | Live Integration: ${plan.meta.liveIntegration}`,
    'Disclaimer: General guidance only. Does not submit applications or verify legal/technical eligibility.',
    '',
    `Jurisdiction: ${plan.jurisdiction.label}`,
    `Statute: ${plan.jurisdiction.statute}`,
    `Department Wing: ${plan.department.label}`,
    `Service Track: ${plan.workflowGoal.label}`,
    `Business Category: ${plan.businessCategory.label}`,
    `Masked Reference: ${plan.meta.maskedReferenceHint || 'None'}`,
    `Official Portal: ${plan.jurisdiction.portalUrl}`,
    '',
    `Renewal Status: ${plan.renewal.urgencyLabel}`,
    plan.renewal.available
      ? `Expiry Date: ${plan.renewal.expiryDate} | 90-day Window Start: ${plan.renewal.windowStartDate}`
      : 'Expiry Date: Not set',
    `Mandatory Docs Ready: ${plan.mandatoryStats.completed} / ${plan.mandatoryStats.total}`,
    `Conditional Approvals Ready/Cleared: ${plan.conditionStats.cleared} / ${plan.conditionStats.total}`,
    '',
    'Fee Reference:',
    plan.feeReference.displayEstimate,
    plan.feeReference.basis,
    '',
    'Official Sources & Freshness:',
    ...plan.sources.map(
      (s) => `- ${s.badge} ${s.authority} (${s.jurisdiction}) | Last Verified: ${s.lastVerifiedAt || 'Unavailable'} | ${s.safeUrl || 'URL withheld'}`,
    ),
  ];
  return lines.join('\n');
}

/**
 * Generates formula-injection-safe CSV rows covering documents, conditions, and sources.
 */
export function exportPlanAsCsv(plan) {
  const header = ['Section', 'Item', 'TierOrStatus', 'Role', 'DueOrVerifiedDate', 'SourceOrNotes'];
  const rows = [header];

  for (const doc of plan.documents) {
    rows.push([
      'Document',
      doc.label,
      `${doc.tier} (${doc.checked ? 'ready' : 'pending'})`,
      doc.role,
      '',
      doc.note || '',
    ]);
  }
  for (const cond of plan.conditions) {
    rows.push([
      'Conditional Approval',
      cond.title,
      cond.status,
      cond.role,
      '',
      cond.trigger || '',
    ]);
  }
  for (const src of plan.sources) {
    rows.push([
      'Official Source',
      `${src.authority} — ${src.title}`,
      src.badge,
      src.jurisdiction,
      src.lastVerifiedAt || 'Unavailable',
      src.safeUrl || 'Unavailable',
    ]);
  }
  if (plan.renewal.available) {
    for (const m of plan.renewal.milestones) {
      rows.push(['Renewal Milestone', m.label, m.status, 'applicant_preparation', m.date, '']);
    }
  }

  return rows.map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}

/**
 * Generates a privacy-safe JSON export (explicitly omitting any sensitive raw fields).
 */
export function exportPlanAsJson(plan) {
  return JSON.stringify(
    {
      schema: 'civic-help-setu.municipal-trade-licence-tracker.v1',
      ruleVersion: plan.meta.ruleVersion,
      liveIntegration: false,
      generatedAt: plan.meta.referenceDate,
      jurisdiction: plan.jurisdiction.label,
      statute: plan.jurisdiction.statute,
      portalUrl: plan.jurisdiction.portalUrl,
      department: plan.department.label,
      workflowGoal: plan.workflowGoal.label,
      businessCategory: plan.businessCategory.label,
      maskedReferenceHint: plan.meta.maskedReferenceHint,
      renewal: plan.renewal,
      mandatoryStats: plan.mandatoryStats,
      conditionStats: plan.conditionStats,
      feeReference: plan.feeReference,
      sources: plan.sources.map((s) => ({
        authority: s.authority,
        jurisdiction: s.jurisdiction,
        url: s.safeUrl,
        effectiveDate: s.effectiveDate,
        lastVerifiedAt: s.lastVerifiedAt,
        status: s.computedStatus,
        badge: s.badge,
      })),
    },
    null,
    2,
  );
}

/**
 * Generates an RFC 5545 .ics calendar file containing trade licence renewal reminder milestones.
 */
export function exportRenewalAsIcs(plan) {
  if (!plan.renewal.available) return '';
  const dtStamp = `${plan.meta.referenceDate.replace(/-/g, '')}T000000Z`;
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Civic Help Setu//Trade Licence Renewal Reminders//EN',
    'CALSCALE:GREGORIAN',
  ];

  for (const m of plan.renewal.milestones) {
    const startCompact = m.date.replace(/-/g, '');
    const endCompact = addDaysIso(m.date, 1).replace(/-/g, '');
    const uid = `trade-licence-${m.offsetDays}-${startCompact}@civic-help-setu.local`;
    lines.push(
      'BEGIN:VEVENT',
      `UID:${uid}`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART;VALUE=DATE:${startCompact}`,
      `DTEND;VALUE=DATE:${endCompact}`,
      `SUMMARY:Trade Licence: ${m.label}`,
      `DESCRIPTION:Check official municipal portal (${plan.jurisdiction.portalUrl}). General reminder only — confirm active dates with your ULB.`,
      'END:VEVENT',
    );
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}
