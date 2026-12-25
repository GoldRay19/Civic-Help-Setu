/**
 * Pure, deterministic, Node-ESM-safe domain engine for the Urban Flooding and Stormwater
 * Drainage Incident Accountability Network (#4306).
 *
 * Responsibilities:
 *  - Validate source records (required fields, dates, HTTPS URLs, enums, jurisdiction refs)
 *  - Deduplicate imports & refreshes using stable record identifiers
 *  - Evaluate configurable source-freshness intervals and block stale records from appearing
 *    as current verified facts
 *  - Search & filter with deterministic ordering and transparent ranking explanations
 *  - Detect prohibited PII in resident observations and correction requests
 *  - Map incident workflow stages to competent central/state/district/municipal/institutional authorities
 *  - Validate maintainer review transitions with audit-ready metadata
 *  - Build editable neutral summaries and source-preserving checklists
 */

import {
  AUTHORITY_LEVELS,
  AUTHORITY_LEVEL_LABELS,
  CORRECTION_ISSUE_TYPES,
  DATA_COMPLETENESS_STATES,
  EVIDENCE_CATEGORY_LABELS,
  EVIDENCE_POLICY,
  FRESHNESS_MAX_AGE_DAYS,
  FRESHNESS_TIERS,
  INCIDENT_TYPES,
  INCIDENT_TYPE_LABELS,
  PRIVACY_AND_BOUNDARY_NOTICES,
  PROHIBITED_PII_PATTERNS,
  RAINFALL_CONTEXT_LABELS,
  RECORD_CATEGORIES,
  REVIEW_ACTIONS,
  VERIFICATION_STATUSES,
  WORK_ORDER_STATE_LABELS,
  ACCOUNTABILITY_STAGE_LABELS,
} from '../constants/stormwaterAccountability.js';
import {
  STORMWATER_CATALOG_VERSION,
  STORMWATER_SOURCE_CATALOG,
} from '../data/stormwaterSourceCatalog.js';
import { safeHttpUrl, sanitizePlainText } from '../utils/safeContent.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?)?$/;

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return false;
  const parsed = Date.parse(value.trim());
  if (Number.isNaN(parsed)) return false;
  const datePart = value.trim().slice(0, 10);
  const check = new Date(parsed);
  if (value.trim().length === 10) {
    return check.toISOString().slice(0, 10) === datePart;
  }
  return true;
}

export function isHttpsSafeUrl(value) {
  const safe = safeHttpUrl(value);
  return Boolean(safe && safe.startsWith('https://'));
}

export function scanForProhibitedPii(text) {
  if (typeof text !== 'string' || !text.trim()) {
    return { hasPii: false, findings: [] };
  }
  const findings = [];
  for (const pattern of PROHIBITED_PII_PATTERNS) {
    if (pattern.regex.test(text)) {
      findings.push({ id: pattern.id, label: pattern.label });
    }
  }
  return { hasPii: findings.length > 0, findings };
}

/**
 * Validates a stormwater source record against required schema, dates, URLs, enums,
 * and jurisdiction references. Never mutates the input.
 */
