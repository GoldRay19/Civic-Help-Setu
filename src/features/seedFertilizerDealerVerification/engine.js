/**
 * @file engine.js
 * @description Pure deterministic logic for source freshness auditing, dealer/portal filtering,
 * authorization & stock disclosure review, package/invoice checks, evidence readiness,
 * multi-state escalation routing, and privacy-safe draft/CSV/Markdown exports (#6449).
 */

import {
  COMPLAINT_CATEGORIES,
  DEFAULT_REFERENCE_DATE,
  FRESHNESS_STATES,
  isIsoDateString,
  isSafeOfficialGovUrl,
  validateSourceRecord,
} from './schema.js';
import {
  CENTRAL_HELPLINES,
  EVIDENCE_CHECKLIST_ITEMS,
  OFFICIAL_SOURCES,
  PACKAGE_INVOICE_CHECKS,
  STATE_OPTIONS,
} from './catalog.js';
import { csvCell } from './privacy.js';

const MS_PER_DAY = 86_400_000;

function parseUtcMidnight(isoDate) {
  return new Date(`${isoDate}T00:00:00Z`).getTime();
}

/**
 * Classifies freshness and availability of an official source record.
 * @param {object} source
 * @param {string} referenceDate YYYY-MM-DD
 * @returns {{ state: string, meta: object, ageDays: number|null, ratio: number|null, warnings: string[] }}
 */
export function classifySourceFreshness(source = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const warnings = [];
  const check = validateSourceRecord(source);

  if (source.reachabilityStatus === 'unavailable') {
    warnings.push(
      source.legacyHostLabel
        ? `Legacy/unavailable link: ${source.legacyHostLabel}`
        : 'Source could not be verified as reachable over HTTPS.',
    );
    return {
      state: 'unavailable',
      meta: FRESHNESS_STATES.unavailable,
      ageDays: isIsoDateString(source.lastVerifiedDate) && isIsoDateString(referenceDate)
        ? Math.floor((parseUtcMidnight(referenceDate) - parseUtcMidnight(source.lastVerifiedDate)) / MS_PER_DAY)
        : null,
      ratio: null,
      warnings,
    };
  }

  if (!check.complete) {
    warnings.push(`Missing provenance fields: ${check.missingFields.join(', ')}.`);
    return {
      state: 'missing_provenance',
      meta: FRESHNESS_STATES.missing_provenance,
      ageDays: null,
      ratio: null,
      warnings,
    };
  }

  const refMs = isIsoDateString(referenceDate)
    ? parseUtcMidnight(referenceDate)
    : parseUtcMidnight(DEFAULT_REFERENCE_DATE);
  const verifiedMs = parseUtcMidnight(source.lastVerifiedDate);
  const ageDays = Math.floor((refMs - verifiedMs) / MS_PER_DAY);
  const cadence = Number(source.reviewCadenceDays) || 90;
  const ratio = ageDays / cadence;

  if (source.layer === 'archived_official') {
    warnings.push('Archived/legacy reference — prefer the current successor official portal.');
    return {
      state: 'archived',
      meta: FRESHNESS_STATES.archived,
      ageDays,
      ratio,
      warnings,
    };
  }

  if (ageDays < 0) {
    warnings.push('Verification date is ahead of the current reference date (clock/date skew).');
    return {
      state: 'review_due_soon',
      meta: FRESHNESS_STATES.review_due_soon,
      ageDays,
      ratio,
      warnings,
    };
  }

  if (ageDays >= cadence) {
    warnings.push(`Last verified ${ageDays} days ago (exceeds ${cadence}-day review cadence).`);
    return {
      state: 'stale',
      meta: FRESHNESS_STATES.stale,
      ageDays,
      ratio,
      warnings,
    };
  }

  if (ratio >= 0.7) {
    warnings.push(`Last verified ${ageDays} of ${cadence} days ago — re-verification due soon.`);
    return {
      state: 'review_due_soon',
      meta: FRESHNESS_STATES.review_due_soon,
      ageDays,
      ratio,
      warnings,
    };
  }

  return {
    state: 'fresh',
    meta: FRESHNESS_STATES.fresh,
    ageDays,
    ratio,
    warnings,
  };
}

/**
 * Summarizes source health counts across the registry.
 */
export function summarizeSourceHealth(sources = [], referenceDate = DEFAULT_REFERENCE_DATE) {
  const counts = {
    total: sources.length,
    fresh: 0,
    review_due_soon: 0,
    stale: 0,
    unavailable: 0,
    archived: 0,
    missing_provenance: 0,
    needsAttention: 0,
  };
  for (const source of sources) {
    const { state } = classifySourceFreshness(source, referenceDate);
    counts[state] = (counts[state] || 0) + 1;
  }
  counts.needsAttention =
    counts.review_due_soon + counts.stale + counts.unavailable + counts.missing_provenance;
  return counts;
}

