/**
 * Core domain engine for Public Government Pension Family Benefit Transition
 * and Document Readiness Planner (#5233).
 *
 * Shared cleanly between the React UI and the Vercel serverless API handler:
 * - Strict separation of death notification, family benefit claim, bank account
 *   closure/conversion, and payment follow-up workflows
 * - Non-determination of legal heirship or benefit eligibility
 * - Provenance validation (real calendar dates, freshness, HTTPS .gov.in/.nic.in,
 *   cross-jurisdiction authority checks, no self-superseding/self-duplicates)
 * - Versioned record updates, superseding chains, duplicate linking & conflict detection
 * - Plain-language + official-term search with explainable match reasons & deterministic sorting
 * - Redacted export summaries & strict zero-PII enforcement
 */

import {
  AUTHORITIES,
  DEFAULT_SOURCE_URLS,
  FOLLOW_UP_STAGE_TRANSITIONS,
  FRESHNESS_WINDOWS_DAYS,
  JURISDICTIONS,
  JURISDICTION_AUTHORITIES,
  NON_LEGAL_HEIRSHIP_NOTICE,
  RECORD_STATUSES,
  RECORD_TIERS,
  RECORD_TYPES,
  REQUIRED_FIELDS,
  SCHEME_CONTROLS,
  SCHEME_CONTROL_LABELS,
  SCHEMA_VERSION,
  SEARCH_SYNONYMS,
  STATUS_DESCRIPTIONS,
  VALID_STATUS_TRANSITIONS,
  detectSensitiveData,
  generateStableId,
  redactIdentifiersForExport,
  redactObservationForPublic,
  sanitizeText,
  validateSourceUrl,
} from './catalog.js';

export function todayUtc(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.valueOf())) return new Date().toISOString().slice(0, 10);
  return d.toISOString().slice(0, 10);
}

export function isValidCalendarDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

export function daysSinceVerification(lastVerifiedDate, nowDate = todayUtc()) {
  if (!isValidCalendarDate(lastVerifiedDate) || !isValidCalendarDate(nowDate)) return null;
  const verifiedMs = Date.parse(`${lastVerifiedDate}T00:00:00.000Z`);
  const nowMs = Date.parse(`${nowDate}T00:00:00.000Z`);
  return Math.floor((nowMs - verifiedMs) / (24 * 60 * 60 * 1000));
}

export function getFreshnessSummary(record, nowDate = todayUtc()) {
  const maxAgeDays = FRESHNESS_WINDOWS_DAYS[record?.recordType] ?? FRESHNESS_WINDOWS_DAYS.default;
  const lastVerifiedDate = record?.lastVerifiedDate || null;

  if (!lastVerifiedDate) {
    return {
      isStale: true,
      isFutureDate: false,
      isMissingVerificationDate: true,
      daysOld: null,
      maxAgeDays,
      status: 'unverified',
      label: 'Unverified Source Date',
      reason: 'No last-verified date recorded; verify requirements directly with the pension authority.',
    };
  }

  if (!isValidCalendarDate(lastVerifiedDate)) {
    return {
      isStale: true,
      isFutureDate: false,
      isMissingVerificationDate: true,
      daysOld: null,
      maxAgeDays,
      status: 'invalid_date',
      label: 'Invalid Verification Date',
      reason: `Verification date "${lastVerifiedDate}" is not a valid calendar date.`,
    };
  }

  const daysOld = daysSinceVerification(lastVerifiedDate, nowDate);
  if (daysOld !== null && daysOld < 0) {
    return {
      isStale: true,
      isFutureDate: true,
      isMissingVerificationDate: false,
      daysOld,
      maxAgeDays,
      status: 'future_date',
      label: 'Future Verification Date (Invalid)',
      reason: `Last-verified date (${lastVerifiedDate}) is in the future relative to ${nowDate}; treated as unverified.`,
    };
  }

  const stale = daysOld === null || daysOld >= maxAgeDays;
  return {
    isStale: stale,
    isFutureDate: false,
    isMissingVerificationDate: false,
    daysOld,
    maxAgeDays,
    status: stale ? 'stale' : 'current',
    label: stale ? `Stale Source (${daysOld}d old)` : `Verified (${daysOld}d ago)`,
    reason: stale
      ? `Last verified ${daysOld} days ago (exceeds ${maxAgeDays}-day review cadence). Re-check with the authority.`
      : `Verified ${daysOld} days ago (within ${maxAgeDays}-day review cadence).`,
  };
}

