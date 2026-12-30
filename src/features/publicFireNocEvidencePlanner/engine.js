/**
 * Pure, deterministic workflow engine for the Public Fire NOC Application,
 * Renewal and Building Compliance Evidence Planner (#6456).
 *
 * No network calls, no hidden heuristics, zero eligibility certifications.
 */

import {
  BASE_EVIDENCE_ITEMS,
  DISTRICT_DEPARTMENT_SCOPES,
  EMERGENCY_CONTACTS,
  HEIGHT_BANDS,
  JURISDICTIONS,
  OCCUPANCY_GROUPS,
  OFFICIAL_SOURCES,
  ROLE_BOUNDARY_MATRIX,
  WORKFLOW_GOALS,
} from './catalog.js';
import {
  escapeCsvCell,
  maskTrackingReference,
  redactFirePlannerText,
  sanitizeOfficialUrl,
} from './privacy.js';
import {
  DATA_KINDS,
  DEFAULT_DISCLAIMER,
  DEFAULT_REFERENCE_DATE,
  EVIDENCE_ITEM_STATUSES,
  LIVE_INTEGRATION,
  MAX_LOCAL_NOTES,
  MAX_RECTIFICATION_ITEMS,
  RESPONSIBILITY_ROLES,
  RULE_VERSION,
  STALE_AFTER_DAYS,
  daysBetweenIsoDates,
  isValidIsoDate,
  validatePlannerInput,
  validateRectificationItemInput,
  validateReferenceNoteInput,
} from './schema.js';

export function evaluateEmergencyTriage(selectedTriggerIds = []) {
  const active = Array.isArray(selectedTriggerIds) && selectedTriggerIds.length > 0;
  return {
    isEmergency: active,
    triggerCount: active ? selectedTriggerIds.length : 0,
    contacts: EMERGENCY_CONTACTS,
    message: active
      ? 'Possible active fire or life-safety emergency. Evacuate safely and call 101 or 112 immediately — do not wait for any NOC check or paperwork.'
      : 'If you notice active flames, smoke, gas leaks, sparking panels, or locked exits during an alarm, call 101 or 112 immediately.',
  };
}

/**
 * Evaluates a source record's effective freshness relative to `referenceDate`.
 * Automatically flags `verified_current` sources as `outdated` when age > STALE_AFTER_DAYS.
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source) {
    return {
      state: 'unavailable',
      badge: '[UNAVAILABLE]',
      ageDays: null,
      isStale: true,
      isUnavailable: true,
      reason: 'No official source record exists for this selection.',
      cleanUrl: '',
    };
  }

  const cleanUrl = sanitizeOfficialUrl(source.sourceUrl || '');
  if (source.freshnessState === 'unavailable' || !cleanUrl) {
    return {
      state: 'unavailable',
      badge: '[UNAVAILABLE]',
      ageDays: null,
      isStale: true,
      isUnavailable: true,
      reason: 'Verified HTTPS `.gov.in` / `.nic.in` source URL is unavailable in this catalog.',
      cleanUrl: '',
    };
  }

  const ageDays = source.lastVerifiedDate
    ? daysBetweenIsoDates(source.lastVerifiedDate, referenceDate)
    : null;

  if (source.freshnessState === 'conflicting') {
    return {
      state: 'conflicting',
      badge: '[CONFLICTING]',
      ageDays,
      isStale: ageDays !== null && ageDays > STALE_AFTER_DAYS,
      isUnavailable: false,
      reason: source.note || 'Overlapping authority or threshold rules require direct confirmation.',
      cleanUrl,
    };
  }

  if (ageDays === null || !isValidIsoDate(source.lastVerifiedDate)) {
    return {
      state: 'incomplete',
      badge: '[INCOMPLETE]',
      ageDays: null,
      isStale: true,
      isUnavailable: false,
      reason: 'Missing a valid last-verified date. Confirm live guidance on the linked official portal.',
      cleanUrl,
    };
  }

  if (ageDays < 0) {
    return {
      state: 'incomplete',
      badge: '[INCOMPLETE]',
      ageDays,
      isStale: false,
      isUnavailable: false,
      reason: 'Last-verified date is ahead of the selected reference date; treat with caution.',
      cleanUrl,
    };
  }

  if (source.freshnessState === 'outdated' || ageDays > STALE_AFTER_DAYS) {
    return {
      state: 'outdated',
      badge: '[OUTDATED]',
      ageDays,
      isStale: true,
      isUnavailable: false,
      reason: `Last verified ${ageDays} days ago (threshold: ${STALE_AFTER_DAYS} days). Re-check live portal notices before acting.`,
      cleanUrl,
    };
  }

  if (source.freshnessState === 'incomplete') {
    return {
      state: 'incomplete',
      badge: '[INCOMPLETE]',
      ageDays,
      isStale: false,
      isUnavailable: false,
      reason: source.note || 'Covers partial municipal limits or omits fee/SLA schedules.',
      cleanUrl,
    };
  }

  return {
    state: 'verified_current',
    badge: '[VERIFIED]',
    ageDays,
    isStale: false,
    isUnavailable: false,
    reason: `Last verified ${ageDays} days ago against catalog reference date ${referenceDate}.`,
    cleanUrl,
  };
}

export function getSourceById(sourceId) {
  if (!sourceId) return null;
  return OFFICIAL_SOURCES.find((src) => src.id === sourceId) || null;
}

/**
 * Generates the complete jurisdiction-, district-, occupancy-, and workflow-aware plan.
 */