/**
 * Filters official sources/portals by state, input type, layer, freshness, and query.
 */
export function filterSources(sources = [], filters = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const stateCode = String(filters.stateCode || 'ALL').toUpperCase();
  const inputType = String(filters.inputType || 'all').toLowerCase();
  const freshnessFilter = String(filters.freshness || 'all').toLowerCase();
  const query = String(filters.query || '').trim().toLowerCase();

  return sources
    .map((source) => ({
      ...source,
      freshness: classifySourceFreshness(source, referenceDate),
    }))
    .filter((source) => {
      if (stateCode !== 'ALL') {
        if (stateCode === 'OTHER') {
          if (source.stateCode !== 'OTHER' && source.stateCode !== 'ALL') return false;
        } else if (source.stateCode !== stateCode && source.stateCode !== 'ALL') {
          return false;
        }
      }
      if (inputType === 'seeds' || inputType === 'fertilizers') {
        if (!Array.isArray(source.inputTypes) || !source.inputTypes.includes(inputType)) {
          return false;
        }
      }
      if (freshnessFilter !== 'all' && source.freshness.state !== freshnessFilter) {
        return false;
      }
      if (query) {
        const haystack = [
          source.title,
          source.authority,
          source.jurisdiction,
          source.department,
          source.serviceScope,
          source.url || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
}

/**
 * Evaluates a dealer's stock & price-list disclosure against the reference date.
 */
export function evaluateStockDisclosure(dealer = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const issues = [];
  if (!dealer.stockBoardDisplayed) {
    issues.push('Daily opening stock board is not displayed.');
  } else if (!isIsoDateString(dealer.stockBoardDate)) {
    issues.push('Stock board date is missing or unreadable.');
  } else if (isIsoDateString(referenceDate)) {
    const daysOld = Math.floor(
      (parseUtcMidnight(referenceDate) - parseUtcMidnight(dealer.stockBoardDate)) / MS_PER_DAY,
    );
    if (daysOld > 0) {
      issues.push(`Stock board is dated ${dealer.stockBoardDate} (${daysOld} day${daysOld === 1 ? '' : 's'} old — not today’s opening stock).`);
    } else if (daysOld < 0) {
      issues.push(`Stock board date (${dealer.stockBoardDate}) is ahead of the reference date.`);
    }
  }

  if (!dealer.priceListDisplayed) {
    issues.push('Visible price / MRP list is missing.');
  }

  if (dealer.inputType === 'fertilizers' || dealer.inputType === 'both') {
    if (dealer.eposAvailable === false) {
      issues.push('e-POS device unavailable or denied for subsidized fertilizer sales.');
    }
  }

  if (!dealer.stockBoardDisplayed || !dealer.priceListDisplayed || dealer.eposAvailable === false) {
    return { status: 'non_compliant_signal', label: 'Disclosure gap noted', issues };
  }
  if (issues.length > 0) {
    return { status: 'stale_board', label: 'Board date needs update', issues };
  }
  return { status: 'current_sample', label: 'Board & price list current (sample)', issues: [] };
}

/**
 * Filters synthetic sample dealer fixtures.
 */
export function filterDealers(dealers = [], filters = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const stateCode = String(filters.stateCode || 'ALL').toUpperCase();
  const inputType = String(filters.inputType || 'all').toLowerCase();
  const licenseStatus = String(filters.licenseStatus || 'all').toLowerCase();
  const query = String(filters.query || '').trim().toLowerCase();

  return dealers
    .map((dealer) => ({
      ...dealer,
      stockDisclosure: evaluateStockDisclosure(dealer, referenceDate),
    }))
    .filter((dealer) => {
      if (stateCode !== 'ALL' && stateCode !== 'OTHER' && dealer.stateCode !== stateCode) {
        return false;
      }
      if (inputType === 'seeds' && dealer.inputType === 'fertilizers') return false;
      if (inputType === 'fertilizers' && dealer.inputType === 'seeds') return false;
      if (inputType === 'both' && dealer.inputType !== 'both') return false;
      if (licenseStatus !== 'all' && dealer.licenseStatus !== licenseStatus) return false;
      if (query) {
        const haystack = [
          dealer.displayName,
          dealer.district,
          dealer.licenceRef,
          dealer.stateCode,
          ...(dealer.formsOnDisplay || []),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
}

/**
 * Evaluates user's local self-check of a dealer's displayed authorization.
 * Strictly avoids asserting legal verification.
 */
export function evaluateDealerSelfCheck(answers = {}, items = [], inputType = 'both') {
  const applicable = items.filter(
    (item) => item.inputTypes.includes(inputType) || item.inputTypes.includes('both'),
  );
  let yesCount = 0;
  let noCount = 0;
  let unsureCount = 0;
  const criticalFlags = [];
  const followUps = [];

  for (const item of applicable) {
    const val = answers[item.id] || 'unsure';
    if (val === 'yes') {
      yesCount += 1;
    } else if (val === 'no') {
      noCount += 1;
      if (item.severity === 'critical') criticalFlags.push(item);
      else followUps.push(item);
    } else {
      unsureCount += 1;
      followUps.push(item);
    }
  }

  let status = 'LOOKS_COMPLETE_FOR_CHECK';
  let heading = 'Displayed items checked locally — still confirm on the official portal';
  if (criticalFlags.length > 0) {
    status = 'RED_FLAGS_NOTED';
    heading = `${criticalFlags.length} key red flag${criticalFlags.length === 1 ? '' : 's'} noted — verify before buying or escalate`;
  } else if (unsureCount > 0 || noCount > 0) {
    status = 'NEEDS_OFFICIAL_LOOKUP';
    heading = 'Incomplete observation — verify licence and supply source on the official portal';
  }

  return {
    status,
    heading,
    disclaimer:
      'Local checklist result only. This tool does NOT verify a dealer’s legal licence status against government servers.',
    total: applicable.length,
    yesCount,
    noCount,
    unsureCount,
    criticalFlags,
    followUps,
  };
}

/**
 * Evaluates package, label, stock-board & invoice checks for selected input type.
 */
export function evaluatePackageChecks(inputType = 'fertilizers', checkedIds = []) {
  const checkedSet = new Set(checkedIds);
  const applicable =
    inputType === 'both'
      ? PACKAGE_INVOICE_CHECKS
      : PACKAGE_INVOICE_CHECKS.filter((item) => item.inputType === inputType);

  const passed = applicable.filter((item) => checkedSet.has(item.id));
  const missing = applicable.filter((item) => !checkedSet.has(item.id));
  const missingCritical = missing.filter((item) => item.severity === 'critical');
  const percent = applicable.length ? Math.round((passed.length / applicable.length) * 100) : 0;

  return {
    inputType,
    total: applicable.length,
    passedCount: passed.length,
    percent,
    missing,
    missingCritical,
    items: applicable,
    summary:
      applicable.length === 0
        ? 'No checks apply.'
        : missingCritical.length === 0
        ? 'All critical package/invoice checks marked complete locally.'
        : `${missingCritical.length} critical check${missingCritical.length === 1 ? '' : 's'} still unconfirmed — inspect carefully before purchase or keep proof if already purchased.`,
  };
}

/**
 * Evaluates complaint evidence completeness for a specific complaint category.
 */
export function evaluateEvidenceReadiness(categoryId = 'suspected_adulteration', checkedIds = []) {
  const checkedSet = new Set(checkedIds);
  const category =
    COMPLAINT_CATEGORIES.find((cat) => cat.id === categoryId) || COMPLAINT_CATEGORIES[0];

  const items = EVIDENCE_CHECKLIST_ITEMS.map((item) => ({
    ...item,
    priority: item.criticalFor.includes(category.id)
      ? 'critical'
      : item.recommendedFor.includes(category.id)
      ? 'recommended'
      : 'optional',
    checked: checkedSet.has(item.id),
  }));

  const relevant = items.filter((item) => item.priority !== 'optional');
  const criticalItems = items.filter((item) => item.priority === 'critical');
  const missingCritical = criticalItems.filter((item) => !item.checked);
  const checkedRelevant = relevant.filter((item) => item.checked);
  const completenessPercent = relevant.length
    ? Math.round((checkedRelevant.length / relevant.length) * 100)
    : 0;

  let warning;
  if (category.id === 'suspected_adulteration' && missingCritical.some((i) => i.id === 'intact_packaging')) {
    warning =
      'Preserve the original sealed bag/packet/tag. Do NOT open, mix, alter, or mail a self-collected sample as an official test.';
  } else if (missingCritical.length > 0) {
    warning = `${missingCritical.length} key supporting item${missingCritical.length === 1 ? '' : 's'} not yet gathered. You can still contact the official inspector promptly — do not delay urgent stop-sale requests.`;
  } else {
    warning =
      'Key factual evidence items are checked for local preparation. Only the official authority decides inspection, sampling, or admissibility.';
  }

  return {
    category,
    items,
    totalRelevant: relevant.length,
    checkedRelevantCount: checkedRelevant.length,
    missingCritical,
    completenessPercent,
    readinessLabel:
      missingCritical.length === 0 ? 'Prepared for local filing notes' : 'Missing key supporting proof',
    warning,
  };
}

/**
 * Builds an ordered state-aware official escalation ladder without hard-coding one locality.
 */
export function resolveEscalationRoute({
  stateCode = 'OTHER',
  complaintCategory = 'suspected_adulteration',
  inputType = 'both',
} = {}) {
  const normalizedState = String(stateCode || 'OTHER').toUpperCase();
  const stateMeta =
    STATE_OPTIONS.find((item) => item.code === normalizedState && item.code !== 'ALL') ||
    STATE_OPTIONS.find((item) => item.code === 'OTHER');

  const category =
    COMPLAINT_CATEGORIES.find((cat) => cat.id === complaintCategory) || COMPLAINT_CATEGORIES[0];

  const statePortals =
    stateMeta.code !== 'OTHER'
      ? OFFICIAL_SOURCES.filter(
          (source) => source.stateCode === stateMeta.code && source.layer === 'official_public',
        )
      : [];
  const fallbackPortal = OFFICIAL_SOURCES.find((source) => source.id === 'india-gov-states');
  const primaryPortal = statePortals[0] || fallbackPortal;

  const inspectorRole =
    inputType === 'seeds'
      ? 'Notified Seed Inspector (Seeds Act Sec. 14 / Seeds Control Order Cl. 12–13)'
      : inputType === 'fertilizers'
      ? 'Notified Fertiliser Inspector (FCO 1985 Cl. 28 & Form J)'
      : 'Notified Seed Inspector / Fertiliser Inspector (block/sub-division/district)';

  const labRole =
    inputType === 'seeds'
      ? 'State Seed Testing Laboratory (SSTL) -> Central Seed Laboratory (referee, Sec. 16)'
      : inputType === 'fertilizers'
      ? 'State Fertiliser Quality Control Laboratory (Form K/L) -> CFQC&TI Faridabad (referee)'
      : 'SSTL (seeds) / State FQCL (fertilizers) -> Central referee labs where disputed';

  const steps = [
    {
      step: 1,
      level: 'Advisory & Immediate Guidance',
      authority: 'Kisan Call Centre (1800-180-1551)',
      action:
        'Call 6:00 AM–10:00 PM (all 7 days, 22 languages) to confirm your district agriculture office contact and immediate preservation steps.',
      reference: 'Toll-free: 1800-180-1551',
      url: 'https://www.da.gov.in/',
    },
    {
      step: 2,
      level: 'Block / Tehsil / Sub-Division Inspection',
      authority: inspectorRole,
      action: category.needsSealedEvidence
        ? 'Request an official premises inspection, stop-sale order where warranted, and statutory 3-sample sealing (Form J for fertilizers; Seeds Act Sec. 15 notice for seeds). Do not self-sample.'
        : 'Report denied Form M / e-POS receipts, missing daily stock/price boards, or overpricing with date, shop details, and any displayed licence info.',
      reference: category.statutes.join(' · '),
      url: primaryPortal && isSafeOfficialGovUrl(primaryPortal.url) ? primaryPortal.url : null,
    },
    {
      step: 3,
      level: 'District Licensing & Enforcement Authority',
      authority: `District Agriculture Officer / Licensing Authority (${stateMeta.name})`,
      action:
        'Submit a dated written complaint with copies of supporting proof; request acknowledgement reference and action on licence suspension/cancellation or Essential Commodities Act referral where applicable.',
      reference: stateMeta.department,
      url: primaryPortal && isSafeOfficialGovUrl(primaryPortal.url) ? primaryPortal.url : null,
    },
    {
      step: 4,
      level: 'State Directorate & Official Quality Laboratories',
      authority: `${stateMeta.department} — Quality Control Wing`,
      action: `Escalate unresolved district complaints and track sample testing through ${labRole}. Under FCO Cl. 30, official fertilizer samples are dispatched with Form K within 7 days.`,
      reference:
        statePortals.length > 0
          ? statePortals.map((p) => p.title).join('; ')
          : 'Locate state portal via National Portal of India Directory',
      url: primaryPortal && isSafeOfficialGovUrl(primaryPortal.url) ? primaryPortal.url : null,
    },
    {
      step: 5,
      level: 'National Grievance & Consumer Redressal (Parallel Routes)',
      authority: 'CPGRAMS / National Consumer Helpline (1915) / e-Jagriti',
      action:
        complaintCategory === 'crop_loss_compensation'
          ? 'File or prepare consumer compensation claims on e-Jagriti (with invoice, inspection/lab reports, and crop-loss record). Use NCH 1915 for pre-litigation help.'
          : 'If official department response is delayed, lodge a follow-up grievance on CPGRAMS (pgportal.gov.in). Use NCH 1915 / e-Jagriti for overcharging or monetary damage claims.',
      reference: 'pgportal.gov.in · consumerhelpline.gov.in · e-jagriti.gov.in',
      url:
        complaintCategory === 'crop_loss_compensation'
          ? 'https://e-jagriti.gov.in/'
          : 'https://pgportal.gov.in/',
    },
  ];

  return {
    state: stateMeta,
    category,
    inputType,
    isStateSpecific: statePortals.length > 0,
    statePortals,
    centralHelplines: CENTRAL_HELPLINES,
    steps,
  };
}

/**
 * Generates a plain-text Markdown dossier for a saved local complaint draft.
 */
export function formatDraftMarkdown(draft = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const route = resolveEscalationRoute({
    stateCode: draft.stateCode,
    complaintCategory: draft.categoryId,
    inputType: draft.inputType,
  });
  const priceLine =
    draft.listedPrice !== '' && draft.chargedPrice !== ''
      ? `MRP/Listed: INR ${draft.listedPrice} | Charged: INR ${draft.chargedPrice}`
      : draft.chargedPrice !== ''
      ? `Charged: INR ${draft.chargedPrice}`
      : 'Not recorded';

  return [
    '# Local Complaint Preparation Draft (NOT SUBMITTED)',
    '',
    '> **Important:** Generated locally in Civic Help Setu for personal preparation only.',
    '> This document has **not** been sent to any government office, inspector, or portal.',
    '',
    `- **Prepared Date (Reference):** ${referenceDate}`,
    `- **State / UT:** ${route.state.name}`,
    `- **District:** ${draft.district || 'Not specified'}`,
    `- **Input Category:** ${draft.inputType}`,
    `- **Issue Category:** ${route.category.label}`,
    `- **Product / Grade / Variety:** ${draft.productName || 'Not specified'}`,
    `- **Outlet Label (local note):** ${draft.shopLabel || 'Not specified'}`,
    `- **Licence Ref (masked):** ${draft.licenceRefMasked || 'Not recorded'}`,
    `- **Batch / Lot / Tag (masked):** ${draft.batchOrLotMasked || 'Not recorded'}`,
    `- **Acknowledgement Ref (masked):** ${draft.acknowledgementRefMasked || 'Pending filing'}`,
    `- **Incident Date:** ${draft.incidentDate || 'Not specified'}`,
    `- **Receipt / Form M / e-POS Given?:** ${draft.receiptGiven || 'unknown'}`,
    `- **Pricing Note:** ${priceLine}`,
    `- **Sensitive Data Redacted?:** ${draft.redactionApplied ? 'Yes (redaction applied)' : 'No patterns detected'}`,
    '',
    '## Factual Summary',
    draft.summary || 'No summary entered.',
    '',
    '## Relevant Statutory References',
    ...route.category.statutes.map((statute) => `- ${statute}`),
    '',
    '## Official Escalation Route',
    ...route.steps.map(
      (step) =>
        `${step.step}. **${step.level} — ${step.authority}:** ${step.action}${step.url ? ` (${step.url})` : ''}`,
    ),
    '',
    '## Safety Reminder',
    '- Preserve sealed packaging and original bills. Do not alter or self-sample suspected adulterated goods.',
    '- Confirm current district office addresses, portals, and timelines before submission.',
  ].join('\n');
}

/**
 * Generates a formula-safe CSV of official sources and freshness audit metadata.
 */
export function formatSourcesCsv(sources = [], referenceDate = DEFAULT_REFERENCE_DATE) {
  const header = [
    'ID',
    'Title',
    'Authority',
    'Jurisdiction',
    'Department',
    'Input Types',
    'URL',
    'Layer',
    'Last Verified Date',
    'Review Cadence (Days)',
    'Freshness Status',
    'Verification Note',
  ]
    .map(csvCell)
    .join(',');

  const rows = sources.map((source) => {
    const freshness = classifySourceFreshness(source, referenceDate);
    return [
      source.id,
      source.title,
      source.authority,
      source.jurisdiction,
      source.department,
      (source.inputTypes || []).join('; '),
      source.url || source.legacyHostLabel || 'Unavailable',
      source.layer,
      source.lastVerifiedDate,
      source.reviewCadenceDays,
      freshness.state,
      source.verificationNote,
    ]
      .map(csvCell)
      .join(',');
  });

  return [header, ...rows].join('\n');
}