export function isAuthorityValidForJurisdiction(jurisdiction, authority) {
  if (!jurisdiction || !authority) return false;
  if (authority === 'DISTRICT_TREASURY_UNVERIFIED') return true;
  const allowed = JURISDICTION_AUTHORITIES[jurisdiction];
  if (!allowed) return false;
  return allowed.includes(authority);
}

/**
 * Verifies that family benefit claims and bank account closure steps are explicitly
 * separated and not collapsed into one mixed instruction.
 */
export function assessWorkflowSeparation(record) {
  if (!record || typeof record !== 'object') {
    return { separated: false, issues: ['Missing transition record.'] };
  }
  const issues = [];
  const notif = Array.isArray(record.notificationSteps) ? record.notificationSteps : [];
  const benefit = Array.isArray(record.familyBenefitSteps) ? record.familyBenefitSteps : [];
  const closure = Array.isArray(record.accountClosureSteps) ? record.accountClosureSteps : [];
  const followup = Array.isArray(record.paymentFollowUpSteps) ? record.paymentFollowUpSteps : [];

  if (!notif.length) issues.push('Missing separated death notification & pension stoppage steps.');
  if (!benefit.length) issues.push('Missing separated family benefit / family pension steps.');
  if (!closure.length) issues.push('Missing separated bank account closure / joint conversion steps.');
  if (!followup.length) issues.push('Missing payment arrears & follow-up steps.');

  const benefitText = benefit.join(' ').toLowerCase();
  if (/close (?:the )?bank account first|apply.*together in one step/.test(benefitText)) {
    issues.push('Family benefit steps incorrectly combine bank account closure with pension sanction.');
  }

  return {
    separated: issues.length === 0,
    issues,
  };
}

/**
 * Ensures Civic Help Setu never acts as a legal heirship or eligibility tribunal.
 */
export function assessLegalHeirshipBoundary(questionText = '') {
  const clean = sanitizeText(questionText, 300).toLowerCase();
  const asksHeirshipOrEligibility =
    /\b(legal heir|heirship|eligible|eligibility|entitled|who gets|percentage|share|claim right|second wife|adopted|divorced|succession)\b/.test(
      clean
    );
  return {
    determinesLegalHeirship: false,
    determinesEligibility: false,
    requiresCompetentAuthority: true,
    matchedBoundaryTrigger: asksHeirshipOrEligibility,
    notice: NON_LEGAL_HEIRSHIP_NOTICE,
    recommendedAuthorities: [
      { label: 'Pension Sanctioning Authority (CPAO / SPARSH / EPFO / PFRDA / State Treasury)', role: 'Decides pension entitlement under applicable rules.' },
      { label: 'Tehsildar / District Magistrate / Civil Court', role: 'Issues Legal Heir or Succession Certificate where legally required.' },
      { label: 'NALSA / District Legal Services Authority (DLSA · Helpline 15100)', role: 'Provides free legal aid for contested or unclear heirship matters.' },
    ],
  };
}

export function computeMissingFields(record) {
  const missing = [];
  if (!record || typeof record !== 'object') return ['record'];
  for (const field of REQUIRED_FIELDS) {
    if (typeof record[field] !== 'string' || !record[field].trim()) {
      missing.push(field);
    }
  }
  if (!record.lastVerifiedDate) missing.push('lastVerifiedDate');
  if (!record.sourceUrl && record.authority !== 'DISTRICT_TREASURY_UNVERIFIED') missing.push('sourceUrl');
  if (!Array.isArray(record.documentChecklist) || !record.documentChecklist.length) {
    missing.push('documentChecklist');
  }
  const sep = assessWorkflowSeparation(record);
  if (!sep.separated) {
    missing.push('separatedWorkflowSteps');
  }
  return missing;
}

