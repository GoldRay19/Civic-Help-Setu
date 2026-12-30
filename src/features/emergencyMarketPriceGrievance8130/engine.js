/**
 * @file engine.js
 * @description Pure deterministic logic for Issue #8130:
 * - Timestamp formatting & freshness classification
 * - Directory filtering (strictly keeping verified official records separate
 *   from resident-reported local price notes)
 * - Unverified resident-reported observation builder (isPublicView: false)
 * - Price & availability grievance routing
 * - Redacted local grievance & correction draft builders
 * - CWE-1236-safe public catalog CSV exporter
 */

import {
  AVAILABILITY_OBSERVATION_STATUSES,
  DEFAULT_REFERENCE_TIMESTAMP,
  FRESHNESS_THRESHOLDS_DAYS,
  RECORD_CATEGORIES,
  SCHEMA_VERSION,
  SOURCE_CLASSES,
  VERIFICATION_STATUSES,
  isValidIsoDate,
  isValidIsoTimestamp,
  normalizeStateCode,
  validateGrievanceDraftInput,
  validateReportedObservationInput,
} from './schema.js';
import {
  detectAccusationLanguage,
  escapeCsvCell,
  redactFreeText,
  safeOfficialUrl,
  toPublicDirectoryRecord,
} from './privacy.js';
import { OFFICIAL_DIRECTORY_RECORDS } from './sources.js';

const MS_PER_DAY = 86400000;
const IST_OFFSET_MS = 330 * 60 * 1000;

/**
 * Formats an ISO date or timestamp into a readable IST string with explicit timezone label.
 */
export function formatTimestampIst(value) {
  if (!value) return 'Not pinned';
  if (isValidIsoDate(value)) {
    return `${value} (date only, IST)`;
  }
  if (!isValidIsoTimestamp(value)) return 'Invalid timestamp';
  const ms = Date.parse(value);
  const istDate = new Date(ms + IST_OFFSET_MS);
  const iso = istDate.toISOString();
  return `${iso.slice(0, 10)} ${iso.slice(11, 16)} IST`;
}

/**
 * Evaluates source freshness relative to `referenceTimestamp`.
 */
export function evaluateRecordFreshness(record, referenceTimestamp = DEFAULT_REFERENCE_TIMESTAMP) {
  if (!record || typeof record !== 'object') {
    return { status: 'missing', label: 'Timestamp missing', ageDays: null, needsReview: true };
  }
  if (record.verificationStatus === VERIFICATION_STATUSES.UNAVAILABLE) {
    return {
      status: 'unavailable',
      label: 'No live central link verified',
      ageDays: null,
      needsReview: true,
    };
  }
  if (!record.lastCheckedAt || !isValidIsoTimestamp(record.lastCheckedAt)) {
    return {
      status: 'missing',
      label: 'Check timestamp missing',
      ageDays: null,
      needsReview: true,
    };
  }

  const refMs = isValidIsoTimestamp(referenceTimestamp)
    ? Date.parse(isValidIsoDate(referenceTimestamp) ? `${referenceTimestamp}T23:59:59+05:30` : referenceTimestamp)
    : Date.parse(DEFAULT_REFERENCE_TIMESTAMP);
  const checkedMs = Date.parse(
    isValidIsoDate(record.lastCheckedAt)
      ? `${record.lastCheckedAt}T00:00:00+05:30`
      : record.lastCheckedAt
  );

  if (!Number.isFinite(refMs) || !Number.isFinite(checkedMs)) {
    return { status: 'missing', label: 'Unparseable timestamp', ageDays: null, needsReview: true };
  }

  const ageDays = Math.floor((refMs - checkedMs) / MS_PER_DAY);
  if (ageDays < 0) {
    return {
      status: 'future_dated',
      label: 'Timestamp is in the future — re-verify',
      ageDays,
      needsReview: true,
    };
  }

  const thresholds = FRESHNESS_THRESHOLDS_DAYS[record.category] || { aging: 45, stale: 90 };
  if (ageDays > thresholds.stale) {
    return {
      status: 'stale',
      label: `Review overdue (${ageDays}d since check)`,
      ageDays,
      needsReview: true,
    };
  }
  if (ageDays > thresholds.aging) {
    return {
      status: 'aging',
      label: `Re-check soon (${ageDays}d since check)`,
      ageDays,
      needsReview: false,
    };
  }
  return {
    status: 'fresh',
    label: ageDays === 0 ? 'Checked today' : `Checked ${ageDays}d ago`,
    ageDays,
    needsReview: false,
  };
}

