import {
  buildDuplicateSignature,
  compareSemver,
  diffNoticeVersions,
  evaluateRecordHealth,
  HEALTH_FLAG_LABELS,
  isNonEmptyString,
  JURISDICTION_LEVELS,
  normalizeComparisonText,
  PERMIT_CHANGE_LABELS,
  RECORD_ORIGIN_LABELS,
  SCHEMA_VERSION,
  validateNoticeRecord,
  VERIFICATION_LABELS,
  VERIFICATION_STATUSES,
} from './schemas.js';
import {
  canPerform,
  normalizeRole,
  redactSensitiveText,
  sanitizeForExportOrLog,
} from './privacy.js';
import { CITIZEN_JOURNEY_STEPS, EVIDENCE_CHECKLIST_ITEMS } from './i18n.js';

function csvCell(value) {
  let str = String(value ?? '');
  // Guard against CSV formula injection in spreadsheet tools
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replaceAll('"', '""')}"`;
}

/**
 * Attaches health metadata and duplicate warnings without mutating source records.
 */
export function enrichRecords(records, now = Date.now()) {
  const safeRecords = Array.isArray(records) ? records : [];
  return safeRecords.map((record) => {
    const health = evaluateRecordHealth(record, now);
    const duplicates = detectDuplicates(
      record,
      safeRecords.filter((other) => other.id !== record.id),
      { ignoreSeriesId: record.seriesId },
    );
    return {
      ...record,
      health,
      possibleDuplicates: duplicates,
    };
  });
}

export function filterRecords(records, filters = {}, now = Date.now()) {
  const query = normalizeComparisonText(filters.query || '');
  const jurisdiction = filters.jurisdictionLevel || 'all';
  const changeType = filters.changeType || 'all';
  const consultationStatus = filters.consultationStatus || 'all';
  const healthFlag = filters.healthFlag || 'all';
  const authority = filters.authority || 'all';
  const showSuperseded = filters.showSuperseded !== false;

  const enriched = enrichRecords(records, now);

  return enriched.filter((record) => {
    if (!showSuperseded && record.verificationStatus === 'superseded') return false;
    if (jurisdiction !== 'all' && record.jurisdictionLevel !== jurisdiction) return false;
    if (changeType !== 'all' && record.changeType !== changeType) return false;
    if (consultationStatus !== 'all' && record.consultationStatus !== consultationStatus) {
      return false;
    }
    if (authority !== 'all' && record.issuingAuthority !== authority) return false;
    if (healthFlag !== 'all' && !record.health.flags.includes(healthFlag)) return false;

    if (query) {
      const haystack = normalizeComparisonText(
        [
          record.id,
          record.referenceCode,
          record.title,
          record.routeCorridor,
          record.issuingAuthority,
          record.jurisdictionLabel,
          record.districtOrCity,
          record.summary,
          ...(record.affectedStops || []),
          ...(record.tags || []),
        ].join(' '),
      );
      const terms = query.split(' ').filter(Boolean);
      if (!terms.every((term) => haystack.includes(term))) return false;
    }

    return true;
  });
}

export function computeSummaryKpis(records, now = Date.now()) {
  const safeRecords = Array.isArray(records) ? records : [];
  const enriched = enrichRecords(safeRecords, now);
  const byJurisdiction = Object.fromEntries(JURISDICTION_LEVELS.map((level) => [level, 0]));

  let freshCount = 0;
  let flaggedCount = 0;
  let listedOpenWindowCount = 0;
  let supersededCount = 0;

  for (const record of enriched) {
    if (Object.hasOwn(byJurisdiction, record.jurisdictionLevel)) {
      byJurisdiction[record.jurisdictionLevel] += 1;
    }
    if (record.health.primaryFlag === 'fresh') freshCount += 1;
    if (
      record.health.flags.some((flag) =>
        ['stale', 'conflicting', 'incomplete', 'unavailable', 'expired_window'].includes(flag),
      )
    ) {
      flaggedCount += 1;
    }
    if (
      record.consultationStatus === 'open_window' &&
      !record.health.flags.includes('expired_window')
    ) {
      listedOpenWindowCount += 1;
    }
    if (record.verificationStatus === 'superseded') supersededCount += 1;
  }

  return {
    total: enriched.length,
    freshCount,
    flaggedCount,
    listedOpenWindowCount,
    supersededCount,
    byJurisdiction,
  };
}

/**
 * Returns chronological version chain for a logical notice series with field-level diffs.
 */