export function validateRecord(record, nowDate = todayUtc()) {
  const errors = [];
  const warnings = [];

  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Record must be an object.'], warnings: [], missingFields: ['record'] };
  }

  for (const field of REQUIRED_FIELDS) {
    if (typeof record[field] !== 'string' || !record[field].trim()) {
      errors.push(`Missing required field: ${field}.`);
    }
  }

  if (!Number.isInteger(record.version) || record.version < 1) {
    errors.push('Record version must be a positive integer.');
  }

  if (record.jurisdiction && !JURISDICTIONS[record.jurisdiction]) {
    errors.push(`Unknown jurisdiction code: ${record.jurisdiction}.`);
  }

  if (record.jurisdiction && record.authority && !isAuthorityValidForJurisdiction(record.jurisdiction, record.authority)) {
    errors.push(
      `Cross-jurisdiction mismatch: authority ${record.authority} is not valid for jurisdiction ${record.jurisdiction}.`
    );
  }

  if (record.schemeControl && !Object.values(SCHEME_CONTROLS).includes(record.schemeControl)) {
    errors.push(`Invalid schemeControl: ${record.schemeControl}.`);
  }

  if (record.sourceUrl) {
    const urlCheck = validateSourceUrl(record.sourceUrl);
    if (!urlCheck.valid) errors.push(urlCheck.reason);
  } else if (record.authority !== 'DISTRICT_TREASURY_UNVERIFIED') {
    errors.push('Missing primary official sourceUrl.');
  }

  if (record.publicationDate && !isValidCalendarDate(record.publicationDate)) {
    errors.push(`Invalid publicationDate: ${record.publicationDate}. Expected real YYYY-MM-DD calendar date.`);
  }

  if (record.effectiveDate && !isValidCalendarDate(record.effectiveDate)) {
    errors.push(`Invalid effectiveDate: ${record.effectiveDate}. Expected real YYYY-MM-DD calendar date.`);
  }

  if (record.lastVerifiedDate) {
    if (!isValidCalendarDate(record.lastVerifiedDate)) {
      errors.push(`Invalid lastVerifiedDate: ${record.lastVerifiedDate}.`);
    } else if (isValidCalendarDate(record.publicationDate) && record.lastVerifiedDate < record.publicationDate) {
      errors.push('lastVerifiedDate cannot precede publicationDate.');
    }
  }

  if (record.recordTier && !Object.values(RECORD_TIERS).includes(record.recordTier)) {
    errors.push(`Invalid recordTier: ${record.recordTier}.`);
  }

  if (record.recordType && !Object.values(RECORD_TYPES).includes(record.recordType)) {
    errors.push(`Invalid recordType: ${record.recordType}.`);
  }

  if (record.status && !Object.values(RECORD_STATUSES).includes(record.status)) {
    errors.push(`Invalid status: ${record.status}.`);
  }

  const rel = record.relationships || {};
  if (rel.supersedesId && rel.supersedesId === record.stableId) {
    errors.push('Record cannot supersede itself.');
  }
  if (rel.supersededById && rel.supersededById === record.stableId) {
    errors.push('Record cannot be superseded by itself.');
  }
  if (rel.duplicateOfId && rel.duplicateOfId === record.stableId) {
    errors.push('Record cannot be marked as a duplicate of itself.');
  }

  const sep = assessWorkflowSeparation(record);
  if (!sep.separated) {
    warnings.push(...sep.issues);
  }

  const textToScan = [
    record.title,
    record.locality,
    record.officialClaim,
    record.explanatoryGuidance,
    record.provenanceNote,
  ]
    .filter(Boolean)
    .join(' ');
  const pii = detectSensitiveData(textToScan);
  if (pii.length > 0) {
    errors.push(`Sensitive data detected in record fields: ${pii.join(', ')}.`);
  }

  const freshness = getFreshnessSummary(record, nowDate);
  if (freshness.isFutureDate) {
    errors.push(freshness.reason);
  } else if (freshness.isStale) {
    warnings.push(freshness.reason);
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    missingFields: computeMissingFields(record),
    freshness,
    workflowSeparation: sep,
  };
}

export function validateCatalogue(records, nowDate = todayUtc()) {
  if (!Array.isArray(records) || records.length === 0) {
    throw new Error('Catalogue must be a non-empty array of versioned records.');
  }
  const seenIds = new Set();
  for (const record of records) {
    if (!record?.stableId || seenIds.has(record.stableId)) {
      throw new Error(`Duplicate or missing stableId in catalogue: ${record?.stableId || 'unknown'}.`);
    }
    seenIds.add(record.stableId);
    const check = validateRecord(record, nowDate);
    if (!check.valid) {
      throw new Error(`Invalid record ${record.stableId}: ${check.errors.join('; ')}`);
    }
  }
  return records;
}

