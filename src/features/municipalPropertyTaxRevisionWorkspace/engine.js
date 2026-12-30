import {
  EVIDENCE_CHECKLIST_ITEMS,
  WORKSPACE_META,
} from './catalog.js';
import {
  canTransitionReviewStatus,
  detectSensitiveData,
  escapeCsvCell,
  findForbiddenSensitiveKeys,
  redactSensitiveText,
  safeHttpsUrl,
  sanitizePlainText,
} from './privacy.js';
import {
  CATALOG_REFERENCE_DATE,
  DOCUMENT_STATES,
  EVENT_TYPES,
  FRESHNESS_STATES,
  RECORD_TYPES,
  REVIEW_STATUSES,
  VERIFICATION_STATES,
  assertNoForbiddenClaims,
  checkJurisdictionBoundary,
  computeCanonicalKey,
  computeRecordFingerprint,
  getFreshnessStatus,
  isValidIsoDateTime,
  parseDateMs,
  validateWorkflowDraft,
} from './schema.js';

export function indexById(items = []) {
  const map = new Map();
  for (const item of items) {
    if (item && item.id) map.set(item.id, item);
  }
  return map;
}

export function getCascadingJurisdictionOptions(authorities = [], selectedState = 'ALL', selectedDistrict = 'ALL') {
  const statesMap = new Map();
  const districtsMap = new Map();
  const filteredAuthorities = [];

  for (const auth of authorities) {
    statesMap.set(auth.stateCode, auth.stateName);
    const matchesState = !selectedState || selectedState === 'ALL' || auth.stateCode === selectedState;
    if (matchesState) {
      districtsMap.set(auth.districtCode, auth.districtName);
      const matchesDistrict = !selectedDistrict || selectedDistrict === 'ALL' || auth.districtCode === selectedDistrict;
      if (matchesDistrict) {
        filteredAuthorities.push(auth);
      }
    }
  }

  return {
    states: Array.from(statesMap.entries()).map(([code, name]) => ({ code, name })).sort((a, b) => a.name.localeCompare(b.name)),
    districts: Array.from(districtsMap.entries()).map(([code, name]) => ({ code, name })).sort((a, b) => a.name.localeCompare(b.name)),
    authorities: filteredAuthorities.sort((a, b) => a.name.localeCompare(b.name)),
  };
}

/**
 * Computes honest diagnostic flags (freshness, incomplete fields, conflict,
 * superseded/withdrawn status) without fabricating or estimating missing values.
 */
export function computeRecordDiagnostics(record, { officesById, docsById, referenceDate = CATALOG_REFERENCE_DATE } = {}) {
  const primaryDoc = docsById?.get(record.primaryDocumentId) || null;
  const linkedDocs = (record.documentIds || []).map((id) => docsById?.get(id)).filter(Boolean);
  const office = officesById?.get(record.officeId) || null;

  const freshness = getFreshnessStatus(record.lastVerifiedAt, referenceDate);
  const hasConflict = record.verificationState === VERIFICATION_STATES.CONFLICTING
    || linkedDocs.some((doc) => Boolean(doc.conflictingWithId));
  const isSuperseded = primaryDoc?.documentState === DOCUMENT_STATES.SUPERSEDED;
  const isWithdrawn = primaryDoc?.documentState === DOCUMENT_STATES.WITHDRAWN;
  const isDraftGuidance = primaryDoc?.documentState === DOCUMENT_STATES.DRAFT_GUIDANCE;
  const isStale = freshness.state === FRESHNESS_STATES.STALE || record.verificationState === VERIFICATION_STATES.STALE;
  const isUnverified = freshness.state === FRESHNESS_STATES.UNVERIFIED
    || record.verificationState === VERIFICATION_STATES.AWAITING_VERIFICATION;

  const missingFields = new Set(Array.isArray(record.unavailableFields) ? record.unavailableFields : []);
  if (!record.publicationDate) missingFields.add('publicationDate');
  if (!record.lastVerifiedAt) missingFields.add('lastVerifiedAt');
  if (office && !office.helplinePhone) missingFields.add('helplinePhone');
  if (office && !office.helplineEmail) missingFields.add('helplineEmail');
  if (office && !office.officeHours) missingFields.add('officeHours');

  const trackedFieldCount = 7; // publicationDate, lastVerifiedAt, objectionFeeDisplay, objectionWindowDisplay, helplinePhone, helplineEmail, officeHours
  const completenessPercent = Math.max(
    0,
    Math.round(((trackedFieldCount - Math.min(trackedFieldCount, missingFields.size)) / trackedFieldCount) * 100),
  );

  const warningFlags = [];
  if (isWithdrawn) warningFlags.push('withdrawn');
  if (isSuperseded) warningFlags.push('superseded');
  if (hasConflict) warningFlags.push('conflicting');
  if (isStale) warningFlags.push('stale');
  if (isUnverified) warningFlags.push('unverified');
  if (record.verificationState === VERIFICATION_STATES.INCOMPLETE || !record.publicationDate || !record.lastVerifiedAt) {
    warningFlags.push('incomplete');
  }

  return {
    recordId: record.id,
    primaryDocumentState: primaryDoc?.documentState || DOCUMENT_STATES.DRAFT_GUIDANCE,
    freshness,
    hasConflict,
    isSuperseded,
    isWithdrawn,
    isDraftGuidance,
    isStale,
    isUnverified,
    hasIncompleteData: missingFields.size > 0,
    missingFields: Array.from(missingFields),
    completenessPercent,
    warningCount: warningFlags.length,
    warningFlags,
    escalationUrl: safeHttpsUrl(office?.escalationUrl || 'https://pgportal.gov.in/'),
  };
}

