/**
 * @file engine.js
 * @description Pure workflow, freshness, dependency, timeline, hearing-prep,
 * appeal-routing, and safe-export logic for the Land Records Mutation and
 * Revenue Appeal Workflow (#7275).
 */

import {
  CASE_POSTURE_PROFILES,
  CATALOG_REFERENCE_DATE,
  DEFAULT_CHECKPOINTS,
  DOCUMENT_CATALOG,
  HEARING_CHECKLIST_ITEMS,
  JURISDICTION_PROFILES,
  MUTATION_VS_TITLE_PRECEDENTS,
  TRIGGER_PROFILES,
} from './catalog.js';
import { escapeCsvCell, redactCivicNote, safeShareableHttpsUrl } from './privacy.js';
import {
  DATA_STATUS_META,
  FRESHNESS_THRESHOLDS,
  addDaysIso,
  daysBetweenIso,
  isValidIsoDate,
  validateAnchorDate,
} from './schema.js';

/**
 * Evaluates source/rule freshness transparently against `referenceDate`.
 * Never upgrades missing/conflicting/unavailable entries or unsafe URLs to `verified`.
 */
export function evaluateSourceFreshness({
  catalogStatus = 'verified',
  sourceUrl = '',
  lastVerifiedDate = '',
  referenceDate = CATALOG_REFERENCE_DATE,
} = {}) {
  if (catalogStatus === 'unavailable') {
    return { status: 'unavailable', ageDays: null, reason: 'Unavailable for this jurisdiction or endpoint.' };
  }
  if (catalogStatus === 'missing') {
    return { status: 'missing', ageDays: null, reason: 'No single verified official value is currently stored.' };
  }
  if (catalogStatus === 'conflicting') {
    return { status: 'conflicting', ageDays: null, reason: 'Official notices or category rules vary — verify your printed notice.' };
  }

  const safeUrl = safeShareableHttpsUrl(sourceUrl);
  if (!safeUrl) {
    return { status: 'missing', ageDays: null, reason: 'Official source URL is missing, non-HTTPS, or not on the allowlist.' };
  }

  if (!isValidIsoDate(lastVerifiedDate) || !isValidIsoDate(referenceDate)) {
    return { status: 'missing', ageDays: null, reason: 'Last-verified date is missing or invalid.' };
  }

  const ageDays = daysBetweenIso(lastVerifiedDate, referenceDate);
  if (ageDays === null) {
    return { status: 'missing', ageDays: null, reason: 'Could not compute source age.' };
  }
  if (ageDays < 0) {
    return {
      status: 'conflicting',
      ageDays,
      reason: 'Verification date is in the future relative to the reference date.',
    };
  }
  if (ageDays <= FRESHNESS_THRESHOLDS.verifiedMaxDays) {
    return { status: 'verified', ageDays, reason: `Verified ${ageDays} day(s) ago.` };
  }
  if (ageDays <= FRESHNESS_THRESHOLDS.agingMaxDays) {
    return { status: 'aging', ageDays, reason: `Verified ${ageDays} day(s) ago — re-check official portal.` };
  }
  if (ageDays <= FRESHNESS_THRESHOLDS.staleMaxDays) {
    return { status: 'stale', ageDays, reason: `Verified ${ageDays} day(s) ago — stale until re-verified.` };
  }
  return { status: 'expired', ageDays, reason: `Verified ${ageDays} day(s) ago — exceeds 365-day freshness limit.` };
}

/**
 * Resolves a jurisdiction profile with explicit `isFallback` flag for `OTHER` or unknown IDs.
 */
export function resolveJurisdictionProfile(stateId) {
  if (typeof stateId === 'string' && Object.hasOwn(JURISDICTION_PROFILES, stateId)) {
    return {
      profile: JURISDICTION_PROFILES[stateId],
      isFallback: stateId === 'OTHER',
    };
  }
  return {
    profile: JURISDICTION_PROFILES.OTHER,
    isFallback: true,
  };
}