export function validateSourceRecord(record, { now = new Date() } = {}) {
  const errors = [];
  const warnings = [];
  const nowMs = new Date(now).getTime();

  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    return { valid: false, errors: ['Source record must be a non-null object.'], warnings };
  }

  if (typeof record.id !== 'string' || !/^[A-Z0-9][A-Z0-9_-]{3,63}$/.test(record.id.trim())) {
    errors.push('id must be a stable uppercase identifier (4–64 chars, A-Z, 0-9, -, _).');
  }
  if (typeof record.version !== 'string' || !/^\d+\.\d+\.\d+$/.test(record.version.trim())) {
    errors.push('version must follow semver format (e.g. 1.0.0).');
  }
  if (typeof record.title !== 'string' || record.title.trim().length < 3) {
    errors.push('title is required and must be at least 3 characters.');
  }
  if (typeof record.issuingAuthority !== 'string' || record.issuingAuthority.trim().length < 3) {
    errors.push('issuingAuthority is required and must be at least 3 characters.');
  }
  if (!AUTHORITY_LEVELS.includes(record.authorityLevel)) {
    errors.push(`authorityLevel must be one of: ${AUTHORITY_LEVELS.join(', ')}.`);
  }
  if (!RECORD_CATEGORIES.includes(record.category)) {
    errors.push(`category must be one of: ${RECORD_CATEGORIES.join(', ')}.`);
  }
  if (!VERIFICATION_STATUSES.includes(record.verificationStatus)) {
    errors.push(`verificationStatus must be one of: ${VERIFICATION_STATUSES.join(', ')}.`);
  }
  if (
    record.dataCompleteness !== undefined &&
    !DATA_COMPLETENESS_STATES.includes(record.dataCompleteness)
  ) {
    errors.push(`dataCompleteness must be one of: ${DATA_COMPLETENESS_STATES.join(', ')}.`);
  }
  if (!FRESHNESS_TIERS.includes(record.freshnessTier)) {
    errors.push(`freshnessTier must be one of: ${FRESHNESS_TIERS.join(', ')}.`);
  }

  if (!record.jurisdiction || typeof record.jurisdiction !== 'object') {
    errors.push('jurisdiction object is required.');
  } else {
    if (!record.jurisdiction.scope || typeof record.jurisdiction.scope !== 'string') {
      errors.push('jurisdiction.scope is required.');
    }
    if (!record.jurisdiction.state || typeof record.jurisdiction.state !== 'string' || !record.jurisdiction.state.trim()) {
      errors.push('jurisdiction.state is required.');
    }
  }

  if (!isHttpsSafeUrl(record.url)) {
    errors.push('url must be a valid https:// URL with no embedded credentials.');
  }
  if (record.contactDestination !== null && record.contactDestination !== undefined && !isHttpsSafeUrl(record.contactDestination)) {
    errors.push('contactDestination, when provided, must be a valid https:// URL.');
  }

  if (record.publicationDate !== null && record.publicationDate !== undefined) {
    if (!isValidIsoDate(record.publicationDate)) {
      errors.push('publicationDate must be a valid ISO date or null.');
    } else if (Date.parse(record.publicationDate) > nowMs + 24 * 60 * 60 * 1000) {
      errors.push('publicationDate cannot be in the future.');
    }
  } else {
    warnings.push('publicationDate is missing; mark publication date explicitly as unconfirmed.');
  }

  if (!isValidIsoDate(record.lastVerifiedDate)) {
    errors.push('lastVerifiedDate must be a valid ISO date.');
  } else if (Date.parse(record.lastVerifiedDate) > nowMs + 24 * 60 * 60 * 1000) {
    errors.push('lastVerifiedDate cannot be in the future.');
  }

  if (record.verificationStatus === 'conflicting' && !record.conflictingNotes) {
    warnings.push('conflicting status should include conflictingNotes explaining the discrepancy.');
  }

  return { valid: errors.length === 0, errors, warnings };
}

/**
 * Deduplicates source records by stable ID (case-insensitive) and records skipped duplicates.
 */
export function deduplicateSourceRecords(records = []) {
  const seen = new Map();
  const unique = [];
  const duplicates = [];

  for (const record of records) {
    if (!record || typeof record !== 'object') continue;
    const key = typeof record.id === 'string' ? record.id.trim().toUpperCase() : '';
    if (!key) {
      duplicates.push({ id: null, reason: 'missing_id', record });
      continue;
    }
    if (seen.has(key)) {
      duplicates.push({ id: key, reason: 'duplicate_id', record });
      continue;
    }
    seen.set(key, true);
    unique.push(record);
  }

  return { unique, duplicates, duplicateCount: duplicates.length };
}

/**
 * Evaluates source freshness against configurable tier intervals.
 * Prevents stale records from appearing as current verified facts.
 */