export function enforceJurisdictionIsolation(records = [], authorityFilter = 'ALL') {
  if (!authorityFilter || authorityFilter === 'ALL') return records;
  return records.filter((record) => record.authorityId === authorityFilter);
}

export function filterRecords({
  records = [],
  authorities = [],
  offices = [],
  documents = [],
  filters = {},
  referenceDate = CATALOG_REFERENCE_DATE,
} = {}) {
  const authoritiesById = indexById(authorities);
  const officesById = indexById(offices);
  const docsById = indexById(documents);
  const q = sanitizePlainText(String(filters.query || ''), { max: 200, multiline: false }).toLowerCase();

  const diagnosticsById = {};
  const matched = [];
  let excludedByJurisdiction = 0;

  for (const record of records) {
    const boundary = checkJurisdictionBoundary(record, {
      stateCode: filters.stateCode,
      districtCode: filters.districtCode,
      authorityId: filters.authorityId,
    });
    if (!boundary.matches) {
      excludedByJurisdiction += 1;
      continue;
    }

    const diag = computeRecordDiagnostics(record, { officesById, docsById, referenceDate });
    diagnosticsById[record.id] = diag;

    if (filters.recordType && filters.recordType !== 'ALL' && record.recordType !== filters.recordType) {
      continue;
    }
    if (filters.verificationState && filters.verificationState !== 'ALL' && record.verificationState !== filters.verificationState) {
      continue;
    }
    if (filters.documentState && filters.documentState !== 'ALL' && diag.primaryDocumentState !== filters.documentState) {
      continue;
    }
    if (filters.freshnessState && filters.freshnessState !== 'ALL' && diag.freshness.state !== filters.freshnessState) {
      continue;
    }
    if (filters.journeyId && filters.journeyId !== 'ALL' && !(record.journeyIds || []).includes(filters.journeyId)) {
      continue;
    }
    if (filters.incompleteOnly && !diag.warningFlags.includes('incomplete') && record.verificationState !== VERIFICATION_STATES.INCOMPLETE) {
      continue;
    }

    if (q) {
      const auth = authoritiesById.get(record.authorityId);
      const office = officesById.get(record.officeId);
      const haystack = [
        record.title,
        record.summary,
        record.noticeCode,
        record.escalationGuidance,
        ...(record.tags || []),
        auth?.name,
        auth?.shortName,
        auth?.districtName,
        auth?.stateName,
        office?.departmentName,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) continue;
    }

    matched.push(record);
  }

  const sortBy = filters.sortBy || 'lastVerifiedDesc';
  matched.sort((a, b) => {
    const diagA = diagnosticsById[a.id];
    const diagB = diagnosticsById[b.id];
    if (sortBy === 'titleAsc') return a.title.localeCompare(b.title);
    if (sortBy === 'publishedDesc') return (parseDateMs(b.publicationDate) ?? -1) - (parseDateMs(a.publicationDate) ?? -1);
    if (sortBy === 'lastVerifiedAsc') return (parseDateMs(a.lastVerifiedAt) ?? Number.MAX_SAFE_INTEGER) - (parseDateMs(b.lastVerifiedAt) ?? Number.MAX_SAFE_INTEGER);
    if (sortBy === 'completenessAsc') return diagA.completenessPercent - diagB.completenessPercent;
    if (sortBy === 'issuesFirst') return diagB.warningCount - diagA.warningCount || a.title.localeCompare(b.title);
    return (parseDateMs(b.lastVerifiedAt) ?? -1) - (parseDateMs(a.lastVerifiedAt) ?? -1);
  });

  // Safety guarantee: when a specific authority is chosen, no cross-authority record may leak.
  const isolated = enforceJurisdictionIsolation(matched, filters.authorityId);
  return {
    items: isolated,
    diagnosticsById,
    excludedByJurisdiction,
    totalMatches: isolated.length,
  };
}

