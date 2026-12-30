/**
 * @file navigatorEngine.js
 * @description Pure domain logic for Issue #8034: freshness evaluation, utility
 * jurisdiction lookup, provider ambiguity detection, emergency-vs-billing
 * separation, printable offline card generation, safe CSV export, and redacted
 * correction-report drafts.
 */

import {
  IMMEDIATE_SAFETY_STEPS,
  PROHIBITED_SCOPE_NOTICE,
  SOURCE_CATALOG,
} from './catalog.js';
import {
  escapeCsvCell,
  redactGasLeakText,
  safeDialableTelHref,
  safeOfficialUrl,
  toPublicSourceExportRow,
} from './privacy.js';
import {
  CATALOG_VERSION,
  FRESHNESS_THRESHOLDS_DAYS,
  GAS_TYPES,
  JURISDICTION_OPTIONS,
  SITUATION_TYPES,
  isValidCorrectionCategory,
  isValidIsoDate,
  validateLookupInput,
} from './schema.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Returns today's date in YYYY-MM-DD (UTC) for deterministic freshness math.
 */
export function getTodayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Computes freshness status for a catalog source relative to a reference date.
 * @param {Record<string, any>} record
 * @param {string} [referenceDate]
 * @returns {{ level: 'fresh'|'aging'|'stale'|'outdated'|'unavailable', ageDays: number | null, label: string, needsRecheck: boolean }}
 */
export function evaluateSourceFreshness(record, referenceDate = getTodayIsoDate()) {
  if (!record || record.verificationStatus === 'unavailable' || !record.sourceUrl) {
    return {
      level: 'unavailable',
      ageDays: null,
      label: 'Source unavailable',
      needsRecheck: true,
    };
  }

  if (record.verificationStatus === 'outdated') {
    const ageDays =
      isValidIsoDate(record.lastVerifiedDate) && isValidIsoDate(referenceDate)
        ? Math.max(
            0,
            Math.floor(
              (Date.parse(`${referenceDate}T00:00:00Z`) -
                Date.parse(`${record.lastVerifiedDate}T00:00:00Z`)) /
                MS_PER_DAY
            )
          )
        : null;
    return {
      level: 'outdated',
      ageDays,
      label: 'Outdated / misattributed warning',
      needsRecheck: true,
    };
  }

  if (!isValidIsoDate(record.lastVerifiedDate) || !isValidIsoDate(referenceDate)) {
    return {
      level: 'stale',
      ageDays: null,
      label: 'Unverified date — recheck',
      needsRecheck: true,
    };
  }

  const refMs = Date.parse(`${referenceDate}T00:00:00Z`);
  const verMs = Date.parse(`${record.lastVerifiedDate}T00:00:00Z`);
  const ageDays = Math.max(0, Math.floor((refMs - verMs) / MS_PER_DAY));
  const thresholds =
    FRESHNESS_THRESHOLDS_DAYS[record.category] || FRESHNESS_THRESHOLDS_DAYS.cgd_utility;

  if (ageDays > thresholds.outdated) {
    return {
      level: 'outdated',
      ageDays,
      label: `Outdated (${ageDays}d since check)`,
      needsRecheck: true,
    };
  }

  if (ageDays > thresholds.stale || record.verificationStatus === 'stale') {
    return {
      level: 'stale',
      ageDays,
      label: `Stale (${ageDays}d since check) — recheck`,
      needsRecheck: true,
    };
  }

  if (ageDays > thresholds.aging) {
    return {
      level: 'aging',
      ageDays,
      label: `Aging (${ageDays}d since check)`,
      needsRecheck: true,
    };
  }

  return {
    level: 'fresh',
    ageDays,
    label: `Checked ${ageDays === 0 ? 'today' : `${ageDays}d ago`}`,
    needsRecheck: false,
  };
}

function enrichRecord(record, referenceDate) {
  const safeUrl = record.sourceUrl ? safeOfficialUrl(record.sourceUrl) : '';
  const secondaryUrl = record.secondaryOfficialUrl
    ? safeOfficialUrl(record.secondaryOfficialUrl)
    : '';
  const freshness = evaluateSourceFreshness(record, referenceDate);
  const telHref = safeDialableTelHref(record);

  return {
    ...record,
    safeSourceUrl: safeUrl,
    safeSecondaryUrl: secondaryUrl,
    telHref,
    freshness,
  };
}