/**
 * Evaluates document checklist with prerequisite dependency chains.
 * Marks downstream documents `blocked` when any prerequisite is unchecked.
 */
export function evaluateDocumentDependencies(triggerId, docChecks = {}) {
  const effectiveTrigger = Object.hasOwn(TRIGGER_PROFILES, triggerId) ? triggerId : 'inheritance';
  const relevant = DOCUMENT_CATALOG.filter((doc) => doc.triggers.includes(effectiveTrigger));
  const checkMap = docChecks && typeof docChecks === 'object' ? docChecks : {};
  const labelById = Object.fromEntries(DOCUMENT_CATALOG.map((d) => [d.id, d.label]));

  const items = relevant.map((doc) => {
    const checked = Boolean(checkMap[doc.id]);
    const missingDeps = doc.dependsOn.filter((depId) => !checkMap[depId]);
    const dependencyState = checked
      ? 'ready'
      : missingDeps.length > 0
        ? 'blocked'
        : 'actionable';

    return {
      ...doc,
      checked,
      missingDeps,
      missingDepLabels: missingDeps.map((depId) => labelById[depId] || depId),
      dependencyState,
    };
  });

  const requiredItems = items.filter((i) => i.required);
  const completedRequired = requiredItems.filter((i) => i.checked).length;
  const blockedCount = items.filter((i) => i.dependencyState === 'blocked').length;

  return {
    items,
    totalCount: items.length,
    checkedCount: items.filter((i) => i.checked).length,
    requiredCount: requiredItems.length,
    completedRequired,
    blockedCount,
    isCoreReady: requiredItems.length > 0 && completedRequired === requiredItems.length,
  };
}

/**
 * Builds the clear distinction advisory between fiscal revenue mutation
 * and legal title adjudication based on trigger + dispute posture.
 */
export function computeMutationVsTitleAdvisory(triggerId, postureId) {
  const isWill = triggerId === 'will_or_decree';
  const isTitleDisputed = postureId === 'title_or_will_disputed';
  const isNoticeMissing = postureId === 'notice_not_served';
  const isObjection = postureId === 'objection_raised';

  if (isTitleDisputed || (isWill && isObjection)) {
    return {
      routeLevel: 'civil_court_required',
      headline: 'Likely exceeds summary revenue jurisdiction — Civil Court title route applies',
      summary:
        'Disputes over legal ownership, deed fraud, cancellation of a registered instrument, or validity of a contested Will cannot be finally adjudicated by revenue officers. Mutation entries serve fiscal purposes only and generally await a competent Civil Court decree.',
      recommendedNextStep:
        'Consult the District Legal Services Authority (DLSA) or a civil advocate regarding a declaratory/title or probate suit, while preserving certified revenue notices and orders.',
      precedents: MUTATION_VS_TITLE_PRECEDENTS,
    };
  }

  if (isNoticeMissing) {
    return {
      routeLevel: 'revenue_appeal_procedural',
      headline: 'Procedural defect — revenue appeal route with condonation-of-delay check',
      summary:
        'If a mutation entry was certified without proper statutory notice or intimation, that procedural defect is typically challenged first before the revenue appellate authority (not directly treated as a title decree).',
      recommendedNextStep:
        'Obtain the certified mutation order and dispatch/Chavdi notice record, note the exact date you first learned of the order, and evaluate the first-appeal limitation window.',
      precedents: MUTATION_VS_TITLE_PRECEDENTS,
    };
  }

  if (isObjection) {
    return {
      routeLevel: 'revenue_contested_hearing',
      headline: 'Contested revenue inquiry — summary hearing (not final title)',
      summary:
        'A timely objection moves the file to the Register of Disputed Cases / contested hearing before the revenue officer. Even after a speaking order is passed, aggrieved parties may appeal within the revenue hierarchy or seek title adjudication in Civil Court.',
      recommendedNextStep:
        'Prepare factual, document-backed hearing points with inward receipts and request a reasoned (speaking) order.',
      precedents: MUTATION_VS_TITLE_PRECEDENTS,
    };
  }

  return {
    routeLevel: 'revenue_routine',
    headline: 'Routine fiscal mutation track (still does not confer legal title)',
    summary:
      'Undisputed inheritance, registered sale, or agreed partition updates revenue records to reflect who pays land revenue and receives notices. It does not substitute for a registered title deed or Civil Court decree.',
    recommendedNextStep:
      'Retrieve current certified RoR, verify prerequisites, track the notice period, and confirm the final entry reflects accurately on the updated RoR.',
    precedents: MUTATION_VS_TITLE_PRECEDENTS,
  };
}