export function paginateItems(items = [], page = 1, pageSize = 4) {
  const safePageSize = Math.max(1, Math.min(50, Number(pageSize) || 4));
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const safePage = Math.max(1, Math.min(totalPages, Number(page) || 1));
  const startIndex = (safePage - 1) * safePageSize;
  return {
    page: safePage,
    pageSize: safePageSize,
    totalItems,
    totalPages,
    items: items.slice(startIndex, startIndex + safePageSize),
    hasPrev: safePage > 1,
    hasNext: safePage < totalPages,
  };
}

export function compareDocumentVersions(olderDoc, newerDoc) {
  if (!olderDoc || !newerDoc) {
    return { valid: false, rows: [], summary: { added: 0, removed: 0, changed: 0, unchanged: 0 } };
  }
  const fields = [
    { key: 'version', label: 'Version', get: (d) => d.version },
    { key: 'documentState', label: 'Document State', get: (d) => d.documentState },
    { key: 'publicationDate', label: 'Publication Date', get: (d) => d.publicationDate },
    { key: 'effectiveDate', label: 'Effective Date', get: (d) => d.effectiveDate },
    { key: 'lastVerifiedAt', label: 'Last Verified', get: (d) => d.lastVerifiedAt },
    { key: 'objectionWindow', label: 'Objection Window', get: (d) => d.fieldsSnapshot?.objectionWindow },
    { key: 'filingChannel', label: 'Filing Channel', get: (d) => d.fieldsSnapshot?.filingChannel },
    { key: 'feeDisclosure', label: 'Fee Disclosure', get: (d) => d.fieldsSnapshot?.feeDisclosure },
    { key: 'hearingRequirement', label: 'Hearing Requirement', get: (d) => d.fieldsSnapshot?.hearingRequirement },
    { key: 'eligibilityNote', label: 'Eligibility Note', get: (d) => d.fieldsSnapshot?.eligibilityNote },
  ];

  const summary = { added: 0, removed: 0, changed: 0, unchanged: 0 };
  const rows = fields.map(({ key, label, get }) => {
    const oldVal = get(olderDoc) ? String(get(olderDoc)) : '';
    const newVal = get(newerDoc) ? String(get(newerDoc)) : '';
    let changeType = 'unchanged';
    if (!oldVal && newVal) changeType = 'added';
    else if (oldVal && !newVal) changeType = 'removed';
    else if (oldVal !== newVal) changeType = 'changed';
    summary[changeType] += 1;
    return {
      key,
      label,
      olderValue: oldVal || 'Unavailable',
      newerValue: newVal || 'Unavailable',
      changeType,
    };
  });

  return {
    valid: true,
    sameAuthority: olderDoc.authorityId === newerDoc.authorityId,
    rows,
    summary,
  };
}

