/**
 * @file reportEngine.js
 * @description Pure, immutable workflow engine for reporting wrong, disconnected,
 * duplicated, or misrouted emergency helplines, detecting duplicates, rejecting
 * malicious or PII-bearing payloads, gating review transitions, staging verified
 * contact corrections, and maintaining an append-only role-only audit history.
 */

import { BASELINE_HELPLINES, PROVENANCE_OVERLAY } from './catalog.js';
import {
  FORBIDDEN_PERSONAL_KEYS,
  detectMaliciousContent,
  detectPersonalOrStaffData,
  escapeCsvCell,
  sanitizeFieldText,
  toPublicListingProjection,
  validateEvidenceUrl,
} from './privacy.js';
import {
  AGING_AFTER_DAYS,
  ALLOWED_TRANSITIONS,
  FIELD_LIMITS,
  FORBIDDEN_MASS_ASSIGNMENT_KEYS,
  FORBIDDEN_PROTOTYPE_KEYS,
  ISSUE_TYPE_IDS,
  MAX_AUDIT_ENTRIES,
  MAX_REPORTS,
  OPEN_REPORT_STATUSES,
  REJECTION_REASON_IDS,
  REPORT_STATUSES,
  ROLES,
  SCHEMA_VERSION,
  SOURCE_STATUSES,
  STALE_AFTER_DAYS,
  daysBetweenIsoDates,
  findForbiddenKeys,
  getTodayIsoDate,
  isFutureIsoDate,
  isPlainObject,
  isValidPhoneCandidate,
  normalizePhoneDigits,
  parseIsoDate,
} from './schema.js';

let localCounter = 0;

function nextId(prefix, now = new Date()) {
  localCounter += 1;
  const ts = (now instanceof Date ? now.getTime() : Date.now()).toString(36);
  return `${prefix}-${ts}-${localCounter.toString(36)}`;
}

export function createInitialWorkflowState(overrides = {}) {
  return {
    schemaVersion: SCHEMA_VERSION,
    persistLocally: Boolean(overrides.persistLocally),
    reports: Array.isArray(overrides.reports) ? overrides.reports : [],
    auditLog: Array.isArray(overrides.auditLog) ? overrides.auditLog : [],
    verifiedCorrections:
      overrides.verifiedCorrections && isPlainObject(overrides.verifiedCorrections)
        ? { ...overrides.verifiedCorrections }
        : {},
  };
}

export function evaluateSourceFreshness(listing, referenceDate = getTodayIsoDate()) {
  if (!listing || !listing.sourceUrl || listing.sourceStatus === SOURCE_STATUSES.UNAVAILABLE) {
    return 'unavailable';
  }
  if (listing.sourceStatus === SOURCE_STATUSES.STALE) {
    return 'stale';
  }
  if (!listing.lastVerifiedDate) {
    return 'stale';
  }
  const ageDays = daysBetweenIsoDates(listing.lastVerifiedDate, referenceDate);
  if (ageDays === null) return 'stale';
  if (ageDays > STALE_AFTER_DAYS) return 'stale';
  if (ageDays > AGING_AFTER_DAYS) return 'aging';
  return 'fresh';
}