export function detectRecordConflicts(record, allRecords = [], nowDate = todayUtc()) {
  const conflicts = [];
  if (!record || typeof record !== 'object') return conflicts;

  const freshness = getFreshnessSummary(record, nowDate);
  if (freshness.isStale) {
    conflicts.push({
      type: 'stale_source',
      severity: 'warning',
      message: freshness.reason,
    });
  }

  if (record.status === RECORD_STATUSES.CONFLICTING_NOTICE) {
    conflicts.push({
      type: 'conflicting_notice',
      severity: 'high',
      message: 'Official notices or counter procedures disagree; confirm directly with the sanctioning authority.',
    });
  }

  if (record.status === RECORD_STATUSES.SUPERSEDED && record.relationships?.supersededById) {
    conflicts.push({
      type: 'superseded_record',
      severity: 'warning',
      message: `Superseded by ${record.relationships.supersededById}; consult the newer notice.`,
    });
  }

  const sep = assessWorkflowSeparation(record);
  if (!sep.separated) {
    conflicts.push({
      type: 'workflow_conflation',
      severity: 'high',
      message: sep.issues.join(' '),
    });
  }

  const pendingCommunity = (record.communityObservations || []).filter(
    (o) => o && o.moderationStatus !== 'rejected'
  );
  if (pendingCommunity.length > 0) {
    conflicts.push({
      type: 'unverified_community_report',
      severity: 'info',
      message: `${pendingCommunity.length} unverified community report(s) recorded separately from official guidance.`,
    });
  }

  const siblingMatches = (allRecords || []).filter(
    (other) =>
      other &&
      other.stableId !== record.stableId &&
      other.jurisdiction === record.jurisdiction &&
      other.authority === record.authority &&
      other.recordType === record.recordType &&
      other.status !== RECORD_STATUSES.SUPERSEDED &&
      other.status !== RECORD_STATUSES.ARCHIVED
  );
  if (siblingMatches.length > 0 && record.status !== RECORD_STATUSES.SUPERSEDED) {
    conflicts.push({
      type: 'overlapping_active_authority_record',
      severity: 'info',
      message: `${siblingMatches.length} overlapping active record(s) share authority ${AUTHORITIES[record.authority] || record.authority} (${siblingMatches.map((s) => s.stableId).join(', ')}).`,
    });
  }

  return conflicts;
}

export function createTransitionRecord(options = {}, now = new Date().toISOString()) {
  const jurisdiction = options.jurisdiction || 'IN';
  const authority = options.authority || JURISDICTION_AUTHORITIES[jurisdiction]?.[0] || 'IN_CPAO_DOPPW';
  const schemeControl = options.schemeControl || SCHEME_CONTROLS.CENTRAL_CIVIL;
  const pubDate = options.publicationDate || todayUtc(new Date(now));
  const lastVerifiedDate = options.lastVerifiedDate === undefined ? pubDate : options.lastVerifiedDate;
  const sourceUrl =
    options.sourceUrl !== undefined
      ? options.sourceUrl
      : DEFAULT_SOURCE_URLS[authority] || DEFAULT_SOURCE_URLS.IN_CPAO_DOPPW;

  const record = {
    stableId: options.stableId || generateStableId(jurisdiction, authority, options.suffix),
    version: 1,
    schemaVersion: SCHEMA_VERSION,
    title: sanitizeText(options.title || '', 160),
    jurisdiction,
    locality: sanitizeText(options.locality || JURISDICTIONS[jurisdiction] || '', 120),
    authority,
    schemeControl,
    recordTier: options.recordTier || RECORD_TIERS.OFFICIAL_PUBLIC,
    recordType: options.recordType || RECORD_TYPES.FAMILY_PENSION_PATHWAY,
    sourceTitle: sanitizeText(options.sourceTitle || AUTHORITIES[authority] || '', 160),
    sourceUrl,
    grievanceUrl: options.grievanceUrl || sourceUrl,
    publicationDate: pubDate,
    effectiveDate: options.effectiveDate || pubDate,
    lastVerifiedDate,
    status: options.status || RECORD_STATUSES.OFFICIAL_PUBLISHED,
    officialClaim: sanitizeText(options.officialClaim || '', 600),
    explanatoryGuidance: sanitizeText(options.explanatoryGuidance || '', 500),
    provenanceNote: sanitizeText(options.provenanceNote || '', 300),
    documentChecklist: Array.isArray(options.documentChecklist) ? options.documentChecklist.map((d) => sanitizeText(d, 160)).filter(Boolean) : [],
    notificationSteps: Array.isArray(options.notificationSteps) ? options.notificationSteps.map((d) => sanitizeText(d, 260)).filter(Boolean) : [],
    familyBenefitSteps: Array.isArray(options.familyBenefitSteps) ? options.familyBenefitSteps.map((d) => sanitizeText(d, 260)).filter(Boolean) : [],
    accountClosureSteps: Array.isArray(options.accountClosureSteps) ? options.accountClosureSteps.map((d) => sanitizeText(d, 260)).filter(Boolean) : [],
    paymentFollowUpSteps: Array.isArray(options.paymentFollowUpSteps) ? options.paymentFollowUpSteps.map((d) => sanitizeText(d, 260)).filter(Boolean) : [],
    relationships: {
      amendments: [],
      referrals: [],
      followUpActions: [],
      linkedDuplicates: [],
      ...(options.relationships || {}),
    },
    verifiedUpdates: Array.isArray(options.verifiedUpdates) ? options.verifiedUpdates : [],
    communityObservations: Array.isArray(options.communityObservations) ? options.communityObservations : [],
    history: [
      {
        version: 1,
        date: todayUtc(new Date(now)),
        action: 'created',
        actorRole: sanitizeText(options.actorRole || 'reviewer', 32),
        summary: sanitizeText(options.changeSummary || 'Created pension transition record.', 200),
      },
    ],
  };

  const validation = validateRecord(record, todayUtc(new Date(now)));
  return { record, validation };
}