export function getAuditTimeline(events = [], { authorityId = 'ALL', recordId = 'ALL', sort = 'newest' } = {}) {
  const filtered = events.filter((event) => {
    if (event.isLiveGovernmentStatus !== false) return false;
    if (authorityId && authorityId !== 'ALL' && event.authorityId !== authorityId) return false;
    if (recordId && recordId !== 'ALL' && event.recordId !== recordId) return false;
    return true;
  });

  filtered.sort((a, b) => {
    const diff = (parseDateMs(a.timestamp) ?? 0) - (parseDateMs(b.timestamp) ?? 0);
    return sort === 'oldest' ? diff : -diff;
  });
  return filtered;
}

export function validateWorkflowStep(stepIndex, draft = {}) {
  const errors = [];
  if (stepIndex === 0) {
    if (!draft.authorityId) errors.push('Select a municipal authority to keep guidance strictly scoped.');
    if (!draft.journeyId) errors.push('Select a primary citizen journey.');
    if (!draft.boundaryAcknowledged) {
      errors.push('Confirm that you understand Civic Help Setu does not file official objections.');
    }
  } else if (stepIndex === 1) {
    if (!draft.selectedRecordId && !draft.noticeUnavailable) {
      errors.push('Choose a linked public notice record or check "Notice unavailable / awaiting verification".');
    }
    if (draft.noticeIssueDate && !isValidIsoDateTime(draft.noticeIssueDate)) {
      errors.push('Notice issue date must be a valid calendar date (YYYY-MM-DD).');
    }
  } else if (stepIndex === 2) {
    const requiredIds = EVIDENCE_CHECKLIST_ITEMS.filter((item) => item.required).map((item) => item.id);
    const missingRequired = requiredIds.filter((id) => !(draft.checkedEvidenceIds || []).includes(id));
    if (missingRequired.length > 0) {
      errors.push('Acknowledge the required evidence checklist items (Notice Copy & Objection Summary) before continuing.');
    }
  } else if (stepIndex === 3) {
    const grounds = String(draft.objectionGrounds || '').trim();
    if (grounds.length < 20) {
      errors.push('Write at least 20 characters explaining your objection grounds in plain language.');
    }
    const claimCheck = assertNoForbiddenClaims(`${grounds} ${draft.requestedCorrection || ''}`);
    if (!claimCheck.ok) {
      errors.push('Remove statements claiming official approval, guaranteed outcomes, or direct government submission.');
    }
  } else if (stepIndex === 4) {
    return validateWorkflowDraft(draft);
  }
  return { valid: errors.length === 0, errors };
}

export function computeWorkflowProgress(draft = {}) {
  let completed = 0;
  for (let i = 0; i < 4; i += 1) {
    if (validateWorkflowStep(i, draft).valid) completed += 1;
  }
  const percent = Math.round((completed / 4) * 100);
  return { completedSteps: completed, totalCheckableSteps: 4, percent };
}

