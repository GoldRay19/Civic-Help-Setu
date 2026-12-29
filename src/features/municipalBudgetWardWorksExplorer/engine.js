/**
 * Deterministic freshness evaluation, jurisdiction routing, local register logic,
 * non-transmitted correction draft builder, and safe export helpers (#6951).
 */

import {
  BUDGET_HEADS,
  CATALOG_METADATA,
  DOCUMENT_CHECKLIST_ITEMS,
  OFFICIAL_SOURCES,
  STATE_PROFILES,
  WORK_CATEGORIES,
} from './catalog.js';
import {
  escapeCsvCell,
  redactSensitiveText,
  safeHttpsUrl,
  scanSensitiveText,
  validateMaskedWorkRef,
} from './privacy.js';
import {
  CORRECTION_ISSUE_TYPES,
  DEFAULT_REFERENCE_DATE,
  FRESHNESS_THRESHOLDS_DAYS,
  LOCAL_BODY_TYPES,
  TRACKING_STATUSES,
  isIsoDate,
} from './schema.js';

const MS_PER_DAY = 86_400_000;

/**
 * Evaluates freshness and transparent data-status flags for a source entry.
 * @param {Record<string, any>} source
 * @param {string} [referenceDate]
 * @returns {{ flag: string, label: string, ageDays: number | null, cautionMessage: string }}
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source || typeof source !== 'object') {
    return {
      flag: 'incomplete',
      label: 'Incomplete',
      ageDays: null,
      cautionMessage: 'Source metadata is missing; verify directly at the local body office.',
    };
  }

  const refDate = isIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;
  const ageDays = source.lastVerifiedDate && isIsoDate(source.lastVerifiedDate)
    ? Math.max(
        0,
        Math.round(
          (new Date(`${refDate}T00:00:00Z`).getTime()
            - new Date(`${source.lastVerifiedDate}T00:00:00Z`).getTime())
            / MS_PER_DAY,
        ),
      )
    : null;

  if (source.portalState === 'conflicting') {
    return {
      flag: 'conflicting',
      label: 'Conflicting',
      ageDays,
      cautionMessage:
        'Conflicting amounts or statuses reported across portals. Cross-check tender awards, revised estimates, and local ledgers before citing a single figure.',
    };
  }
  if (source.portalState === 'unavailable') {
    return {
      flag: 'unavailable',
      label: 'Unavailable',
      ageDays,
      cautionMessage:
        'Portal feed is intermittently unreachable. Use the physical office or RTI fallback channel listed on this card.',
    };
  }
  if (source.portalState === 'incomplete' || ageDays === null) {
    return {
      flag: 'incomplete',
      label: 'Incomplete',
      ageDays: null,
      cautionMessage:
        'Last-verified date is missing or pending review. Treat this link as unverified until confirmed on the official domain.',
    };
  }
  if (ageDays > FRESHNESS_THRESHOLDS_DAYS.AGING_MAX) {
    return {
      flag: 'stale',
      label: 'Stale (>180 days)',
      ageDays,
      cautionMessage: `Last verified ${ageDays} days ago. Re-check current financial year circulars and portal status directly before relying on it.`,
    };
  }
  if (ageDays > FRESHNESS_THRESHOLDS_DAYS.VERIFIED_MAX) {
    return {
      flag: 'aging',
      label: 'Aging (91–180 days)',
      ageDays,
      cautionMessage: `Last verified ${ageDays} days ago. Check for recent budget revisions or new tender rules.`,
    };
  }
  return {
    flag: 'verified',
    label: 'Verified (≤90 days)',
    ageDays,
    cautionMessage: '',
  };
}

/**
 * Decorates a source record with validated HTTPS URL and freshness metadata.
 * @param {Record<string, any>} source
 * @param {string} [referenceDate]
 */
export function enrichSource(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  return {
    ...source,
    validatedUrl: safeHttpsUrl(source.sourceUrl),
    freshness: evaluateSourceFreshness(source, referenceDate),
  };
}

/**
 * Builds a jurisdiction-aware routing plan across central, state, district, and local-body tiers.
 */
