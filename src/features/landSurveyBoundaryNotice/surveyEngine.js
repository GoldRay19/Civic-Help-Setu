/**
 * @file surveyEngine.js
 * @description Pure domain engine for the Government Land Survey Boundary Notice and
 * Objection Preparation Workspace (#5492). Handles multi-notice management, masked
 * identifiers, conflicting map versions, rescheduled hearings, joint-parcel parties,
 * missing notice pages, state-specific workflows, chronology, checklists, and
 * masked-by-default neutral summary export — strictly without determining ownership,
 * boundaries, or legal rights.
 */

import {
  CATALOG_REFERENCE_DATE,
  EVIDENCE_CHECKLIST_TEMPLATES,
  HEARING_STATUS_OPTIONS,
  HEARING_VERIFICATION_WARNING,
  MISSING_PAGE_OPTIONS,
  NON_DETERMINATION_NOTICE,
  PARTY_ROLE_OPTIONS,
  RECORD_CATEGORIES,
  STATE_WORKFLOWS,
} from './catalog.js';
import {
  isVerifiedOfficialUrl,
  maskParcelReference,
  maskSurveyReference,
  redactSensitiveText,
  sanitizePartyLabel,
} from './privacy.js';

const ROLE_LABEL_MAP = Object.fromEntries(PARTY_ROLE_OPTIONS.map((r) => [r.id, r.label]));
const MISSING_PAGE_LABEL_MAP = Object.fromEntries(MISSING_PAGE_OPTIONS.map((m) => [m.id, m.label]));
const HEARING_STATUS_LABEL_MAP = Object.fromEntries(HEARING_STATUS_OPTIONS.map((h) => [h.id, h.label]));

/**
 * Returns the state-specific workflow with verified official HTTPS portal links.
 * @param {string} stateId
 */
export function getStateWorkflow(stateId) {
  const workflow = STATE_WORKFLOWS[stateId] || STATE_WORKFLOWS.other;
  const verifiedPortals = (workflow.portals || []).filter((p) => isVerifiedOfficialUrl(p.url));
  return {
    ...workflow,
    portals: verifiedPortals,
  };
}

/**
 * Normalizes a notice record, applying privacy redaction and masked identifiers.
 * @param {object} input
 */