export function buildObjectionEvidencePacket({ draft, record, authority, office, docs = [] }) {
  const redactedGrounds = redactSensitiveText(draft.objectionGrounds || '', { max: 1800, multiline: true });
  const redactedCorrection = redactSensitiveText(draft.requestedCorrection || '', { max: 800, multiline: true });
  const sensitiveWarnings = [
    ...detectSensitiveData(draft.objectionGrounds || ''),
    ...detectSensitiveData(draft.requestedCorrection || ''),
  ];
  const checkedItems = EVIDENCE_CHECKLIST_ITEMS.filter((item) => (draft.checkedEvidenceIds || []).includes(item.id));
  const sources = docs.map((doc) => ({
    id: doc.id,
    title: doc.title,
    noticeCode: doc.noticeCode || 'Unavailable',
    documentState: doc.documentState,
    publicationDate: doc.publicationDate || 'Unavailable',
    lastVerifiedAt: doc.lastVerifiedAt || 'Unavailable',
    sourceUrl: safeHttpsUrl(doc.sourceUrl) || 'Unavailable',
  }));

  return {
    generatedAt: new Date().toISOString(),
    workspaceVersion: WORKSPACE_META.dataVersion,
    disclaimer:
      'INFORMATIONAL CITIZEN EVIDENCE PACKET — NOT AN OFFICIAL FILING. Civic Help Setu does not submit objections, verify records, or guarantee outcomes.',
    authority: authority
      ? {
          id: authority.id,
          name: authority.name,
          stateName: authority.stateName,
          districtName: authority.districtName,
          officialPortalUrl: safeHttpsUrl(authority.officialPortalUrl) || 'Unavailable',
          lastVerifiedAt: authority.lastVerifiedAt || 'Unavailable',
        }
      : null,
    office: office
      ? {
          departmentName: office.departmentName,
          serviceChannels: office.serviceChannels || [],
          helplinePhone: office.helplinePhone || 'Unavailable',
          helplineEmail: office.helplineEmail || 'Unavailable',
          officeHours: office.officeHours || 'Unavailable',
        }
      : null,
    journeyId: draft.journeyId,
    representativeMode: Boolean(draft.representativeMode),
    linkedNotice: record
      ? {
          id: record.id,
          noticeCode: record.noticeCode,
          title: record.title,
          verificationState: record.verificationState,
        }
      : { id: null, noticeCode: 'Unavailable / unverified', title: 'No catalog record linked', verificationState: 'awaiting_verification' },
    noticeCategory: draft.noticeCategory,
    noticeIssueDate: draft.noticeIssueDate || 'Unavailable',
    assessmentPeriod: draft.assessmentPeriod || 'Unavailable',
    revisionTrigger: draft.revisionTrigger,
    checkedEvidence: checkedItems.map((item) => ({ id: item.id, category: item.category, label: item.label })),
    objectionGroundsRedacted: redactedGrounds,
    requestedCorrectionRedacted: redactedCorrection || 'Not specified',
    privacyRedactionApplied: sensitiveWarnings.length > 0,
    sensitiveWarningsDetected: Array.from(new Set(sensitiveWarnings)),
    sources,
  };
}

export function exportPacketText(packet) {
  const lines = [
    'MUNICIPAL PROPERTY TAX ASSESSMENT REVISION — CITIZEN OBJECTION EVIDENCE PACKET',
    '==============================================================================',
    packet.disclaimer,
    `Generated (local browser only): ${packet.generatedAt}`,
    `Dataset version: ${packet.workspaceVersion}`,
    '',
    '1. JURISDICTION & OFFICE',
    `   Authority: ${packet.authority ? `${packet.authority.name} (${packet.authority.districtName}, ${packet.authority.stateName})` : 'Not selected'}`,
    `   Official portal: ${packet.authority?.officialPortalUrl || 'Unavailable'}`,
    `   Responsible office: ${packet.office?.departmentName || 'Unavailable'}`,
    `   Applicant role: ${packet.representativeMode ? 'Authorised representative (carry written authorisation)' : 'Property owner'}`,
    '',
    '2. NOTICE & REVISION CONTEXT',
    `   Linked guidance: ${packet.linkedNotice.noticeCode} — ${packet.linkedNotice.title}`,
    `   Notice category: ${packet.noticeCategory}`,
    `   Notice issue date: ${packet.noticeIssueDate}`,
    `   Assessment period: ${packet.assessmentPeriod}`,
    `   Revision trigger: ${packet.revisionTrigger}`,
    '',
    '3. EVIDENCE CHECKLIST PREPARED (KEEP ORIGINALS PRIVATE)',
    ...(packet.checkedEvidence.length > 0
      ? packet.checkedEvidence.map((item) => `   [x] ${item.category}: ${item.label}`)
      : ['   [ ] No checklist items selected']),
    '',
    '4. OBJECTION GROUNDS (REDACTED FOR PRIVACY)',
    packet.objectionGroundsRedacted || '(No grounds entered)',
    '',
    '5. REQUESTED CORRECTION (REDACTED)',
    packet.requestedCorrectionRedacted,
    '',
    '6. LINKED OFFICIAL SOURCES',
    ...(packet.sources.length > 0
      ? packet.sources.map((src) => `   - ${src.title} [${src.documentState}] | Published: ${src.publicationDate} | Last Verified: ${src.lastVerifiedAt} | ${src.sourceUrl}`)
      : ['   - No linked verified sources available. Confirm directly with the municipal office.']),
    '',
    'Note: Carry originals only to the official municipal counter or official portal. Do not send personal IDs to unofficial services.',
  ];
  return lines.join('\n');
}