export function buildRoutingPlan({
  stateCode = 'MH',
  localBodyType = 'municipal_corporation',
  budgetHeadId = 'capex_capital',
  categoryId = 'roads_footpaths',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const state = STATE_PROFILES.find((item) => item.code === stateCode) || STATE_PROFILES[0];
  const bodyType = LOCAL_BODY_TYPES.find((item) => item.id === localBodyType) || LOCAL_BODY_TYPES[0];
  const budgetHead = BUDGET_HEADS.find((item) => item.id === budgetHeadId) || BUDGET_HEADS[0];
  const category = WORK_CATEGORIES.find((item) => item.id === categoryId) || WORK_CATEGORIES[0];

  const isCantonment = bodyType.id === 'cantonment_board';
  const isRuralInterface = bodyType.id === 'district_panchayat_interface';

  const primarySourceIds = new Set([
    'src-central-mohua',
    'src-central-fincom',
    'src-central-cag',
    'src-central-gem',
    ...state.sourceIds,
  ]);

  if (isCantonment) {
    primarySourceIds.add('src-central-cantt');
    primarySourceIds.add('src-central-eprocure');
    primarySourceIds.add('src-central-rti');
  } else if (isRuralInterface) {
    primarySourceIds.add('src-central-egramswaraj');
    primarySourceIds.add('src-central-cpgrams');
  } else if (budgetHead.id === 'fc_tied_grant') {
    primarySourceIds.add('src-central-eprocure');
    primarySourceIds.add('src-central-cpgrams');
  }

  const sources = OFFICIAL_SOURCES
    .filter((src) => primarySourceIds.has(src.id))
    .map((src) => enrichSource(src, referenceDate));

  const cautionSources = sources.filter((src) =>
    ['aging', 'stale', 'incomplete', 'conflicting', 'unavailable'].includes(src.freshness.flag),
  );

  const authorityChain = [
    {
      tier: 'central',
      label: 'Central Framework & Grants',
      authority: isCantonment
        ? 'Ministry of Defence / Directorate General Defence Estates (DGDE)'
        : isRuralInterface
          ? 'Ministry of Panchayati Raj (eGramSwaraj) & Finance Commission'
          : 'Ministry of Housing and Urban Affairs (MoHUA), Finance Commission & CAG',
      role: isCantonment
        ? 'Sets Cantonments Act, 2006 rules, central grants, and central RTI coverage.'
        : 'Sets national mission rules, tied Finance Commission grants, and constitutional audit oversight.',
    },
    {
      tier: 'state',
      label: 'State / UT Municipal Oversight & Audit',
      authority: isCantonment
        ? 'Principal Director, Defence Estates (Command level) — bypasses state urban department'
        : `${state.stateAuthority} | Audit: ${state.auditAuthority}`,
      role: isCantonment
        ? 'Oversees Cantonment budgets and approvals directly under MoD.'
        : 'Issues municipal financial codes, e-procurement portals, state grants, and Local Fund Audit.',
    },
    {
      tier: 'district',
      label: 'District Coordination & Planning',
      authority: isRuralInterface
        ? 'Zilla Parishad / District Planning Committee & Block Development Officer (BDO)'
        : state.districtAuthority,
      role: 'Coordinates District Planning Committee funds, inter-agency disputes, and public grievance days.',
    },
    {
      tier: 'local_body',
      label: 'Local Body / Ward Execution',
      authority: bodyType.label,
      role: isRuralInterface
        ? 'Gram Panchayat prepares GPDP works and records expenditure on eGramSwaraj.'
        : 'Approves ward budget lines, issues sanctions/tenders/work orders, maintains Measurement Books, and clears bills.',
    },
  ];

  const cautions = [];
  if (isCantonment) {
    cautions.push(
      'Cantonment Boards are governed by the Ministry of Defence (Cantonments Act, 2006) — state urban department portals and state municipal RTI rules usually do not apply here.',
    );
  }
  if (isRuralInterface) {
    cautions.push(
      'Peri-urban or rural areas outside notified municipal limits follow Panchayati Raj budgets (eGramSwaraj / GPDP) rather than municipal ward accounts.',
    );
  }
  if (cautionSources.length > 0) {
    cautions.push(
      `Transparent data notice: ${cautionSources.length} linked source(s) carry freshness or data-status flags (${cautionSources
        .map((src) => `${src.id}: ${src.freshness.label}`)
        .join(', ')}). Cross-check directly with the official office.`,
    );
  }

  return {
    state,
    bodyType,
    budgetHead,
    category,
    authorityChain,
    sources,
    cautions,
    cautionSources,
    referenceDate,
    ruleVersion: CATALOG_METADATA.ruleVersion,
  };
}

/**
 * Filters the official sources directory by governance tier, state, data flag, and search text.
 */
export function filterSources({
  tier = 'all',
  stateCode = 'all',
  flag = 'all',
  query = '',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const normalizedQuery = typeof query === 'string' ? query.trim().toLowerCase() : '';
  return OFFICIAL_SOURCES
    .map((src) => enrichSource(src, referenceDate))
    .filter((src) => {
      if (tier !== 'all' && src.tier !== tier) return false;
      if (
        stateCode !== 'all'
        && !src.stateCodes.includes('ALL')
        && !src.stateCodes.includes(stateCode)
      ) {
        return false;
      }
      if (flag !== 'all' && src.freshness.flag !== flag) return false;
      if (normalizedQuery) {
        const haystack = [
          src.title,
          src.authority,
          src.geography,
          src.ruleVersion,
          src.id,
          src.verificationNote,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(normalizedQuery)) return false;
      }
      return true;
    });
}

/**
 * Returns checklist items applicable to the selected work category.
 */
export function getChecklistForCategory(categoryId = 'roads_footpaths') {
  return DOCUMENT_CHECKLIST_ITEMS.filter(
    (item) => item.requiredForAll || item.categories.includes(categoryId),
  );
}

/**
 * Parses an optional non-negative numeric amount in INR.
 * @param {unknown} rawValue
 * @returns {{ valid: boolean, value: number | null, error: string }}
 */
function parseOptionalInr(rawValue, label) {
  if (rawValue === '' || rawValue === null || rawValue === undefined) {
    return { valid: true, value: null, error: '' };
  }
  const cleaned = String(rawValue).replace(/[,₹\s]/g, '').trim();
  if (!cleaned) return { valid: true, value: null, error: '' };
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100_000_000_000) {
    return { valid: false, value: null, error: `${label} must be a valid non-negative INR amount.` };
  }
  return { valid: true, value: Math.round(parsed), error: '' };
}

/**
 * Validates and sanitizes a user-entered local tracking record.
 * Never marks entries as officially confirmed.
 */
export function validateAndBuildEntry(draft = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const errors = [];
  const warnings = [];

  const refCheck = validateMaskedWorkRef(draft.maskedRef);
  if (!refCheck.valid) errors.push(refCheck.reason);

  const state = STATE_PROFILES.find((item) => item.code === draft.stateCode);
  if (!state) errors.push('Select a valid State or Union Territory.');

  const bodyType = LOCAL_BODY_TYPES.find((item) => item.id === draft.localBodyType);
  if (!bodyType) errors.push('Select a valid local-body tier.');

  const budgetHead = BUDGET_HEADS.find((item) => item.id === draft.budgetHeadId);
  if (!budgetHead) errors.push('Select a valid budget head.');

  const category = WORK_CATEGORIES.find((item) => item.id === draft.categoryId);
  if (!category) errors.push('Select a valid work category.');

  const status = TRACKING_STATUSES.includes(draft.status) ? draft.status : null;
  if (!status) errors.push('Select a valid tracking status.');

  const fy = typeof draft.financialYear === 'string' && /^FY\s?\d{4}-\d{2}$/i.test(draft.financialYear.trim())
    ? draft.financialYear.trim().toUpperCase().replace(/^FY(\d)/, 'FY $1')
    : 'FY 2026-27';

  const sanctioned = parseOptionalInr(draft.sanctionedAmountInr, 'Sanctioned amount');
  const spend = parseOptionalInr(draft.reportedSpendInr, 'Reported spend');
  if (!sanctioned.valid) errors.push(sanctioned.error);
  if (!spend.valid) errors.push(spend.error);

  if (
    sanctioned.value !== null
    && spend.value !== null
    && spend.value > sanctioned.value
    && status !== 'disputed_or_conflicting'
  ) {
    warnings.push(
      'Reported spend exceeds sanctioned amount. Verify whether a revision order or GST variation exists, or switch status to "Disputed / Conflicting Records".',
    );
  }

  const rawNotes = typeof draft.notes === 'string' ? draft.notes.trim() : '';
  if (rawNotes.length > 600) {
    errors.push('Keep factual notes concise (600 characters or fewer).');
  }
  const { redacted, redactionCount, findings } = redactSensitiveText(rawNotes);
  if (redactionCount > 0) {
    warnings.push(
      `Privacy guard redacted ${redactionCount} sensitive item(s) (${findings.join(', ')}) before saving locally.`,
    );
  }

  if (errors.length > 0) {
    return { ok: false, entry: null, errors, warnings };
  }

  const recordedDate = isIsoDate(draft.recordedDate)
    ? draft.recordedDate
    : (isIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE);

  const entry = {
    id: `local-${refCheck.normalized.replace(/[^A-Z0-9]/g, '').slice(0, 10).toLowerCase()}-${Date.now().toString(36)}`,
    provenance: 'user_entered',
    officiallyConfirmed: false,
    maskedRef: refCheck.normalized,
    stateCode: state.code,
    localBodyType: bodyType.id,
    budgetHeadId: budgetHead.id,
    comparabilityScope: budgetHead.comparabilityScope,
    categoryId: category.id,
    financialYear: fy,
    status,
    sanctionedAmountInr: sanctioned.value,
    reportedSpendInr: spend.value,
    recordedDate,
    notes: redacted,
  };

  return { ok: true, entry, errors: [], warnings };
}

/**
 * Summarizes tracked entries while keeping non-comparable budget scopes separated.
 * Never sums CapEx, OpEx, tied grants, and maintenance rate contracts into one misleading total.
 */
export function summarizeEntries(entries = []) {
  const safeList = Array.isArray(entries) ? entries : [];
  const byScope = {};
  let userEnteredCount = 0;
  let sampleCount = 0;
  let disputedCount = 0;

  for (const entry of safeList) {
    if (entry.provenance === 'illustrative_sample') sampleCount += 1;
    else userEnteredCount += 1;
    if (entry.status === 'disputed_or_conflicting' || entry.status === 'incomplete_or_delayed') {
      disputedCount += 1;
    }

    const scopeKey = entry.comparabilityScope || 'unspecified';
    if (!byScope[scopeKey]) {
      byScope[scopeKey] = {
        scope: scopeKey,
        count: 0,
        sanctionedTotalInr: 0,
        reportedSpendTotalInr: 0,
        missingSpendCount: 0,
      };
    }
    byScope[scopeKey].count += 1;
    if (typeof entry.sanctionedAmountInr === 'number') {
      byScope[scopeKey].sanctionedTotalInr += entry.sanctionedAmountInr;
    }
    if (typeof entry.reportedSpendInr === 'number') {
      byScope[scopeKey].reportedSpendTotalInr += entry.reportedSpendInr;
    } else {
      byScope[scopeKey].missingSpendCount += 1;
    }
  }

  const scopeBuckets = Object.values(byScope);
  return {
    totalCount: safeList.length,
    userEnteredCount,
    sampleCount,
    disputedCount,
    mixedScopes: scopeBuckets.length > 1,
    scopeBuckets,
  };
}

/**
 * Builds a non-transmitted, PII-redacted source correction report draft for maintainers.
 */
export function buildCorrectionDraft({
  sourceId = '',
  issueType = 'outdated_url',
  replacementUrl = '',
  description = '',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const errors = [];
  const warnings = [];

  const source = OFFICIAL_SOURCES.find((item) => item.id === sourceId);
  if (!source) errors.push('Choose a valid source record from the catalog.');

  const issue = CORRECTION_ISSUE_TYPES.find((item) => item.id === issueType);
  if (!issue) errors.push('Choose a valid issue type.');

  let validatedReplacementUrl = null;
  if (replacementUrl && String(replacementUrl).trim()) {
    validatedReplacementUrl = safeHttpsUrl(replacementUrl);
    if (!validatedReplacementUrl) {
      errors.push('Replacement URL must be an allowlisted https:// government domain (.gov.in / .nic.in).');
    }
  }

  const rawDescription = typeof description === 'string' ? description.trim() : '';
  if (rawDescription.length < 10) {
    errors.push('Provide at least 10 characters describing the issue factually.');
  }
  if (rawDescription.length > 500) {
    errors.push('Keep the correction description under 500 characters.');
  }

  const scan = scanSensitiveText(rawDescription);
  const { redacted, redactionCount } = redactSensitiveText(rawDescription);
  if (scan.hasSensitiveData) {
    warnings.push(
      `Redacted ${redactionCount} sensitive item(s) (${scan.findings.join(', ')}) from the correction draft.`,
    );
  }

  if (errors.length > 0) {
    return { ok: false, draft: null, errors, warnings };
  }

  return {
    ok: true,
    errors: [],
    warnings,
    draft: {
      issueRef: CATALOG_METADATA.issueRef,
      ruleVersion: CATALOG_METADATA.ruleVersion,
      preparedDate: isIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE,
      transmitted: false,
      sourceId: source.id,
      authority: source.authority,
      issueType: issue.id,
      replacementUrl: validatedReplacementUrl,
      description: redacted,
      maintainerAction: 'Review manually and submit as a GitHub issue referencing #6951.',
    },
  };
}

/**
 * Exports entries as safe formatted JSON (never claims official confirmation).
 */
export function exportEntriesAsJson(entries = []) {
  return JSON.stringify(
    {
      tool: 'Municipal Budget, Ward Works and Expenditure Tracking Explorer',
      issueRef: CATALOG_METADATA.issueRef,
      ruleVersion: CATALOG_METADATA.ruleVersion,
      disclaimer: CATALOG_METADATA.disclaimerTitle,
      entries: Array.isArray(entries) ? entries : [],
    },
    null,
    2,
  );
}

/**
 * Exports entries as CWE-1236-safe CSV.
 */
export function exportEntriesAsCsv(entries = []) {
  const headers = [
    'id',
    'provenance',
    'officiallyConfirmed',
    'maskedRef',
    'stateCode',
    'localBodyType',
    'budgetHeadId',
    'comparabilityScope',
    'categoryId',
    'financialYear',
    'status',
    'sanctionedAmountInr',
    'reportedSpendInr',
    'recordedDate',
    'notes',
  ];
  const rows = (Array.isArray(entries) ? entries : []).map((entry) =>
    headers.map((key) => escapeCsvCell(entry[key])).join(','),
  );
  return [headers.join(','), ...rows].join('\n');
}

/**
 * Exports entries as a concise plain-text summary suitable for RTI prep or offline printing.
 */
export function exportEntriesAsText(entries = []) {
  const list = Array.isArray(entries) ? entries : [];
  if (list.length === 0) {
    return 'No tracked ward-work notes saved yet.';
  }
  const lines = [
    `Municipal Budget & Ward Works Explorer (${CATALOG_METADATA.issueRef}) — Rule Version ${CATALOG_METADATA.ruleVersion}`,
    'NOTICE: Information/navigation aid only. User-entered notes and illustrative samples are NOT officially confirmed.',
    '',
  ];
  for (const entry of list) {
    lines.push(
      `- [${entry.provenance}] ${entry.maskedRef} | ${entry.stateCode} (${entry.localBodyType}) | ${entry.financialYear} | ${entry.budgetHeadId} | ${entry.status}`,
    );
    lines.push(
      `  Sanctioned: ${entry.sanctionedAmountInr === null ? 'Not recorded' : `INR ${entry.sanctionedAmountInr.toLocaleString('en-IN')}`} | Reported spend: ${entry.reportedSpendInr === null ? 'Not recorded' : `INR ${entry.reportedSpendInr.toLocaleString('en-IN')}`}`,
    );
    if (entry.notes) {
      lines.push(`  Notes: ${entry.notes}`);
    }
  }
  return lines.join('\n');
}