export function normalizeNoticeRecord(input = {}) {
  const stateId = STATE_WORKFLOWS[input.stateId] ? input.stateId : 'other';
  const recordId = String(input.id || `notice-${Date.now()}`);
  const rawParcelRef = String(input.rawParcelRef ?? input.parcelRef ?? '').trim();
  const rawSurveyRef = String(input.rawSurveyRef ?? input.surveyRef ?? '').trim();

  const issuerClean = redactSensitiveText(String(input.noticeIssuer ?? '').trim());
  const localityClean = redactSensitiveText(String(input.villageOrWard ?? '').trim());
  const notesClean = redactSensitiveText(String(input.notes ?? '').trim());
  const titleClean = redactSensitiveText(String(input.title ?? '').trim());

  const relatedParties = Array.isArray(input.relatedParties)
    ? input.relatedParties.map((party, idx) => {
        const role = PARTY_ROLE_OPTIONS.some((r) => r.id === party?.role) ? party.role : 'co_sharer';
        const fallback = `${ROLE_LABEL_MAP[role] || 'Related Party'} ${idx + 1}`;
        const sanitized = sanitizePartyLabel(party?.label, fallback);
        const noticeServed = ['served', 'not_served', 'unknown'].includes(party?.noticeServed)
          ? party.noticeServed
          : 'unknown';
        return {
          id: String(party?.id || `party-${idx + 1}`),
          label: sanitized.label,
          role,
          noticeServed,
          piiRedacted: sanitized.piiDetected,
        };
      })
    : [];

  const mapVersions = Array.isArray(input.mapVersions)
    ? input.mapVersions.map((mv, idx) => ({
        id: String(mv?.id || `map-${idx + 1}`),
        sourceLabel: redactSensitiveText(String(mv?.sourceLabel ?? `Map Sheet ${idx + 1}`).trim()).text,
        versionDate: normalizeISODate(mv?.versionDate),
        recordedArea: redactSensitiveText(String(mv?.recordedArea ?? '').trim()).text,
        scaleNote: redactSensitiveText(String(mv?.scaleNote ?? '').trim()).text,
        discrepancyNote: redactSensitiveText(String(mv?.discrepancyNote ?? '').trim()).text,
      }))
    : [];

  const hearingHistory = Array.isArray(input.hearingHistory)
    ? input.hearingHistory
        .map((h) => ({
          date: normalizeISODate(h?.date),
          status: HEARING_STATUS_LABEL_MAP[h?.status] ? h.status : 'scheduled',
          note: redactSensitiveText(String(h?.note ?? '').trim()).text,
          verifiedWithOffice: Boolean(h?.verifiedWithOffice),
        }))
        .sort((a, b) => (a.date || '9999-99-99').localeCompare(b.date || '9999-99-99'))
    : [];

  const hearingDate = normalizeISODate(input.hearingDate ?? hearingHistory.at(-1)?.date ?? '');
  const hearingStatus = HEARING_STATUS_LABEL_MAP[input.hearingStatus]
    ? input.hearingStatus
    : hearingHistory.length > 1
      ? 'rescheduled'
      : 'scheduled';

  const missingPages = Array.isArray(input.missingPages)
    ? input.missingPages.filter((id) => Boolean(MISSING_PAGE_LABEL_MAP[id]))
    : [];

  const parcelType = input.parcelType === 'joint' ? 'joint' : 'single';
  const maskedParcelRef = maskParcelReference(rawParcelRef);
  const maskedSurveyRef = maskSurveyReference(rawSurveyRef);

  return {
    id: recordId,
    recordOrigin:
      input.recordOrigin === 'synthetic_fixture' || recordId.startsWith('sample-')
        ? 'synthetic_fixture'
        : 'user_entered',
    stateId,
    title:
      titleClean.text ||
      `${getStateWorkflow(stateId).name} · ${maskedParcelRef} (${maskedSurveyRef})`,
    noticeIssuer: issuerClean.text || 'Issuing Survey / Revenue Office (unentered)',
    villageOrWard: localityClean.text || 'Village / Ward not specified',
    rawSurveyRef,
    maskedSurveyRef,
    rawParcelRef,
    maskedParcelRef,
    parcelType,
    hearingDate,
    hearingStatus,
    hearingHistory:
      hearingHistory.length > 0
        ? hearingHistory
        : hearingDate
          ? [{ date: hearingDate, status: hearingStatus, note: 'Printed notice date', verifiedWithOffice: false }]
          : [],
    missingPages,
    relatedParties,
    mapVersions,
    notes: notesClean.text,
    redactionApplied:
      issuerClean.redactionCount > 0 ||
      localityClean.redactionCount > 0 ||
      notesClean.redactionCount > 0 ||
      relatedParties.some((p) => p.piiRedacted),
  };
}