export function buildSeriesHistory(records, seriesId) {
  const matches = (Array.isArray(records) ? records : [])
    .filter((record) => record.seriesId === seriesId)
    .sort((a, b) => compareSemver(a.version, b.version));

  return matches.map((record, index) => ({
    record,
    diffsFromPrevious: index === 0 ? [] : diffNoticeVersions(matches[index - 1], record),
  }));
}

/**
 * Detects exact reference duplicates, duplicate signatures, and probable corridor duplicates.
 */
export function detectDuplicates(candidate, existingRecords, options = {}) {
  if (!candidate || typeof candidate !== 'object') return [];
  const list = Array.isArray(existingRecords) ? existingRecords : [];
  const ignoreSeriesId = options.ignoreSeriesId || null;

  const candidateRef = normalizeComparisonText(candidate.referenceCode);
  const candidateSig = buildDuplicateSignature(candidate);
  const candidateCorridor = normalizeComparisonText(candidate.routeCorridor);
  const candidateTitle = normalizeComparisonText(candidate.title);

  const matches = [];

  for (const existing of list) {
    if (!existing || existing.id === candidate.id) continue;
    if (ignoreSeriesId && existing.seriesId === ignoreSeriesId) continue;

    const existingRef = normalizeComparisonText(existing.referenceCode);
    const existingSig = buildDuplicateSignature(existing);
    const existingCorridor = normalizeComparisonText(existing.routeCorridor);
    const existingTitle = normalizeComparisonText(existing.title);

    if (candidateRef && candidateRef === existingRef) {
      matches.push({
        id: existing.id,
        referenceCode: existing.referenceCode,
        title: existing.title,
        reason: 'Exact matching official reference code.',
        severity: 'high',
      });
      continue;
    }

    if (
      candidate.publishedDate &&
      existing.publishedDate &&
      candidateSig === existingSig
    ) {
      matches.push({
        id: existing.id,
        referenceCode: existing.referenceCode,
        title: existing.title,
        reason: 'Same jurisdiction, issuing authority, corridor, and publication date.',
        severity: 'high',
      });
      continue;
    }

    if (
      candidateCorridor &&
      existingCorridor &&
      candidateCorridor === existingCorridor &&
      candidate.jurisdictionLevel === existing.jurisdictionLevel &&
      (candidate.issuingAuthority === existing.issuingAuthority ||
        (candidateTitle && candidateTitle === existingTitle))
    ) {
      matches.push({
        id: existing.id,
        referenceCode: existing.referenceCode,
        title: existing.title,
        reason: 'Same corridor and jurisdiction tier — verify whether this is a revision or duplicate.',
        severity: 'medium',
      });
    }
  }

  return matches;
}

/**
 * Validates and appends a new draft public notice record with duplicate blocking & PII redaction.
 */
