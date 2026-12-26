import {
  DEFAULT_MAX_VERIFICATION_AGE_DAYS,
  GOVERNMENT_ORDERS,
  OVERLAP_RULES,
} from './orders.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const SENSITIVE_PATTERNS = [
  { label: 'Aadhaar-like 12-digit ID', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g },
  { label: 'PAN-like ID', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/gi },
  { label: 'Email address', regex: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi },
  { label: 'Phone-like 10-digit number', regex: /\b[6-9]\d{9}\b/g },
  { label: 'Bank/IFSC code', regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi },
];

export function parseIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return null;
  const [y, m, d] = value.trim().split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return dt;
}

export function daysBetween(startIso, endIso) {
  const start = parseIsoDate(startIso);
  const end = parseIsoDate(endIso);
  if (!start || !end) return null;
  return Math.floor((end.getTime() - start.getTime()) / MS_PER_DAY);
}

export function isValidHttpsUrl(url) {
  if (typeof url !== 'string') return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function validateOrderRecord(order) {
  const errors = [];
  if (!order || typeof order !== 'object') {
    return { valid: false, errors: ['Order record must be an object.'] };
  }
  if (!order.id || typeof order.id !== 'string') errors.push('Missing string id.');
  if (!order.orderNumber || typeof order.orderNumber !== 'string') {
    errors.push('Missing orderNumber.');
  }
  if (!order.title || typeof order.title !== 'string') errors.push('Missing title.');
  if (!order.issuingAuthority || typeof order.issuingAuthority !== 'string') {
    errors.push('Missing issuingAuthority.');
  }
  if (!['central', 'state', 'local'].includes(order.jurisdictionLevel)) {
    errors.push('jurisdictionLevel must be central, state, or local.');
  }
  if (!isValidHttpsUrl(order.sourceUrl)) {
    errors.push('sourceUrl must be a valid https:// URL.');
  }
  const pub = parseIsoDate(order.publicationDate);
  const eff = parseIsoDate(order.effectiveDate);
  const ver = parseIsoDate(order.lastVerifiedDate);
  if (!pub) errors.push('Invalid or missing publicationDate (YYYY-MM-DD).');
  if (!eff) errors.push('Invalid or missing effectiveDate (YYYY-MM-DD).');
  if (!ver) errors.push('Invalid or missing lastVerifiedDate (YYYY-MM-DD).');
  if (order.effectiveEndDate != null && !parseIsoDate(order.effectiveEndDate)) {
    errors.push('Invalid effectiveEndDate (YYYY-MM-DD).');
  }
  if (eff && order.effectiveEndDate) {
    const end = parseIsoDate(order.effectiveEndDate);
    if (end && end.getTime() < eff.getTime()) {
      errors.push('effectiveEndDate cannot precede effectiveDate.');
    }
  }
  if (pub && eff && eff.getTime() < pub.getTime() && !order.isRetrospective) {
    errors.push('effectiveDate precedes publicationDate without isRetrospective=true.');
  }
  if (!Array.isArray(order.categories) || order.categories.length === 0) {
    errors.push('Order must include at least one beneficiary category.');
  } else {
    order.categories.forEach((cat, idx) => {
      if (!cat || !cat.id || !cat.label || !cat.sourceRef) {
        errors.push(`Category[${idx}] missing id, label, or exact sourceRef.`);
      }
      if (cat && cat.amount !== null && (typeof cat.amount !== 'number' || Number.isNaN(cat.amount) || cat.amount < 0)) {
        errors.push(`Category[${idx}] amount must be a non-negative number or null.`);
      }
    });
  }
  if (!Array.isArray(order.disasterTypes) || order.disasterTypes.length === 0) {
    errors.push('Order must specify at least one disasterType.');
  }
  if (!order.financialYear || typeof order.financialYear !== 'string') {
    errors.push('Missing financialYear.');
  }

  return { valid: errors.length === 0, errors };
}

export function validateOrderDataset(orders = GOVERNMENT_ORDERS) {
  if (!Array.isArray(orders)) {
    return { valid: false, invalidRecords: [{ id: 'dataset', errors: ['Dataset must be an array.'] }], duplicateIds: [] };
  }
  const seen = new Set();
  const duplicateIds = [];
  const invalidRecords = [];

  for (const order of orders) {
    if (order?.id) {
      if (seen.has(order.id)) duplicateIds.push(order.id);
      seen.add(order.id);
    }
    const result = validateOrderRecord(order);
    if (!result.valid) {
      invalidRecords.push({ id: order?.id || 'unknown', errors: result.errors });
    }
  }

  return {
    valid: invalidRecords.length === 0 && duplicateIds.length === 0,
    invalidRecords,
    duplicateIds,
  };
}

export function getOrderFreshness(order, asOfDate = '2026-12-26') {
  if (!order) return { status: 'unknown', ageDays: null, label: 'Unknown' };
  if (order.sourceAvailability === 'unavailable') {
    return {
      status: 'unavailable',
      ageDays: daysBetween(order.lastVerifiedDate, asOfDate),
      label: 'Live source unavailable',
    };
  }
  const ageDays = daysBetween(order.lastVerifiedDate, asOfDate);
  if (ageDays === null) {
    return { status: 'unknown', ageDays: null, label: 'Verification date missing' };
  }
  if (ageDays < 0) {
    return { status: 'future_date', ageDays, label: 'Check verification date' };
  }
  const maxAge =
    typeof order.maxAgeDays === 'number' && order.maxAgeDays > 0
      ? order.maxAgeDays
      : DEFAULT_MAX_VERIFICATION_AGE_DAYS;
  if (ageDays > maxAge) {
    return {
      status: 'stale',
      ageDays,
      label: `Stale (${ageDays}d since check; limit ${maxAge}d)`,
    };
  }
  return {
    status: 'fresh',
    ageDays,
    label: `Verified ${ageDays}d ago`,
  };
}

export function getEffectiveStatus(order, asOfDate = '2026-12-26') {
  if (!order) return 'unknown';
  if (order.status === 'superseded' || order.supersededById) return 'superseded';

  const asOf = parseIsoDate(asOfDate);
  const eff = parseIsoDate(order.effectiveDate);
  const end = order.effectiveEndDate ? parseIsoDate(order.effectiveEndDate) : null;
  if (!asOf || !eff) return 'unknown';

  if (asOf.getTime() < eff.getTime()) return 'upcoming';
  if (end && asOf.getTime() > end.getTime()) return 'expired_period';
  if (order.isRetrospective) return 'retrospective_active';
  return 'active';
}

export function isOrderEffectiveOn(order, queryDate) {
  const q = parseIsoDate(queryDate);
  const eff = parseIsoDate(order?.effectiveDate);
  if (!q || !eff) return false;
  if (q.getTime() < eff.getTime()) return false;
  if (order.effectiveEndDate) {
    const end = parseIsoDate(order.effectiveEndDate);
    if (!end || q.getTime() > end.getTime()) return false;
  }
  return true;
}

export function buildOrderIndex(orders = GOVERNMENT_ORDERS) {
  const byAuthority = new Map();
  const byDisasterType = new Map();
  const byFinancialYear = new Map();
  const byStateCode = new Map();

  for (const order of orders) {
    byAuthority.set(order.issuingAuthority, [...(byAuthority.get(order.issuingAuthority) || []), order.id]);
    byFinancialYear.set(order.financialYear, [...(byFinancialYear.get(order.financialYear) || []), order.id]);
    byStateCode.set(order.stateCode, [...(byStateCode.get(order.stateCode) || []), order.id]);
    for (const dtype of order.disasterTypes || []) {
      byDisasterType.set(dtype, [...(byDisasterType.get(dtype) || []), order.id]);
    }
  }

  return {
    authorities: [...byAuthority.keys()].sort(),
    disasterTypes: [...byDisasterType.keys()].sort(),
    financialYears: [...byFinancialYear.keys()].sort(),
    stateCodes: [...byStateCode.keys()].sort(),
    byAuthority: Object.fromEntries(byAuthority),
    byDisasterType: Object.fromEntries(byDisasterType),
    byFinancialYear: Object.fromEntries(byFinancialYear),
    byStateCode: Object.fromEntries(byStateCode),
  };
}

export function filterOrders(orders = GOVERNMENT_ORDERS, filters = {}, asOfDate = '2026-12-26') {
  const {
    query = '',
    jurisdictionLevel = 'all',
    stateCode = 'all',
    disasterType = 'all',
    authority = 'all',
    financialYear = 'all',
    effectiveStatus = 'all',
    effectiveOnDate = '',
    onlyFlagged = false,
  } = filters;

  const q = String(query || '').trim().toLowerCase();

  return orders.filter((order) => {
    if (jurisdictionLevel !== 'all' && order.jurisdictionLevel !== jurisdictionLevel) {
      return false;
    }
    if (stateCode !== 'all' && order.stateCode !== stateCode) {
      return false;
    }
    if (disasterType !== 'all' && !(order.disasterTypes || []).includes(disasterType)) {
      return false;
    }
    if (authority !== 'all' && order.issuingAuthority !== authority) {
      return false;
    }
    if (financialYear !== 'all' && order.financialYear !== financialYear) {
      return false;
    }
    if (effectiveStatus !== 'all') {
      const status = getEffectiveStatus(order, asOfDate);
      if (effectiveStatus === 'retrospective' && !order.isRetrospective) return false;
      if (effectiveStatus === 'active' && !['active', 'retrospective_active'].includes(status)) {
        return false;
      }
      if (effectiveStatus === 'superseded' && status !== 'superseded') return false;
      if (effectiveStatus === 'expired_period' && status !== 'expired_period') return false;
    }
    if (effectiveOnDate && !isOrderEffectiveOn(order, effectiveOnDate)) {
      return false;
    }
    if (onlyFlagged && !(order.ambiguityFlags && order.ambiguityFlags.length > 0)) {
      return false;
    }
    if (q) {
      const haystack = [
        order.orderNumber,
        order.title,
        order.shortTitle,
        order.issuingAuthority,
        order.jurisdictionLabel,
        order.financialYear,
        ...(order.categories || []).map((c) => `${c.label} ${c.beneficiaryGroup} ${c.sourceRef}`),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

export function getAmendmentChain(orderId, orders = GOVERNMENT_ORDERS) {
  const byId = new Map(orders.map((o) => [o.id, o]));
  const current = byId.get(orderId);
  if (!current) return { predecessors: [], current: null, successors: [], amendments: [] };

  const predecessors = [];
  let cursor = current.supersedesId ? byId.get(current.supersedesId) : null;
  const visitedPrev = new Set([current.id]);
  while (cursor && !visitedPrev.has(cursor.id)) {
    visitedPrev.add(cursor.id);
    predecessors.unshift(cursor);
    cursor = cursor.supersedesId ? byId.get(cursor.supersedesId) : null;
  }

  const successors = [];
  cursor = current.supersededById ? byId.get(current.supersededById) : null;
  const visitedNext = new Set([current.id]);
  while (cursor && !visitedNext.has(cursor.id)) {
    visitedNext.add(cursor.id);
    successors.push(cursor);
    cursor = cursor.supersededById ? byId.get(cursor.supersededById) : null;
  }

  const amendments = (current.amendedByIds || [])
    .map((id) => byId.get(id))
    .filter(Boolean);

  return { predecessors, current, successors, amendments };
}

export function findOverlappingCategories(order, overlapRules = OVERLAP_RULES) {
  if (!order || !Array.isArray(order.categories)) return [];
  const catIds = new Set(order.categories.map((c) => c.id));
  return overlapRules
    .map((rule) => {
      const matched = rule.categories.filter((id) => catIds.has(id));
      if (matched.length === 0) return null;
      return { ...rule, matchedCategoryIds: matched };
    })
    .filter(Boolean);
}

/**
 * Compares beneficiary category ceilings between two orders WITHOUT mixing or summing
 * nominal rupee amounts across financial years.
 */
export function compareOrdersAcrossFY(baseOrder, revisedOrder) {
  if (!baseOrder || !revisedOrder) {
    return {
      ok: false,
      reason: 'Select two orders to compare.',
      sameFinancialYear: false,
      nominalWarning: null,
      rows: [],
    };
  }
  const sameFinancialYear = baseOrder.financialYear === revisedOrder.financialYear;
  const baseMap = new Map((baseOrder.categories || []).map((c) => [c.id, c]));
  const revMap = new Map((revisedOrder.categories || []).map((c) => [c.id, c]));
  const allIds = [...new Set([...baseMap.keys(), ...revMap.keys()])];

  const rows = allIds.map((id) => {
    const a = baseMap.get(id) || null;
    const b = revMap.get(id) || null;
    const unitMismatch = Boolean(a && b && a.unit !== b.unit);
    const comparableNumeric =
      Boolean(a && b) &&
      !unitMismatch &&
      typeof a.amount === 'number' &&
      typeof b.amount === 'number';

    let nominalChange = null;
    let percentChange = null;
    let changeLabel;
    if (a && !b) changeLabel = 'Removed / not listed in newer order';
    else if (!a && b) changeLabel = 'Added in compared order';
    else if (unitMismatch) changeLabel = 'Unit differs — do not compare directly';
    else if (comparableNumeric) {
      nominalChange = b.amount - a.amount;
      percentChange = a.amount > 0 ? Number((((b.amount - a.amount) / a.amount) * 100).toFixed(1)) : null;
      if (nominalChange === 0) changeLabel = 'Unchanged (nominal)';
      else if (nominalChange > 0) changeLabel = `+₹${nominalChange.toLocaleString('en-IN')} (${percentChange}%) nominal`;
      else changeLabel = `-₹${Math.abs(nominalChange).toLocaleString('en-IN')} (${percentChange}%) nominal`;
    } else {
      changeLabel = 'Verify in official PDF';
    }

    return {
      categoryId: id,
      label: b?.label || a?.label || id,
      unit: unitMismatch ? `${a.unit} vs ${b.unit}` : b?.unit || a?.unit || '',
      base: a
        ? {
            financialYear: baseOrder.financialYear,
            amount: a.amount,
            display: a.amountDisplay,
            sourceRef: a.sourceRef,
          }
        : null,
      revised: b
        ? {
            financialYear: revisedOrder.financialYear,
            amount: b.amount,
            display: b.amountDisplay,
            sourceRef: b.sourceRef,
          }
        : null,
      comparableNumeric,
      nominalChange,
      percentChange,
      changeLabel,
      unitMismatch,
    };
  });

  return {
    ok: true,
    sameFinancialYear,
    mixingBlocked: !sameFinancialYear,
    nominalWarning: sameFinancialYear
      ? 'Both orders share the same financial year label. Verify effective dates and eligibility before comparing.'
      : `Nominal amounts from ${baseOrder.financialYear} and ${revisedOrder.financialYear} are kept in separate columns and NEVER summed or combined, because they reflect different financial years and are not inflation-adjusted.`,
    baseMeta: {
      id: baseOrder.id,
      orderNumber: baseOrder.orderNumber,
      shortTitle: baseOrder.shortTitle,
      financialYear: baseOrder.financialYear,
      effectiveDate: baseOrder.effectiveDate,
      sourceUrl: baseOrder.sourceUrl,
    },
    revisedMeta: {
      id: revisedOrder.id,
      orderNumber: revisedOrder.orderNumber,
      shortTitle: revisedOrder.shortTitle,
      financialYear: revisedOrder.financialYear,
      effectiveDate: revisedOrder.effectiveDate,
      sourceUrl: revisedOrder.sourceUrl,
    },
    rows,
  };
}

export function detectSensitiveData(text) {
  const input = String(text || '');
  const matches = [];
  for (const rule of SENSITIVE_PATTERNS) {
    rule.regex.lastIndex = 0;
    if (rule.regex.test(input)) {
      matches.push(rule.label);
    }
  }
  return matches;
}

export function redactSensitiveNotes(text) {
  let out = String(text || '');
  for (const rule of SENSITIVE_PATTERNS) {
    rule.regex.lastIndex = 0;
    out = out.replace(rule.regex, `[REDACTED:${rule.label}]`);
  }
  return out;
}

export function formatCitation(order, accessedDate = '2026-12-26') {
  if (!order) return '';
  return `${order.issuingAuthority}. "${order.title}" (${order.orderNumber}). Published ${order.publicationDate}; effective ${order.effectiveDate}${order.effectiveEndDate ? ` to ${order.effectiveEndDate}` : ''}. Jurisdiction: ${order.jurisdictionLabel}. Last verified: ${order.lastVerifiedDate}. Accessed ${accessedDate}. Official source: ${order.sourceUrl}`;
}

export function buildCitationJson(orders, accessedDate = '2026-12-26') {
  const payload = {
    exportedAt: accessedDate,
    disclaimer:
      'Reference citations only. Does not guarantee eligibility, sanction, or payment. No personal data included.',
    count: orders.length,
    citations: orders.map((order) => ({
      id: order.id,
      orderNumber: order.orderNumber,
      title: order.title,
      issuingAuthority: order.issuingAuthority,
      jurisdiction: order.jurisdictionLabel,
      jurisdictionLevel: order.jurisdictionLevel,
      financialYear: order.financialYear,
      publicationDate: order.publicationDate,
      effectiveDate: order.effectiveDate,
      effectiveEndDate: order.effectiveEndDate,
      lastVerifiedDate: order.lastVerifiedDate,
      status: order.status,
      isRetrospective: Boolean(order.isRetrospective),
      sourceUrl: order.sourceUrl,
      citationText: formatCitation(order, accessedDate),
    })),
  };
  return JSON.stringify(payload, null, 2);
}

function escapeCsvCell(value) {
  let text = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function buildCitationCsv(orders, accessedDate = '2026-12-26') {
  const headers = [
    'id',
    'order_number',
    'title',
    'issuing_authority',
    'jurisdiction',
    'level',
    'financial_year',
    'publication_date',
    'effective_date',
    'effective_end_date',
    'last_verified_date',
    'status',
    'source_url',
    'accessed_date',
  ];
  const rows = orders.map((o) =>
    [
      o.id,
      o.orderNumber,
      o.title,
      o.issuingAuthority,
      o.jurisdictionLabel,
      o.jurisdictionLevel,
      o.financialYear,
      o.publicationDate,
      o.effectiveDate,
      o.effectiveEndDate || '',
      o.lastVerifiedDate,
      o.status,
      o.sourceUrl,
      accessedDate,
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  return [headers.join(','), ...rows].join('\n');
}

export function buildPlainTextSummary(order, asOfDate = '2026-12-26', language = 'en') {
  if (!order) return '';
  const freshness = getOrderFreshness(order, asOfDate);
  const langEntry = order.localLanguageSummaries?.[language] || order.localLanguageSummaries?.en;
  const lines = [
    'DISASTER COMPENSATION GOVERNMENT ORDER SUMMARY',
    '==============================================',
    `Order: ${order.title}`,
    `Order / Reference: ${order.orderNumber}`,
    `Issuing Authority: ${order.issuingAuthority}`,
    `Jurisdiction: ${order.jurisdictionLabel} (${order.jurisdictionLevel})`,
    `Financial Year: ${order.financialYear} | Period: ${order.effectivePeriodLabel}`,
    `Publication Date: ${order.publicationDate}`,
    `Effective Date: ${order.effectiveDate}${order.effectiveEndDate ? ` to ${order.effectiveEndDate}` : ''}`,
    `Last Verified: ${order.lastVerifiedDate} (${freshness.label})`,
    `Status: ${getEffectiveStatus(order, asOfDate)}`,
    `Official Source URL: ${order.sourceUrl}`,
    '',
    'PLAIN-LANGUAGE SUMMARY',
    langEntry ? `${langEntry.text} [${langEntry.validationStatus}]` : 'Not available',
    '',
    'BENEFICIARY CATEGORIES & ASSISTANCE CEILINGS (WITH SOURCE REF)',
    ...(order.categories || []).map(
      (c) => `- ${c.label}: ${c.amountDisplay} (${c.unit}) [${c.component}] — Ref: ${c.sourceRef}`
    ),
    '',
    'ASSISTANCE COMPONENT DISTINCTION',
    `- Central: ${order.components?.central || 'Confirm in official order'}`,
    `- State: ${order.components?.state || 'Confirm in official order'}`,
    `- Local: ${order.components?.local || 'Confirm in official order'}`,
    '',
    'DISCLAIMER',
    'This summary is for civic information only and never guarantees eligibility, sanction, or payment.',
    'Do not add Aadhaar, bank account numbers, OTPs, PAN, or private medical records to exported summaries.',
    '',
    'CITATION',
    formatCitation(order, asOfDate),
  ];
  return lines.join('\n');
}

export async function retrieveOrdersWithStatus(loaderFn, asOfDate = '2026-12-26') {
  try {
    const records = await loaderFn();
    if (!Array.isArray(records) || records.length === 0) {
      return { state: 'empty', orders: [], error: null, staleCount: 0, unavailableCount: 0 };
    }
    const validation = validateOrderDataset(records);
    if (!validation.valid) {
      return {
        state: 'error',
        orders: [],
        error: `Dataset validation failed (${validation.invalidRecords.length} invalid record(s), ${validation.duplicateIds.length} duplicate ID(s)).`,
        staleCount: 0,
        unavailableCount: 0,
      };
    }
    const staleCount = records.filter((o) => getOrderFreshness(o, asOfDate).status === 'stale').length;
    const unavailableCount = records.filter((o) => getOrderFreshness(o, asOfDate).status === 'unavailable').length;
    return {
      state: 'ready',
      orders: records,
      error: null,
      staleCount,
      unavailableCount,
    };
  } catch (err) {
    return {
      state: 'error',
      orders: [],
      error: err instanceof Error ? err.message : 'Source retrieval failed.',
      staleCount: 0,
      unavailableCount: 0,
    };
  }
}