export function buildFireNocPlan(rawInputs, { referenceDate = DEFAULT_REFERENCE_DATE } = {}) {
  const validation = validatePlannerInput(rawInputs);
  const inputs = {
    stateId: validation.valid ? rawInputs.stateId : 'delhi_nct',
    districtScopeId: validation.valid ? rawInputs.districtScopeId : 'municipal_ulb',
    workflowId: validation.valid ? rawInputs.workflowId : 'provisional_noc',
    occupancyId: validation.valid ? rawInputs.occupancyId : 'residential',
    heightBandId: validation.valid ? rawInputs.heightBandId : '15m_to_18_3m',
    lastNocExpiryDate:
      rawInputs?.lastNocExpiryDate && isValidIsoDate(rawInputs.lastNocExpiryDate)
        ? rawInputs.lastNocExpiryDate
        : '',
  };

  const jurisdiction =
    JURISDICTIONS.find((j) => j.id === inputs.stateId) ||
    JURISDICTIONS[JURISDICTIONS.length - 1];
  const districtScope =
    DISTRICT_DEPARTMENT_SCOPES.find((d) => d.id === inputs.districtScopeId) ||
    DISTRICT_DEPARTMENT_SCOPES[0];
  const workflow =
    WORKFLOW_GOALS.find((w) => w.id === inputs.workflowId) || WORKFLOW_GOALS[0];
  const occupancy =
    OCCUPANCY_GROUPS.find((o) => o.id === inputs.occupancyId) || OCCUPANCY_GROUPS[0];
  const heightBand =
    HEIGHT_BANDS.find((h) => h.id === inputs.heightBandId) || HEIGHT_BANDS[0];

  const primarySourceRaw = getSourceById(jurisdiction.primarySourceId);
  const scrutinySourceRaw = getSourceById(jurisdiction.scrutinySourceId);
  const secondarySourceRaw = getSourceById(jurisdiction.secondarySourceId);

  const primarySource = {
    source: primarySourceRaw,
    freshness: evaluateSourceFreshness(primarySourceRaw, referenceDate),
  };
  const scrutinySource = scrutinySourceRaw
    ? {
        source: scrutinySourceRaw,
        freshness: evaluateSourceFreshness(scrutinySourceRaw, referenceDate),
      }
    : null;
  const secondarySource = secondarySourceRaw
    ? {
        source: secondarySourceRaw,
        freshness: evaluateSourceFreshness(secondarySourceRaw, referenceDate),
      }
    : null;

  // Build evidence checklist tailored to workflow + jurisdiction/occupancy/district notes
  const baseItems = BASE_EVIDENCE_ITEMS.filter((item) =>
    item.workflows.includes(workflow.id)
  ).map((item) => {
    const src = getSourceById(item.sourceId);
    const freshness = evaluateSourceFreshness(src, referenceDate);
    return {
      ...item,
      sourceTitle: src ? src.title : 'Unavailable source',
      sourceUrl: freshness.cleanUrl,
      sourceFreshness: freshness,
      lastVerifiedDate: src?.lastVerifiedDate || null,
      effectiveDate: src?.effectiveDate || null,
    };
  });

  // Add state / occupancy / district specific checklist items
  if (jurisdiction.id === 'maharashtra' && workflow.id === 'renewal') {
    const mhSrc = getSourceById('src-mh-fire');
    const mhFresh = evaluateSourceFreshness(mhSrc, referenceDate);
    baseItems.push({
      id: 'ev-mh-form-b',
      workflows: ['renewal'],
      role: RESPONSIBILITY_ROLES.LICENSED_PROFESSIONAL,
      title: 'Bi-Annual Form B Filing (January & July Schedule)',
      whyNeeded:
        'Specific to Maharashtra Fire Prevention Act Sec. 3(1): must be certified by a state-licensed agency every January and July.',
      sourceId: 'src-mh-fire',
      sourceTitle: mhSrc.title,
      sourceUrl: mhFresh.cleanUrl,
      sourceFreshness: mhFresh,
      lastVerifiedDate: mhSrc.lastVerifiedDate,
      effectiveDate: mhSrc.effectiveDate,
    });
  }

  if (jurisdiction.id === 'tamil_nadu' && heightBand.id === 'above_18_3m') {
    const tnSrc = getSourceById('src-tn-tnfrs');
    const tnFresh = evaluateSourceFreshness(tnSrc, referenceDate);
    baseItems.push({
      id: 'ev-tn-msb-panel',
      workflows: [workflow.id],
      role: RESPONSIBILITY_ROLES.COMPETENT_AUTHORITY,
      title: 'Multi-Storeyed Building (MSB) Panel Reference (>18.30m)',
      whyNeeded:
        'Tamil Nadu high-rise proposals above 18.30m require joint MSB Panel scrutiny alongside CMDA / DTCP.',
      sourceId: 'src-tn-tnfrs',
      sourceTitle: tnSrc.title,
      sourceUrl: tnFresh.cleanUrl,
      sourceFreshness: tnFresh,
      lastVerifiedDate: tnSrc.lastVerifiedDate,
      effectiveDate: tnSrc.effectiveDate,
    });
  }

  if (occupancy.id === 'hazardous' || occupancy.id === 'industrial') {
    const indiaCode = getSourceById('src-indiacode');
    const icFresh = evaluateSourceFreshness(indiaCode, referenceDate);
    baseItems.push({
      id: 'ev-parallel-consents',
      workflows: [workflow.id],
      role: RESPONSIBILITY_ROLES.LICENSED_PROFESSIONAL,
      title: 'Confirm Parallel Industrial / Hazardous Consents (PESO / Factory Inspectorate / SPCB)',
      whyNeeded:
        'A Fire NOC does not replace explosives, boiler, chemical-storage, or pollution-control clearances where applicable.',
      sourceId: 'src-indiacode',
      sourceTitle: indiaCode.title,
      sourceUrl: icFresh.cleanUrl,
      sourceFreshness: icFresh,
      lastVerifiedDate: indiaCode.lastVerifiedDate,
      effectiveDate: indiaCode.effectiveDate,
    });
  }

  if (occupancy.id === 'mixed_use') {
    const bis = getSourceById('src-bis-nbc');
    const bisFresh = evaluateSourceFreshness(bis, referenceDate);
    baseItems.push({
      id: 'ev-mixed-compartmentation',
      workflows: [workflow.id],
      role: RESPONSIBILITY_ROLES.LICENSED_PROFESSIONAL,
      title: 'Mixed-Use Compartmentation & Strictest-Occupancy Verification',
      whyNeeded:
        'Mixed-use buildings typically follow the highest-hazard occupancy renewal cycle unless approved fire-rated separation applies.',
      sourceId: 'src-bis-nbc',
      sourceTitle: bis.title,
      sourceUrl: bisFresh.cleanUrl,
      sourceFreshness: bisFresh,
      lastVerifiedDate: bis.lastVerifiedDate,
      effectiveDate: bis.effectiveDate,
    });
  }

  // Expiry reminder check (informational only — never declares building safe/unsafe)
  let expiryStatus = null;
  if (inputs.lastNocExpiryDate) {
    const daysPastExpiry = daysBetweenIsoDates(inputs.lastNocExpiryDate, referenceDate);
    if (daysPastExpiry !== null) {
      if (daysPastExpiry > 0) {
        expiryStatus = {
          kind: 'past_date',
          days: daysPastExpiry,
          label: `Entered expiry date is ${daysPastExpiry} day(s) past reference date ${referenceDate}. Confirm live renewal status on the official portal — an expired date alone does not certify physical safety or danger.`,
        };
      } else {
        const remaining = Math.abs(daysPastExpiry);
        expiryStatus = {
          kind: remaining <= 60 ? 'upcoming_window' : 'active_window',
          days: remaining,
          label:
            remaining <= 60
              ? `Entered expiry date is ${remaining} day(s) away. Consider starting inspection prep and licensed-agency testing early.`
              : `Entered expiry date is ${remaining} day(s) away (informational countdown based on user entry only; not verified).`,
        };
      }
    }
  }

  // Surface honest uncertainty / data-gap warnings
  const uncertaintyWarnings = [];
  if (primarySource.freshness.isUnavailable) {
    uncertaintyWarnings.push(
      'No verified HTTPS `.gov.in` / `.nic.in` portal URL is recorded for the selected state/district. Check services.india.gov.in or your district Fire Station directly.'
    );
  }
  if (primarySource.freshness.isStale && !primarySource.freshness.isUnavailable) {
    uncertaintyWarnings.push(
      `Primary official source (${primarySource.source.title}) is flagged ${primarySource.freshness.badge}: ${primarySource.freshness.reason}`
    );
  }
  if (scrutinySource?.freshness.isStale) {
    uncertaintyWarnings.push(
      `Scrutiny portal (${scrutinySource.source.title}) is flagged ${scrutinySource.freshness.badge}: ${scrutinySource.freshness.reason}`
    );
  }
  if (secondarySource?.freshness.state === 'conflicting') {
    uncertaintyWarnings.push(
      `Jurisdiction overlap warning (${secondarySource.source.title}): ${secondarySource.source.note}`
    );
  }
  if (heightBand.uncertainty) {
    uncertaintyWarnings.push(
      'Height threshold overlap/uncertainty: national NBC 2016 baseline (15m) differs from some municipal high-rise rules (e.g., 18.30m MSB in Tamil Nadu). Confirm measured building height and state bye-law with a registered architect or Fire Officer.'
    );
  }
  if (occupancy.id === 'unsure') {
    uncertaintyWarnings.push(
      'Occupancy group is marked unsure. Do not assume exemption from Fire NOC until confirmed against the sanctioned building plan and State Fire Rules.'
    );
  }
  if (!jurisdiction.feeNote) {
    uncertaintyWarnings.push(
      'Statutory fees are not verified in this offline catalog. Confirm exact fee schedule directly on the official portal before payment.'
    );
  }
  if (districtScope.id === 'cantonment_special' || districtScope.id === 'industrial_estate') {
    uncertaintyWarnings.push(districtScope.extraCheck);
  }

  return {
    ruleVersion: RULE_VERSION,
    referenceDate,
    liveIntegration: LIVE_INTEGRATION,
    dataKind: DATA_KINDS.DERIVED_GUIDANCE,
    disclaimer: DEFAULT_DISCLAIMER,
    validation,
    inputs,
    jurisdiction,
    districtScope,
    workflow,
    occupancy,
    heightBand,
    officialFormLabel: jurisdiction.forms[workflow.id] || 'Confirm form on official portal',
    validityNote:
      jurisdiction.validityGuidance[occupancy.id] ||
      jurisdiction.validityGuidance.unsure,
    primarySource,
    scrutinySource,
    secondarySource,
    expiryStatus,
    checklistItems: baseItems,
    roleBoundaries: ROLE_BOUNDARY_MATRIX,
    uncertaintyWarnings,
    officialSteps: [
      {
        step: 1,
        role: RESPONSIBILITY_ROLES.OWNER_PREPARATION,
        title: 'Confirm exact authority & portal',
        detail: `Verify whether ${jurisdiction.authorityName} or a local body under "${districtScope.label}" holds jurisdiction.`,
      },
      {
        step: 2,
        role: RESPONSIBILITY_ROLES.LICENSED_PROFESSIONAL,
        title: 'Obtain technical drawings & certificates',
        detail: 'Have a registered architect, fire-protection engineer, or licensed agency prepare any required drawings, calculations, or Form B certificate.',
      },
      {
        step: 3,
        role: RESPONSIBILITY_ROLES.OWNER_PREPARATION,
        title: 'Submit officially outside Civic Help Setu',
        detail: `Prepare "${jurisdiction.forms[workflow.id] || 'official form'}" and file it ONLY on the official government portal or authorized Fire Office counter. Save your official diary/acknowledgement number privately.`,
      },
      {
        step: 4,
        role: RESPONSIBILITY_ROLES.COMPETENT_AUTHORITY,
        title: 'Statutory inspection & official decision',
        detail: 'The competent Fire Officer conducts inspection, issues any deficiency/show-cause memo, and alone decides grant, renewal, refusal, or closure.',
      },
    ],
  };
}