export function submitDraftNotice({
  candidate,
  existingRecords,
  actorRole,
  allowDuplicate = false,
  now = Date.now(),
}) {
  const role = normalizeRole(actorRole);
  if (!canPerform(role, 'submit_draft_notice')) {
    return { ok: false, error: 'Current role is not permitted to submit draft notices.' };
  }

  const cleanTitle = redactSensitiveText(candidate?.title || '', { max: 200, multiline: false });
  const cleanSummary = redactSensitiveText(candidate?.summary || '', { max: 1200 });
  const cleanCorridor = redactSensitiveText(candidate?.routeCorridor || '', {
    max: 160,
    multiline: false,
  });
  const cleanAuthority = redactSensitiveText(candidate?.issuingAuthority || '', {
    max: 160,
    multiline: false,
  });
  const cleanJurisdiction = redactSensitiveText(candidate?.jurisdictionLabel || '', {
    max: 160,
    multiline: false,
  });
  const cleanRef = redactSensitiveText(candidate?.referenceCode || '', {
    max: 80,
    multiline: false,
  });

  const wasRedacted =
    cleanTitle.wasRedacted ||
    cleanSummary.wasRedacted ||
    cleanCorridor.wasRedacted ||
    cleanAuthority.wasRedacted ||
    cleanJurisdiction.wasRedacted ||
    cleanRef.wasRedacted;

  const idSlug = `DRAFT-${Math.abs(now % 1_000_000)
    .toString()
    .padStart(6, '0')}`;

  const prepared = {
    id: isNonEmptyString(candidate?.id) ? candidate.id.trim() : idSlug,
    seriesId: isNonEmptyString(candidate?.seriesId)
      ? candidate.seriesId.trim()
      : `series-${idSlug.toLowerCase()}`,
    schemaVersion: SCHEMA_VERSION,
    referenceCode: cleanRef.text,
    version: isNonEmptyString(candidate?.version) ? candidate.version.trim() : '1.0.0',
    title: cleanTitle.text,
    routeCorridor: cleanCorridor.text,
    jurisdictionLevel: candidate?.jurisdictionLevel || 'district',
    jurisdictionLabel: cleanJurisdiction.text,
    districtOrCity: redactSensitiveText(candidate?.districtOrCity || '', {
      max: 100,
      multiline: false,
    }).text,
    issuingAuthority: cleanAuthority.text,
    changeType: candidate?.changeType || 'route_extension',
    recordOrigin: 'illustrative_sample',
    verificationStatus:
      candidate?.verificationStatus === 'incomplete' ? 'incomplete' : 'pending_review',
    consultationStatus: candidate?.consultationStatus || 'not_specified',
    publishedDate: String(candidate?.publishedDate || '').trim(),
    effectiveDate: String(candidate?.effectiveDate || '').trim(),
    consultationOpenDate: String(candidate?.consultationOpenDate || '').trim(),
    consultationCloseDate: String(candidate?.consultationCloseDate || '').trim(),
    lastVerifiedAt: candidate?.lastVerifiedAt || '',
    sourceTitle: redactSensitiveText(candidate?.sourceTitle || 'Official notice source', {
      max: 160,
      multiline: false,
    }).text,
    sourceUrl: String(candidate?.sourceUrl || '').trim(),
    sourceUnavailable: Boolean(candidate?.sourceUnavailable),
    hasConflict: Boolean(candidate?.hasConflict),
    conflictSummary: redactSensitiveText(candidate?.conflictSummary || '', { max: 300 }).text,
    supersededById: null,
    summary: cleanSummary.text,
    plainGuidance: 'User-submitted draft awaiting independent verification on the issuing portal.',
    authorityResponseSummary: '',
    affectedStops: Array.isArray(candidate?.affectedStops)
      ? candidate.affectedStops
          .map((stop) => redactSensitiveText(stop, { max: 80, multiline: false }).text)
          .filter(Boolean)
      : [],
    tags: ['draft-submission'],
  };

  const validation = validateNoticeRecord(prepared, { now });
  if (!validation.valid) {
    return {
      ok: false,
      error: 'Notice record validation failed.',
      validationErrors: validation.errors,
      validationWarnings: validation.warnings,
      wasRedacted,
    };
  }

  const duplicates = detectDuplicates(prepared, existingRecords);
  if (duplicates.length > 0 && !allowDuplicate) {
    return {
      ok: false,
      error: 'Potential duplicate record detected. Review existing entries before saving.',
      duplicates,
      validationWarnings: validation.warnings,
      wasRedacted,
    };
  }

  const auditEntry = {
    id: `audit-${now}-${Math.floor(Math.random() * 1000)}`,
    timestamp: new Date(now).toISOString(),
    actorRole: role,
    action: 'draft_submitted',
    recordId: prepared.id,
    summary: `Submitted draft notice ${prepared.referenceCode} (${prepared.jurisdictionLevel})${
      wasRedacted ? ' with automatic PII redaction' : ''
    }${duplicates.length > 0 ? ' (override duplicate warning)' : ''}.`,
  };

  return {
    ok: true,
    record: prepared,
    auditEntry,
    validationWarnings: validation.warnings,
    duplicates,
    wasRedacted,
  };
}

/**
 * Adds a reviewer note (strictly role-gated & redacted) and appends an immutable audit record.
 */
export function addReviewerNote({
  notes,
  recordId,
  actorRole,
  noteType = 'verification_note',
  text,
  now = Date.now(),
}) {
  const role = normalizeRole(actorRole);
  if (!canPerform(role, 'add_reviewer_note')) {
    return {
      ok: false,
      error: 'Only Civic Reviewer or Catalog Editor roles can add reviewer notes.',
    };
  }
  if (!isNonEmptyString(recordId)) {
    return { ok: false, error: 'Target notice record ID is required.' };
  }
  const redacted = redactSensitiveText(text, { max: 800 });
  if (!redacted.text) {
    return { ok: false, error: 'Reviewer note text cannot be empty.' };
  }

  const note = {
    id: `rnote-${now}-${Math.floor(Math.random() * 1000)}`,
    recordId: recordId.trim(),
    authorRole: role,
    noteType,
    createdAt: new Date(now).toISOString(),
    text: redacted.text,
  };

  const auditEntry = {
    id: `audit-${now}-${Math.floor(Math.random() * 1000)}`,
    timestamp: new Date(now).toISOString(),
    actorRole: role,
    action: noteType === 'conflict_flag' ? 'conflict_note_added' : 'reviewer_note_added',
    recordId: note.recordId,
    summary: `Added ${noteType.replaceAll('_', ' ')} on ${note.recordId}${
      redacted.wasRedacted ? ' (sensitive values redacted)' : ''
    }.`,
  };

  return {
    ok: true,
    notes: [note, ...(Array.isArray(notes) ? notes : [])],
    note,
    auditEntry,
    wasRedacted: redacted.wasRedacted,
  };
}