export function transitionRecordStatus(record, nextStatus, { actorRole = 'reviewer', reason = '', now = new Date().toISOString() } = {}) {
  if (!record || typeof record !== 'object') throw new Error('Record is required.');
  const allowed = VALID_STATUS_TRANSITIONS[record.status] || [];
  if (!allowed.includes(nextStatus)) {
    throw new Error(`Invalid status transition from "${record.status}" to "${nextStatus}".`);
  }
  const pii = detectSensitiveData(reason);
  if (pii.length > 0) {
    throw new Error(`Sensitive data rejected in transition reason: ${pii.join(', ')}.`);
  }
  const nextVersion = (record.version || 1) + 1;
  const dateStr = todayUtc(new Date(now));
  return {
    ...record,
    version: nextVersion,
    status: nextStatus,
    history: [
      ...(record.history || []),
      {
        version: nextVersion,
        date: dateStr,
        action: `status:${record.status}->${nextStatus}`,
        actorRole: sanitizeText(actorRole, 32),
        summary: sanitizeText(reason || `Transitioned status to ${nextStatus}`, 200),
      },
    ],
  };
}

export function supersedeTransitionRecord(oldRecord, newOptions = {}, now = new Date().toISOString()) {
  if (!oldRecord?.stableId) throw new Error('Original record is required to supersede.');
  const dateStr = todayUtc(new Date(now));
  const newId = newOptions.stableId || `${oldRecord.stableId}-V${(oldRecord.version || 1) + 1}`;
  if (newId === oldRecord.stableId) throw new Error('Superseding record must have a distinct stableId.');

  const { record: created, validation } = createTransitionRecord(
    {
      ...oldRecord,
      ...newOptions,
      stableId: newId,
      publicationDate: newOptions.publicationDate || dateStr,
      lastVerifiedDate: newOptions.lastVerifiedDate || dateStr,
      status: RECORD_STATUSES.OFFICIAL_PUBLISHED,
      relationships: {
        ...(oldRecord.relationships || {}),
        ...(newOptions.relationships || {}),
        supersedesId: oldRecord.stableId,
      },
      changeSummary: `Supersedes ${oldRecord.stableId} v${oldRecord.version || 1}`,
    },
    now
  );

  if (!validation.valid) {
    throw new Error(`Superseding record invalid: ${validation.errors.join('; ')}`);
  }

  const archivedOld = {
    ...oldRecord,
    version: (oldRecord.version || 1) + 1,
    status: RECORD_STATUSES.SUPERSEDED,
    relationships: {
      ...(oldRecord.relationships || {}),
      supersededById: created.stableId,
    },
    history: [
      ...(oldRecord.history || []),
      {
        version: (oldRecord.version || 1) + 1,
        date: dateStr,
        action: 'superseded',
        actorRole: sanitizeText(newOptions.actorRole || 'reviewer', 32),
        summary: `Superseded by ${created.stableId} without erasing prior history.`,
      },
    ],
  };

  return { supersededRecord: archivedOld, replacementRecord: created };
}