/**
 * Filters ONLY verified official catalog records (never mixes resident-reported notes).
 * Returns enriched records with freshness metadata and safe URL enforcement.
 */
export function filterOfficialDirectory(
  records = OFFICIAL_DIRECTORY_RECORDS,
  {
    stateCode = 'ALL',
    categories = null,
    searchQuery = '',
    referenceTimestamp = DEFAULT_REFERENCE_TIMESTAMP,
  } = {}
) {
  const normalizedState = normalizeStateCode(stateCode);
  const query = typeof searchQuery === 'string' ? searchQuery.trim().toLowerCase() : '';
  const allowedCategories =
    Array.isArray(categories) && categories.length > 0 ? new Set(categories) : null;

  const filtered = (Array.isArray(records) ? records : [])
    .filter((record) => record?.sourceClass === SOURCE_CLASSES.OFFICIAL_VERIFIED)
    .filter((record) => !allowedCategories || allowedCategories.has(record.category))
    .filter((record) => {
      if (normalizedState === 'ALL') return true;
      if (record.jurisdiction === 'ALL') return true;
      if (normalizedState === 'OTHER') return record.jurisdiction === 'OTHER';
      return record.jurisdiction === normalizedState;
    })
    .filter((record) => {
      if (!query) return true;
      const haystack = [
        record.title,
        record.issuingAuthority,
        record.sourceLabel,
        record.summary,
        record.jurisdiction,
        record.conflictOrGapNote,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    })
    .map((record) => {
      const safeUrl = record.sourceUrl ? safeOfficialUrl(record.sourceUrl) : null;
      const freshness = evaluateRecordFreshness(record, referenceTimestamp);
      return {
        ...record,
        sourceUrl: safeUrl,
        freshness,
        urlRejected: Boolean(record.sourceUrl && !safeUrl),
      };
    });

  // For states lacking a verified standalone Legal Metrology URL, surface the honest gap entry.
  const includesLm = !allowedCategories || allowedCategories.has(RECORD_CATEGORIES.LEGAL_METROLOGY);
  if (
    includesLm &&
    normalizedState !== 'ALL' &&
    normalizedState !== 'OTHER' &&
    !filtered.some(
      (r) =>
        r.category === RECORD_CATEGORIES.LEGAL_METROLOGY && r.jurisdiction === normalizedState
    )
  ) {
    const gapRecord = records.find((r) => r.id === 'state-lm-gap-unverified');
    if (gapRecord) {
      filtered.push({
        ...gapRecord,
        sourceUrl: null,
        freshness: evaluateRecordFreshness(gapRecord, referenceTimestamp),
        urlRejected: false,
      });
    }
  }

  // Sort: jurisdiction-specific records first within category, then alphabetical title.
  return filtered.sort((a, b) => {
    const aLocal = a.jurisdiction !== 'ALL' ? 0 : 1;
    const bLocal = b.jurisdiction !== 'ALL' ? 0 : 1;
    if (aLocal !== bLocal) return aLocal - bLocal;
    return a.title.localeCompare(b.title);
  });
}

/**
 * Builds a strictly local, unverified resident-reported observation record.
 * Never enters the official directory or public export (`isPublicView: false`).
 */
export function buildReportedObservationRecord(input, existingCount = 0) {
  const validation = validateReportedObservationInput(input);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors, record: null, accusationCheck: null };
  }

  const { normalized } = validation;
  const safeItemName = redactFreeText(normalized.itemName, { max: 80, multiline: false });
  const safeUnitLabel = redactFreeText(normalized.unitLabel, { max: 40, multiline: false });
  const safeArea = redactFreeText(normalized.generalArea, { max: 120, multiline: false });
  const safeNotes = redactFreeText(normalized.notes, { max: 400, multiline: true });

  const combinedText = [normalized.itemName, normalized.generalArea, normalized.notes].join(' ');
  const accusationCheck = detectAccusationLanguage(combinedText);

  const availabilityMeta = AVAILABILITY_OBSERVATION_STATUSES.find(
    (item) => item.id === normalized.availabilityStatus
  );

  let priceDeltaNote = '';
  if (normalized.observedPriceInr !== null && normalized.printedMrpInr !== null) {
    const delta = Math.round((normalized.observedPriceInr - normalized.printedMrpInr) * 100) / 100;
    if (delta > 0) {
      priceDeltaNote = `Observed price is ₹${delta.toFixed(2)} above the printed MRP entered (unverified local note).`;
    } else if (delta === 0) {
      priceDeltaNote = 'Observed price equals the printed MRP entered.';
    } else {
      priceDeltaNote = `Observed price is ₹${Math.abs(delta).toFixed(2)} below the printed MRP entered.`;
    }
  }

  const record = Object.freeze({
    id: `local-obs-${existingCount + 1}-${normalized.observedAt.slice(0, 10)}`,
    schemaVersion: SCHEMA_VERSION,
    sourceClass: SOURCE_CLASSES.RESIDENT_REPORTED_UNVERIFIED,
    isPublicView: false,
    isUserSubmitted: true,
    publishedToDirectory: false,
    verificationLabel: 'Unverified resident note (local draft only — not published)',
    stateCode: normalized.stateCode,
    itemGroup: normalized.itemGroup,
    itemName: safeItemName,
    unitLabel: safeUnitLabel,
    observedPriceInr: normalized.observedPriceInr,
    printedMrpInr: normalized.printedMrpInr,
    priceDeltaNote,
    observedAt: normalized.observedAt,
    observedAtDisplay: formatTimestampIst(normalized.observedAt),
    generalArea: safeArea,
    availabilityStatus: normalized.availabilityStatus,
    availabilityLabel: availabilityMeta ? availabilityMeta.label : 'Unconfirmed',
    notes: safeNotes,
    hasAccusationRisk: accusationCheck.hasAccusationRisk,
  });

  return { ok: true, errors: [], record, accusationCheck };
}