/**
 * Updates verification status (Editor-only) with immutable audit entry.
 */
export function updateRecordVerificationStatus({
  records,
  recordId,
  actorRole,
  nextStatus,
  reason = '',
  now = Date.now(),
}) {
  const role = normalizeRole(actorRole);
  if (!canPerform(role, 'update_verification_status')) {
    return {
      ok: false,
      error: 'Only Catalog Editor role can change verification status.',
    };
  }
  if (!VERIFICATION_STATUSES.includes(nextStatus)) {
    return { ok: false, error: `Invalid verification status: ${String(nextStatus)}` };
  }

  const list = Array.isArray(records) ? records : [];
  const target = list.find((item) => item.id === recordId);
  if (!target) {
    return { ok: false, error: `Record ${recordId} not found.` };
  }

  const cleanReason = redactSensitiveText(reason, { max: 300, multiline: false });
  const updatedRecord = {
    ...target,
    verificationStatus: nextStatus,
    hasConflict: nextStatus === 'conflicting' ? true : target.hasConflict && nextStatus !== 'verified',
    conflictSummary:
      nextStatus === 'conflicting'
        ? cleanReason.text || target.conflictSummary || 'Flagged conflicting by editor.'
        : nextStatus === 'verified'
          ? ''
          : target.conflictSummary,
    lastVerifiedAt:
      nextStatus === 'verified' ? new Date(now).toISOString() : target.lastVerifiedAt,
  };

  const nextRecords = list.map((item) => (item.id === recordId ? updatedRecord : item));
  const auditEntry = {
    id: `audit-${now}-${Math.floor(Math.random() * 1000)}`,
    timestamp: new Date(now).toISOString(),
    actorRole: role,
    action: 'verification_status_updated',
    recordId,
    summary: `Status changed from "${target.verificationStatus}" to "${nextStatus}"${
      cleanReason.text ? `: ${cleanReason.text}` : '.'
    }`,
  };

  return { ok: true, records: nextRecords, updatedRecord, auditEntry };
}

export function computeJourneyProgress(completedSteps = [], checkedEvidence = []) {
  const stepSet = new Set(Array.isArray(completedSteps) ? completedSteps : []);
  const evSet = new Set(Array.isArray(checkedEvidence) ? checkedEvidence : []);

  const stepsDone = CITIZEN_JOURNEY_STEPS.filter((step) => stepSet.has(step.id)).length;
  const requiredItems = EVIDENCE_CHECKLIST_ITEMS.filter((item) => item.required);
  const optionalItems = EVIDENCE_CHECKLIST_ITEMS.filter((item) => !item.required);

  const requiredDone = requiredItems.filter((item) => evSet.has(item.id)).length;
  const optionalDone = optionalItems.filter((item) => evSet.has(item.id)).length;

  const totalItems = CITIZEN_JOURNEY_STEPS.length + EVIDENCE_CHECKLIST_ITEMS.length;
  const totalDone = stepsDone + requiredDone + optionalDone;

  return {
    stepsDone,
    stepsTotal: CITIZEN_JOURNEY_STEPS.length,
    requiredDone,
    requiredTotal: requiredItems.length,
    optionalDone,
    optionalTotal: optionalItems.length,
    overallPercent: totalItems === 0 ? 0 : Math.round((totalDone / totalItems) * 100),
    readyToSubmit: requiredDone === requiredItems.length,
  };
}

/**
 * Generates a PII-redacted plain-text preparation summary strictly separating
 * official source metadata from general guidance and user-entered notes.
 */
