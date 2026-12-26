/**
 * Pure domain planner engine for Public Water Connection Application Rejection
 * and Road Restoration Follow-up Planner (Issues #5482 & #5502).
 *
 * Guarantees:
 * - Never infers technical feasibility (`technicalFeasibilityInferred: false`).
 * - Never guarantees connection approval (`approvalGuaranteed: false`).
 * - Separates `connection_eligibility`, `excavation`, `reinstatement`, and `service_activation`.
 * - Separates `official_fee`, `contractor_quotation`, and `unverified_demand` totals.
 * - Supports multiple departments and multiple contractors per case, flagging handoff gaps.
 * - Redacts household identifiers and payment details by default in generated output.
 */

import {
  FEE_CATEGORY_BY_ID,
  FRESHNESS_THRESHOLD_DAYS,
  ISSUE_TRACKS,
  JURISDICTION_BY_ID,
  JURISDICTION_RULES,
  PLANNER_DISCLAIMER,
  PRIVACY_NOTICE,
  TRACK_BY_ID,
} from './catalog.js';
import {
  detectSensitiveData,
  redactCaseRecord,
  redactFreeText,
  sanitizeSourceUrl,
} from './privacy.js';

const INCOMPLETE_DOC_STATUSES = new Set(['requested', 'missing', 'rejected']);
const OPEN_HANDOFF_STATUSES = new Set(['incomplete', 'unacknowledged', 'disputed']);
const NO_REASON_MODES = new Set(['no_written_reason', 'verbal_only', 'unclear_code']);