export function evaluateSourceFreshness(record, { now = new Date(), customMaxAgeDays = {} } = {}) {
  const tier = FRESHNESS_TIERS.includes(record?.freshnessTier)
    ? record.freshnessTier
    : 'municipal_grievance';
  const maxAgeDays =
    typeof customMaxAgeDays[tier] === 'number' && customMaxAgeDays[tier] > 0
      ? customMaxAgeDays[tier]
      : FRESHNESS_MAX_AGE_DAYS[tier];

  if (!record?.lastVerifiedDate || !isValidIsoDate(record.lastVerifiedDate)) {
    return {
      isFresh: false,
      isStale: true,
      ageDays: null,
      maxAgeDays,
      freshnessTier: tier,
      effectiveVerificationStatus: 'unverified',
      blockedFromVerifiedFact: true,
      reason: 'Missing or invalid last-verified date.',
    };
  }

  const nowMs = new Date(now).getTime();
  const verifiedMs = Date.parse(record.lastVerifiedDate);
  const ageDays = Math.max(0, Math.floor((nowMs - verifiedMs) / (24 * 60 * 60 * 1000)));
  const isStale = ageDays > maxAgeDays;

  const baseStatus = VERIFICATION_STATUSES.includes(record.verificationStatus)
    ? record.verificationStatus
    : 'unverified';

  let effectiveVerificationStatus = baseStatus;
  let blockedFromVerifiedFact = false;
  let reason = `Verified within ${maxAgeDays}-day ${tier} interval.`;

  if (baseStatus === 'retired') {
    blockedFromVerifiedFact = true;
    reason = 'Record has been retired by maintainers.';
  } else if (isStale) {
    effectiveVerificationStatus = 'unverified';
    blockedFromVerifiedFact = true;
    reason = `Stale: last verified ${ageDays} days ago (exceeds ${maxAgeDays}-day ${tier} limit). Do not treat as a current verified fact.`;
  } else if (baseStatus !== 'verified') {
    blockedFromVerifiedFact = true;
    reason = `Record status is "${baseStatus}" and cannot be treated as a fully verified fact.`;
  }

  return {
    isFresh: !isStale,
    isStale,
    ageDays,
    maxAgeDays,
    freshnessTier: tier,
    effectiveVerificationStatus,
    blockedFromVerifiedFact,
    reason,
  };
}

/**
 * Merges the base catalog with optional server-side maintainer review overlays.
 */
export function getStormwaterCatalog({
  records = STORMWATER_SOURCE_CATALOG,
  reviewOverlay = {},
  now = new Date(),
  customMaxAgeDays = {},
} = {}) {
  const { unique, duplicates } = deduplicateSourceRecords(records);

  const enriched = unique.map((record) => {
    const overlay = reviewOverlay[record.id];
    const mergedStatus = overlay?.verificationStatus || record.verificationStatus;
    const mergedLastVerified = overlay?.lastVerifiedDate || record.lastVerifiedDate;
    const mergedMaintainerNotes = overlay?.maintainerNote
      ? [...(record.maintainerNotes || []), overlay.maintainerNote]
      : [...(record.maintainerNotes || [])];

    const candidate = {
      ...record,
      verificationStatus: mergedStatus,
      lastVerifiedDate: mergedLastVerified,
      maintainerNotes: mergedMaintainerNotes,
      reviewRevision: overlay?.revision ?? 0,
      lastReviewedAt: overlay?.updatedAt || null,
      lastReviewerRole: overlay?.reviewerRole || null,
    };

    const validation = validateSourceRecord(candidate, { now });
    const freshness = evaluateSourceFreshness(candidate, { now, customMaxAgeDays });

    return {
      ...candidate,
      validation,
      freshness,
      canDisplayAsCurrentVerified:
        validation.valid && !freshness.blockedFromVerifiedFact && candidate.verificationStatus === 'verified',
    };
  });

  return {
    schemaVersion: STORMWATER_CATALOG_VERSION,
    records: enriched,
    duplicateCount: duplicates.length,
    staleCount: enriched.filter((r) => r.freshness.isStale).length,
    verifiedCurrentCount: enriched.filter((r) => r.canDisplayAsCurrentVerified).length,
  };
}

/**
 * Searches and filters catalog records with predictable ordering and explicit match explanations.
 */