export function computeChecklistSummary(checklistItems = [], statusMap = {}) {
  const counts = {
    total: checklistItems.length,
    ready: 0,
    pending: 0,
    needs_professional: 0,
    not_applicable: 0,
  };
  for (const item of checklistItems) {
    const raw = statusMap?.[item.id];
    const status = EVIDENCE_ITEM_STATUSES.includes(raw) ? raw : 'pending';
    counts[status] += 1;
  }
  const activeTotal = Math.max(counts.total - counts.not_applicable, 0);
  const readyPct = activeTotal === 0 ? 0 : Math.round((counts.ready / activeTotal) * 100);
  return { ...counts, activeTotal, readyPct };
}

export function filterOfficialSources(
  sources = OFFICIAL_SOURCES,
  { freshnessFilter = 'all', query = '', referenceDate = DEFAULT_REFERENCE_DATE } = {}
) {
  const normQuery = String(query || '').trim().toLowerCase();
  return sources
    .map((source) => ({
      source,
      freshness: evaluateSourceFreshness(source, referenceDate),
    }))
    .filter(({ source, freshness }) => {
      if (freshnessFilter === 'sample') {
        if (source.dataKind !== DATA_KINDS.ILLUSTRATIVE_SAMPLE) return false;
      } else if (freshnessFilter !== 'all') {
        if (freshness.state !== freshnessFilter) return false;
      }
      if (!normQuery) return true;
      const haystack = `${source.title} ${source.authority} ${source.jurisdictionLabel} ${source.note}`.toLowerCase();
      return haystack.includes(normQuery);
    });
}