/**
 * Deterministic routing engine recommending official complaint & authority channels
 * for each grievance category.
 */
export function resolveGrievanceRoute(issueType, stateCode = 'ALL', records = OFFICIAL_DIRECTORY_RECORDS) {
  const normalizedState = normalizeStateCode(stateCode);
  const byId = new Map(records.map((r) => [r.id, r]));

  const stateLm =
    normalizedState !== 'ALL' && normalizedState !== 'OTHER'
      ? records.find(
          (r) =>
            r.category === RECORD_CATEGORIES.LEGAL_METROLOGY &&
            r.jurisdiction === normalizedState
        ) || byId.get('state-lm-gap-unverified')
      : byId.get('nat-emaap-portal');

  const statePds =
    normalizedState !== 'ALL' && normalizedState !== 'OTHER'
      ? records.find(
          (r) =>
            r.category === RECORD_CATEGORIES.AUTHORIZED_DISTRIBUTION &&
            r.jurisdiction === normalizedState
        ) || byId.get('nat-nfsa-pds-network')
      : byId.get('nat-nfsa-pds-network');

  const routes = {
    mrp_overcharge: {
      headline: 'Packaged goods charged above printed MRP',
      primarySummary:
        'Start with the National Consumer Helpline (1915) and file a Legal Metrology packaged-goods grievance with your state controller or via e-Maap.',
      channels: [
        byId.get('nat-nch-consumer-helpline'),
        stateLm,
        byId.get('nat-lm-doca'),
        byId.get('nat-ejagriti-consumer-commission'),
      ],
      caution:
        'Verify whether the item is a pre-packaged commodity bearing a mandatory MRP declaration and check printed GST/inclusive-tax wording before filing.',
    },
    short_weight: {
      headline: 'Short weight, broken seal, or unverified weighing scale',
      primarySummary:
        'Report measurement discrepancies to the State Legal Metrology Inspector or via e-Maap / National Consumer Helpline (1915).',
      channels: [
        stateLm,
        byId.get('nat-lm-doca'),
        byId.get('nat-emaap-portal'),
        byId.get('nat-nch-consumer-helpline'),
      ],
      caution:
        'Avoid confrontation at the shop. Note the date, item, claimed weight vs. observed weight, and general locality neutrally.',
    },
    essential_price_spike: {
      headline: 'Essential commodity price spike or suspected hoarding',
      primarySummary:
        'First compare with official daily retail averages (PMD / fcainfoweb.nic.in) and mandi trends (AGMARKNET), then report concerns through NCH (1915), State Civil Supplies, or CPGRAMS.',
      channels: [
        byId.get('nat-doca-price-monitoring'),
        byId.get('nat-agmarknet-mandi-prices'),
        byId.get('nat-nch-consumer-helpline'),
        statePds,
        byId.get('nat-essential-commodities-act'),
      ],
      caution:
        'Retail prices can fluctuate legitimately with transport disruption. Do not publish unverified hoarding accusations; submit facts for official inspection.',
    },
    fps_ration_shortage: {
      headline: 'Fair Price Shop (ration) closure, denial, or entitlement mismatch',
      primarySummary:
        'Use your State Food & Civil Supplies grievance portal or NFSA/ONORC channels first, escalating unresolved administrative issues to CPGRAMS.',
      channels: [
        statePds,
        byId.get('nat-nfsa-pds-network'),
        byId.get('nat-impds-onorc'),
        byId.get('nat-cpgrams-grievance'),
      ],
      caution:
        'Keep ration card numbers and Aadhaar/e-KYC details off public pages; share them only inside official government portals.',
    },
    medicine_overcharge: {
      headline: 'Medicine or medical device price ceiling concern (DPCO)',
      primarySummary:
        'Scheduled medicine pricing falls under NPPA Pharma Jan Samadhan (separate from general grocery Legal Metrology channels).',
      channels: [
        byId.get('nat-nppa-medicine-ceilings'),
        byId.get('nat-nch-consumer-helpline'),
        byId.get('nat-ejagriti-consumer-commission'),
      ],
      caution:
        'Keep batch number, MRP, and pharmacy receipt privately for official filing only.',
    },
    market_closure_inquiry: {
      headline: 'Emergency market closure or alternate supply point verification',
      primarySummary:
        'Check official NDMA SACHET alerts and central/state civil supplies portals; live ward-level closure orders must be confirmed with the District Collector or Municipal Corporation.',
      channels: [
        byId.get('nat-sachet-disaster-alerts'),
        byId.get('dist-local-closure-orders-gap'),
        statePds,
        byId.get('coop-nccf-network'),
        byId.get('coop-kendriya-bhandar'),
      ],
      caution:
        'This navigator never promises real-time stock or opening hours at any outlet.',
    },
    formal_commission_claim: {
      headline: 'Unresolved refund or unfair trade practice (formal legal claim)',
      primarySummary:
        'If pre-litigation resolution via NCH (1915) does not resolve the dispute, formal claims are filed before District, State, or National Consumer Commissions on e-Jagriti.',
      channels: [
        byId.get('nat-nch-consumer-helpline'),
        byId.get('nat-ejagriti-consumer-commission'),
        byId.get('nat-cpgrams-grievance'),
      ],
      caution:
        'Civic Help Setu is an information directory only and does not offer legal representation or predict commission outcomes.',
    },
  };

  const selected = routes[issueType] || routes.mrp_overcharge;
  return {
    ...selected,
    channels: selected.channels.filter(Boolean).map((ch) => ({
      ...ch,
      sourceUrl: ch.sourceUrl ? safeOfficialUrl(ch.sourceUrl) : null,
    })),
  };
}