export function searchStormwaterSources(
  records,
  {
    query = '',
    authorityLevel = 'all',
    state = 'all',
    category = 'all',
    verificationStatus = 'all',
    includeRetired = false,
    hideStale = false,
    sortBy = 'relevance',
  } = {}
) {
  const q = sanitizePlainText(query, { max: 160, multiline: false }).toLowerCase();
  const tokens = q ? q.split(/\s+/).filter(Boolean) : [];

  const matched = [];

  for (const record of records || []) {
    if (!includeRetired && record.verificationStatus === 'retired') continue;
    if (hideStale && record.freshness?.isStale) continue;
    if (authorityLevel !== 'all' && record.authorityLevel !== authorityLevel) continue;
    if (category !== 'all' && record.category !== category) continue;
    if (verificationStatus !== 'all') {
      const effective = record.freshness?.effectiveVerificationStatus || record.verificationStatus;
      if (record.verificationStatus !== verificationStatus && effective !== verificationStatus) {
        continue;
      }
    }
    if (state !== 'all') {
      const recordState = (record.jurisdiction?.state || '').toLowerCase();
      const targetState = state.toLowerCase();
      const isAllIndia = recordState.includes('all states');
      if (!recordState.includes(targetState) && !isAllIndia) continue;
    }

    const matchReasons = [];
    let score = 0;

    if (tokens.length > 0) {
      const fields = [
        { name: 'id', weight: 10, text: (record.id || '').toLowerCase() },
        { name: 'title', weight: 6, text: (record.title || '').toLowerCase() },
        { name: 'authority', weight: 5, text: (record.issuingAuthority || '').toLowerCase() },
        {
          name: 'location',
          weight: 5,
          text: [
            record.jurisdiction?.state,
            record.jurisdiction?.district,
            record.jurisdiction?.municipality,
            record.jurisdiction?.ward,
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase(),
        },
        { name: 'category', weight: 4, text: (record.category || '').replace(/_/g, ' ').toLowerCase() },
        { name: 'keywords', weight: 3, text: (record.keywords || []).join(' ').toLowerCase() },
      ];

      let allTokensMatched = true;
      const matchedFields = new Set();

      for (const token of tokens) {
        let tokenHit = false;
        for (const field of fields) {
          if (field.text.includes(token)) {
            score += field.weight;
            matchedFields.add(field.name);
            tokenHit = true;
          }
        }
        if (!tokenHit) allTokensMatched = false;
      }

      if (!allTokensMatched && score === 0) continue;
      if (allTokensMatched) score += 4;
      if (matchedFields.size > 0) {
        matchReasons.push(`Matched fields: ${Array.from(matchedFields).join(', ')}`);
      }
    } else {
      matchReasons.push('Shown via active filters (no search phrase entered)');
    }

    if (state !== 'all') {
      matchReasons.push(
        (record.jurisdiction?.state || '').toLowerCase().includes(state.toLowerCase())
          ? `Location match: ${state}`
          : 'National baseline included for selected state'
      );
    }
    if (authorityLevel !== 'all') matchReasons.push(`Authority level: ${AUTHORITY_LEVEL_LABELS[authorityLevel] || authorityLevel}`);
    if (category !== 'all') matchReasons.push(`Category filter: ${category}`);

    if (record.canDisplayAsCurrentVerified) score += 2;

    matched.push({
      ...record,
      searchScore: score,
      matchReasons,
      eligibilityNotice: PRIVACY_AND_BOUNDARY_NOTICES.rankingExplanationNote,
    });
  }

  matched.sort((a, b) => {
    if (sortBy === 'title') return (a.title || '').localeCompare(b.title || '');
    if (sortBy === 'lastVerified') {
      return (Date.parse(b.lastVerifiedDate || 0) || 0) - (Date.parse(a.lastVerifiedDate || 0) || 0);
    }
    if (sortBy === 'authority') {
      return AUTHORITY_LEVELS.indexOf(a.authorityLevel) - AUTHORITY_LEVELS.indexOf(b.authorityLevel);
    }
    // Deterministic relevance ordering
    if (b.searchScore !== a.searchScore) return b.searchScore - a.searchScore;
    if (a.canDisplayAsCurrentVerified !== b.canDisplayAsCurrentVerified) {
      return a.canDisplayAsCurrentVerified ? -1 : 1;
    }
    return (a.id || '').localeCompare(b.id || '');
  });

  return matched;
}

/**
 * Maps an urban flooding workflow step to its competent authority tier without guessing
 * unverified local officers or helplines.
 */
export function mapWorkflowToAuthorities({ state = '', incidentType = 'blocked_stormwater_drain', nearHighwayOrRail = false } = {}) {
  const normalizedState = sanitizePlainText(state, { max: 80, multiline: false }).trim();
  const steps = [
    {
      step: 1,
      stage: 'Observation & Safety Check',
      authorityLevel: 'institutional',
      authorityName: 'Self / Resident Observation (No authority assigned)',
      responsibility: 'Record safe, public-area observations and avoid entering floodwater or open drains.',
      verified: true,
    },
    {
      step: 2,
      stage: 'Rainfall Context Verification',
      authorityLevel: 'central',
      authorityName: 'India Meteorological Department (IMD)',
      responsibility: 'Check official rainfall warnings and nowcasts directly on mausam.imd.gov.in.',
      url: 'https://mausam.imd.gov.in/',
      verified: true,
    },
    {
      step: 3,
      stage: 'Primary Drain / Road Responsibility',
      authorityLevel: nearHighwayOrRail ? 'institutional' : 'municipal',
      authorityName: nearHighwayOrRail
        ? 'Road-Owning / Railway / Metro / Highway Agency (confirm asset owner)'
        : `Municipal Corporation / Urban Local Body${normalizedState ? ` (${normalizedState})` : ''}`,
      responsibility: nearHighwayOrRail
        ? 'Verify whether the highway/rail/metro agency or municipality maintains the affected culvert or drain.'
        : 'Initial inspection, desilting, drain cover replacement, and complaint acknowledgement for local municipal drains.',
      note: incidentType === 'overflow_network_unconfirmed'
        ? 'Confirm whether the overflow is stormwater runoff or sanitary wastewater (may belong to a separate sewerage board).'
        : 'Do not assume a specific ward officer without checking the current municipal website.',
      verified: false,
    },
    {
      step: 4,
      stage: 'Multi-Ward / Severe Flooding Coordination',
      authorityLevel: 'district',
      authorityName: 'District Disaster Management Authority (DDMA) / District Collector',
      responsibility: 'Inter-department coordination when waterlogging affects multiple wards or emergency access.',
      url: 'https://ndmindia.mha.gov.in/',
      verified: false,
    },
    {
      step: 5,
      stage: 'Unresolved Grievance Escalation',
      authorityLevel: 'state',
      authorityName: 'State Urban Development / State Grievance Portal or CPGRAMS',
      responsibility: 'Escalate with private complaint acknowledgement number if local redressal does not respond.',
      url: 'https://pgportal.gov.in/',
      verified: true,
    },
    {
      step: 6,
      stage: 'Work Order / Desilting Audit Trail',
      authorityLevel: 'central',
      authorityName: 'RTI Online (Central agencies) or State / Municipal PIO',
      responsibility: 'Request copies of ward desilting schedules, work orders, and completion certificates via the applicable RTI authority.',
      url: 'https://rtionline.gov.in/',
      verified: true,
    },
  ];

  return steps;
}

/**
 * Validates a citizen correction request before storing on the server.
 */
export function validateCorrectionPayload(payload) {
  const errors = [];
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { valid: false, errors: ['Correction payload must be a JSON object.'], sanitized: null };
  }

  const recordId = sanitizePlainText(payload.recordId || '', { max: 64, multiline: false }).trim();
  const issueType = sanitizePlainText(payload.issueType || '', { max: 64, multiline: false }).trim();
  const note = sanitizePlainText(payload.note || '', { max: 800, multiline: true }).trim();
  const referenceUrlRaw = typeof payload.referenceUrl === 'string' ? payload.referenceUrl.trim() : '';

  if (!recordId || !/^[A-Z0-9][A-Z0-9_-]{3,63}$/.test(recordId)) {
    errors.push('recordId must match an existing catalog record identifier.');
  }
  if (!CORRECTION_ISSUE_TYPES.includes(issueType)) {
    errors.push(`issueType must be one of: ${CORRECTION_ISSUE_TYPES.join(', ')}.`);
  }
  if (note.length < 15) {
    errors.push('note must be at least 15 characters describing what looks inaccurate or outdated.');
  }
  if (referenceUrlRaw && !isHttpsSafeUrl(referenceUrlRaw)) {
    errors.push('referenceUrl, when provided, must be a valid https:// URL.');
  }

  const piiScan = scanForProhibitedPii(`${note} ${referenceUrlRaw}`);
  if (piiScan.hasPii) {
    errors.push(
      `Personal or sensitive details detected (${piiScan.findings.map((f) => f.label).join(', ')}). Remove them before submitting.`
    );
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized:
      errors.length === 0
        ? {
            recordId,
            issueType,
            note,
            referenceUrl: referenceUrlRaw || null,
          }
        : null,
  };
}