/**
 * Computes illustrative dates strictly for timeline entries that have a verified numeric
 * `valueDays`. Missing/unavailable/conflicting entries never invent a synthetic date.
 */
export function estimateIllustrativeDeadlines(
  stateId,
  anchorDate = '',
  referenceDate = CATALOG_REFERENCE_DATE,
) {
  const { profile } = resolveJurisdictionProfile(stateId);
  const validation = validateAnchorDate(anchorDate);

  const items = profile.timelines.map((entry) => {
    const freshness = evaluateSourceFreshness({
      catalogStatus: entry.catalogStatus,
      sourceUrl: entry.sourceUrl,
      lastVerifiedDate: entry.lastVerifiedDate,
      referenceDate,
    });

    const canComputeDate =
      validation.valid &&
      Boolean(validation.date) &&
      typeof entry.valueDays === 'number' &&
      Number.isFinite(entry.valueDays) &&
      freshness.status !== 'unavailable' &&
      freshness.status !== 'missing';

    const estimatedDueDate = canComputeDate ? addDaysIso(validation.date, entry.valueDays) : '';
    const isConflictingWindow = freshness.status === 'conflicting';

    return {
      ...entry,
      freshness,
      safeSourceUrl: safeShareableHttpsUrl(entry.sourceUrl),
      estimatedDueDate,
      isIllustrativeOnly: canComputeDate,
      dateNote: !validation.valid
        ? validation.error
        : !validation.date
          ? 'Enter a valid anchor date above to see an illustrative calendar estimate.'
          : isConflictingWindow && estimatedDueDate
            ? `Illustrative baseline only (${entry.valueDays} days from ${validation.date}); confirm the shorter/exact window on your printed notice.`
            : canComputeDate
              ? `Illustrative only — ${entry.valueDays} calendar days from ${validation.date}. Certified-copy exclusions, holidays, and notice rules may shift legal deadlines.`
              : `No date calculated because status is "${DATA_STATUS_META[freshness.status]?.label || freshness.status}". Never invent a deadline.`,
    };
  });

  return {
    stateId: profile.id,
    stateName: profile.name,
    anchorValid: validation.valid,
    anchorError: validation.error,
    anchorDate: validation.date,
    items,
  };
}

/**
 * Tailors hearing preparation items to the selected trigger and posture.
 */
export function buildHearingChecklist(triggerId, postureId, hearingChecks = {}) {
  const checks = hearingChecks && typeof hearingChecks === 'object' ? hearingChecks : {};
  const isDisputed = postureId !== 'undisputed';
  const filtered = HEARING_CHECKLIST_ITEMS.filter((item) => {
    if (item.stage === 'all') return true;
    if (item.stage === 'notice') return postureId === 'notice_not_served' || isDisputed;
    if (item.stage === 'posture_disputed') return isDisputed;
    return item.stage === triggerId;
  });

  const items = filtered.map((item) => ({
    ...item,
    checked: Boolean(checks[item.id]),
  }));

  return {
    items,
    checkedCount: items.filter((i) => i.checked).length,
    totalCount: items.length,
  };
}

