import {
  GOVERNANCE_TIERS,
  ISSUE_CATEGORIES,
} from './catalog.js';
import { safeOfficialHttpsUrl } from './privacy.js';

export const ALLOWED_ORIGINS = new Set(['official_reference', 'illustrative_demo']);
export const ALLOWED_STATUSES = new Set(['current', 'conflicting', 'incomplete', 'unavailable', 'superseded']);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates that a string is a real ISO calendar date (rejects e.g. 2026-02-30).
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

function isBilingualText(obj) {
  return (
    obj &&
    typeof obj === 'object' &&
    typeof obj.en === 'string' &&
    obj.en.trim().length > 0 &&
    typeof obj.hi === 'string' &&
    obj.hi.trim().length > 0
  );
}

/**
 * Validates a catalog of heatwave disruption & worker protection records.
 * Throws a descriptive error if invariants fail.
 */
export function validateRuleCatalog(records) {
  if (!Array.isArray(records)) {
    throw new Error('Catalog must be an array of rule records.');
  }

  const seenIds = new Set();

  for (const rec of records) {
    if (!rec || typeof rec !== 'object') {
      throw new Error('Catalog contains a non-object record.');
    }
    if (!rec.id || typeof rec.id !== 'string' || seenIds.has(rec.id)) {
      throw new Error(`Invalid or duplicate rule record ID: "${rec.id}".`);
    }
    seenIds.add(rec.id);

    if (!GOVERNANCE_TIERS[rec.tier]) {
      throw new Error(`Record "${rec.id}" has invalid tier "${rec.tier}".`);
    }
    if (!ISSUE_CATEGORIES[rec.category]) {
      throw new Error(`Record "${rec.id}" has invalid category "${rec.category}".`);
    }
    if (!ALLOWED_ORIGINS.has(rec.dataOrigin)) {
      throw new Error(`Record "${rec.id}" has invalid dataOrigin "${rec.dataOrigin}".`);
    }
    if (!ALLOWED_STATUSES.has(rec.status)) {
      throw new Error(`Record "${rec.id}" has invalid status "${rec.status}".`);
    }
    if (!rec.authority || !rec.ruleVersion || !rec.state || !rec.district || !rec.localBody) {
      throw new Error(`Record "${rec.id}" is missing required jurisdiction/provenance fields.`);
    }
    if (!isBilingualText(rec.title) || !isBilingualText(rec.summary)) {
      throw new Error(`Record "${rec.id}" must include bilingual (en/hi) title and summary.`);
    }
    if (!isValidIsoDate(rec.lastVerified)) {
      throw new Error(`Record "${rec.id}" has invalid lastVerified date "${rec.lastVerified}".`);
    }
    if (rec.effectiveFrom !== null && !isValidIsoDate(rec.effectiveFrom)) {
      throw new Error(`Record "${rec.id}" has invalid effectiveFrom date "${rec.effectiveFrom}".`);
    }
    if (rec.effectiveTo !== null && !isValidIsoDate(rec.effectiveTo)) {
      throw new Error(`Record "${rec.id}" has invalid effectiveTo date "${rec.effectiveTo}".`);
    }
    if (typeof rec.maxAgeDays !== 'number' || rec.maxAgeDays < 1 || rec.maxAgeDays > 365) {
      throw new Error(`Record "${rec.id}" has invalid maxAgeDays "${rec.maxAgeDays}".`);
    }

    if (rec.dataOrigin === 'illustrative_demo' && rec.sourceUrl !== null) {
      throw new Error(`Illustrative demo record "${rec.id}" must set sourceUrl to null.`);
    }
    if (rec.sourceUrl !== null && !safeOfficialHttpsUrl(rec.sourceUrl)) {
      throw new Error(`Record "${rec.id}" has unsafe or non-HTTPS sourceUrl "${rec.sourceUrl}".`);
    }
    if (Array.isArray(rec.extraLinks)) {
      for (const link of rec.extraLinks) {
        if (!link?.url || !safeOfficialHttpsUrl(link.url)) {
          throw new Error(`Record "${rec.id}" contains unsafe extraLink URL "${link?.url}".`);
        }
      }
    }

    if (!Array.isArray(rec.history) || rec.history.length === 0) {
      throw new Error(`Record "${rec.id}" must include at least one version history entry.`);
    }
    let prevDate = '';
    for (const h of rec.history) {
      if (!isValidIsoDate(h.lastVerified)) {
        throw new Error(`Record "${rec.id}" history entry "${h.version}" has invalid date.`);
      }
      if (prevDate && h.lastVerified < prevDate) {
        throw new Error(`Record "${rec.id}" history must be ordered oldest-first.`);
      }
      prevDate = h.lastVerified;
    }
  }

  return records;
}