export function exportPacketJson(packet) {
  return JSON.stringify(packet, null, 2);
}

export function exportRecordsCsv(records = [], diagnosticsById = {}, authoritiesById = new Map()) {
  const headers = [
    'Record ID',
    'Notice Code',
    'Authority',
    'State',
    'District',
    'Title',
    'Verification State',
    'Document State',
    'Freshness',
    'Publication Date',
    'Last Verified',
    'Completeness %',
    'Missing/Unavailable Fields',
  ];
  const rows = records.map((record) => {
    const diag = diagnosticsById[record.id];
    const auth = authoritiesById.get(record.authorityId);
    return [
      record.id,
      record.noticeCode,
      auth?.name || record.authorityId,
      record.stateCode,
      record.districtCode,
      record.title,
      record.verificationState,
      diag?.primaryDocumentState || 'draft_guidance',
      diag?.freshness?.state || 'unverified',
      record.publicationDate || 'Unavailable',
      record.lastVerifiedAt || 'Unavailable',
      diag?.completenessPercent ?? 0,
      (diag?.missingFields || []).join('; ') || 'None',
    ]
      .map(escapeCsvCell)
      .join(',');
  });
  return [headers.map(escapeCsvCell).join(','), ...rows].join('\n');
}

export function computeVisualSummaries({ records = [], diagnosticsById = {}, documents = [], authorities = [] }) {
  const verificationCounts = {
    [VERIFICATION_STATES.VERIFIED]: 0,
    [VERIFICATION_STATES.AWAITING_VERIFICATION]: 0,
    [VERIFICATION_STATES.CONFLICTING]: 0,
    [VERIFICATION_STATES.STALE]: 0,
    [VERIFICATION_STATES.INCOMPLETE]: 0,
  };
  let completenessSum = 0;
  let totalUnavailableFields = 0;

  for (const record of records) {
    if (verificationCounts[record.verificationState] !== undefined) {
      verificationCounts[record.verificationState] += 1;
    }
    const diag = diagnosticsById[record.id];
    if (diag) {
      completenessSum += diag.completenessPercent;
      totalUnavailableFields += diag.missingFields.length;
    }
  }

  const documentStateCounts = {
    [DOCUMENT_STATES.ACTIVE]: 0,
    [DOCUMENT_STATES.SUPERSEDED]: 0,
    [DOCUMENT_STATES.WITHDRAWN]: 0,
    [DOCUMENT_STATES.DRAFT_GUIDANCE]: 0,
  };
  for (const doc of documents) {
    if (documentStateCounts[doc.documentState] !== undefined) {
      documentStateCounts[doc.documentState] += 1;
    }
  }

  const byAuthority = authorities.map((auth) => {
    const authRecords = records.filter((rec) => rec.authorityId === auth.id);
    const verified = authRecords.filter((rec) => rec.verificationState === VERIFICATION_STATES.VERIFIED).length;
    const issues = authRecords.filter((rec) => rec.verificationState !== VERIFICATION_STATES.VERIFIED).length;
    return {
      authorityId: auth.id,
      shortName: auth.shortName,
      name: auth.name,
      total: authRecords.length,
      verified,
      issues,
    };
  });

  return {
    totalRecords: records.length,
    totalDocuments: documents.length,
    avgCompleteness: records.length > 0 ? Math.round(completenessSum / records.length) : 0,
    totalUnavailableFields,
    verificationCounts,
    documentStateCounts,
    byAuthority,
  };
}