/**
 * Produces a complete, transparent workflow plan object combining all stages.
 */
export function buildWorkflowPlan({
  stateId = 'UP',
  triggerId = 'inheritance',
  postureId = 'undisputed',
  anchorDate = '',
  docChecks = {},
  hearingChecks = {},
  checkpointStatuses = {},
  referenceDate = CATALOG_REFERENCE_DATE,
} = {}) {
  const { profile, isFallback } = resolveJurisdictionProfile(stateId);
  const trigger = TRIGGER_PROFILES[triggerId] || TRIGGER_PROFILES.inheritance;
  const posture = CASE_POSTURE_PROFILES[postureId] || CASE_POSTURE_PROFILES.undisputed;

  const portals = profile.portals.map((portal) => ({
    ...portal,
    safeUrl: safeShareableHttpsUrl(portal.url),
    freshness: evaluateSourceFreshness({
      catalogStatus: portal.catalogStatus,
      sourceUrl: portal.url,
      lastVerifiedDate: portal.lastVerifiedDate,
      referenceDate,
    }),
  }));

  const feeFreshness = evaluateSourceFreshness({
    catalogStatus: profile.fees.catalogStatus,
    sourceUrl: profile.fees.sourceUrl,
    lastVerifiedDate: profile.fees.lastVerifiedDate,
    referenceDate,
  });

  const documents = evaluateDocumentDependencies(trigger.id, docChecks);
  const advisory = computeMutationVsTitleAdvisory(trigger.id, posture.id);
  const timelines = estimateIllustrativeDeadlines(profile.id, anchorDate, referenceDate);
  const hearing = buildHearingChecklist(trigger.id, posture.id, hearingChecks);

  const statusMap = checkpointStatuses && typeof checkpointStatuses === 'object' ? checkpointStatuses : {};
  const checkpoints = DEFAULT_CHECKPOINTS.map((cp) => ({
    ...cp,
    status: statusMap[cp.id] || 'not_started',
  }));

  return {
    jurisdiction: profile,
    isFallback,
    trigger,
    posture,
    portals,
    fee: {
      ...profile.fees,
      safeSourceUrl: safeShareableHttpsUrl(profile.fees.sourceUrl),
      freshness: feeFreshness,
    },
    documents,
    advisory,
    timelines,
    hearing,
    checkpoints,
    completedCheckpoints: checkpoints.filter((c) => c.status === 'done_externally').length,
  };
}

/**
 * Generates a safe, redacted plain-text preparation summary for download or copy.
 */
export function buildSafeExportText(plan, notes = []) {
  const lines = [
    'LAND RECORDS MUTATION AND REVENUE APPEAL WORKFLOW — PREPARATION SUMMARY',
    'Notice: Informational civic-assistance summary only. Not a government filing or title proof.',
    `Jurisdiction: ${plan.jurisdiction.name} (${plan.jurisdiction.id})`,
    `Statute: ${plan.jurisdiction.statute}`,
    `Trigger: ${plan.trigger.label}`,
    `Case Posture: ${plan.posture.label}`,
    `Mutation vs. Title Route: ${plan.advisory.headline}`,
    `Reference Date: ${CATALOG_REFERENCE_DATE}`,
    '',
    'DOCUMENT DEPENDENCY CHECKLIST',
    ...plan.documents.items.map(
      (d) => `- [${d.checked ? 'X' : ' '}] ${d.label} (${d.required ? 'Required' : 'Situational'} · ${d.dependencyState})`,
    ),
    '',
    'TIMELINES & OBJECTION / APPEAL WINDOWS (CHECK OFFICIAL NOTICE)',
    ...plan.timelines.items.map(
      (t) =>
        `- ${t.label} [${t.freshness.status}]: ${t.displayValue}` +
        (t.estimatedDueDate ? ` | Illustrative estimate: ${t.estimatedDueDate}` : ' | No date calculated'),
    ),
    '',
    'APPEAL / REVISION ROUTES',
    ...plan.jurisdiction.appealRoutes.map(
      (r) => `- ${r.remedy} → ${r.forum} (${r.provision}) | Limitation: ${r.limitation}`,
    ),
    '',
    `FEE DISCLOSURE [${plan.fee.freshness.status}]: ${plan.fee.summary}`,
  ];

  if (Array.isArray(notes) && notes.length > 0) {
    lines.push('', 'LOCAL REDACTED NOTES');
    for (const note of notes) {
      const safeTitle = redactCivicNote(note.title || 'Note', { max: 100, multiline: false });
      const safeBody = redactCivicNote(note.body || '', { max: 800, multiline: true });
      lines.push(`- ${safeTitle}${note.noteDate ? ` (${note.noteDate})` : ''}: ${safeBody}`);
    }
  }

  lines.push('', 'Disclaimer: Verify every deadline, fee, and authority detail on the official state portal before acting.');
  return lines.join('\n');
}