export function addCommunityObservation(record, input = {}, now = new Date().toISOString()) {
  const summary = sanitizeText(input.summary || '', 300);
  if (!summary || summary.length < 8) {
    throw new Error('Provide a brief non-personal observation (at least 8 characters).');
  }
  const combinedPii = detectSensitiveData([summary, input.suggestedSourceUrl, input.observedDate].join(' '));
  if (combinedPii.length > 0) {
    throw new Error(`Sensitive personal data blocked (${combinedPii.join(', ')}). Never enter names, Aadhaar, PPO, bank numbers, phone, or OTPs.`);
  }
  if (input.suggestedSourceUrl && !validateSourceUrl(input.suggestedSourceUrl).valid) {
    throw new Error('Suggested source URL must be a valid HTTPS government or regulator link.');
  }
  const obsDate = input.observedDate || todayUtc(new Date(now));
  if (!isValidCalendarDate(obsDate) || obsDate > todayUtc(new Date(now))) {
    throw new Error('Observation date must be a real calendar date not in the future.');
  }
  const obs = redactObservationForPublic({
    id: input.id || `OBS-${Date.now().toString(36).toUpperCase()}`,
    targetRecordId: record?.stableId || input.targetRecordId || '',
    submissionKind: input.submissionKind || 'community_observation',
    workflowStage: input.workflowStage || 'family_benefit',
    jurisdiction: input.jurisdiction || record?.jurisdiction || 'IN',
    observedDate: obsDate,
    summary,
    suggestedSourceUrl: input.suggestedSourceUrl || null,
    moderationStatus: 'pending_review',
    duplicateOfId: input.duplicateOfId || null,
  });

  if (!record) return { observation: obs, record: null };

  return {
    observation: obs,
    record: {
      ...record,
      communityObservations: [...(record.communityObservations || []), obs],
    },
  };
}

export function linkDuplicateObservation(record, primaryObsId, duplicateObsId, { actorRole = 'reviewer', now = new Date().toISOString() } = {}) {
  if (!record || !primaryObsId || !duplicateObsId) {
    throw new Error('Record, primary observation ID, and duplicate observation ID are required.');
  }
  if (primaryObsId === duplicateObsId) {
    throw new Error('An observation cannot be marked as a duplicate of itself.');
  }
  const existingLinks = record.relationships?.linkedDuplicates || [];
  const createsCycle = existingLinks.some(
    (link) => link.primaryObsId === duplicateObsId && link.duplicateObsId === primaryObsId
  );
  if (createsCycle) {
    throw new Error('Circular duplicate link detected.');
  }
  const dateStr = todayUtc(new Date(now));
  const nextObs = (record.communityObservations || []).map((o) =>
    o.id === duplicateObsId ? { ...o, moderationStatus: 'linked_duplicate', duplicateOfId: primaryObsId } : o
  );
  const nextVersion = (record.version || 1) + 1;
  return {
    ...record,
    version: nextVersion,
    communityObservations: nextObs,
    relationships: {
      ...(record.relationships || {}),
      linkedDuplicates: [...existingLinks, { primaryObsId, duplicateObsId, linkedDate: dateStr }],
    },
    history: [
      ...(record.history || []),
      {
        version: nextVersion,
        date: dateStr,
        action: 'linked_duplicate',
        actorRole: sanitizeText(actorRole, 32),
        summary: `Linked duplicate observation ${duplicateObsId} -> ${primaryObsId} without deleting history.`,
      },
    ],
  };
}

function expandSearchTokens(rawQuery) {
  const clean = sanitizeText(rawQuery || '', 120).toLowerCase();
  if (!clean) return [];
  let remaining = clean;
  const expanded = [];

  for (const [phrase, list] of Object.entries(SEARCH_SYNONYMS)) {
    if (phrase.includes(' ') && remaining.includes(phrase)) {
      expanded.push([phrase, ...list]);
      remaining = remaining.split(phrase).join(' ').trim();
    }
  }

  const words = remaining.split(/\s+/).filter(Boolean);
  for (const w of words) {
    const syns = new Set([w]);
    if (Array.isArray(SEARCH_SYNONYMS[w])) {
      SEARCH_SYNONYMS[w].forEach((s) => syns.add(s));
    }
    expanded.push([...syns]);
  }
  return expanded;
}