export function addRectificationItem(existing = [], rawInput = {}) {
  const validation = validateRectificationItemInput(rawInput);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors, nextItems: existing };
  }
  if (existing.length >= MAX_RECTIFICATION_ITEMS) {
    return {
      ok: false,
      errors: [`Limit of ${MAX_RECTIFICATION_ITEMS} local rectification entries reached.`],
      nextItems: existing,
    };
  }
  const item = {
    id: `rect-${Date.now()}-${existing.length + 1}`,
    memoPoint: redactFirePlannerText(rawInput.memoPoint || 'Memo Point', {
      max: 60,
      multiline: false,
    }),
    deficiencyTitle: redactFirePlannerText(rawInput.deficiencyTitle, {
      max: 140,
      multiline: false,
    }),
    actionPlan: redactFirePlannerText(rawInput.actionPlan, {
      max: 600,
      multiline: true,
    }),
    ownerRole: Object.values(RESPONSIBILITY_ROLES).includes(rawInput.ownerRole)
      ? rawInput.ownerRole
      : RESPONSIBILITY_ROLES.OWNER_PREPARATION,
    dueDate: rawInput.dueDate && isValidIsoDate(rawInput.dueDate) ? rawInput.dueDate : '',
    status: rawInput.status || 'open',
    dataKind: DATA_KINDS.LOCAL_NOTE_UNVERIFIED,
  };
  return { ok: true, errors: [], item, nextItems: [item, ...existing] };
}