/**
 * Generates a safe JSON export string with redacted notes and explicit provenance.
 */
export function buildSafeExportJson(plan, notes = []) {
  const payload = {
    schemaVersion: '1.0.0',
    dataKind: 'informational_preparation_summary_not_government_filing',
    referenceDate: CATALOG_REFERENCE_DATE,
    jurisdiction: {
      id: plan.jurisdiction.id,
      name: plan.jurisdiction.name,
      statute: plan.jurisdiction.statute,
      isFallback: plan.isFallback,
    },
    trigger: plan.trigger.id,
    posture: plan.posture.id,
    advisory: {
      routeLevel: plan.advisory.routeLevel,
      headline: plan.advisory.headline,
    },
    timelines: plan.timelines.items.map((t) => ({
      id: t.id,
      label: t.label,
      section: t.section,
      status: t.freshness.status,
      displayValue: t.displayValue,
      estimatedDueDate: t.estimatedDueDate || null,
      lastVerifiedDate: t.lastVerifiedDate,
      sourceUrl: t.safeSourceUrl || null,
    })),
    documents: plan.documents.items.map((d) => ({
      id: d.id,
      label: d.label,
      required: d.required,
      checked: d.checked,
      dependencyState: d.dependencyState,
    })),
    notes: (Array.isArray(notes) ? notes : []).map((n) => ({
      title: redactCivicNote(n.title || '', { max: 100, multiline: false }),
      stageId: n.stageId,
      noteDate: n.noteDate || '',
      body: redactCivicNote(n.body || '', { max: 800, multiline: true }),
    })),
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Generates a formula-injection-safe CSV export of timelines and document checklist items.
 */
export function buildSafeExportCsv(plan, notes = []) {
  const header = ['Category', 'Item', 'Status', 'Detail', 'Source_URL', 'Last_Verified'].map(escapeCsvCell).join(',');
  const rows = [header];

  for (const doc of plan.documents.items) {
    rows.push(
      [
        'Document',
        doc.label,
        doc.checked ? 'Checked' : doc.dependencyState,
        doc.required ? 'Required' : 'Situational',
        '',
        CATALOG_REFERENCE_DATE,
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  for (const t of plan.timelines.items) {
    rows.push(
      [
        'Timeline',
        t.label,
        t.freshness.status,
        `${t.displayValue}${t.estimatedDueDate ? ` (Illustrative: ${t.estimatedDueDate})` : ''}`,
        t.safeSourceUrl || '',
        t.lastVerifiedDate || '',
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  for (const note of Array.isArray(notes) ? notes : []) {
    rows.push(
      [
        'Local Note',
        redactCivicNote(note.title || '', { max: 100, multiline: false }),
        note.stageId || 'overview',
        redactCivicNote(note.body || '', { max: 800, multiline: true }),
        '',
        note.noteDate || '',
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  return rows.join('\n');
}