/**
 * Validates maintainer review state transitions and enforces reason & revision checks.
 */
export function validateReviewTransition({ record, action, reason, currentRevision = 0, expectedRevision, now = new Date() }) {
  const errors = [];
  if (!record) errors.push('Target source record not found.');
  if (!REVIEW_ACTIONS.includes(action)) {
    errors.push(`action must be one of: ${REVIEW_ACTIONS.join(', ')}.`);
  }
  const cleanReason = sanitizePlainText(reason || '', { max: 500, multiline: true }).trim();
  if (cleanReason.length < 5) {
    errors.push('reason must be at least 5 characters.');
  }
  if (
    expectedRevision !== undefined &&
    Number(expectedRevision) !== Number(currentRevision)
  ) {
    errors.push(`Revision conflict: expected ${expectedRevision}, current is ${currentRevision}. Refresh and retry.`);
  }

  if (errors.length > 0) {
    return { valid: false, errors, statusCode: errors[0].startsWith('Revision conflict') ? 409 : 400 };
  }

  const todayIso = new Date(now).toISOString().slice(0, 10);
  const nextStatusMap = {
    approve: 'verified',
    correct: 'unverified',
    retire: 'retired',
    reopen: 'unverified',
  };

  return {
    valid: true,
    errors: [],
    statusCode: 200,
    update: {
      verificationStatus: nextStatusMap[action],
      lastVerifiedDate: action === 'approve' ? todayIso : record.lastVerifiedDate,
      revision: Number(currentRevision) + 1,
      maintainerNote: `[${todayIso}] (${action}) ${cleanReason}`,
    },
  };
}