/**
 * Generates a private, PII-redacted grievance preparation note (`isPublicView: false`).
 * Never transmitted automatically and never added to public directory.
 */
export function buildGrievanceDraft(input, stateRecords = OFFICIAL_DIRECTORY_RECORDS) {
  const validation = validateGrievanceDraftInput(input);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors, draftText: '', isPublicView: false, accusationCheck: null };
  }

  const { normalized } = validation;
  const route = resolveGrievanceRoute(normalized.issueType, normalized.stateCode, stateRecords);
  const safeLocality = redactFreeText(normalized.generalLocality, { max: 140, multiline: false });
  const safeSummary = redactFreeText(normalized.factualSummary, { max: 1000, multiline: true });
  const accusationCheck = detectAccusationLanguage(
    `${normalized.generalLocality} ${normalized.factualSummary}`
  );

  const lines = [
    'LOCAL PRIVATE GRIEVANCE PREPARATION DRAFT (NOT SUBMITTED & NOT PUBLISHED)',
    `Category: ${route.headline}`,
    `State / UT code: ${normalized.stateCode}`,
    `Observed incident date: ${normalized.incidentDate}`,
    `General locality (redacted): ${safeLocality}`,
    `Bill / receipt kept privately: ${normalized.receiptAvailable ? 'Yes' : 'No / not yet'}`,
    `Product / scale photo kept privately: ${normalized.photoEvidenceAvailable ? 'Yes' : 'No / not yet'}`,
    '',
    'Factual summary (auto-redacted for personal identifiers):',
    safeSummary,
    '',
    'Recommended official channels to submit directly:',
    ...route.channels.map(
      (ch) =>
        `- ${ch.title} | Authority: ${ch.issuingAuthority} | Link: ${ch.sourceUrl || 'Confirm locally (no central HTTPS URL)'}`
    ),
    '',
    'Important: Review facts neutrally before submitting on an official government portal.',
  ];

  if (accusationCheck.hasAccusationRisk) {
    lines.push(
      `[REVIEW WARNING] Flagged accusatory wording (${accusationCheck.flaggedTerms.join(', ')}). ${accusationCheck.guidance}`
    );
  }

  return {
    ok: true,
    errors: [],
    isPublicView: false,
    accusationCheck,
    route,
    draftText: lines.join('\n'),
  };
}

