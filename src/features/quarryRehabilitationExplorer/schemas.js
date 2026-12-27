/**
 * @file schemas.js
 * @description Schema constants, validation rules, and provenance checks for quarry
 * closure, rehabilitation, and post-closure monitoring records (#6224).
 */

import { findSensitiveFieldKeys, validateOfficialUrl } from './privacy.js';

export const MILESTONE_CATEGORIES = Object.freeze({
  earthwork_backfilling: 'Earthwork & Backfilling',
  slope_stability: 'Slope Stability & Benching',
  drainage_water: 'Drainage & Water Control',
  topsoil_revegetation: 'Topsoil & Revegetation',
  safety_fencing: 'Safety Fencing & Signage',
  post_closure_monitoring: 'Post-Closure Monitoring',
});

export const MONITORING_DOMAINS = Object.freeze({
  drainage: 'Drainage & Surface Runoff',
  slope_stability: 'Slope Stability & Bench Integrity',
  revegetation: 'Revegetation & Soil Cover',
});

export const PLAN_STATUSES = Object.freeze({
  approved_current: 'Approved (Current)',
  amended_current: 'Amended (Current)',
  extended_current: 'Extended (Current)',
  superseded: 'Superseded',
  draft_unverified: 'Draft (Unverified)',
  unavailable: 'Source Unavailable',
});

export const CLOSURE_PHASES = Object.freeze({
  phased_closure: 'Phased Closure',
  active_rehabilitation: 'Active Rehabilitation',
  post_closure_monitoring: 'Post-Closure Monitoring',
  completed_verified: 'Completed (Verified)',
});

export const CADENCE_PERIODS_PER_YEAR = Object.freeze({
  quarterly: 4,
  'half-yearly': 2,
  annual: 1,
});

export const DEFAULT_STALE_THRESHOLD_DAYS = 180;

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const QUARTER_PERIOD_RE = /^(\d{4})-Q([1-4])$/i;
const HALF_YEAR_PERIOD_RE = /^(\d{4})-H([1-2])$/i;
const ANNUAL_PERIOD_RE = /^(\d{4})$/;

function parsePeriodOrder(token, cadence) {
  if (typeof token !== 'string') return null;
  const trimmed = token.trim();
  if (cadence === 'quarterly') {
    const m = QUARTER_PERIOD_RE.exec(trimmed);
    return m ? Number(m[1]) * 4 + (Number(m[2]) - 1) : null;
  }
  if (cadence === 'half-yearly') {
    const m = HALF_YEAR_PERIOD_RE.exec(trimmed);
    return m ? Number(m[1]) * 2 + (Number(m[2]) - 1) : null;
  }
  if (cadence === 'annual') {
    const m = ANNUAL_PERIOD_RE.exec(trimmed);
    return m ? Number(m[1]) : null;
  }
  return null;
}

/**
 * Parse a strict YYYY-MM-DD calendar date into a UTC Date object.
 * Rejects impossible calendar dates such as 2025-02-29 or 2026-04-31.
 */