/**
 * Validates evidence metadata before adding a file to the local private session vault.
 */
export function validateEvidenceMetadata({ name = '', mimeType = '', size = 0, existingCount = 0 } = {}) {
  const errors = [];
  const cleanName = sanitizePlainText(name, { max: 180, multiline: false });
  const extMatch = cleanName.toLowerCase().match(/\.[a-z0-9]+$/);
  const ext = extMatch ? extMatch[0] : '';

  if (existingCount >= EVIDENCE_POLICY.maxFiles) {
    errors.push(`Maximum ${EVIDENCE_POLICY.maxFiles} evidence files allowed in one draft.`);
  }
  if (!ext || !EVIDENCE_POLICY.allowedExtensions.includes(ext)) {
    errors.push(`Unsupported file extension. Allowed: ${EVIDENCE_POLICY.allowedExtensions.join(', ')}.`);
  }
  if (!EVIDENCE_POLICY.allowedMimeTypes.includes(mimeType)) {
    errors.push(`Unsupported file type (${mimeType || 'unknown'}). Allowed: JPEG, PNG, WebP, or PDF.`);
  }
  if (!Number.isFinite(size) || size <= 0) {
    errors.push('File appears empty or unreadable.');
  } else if (size > EVIDENCE_POLICY.maxFileBytes) {
    errors.push(`File exceeds the ${Math.round(EVIDENCE_POLICY.maxFileBytes / (1024 * 1024))} MB limit.`);
  }

  return { valid: errors.length === 0, errors, extension: ext, sanitizedName: cleanName };
}

/**
 * Builds an editable, neutral incident accountability summary preserving source provenance
 * and explicitly flagging non-submission status.
 */