export function createReferenceNote(rawInput = {}, existing = [], referenceDate = DEFAULT_REFERENCE_DATE) {
  const validation = validateReferenceNoteInput(rawInput);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors, nextNotes: existing };
  }
  if (existing.length >= MAX_LOCAL_NOTES) {
    return {
      ok: false,
      errors: [`Limit of ${MAX_LOCAL_NOTES} local notes reached. Remove an old note first.`],
      nextNotes: existing,
    };
  }
  const note = {
    id: `note-${Date.now()}-${existing.length + 1}`,
    buildingLabel: redactFirePlannerText(rawInput.buildingLabel, {
      max: 100,
      multiline: false,
    }),
    maskedTrackingRef: maskTrackingReference(rawInput.trackingRef || ''),
    notedDate:
      rawInput.notedDate && isValidIsoDate(rawInput.notedDate)
        ? rawInput.notedDate
        : referenceDate,
    noteText: redactFirePlannerText(rawInput.noteText, { max: 1000, multiline: true }),
    dataKind: DATA_KINDS.LOCAL_NOTE_UNVERIFIED,
  };
  return { ok: true, errors: [], note, nextNotes: [note, ...existing] };
}

export function buildBriefText(plan, evidenceStatus = {}, rectificationItems = [], localNotes = []) {
  const summary = computeChecklistSummary(plan.checklistItems, evidenceStatus);
  const lines = [
    'PUBLIC FIRE NOC APPLICATION, RENEWAL & EVIDENCE PLANNER BRIEF',
    '=============================================================',
    `Rule Version: ${plan.ruleVersion}`,
    `Reference Date: ${plan.referenceDate}`,
    `Live Government Integration: ${plan.liveIntegration ? 'YES' : 'NO (Offline Guidance Only)'}`,
    '',
    'NOTICE:',
    plan.disclaimer,
    '',
    `State / Jurisdiction: ${plan.jurisdiction.state}`,
    `District / Department Scope: ${plan.districtScope.label}`,
    `Competent Authority: ${plan.jurisdiction.authorityName}`,
    `Competent Officer: ${plan.jurisdiction.competentOfficer}`,
    `Workflow Goal: ${plan.workflow.label}`,
    `Occupancy: ${plan.occupancy.label}`,
    `Height Band: ${plan.heightBand.label}`,
    `Official Form Reference: ${plan.officialFormLabel}`,
    `Indicative Validity Cycle: ${plan.validityNote}`,
    `Fee Schedule: ${plan.jurisdiction.feeNote || 'Not verified here — confirm on official portal.'}`,
    `Primary Official Source: ${plan.primarySource.freshness.cleanUrl || 'UNAVAILABLE'} ${plan.primarySource.freshness.badge}`,
    `Last Verified: ${plan.primarySource.source?.lastVerifiedDate || 'Unavailable'}`,
    '',
    `EVIDENCE CHECKLIST (${summary.ready}/${summary.activeTotal} marked ready; ${summary.readyPct}%)`,
    '----------------------------------------------------------------',
    ...plan.checklistItems.map((item, idx) => {
      const st = evidenceStatus[item.id] || 'pending';
      return `${idx + 1}. [${st.toUpperCase()}] [${item.role}] ${item.title}`;
    }),
  ];

  if (plan.uncertaintyWarnings.length > 0) {
    lines.push('', 'LIMITATIONS & UNCERTAINTIES:', ...plan.uncertaintyWarnings.map((w) => `- ${w}`));
  }

  if (rectificationItems.length > 0) {
    lines.push(
      '',
      'LOCAL RECTIFICATION TRACKER (UNVERIFIED USER ENTRIES):',
      ...rectificationItems.map(
        (r) =>
          `- [${r.status}] ${redactFirePlannerText(r.memoPoint, { max: 60, multiline: false })}: ${redactFirePlannerText(r.deficiencyTitle, { max: 140, multiline: false })} (Role: ${r.ownerRole}, Due: ${r.dueDate || 'unspecified'})`
      )
    );
  }

  if (localNotes.length > 0) {
    lines.push(
      '',
      'LOCAL REFERENCE NOTES (UNVERIFIED, AUTO-REDACTED):',
      ...localNotes.map(
        (n) =>
          `- ${n.notedDate} | ${redactFirePlannerText(n.buildingLabel, { max: 100, multiline: false })} | Ref: ${n.maskedTrackingRef || 'none'} | ${redactFirePlannerText(n.noteText, { max: 500, multiline: false })}`
      )
    );
  }

  return lines.join('\n');
}