/**
 * Generates a private, redacted draft for reporting an outdated or broken official source link.
 */
export function buildCorrectionDraft(input = {}) {
  const sourceId = redactFreeText(input.sourceId || '', { max: 100, multiline: false });
  const issueType = redactFreeText(input.issueType || '', { max: 60, multiline: false });
  const observedDate = typeof input.observedDate === 'string' ? input.observedDate.trim() : '';
  const safeDetail = redactFreeText(input.detail || '', { max: 600, multiline: true });
  const rawSuggestedUrl =
    typeof input.suggestedOfficialUrl === 'string' ? input.suggestedOfficialUrl.trim() : '';

  const errors = [];
  if (!sourceId) errors.push('Select the directory entry to flag.');
  if (!issueType) errors.push('Select the correction issue type.');
  if (observedDate && !isValidIsoDate(observedDate)) {
    errors.push('Observed date must be YYYY-MM-DD.');
  }
  if (!safeDetail || safeDetail.length < 10) {
    errors.push('Describe what changed (at least 10 characters, without personal data).');
  }
  if (rawSuggestedUrl && !safeOfficialUrl(rawSuggestedUrl)) {
    errors.push(
      'Suggested URL must be HTTPS on an official allowlisted domain; leave blank if you want maintainers to verify a new domain.'
    );
  }

  if (errors.length > 0) {
    return { ok: false, errors, draftText: '', isPublicView: false };
  }

  const lines = [
    '### Official Source Correction Draft — Emergency Market & Price Grievance Navigator (#8130)',
    `- Directory Entry ID: ${sourceId}`,
    `- Issue Type: ${issueType}`,
    `- Observed Date: ${observedDate || 'Not specified'}`,
    `- Suggested Allowlisted Official URL: ${rawSuggestedUrl ? safeOfficialUrl(rawSuggestedUrl) : 'None provided'}`,
    '',
    'Redacted note:',
    safeDetail,
    '',
    '> Privacy note: Personal identifiers stripped locally. Not transmitted automatically.',
  ];

  return {
    ok: true,
    errors: [],
    isPublicView: false,
    draftText: lines.join('\n'),
  };
}

/**
 * Exports ONLY verified official catalog records to CSV with CWE-1236 neutralization.
 * Resident-reported observations and private drafts are structurally excluded.
 */
export function buildPublicDirectoryCsv(records = OFFICIAL_DIRECTORY_RECORDS) {
  const header = [
    'id',
    'category',
    'source_class',
    'title',
    'issuing_authority',
    'authority_level',
    'jurisdiction',
    'source_label',
    'source_url',
    'published_at',
    'last_checked_at',
    'verification_status',
    'summary',
    'stock_disclaimer',
  ];

  const publicRows = (Array.isArray(records) ? records : [])
    .map(toPublicDirectoryRecord)
    .filter(Boolean);

  const lines = [
    header.map(escapeCsvCell).join(','),
    ...publicRows.map((row) =>
      [
        row.id,
        row.category,
        row.sourceClass,
        row.title,
        row.issuingAuthority,
        row.authorityLevel,
        row.jurisdiction,
        row.sourceLabel,
        row.sourceUrl || '',
        row.publishedAt || '',
        row.lastCheckedAt || '',
        row.verificationStatus,
        row.summary,
        row.stockDisclaimer,
      ]
        .map(escapeCsvCell)
        .join(',')
    ),
  ];

  return {
    csv: lines.join('\n'),
    rowCount: publicRows.length,
    excludedCount: (Array.isArray(records) ? records.length : 0) - publicRows.length,
  };
}