function getMergedListing(baseline, verifiedCorrections, referenceDate) {
  const provenance = PROVENANCE_OVERLAY[baseline.id] || {};
  const correction = verifiedCorrections && verifiedCorrections[baseline.id];

  const merged = {
    id: baseline.id,
    name: baseline.name,
    number: correction?.correctedNumber || baseline.number,
    category: baseline.category,
    description: baseline.description,
    timing: correction?.correctedTiming || baseline.timing,
    tollFree: baseline.tollFree,
    jurisdictionScope:
      correction?.correctedJurisdiction ||
      provenance.jurisdictionScope ||
      'Jurisdiction not yet verified',
    jurisdictionType: provenance.jurisdictionType || 'unknown',
    sourceUrl: correction?.sourceUrl || provenance.sourceUrl || null,
    sourceLabel: correction?.sourceLabel || provenance.sourceLabel || baseline.sourceLabel,
    sourceOwner: provenance.sourceOwner || 'Unassigned',
    lastVerifiedDate: correction?.lastVerifiedDate || provenance.lastVerifiedDate || null,
    verificationBasis: correction
      ? `Reviewer-verified against official source on ${correction.lastVerifiedDate} (local workflow record).`
      : provenance.verificationBasis || 'Not verified',
    sourceStatus: correction?.sourceStatus || provenance.sourceStatus || SOURCE_STATUSES.UNAVAILABLE,
    uncertaintyNote: correction?.uncertaintyNote || provenance.uncertaintyNote || '',
    generalFallbackUrl: provenance.generalFallbackUrl || null,
    hasVerifiedCorrection: Boolean(correction),
    lastReviewedAt: correction?.stagedAt || null,
  };

  return {
    ...merged,
    freshness: evaluateSourceFreshness(merged, referenceDate),
  };
}