/** Accepts only real calendar dates in ISO YYYY-MM-DD form. */
function normalizeISODate(value) {
  const date = String(value ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return '';
  const [year, month, day] = date.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return parsed.getUTCFullYear() === year && parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === day
    ? date
    : '';
}

/**
 * Adds a related party to a notice using a privacy-safe label.
 * @param {object} notice
 * @param {{ label: string, role?: string, noticeServed?: string }} partyInput
 */
export function addRelatedParty(notice, partyInput = {}) {
  const role = PARTY_ROLE_OPTIONS.some((r) => r.id === partyInput.role)
    ? partyInput.role
    : 'co_sharer';
  const count = (notice.relatedParties || []).length + 1;
  const fallback = `${ROLE_LABEL_MAP[role] || 'Related Party'} ${count}`;
  const sanitized = sanitizePartyLabel(partyInput.label, fallback);
  const noticeServed = ['served', 'not_served', 'unknown'].includes(partyInput.noticeServed)
    ? partyInput.noticeServed
    : 'unknown';

  const newParty = {
    id: `party-${Date.now()}-${count}`,
    label: sanitized.label,
    role,
    noticeServed,
    piiRedacted: sanitized.piiDetected,
  };

  return {
    notice: {
      ...notice,
      relatedParties: [...(notice.relatedParties || []), newParty],
    },
    addedParty: newParty,
    piiDetected: sanitized.piiDetected,
    categories: sanitized.categories,
  };
}

/**
 * Adds a map version entry to a notice for side-by-side comparison.
 * @param {object} notice
 * @param {object} mapInput
 */
export function addMapVersion(notice, mapInput = {}) {
  const idx = (notice.mapVersions || []).length + 1;
  const nextVersion = {
    id: `map-${Date.now()}-${idx}`,
    sourceLabel: redactSensitiveText(String(mapInput.sourceLabel || `Map Sheet ${idx}`).trim()).text,
    versionDate: String(mapInput.versionDate || '').trim(),
    recordedArea: redactSensitiveText(String(mapInput.recordedArea || '').trim()).text,
    scaleNote: redactSensitiveText(String(mapInput.scaleNote || '').trim()).text,
    discrepancyNote: redactSensitiveText(String(mapInput.discrepancyNote || '').trim()).text,
  };

  return {
    ...notice,
    mapVersions: [...(notice.mapVersions || []), nextVersion],
  };
}

/**
 * Evaluates whether recorded map versions show conflicting dates, areas, or notes.
 * Never determines which map version is legally valid.
 * @param {object} notice
 */
export function detectMapVersionConflicts(notice) {
  const versions = Array.isArray(notice?.mapVersions) ? notice.mapVersions : [];
  const areas = [...new Set(versions.map((v) => v.recordedArea.trim()).filter(Boolean))];
  const dates = [...new Set(versions.map((v) => v.versionDate.trim()).filter(Boolean))];
  const hasExplicitDiscrepancyNote = versions.some((v) =>
    /(?:differ|shift|mismatch|conflict|discrepancy|overlap|reduced|unverified|variation)/i.test(
      v.discrepancyNote || '',
    ),
  );

  const conflictReasons = [];
  if (versions.length >= 2 && areas.length > 1) {
    conflictReasons.push(`Recorded areas differ across map versions (${areas.join(' vs ')}).`);
  }
  if (versions.length >= 2 && dates.length > 1) {
    conflictReasons.push(`Multiple map issue/survey dates recorded (${dates.join(', ')}).`);
  }
  if (versions.length >= 2 && hasExplicitDiscrepancyNote) {
    conflictReasons.push('Boundary or overlay discrepancy noted between recorded map sheets.');
  }

  return {
    hasConflict: conflictReasons.length > 0,
    versionCount: versions.length,
    distinctAreas: areas,
    distinctDates: dates,
    conflictReasons,
    nonConclusiveGuidance:
      'Conflicting map versions indicate records to compare with the survey office (certified original settlement sheet vs digitised overlay or old-to-new correlation). This tool does not decide which map or boundary is legally binding.',
  };
}

/**
 * Evaluates hearing dates, rescheduling/adjournment history, and direct-verification status.
 * @param {object} notice
 */
export function resolveHearingStatus(notice) {
  const history = [...(notice?.hearingHistory || [])].sort((a, b) =>
    (a.date || '9999-99-99').localeCompare(b.date || '9999-99-99'),
  );
  const latestEntry = history.length > 0 ? history[history.length - 1] : null;
  const effectiveDate = notice?.hearingDate ?? latestEntry?.date ?? '';
  const status = notice?.hearingStatus || latestEntry?.status || 'scheduled';

  const isRescheduled =
    status === 'rescheduled' ||
    status === 'adjourned' ||
    history.length > 1 ||
    history.some((h) => h.status === 'rescheduled' || h.status === 'adjourned');

  const isUnconfirmed = status === 'unconfirmed' || !effectiveDate;
  const matchingEntry = history.filter((entry) => entry.date === effectiveDate).at(-1);
  const verifiedWithOffice = Boolean(
    effectiveDate && !isUnconfirmed && matchingEntry?.verifiedWithOffice,
  );

  return {
    effectiveDate: effectiveDate || 'Date not confirmed',
    status,
    statusLabel: HEARING_STATUS_LABEL_MAP[status] || status,
    isRescheduled,
    isUnconfirmed,
    verifiedWithOffice,
    history,
    verificationWarning: HEARING_VERIFICATION_WARNING,
  };
}

/**
 * Checks whether the notice is missing required pages or core reference fields.
 * @param {object} notice
 */
export function evaluateNoticeCompleteness(notice) {
  const missingPageIds = Array.isArray(notice?.missingPages) ? notice.missingPages : [];
  const missingPageItems = missingPageIds.map((id) => ({
    id,
    label: MISSING_PAGE_LABEL_MAP[id] || id,
  }));

  const warnings = [];
  if (missingPageItems.length > 0) {
    warnings.push(
      `Missing notice pages flagged: ${missingPageItems.map((m) => m.label).join('; ')}. Ask the issuing office how to inspect or request the complete notice.`,
    );
  }
  if (!notice?.rawSurveyRef) {
    warnings.push('Survey/file reference is missing; obtain the inward or case reference from the issuing office.');
  }
  if (!notice?.hearingDate) {
    warnings.push('Hearing or measurement date is not recorded; confirm directly with the issuing office.');
  }

  return {
    isIncomplete: missingPageItems.length > 0 || !notice?.rawSurveyRef || !notice?.hearingDate,
    missingPageItems,
    warnings,
  };
}

/**
 * Summarizes joint-parcel co-sharers and adjoining holders with privacy-safe labels.
 * Never determines shares, partition validity, or title.
 * @param {object} notice
 */
export function evaluateJointParcelContext(notice) {
  const parties = Array.isArray(notice?.relatedParties) ? notice.relatedParties : [];
  const coSharers = parties.filter((p) => p.role === 'co_sharer');
  const adjoiningHolders = parties.filter((p) => p.role === 'adjoining_holder');
  const unservedParties = parties.filter((p) => p.noticeServed === 'not_served');
  const unknownServiceParties = parties.filter((p) => p.noticeServed === 'unknown');
  const isJointParcel = notice?.parcelType === 'joint' || coSharers.length > 1;

  return {
    isJointParcel,
    partyCount: parties.length,
    coSharerCount: coSharers.length,
    adjoiningCount: adjoiningHolders.length,
    unservedParties,
    unknownServiceParties,
    jointGuidance: isJointParcel
      ? 'Joint parcel recorded: verify whether all co-sharers and adjoining holders received notice. Revenue co-sharer entries do not adjudicate legal partition or title.'
      : 'Single-parcel record: also verify notice service to adjoining parcel holders along any contested boundary.',
  };
}

/**
 * Evaluates a notice across all operational dimensions without determining legal rights.
 * @param {object} notice
 */
export function evaluateNoticeRecord(notice) {
  const normalized = normalizeNoticeRecord(notice);
  return {
    notice: normalized,
    stateWorkflow: getStateWorkflow(normalized.stateId),
    mapConflicts: detectMapVersionConflicts(normalized),
    hearing: resolveHearingStatus(normalized),
    completeness: evaluateNoticeCompleteness(normalized),
    jointParcel: evaluateJointParcelContext(normalized),
  };
}

/**
 * Builds the contextualized evidence checklist for a notice.
 * @param {object} notice
 * @param {Record<string, boolean>} checkedMap
 */
export function buildPreparedChecklist(notice, checkedMap = {}) {
  const mapConflicts = detectMapVersionConflicts(notice);
  const hearing = resolveHearingStatus(notice);
  const completeness = evaluateNoticeCompleteness(notice);
  const jointParcel = evaluateJointParcelContext(notice);

  const items = EVIDENCE_CHECKLIST_TEMPLATES.map((tpl) => {
    let priority = 'standard';
    if (tpl.triggerHint === 'missing_pages' && completeness.isIncomplete) priority = 'high';
    if (tpl.triggerHint === 'rescheduled_hearing' && (hearing.isRescheduled || !hearing.verifiedWithOffice)) {
      priority = 'high';
    }
    if (tpl.triggerHint === 'map_conflict' && mapConflicts.hasConflict) priority = 'high';
    if (tpl.triggerHint === 'joint_parcel' && (jointParcel.isJointParcel || jointParcel.unservedParties.length > 0)) {
      priority = 'high';
    }
    return {
      ...tpl,
      priority,
      checked: Boolean(checkedMap?.[tpl.id]),
    };
  });

  const completedCount = items.filter((item) => item.checked).length;
  return {
    items,
    completedCount,
    totalCount: items.length,
  };
}

/**
 * Builds a unified chronological timeline combining map versions, hearing dates, and user-logged steps.
 * @param {object} notice
 * @param {Array<object>} customEvents
 */
export function buildNoticeChronology(notice, customEvents = []) {
  const entries = [];

  for (const mv of notice?.mapVersions || []) {
    entries.push({
      id: `chron-map-${mv.id}`,
      date: mv.versionDate || '',
      category: 'Map Version',
      summary: `${mv.sourceLabel}${mv.recordedArea ? ` (${mv.recordedArea})` : ''}`,
      note: mv.discrepancyNote || mv.scaleNote || '',
    });
  }

  for (let i = 0; i < (notice?.hearingHistory || []).length; i += 1) {
    const h = notice.hearingHistory[i];
    entries.push({
      id: `chron-hearing-${i + 1}`,
      date: h.date || '',
      category: `Hearing (${HEARING_STATUS_LABEL_MAP[h.status] || h.status})`,
      summary: h.verifiedWithOffice ? 'Confirmed directly with issuing office' : 'Pending direct office verification',
      note: h.note || '',
    });
  }

  for (const ev of customEvents || []) {
    entries.push({
      id: String(ev.id || `chron-custom-${entries.length + 1}`),
      date: normalizeISODate(ev.date),
      category: redactSensitiveText(String(ev.category || 'Preparation Milestone').trim()).text,
      summary: redactSensitiveText(String(ev.summary || '').trim()).text,
      note: redactSensitiveText(String(ev.note || '').trim()).text,
    });
  }

  return entries.sort((a, b) => (a.date || '9999-99-99').localeCompare(b.date || '9999-99-99'));
}

// Rebuild exportable fields from structured values. Names and parcel numbers can
// appear in any free-text field, even when they evade pattern-based redaction.
const exportDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : '';
const milestoneTypes = ['Record Request', 'Objection Filed', 'Office Verification', 'Site Observation'];

function exportHistory(notice, events) {
  const maps = notice.mapVersions.map((map, index) => ({
    id: `map-${index + 1}`,
    sourceLabel: `Map sheet ${index + 1}`,
    versionDate: exportDate(map.versionDate),
  }));
  const hearings = notice.hearingHistory.map(({ date, status, verifiedWithOffice }) => ({
    date: exportDate(date), status, verifiedWithOffice,
  }));
  const milestones = events.map(({ category, date }) => ({
    category: milestoneTypes.includes(category) ? category : 'Preparation milestone',
    date: exportDate(date),
    summary: 'Details kept in private workspace',
  }));
  return {
    maps,
    hearings,
    chronology: buildNoticeChronology({ mapVersions: maps, hearingHistory: hearings }, milestones),
  };
}

/**
 * Exports a neutral summary packet across one or more notices.
 * By default, full parcel and survey references are masked and all PII is redacted.
 * Never outputs ownership, boundary, or legal rights determinations.
 * @param {object} params
 */
export function buildNeutralSummaryPacket({
  notices = [],
  activeNoticeId = null,
  checkedIdsByNotice = {},
  chronologyEventsByNotice = {},
} = {}) {
  const selectedNotices = activeNoticeId
    ? notices.filter((n) => n.id === activeNoticeId)
    : notices;

  const summarizedNotices = selectedNotices.map((rawNotice, index) => {
    const evalResult = evaluateNoticeRecord(rawNotice);
    const { notice, stateWorkflow, mapConflicts, hearing, completeness, jointParcel } = evalResult;
    const checklist = buildPreparedChecklist(notice, checkedIdsByNotice[notice.id] || {});
    const { maps, hearings, chronology } = exportHistory(notice, chronologyEventsByNotice[notice.id] || []);

    return {
      id: `notice-${index + 1}`,
      recordOrigin: notice.recordOrigin,
      title: `${stateWorkflow.name} survey notice`,
      stateId: stateWorkflow.id,
      stateName: stateWorkflow.name,
      issuingDepartment: stateWorkflow.issuingDepartment,
      noticeIssuer: 'See original notice',
      villageOrWard: 'Withheld',
      parcelReference: notice.maskedParcelRef,
      surveyReference: notice.maskedSurveyRef,
      identifiersMasked: true,
      parcelType: notice.parcelType,
      terminology: stateWorkflow.terminology,
      officialPortals: stateWorkflow.portals.map((p) => ({
        label: p.label,
        url: p.url,
        issuingAuthority: p.issuingAuthority,
        jurisdiction: p.jurisdiction,
        publicationDate: p.publicationDate,
        effectiveDate: p.effectiveDate,
        lastVerifiedDate: p.lastVerifiedDate,
        sourceStatus: p.sourceStatus,
      })),
      hearing: {
        effectiveDate: exportDate(hearing.effectiveDate) || 'Date not confirmed',
        statusLabel: hearing.statusLabel,
        isRescheduled: hearing.isRescheduled,
        verifiedWithOffice: hearing.verifiedWithOffice,
        history: hearings,
      },
      missingPages: completeness.missingPageItems.map((m) => m.label),
      mapVersions: maps,
      mapConflictDetected: mapConflicts.hasConflict,
      mapConflictReasons: mapConflicts.conflictReasons.map((reason) => reason.split(' (')[0]),
      relatedParties: notice.relatedParties.map((p, partyIndex) => ({
        label: `Party ${partyIndex + 1}`,
        role: ROLE_LABEL_MAP[p.role] || p.role,
        noticeServed: p.noticeServed,
      })),
      jointParcelGuidance: jointParcel.jointGuidance,
      checklist: checklist.items.map((item) => ({
        id: item.id,
        label: item.label,
        priority: item.priority,
        checked: item.checked,
      })),
      chronology,
      notes: '',
    };
  });

  const packet = {
    schemaVersion: '2.0.0',
    catalogReviewedDate: CATALOG_REFERENCE_DATE,
    identifiersMasked: true,
    nonDeterminationStatement: NON_DETERMINATION_NOTICE,
    hearingVerificationWarning: HEARING_VERIFICATION_WARNING,
    recordDistinctions: RECORD_CATEGORIES.map((c) => ({
      title: c.title,
      whatItShows: c.whatItShows,
      whatItDoesNotProve: c.whatItDoesNotProve,
    })),
    notices: summarizedNotices,
  };

  const lines = [
    'LAND SURVEY BOUNDARY NOTICE & OBJECTION PREPARATION SUMMARY (NEUTRAL PACKET)',
    `Official portal links reviewed: ${CATALOG_REFERENCE_DATE}`,
    'Identifier Protection: Full parcel and survey references are always masked in this export.',
    '',
    `[NON-DETERMINATION] ${NON_DETERMINATION_NOTICE}`,
    `[VERIFY HEARING DATES] ${HEARING_VERIFICATION_WARNING}`,
    '',
  ];

  summarizedNotices.forEach((n, index) => {
    lines.push(`--- Notice ${index + 1}: ${n.title} ---`);
    lines.push(`Record origin: ${n.recordOrigin === 'synthetic_fixture' ? 'Synthetic sample, not a real notice' : 'User-entered; not verified by this workspace'}`);
    lines.push(`State/UT Workflow: ${n.stateName} (${n.issuingDepartment})`);
    lines.push(`Notice Issuer: ${n.noticeIssuer}`);
    lines.push(`Village / Ward: ${n.villageOrWard}`);
    lines.push(`Affected Parcel Ref: ${n.parcelReference} (${n.parcelType === 'joint' ? 'Joint parcel' : 'Single parcel'})`);
    lines.push(`Survey / Case Ref: ${n.surveyReference}`);
    lines.push(`Hearing / Measurement Date: ${n.hearing.effectiveDate} | Status: ${n.hearing.statusLabel}${n.hearing.isRescheduled ? ' [RESCHEDULED/ADJOURNED]' : ''}`);
    lines.push(`Direct Office Confirmation: ${n.hearing.verifiedWithOffice ? 'Marked confirmed by user' : 'NOT YET CONFIRMED — verify directly with issuing office'}`);

    if (n.missingPages.length > 0) {
      lines.push(`Missing Notice Pages: ${n.missingPages.join(', ')}`);
    }
    if (n.mapConflictDetected) {
      lines.push(`Map Version Discrepancies: ${n.mapConflictReasons.join(' | ')}`);
    }

    lines.push('Related Parties (Privacy-Safe Labels):');
    if (n.relatedParties.length === 0) {
      lines.push('  - None recorded');
    } else {
      n.relatedParties.forEach((p) => {
        lines.push(`  - ${p.label} [${p.role}] · Notice status: ${p.noticeServed}`);
      });
    }

    lines.push('Checklist Status:');
    n.checklist.forEach((c) => {
      lines.push(`  [${c.checked ? 'x' : ' '}] (${c.priority}) ${c.label}`);
    });

    lines.push('Chronology:');
    n.chronology.forEach((ev) => {
      lines.push(`  - ${ev.date || 'Date pending'} | ${ev.category}: ${ev.summary}${ev.note ? ` — ${ev.note}` : ''}`);
    });

    lines.push('Official State Portals & Provenance:');
    n.officialPortals.forEach((p) => {
      lines.push(`  - ${p.label}: ${p.url} | Issuer: ${p.issuingAuthority} | Jurisdiction: ${p.jurisdiction} | Link reviewed: ${p.lastVerifiedDate} | Publication/effective dates: ${p.publicationDate || 'not stated'} / ${p.effectiveDate || 'not stated'} | Status: official portal link reviewed`);
    });

    if (n.notes) {
      lines.push(`Preparation Notes: ${n.notes}`);
    }
    lines.push('');
  });

  return {
    packet,
    textSummary: lines.join('\n'),
  };
}