export function buildRedactedTextSummary({
  record,
  completedSteps = [],
  checkedEvidence = [],
  userNotes = '',
  now = Date.now(),
}) {
  const progress = computeJourneyProgress(completedSteps, checkedEvidence);
  const health = record ? evaluateRecordHealth(record, now) : null;
  const safeUserNotes = redactSensitiveText(userNotes, { max: 1200 });

  const lines = [
    'PUBLIC BUS ROUTE PERMIT CHANGE & PASSENGER CONSULTATION SUMMARY',
    'Independent Civic-Information Preparation Sheet (NOT an Official Submission or Decision)',
    '================================================================================',
    '',
    '[1] OFFICIAL / CATALOG SOURCE METADATA (Verify Live on Authority Portal)',
  ];

  if (record) {
    lines.push(
      `Notice ID: ${record.id} | Version: v${record.version}`,
      `Reference Code: ${record.referenceCode}`,
      `Origin Label: ${RECORD_ORIGIN_LABELS[record.recordOrigin] || record.recordOrigin}`,
      `Title: ${record.title}`,
      `Route / Corridor: ${record.routeCorridor}`,
      `Jurisdiction Level: ${record.jurisdictionLevel.toUpperCase()} — ${record.jurisdictionLabel}`,
      `Issuing Authority: ${record.issuingAuthority}`,
      `Change Type: ${PERMIT_CHANGE_LABELS[record.changeType] || record.changeType}`,
      `Verification Status: ${VERIFICATION_LABELS[record.verificationStatus] || record.verificationStatus}`,
      `Freshness / Flags: ${health.flags.map((f) => HEALTH_FLAG_LABELS[f] || f).join(', ')}`,
      `Published Date: ${record.publishedDate || 'Not published'}`,
      `Effective Date: ${record.effectiveDate || 'Not published'}`,
      `Consultation Window: ${record.consultationOpenDate || 'Not published'} to ${record.consultationCloseDate || 'Not published'}`,
      `Last Verified: ${record.lastVerifiedAt || 'Not verified'}`,
      `Official Source URL: ${record.sourceUrl || (record.sourceUnavailable ? 'Source unavailable' : 'Not published')}`,
      `Authority Response: ${record.authorityResponseSummary || 'None published in catalog'}`,
    );
  } else {
    lines.push('No specific notice selected.');
  }

  lines.push(
    '',
    '[2] CITIZEN JOURNEY & EVIDENCE PROGRESS',
    `Steps completed: ${progress.stepsDone}/${progress.stepsTotal}`,
    `Required evidence ready: ${progress.requiredDone}/${progress.requiredTotal}`,
    `Optional evidence ready: ${progress.optionalDone}/${progress.optionalTotal}`,
    '',
    'CHECKLIST:',
  );

  const evSet = new Set(checkedEvidence);
  for (const item of EVIDENCE_CHECKLIST_ITEMS) {
    lines.push(
      `${evSet.has(item.id) ? '[x]' : '[ ]'} (${item.required ? 'Required' : 'Optional'}) ${item.label}`,
    );
  }

  lines.push(
    '',
    '[3] USER-ENTERED NOTES (NOT OFFICIAL CASE STATUS)',
    safeUserNotes.text || 'No user notes entered.',
  );

  if (safeUserNotes.wasRedacted) {
    lines.push('[Note: Detected sensitive personal data was automatically redacted.]');
  }

  lines.push(
    '',
    'DISCLAIMER:',
    'Civic Help Setu is independent and cannot guarantee permit outcomes, live deadlines, or eligibility.',
    'Do not include passwords, OTPs, Aadhaar/PAN/passport numbers, bank credentials, or private IDs.',
  );

  return lines.join('\n');
}

export function exportPublicRecordsJson(records, now = Date.now()) {
  const enriched = enrichRecords(records, now).map((record) => ({
    ...sanitizeForExportOrLog(record),
    health: record.health,
  }));
  return JSON.stringify(
    {
      schema: 'civic-help-setu/bus-route-permit-consultation-explorer',
      schemaVersion: SCHEMA_VERSION,
      exportedAt: new Date(now).toISOString(),
      disclaimer:
        'Independent civic-information export. Verify active notices and deadlines directly on issuing authority portals.',
      count: enriched.length,
      records: enriched,
    },
    null,
    2,
  );
}

export function exportPublicRecordsCsv(records, now = Date.now()) {
  const headers = [
    'id',
    'seriesId',
    'version',
    'referenceCode',
    'title',
    'jurisdictionLevel',
    'jurisdictionLabel',
    'issuingAuthority',
    'routeCorridor',
    'changeType',
    'recordOrigin',
    'verificationStatus',
    'primaryHealthFlag',
    'consultationStatus',
    'publishedDate',
    'effectiveDate',
    'consultationOpenDate',
    'consultationCloseDate',
    'lastVerifiedAt',
    'sourceUrl',
  ];

  const rows = enrichRecords(records, now).map((record) => {
    const clean = sanitizeForExportOrLog(record);
    return headers
      .map((header) => {
        if (header === 'primaryHealthFlag') return csvCell(record.health.primaryFlag);
        return csvCell(clean[header] ?? '');
      })
      .join(',');
  });

  return [headers.map(csvCell).join(','), ...rows].join('\n');
}