export function buildAccountabilitySummary(draft = {}, evidenceItems = [], sourceRecords = []) {
  const incidentLabel = INCIDENT_TYPES.includes(draft.incidentType)
    ? INCIDENT_TYPE_LABELS[draft.incidentType]
    : 'Not selected';
  const stageLabel = ACCOUNTABILITY_STAGE_LABELS[draft.stage] || '1. Resident observation recorded (unverified)';
  const rainLabel = RAINFALL_CONTEXT_LABELS[draft.rainfallContext] || 'Not checked — confirm on official IMD portal';
  const workOrderLabel = WORK_ORDER_STATE_LABELS[draft.workOrderState] || 'No work order or schedule available';

  const lines = [
    'URBAN FLOODING & STORMWATER INCIDENT DRAFT — NOT SUBMITTED TO ANY GOVERNMENT AUTHORITY',
    'Status: Unverified resident observation prepared for personal organisation and review.',
    '',
    '1. INCIDENT CLASSIFICATION & LOCATION (PUBLIC LANDMARK ONLY)',
    `- Issue category: ${incidentLabel}`,
    `- Accountability stage: ${stageLabel}`,
    `- State / UT: ${sanitizePlainText(draft.state || 'Not entered', { max: 80, multiline: false })}`,
    `- City / Local body: ${sanitizePlainText(draft.city || 'Not entered', { max: 80, multiline: false })}`,
    `- Ward / Zone: ${sanitizePlainText(draft.ward || 'Not confirmed', { max: 80, multiline: false })}`,
    `- Nearest public landmark / road: ${sanitizePlainText(draft.landmark || 'Not entered', { max: 160, multiline: false })}`,
    `- Observed date / time: ${sanitizePlainText(draft.observedAt || 'Not entered', { max: 60, multiline: false })}`,
    '',
    '2. RAINFALL & NETWORK CONTEXT',
    `- Rainfall note: ${rainLabel}`,
    `- Network note: ${draft.nearHighwayOrRail ? 'Near highway / rail / metro corridor — verify road-owning agency' : 'Local road / drain (confirm municipal vs sewerage board responsibility)'}`,
    `- Official complaint ref (private note, optional): ${sanitizePlainText(draft.complaintRef || 'None recorded', { max: 80, multiline: false })}`,
    `- Work order / desilting status: ${workOrderLabel}`,
    `- Work order reference (optional): ${sanitizePlainText(draft.workOrderRef || 'Not available', { max: 80, multiline: false })}`,
    '',
    '3. FACTUAL OBSERVATION (NEUTRAL — NO NAMES OR ALLEGATIONS)',
    sanitizePlainText(draft.description || 'Not entered', { max: 1000, multiline: true }),
    '',
    '4. PRIVATE EVIDENCE INVENTORY (NOT UPLOADED BY THIS PLATFORM)',
  ];

  if (evidenceItems.length === 0) {
    lines.push('- No local evidence files attached.');
  } else {
    evidenceItems.forEach((item, index) => {
      const cat = EVIDENCE_CATEGORY_LABELS[item.category] || item.category || 'Evidence item';
      const metaNote = item.metadataStripped ? 'EXIF/GPS stripped locally' : 'Metadata NOT stripped automatically — check before sharing';
      lines.push(`- [${index + 1}] ${item.name} (${cat}, ${metaNote})`);
    });
  }

  lines.push('', '5. OFFICIAL SOURCE CONTEXT & VERIFICATION STATUS');
  if (sourceRecords.length === 0) {
    lines.push('- No jurisdiction-specific source records selected. Confirm official channels before filing.');
  } else {
    sourceRecords.forEach((src) => {
      const status = src.freshness?.effectiveVerificationStatus || src.verificationStatus || 'unverified';
      const staleFlag = src.freshness?.isStale ? ' [STALE — RE-VERIFY]' : '';
      lines.push(
        `- [${src.id}] ${src.title} | Authority: ${src.issuingAuthority} | Status: ${status}${staleFlag} | Last verified: ${src.lastVerifiedDate || 'unknown'} | URL: ${src.url}`
      );
    });
  }

  lines.push(
    '',
    'BOUNDARIES & PRIVACY',
    `- ${PRIVACY_AND_BOUNDARY_NOTICES.nonSubmissionBanner}`,
    `- ${PRIVACY_AND_BOUNDARY_NOTICES.neutralityNotice}`,
    `- ${PRIVACY_AND_BOUNDARY_NOTICES.externalLinkNotice}`
  );

  return lines.join('\n');
}

export const DEFAULT_CHECKLIST_ITEMS = Object.freeze([
  { id: 'safe-distance', group: 'Safety first', label: 'Observe from a safe, dry public location — never enter floodwater or open drains.' },
  { id: 'network-check', group: 'Classification', label: 'Check whether the issue looks like rainwater runoff (stormwater) or wastewater (sewer).' },
  { id: 'imd-check', group: 'Rainfall context', label: 'Check official IMD bulletins on mausam.imd.gov.in if recording rainfall context.' },
  { id: 'agency-confirm', group: 'Authority', label: 'Verify whether the municipal corporation, road agency, rail, or utility owns the drain.' },
  { id: 'privacy-scrub', group: 'Privacy', label: 'Confirm no faces, house numbers, vehicle plates, phone numbers, or IDs appear in notes or photos.' },
  { id: 'save-ack', group: 'Follow-up', label: 'Keep your external portal acknowledgement and work order number privately for escalation.' },
  { id: 'after-evidence', group: 'Resolution', label: 'Treat a closed complaint as resolved only after verifying actual site clearance safely.' },
]);