function tokenize(text) {
  return new Set(
    String(text || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((token) => token.length >= 3),
  );
}

function jaccardSimilarity(tokensA, tokensB) {
  if (tokensA.size === 0 || tokensB.size === 0) return 0;
  let intersection = 0;
  for (const token of tokensA) {
    if (tokensB.has(token)) intersection += 1;
  }
  const union = tokensA.size + tokensB.size - intersection;
  return union > 0 ? intersection / union : 0;
}

/**
 * Duplicate detection strictly scoped to the same municipal authority
 * so notices from different cities are never falsely merged.
 */
export function detectDuplicateSubmission(candidate, { existingRecords = [], existingSubmissions = [] } = {}) {
  const candidateKey = computeCanonicalKey({
    authorityId: candidate.authorityId,
    noticeCode: candidate.noticeCode,
  });
  const candidateFingerprint = computeRecordFingerprint(candidate);
  const candidateTokens = tokenize(candidate.title);
  const matches = [];

  const pool = [
    ...existingRecords.map((item) => ({ ...item, poolType: 'catalog_record' })),
    ...existingSubmissions
      .filter((item) => item.id !== candidate.id)
      .map((item) => ({ ...item, poolType: 'review_submission' })),
  ];

  for (const existing of pool) {
    // Strictly never treat records from a different authority as duplicates.
    if (existing.authorityId !== candidate.authorityId) continue;

    const existingKey = computeCanonicalKey({
      authorityId: existing.authorityId,
      noticeCode: existing.noticeCode,
    });
    const existingFingerprint = computeRecordFingerprint(existing);
    const titleSimilarity = jaccardSimilarity(candidateTokens, tokenize(existing.title));

    if (candidateKey && existingKey && candidateKey === existingKey) {
      matches.push({
        matchedId: existing.id,
        poolType: existing.poolType,
        reason: 'exact_canonical_notice_code',
        score: 1,
        matchedTitle: existing.title,
      });
    } else if (candidateFingerprint === existingFingerprint) {
      matches.push({
        matchedId: existing.id,
        poolType: existing.poolType,
        reason: 'exact_content_fingerprint',
        score: 0.98,
        matchedTitle: existing.title,
      });
    } else if (titleSimilarity >= 0.65) {
      matches.push({
        matchedId: existing.id,
        poolType: existing.poolType,
        reason: 'similar_title_same_authority',
        score: Number(titleSimilarity.toFixed(2)),
        matchedTitle: existing.title,
      });
    }
  }

  return {
    isProbableDuplicate: matches.length > 0,
    canonicalKey: candidateKey,
    fingerprint: candidateFingerprint,
    matches: matches.sort((a, b) => b.score - a.score),
  };
}

export function validateAndStageSubmission(rawSubmission, {
  authorities = [],
  existingRecords = [],
  existingSubmissions = [],
  role = 'citizen',
  timestamp = new Date().toISOString(),
} = {}) {
  const errors = [];
  if (!rawSubmission || typeof rawSubmission !== 'object') {
    return { valid: false, errors: ['Submission must be an object.'], submission: null, duplicateReport: null };
  }

  const forbiddenKeys = findForbiddenSensitiveKeys(rawSubmission);
  if (forbiddenKeys.length > 0) {
    errors.push(`Remove prohibited sensitive fields: ${forbiddenKeys.join(', ')}.`);
  }

  const authority = authorities.find((auth) => auth.id === rawSubmission.authorityId);
  if (!authority) {
    errors.push('Select a valid municipal authority.');
  }

  const title = redactSensitiveText(rawSubmission.title || '', { max: 160, multiline: false });
  const summary = redactSensitiveText(rawSubmission.summary || '', { max: 700, multiline: true });
  const noticeCode = sanitizePlainText(String(rawSubmission.noticeCode || ''), { max: 60, multiline: false }).toUpperCase();
  const safeUrl = safeHttpsUrl(rawSubmission.sourceUrl || '');

  if (title.length < 8) errors.push('Title must be at least 8 characters.');
  if (summary.length < 15) errors.push('Summary must be at least 15 characters.');
  if (rawSubmission.sourceUrl && !safeUrl) {
    errors.push('Official source URL must use https:// with no embedded credentials.');
  }
  if (!rawSubmission.sourceUrl) {
    errors.push('Provide an official https:// source URL (or mark as awaiting clarification during review).');
  }
  if (rawSubmission.publicationDate && !isValidIsoDateTime(rawSubmission.publicationDate)) {
    errors.push('Publication date must be a valid calendar ISO date.');
  }
  if (!Object.values(RECORD_TYPES).includes(rawSubmission.recordType || RECORD_TYPES.OBJECTION_PROCEDURE)) {
    errors.push('Select a valid record category.');
  }

  const claimCheck = assertNoForbiddenClaims(`${title} ${summary}`);
  if (!claimCheck.ok) {
    errors.push('Submission cannot claim government affiliation, approval authority, or guaranteed outcomes.');
  }

  const sensitiveFindings = [
    ...detectSensitiveData(rawSubmission.title || ''),
    ...detectSensitiveData(rawSubmission.summary || ''),
  ];

  const candidate = {
    id: `sub-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    authorityId: authority?.id || '',
    stateCode: authority?.stateCode || '',
    districtCode: authority?.districtCode || '',
    recordType: rawSubmission.recordType || RECORD_TYPES.OBJECTION_PROCEDURE,
    noticeCode,
    title,
    summary,
    sourceUrl: safeUrl,
    publicationDate: rawSubmission.publicationDate || null,
    submittedByRole: role,
    submittedAt: timestamp,
    reviewStatus: REVIEW_STATUSES.PENDING_REVIEW,
    reviewerNote: '',
    sensitiveWarningsRedacted: Array.from(new Set(sensitiveFindings)),
  };

  const duplicateReport = authority
    ? detectDuplicateSubmission(candidate, { existingRecords, existingSubmissions })
    : { isProbableDuplicate: false, canonicalKey: '', fingerprint: '', matches: [] };

  if (errors.length > 0) {
    return { valid: false, errors, submission: null, duplicateReport };
  }

  const event = {
    id: `evt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    recordId: candidate.id,
    authorityId: candidate.authorityId,
    eventType: duplicateReport.isProbableDuplicate ? EVENT_TYPES.DUPLICATE_FLAGGED : EVENT_TYPES.REVIEW_SUBMITTED,
    summary: duplicateReport.isProbableDuplicate
      ? `Queued public update "${candidate.title}" with probable duplicate warning (${duplicateReport.matches.length} match).`
      : `Queued public update "${candidate.title}" for role-aware review.`,
    timestamp,
    sourceDocumentId: null,
    sourceAttribution: candidate.sourceUrl || 'Local review intake (no verified URL)',
    recordedByRole: role,
    isLiveGovernmentStatus: false,
  };

  return { valid: true, errors: [], submission: candidate, duplicateReport, event };
}

export function transitionSubmissionReview({
  submission,
  nextStatus,
  role,
  reviewerNote = '',
  timestamp = new Date().toISOString(),
}) {
  if (!submission) {
    return { ok: false, error: 'Submission not found.' };
  }
  const check = canTransitionReviewStatus(submission.reviewStatus, nextStatus, role);
  if (!check.allowed) {
    return {
      ok: false,
      error: check.reason === 'insufficient_role_permission'
        ? `Role "${role}" does not have permission to move a submission to "${nextStatus}".`
        : `Transition from "${submission.reviewStatus}" to "${nextStatus}" is not allowed.`,
    };
  }
  const safeNote = redactSensitiveText(reviewerNote, { max: 400, multiline: false });
  const updatedSubmission = {
    ...submission,
    reviewStatus: nextStatus,
    reviewerNote: safeNote || submission.reviewerNote || '',
    reviewedAt: timestamp,
    reviewedByRole: role,
  };

  let eventType = EVENT_TYPES.REVIEW_CLARIFICATION;
  if (nextStatus === REVIEW_STATUSES.APPROVED_GUIDANCE) eventType = EVENT_TYPES.REVIEW_APPROVED;
  else if (nextStatus === REVIEW_STATUSES.REJECTED) eventType = EVENT_TYPES.REVIEW_REJECTED;
  else if (nextStatus === REVIEW_STATUSES.DUPLICATE_FLAGGED) eventType = EVENT_TYPES.DUPLICATE_FLAGGED;
  else if (nextStatus === REVIEW_STATUSES.PENDING_REVIEW) eventType = EVENT_TYPES.REVIEW_SUBMITTED;

  const event = {
    id: `evt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    recordId: submission.id,
    authorityId: submission.authorityId,
    eventType,
    summary: `Review status updated to "${nextStatus}" for "${submission.title}"${safeNote ? ` — ${safeNote}` : ''}.`,
    timestamp,
    sourceDocumentId: null,
    sourceAttribution: submission.sourceUrl || 'Local editorial review log (not government status)',
    recordedByRole: role,
    isLiveGovernmentStatus: false,
  };

  return { ok: true, submission: updatedSubmission, event };
}