function matchesSearch(record, query) {
  if (!query) return true;
  const needle = query.toLowerCase();
  const haystack = [
    record.title,
    record.authority,
    record.jurisdiction,
    record.number,
    record.alternateNumber,
    record.numberNote,
    record.conflictOrGapNote,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return haystack.includes(needle);
}

/**
 * Resolves official emergency/utility/billing channels, provider ambiguity
 * warnings, and stale/outdated/unavailable alerts for the given user inputs.
 * @param {unknown} rawInput
 * @param {string} [referenceDate]
 * @param {ReadonlyArray<Record<string, any>>} [catalogOverride]
 */
export function resolveGasLeakGuidance(
  rawInput,
  referenceDate = getTodayIsoDate(),
  catalogOverride = SOURCE_CATALOG
) {
  const validation = validateLookupInput(rawInput);
  const input = validation.normalized;
  const effectiveDate = isValidIsoDate(referenceDate) ? referenceDate : getTodayIsoDate();

  const sourceList = Array.isArray(catalogOverride) ? catalogOverride : SOURCE_CATALOG;
  const enriched = sourceList.map((item) => enrichRecord(item, effectiveDate));

  const situationMeta =
    SITUATION_TYPES.find((s) => s.id === input.situation) || SITUATION_TYPES[0];
  const gasMeta = GAS_TYPES.find((g) => g.id === input.gasType) || GAS_TYPES[4];
  const jurisdictionMeta =
    JURISDICTION_OPTIONS.find((j) => j.id === input.jurisdictionId) || JURISDICTION_OPTIONS[6];

  const isBillingMode = situationMeta.urgency === 'billing';
  const isEmergencyMode = situationMeta.urgency === 'emergency';
  const isFollowupMode = situationMeta.urgency === 'followup';

  const ambiguityReasons = [];
  if (input.gasType === 'unknown') {
    ambiguityReasons.push('Gas supply type is unknown (LPG cylinder vs piped PNG).');
  }
  if (input.jurisdictionId === 'ambiguous_border') {
    ambiguityReasons.push('Address is in a border, overlapping, or unsure utility area.');
  }
  if (input.jurisdictionId === 'multi_state_atgl' && input.gasType !== 'lpg_cylinder') {
    ambiguityReasons.push(
      'Multi-state CGD provider (Adani Total Gas) uses area-specific numbers — verify your exact district on PNGRB or your bill.'
    );
  }
  if (
    (input.gasType === 'png_cgd' || input.gasType === 'excavation_outdoor') &&
    input.jurisdictionId === 'other_india'
  ) {
    ambiguityReasons.push(
      'No single CGD utility is selected for your district — look up the authorized operator on PNGRB rather than guessing.'
    );
  }
  if (input.gasType === 'excavation_outdoor') {
    ambiguityReasons.push(
      'Outdoor excavation strikes may affect an underground CGD pipeline owned by a local operator whose markings vary by street.'
    );
  }
  const isAmbiguousProvider = ambiguityReasons.length > 0 && !isBillingMode;

  let activePool;
  if (isBillingMode) {
    activePool = enriched.filter(
      (r) =>
        (r.channelRole === 'billing' || r.channelRole === 'followup') &&
        r.verificationStatus !== 'outdated' &&
        r.verificationStatus !== 'unavailable'
    );
  } else if (isFollowupMode) {
    activePool = enriched.filter(
      (r) =>
        r.channelRole === 'followup' ||
        r.id === 'src-erss-112' ||
        r.id === 'src-pngrb-directory' ||
        r.id === 'src-nch-1915'
    );
  } else {
    // Active emergency mode: strictly EXCLUDE billing-only queues (e.g. 1915 / CPGRAMS)
    activePool = enriched.filter((r) => {
      if (r.channelRole === 'billing' || r.channelRole === 'warning') return false;
      if (r.verificationStatus === 'outdated' || r.verificationStatus === 'unavailable') {
        return false;
      }
      if (r.id === 'src-erss-112') return true;
      if (r.id === 'src-lpg-1906') {
        return input.gasType === 'lpg_cylinder' || input.gasType === 'unknown';
      }
      if (r.id === 'src-pngrb-directory') {
        return (
          input.gasType === 'png_cgd' ||
          input.gasType === 'excavation_outdoor' ||
          input.gasType === 'unknown'
        );
      }
      if (r.id === 'src-cbud-excavation') {
        return input.gasType === 'excavation_outdoor' || input.situation === 'suspected_outdoor_pipe';
      }
      if (r.id === 'src-ndma-chemical') {
        return input.gasType === 'industrial_chemical';
      }
      if (r.id === 'src-dgfscdhg-safety') {
        return input.gasType === 'industrial_chemical' || input.gasType === 'unknown';
      }
      if (r.category === 'cgd_utility' && r.jurisdictionId) {
        if (input.gasType === 'lpg_cylinder' || input.gasType === 'industrial_chemical') {
          return false;
        }
        return r.jurisdictionId === input.jurisdictionId;
      }
      return false;
    });
  }

  const primaryChannels = activePool.filter((r) => matchesSearch(r, input.searchQuery));

  const warningPool = enriched.filter((r) => {
    const isFlagged =
      r.freshness.level === 'stale' ||
      r.freshness.level === 'outdated' ||
      r.freshness.level === 'unavailable' ||
      r.channelRole === 'warning';
    if (!isFlagged) return false;
    if (input.includeOutdated) return true;
    if (
      r.id === 'src-unavailable-local-control' &&
      (input.jurisdictionId === 'other_india' || input.jurisdictionId === 'ambiguous_border')
    ) {
      return true;
    }
    if (r.id === 'src-outdated-ggl-thirdparty' && input.jurisdictionId === 'gujarat_ggl') {
      return true;
    }
    return false;
  });
  const warningChannels = warningPool.filter((r) => matchesSearch(r, input.searchQuery));

  const staleCount = enriched.filter((r) => r.freshness.level === 'stale').length;
  const outdatedCount = enriched.filter((r) => r.freshness.level === 'outdated').length;
  const unavailableCount = enriched.filter((r) => r.freshness.level === 'unavailable').length;

  return {
    catalogVersion: CATALOG_VERSION,
    referenceDate: effectiveDate,
    validation,
    input,
    situationMeta,
    gasMeta,
    jurisdictionMeta,
    isBillingMode,
    isEmergencyMode,
    isFollowupMode,
    isAmbiguousProvider,
    ambiguityReasons,
    primaryChannels,
    warningChannels,
    allSources: enriched,
    healthSummary: {
      total: enriched.length,
      fresh: enriched.filter((r) => r.freshness.level === 'fresh').length,
      aging: enriched.filter((r) => r.freshness.level === 'aging').length,
      stale: staleCount,
      outdated: outdatedCount,
      unavailable: unavailableCount,
      hasFreshnessAlert: staleCount > 0 || outdatedCount > 0 || unavailableCount > 0,
    },
    alwaysEmergencyContacts: {
      erss112: enriched.find((r) => r.id === 'src-erss-112') || null,
      lpg1906: enriched.find((r) => r.id === 'src-lpg-1906') || null,
    },
  };
}

/**
 * Builds a compact, low-bandwidth, personal-data-free plain-text offline emergency card.
 * @param {ReturnType<typeof resolveGasLeakGuidance>} resolved
 */
export function buildPrintableCardText(resolved) {
  const lines = [
    '================================================================',
    'CIVIC HELP SETU — SUSPECTED GAS LEAK EMERGENCY CARD (OFFLINE)',
    `Catalog version: ${resolved.catalogVersion} | Date: ${resolved.referenceDate}`,
    'Independent informational navigator — NOT an emergency dispatch service.',
    '================================================================',
    '',
    'IMMEDIATE NON-TECHNICAL SAFETY STEPS:',
    ...IMMEDIATE_SAFETY_STEPS.map((s, idx) => `  ${idx + 1}. ${s.text}`),
    '',
    'KEY NATIONAL EMERGENCY NUMBERS (CALL FROM SAFE OPEN AREA):',
    '  - 112 : ERSS Unified Emergency Dispatch (Fire, Police, Ambulance) — https://112.gov.in/',
    '  - 1906: LPG Emergency Helpline (Indane, HP Gas, Bharat Gas ONLY) — https://www.pmuy.gov.in/',
    '',
    'ROUTINE BILLING / SERVICE COMPLAINTS (NOT FOR EMERGENCIES):',
    '  - 1915: National Consumer Helpline — https://consumerhelpline.gov.in/',
    '  - CPGRAMS: https://pgportal.gov.in/',
    '',
    `SELECTED PROFILE: ${resolved.gasMeta.label} | ${resolved.jurisdictionMeta.label}`,
    `SITUATION: ${resolved.situationMeta.label}`,
    '',
    'MATCHED OFFICIAL CHANNELS:',
  ];

  if (resolved.primaryChannels.length === 0) {
    lines.push('  (No specific utility matched. Call 112 or check https://www.pngrb.gov.in/)');
  } else {
    resolved.primaryChannels.forEach((ch) => {
      const phone = ch.telHref ? `Phone: ${ch.number}` : 'Phone: Check official portal';
      lines.push(
        `  - ${ch.title} | ${phone} | Jurisdiction: ${ch.jurisdiction} | Verified: ${ch.lastVerifiedDate || 'Unavailable'} | URL: ${ch.safeSourceUrl || 'Unavailable'}`
      );
    });
  }

  lines.push(
    '',
    'WARNING: Always cross-check regional utility numbers on your printed bill or https://www.pngrb.gov.in/.',
    'Do NOT rely on unverified third-party helpline lists.',
    '',
    PROHIBITED_SCOPE_NOTICE,
    'Personal data included: NONE.',
    '================================================================'
  );

  return lines.join('\n');
}

/**
 * Exports the public catalog snapshot safely as formula-neutralized CSV (CWE-1236).
 * @param {ReadonlyArray<Record<string, any>>} records
 */
export function buildPublicCatalogCsv(records = SOURCE_CATALOG) {
  const headers = [
    'id',
    'title',
    'authority',
    'jurisdiction',
    'sourceUrl',
    'lastVerifiedDate',
    'verificationStatus',
  ];
  const rows = [headers.map((h) => escapeCsvCell(h)).join(',')];
  for (const record of records) {
    const safeRow = toPublicSourceExportRow(record);
    if (!safeRow) continue;
    rows.push(headers.map((h) => escapeCsvCell(safeRow[h])).join(','));
  }
  return rows.join('\n');
}

/**
 * Validates and redacts a client-side correction-report draft. Never transmits data.
 * @param {{ sourceId?: string, category?: string, observedDate?: string, officialUrl?: string, description?: string }} raw
 */
export function buildCorrectionDraft(raw = {}) {
  const errors = {};
  const sourceId = typeof raw.sourceId === 'string' ? raw.sourceId.trim() : '';
  const matchedSource = SOURCE_CATALOG.find((s) => s.id === sourceId);
  if (!matchedSource) {
    errors.sourceId = 'Select a valid catalog source entry.';
  }

  const category = typeof raw.category === 'string' ? raw.category.trim() : '';
  if (!isValidCorrectionCategory(category)) {
    errors.category = 'Select a valid correction category.';
  }

  const observedDate = typeof raw.observedDate === 'string' ? raw.observedDate.trim() : '';
  if (observedDate && !isValidIsoDate(observedDate)) {
    errors.observedDate = 'Use YYYY-MM-DD calendar format or leave blank.';
  }

  const rawUrl = typeof raw.officialUrl === 'string' ? raw.officialUrl.trim() : '';
  let verifiedUrl = '';
  if (rawUrl) {
    verifiedUrl = safeOfficialUrl(rawUrl);
    if (!verifiedUrl) {
      errors.officialUrl =
        'Only credential-free HTTPS URLs on allowlisted official government or utility domains are accepted.';
    }
  }

  const descriptionCheck = redactGasLeakText(raw.description || '', { max: 800 });
  if (descriptionCheck.sanitized.length < 10) {
    errors.description = 'Enter a short factual update (at least 10 characters, no personal data).';
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors, draft: null };
  }

  return {
    ok: true,
    errors: {},
    draft: {
      isPublicView: false,
      issueNumber: 8034,
      sourceId: matchedSource.id,
      sourceTitle: matchedSource.title,
      category,
      observedDate: observedDate || 'Not specified',
      officialUrl: verifiedUrl || 'None supplied',
      redactedDescription: descriptionCheck.sanitized,
      redactedCount: descriptionCheck.redactedCount,
      note: 'Client-side draft only (never transmitted). Review carefully before sharing in a repository issue.',
    },
  };
}
