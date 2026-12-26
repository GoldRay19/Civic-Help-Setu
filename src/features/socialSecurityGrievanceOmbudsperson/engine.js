import {
  AUTHORITIES,
  CATALOG_METADATA,
  CHRONOLOGY_CHECKLIST_ITEMS,
  OFFICIAL_HOST_ALLOWLIST,
  PRIVATE_BENEFICIARY_FIELDS,
  PUBLISHED_ORDERS,
  SCHEME_TRANSITIONS,
  SOURCE_REGISTRY,
} from './data.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const AADHAAR_RE = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g;
const PAN_RE = /\b[A-Z]{5}\d{4}[A-Z]\b/gi;
const EMAIL_RE = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_RE = /\b(?:\+91[\s-]?)?[6-9]\d{9}\b/g;
const BANK_ACCOUNT_RE = /\b(?:acct?|account|a\/c)\s*(?:no\.?|number|#)?\s*[:=-]?\s*\d{9,18}\b/gi;

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function daysBetweenIso(fromIso, toIso) {
  if (!isValidIsoDate(fromIso) || !isValidIsoDate(toIso)) return null;
  const fromMs = Date.parse(`${fromIso}T00:00:00Z`);
  const toMs = Date.parse(`${toIso}T00:00:00Z`);
  return Math.floor((toMs - fromMs) / 86400000);
}

export function getTodayIso(now = new Date()) {
  if (typeof now === 'string' && isValidIsoDate(now)) return now;
  const dt = now instanceof Date ? now : new Date(now);
  if (Number.isNaN(dt.getTime())) return '2026-12-26';
  return dt.toISOString().slice(0, 10);
}

export function evaluateSourceFreshness(lastVerifiedDate, options = {}) {
  const referenceDate = getTodayIso(options.now);
  const staleAfterDays = Number.isFinite(options.staleAfterDays)
    ? options.staleAfterDays
    : CATALOG_METADATA.staleAfterDays;

  if (!lastVerifiedDate) {
    return { status: 'missing', ageDays: null, label: 'Unverified date' };
  }
  if (!isValidIsoDate(lastVerifiedDate)) {
    return { status: 'invalid', ageDays: null, label: 'Invalid verification date' };
  }

  const ageDays = daysBetweenIso(lastVerifiedDate, referenceDate);
  if (ageDays < 0) {
    return { status: 'future-dated', ageDays, label: 'Future-dated check' };
  }
  if (ageDays > staleAfterDays) {
    return {
      status: 'stale',
      ageDays,
      label: `Stale (${ageDays} days since check)`,
    };
  }
  if (ageDays >= Math.floor(staleAfterDays * 0.75)) {
    return {
      status: 'aging',
      ageDays,
      label: `Aging (${ageDays} days since check)`,
    };
  }
  return {
    status: 'fresh',
    ageDays,
    label: `Verified ${ageDays === 0 ? 'today' : `${ageDays}d ago`}`,
  };
}

export function isAllowedOfficialUrl(url, allowlist = OFFICIAL_HOST_ALLOWLIST) {
  if (typeof url !== 'string' || url.trim() === '') return false;
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  const hostname = parsed.hostname.toLowerCase();
  return allowlist.some((allowed) => {
    const normalized = allowed.toLowerCase();
    return hostname === normalized || hostname.endsWith(`.${normalized}`);
  });
}

export function containsSensitivePII(text) {
  if (typeof text !== 'string' || !text) return false;
  AADHAAR_RE.lastIndex = 0;
  PAN_RE.lastIndex = 0;
  EMAIL_RE.lastIndex = 0;
  PHONE_RE.lastIndex = 0;
  BANK_ACCOUNT_RE.lastIndex = 0;
  return (
    AADHAAR_RE.test(text) ||
    PAN_RE.test(text) ||
    EMAIL_RE.test(text) ||
    PHONE_RE.test(text) ||
    BANK_ACCOUNT_RE.test(text)
  );
}

export function redactSensitiveText(text) {
  if (typeof text !== 'string') return '';
  return text
    .replace(AADHAAR_RE, '[REDACTED-ID]')
    .replace(PAN_RE, '[REDACTED-PAN]')
    .replace(EMAIL_RE, '[REDACTED-EMAIL]')
    .replace(PHONE_RE, '[REDACTED-PHONE]')
    .replace(BANK_ACCOUNT_RE, '[REDACTED-ACCOUNT]');
}

export function stripPrivateBeneficiaryFields(record) {
  if (!record || typeof record !== 'object') return null;
  const privateSet = new Set(PRIVATE_BENEFICIARY_FIELDS.map((f) => f.toLowerCase()));
  const cleaned = {};
  for (const [key, value] of Object.entries(record)) {
    if (privateSet.has(key.toLowerCase())) continue;
    cleaned[key] = typeof value === 'string' ? redactSensitiveText(value) : value;
  }
  return cleaned;
}

export function sanitizePublicOrderRecord(rawRecord) {
  if (!rawRecord || typeof rawRecord !== 'object') {
    return { valid: false, errors: ['Record must be an object'], record: null };
  }
  const errors = [];
  const stripped = stripPrivateBeneficiaryFields(rawRecord);
  const requiredFields = ['orderId', 'title', 'authorityName', 'jurisdiction'];
  for (const field of requiredFields) {
    if (!stripped[field] || typeof stripped[field] !== 'string' || !stripped[field].trim()) {
      errors.push(`Missing required field: ${field}`);
    }
  }
  if (stripped.publicationDate != null && !isValidIsoDate(stripped.publicationDate)) {
    errors.push(`Invalid publicationDate: ${stripped.publicationDate}`);
  }
  if (stripped.effectiveDate != null && !isValidIsoDate(stripped.effectiveDate)) {
    errors.push(`Invalid effectiveDate: ${stripped.effectiveDate}`);
  }
  if (stripped.lastVerifiedDate != null && !isValidIsoDate(stripped.lastVerifiedDate)) {
    errors.push(`Invalid lastVerifiedDate: ${stripped.lastVerifiedDate}`);
  }
  if (errors.length > 0) {
    return { valid: false, errors, record: null };
  }

  return {
    valid: true,
    errors: [],
    record: {
      orderId: stripped.orderId.trim(),
      version: Number.isInteger(stripped.version) && stripped.version > 0 ? stripped.version : 1,
      status: stripped.status || 'active',
      supersedesOrderId: stripped.supersedesOrderId || null,
      amendmentNote: stripped.amendmentNote ? redactSensitiveText(String(stripped.amendmentNote)) : null,
      orderType: stripped.orderType || 'public-order',
      caseReference: stripped.caseReference ? redactSensitiveText(String(stripped.caseReference)) : 'Not specified',
      title: stripped.title.trim(),
      authorityId: stripped.authorityId || null,
      authorityName: stripped.authorityName.trim(),
      jurisdiction: stripped.jurisdiction.trim(),
      topics: Array.isArray(stripped.topics) ? stripped.topics.map((t) => redactSensitiveText(String(t))) : [],
      publicationDate: stripped.publicationDate || null,
      effectiveDate: stripped.effectiveDate || null,
      lastVerifiedDate: stripped.lastVerifiedDate || null,
      summary: stripped.summary ? redactSensitiveText(String(stripped.summary)) : '',
      sourceId: stripped.sourceId || null,
      recordClass: stripped.recordClass || 'anonymized-public-decision',
      containsPrivateBeneficiaryData: false,
    },
  };
}

export function parseOrderRecords(rawList) {
  if (!Array.isArray(rawList)) {
    return { records: [], rejected: [{ index: -1, errors: ['Input must be an array'] }] };
  }
  const records = [];
  const rejected = [];
  rawList.forEach((item, index) => {
    const result = sanitizePublicOrderRecord(item);
    if (result.valid) {
      records.push(result.record);
    } else {
      rejected.push({ index, errors: result.errors });
    }
  });
  return { records, rejected };
}

export function validateAuthorityRecord(authority, sourceMap = new Map()) {
  const errors = [];
  if (!authority || typeof authority !== 'object') {
    return { valid: false, errors: ['Authority must be an object'] };
  }
  for (const field of ['id', 'name', 'jurisdiction']) {
    if (!authority[field] || typeof authority[field] !== 'string' || !authority[field].trim()) {
      errors.push(`Missing required authority field: ${field}`);
    }
  }
  if (!Array.isArray(authority.sourceIds) || authority.sourceIds.length === 0) {
    errors.push('Authority must link to at least one sourceId');
  } else if (sourceMap.size > 0) {
    for (const sid of authority.sourceIds) {
      if (!sourceMap.has(sid)) {
        errors.push(`Unknown sourceId: ${sid}`);
      }
    }
  }
  if (authority.lastVerifiedDate != null && !isValidIsoDate(authority.lastVerifiedDate)) {
    errors.push(`Invalid lastVerifiedDate: ${authority.lastVerifiedDate}`);
  }
  if (authority.effectiveDate != null && !isValidIsoDate(authority.effectiveDate)) {
    errors.push(`Invalid effectiveDate: ${authority.effectiveDate}`);
  }
  if (Array.isArray(authority.appealRoutes)) {
    authority.appealRoutes.forEach((route, idx) => {
      if (route.supported && !route.sourceId) {
        errors.push(`Supported appeal route #${idx + 1} must cite a sourceId`);
      }
    });
  }
  return { valid: errors.length === 0, errors };
}

export function mergeAmendedOrders(existingOrders, incomingOrders) {
  const base = Array.isArray(existingOrders) ? existingOrders : [];
  const incoming = Array.isArray(incomingOrders) ? incomingOrders : [];
  const byId = new Map();

  for (const order of base) {
    byId.set(order.orderId, { ...order });
  }

  for (const candidate of incoming) {
    const parsed = sanitizePublicOrderRecord(candidate);
    if (!parsed.valid) continue;
    const rec = parsed.record;
    const prev = byId.get(rec.orderId);
    if (!prev || rec.version > prev.version) {
      byId.set(rec.orderId, rec);
    }
    if (rec.supersedesOrderId && byId.has(rec.supersedesOrderId)) {
      const superseded = byId.get(rec.supersedesOrderId);
      byId.set(rec.supersedesOrderId, {
        ...superseded,
        status: 'superseded',
        amendmentNote:
          superseded.amendmentNote ||
          `Superseded by ${rec.caseReference || rec.orderId} (${rec.publicationDate || 'date pending'}).`,
      });
    }
  }

  return Array.from(byId.values()).sort((a, b) => {
    const da = a.publicationDate || '0000-00-00';
    const db = b.publicationDate || '0000-00-00';
    return db.localeCompare(da);
  });
}

export function filterAuthorities(authorities, filters = {}) {
  const {
    query = '',
    schemeId = 'all',
    stateId = 'all',
    categoryId = 'all',
    onlyOverlaps = false,
  } = filters;
  const q = query.trim().toLowerCase();

  return (authorities || []).filter((auth) => {
    if (schemeId && schemeId !== 'all' && !auth.schemeIds?.includes(schemeId)) {
      return false;
    }
    if (
      stateId &&
      stateId !== 'all' &&
      !auth.stateIds?.includes(stateId) &&
      !auth.stateIds?.includes('all-india')
    ) {
      return false;
    }
    if (categoryId && categoryId !== 'all' && !auth.categories?.includes(categoryId)) {
      return false;
    }
    if (onlyOverlaps && (!Array.isArray(auth.overlapFlags) || auth.overlapFlags.length === 0)) {
      return false;
    }
    if (!q) return true;
    const haystack = [
      auth.name,
      auth.jurisdiction,
      auth.authorityType,
      auth.handlesSummary,
      ...(auth.formerNames || []),
      ...(auth.topics || []),
      ...(auth.overlapFlags || []).map((f) => `${f.topic} ${f.explanation}`),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

export function filterOrders(orders, filters = {}) {
  const {
    query = '',
    authorityId = 'all',
    topic = '',
    fromDate = '',
    toDate = '',
    includeSuperseded = true,
  } = filters;

  if (fromDate && toDate && isValidIsoDate(fromDate) && isValidIsoDate(toDate) && fromDate > toDate) {
    return [];
  }

  const q = query.trim().toLowerCase();
  const topicQ = topic.trim().toLowerCase();

  return (orders || [])
    .filter((order) => {
      if (!includeSuperseded && order.status === 'superseded') return false;
      if (authorityId && authorityId !== 'all' && order.authorityId !== authorityId) return false;
      if (topicQ) {
        const matchesTopic = (order.topics || []).some((t) => t.toLowerCase().includes(topicQ));
        if (!matchesTopic) return false;
      }
      if (fromDate && isValidIsoDate(fromDate)) {
        if (!order.publicationDate || order.publicationDate < fromDate) return false;
      }
      if (toDate && isValidIsoDate(toDate)) {
        if (!order.publicationDate || order.publicationDate > toDate) return false;
      }
      if (!q) return true;
      const haystack = [
        order.title,
        order.caseReference,
        order.authorityName,
        order.jurisdiction,
        order.summary,
        order.amendmentNote || '',
        ...(order.topics || []),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    })
    .sort((a, b) => {
      const da = a.publicationDate || '0000-00-00';
      const db = b.publicationDate || '0000-00-00';
      return db.localeCompare(da);
    });
}

export function findTransitions(transitions, filters = {}) {
  const { query = '', changeType = 'all' } = filters;
  const q = query.trim().toLowerCase();
  return (transitions || []).filter((t) => {
    if (changeType && changeType !== 'all' && t.changeType !== changeType) return false;
    if (!q) return true;
    return [t.title, t.previousState, t.currentState, t.notificationRef, t.impactSummary]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(q);
  });
}

export function resolveSupportedAppeals(authority, sourceMap = new Map()) {
  if (!authority || !Array.isArray(authority.appealRoutes)) return [];
  return authority.appealRoutes
    .filter((route) => route.supported === true && route.sourceId)
    .map((route) => {
      const src = sourceMap.get(route.sourceId) || null;
      return {
        ...route,
        sourceTitle: src?.title || route.sourceId,
        sourceUrl: src && isAllowedOfficialUrl(src.url) ? src.url : null,
        sourceStatus: src?.status || 'unknown',
      };
    });
}

export function buildPrintableRoutingSummary({
  authority = null,
  sources = [],
  checklistItems = [],
  completedIds = [],
  note = '',
  includeCheckedState = false,
  now = new Date(),
} = {}) {
  const sourceMap = new Map(sources.map((s) => [s.sourceId, s]));
  const generatedDate = getTodayIso(now);
  const safeNote = redactSensitiveText(note || '');
  const hasPiiWarning = containsSensitivePII(note || '');

  const linkedSources = authority
    ? (authority.sourceIds || [])
        .map((id) => sourceMap.get(id))
        .filter(Boolean)
        .map((s) => ({
          sourceId: s.sourceId,
          title: s.title,
          url: isAllowedOfficialUrl(s.url) ? s.url : null,
          status: s.status,
          publicationDate: s.publicationDate,
          effectiveDate: s.effectiveDate,
          lastVerifiedDate: s.lastVerifiedDate,
          version: s.version,
        }))
    : [];

  const supportedAppeals = authority ? resolveSupportedAppeals(authority, sourceMap) : [];
  const checklist = checklistItems.map((item) => ({
    id: item.id,
    label: item.label,
    checked: includeCheckedState ? completedIds.includes(item.id) : false,
  }));

  return {
    generatedDate,
    sourceVersion: CATALOG_METADATA.sourceVersion,
    disclaimer: CATALOG_METADATA.disclaimer,
    privacyNotice: CATALOG_METADATA.privacyNotice,
    authority: authority
      ? {
          id: authority.id,
          name: authority.name,
          jurisdiction: authority.jurisdiction,
          authorityType: authority.authorityType,
          handlesSummary: authority.handlesSummary,
          filingMethods: authority.filingMethods || [],
          contact: authority.contact || {},
          lastVerifiedDate: authority.lastVerifiedDate || null,
          overlapFlags: authority.overlapFlags || [],
        }
      : null,
    supportedAppeals,
    linkedSources,
    checklist,
    sanitizedNote: safeNote,
    piiWasRedacted: hasPiiWarning,
  };
}

export function getDefaultCatalogSnapshot() {
  return {
    metadata: CATALOG_METADATA,
    sources: SOURCE_REGISTRY,
    authorities: AUTHORITIES,
    orders: PUBLISHED_ORDERS,
    transitions: SCHEME_TRANSITIONS,
    checklistItems: CHRONOLOGY_CHECKLIST_ITEMS,
  };
}

export async function defaultSourceLoader() {
  return getDefaultCatalogSnapshot();
}

export function summarizeCatalogHealth(catalog, now = new Date()) {
  const sources = catalog?.sources || [];
  let staleCount = 0;
  let unavailableCount = 0;
  let verifiedCount = 0;

  for (const s of sources) {
    if (s.status === 'unavailable' || !isAllowedOfficialUrl(s.url)) {
      unavailableCount += 1;
    } else {
      verifiedCount += 1;
    }
    const freshness = evaluateSourceFreshness(s.lastVerifiedDate, { now });
    if (freshness.status === 'stale' || freshness.status === 'missing' || freshness.status === 'future-dated') {
      staleCount += 1;
    }
  }

  return {
    totalSources: sources.length,
    verifiedCount,
    staleCount,
    unavailableCount,
    hasStaleData: staleCount > 0,
    hasUnavailableSources: unavailableCount > 0,
  };
}