export function isSafeOfficialUrl(url) {
  if (!url) return false;
  try {
    const parsed = new URL(String(url));
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function parseIsoDate(dateStr) {
  const raw = String(dateStr ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
  const parsed = new Date(`${raw}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== raw) {
    return null;
  }
  return parsed;
}

function daysBetween(dateStr, referenceDateStr) {
  const start = parseIsoDate(dateStr);
  const end = referenceDateStr ? parseIsoDate(referenceDateStr) : new Date();
  if (!start || !end || Number.isNaN(end.getTime())) return null;
  const endUtc = Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate());
  return Math.floor((endUtc - start.getTime()) / 86400000);
}

/**
 * Evaluate freshness of a rule/route verification date.
 */
export function evaluateSourceFreshness(lastVerified, { referenceDate, isUserEntered = false } = {}) {
  if (!lastVerified) {
    return {
      status: 'missing_date',
      label: isUserEntered ? 'User-entered — verification date missing' : 'Verification date unavailable',
      daysOld: null,
      isStale: true,
    };
  }
  const age = daysBetween(lastVerified, referenceDate);
  if (age === null) {
    return {
      status: 'invalid_date',
      label: 'Invalid verification date',
      daysOld: null,
      isStale: true,
    };
  }
  if (age < 0) {
    return {
      status: 'future_date',
      label: 'Verification date is in the future — re-check',
      daysOld: age,
      isStale: true,
    };
  }
  if (isUserEntered) {
    return {
      status: age > FRESHNESS_THRESHOLD_DAYS ? 'user_stale' : 'user_entered',
      label:
        age > FRESHNESS_THRESHOLD_DAYS
          ? `User-entered (${age}d ago — re-check)`
          : 'User-entered date (not independently verified)',
      daysOld: age,
      isStale: age > FRESHNESS_THRESHOLD_DAYS,
    };
  }
  if (age > FRESHNESS_THRESHOLD_DAYS) {
    return {
      status: 'stale',
      label: `Check freshness (${age}d since last review)`,
      daysOld: age,
      isStale: true,
    };
  }
  return {
    status: 'verified',
    label: `Source checked ${lastVerified}`,
    daysOld: age,
    isStale: false,
  };
}

/**
 * Summarize fees strictly separated by category so official fees, contractor quotations,
 * and unverified demands are NEVER combined into a single misleading figure.
 */
export function summarizeFees(caseData) {
  const jurisdiction = JURISDICTION_BY_ID[caseData?.jurisdictionId] || JURISDICTION_RULES[0];
  const catalogVersion = String(jurisdiction.activeFeeSchedule?.version || '').trim();
  const userScheduleVersion = String(caseData?.applicableScheduleVersion || '').trim();
  const activeVersion = catalogVersion || userScheduleVersion;
  const scheduleReferenceSource = catalogVersion
    ? 'catalog'
    : userScheduleVersion
      ? 'user_entered_unverified'
      : 'none';
  const supersededVersions = new Set(
    (jurisdiction.previousFeeSchedules || []).map((s) => s.version)
  );

  const buckets = {
    official_fee: { category: 'official_fee', count: 0, total: 0, items: [] },
    contractor_quotation: { category: 'contractor_quotation', count: 0, total: 0, items: [] },
    unverified_demand: { category: 'unverified_demand', count: 0, total: 0, items: [] },
  };

  const scheduleAlerts = [];
  const classificationWarnings = [];
  const rawFees = Array.isArray(caseData?.fees) ? caseData.fees : [];
  const seenOfficialVersions = new Set();

  for (const fee of rawFees) {
    const cat = buckets[fee.category] ? fee.category : 'unverified_demand';
    const numericAmount = Number(fee.amount);
    const safeAmount = Number.isFinite(numericAmount) && numericAmount >= 0 ? numericAmount : 0;
    buckets[cat].count += 1;
    buckets[cat].total += safeAmount;
    buckets[cat].items.push(fee);

    if (cat === 'official_fee') {
      const version = String(fee.scheduleVersion || '').trim();
      if (version) seenOfficialVersions.add(version);

      if (
        fee.verificationStatus === 'private_quote' ||
        fee.verificationStatus === 'disputed_unverified'
      ) {
        classificationWarnings.push({
          feeId: fee.id,
          label: fee.label,
          track: fee.track || 'connection_eligibility',
          reason: `Entry is categorized as an Official Fee but has verification status "${fee.verificationStatus}". Reclassify if it is a private quote or unverified demand.`,
        });
      }

      const isSuperseded = Boolean(version && supersededVersions.has(version));
      const isMarkedMismatch = fee.verificationStatus === 'revised_schedule_mismatch';
      const isDifferentFromActive = Boolean(
        version &&
          activeVersion &&
          activeVersion !== 'LOCAL-VERIFY-REQUIRED' &&
          version !== activeVersion
      );

      if (isSuperseded || isMarkedMismatch || isDifferentFromActive) {
        scheduleAlerts.push({
          feeId: fee.id,
          track: fee.track || 'connection_eligibility',
          label: fee.label,
          scheduleVersion: version || 'Not recorded',
          activeScheduleVersion: activeVersion || 'Verify locally',
          reason: isSuperseded
            ? `Uses superseded schedule "${version}" (reference: "${activeVersion}"). Confirm in writing which effective date applies.`
            : activeVersion
              ? `Schedule "${version || 'unspecified'}" differs from recorded reference "${activeVersion}". Verify the official tariff circular.`
              : `Fee entry marked for schedule revision review ("${version || 'unspecified'}"). Confirm applicable effective date in writing.`,
        });
      }
    } else if (fee.verificationStatus === 'verified_official') {
      classificationWarnings.push({
        feeId: fee.id,
        label: fee.label,
        track: fee.track || 'connection_eligibility',
        reason: `Non-official entry ("${FEE_CATEGORY_BY_ID[cat]?.shortLabel || cat}") is marked "verified_official". Confirm whether an official treasury receipt exists.`,
      });
    }
  }

  const hasMultipleOfficialSchedules = seenOfficialVersions.size > 1;
  if (hasMultipleOfficialSchedules && scheduleAlerts.length === 0) {
    scheduleAlerts.push({
      feeId: buckets.official_fee.items[0]?.id || 'multiple-schedules',
      track: buckets.official_fee.items[0]?.track || 'connection_eligibility',
      label: 'Competing official fee schedule versions',
      scheduleVersion: Array.from(seenOfficialVersions).join(', '),
      activeScheduleVersion: activeVersion || 'Verify locally',
      reason: `Multiple official schedule versions recorded (${Array.from(seenOfficialVersions).join(' vs ')}). Confirm in writing which effective date governs your application.`,
    });
  }

  const hasRevisedScheduleMismatch = scheduleAlerts.length > 0 || hasMultipleOfficialSchedules;

  return {
    officialFees: buckets.official_fee,
    contractorQuotations: buckets.contractor_quotation,
    unverifiedDemands: buckets.unverified_demand,
    // Intentionally expose NO combined total field.
    totalsAreSeparate: true,
    activeScheduleVersion: activeVersion || 'LOCAL-VERIFY-REQUIRED',
    scheduleReferenceSource,
    seenOfficialScheduleVersions: Array.from(seenOfficialVersions),
    hasRevisedScheduleMismatch,
    scheduleAlerts,
    classificationWarnings,
  };
}

/**
 * Analyze actors (multiple departments & contractors) and handoff integrity.
 */
export function analyzeActorsAndHandoffs(caseData) {
  const actors = Array.isArray(caseData?.actors) ? caseData.actors : [];
  const handoffs = Array.isArray(caseData?.handoffs) ? caseData.handoffs : [];
  const trackStatuses = caseData?.trackStatuses || {};
  const departments = actors.filter((a) => a.type === 'department');
  const contractors = actors.filter((a) => a.type === 'contractor');
  const actorById = Object.fromEntries(actors.map((a) => [a.id, a]));

  const handoffIssues = [];
  for (const ho of handoffs) {
    const missingRef = !String(ho.handoverDocRef || '').trim();
    const isOpen = OPEN_HANDOFF_STATUSES.has(ho.status);
    const sameActor = Boolean(ho.fromActorId && ho.fromActorId === ho.toActorId);
    if (isOpen || missingRef || sameActor) {
      const fromName = actorById[ho.fromActorId]?.name || 'Unassigned sender';
      const toName = actorById[ho.toActorId]?.name || 'Unassigned receiver';
      handoffIssues.push({
        handoffId: ho.id,
        track: ho.track || 'reinstatement',
        status: ho.status,
        missingRef,
        sameActor,
        fromName,
        toName,
        openItems: ho.openItems || '',
        summary: sameActor
          ? `Handoff lists ${fromName} as both sender and receiver — assign distinct actors.`
          : ho.status === 'disputed'
            ? `Responsibility disputed between ${fromName} and ${toName}.`
            : ho.status === 'unacknowledged'
              ? `Handoff from ${fromName} to ${toName} is unacknowledged.`
              : `Incomplete handoff between ${fromName} and ${toName}${missingRef ? ' (missing handover memo reference)' : ''}.`,
      });
    }
  }

  const roadActors = actors.filter((a) =>
    Array.isArray(a.tracks)
      ? a.tracks.includes('excavation') || a.tracks.includes('reinstatement')
      : false
  );
  const roadTracksActive =
    (trackStatuses.excavation && trackStatuses.excavation !== 'not_started') ||
    (trackStatuses.reinstatement && trackStatuses.reinstatement !== 'not_started');
  const missingHandoffRecord =
    roadTracksActive && roadActors.length > 1 && handoffs.length === 0;

  return {
    actorCount: actors.length,
    departmentCount: departments.length,
    contractorCount: contractors.length,
    supportsMultipleDepartments: true,
    supportsMultipleContractors: true,
    hasMultipleDepartments: departments.length > 1,
    hasMultipleContractors: contractors.length > 1,
    actorById,
    handoffCount: handoffs.length,
    handoffIssues,
    hasHandoffGap: handoffIssues.length > 0,
    missingHandoffRecord,
  };
}

/**
 * Analyze all case issues and produce explicit non-inferred flags, per-track summaries,
 * and recommended follow-up routes.
 */
export function analyzeCase(caseData, { referenceDate } = {}) {
  const safeCase = caseData || {};
  const jurisdiction = JURISDICTION_BY_ID[safeCase.jurisdictionId] || JURISDICTION_RULES[0];
  const documents = Array.isArray(safeCase.documents) ? safeCase.documents : [];
  const milestones = Array.isArray(safeCase.milestones) ? safeCase.milestones : [];
  const inspections = Array.isArray(safeCase.inspections) ? safeCase.inspections : [];
  const rejections = Array.isArray(safeCase.rejections) ? safeCase.rejections : [];
  const customSources = Array.isArray(safeCase.customSources) ? safeCase.customSources : [];
  const trackStatuses = safeCase.trackStatuses || {};

  const openDocuments = documents.filter((d) => INCOMPLETE_DOC_STATUSES.has(d.status));
  const incompleteDocuments = openDocuments.filter(
    (d) => (d.track || 'connection_eligibility') === 'connection_eligibility'
  );
  const otherTrackOpenDocuments = openDocuments.filter(
    (d) => d.track && d.track !== 'connection_eligibility'
  );

  const missingWrittenReasons = rejections.filter(
    (r) => NO_REASON_MODES.has(r.reasonMode) || !String(r.statedReason || '').trim()
  );
  const missingPolicyCitations = rejections.filter(
    (r) =>
      r.reasonMode === 'written_reason_given' &&
      String(r.statedReason || '').trim() &&
      !String(r.policyCited || '').trim()
  );
  const roadDamageReports = inspections.filter(
    (i) => i.damageSeverity && i.damageSeverity !== 'none'
  );
  const severeRoadDamage = roadDamageReports.filter((i) => i.damageSeverity === 'severe');

  const feeSummary = summarizeFees(safeCase);
  const actorSummary = analyzeActorsAndHandoffs(safeCase);
  const sensitivity = detectSensitiveData(safeCase);

  const flags = [];
  if (incompleteDocuments.length > 0) {
    flags.push({
      id: 'incomplete_application',
      severity: 'warning',
      track: 'connection_eligibility',
      title: `Incomplete application (${incompleteDocuments.length} open document item${incompleteDocuments.length === 1 ? '' : 's'})`,
      detail:
        'Missing, requested, or returned documents are recorded. Confirm the authority’s exact accepted format before resubmitting.',
    });
  }

  if (otherTrackOpenDocuments.length > 0) {
    const firstOtherTrack = otherTrackOpenDocuments[0].track || 'reinstatement';
    flags.push({
      id: 'open_track_documents',
      severity: 'warning',
      track: firstOtherTrack,
      title: `Open permit / restoration record (${otherTrackOpenDocuments.length})`,
      detail:
        'Missing or pending documents on excavation, reinstatement, or activation are tracked independently from water connection eligibility.',
    });
  }

  if (missingWrittenReasons.length > 0) {
    flags.push({
      id: 'no_written_reason',
      severity: 'high',
      track: missingWrittenReasons[0]?.track || 'connection_eligibility',
      title: `Missing written rejection reason (${missingWrittenReasons.length})`,
      detail:
        'A rejection or refusal is logged without a signed written order or clear policy citation. Request a formal written speaking order before appealing.',
    });
  } else if (trackStatuses.connection_eligibility === 'rejected' && rejections.length === 0) {
    flags.push({
      id: 'rejected_without_reason_record',
      severity: 'high',
      track: 'connection_eligibility',
      title: 'Application marked rejected without recorded notice',
      detail:
        'Record whether the authority issued a written rejection order and policy citation, or request a speaking order in writing.',
    });
  }

  if (missingPolicyCitations.length > 0) {
    flags.push({
      id: 'missing_policy_citation',
      severity: 'warning',
      track: missingPolicyCitations[0]?.track || 'connection_eligibility',
      title: `Written rejection lacks policy citation (${missingPolicyCitations.length})`,
      detail:
        'Ask the issuing office which specific bylaw, circular, or technical condition applies so you can verify it against local rules.',
    });
  }

  if (roadDamageReports.length > 0) {
    flags.push({
      id: 'road_damage_after_work',
      severity: severeRoadDamage.length > 0 ? 'high' : 'warning',
      track: 'reinstatement',
      title: `Post-work road damage reported (${roadDamageReports.length})`,
      detail:
        'Surface settling, potholes, debris, or unfinished patchwork are tracked strictly under Road Restoration & Reinstatement — separate from water connection eligibility.',
    });
  }

  if (trackStatuses.reinstatement === 'completed' && roadDamageReports.length > 0) {
    flags.push({
      id: 'reinstatement_completion_contradiction',
      severity: 'high',
      track: 'reinstatement',
      title: 'Reinstatement marked completed despite logged road damage',
      detail:
        'A completion status cannot dismiss post-work road settling or defects. Request a fresh joint inspection with the municipal roads department.',
    });
  }

  if (actorSummary.hasHandoffGap) {
    flags.push({
      id: 'contractor_handoff_gap',
      severity: 'high',
      track: actorSummary.handoffIssues[0]?.track || 'reinstatement',
      title: `Department / contractor handoff gap (${actorSummary.handoffIssues.length})`,
      detail: actorSummary.handoffIssues[0].summary,
    });
  } else if (actorSummary.missingHandoffRecord) {
    flags.push({
      id: 'missing_handoff_record',
      severity: 'warning',
      track: 'reinstatement',
      title: 'No department / contractor handoff logged yet',
      detail:
        'Multiple agencies or contractors are assigned to excavation/reinstatement. Log the handover memo and completion date to prevent responsibility gaps.',
    });
  }

  if (feeSummary.hasRevisedScheduleMismatch) {
    flags.push({
      id: 'revised_fee_schedule',
      severity: 'warning',
      track: feeSummary.scheduleAlerts[0]?.track || 'connection_eligibility',
      title: 'Revised fee schedule mismatch detected',
      detail:
        'Recorded official fees reference differing or superseded schedule versions. Request written confirmation of the effective schedule applicable to your application date.',
    });
  }

  if (feeSummary.classificationWarnings.length > 0) {
    flags.push({
      id: 'fee_classification_mismatch',
      severity: 'warning',
      track: feeSummary.classificationWarnings[0]?.track || 'connection_eligibility',
      title: `Fee classification review needed (${feeSummary.classificationWarnings.length})`,
      detail: feeSummary.classificationWarnings[0].reason,
    });
  }

  if (feeSummary.unverifiedDemands.count > 0) {
    flags.push({
      id: 'unverified_demand',
      severity: 'high',
      track: feeSummary.unverifiedDemands.items[0]?.track || 'connection_eligibility',
      title: `Unverified payment demand logged (${feeSummary.unverifiedDemands.count})`,
      detail:
        'An informal or undocumented payment request is separated from official fees and contractor quotations. Do not treat it as an official charge.',
    });
  }

  // Per-track rollup (strictly separated across all 4 tracks)
  const trackSummaries = ISSUE_TRACKS.map((track) => {
    const trackMilestones = milestones.filter((m) => m.track === track.id);
    const trackDocs = documents.filter((d) => d.track === track.id);
    const trackInspections = inspections.filter((i) => i.track === track.id);
    const trackRejections = rejections.filter((r) => r.track === track.id);
    const trackFees = (safeCase.fees || []).filter((f) => f.track === track.id);
    const trackOwners = (safeCase.actors || []).filter((a) =>
      Array.isArray(a.tracks) ? a.tracks.includes(track.id) : false
    );
    const trackFlags = flags.filter((f) => f.track === track.id);
    const trackRoutes = (jurisdiction.routes || []).filter((r) => r.track === track.id);

    return {
      ...track,
      status: trackStatuses[track.id] || 'not_started',
      milestoneCount: trackMilestones.length,
      openDocumentCount: trackDocs.filter((d) => INCOMPLETE_DOC_STATUSES.has(d.status)).length,
      inspectionCount: trackInspections.length,
      rejectionCount: trackRejections.length,
      feeEntryCount: trackFees.length,
      owners: trackOwners,
      flagCount: trackFlags.length,
      flags: trackFlags,
      routes: trackRoutes,
    };
  });

  // Evaluate freshness across local rules and user-entered sources
  const rulesWithFreshness = (jurisdiction.rules || []).map((rule) => ({
    ...rule,
    safeUrl: isSafeOfficialUrl(rule.sourceUrl),
    freshness: evaluateSourceFreshness(rule.lastVerified, { referenceDate }),
  }));

  const customSourcesWithFreshness = customSources.map((src) => {
    const sanitizedUrl = sanitizeSourceUrl(src.sourceUrl);
    return {
      ...src,
      sourceUrl: sanitizedUrl,
      safeUrl: Boolean(sanitizedUrl),
      isUserEntered: true,
      freshness: evaluateSourceFreshness(src.lastVerified, {
        referenceDate,
        isUserEntered: true,
      }),
    };
  });

  const routesWithFreshness = (jurisdiction.routes || []).map((route) => ({
    ...route,
    safeUrl: isSafeOfficialUrl(route.url),
    freshness: evaluateSourceFreshness(route.lastVerified, { referenceDate }),
  }));

  return {
    // Non-negotiable acceptance-criteria invariants
    technicalFeasibilityInferred: false,
    approvalGuaranteed: false,
    disclaimer: PLANNER_DISCLAIMER,
    jurisdiction,
    flags,
    incompleteDocuments,
    otherTrackOpenDocuments,
    missingWrittenReasons,
    missingPolicyCitations,
    roadDamageReports,
    feeSummary,
    actorSummary,
    trackSummaries,
    rulesWithFreshness,
    customSourcesWithFreshness,
    routesWithFreshness,
    sensitivity,
  };
}

/**
 * Generate a sorted, chronological follow-up timeline across all case records.
 * Redacts household identifiers and payment details by default (`redact = true`).
 */
export function generateChronology(caseData, { redact = true } = {}) {
  const source = redact ? redactCaseRecord(caseData) : caseData || {};
  const actors = Array.isArray(source.actors) ? source.actors : [];
  const actorName = (id) => actors.find((a) => a.id === id)?.name || '';

  const events = [];

  const eligibilityActor =
    actors.find((a) => Array.isArray(a.tracks) && a.tracks.includes('connection_eligibility')) ||
    actors[0];

  if (source.appliedDate) {
    events.push({
      id: 'evt-applied',
      date: source.appliedDate,
      sortOrder: 0,
      kind: 'application',
      track: 'connection_eligibility',
      title: 'Application submitted (resident record)',
      actor: eligibilityActor?.name || 'Water utility',
      detail: source.applicationRef ? `Reference: ${source.applicationRef}` : 'No reference recorded',
      warning: null,
    });
  }

  for (const ms of source.milestones || []) {
    events.push({
      id: `evt-ms-${ms.id}`,
      date: ms.date || '',
      sortOrder: 1,
      kind: 'milestone',
      track: ms.track || 'connection_eligibility',
      title: ms.title || 'Milestone update',
      actor: actorName(ms.actorId),
      detail: [ms.status ? `Status: ${ms.status}` : '', ms.reference ? `Ref: ${ms.reference}` : '', ms.notes || '']
        .filter(Boolean)
        .join(' · '),
      warning: ms.status === 'blocked' || ms.status === 'returned' ? `Track attention needed (${ms.status})` : null,
    });
  }

  for (const doc of source.documents || []) {
    if (doc.requestedDate) {
      events.push({
        id: `evt-doc-req-${doc.id}`,
        date: doc.requestedDate,
        sortOrder: 2,
        kind: 'document_request',
        track: doc.track || 'connection_eligibility',
        title: `Document requested: ${doc.name}`,
        actor: doc.requestedBy || '',
        detail: `Status: ${doc.status}${doc.dueDate ? ` · Due: ${doc.dueDate}` : ''}${doc.notes ? ` · ${doc.notes}` : ''}`,
        warning: INCOMPLETE_DOC_STATUSES.has(doc.status) ? `Open document requirement (${doc.status})` : null,
      });
    }
    if (doc.submittedDate) {
      events.push({
        id: `evt-doc-sub-${doc.id}`,
        date: doc.submittedDate,
        sortOrder: 3,
        kind: 'document_submitted',
        track: doc.track || 'connection_eligibility',
        title: `Document submitted: ${doc.name}`,
        actor: 'Resident',
        detail: `Status: ${doc.status}`,
        warning: null,
      });
    }
  }

  for (const fee of source.fees || []) {
    const catMeta = FEE_CATEGORY_BY_ID[fee.category] || { shortLabel: 'Fee entry' };
    events.push({
      id: `evt-fee-${fee.id}`,
      date: fee.date || '',
      sortOrder: 4,
      kind: 'fee',
      track: fee.track || 'connection_eligibility',
      title: `${catMeta.shortLabel}: ${fee.label} (₹${Number(fee.amount || 0).toLocaleString('en-IN')})`,
      actor: fee.payee || '',
      detail: [
        fee.scheduleVersion ? `Schedule: ${fee.scheduleVersion}` : '',
        fee.receiptRef ? `Receipt: ${fee.receiptRef}` : 'No receipt recorded',
        fee.paymentMethod ? `Method: ${fee.paymentMethod}` : '',
        fee.notes || '',
      ]
        .filter(Boolean)
        .join(' · '),
      warning:
        fee.category === 'unverified_demand'
          ? 'Unverified demand — kept separate from official fees'
          : fee.verificationStatus === 'revised_schedule_mismatch'
            ? 'Schedule version mismatch — confirm applicable effective date'
            : null,
    });
  }

  for (const insp of source.inspections || []) {
    const hasDamage = insp.damageSeverity && insp.damageSeverity !== 'none';
    events.push({
      id: `evt-insp-${insp.id}`,
      date: insp.date || '',
      sortOrder: 5,
      kind: 'inspection',
      track: insp.track || (hasDamage ? 'reinstatement' : 'connection_eligibility'),
      title: hasDamage ? `Inspection / Road damage (${insp.damageSeverity})` : 'Inspection note',
      actor: actorName(insp.actorId) || insp.inspectorRole || '',
      detail: [insp.observation, insp.followUpAction ? `Next: ${insp.followUpAction}` : ''].filter(Boolean).join(' · '),
      warning: hasDamage ? 'Post-work road restoration follow-up required' : null,
    });
  }

  for (const rej of source.rejections || []) {
    const noWritten = NO_REASON_MODES.has(rej.reasonMode) || !String(rej.statedReason || '').trim();
    events.push({
      id: `evt-rej-${rej.id}`,
      date: rej.date || '',
      sortOrder: 6,
      kind: 'rejection',
      track: rej.track || 'connection_eligibility',
      title: noWritten ? 'Rejection / refusal (NO written reason)' : 'Written rejection notice',
      actor: rej.authority || '',
      detail: [
        rej.statedReason || 'Blank / omitted',
        rej.policyCited ? `Policy cited: ${rej.policyCited}` : 'No policy cited',
        rej.appealDeadline ? `Appeal date noted: ${rej.appealDeadline}` : '',
      ]
        .filter(Boolean)
        .join(' · '),
      warning: noWritten ? 'Request a formal written speaking order before appealing' : null,
    });
  }

  for (const ho of source.handoffs || []) {
    const fromName = actorName(ho.fromActorId) || 'Sender';
    const toName = actorName(ho.toActorId) || 'Receiver';
    const hasGap = OPEN_HANDOFF_STATUSES.has(ho.status) || !String(ho.handoverDocRef || '').trim();
    events.push({
      id: `evt-ho-${ho.id}`,
      date: ho.date || '',
      sortOrder: 7,
      kind: 'handoff',
      track: ho.track || 'reinstatement',
      title: `Handoff: ${fromName} → ${toName} (${ho.status})`,
      actor: `${fromName} / ${toName}`,
      detail: [
        ho.handoverDocRef ? `Memo: ${ho.handoverDocRef}` : 'No handover memo ref',
        ho.openItems ? `Open: ${ho.openItems}` : '',
        ho.notes || '',
      ]
        .filter(Boolean)
        .join(' · '),
      warning: hasGap ? 'Incomplete or disputed contractor/department handoff' : null,
    });
  }

  return events.sort((a, b) => {
    const dateA = a.date || '9999-99-99';
    const dateB = b.date || '9999-99-99';
    if (dateA !== dateB) return dateA.localeCompare(dateB);
    return a.sortOrder - b.sortOrder;
  });
}

/**
 * Dynamically generate an actionable evidence checklist tailored to the active case flags.
 */
export function generateEvidenceChecklist(caseData, analysisInput) {
  const analysis = analysisInput || analyzeCase(caseData);
  const checkedSet = new Set(Array.isArray(caseData?.checkedEvidenceIds) ? caseData.checkedEvidenceIds : []);
  const items = [];

  const pushItem = (id, track, label, detail, priority = 'normal') => {
    items.push({
      id,
      track,
      label,
      detail,
      priority,
      checked: checkedSet.has(id),
    });
  };

  pushItem(
    'ev-core-ack',
    'connection_eligibility',
    'Retain application acknowledgement & filing date offline',
    'Keep the unredacted receipt private; use only the masked reference in shared follow-ups.',
    'normal'
  );
  pushItem(
    'ev-core-rules',
    'connection_eligibility',
    'Verify serving utility, road authority, and current rule verification date',
    `Current selected jurisdiction: ${analysis.jurisdiction.name}. Confirm whether any circular was updated recently.`,
    'normal'
  );

  if (analysis.incompleteDocuments.length > 0) {
    pushItem(
      'ev-incomplete-docs',
      'connection_eligibility',
      `Assemble ${analysis.incompleteDocuments.length} open/missing application document(s)`,
      analysis.incompleteDocuments.map((d) => `${d.name} (${d.status})`).join('; '),
      'high'
    );
    pushItem(
      'ev-deficiency-ack',
      'connection_eligibility',
      'Get dated acknowledgement when submitting missing documents',
      'Record who requested the document and the deadline stated on the official deficiency memo.',
      'high'
    );
  }

  if (analysis.otherTrackOpenDocuments.length > 0) {
    pushItem(
      'ev-track-open-docs',
      analysis.otherTrackOpenDocuments[0].track || 'reinstatement',
      `Obtain ${analysis.otherTrackOpenDocuments.length} open permit / restoration record(s)`,
      analysis.otherTrackOpenDocuments.map((d) => `${d.name} (${d.status})`).join('; '),
      'high'
    );
  }

  if (analysis.missingWrittenReasons.length > 0) {
    pushItem(
      'ev-written-order',
      analysis.missingWrittenReasons[0]?.track || 'connection_eligibility',
      'Submit written request for a signed rejection / speaking order',
      'Ask for the specific rule/policy citation and appellate authority, since verbal or blank rejections are flagged.',
      'high'
    );
  } else if (analysis.flags.some((f) => f.id === 'rejected_without_reason_record')) {
    pushItem(
      'ev-log-rejection-notice',
      'connection_eligibility',
      'Obtain and log the written rejection notice and policy citation',
      'Application is marked rejected without a recorded rejection notice; request a formal written order.',
      'high'
    );
  }

  if (analysis.roadDamageReports.length > 0) {
    pushItem(
      'ev-road-photos',
      'reinstatement',
      'Collect dated wide-angle road damage photos (avoid faces, number plates, door numbers)',
      'Document depth/extent of settling, pothole, loose aggregate, water pooling, and pedestrian safety hazards.',
      'high'
    );
    pushItem(
      'ev-road-sop',
      'reinstatement',
      'Request road-cut completion certificate & defect-liability confirmation',
      'Track separately with the municipal roads department — do not rely only on water utility closure remarks.',
      'high'
    );
  }

  if (analysis.flags.some((f) => f.id === 'reinstatement_completion_contradiction')) {
    pushItem(
      'ev-reinstatement-reinspection',
      'reinstatement',
      'Request joint site reinspection against the closed reinstatement record',
      'Attach your dated defect log showing post-work settling or damage after completion was marked.',
      'high'
    );
  }

  if (analysis.actorSummary.hasHandoffGap || analysis.actorSummary.missingHandoffRecord) {
    pushItem(
      'ev-handoff-memo',
      'reinstatement',
      'Request signed department / contractor handoff memo with actual completion date',
      'Confirm which department or contractor currently owns excavation vs surface reinstatement.',
      'high'
    );
  }

  if (analysis.feeSummary.hasRevisedScheduleMismatch) {
    pushItem(
      'ev-revised-schedule',
      analysis.feeSummary.scheduleAlerts[0]?.track || 'connection_eligibility',
      'Save both old and revised official fee schedule circulars',
      'Ask in writing which effective date governs your application date before paying any supplementary difference.',
      'high'
    );
  }

  if (analysis.feeSummary.classificationWarnings.length > 0) {
    pushItem(
      'ev-fee-classification',
      analysis.feeSummary.classificationWarnings[0]?.track || 'connection_eligibility',
      'Reconcile fee classification against official treasury receipts',
      'Keep private quotations and unverified demands strictly separated from verified official receipts.',
      'high'
    );
  }

  if (analysis.feeSummary.unverifiedDemands.count > 0) {
    pushItem(
      'ev-unverified-demand',
      'connection_eligibility',
      'Document unverified payment demand separately (do not treat as official fee)',
      'Record date, caller/role label, and stated amount — ask the authority to confirm payable charges in writing.',
      'high'
    );
  }

  if (analysis.feeSummary.contractorQuotations.count > 0) {
    pushItem(
      'ev-quote-scope',
      'service_activation',
      'Keep private contractor quotations distinct from official receipts',
      'Confirm whether the quoted internal plumbing work is optional or required under local rules.',
      'normal'
    );
  }

  const activationTrack = analysis.trackSummaries.find((t) => t.id === 'service_activation');
  if (activationTrack && (activationTrack.status !== 'not_started' || activationTrack.milestoneCount > 0)) {
    pushItem(
      'ev-meter-record',
      'service_activation',
      'Record meter installation date and initial reading privately',
      'Confirm consumer account activation and first billing cycle dates with the utility without sharing account credentials.',
      'normal'
    );
  }

  const completedCount = items.filter((item) => item.checked).length;
  return {
    items,
    completedCount,
    totalCount: items.length,
    progressPercent: items.length ? Math.round((completedCount / items.length) * 100) : 0,
  };
}

/**
 * Build a redacted-by-default plain-text follow-up dossier suitable for copying,
 * downloading, or printing for a municipal grievance / RTI / escalation follow-up.
 */
export function buildFollowUpDossier(caseData, { redact = true, referenceDate } = {}) {
  const effectiveCase = redact ? redactCaseRecord(caseData) : caseData || {};
  const analysis = analyzeCase(effectiveCase, { referenceDate });
  const chronology = generateChronology(effectiveCase, { redact: false });
  const checklist = generateEvidenceChecklist(effectiveCase, analysis);

  const lines = [
    'WATER CONNECTION & ROAD RESTORATION FOLLOW-UP DOSSIER',
    '='.repeat(54),
    `Redaction status: ${redact ? 'REDACTED BY DEFAULT (household IDs & payment refs masked)' : 'UNREDACTED (private local copy only — review carefully before sharing)'}`,
    `Jurisdiction: ${analysis.jurisdiction.name}`,
    `Locality (non-sensitive): ${effectiveCase.localityLabel ? (redact ? redactFreeText(effectiveCase.localityLabel) : effectiveCase.localityLabel) : 'Not provided'}`,
    `Household ref: ${effectiveCase.householdRef || 'Not provided'}`,
    `Application ref: ${effectiveCase.applicationRef || 'Not provided'}`,
    `Consumer ref: ${effectiveCase.consumerRef || 'Not provided'}`,
    '',
    'IMPORTANT NON-INFERENCE NOTICE',
    PLANNER_DISCLAIMER,
    PRIVACY_NOTICE,
    '',
    'TRACK STATUS SUMMARY (SEPARATED)',
    ...analysis.trackSummaries.map(
      (t) =>
        `- ${t.label}: ${t.status} | open docs: ${t.openDocumentCount}, inspections: ${t.inspectionCount}, flags: ${t.flagCount}`
    ),
    '',
    'KEY FOLLOW-UP FLAGS',
    ...(analysis.flags.length
      ? analysis.flags.map((f) => `- [${f.severity.toUpperCase()}] (${TRACK_BY_ID[f.track]?.shortLabel || f.track}) ${f.title}: ${f.detail}`)
      : ['- No automated discrepancy flags raised from current entries.']),
    '',
    'DEPARTMENTS & CONTRACTORS',
    ...(effectiveCase.actors || []).map(
      (a) => `- [${a.type}] ${a.name} — ${a.role} (tracks: ${(a.tracks || []).join(', ')})`
    ),
    '',
    'SEPARATED FEE LEDGER (NOT COMBINED)',
    `- Official Fees / Deposits (${analysis.feeSummary.officialFees.count}): ₹${analysis.feeSummary.officialFees.total.toLocaleString('en-IN')}`,
    `- Contractor Quotations — Non-official (${analysis.feeSummary.contractorQuotations.count}): ₹${analysis.feeSummary.contractorQuotations.total.toLocaleString('en-IN')}`,
    `- Unverified Demands — Disputed/Pending (${analysis.feeSummary.unverifiedDemands.count}): ₹${analysis.feeSummary.unverifiedDemands.total.toLocaleString('en-IN')}`,
    ...(effectiveCase.applicableScheduleVersion
      ? [
          `- User-recorded official circular reference (unverified): ${effectiveCase.applicableScheduleVersion}`,
        ]
      : []),
    ...(analysis.feeSummary.hasRevisedScheduleMismatch
      ? [
          `- Schedule revision alert: Reference "${analysis.feeSummary.activeScheduleVersion}" vs seen [${analysis.feeSummary.seenOfficialScheduleVersions.join(', ')}]`,
        ]
      : []),
    '',
    'CHRONOLOGY',
    ...(chronology.length
      ? chronology.map(
          (e) =>
            `- ${e.date || 'Date missing'} | [${TRACK_BY_ID[e.track]?.shortLabel || e.track}] ${e.title}${e.actor ? ` (Actor: ${e.actor})` : ''}${e.detail ? ` — ${e.detail}` : ''}${e.warning ? ` [FLAG: ${e.warning}]` : ''}`
        )
      : ['- No dated entries logged yet.']),
    '',
    `EVIDENCE CHECKLIST (${checklist.completedCount}/${checklist.totalCount} complete)`,
    ...checklist.items.map(
      (item) => `- [${item.checked ? 'x' : ' '}] (${TRACK_BY_ID[item.track]?.shortLabel || item.track}) ${item.label}`
    ),
    '',
    'LOCAL RULES & SOURCE VERIFICATION DATES',
    ...analysis.rulesWithFreshness.map(
      (rule) =>
        `- [${TRACK_BY_ID[rule.track]?.shortLabel || rule.track}] ${rule.title} (${rule.authority}; ${rule.sourceType === 'primary_document' ? 'Published document' : 'Official portal'}) | Published: ${rule.publishedDate || 'Unavailable'} | Effective: ${rule.effectiveDate || 'Verify locally'} | ${rule.freshness.label} | ${rule.safeUrl ? rule.sourceUrl : 'Link unavailable'}`
    ),
    ...(analysis.customSourcesWithFreshness.length
      ? [
          '',
          'USER-ENTERED SOURCE NOTES (NOT INDEPENDENTLY VERIFIED)',
          ...analysis.customSourcesWithFreshness.map(
            (src) =>
              `- ${src.title} (${src.authority || 'User-entered authority'}) | ${src.freshness.label} | ${src.safeUrl ? src.sourceUrl : 'Invalid/non-HTTPS URL removed'}`
          ),
        ]
      : []),
    '',
    'OFFICIAL APPEAL & GRIEVANCE ROUTES',
    ...analysis.routesWithFreshness.map(
      (r) =>
        `- [${TRACK_BY_ID[r.track]?.shortLabel || r.track}] ${r.label} (${r.authority}): ${r.url} — ${r.freshness.label}`
    ),
  ];

  return lines.join('\n');
}