export function buildPublicDirectoryView(
  state,
  { query = '', category = 'All', statusFilter = 'all', referenceDate = getTodayIsoDate() } = {}
) {
  const reports = Array.isArray(state?.reports) ? state.reports : [];
  const verifiedCorrections = state?.verifiedCorrections || {};
  const openCountByListing = new Map();

  for (const report of reports) {
    if (OPEN_REPORT_STATUSES.includes(report.status)) {
      openCountByListing.set(report.listingId, (openCountByListing.get(report.listingId) || 0) + 1);
    }
  }

  const cleanQuery = String(query ?? '').trim().toLowerCase();
  const queryDigits = normalizePhoneDigits(cleanQuery);

  return BASELINE_HELPLINES.map((baseline) => {
    const merged = getMergedListing(baseline, verifiedCorrections, referenceDate);
    const openReportCount = openCountByListing.get(baseline.id) || 0;
    return toPublicListingProjection({
      ...merged,
      openReportCount,
      hasPendingReview: openReportCount > 0,
    });
  }).filter((item) => {
    if (category && category !== 'All' && item.category !== category) return false;
    if (statusFilter === 'stale' && item.freshness !== 'stale') return false;
    if (statusFilter === 'unavailable' && item.sourceStatus !== SOURCE_STATUSES.UNAVAILABLE) return false;
    if (statusFilter === 'conflicting' && item.sourceStatus !== SOURCE_STATUSES.CONFLICTING) return false;
    if (statusFilter === 'verified' && item.sourceStatus !== SOURCE_STATUSES.VERIFIED) return false;
    if (!cleanQuery) return true;
    const haystack = [
      item.name,
      item.number,
      item.category,
      item.jurisdictionScope,
      item.description,
      item.sourceLabel,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(cleanQuery) || (queryDigits.length >= 2 && normalizePhoneDigits(item.number).includes(queryDigits));
  });
}

export function getDirectoryCategories() {
  return ['All', ...new Set(BASELINE_HELPLINES.map((h) => h.category))];
}

export function computeDuplicateFingerprint({ listingId, issueType, jurisdiction, suggestedNumber }) {
  const normListing = String(listingId || '').trim().toLowerCase();
  const normType = String(issueType || '').trim().toLowerCase();
  const normJurisdiction = String(jurisdiction || '').trim().toLowerCase().replace(/\s+/g, ' ');
  const normDigits = normalizePhoneDigits(suggestedNumber || '');
  return `${normListing}|${normType}|${normJurisdiction}|${normDigits}`;
}

export function findDuplicateCandidates(reports, candidate) {
  const list = Array.isArray(reports) ? reports : [];
  const fingerprint = computeDuplicateFingerprint(candidate);
  const exactMatches = [];
  const relatedOpen = [];

  for (const existing of list) {
    if (!OPEN_REPORT_STATUSES.includes(existing.status)) continue;
    if (existing.fingerprint === fingerprint) {
      exactMatches.push(existing);
    } else if (existing.listingId === candidate.listingId && existing.issueType === candidate.issueType) {
      relatedOpen.push(existing);
    }
  }

  return { fingerprint, exactMatches, relatedOpen };
}

function appendAuditEntry(auditLog, entry) {
  const record = Object.freeze({
    id: entry.id,
    timestamp: entry.timestamp,
    action: entry.action,
    actorRole: entry.actorRole,
    actorLabel: entry.actorLabel,
    reportId: entry.reportId || null,
    listingId: entry.listingId || null,
    fromStatus: entry.fromStatus || null,
    toStatus: entry.toStatus || null,
    sourceUrl: entry.sourceUrl || null,
    reason: sanitizeFieldText(entry.reason || '', FIELD_LIMITS.reviewerNote),
    beforeSnapshot: entry.beforeSnapshot ? Object.freeze({ ...entry.beforeSnapshot }) : null,
    afterSnapshot: entry.afterSnapshot ? Object.freeze({ ...entry.afterSnapshot }) : null,
  });
  return [record, ...(Array.isArray(auditLog) ? auditLog : [])].slice(0, MAX_AUDIT_ENTRIES);
}

function actorLabelFor(role) {
  if (role === ROLES.REVIEWER) return 'Reviewer (local workflow role)';
  if (role === 'system') return 'Automated validation';
  return 'Resident (anonymous)';
}

function hasDuplicateCycle(reports, reportId, targetId) {
  const byId = new Map((reports || []).map((r) => [r.id, r]));
  const visited = new Set([reportId]);
  let current = targetId;
  while (current) {
    if (visited.has(current)) return true;
    visited.add(current);
    current = byId.get(current)?.duplicateOfReportId || null;
  }
  return false;
}

export function submitHelplineReport(
  state,
  rawInput,
  { now = new Date(), referenceDate = getTodayIsoDate(now), allowLinkAsDuplicate = false } = {}
) {
  const timestamp = now instanceof Date ? now.toISOString() : new Date().toISOString();

  if (!isPlainObject(rawInput)) {
    return {
      ok: false,
      errorCode: 'invalid_payload',
      message: 'Submission must be a valid structured report.',
      state,
    };
  }

  const protoKeys = findForbiddenKeys(rawInput, FORBIDDEN_PROTOTYPE_KEYS);
  const massKeys = findForbiddenKeys(rawInput, FORBIDDEN_MASS_ASSIGNMENT_KEYS);
  if (protoKeys.length > 0 || massKeys.length > 0) {
    return {
      ok: false,
      errorCode: 'forbidden_fields',
      message: 'Submission contains disallowed control or status fields.',
      state: {
        ...state,
        auditLog: appendAuditEntry(state.auditLog, {
          id: nextId('aud', now),
          timestamp,
          action: 'submission_blocked',
          actorRole: 'system',
          actorLabel: actorLabelFor('system'),
          reason: 'Blocked submission containing disallowed object or privilege keys.',
        }),
      },
    };
  }

  const personalKeys = findForbiddenKeys(rawInput, FORBIDDEN_PERSONAL_KEYS);
  if (personalKeys.length > 0) {
    return {
      ok: false,
      errorCode: 'personal_field_rejected',
      message: 'Personal identity or contact fields are not accepted. Remove personal details and try again.',
      state,
    };
  }

  if ((state.reports || []).length >= MAX_REPORTS) {
    return {
      ok: false,
      errorCode: 'queue_limit_reached',
      message: `Local report queue limit (${MAX_REPORTS}) reached. Clear old local records before adding more.`,
      state,
    };
  }

  const rawTextFields = [
    rawInput.description,
    rawInput.evidenceNote,
    rawInput.jurisdiction,
    rawInput.unlistedServiceName,
    rawInput.attemptedTimeWindow,
    rawInput.suggestedNumber,
    rawInput.evidenceUrl,
  ];

  for (const fieldValue of rawTextFields) {
    const check = detectMaliciousContent(typeof fieldValue === 'string' ? fieldValue : '');
    if (check.isMalicious) {
      return {
        ok: false,
        errorCode: 'malicious_input_blocked',
        message: check.reasons[0] || 'Unsafe markup or characters were blocked.',
        reasons: check.reasons,
        state: {
          ...state,
          auditLog: appendAuditEntry(state.auditLog, {
            id: nextId('aud', now),
            timestamp,
            action: 'submission_blocked',
            actorRole: 'system',
            actorLabel: actorLabelFor('system'),
            reason: 'Blocked malicious markup, unsafe URL scheme, or hidden control characters.',
          }),
        },
      };
    }
  }

  const errors = {};
  const listingId = typeof rawInput.listingId === 'string' ? rawInput.listingId.trim() : '';
  const validListingIds = new Set(BASELINE_HELPLINES.map((h) => h.id));
  if (listingId !== 'unlisted' && !validListingIds.has(listingId)) {
    errors.listingId = 'Choose a helpline from the directory or select "Other unlisted public helpline".';
  }

  const unlistedServiceName = sanitizeFieldText(rawInput.unlistedServiceName || '', FIELD_LIMITS.unlistedServiceName);
  if (listingId === 'unlisted' && unlistedServiceName.length < 3) {
    errors.unlistedServiceName = 'Name the public service or department (at least 3 characters).';
  }

  const issueType = typeof rawInput.issueType === 'string' ? rawInput.issueType.trim() : '';
  if (!ISSUE_TYPE_IDS.includes(issueType)) {
    errors.issueType = 'Select what went wrong with the helpline number.';
  }

  const duplicateListingId = typeof rawInput.duplicateListingId === 'string' ? rawInput.duplicateListingId.trim() : '';
  if (issueType === 'duplicated') {
    if (!duplicateListingId || !validListingIds.has(duplicateListingId)) {
      errors.duplicateListingId = 'Select the other directory listing that duplicates this helpline.';
    } else if (duplicateListingId === listingId) {
      errors.duplicateListingId = 'Select a different listing than the primary helpline.';
    }
  }

  const jurisdictionRaw = typeof rawInput.jurisdiction === 'string' ? rawInput.jurisdiction.trim() : '';
  const jurisdiction = sanitizeFieldText(jurisdictionRaw, FIELD_LIMITS.jurisdiction);
  if (jurisdictionRaw.length > FIELD_LIMITS.jurisdiction) {
    errors.jurisdiction = `Jurisdiction must be ${FIELD_LIMITS.jurisdiction} characters or fewer.`;
  } else if (jurisdiction.length < 2) {
    errors.jurisdiction = 'Enter the State/UT, district, or "National".';
  }

  const descriptionRaw = typeof rawInput.description === 'string' ? rawInput.description.trim() : '';
  if (descriptionRaw.length > FIELD_LIMITS.description) {
    errors.description = `Description must be ${FIELD_LIMITS.description} characters or fewer.`;
  } else if (descriptionRaw.length < 10) {
    errors.description = 'Describe what happened in at least 10 characters.';
  }

  const evidenceNoteRaw = typeof rawInput.evidenceNote === 'string' ? rawInput.evidenceNote.trim() : '';
  if (evidenceNoteRaw.length > FIELD_LIMITS.evidenceNote) {
    errors.evidenceNote = `Evidence note must be ${FIELD_LIMITS.evidenceNote} characters or fewer.`;
  }

  const attemptedDate = typeof rawInput.attemptedDate === 'string' ? rawInput.attemptedDate.trim() : '';
  if (attemptedDate) {
    if (!parseIsoDate(attemptedDate)) {
      errors.attemptedDate = 'Use a real date in YYYY-MM-DD format.';
    } else if (isFutureIsoDate(attemptedDate, referenceDate)) {
      errors.attemptedDate = 'Attempted date cannot be in the future.';
    }
  }

  const attemptedTimeWindow = sanitizeFieldText(
    rawInput.attemptedTimeWindow || '',
    FIELD_LIMITS.attemptedTimeWindow
  );

  const suggestedNumberRaw = typeof rawInput.suggestedNumber === 'string' ? rawInput.suggestedNumber.trim() : '';
  if (suggestedNumberRaw && !isValidPhoneCandidate(suggestedNumberRaw)) {
    errors.suggestedNumber = 'Suggested number must contain 3 to 15 digits (digits, spaces, +, -, or parentheses only).';
  }

  const urlCheck = validateEvidenceUrl(rawInput.evidenceUrl || '');
  if (!urlCheck.ok) {
    errors.evidenceUrl = urlCheck.error;
  }

  const sensitiveWarnings = [];
  for (const candidateText of [descriptionRaw, evidenceNoteRaw, jurisdictionRaw, unlistedServiceName, attemptedTimeWindow]) {
    const pii = detectPersonalOrStaffData(candidateText);
    sensitiveWarnings.push(...pii.warnings);
  }
  const uniqueSensitive = [...new Set(sensitiveWarnings)];
  if (uniqueSensitive.length > 0) {
    return {
      ok: false,
      errorCode: 'sensitive_data_detected',
      message: uniqueSensitive[0],
      warnings: uniqueSensitive,
      errors: { description: uniqueSensitive[0] },
      state,
    };
  }

  if (Object.keys(errors).length > 0) {
    return {
      ok: false,
      errorCode: 'validation_failed',
      message: Object.values(errors)[0],
      errors,
      state,
    };
  }

  const sanitizedDescription = sanitizeFieldText(descriptionRaw, FIELD_LIMITS.description, { multiline: true });
  const sanitizedEvidenceNote = sanitizeFieldText(evidenceNoteRaw, FIELD_LIMITS.evidenceNote, { multiline: true });
  const baseline = BASELINE_HELPLINES.find((h) => h.id === listingId) || null;

  const { fingerprint, exactMatches, relatedOpen } = findDuplicateCandidates(state.reports, {
    listingId,
    issueType,
    jurisdiction,
    suggestedNumber: suggestedNumberRaw,
  });

  if (exactMatches.length > 0 && !allowLinkAsDuplicate) {
    return {
      ok: false,
      errorCode: 'duplicate_detected',
      message: `A matching report (${exactMatches[0].id}) is already awaiting review. You can link this report as a corroborating duplicate instead of creating a separate entry.`,
      duplicateOfId: exactMatches[0].id,
      state,
    };
  }

  const linkedParentId = exactMatches.length > 0 && allowLinkAsDuplicate ? exactMatches[0].id : null;
  const initialStatus = linkedParentId ? REPORT_STATUSES.DUPLICATE_OF : REPORT_STATUSES.SUBMITTED;
  const reportId = nextId('EHR', now);

  const report = Object.freeze({
    id: reportId,
    listingId,
    listingLabel: baseline ? `${baseline.number} — ${baseline.name}` : `Unlisted: ${unlistedServiceName}`,
    unlistedServiceName: listingId === 'unlisted' ? unlistedServiceName : '',
    issueType,
    duplicateListingId: issueType === 'duplicated' ? duplicateListingId : '',
    jurisdiction,
    attemptedDate: attemptedDate || null,
    attemptedTimeWindow,
    description: sanitizedDescription,
    evidenceNote: sanitizedEvidenceNote,
    evidenceUrl: urlCheck.url || null,
    evidenceUrlIsOfficial: urlCheck.isOfficial,
    suggestedNumber: suggestedNumberRaw || null,
    fingerprint,
    status: initialStatus,
    duplicateOfReportId: linkedParentId,
    rejectionReason: null,
    reviewerNote: '',
    submittedAt: timestamp,
    updatedAt: timestamp,
    hasRelatedOpenReports: relatedOpen.length > 0,
  });

  const auditEntry = {
    id: nextId('aud', now),
    timestamp,
    action: linkedParentId ? 'duplicate_linked_on_submit' : 'report_submitted',
    actorRole: ROLES.RESIDENT,
    actorLabel: actorLabelFor(ROLES.RESIDENT),
    reportId,
    listingId,
    fromStatus: null,
    toStatus: initialStatus,
    sourceUrl: urlCheck.url || null,
    reason: linkedParentId
      ? `Linked as corroborating duplicate of ${linkedParentId}. Public listing unchanged.`
      : `Submitted ${issueType} report for review. Public listing unchanged.`,
  };

  return {
    ok: true,
    report,
    linkedAsDuplicate: Boolean(linkedParentId),
    state: {
      ...state,
      reports: [report, ...(state.reports || [])],
      auditLog: appendAuditEntry(state.auditLog, auditEntry),
    },
  };
}

export function transitionReportStatus(
  state,
  input,
  { actorRole = ROLES.RESIDENT, now = new Date(), referenceDate = getTodayIsoDate(now) } = {}
) {
  if (actorRole !== ROLES.REVIEWER) {
    return {
      ok: false,
      errorCode: 'unauthorized_role',
      message: 'Only reviewers can change report status or stage contact corrections.',
      state,
    };
  }

  if (!isPlainObject(input)) {
    return { ok: false, errorCode: 'invalid_payload', message: 'Invalid review action.', state };
  }

  const reportId = typeof input.reportId === 'string' ? input.reportId.trim() : '';
  const toStatus = typeof input.toStatus === 'string' ? input.toStatus.trim() : '';
  const reports = Array.isArray(state?.reports) ? state.reports : [];
  const index = reports.findIndex((r) => r.id === reportId);
  if (index === -1) {
    return { ok: false, errorCode: 'report_not_found', message: 'Report not found.', state };
  }

  const current = reports[index];
  const allowedNext = ALLOWED_TRANSITIONS[current.status] || [];
  if (!allowedNext.includes(toStatus)) {
    return {
      ok: false,
      errorCode: 'invalid_transition',
      message: `Cannot move a report from "${current.status}" to "${toStatus}".`,
      state,
    };
  }

  const rawReviewerNote = typeof input.reviewerNote === 'string' ? input.reviewerNote.trim() : '';
  const maliciousCheck = detectMaliciousContent(rawReviewerNote);
  if (maliciousCheck.isMalicious) {
    return {
      ok: false,
      errorCode: 'malicious_input_blocked',
      message: maliciousCheck.reasons[0] || 'Unsafe markup blocked in reviewer note.',
      state,
    };
  }
  const piiCheck = detectPersonalOrStaffData(rawReviewerNote);
  if (piiCheck.hasSensitiveData) {
    return {
      ok: false,
      errorCode: 'sensitive_data_detected',
      message: piiCheck.warnings[0],
      state,
    };
  }

  const reviewerNote = sanitizeFieldText(rawReviewerNote, FIELD_LIMITS.reviewerNote, { multiline: true });
  const timestamp = now instanceof Date ? now.toISOString() : new Date().toISOString();

  let duplicateOfReportId = current.duplicateOfReportId;
  let rejectionReason = current.rejectionReason;
  let verifiedCorrections = state.verifiedCorrections || {};
  let sourceUrl = null;
  let beforeSnapshot = null;
  let afterSnapshot = null;

  if (toStatus === REPORT_STATUSES.DUPLICATE_OF) {
    const targetId = typeof input.duplicateOfReportId === 'string' ? input.duplicateOfReportId.trim() : '';
    const targetExists = reports.some((r) => r.id === targetId);
    if (!targetId || !targetExists || targetId === reportId || hasDuplicateCycle(reports, reportId, targetId)) {
      return {
        ok: false,
        errorCode: 'invalid_duplicate_target',
        message: 'Choose a valid existing report ID to link this duplicate to (cannot link to itself or form a cycle).',
        state,
      };
    }
    duplicateOfReportId = targetId;
  }

  if (toStatus === REPORT_STATUSES.NEEDS_MORE_EVIDENCE && reviewerNote.length < 5) {
    return {
      ok: false,
      errorCode: 'missing_reviewer_note',
      message: 'Explain what official evidence is needed (at least 5 characters).',
      state,
    };
  }

  if (toStatus === REPORT_STATUSES.REJECTED) {
    rejectionReason = REJECTION_REASON_IDS.includes(input.rejectionReason)
      ? input.rejectionReason
      : 'other';
    if (reviewerNote.length < 5) {
      return {
        ok: false,
        errorCode: 'missing_reviewer_note',
        message: 'Provide a plain-language reason for rejecting this report (at least 5 characters).',
        state,
      };
    }
  }

  if (toStatus === REPORT_STATUSES.VERIFIED_CORRECTION_STAGED) {
    if (current.listingId === 'unlisted') {
      return {
        ok: false,
        errorCode: 'unlisted_cannot_patch_baseline',
        message: 'Unlisted helplines cannot modify an existing listing directly. Add them through the official directory catalog review process.',
        state,
      };
    }

    const urlCheck = validateEvidenceUrl(input.authoritativeSourceUrl || '', {
      requireHttps: true,
      requireOfficial: true,
    });
    if (!urlCheck.ok || !urlCheck.url) {
      return {
        ok: false,
        errorCode: 'invalid_authoritative_source',
        message: urlCheck.error || 'An authoritative HTTPS .gov.in or .nic.in source URL is required to stage a correction.',
        state,
      };
    }

    const verifiedDate = typeof input.lastVerifiedDate === 'string' ? input.lastVerifiedDate.trim() : '';
    if (!parseIsoDate(verifiedDate)) {
      return {
        ok: false,
        errorCode: 'invalid_verified_date',
        message: 'Provide a valid verification date in YYYY-MM-DD format.',
        state,
      };
    }
    if (isFutureIsoDate(verifiedDate, referenceDate)) {
      return {
        ok: false,
        errorCode: 'future_verified_date',
        message: 'Verification date cannot be in the future.',
        state,
      };
    }
    const ageDays = daysBetweenIsoDates(verifiedDate, referenceDate);
    if (ageDays !== null && ageDays > STALE_AFTER_DAYS) {
      return {
        ok: false,
        errorCode: 'stale_verified_date',
        message: `Verification date is older than ${STALE_AFTER_DAYS} days. Re-check the official source first.`,
        state,
      };
    }

    if (reviewerNote.length < 10) {
      return {
        ok: false,
        errorCode: 'missing_reviewer_note',
        message: 'Add a verification summary (at least 10 characters) describing what the official source confirmed.',
        state,
      };
    }

    const correctedNumberRaw = typeof input.correctedNumber === 'string' ? input.correctedNumber.trim() : '';
    if (correctedNumberRaw && !isValidPhoneCandidate(correctedNumberRaw)) {
      return {
        ok: false,
        errorCode: 'invalid_corrected_number',
        message: 'Corrected number must contain 3 to 15 digits.',
        state,
      };
    }

    const correctedJurisdiction = sanitizeFieldText(input.correctedJurisdiction || '', FIELD_LIMITS.jurisdiction);
    const correctedTiming = sanitizeFieldText(input.correctedTiming || '', FIELD_LIMITS.correctedTiming);
    const correctedStatus = Object.values(SOURCE_STATUSES).includes(input.correctedStatus)
      ? input.correctedStatus
      : SOURCE_STATUSES.VERIFIED;

    const baseline = BASELINE_HELPLINES.find((h) => h.id === current.listingId);
    const beforeMerged = getMergedListing(baseline, verifiedCorrections, referenceDate);

    const stagedCorrection = Object.freeze({
      listingId: current.listingId,
      correctedNumber: correctedNumberRaw || beforeMerged.number,
      correctedJurisdiction: correctedJurisdiction || beforeMerged.jurisdictionScope,
      correctedTiming: correctedTiming || beforeMerged.timing,
      sourceUrl: urlCheck.url,
      sourceLabel: sanitizeFieldText(input.sourceLabel || urlCheck.url, FIELD_LIMITS.sourceLabel),
      lastVerifiedDate: verifiedDate,
      sourceStatus: correctedStatus,
      uncertaintyNote: reviewerNote,
      stagedAt: timestamp,
      fromReportId: reportId,
    });

    beforeSnapshot = {
      number: beforeMerged.number,
      jurisdictionScope: beforeMerged.jurisdictionScope,
      timing: beforeMerged.timing,
      sourceUrl: beforeMerged.sourceUrl || 'none',
      lastVerifiedDate: beforeMerged.lastVerifiedDate || 'none',
      sourceStatus: beforeMerged.sourceStatus,
    };

    afterSnapshot = {
      number: stagedCorrection.correctedNumber,
      jurisdictionScope: stagedCorrection.correctedJurisdiction,
      timing: stagedCorrection.correctedTiming,
      sourceUrl: stagedCorrection.sourceUrl,
      lastVerifiedDate: stagedCorrection.lastVerifiedDate,
      sourceStatus: stagedCorrection.sourceStatus,
    };

    sourceUrl = urlCheck.url;
    verifiedCorrections = {
      ...verifiedCorrections,
      [current.listingId]: stagedCorrection,
    };
  }

  const updatedReport = Object.freeze({
    ...current,
    status: toStatus,
    duplicateOfReportId,
    rejectionReason,
    reviewerNote: reviewerNote || current.reviewerNote,
    updatedAt: timestamp,
  });

  const nextReports = [...reports];
  nextReports[index] = updatedReport;

  const auditLog = appendAuditEntry(state.auditLog, {
    id: nextId('aud', now),
    timestamp,
    action: toStatus === REPORT_STATUSES.VERIFIED_CORRECTION_STAGED ? 'verified_correction_staged' : `status_${toStatus}`,
    actorRole: ROLES.REVIEWER,
    actorLabel: actorLabelFor(ROLES.REVIEWER),
    reportId,
    listingId: current.listingId,
    fromStatus: current.status,
    toStatus,
    sourceUrl,
    reason: reviewerNote || `Status updated from ${current.status} to ${toStatus}.`,
    beforeSnapshot,
    afterSnapshot,
  });

  return {
    ok: true,
    report: updatedReport,
    state: {
      ...state,
      reports: nextReports,
      verifiedCorrections,
      auditLog,
    },
  };
}

export function buildPublicQueueSummary(state) {
  const reports = Array.isArray(state?.reports) ? state.reports : [];
  const byStatus = {};
  for (const status of Object.values(REPORT_STATUSES)) byStatus[status] = 0;
  for (const report of reports) {
    byStatus[report.status] = (byStatus[report.status] || 0) + 1;
  }
  const openTotal = OPEN_REPORT_STATUSES.reduce((sum, key) => sum + (byStatus[key] || 0), 0);
  return Object.freeze({
    total: reports.length,
    openTotal,
    byStatus: Object.freeze(byStatus),
    stagedCorrectionsCount: Object.keys(state?.verifiedCorrections || {}).length,
  });
}

export function exportAuditLogCsv(auditLog) {
  const header = [
    'Audit ID',
    'Timestamp (UTC)',
    'Action',
    'Actor Role',
    'Report ID',
    'Listing ID',
    'From Status',
    'To Status',
    'Source URL',
    'Reason',
  ];
  const rows = (Array.isArray(auditLog) ? auditLog : []).map((entry) => [
    entry.id,
    entry.timestamp,
    entry.action,
    entry.actorLabel,
    entry.reportId || '',
    entry.listingId || '',
    entry.fromStatus || '',
    entry.toStatus || '',
    entry.sourceUrl || '',
    entry.reason || '',
  ]);
  return [header, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}