export function filterAndSearchRecords(records = [], filters = {}, nowDate = todayUtc()) {
  const {
    query = '',
    jurisdiction = 'all',
    locality = '',
    authority = 'all',
    schemeControl = 'all',
    recordType = 'all',
    status = 'all',
    workflowStage = 'all',
    dateFrom = '',
    dateTo = '',
    freshnessFilter = 'all',
    sortBy = 'relevance',
  } = filters || {};

  const tokenGroups = expandSearchTokens(query);
  const localityNeedle = sanitizeText(locality, 80).toLowerCase();
  const matched = [];

  for (const record of records) {
    if (!record) continue;
    if (jurisdiction && jurisdiction !== 'all') {
      if (record.jurisdiction !== jurisdiction && record.jurisdiction !== 'IN') continue;
    }
    if (localityNeedle && !String(record.locality || '').toLowerCase().includes(localityNeedle)) {
      continue;
    }
    if (authority && authority !== 'all' && record.authority !== authority) continue;
    if (schemeControl && schemeControl !== 'all' && record.schemeControl !== schemeControl) continue;
    if (recordType && recordType !== 'all' && record.recordType !== recordType) continue;
    if (status && status !== 'all' && record.status !== status) continue;

    if (workflowStage && workflowStage !== 'all') {
      const stageFieldMap = {
        death_notification: record.notificationSteps,
        family_benefit: record.familyBenefitSteps,
        account_closure: record.accountClosureSteps,
        payment_followup: record.paymentFollowUpSteps,
      };
      const items = stageFieldMap[workflowStage];
      if (!Array.isArray(items) || items.length === 0) continue;
    }

    const compareDate = record.lastVerifiedDate || record.publicationDate || '';
    if (dateFrom && isValidCalendarDate(dateFrom) && compareDate && compareDate < dateFrom) continue;
    if (dateTo && isValidCalendarDate(dateTo) && compareDate && compareDate > dateTo) continue;

    const freshness = getFreshnessSummary(record, nowDate);
    if (freshnessFilter === 'fresh_only' && freshness.isStale) continue;
    if (freshnessFilter === 'stale_or_unverified' && !freshness.isStale) continue;

    const matchReasons = [];
    let score = 0;

    if (jurisdiction && jurisdiction !== 'all') {
      if (record.jurisdiction === jurisdiction) {
        score += 3;
        matchReasons.push(`Matches jurisdiction: ${JURISDICTIONS[jurisdiction]}`);
      } else {
        score += 1;
        matchReasons.push('Applies India-wide across jurisdictions');
      }
    }
    if (schemeControl && schemeControl !== 'all') {
      score += 2;
      matchReasons.push(`Scheme control: ${SCHEME_CONTROL_LABELS[schemeControl]}`);
    }
    if (authority && authority !== 'all') {
      score += 2;
      matchReasons.push(`Authority: ${AUTHORITIES[authority] || authority}`);
    }

    const searchableFields = {
      title: String(record.title || ''),
      authority: AUTHORITIES[record.authority] || record.authority || '',
      schemeControl: SCHEME_CONTROL_LABELS[record.schemeControl] || record.schemeControl || '',
      locality: String(record.locality || ''),
      officialClaim: String(record.officialClaim || ''),
      guidance: String(record.explanatoryGuidance || ''),
      documents: (record.documentChecklist || []).join(' '),
      notification: (record.notificationSteps || []).join(' '),
      familyBenefit: (record.familyBenefitSteps || []).join(' '),
      accountClosure: (record.accountClosureSteps || []).join(' '),
      paymentFollowUp: (record.paymentFollowUpSteps || []).join(' '),
    };

    let allTokensMatch = true;
    for (const synGroup of tokenGroups) {
      const hitFields = [];
      for (const [fieldKey, fieldText] of Object.entries(searchableFields)) {
        const lower = fieldText.toLowerCase();
        if (synGroup.some((term) => lower.includes(term))) {
          hitFields.push(fieldKey);
        }
      }
      if (hitFields.length === 0) {
        allTokensMatch = false;
        break;
      }
      score += hitFields.includes('title') ? 5 : 2;
      matchReasons.push(`Matched term "${synGroup[0]}" in ${hitFields.slice(0, 3).join(', ')}`);
    }

    if (!allTokensMatch) continue;
    if (matchReasons.length === 0) {
      matchReasons.push(`${SCHEME_CONTROL_LABELS[record.schemeControl] || record.schemeControl} · ${record.jurisdiction}`);
    }

    matched.push({
      record,
      score,
      matchReasons: [...new Set(matchReasons)],
      freshness,
      conflicts: detectRecordConflicts(record, records, nowDate),
      missingFields: computeMissingFields(record),
    });
  }

  matched.sort((a, b) => {
    if (sortBy === 'last_verified_desc') {
      const cmp = String(b.record.lastVerifiedDate || '').localeCompare(String(a.record.lastVerifiedDate || ''));
      if (cmp !== 0) return cmp;
    } else if (sortBy === 'authority_tier') {
      const cmp = String(AUTHORITIES[a.record.authority] || '').localeCompare(String(AUTHORITIES[b.record.authority] || ''));
      if (cmp !== 0) return cmp;
    } else if (sortBy === 'jurisdiction_asc') {
      const cmp = String(a.record.jurisdiction || '').localeCompare(String(b.record.jurisdiction || ''));
      if (cmp !== 0) return cmp;
    } else if (sortBy === 'id_asc') {
      return String(a.record.stableId).localeCompare(String(b.record.stableId));
    } else if (b.score !== a.score) {
      return b.score - a.score;
    }
    return String(a.record.stableId).localeCompare(String(b.record.stableId));
  });

  return matched;
}