export function parseIsoDate(raw) {
  if (typeof raw !== 'string') return null;
  const match = ISO_DATE_RE.exec(raw.trim());
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

/**
 * Difference in whole calendar days between laterDate and earlierDate (UTC).
 */
export function diffCalendarDays(earlierRaw, laterRaw) {
  const start = earlierRaw instanceof Date ? earlierRaw : parseIsoDate(earlierRaw);
  const end = laterRaw instanceof Date ? laterRaw : parseIsoDate(laterRaw);
  if (!start || !end) return null;
  const msPerDay = 86_400_000;
  return Math.round((end.getTime() - start.getTime()) / msPerDay);
}

/**
 * Validate a single quarry record for required provenance metadata, date consistency,
 * safe URLs, valid categories, and absence of sensitive operational/personal keys.
 */
export function validateQuarryRecord(record) {
  const errors = [];
  const warnings = [];

  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Record must be an object.'], warnings };
  }

  const requiredStrings = [
    'id',
    'siteName',
    'permitRef',
    'jurisdictionId',
    'jurisdictionLabel',
    'authority',
    'district',
    'mineralCategory',
    'reportingPeriod',
  ];

  for (const field of requiredStrings) {
    if (typeof record[field] !== 'string' || !record[field].trim()) {
      errors.push(`Missing required field: ${field}`);
    }
  }

  const sourceUrl = validateOfficialUrl(record.officialSourceUrl);
  if (!sourceUrl) {
    errors.push('Invalid or unsafe officialSourceUrl (only http/https URLs permitted).');
  }

  const pubDate = parseIsoDate(record.publicationDate);
  const effDate = parseIsoDate(record.effectiveDate);
  const verifiedDate = parseIsoDate(record.lastVerifiedDate);

  if (!pubDate) errors.push('Invalid or missing publicationDate (expected YYYY-MM-DD).');
  if (!effDate) errors.push('Invalid or missing effectiveDate (expected YYYY-MM-DD).');
  if (!verifiedDate) errors.push('Invalid or missing lastVerifiedDate (expected YYYY-MM-DD).');

  if (pubDate && verifiedDate && verifiedDate.getTime() < pubDate.getTime()) {
    warnings.push('lastVerifiedDate precedes publicationDate — review source timestamps.');
  }

  if (record.closurePhase && !CLOSURE_PHASES[record.closurePhase]) {
    errors.push(`Unknown closurePhase: ${record.closurePhase}`);
  }

  if (Array.isArray(record.documents)) {
    for (const doc of record.documents) {
      if (!doc || typeof doc.id !== 'string' || !doc.title) {
        errors.push('Each closure plan document requires id and title.');
        continue;
      }
      if (doc.url && !validateOfficialUrl(doc.url)) {
        errors.push(`Document ${doc.id} has an unsafe or invalid URL.`);
      }
      if (doc.status && !PLAN_STATUSES[doc.status]) {
        warnings.push(`Document ${doc.id} uses unrecognized status: ${doc.status}`);
      }
      if (doc.effectiveDate && !parseIsoDate(doc.effectiveDate)) {
        errors.push(`Document ${doc.id} has invalid effectiveDate.`);
      }
    }
  } else {
    warnings.push('No documents array provided for closure plan links.');
  }

  if (Array.isArray(record.milestones)) {
    for (const ms of record.milestones) {
      if (!ms || typeof ms.id !== 'string') {
        errors.push('Each milestone requires a string id.');
        continue;
      }
      if (!MILESTONE_CATEGORIES[ms.category]) {
        errors.push(`Milestone ${ms.id} has invalid category: ${ms.category}`);
      }
      if (ms.plannedCompletionDate && !parseIsoDate(ms.plannedCompletionDate)) {
        errors.push(`Milestone ${ms.id} has invalid plannedCompletionDate.`);
      }
      if (ms.verifiedCompletionReport?.reportDate) {
        if (!parseIsoDate(ms.verifiedCompletionReport.reportDate)) {
          errors.push(`Milestone ${ms.id} has invalid verifiedCompletionReport.reportDate.`);
        }
        if (
          ms.verifiedCompletionReport.documentUrl &&
          !validateOfficialUrl(ms.verifiedCompletionReport.documentUrl)
        ) {
          errors.push(`Milestone ${ms.id} has unsafe verifiedCompletionReport.documentUrl.`);
        }
      }
    }
  }

  if (record.monitoring) {
    const { cadence, windowStart, windowEnd, reports } = record.monitoring;
    const effectiveCadence = cadence || 'quarterly';
    if (cadence && !CADENCE_PERIODS_PER_YEAR[cadence]) {
      errors.push(`Invalid monitoring cadence: ${cadence}`);
    }
    const winStartOrder = windowStart ? parsePeriodOrder(windowStart, effectiveCadence) : null;
    const winEndOrder = windowEnd ? parsePeriodOrder(windowEnd, effectiveCadence) : null;
    if (windowStart && winStartOrder === null) {
      errors.push(`Invalid monitoring.windowStart period for cadence ${effectiveCadence}: ${windowStart}`);
    }
    if (windowEnd && winEndOrder === null) {
      errors.push(`Invalid monitoring.windowEnd period for cadence ${effectiveCadence}: ${windowEnd}`);
    }
    if (winStartOrder !== null && winEndOrder !== null && winEndOrder < winStartOrder) {
      errors.push('monitoring.windowEnd precedes monitoring.windowStart.');
    }
    if (Array.isArray(reports)) {
      for (const rep of reports) {
        if (!MONITORING_DOMAINS[rep.domain]) {
          errors.push(`Monitoring report ${rep.id || '(unknown)'} has invalid domain: ${rep.domain}`);
        }
        if (rep.sourceDate && !parseIsoDate(rep.sourceDate)) {
          errors.push(`Monitoring report ${rep.id || '(unknown)'} has invalid sourceDate.`);
        }
        if (rep.documentUrl && !validateOfficialUrl(rep.documentUrl)) {
          errors.push(`Monitoring report ${rep.id || '(unknown)'} has unsafe documentUrl.`);
        }
      }
    }
  }

  const sensitiveKeys = findSensitiveFieldKeys(record);
  if (sensitiveKeys.length > 0) {
    warnings.push(
      `Record contains operationally sensitive or personal keys that must be stripped before public display: ${sensitiveKeys.join(', ')}`
    );
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}