export function buildExportCsv(plan, evidenceStatus = {}, rectificationItems = []) {
  const headers = [
    'Section',
    'RoleOrStatus',
    'ItemTitle',
    'NotesOrDueDate',
    'OfficialSourceUrl',
    'SourceFreshness',
    'LastVerifiedDate',
  ];
  const rows = [headers.map(escapeCsvCell).join(',')];

  for (const item of plan.checklistItems) {
    rows.push(
      [
        'Evidence Checklist',
        `${item.role} / ${evidenceStatus[item.id] || 'pending'}`,
        item.title,
        item.whyNeeded,
        item.sourceUrl || 'UNAVAILABLE',
        item.sourceFreshness.badge,
        item.lastVerifiedDate || 'N/A',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  for (const rect of rectificationItems) {
    rows.push(
      [
        'Rectification (Unverified Local)',
        `${rect.ownerRole} / ${rect.status}`,
        `${rect.memoPoint}: ${rect.deficiencyTitle}`,
        `${rect.actionPlan} (Due: ${rect.dueDate || 'unspecified'})`,
        plan.primarySource.freshness.cleanUrl || 'UNAVAILABLE',
        plan.primarySource.freshness.badge,
        plan.primarySource.source?.lastVerifiedDate || 'N/A',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  return rows.join('\n');
}

export function buildExportJsonBundle(plan, evidenceStatus = {}, rectificationItems = [], localNotes = []) {
  const payload = {
    schema: 'public-fire-noc-evidence-planner',
    ruleVersion: plan.ruleVersion,
    referenceDate: plan.referenceDate,
    liveIntegration: LIVE_INTEGRATION,
    disclaimer: plan.disclaimer,
    selection: {
      state: plan.jurisdiction.state,
      districtScope: plan.districtScope.label,
      workflow: plan.workflow.label,
      occupancy: plan.occupancy.label,
      heightBand: plan.heightBand.label,
      officialFormLabel: plan.officialFormLabel,
      primarySourceUrl: plan.primarySource.freshness.cleanUrl || null,
      primarySourceFreshness: plan.primarySource.freshness.state,
      lastVerifiedDate: plan.primarySource.source?.lastVerifiedDate || null,
    },
    evidenceSummary: computeChecklistSummary(plan.checklistItems, evidenceStatus),
    checklist: plan.checklistItems.map((item) => ({
      id: item.id,
      role: item.role,
      status: evidenceStatus[item.id] || 'pending',
      title: item.title,
      sourceUrl: item.sourceUrl || null,
      lastVerifiedDate: item.lastVerifiedDate,
      freshnessState: item.sourceFreshness.state,
    })),
    rectificationItemsUnverified: rectificationItems.map((r) => ({
      ...r,
      memoPoint: redactFirePlannerText(r.memoPoint, { max: 60, multiline: false }),
      deficiencyTitle: redactFirePlannerText(r.deficiencyTitle, { max: 140, multiline: false }),
      actionPlan: redactFirePlannerText(r.actionPlan, { max: 600, multiline: true }),
    })),
    localNotesUnverified: localNotes.map((n) => ({
      ...n,
      buildingLabel: redactFirePlannerText(n.buildingLabel, { max: 100, multiline: false }),
      noteText: redactFirePlannerText(n.noteText, { max: 1000, multiline: true }),
    })),
    uncertaintyWarnings: plan.uncertaintyWarnings,
  };
  return JSON.stringify(payload, null, 2);
}