export function getFollowUpStage(history = []) {
  return Array.isArray(history) && history.length > 0 ? history[history.length - 1].label : 'Preparing';
}

export function appendFollowUpEvent(history = [], label, date, today = todayUtc()) {
  const currentStage = getFollowUpStage(history);
  const allowedNext = FOLLOW_UP_STAGE_TRANSITIONS[currentStage] || [];
  if (!allowedNext.includes(label)) {
    throw new Error(`Choose an available next transition step from "${currentStage}".`);
  }
  if (!isValidCalendarDate(date)) {
    throw new Error('Use a real YYYY-MM-DD calendar date.');
  }
  if (date > today) {
    throw new Error('Event date cannot be in the future.');
  }
  const lastDate = Array.isArray(history) && history.length > 0 ? history[history.length - 1].date : '';
  if (lastDate && date < lastDate) {
    throw new Error(`Event date cannot precede the previous entry (${lastDate}).`);
  }
  return [...history, { label, date }];
}

export function buildRedactedExportSummary({
  record,
  checkedDocs = [],
  followUpHistory = [],
  reminder = null,
  nowDate = todayUtc(),
} = {}) {
  if (!record) return '';
  const freshness = getFreshnessSummary(record, nowDate);
  const statusInfo = STATUS_DESCRIPTIONS[record.status] || { label: record.status, plainMeaning: '' };
  const lines = [
    'CIVIC HELP SETU — FAMILY PENSION TRANSITION & DOCUMENT READINESS PACKET',
    '======================================================================',
    `Record: ${record.title} (${record.stableId} v${record.version || 1})`,
    `Jurisdiction: ${JURISDICTIONS[record.jurisdiction] || record.jurisdiction} | Authority: ${AUTHORITIES[record.authority] || record.authority}`,
    `Scheme Control: ${SCHEME_CONTROL_LABELS[record.schemeControl] || record.schemeControl}`,
    `Source Status: ${statusInfo.label} | Freshness: ${freshness.label}`,
    `Official Source: ${record.sourceTitle || 'Official portal'} (${validateSourceUrl(record.sourceUrl).valid ? record.sourceUrl : 'Unavailable — confirm locally'})`,
    `Official Dates -> Publication: ${record.publicationDate || 'Unavailable'} | Effective: ${record.effectiveDate || 'Unavailable'} | Last Verified: ${record.lastVerifiedDate || 'Unverified'}`,
    '',
    '1. SEPARATED WORKFLOW — DEATH NOTIFICATION & PENSION STOPPAGE',
    ...(record.notificationSteps || []).map((s, idx) => `   1.${idx + 1} ${s}`),
    '',
    '2. SEPARATED WORKFLOW — FAMILY PENSION / SURVIVOR BENEFIT CLAIM',
    ...(record.familyBenefitSteps || []).map((s, idx) => `   2.${idx + 1} ${s}`),
    '',
    '3. SEPARATED WORKFLOW — BANK ACCOUNT CLOSURE / JOINT CONVERSION (SEPARATE FROM PENSION SANCTION)',
    ...(record.accountClosureSteps || []).map((s, idx) => `   3.${idx + 1} ${s}`),
    '',
    '4. ARREARS & PAYMENT FOLLOW-UP',
    ...(record.paymentFollowUpSteps || []).map((s, idx) => `   4.${idx + 1} ${s}`),
    '',
    '5. DOCUMENT READINESS CHECKLIST (CONFIRMED LOCATED BY FAMILY)',
    ...(record.documentChecklist || []).map((doc) => `   ${checkedDocs.includes(doc) ? '[x]' : '[ ]'} ${doc}`),
    '',
    '6. FAMILY FOLLOW-UP CHRONOLOGY (USER-REPORTED, UNVERIFIED)',
    ...(followUpHistory.length
      ? followUpHistory.map((item) => `   - ${item.date}: ${item.label}`)
      : ['   - No offline follow-up events recorded yet.']),
    `   Personal stage: ${getFollowUpStage(followUpHistory)}`,
    reminder?.date
      ? `   Personal follow-up reminder (NOT an official deadline): ${reminder.date}${reminder.note ? ` — ${reminder.note}` : ''}`
      : '',
    '',
    'NOTICE: Private scratch notes and unverified community comments are excluded from this export.',
    NON_LEGAL_HEIRSHIP_NOTICE,
  ].filter((line) => line !== '');

  return redactIdentifiersForExport(lines.join('\n'));
}
