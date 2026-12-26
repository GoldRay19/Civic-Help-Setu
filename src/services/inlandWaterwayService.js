/**
 * @file inlandWaterwayService.js
 * @description Domain service for the Inland Waterway Terminal Facility and Cargo
 * Service Notice Directory (#6225).
 *
 * Responsibilities:
 * - Date parsing, freshness/staleness evaluation, and seasonal schedule boundary checks
 * - Official URL domain validation (https:// .gov.in / .nic.in allowlist)
 * - Restricted navigation/security content detection (never publish sensitive details)
 * - PII detection reusing Civic Help Setu data minimization conventions
 * - Public projection (separating passenger services from officially listed cargo handling)
 * - Indexing and filtering by waterway, district, authority, service mode, cargo category,
 *   jurisdiction, season, and freshness/conflict status
 * - Conflict detection and editorial review flagging
 * - Notice amendment, cancellation, and supersession timeline builder
 * - Structured service enquiry validation and printable / Markdown / JSON exporters
 * - Safe schema migration & rollback (chs-inland-waterway/v1 <-> v0)
 * - Governance engine with permission checks & immutable hash-chained audit trail
 */

import {
  AUTHORITATIVE_DOMAINS,
  DEFAULT_REFERENCE_DATE,
  DIRECTORY_SCHEMA_VERSION,
  ENQUIRY_TYPES,
  FACILITY_NOTICES,
  OFFICIAL_CARGO_CATEGORIES,
  OFFICIAL_SOURCES,
  RESTRICTED_CONTENT_PATTERNS,
  SOURCE_SCHEMA_VERSION,
  WATERWAY_GLOSSARY,
  WATERWAY_TERMINALS,
} from '../data/inlandWaterwayData.js';
import { requirePermission } from './accessControl.js';
import { minimizeForExternal } from '../utils/dataMinimization.js';
import { sanitizePlainText, safeHttpUrl } from '../utils/safeContent.js';

export {
  DEFAULT_REFERENCE_DATE,
  DIRECTORY_SCHEMA_VERSION,
  ENQUIRY_TYPES,
  SOURCE_SCHEMA_VERSION,
  WATERWAY_GLOSSARY,
  OFFICIAL_CARGO_CATEGORIES,
};

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const AADHAAR_RE = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/;
const PAN_RE = /\b[A-Z]{5}\d{4}[A-Z]\b/i;
const PHONE_RE = /(?<!\d)(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/;
const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/;
const IFSC_RE = /\b[A-Z]{4}0[A-Z0-9]{6}\b/i;
const BANK_ACCT_RE = /\b\d{11,18}\b/;

const MODERATION_DECISIONS = new Set(['approved', 'needs_correction', 'rejected', 'retired', 'conflicting']);
const NOTICE_STATUSES = new Set(['active', 'amended', 'superseded', 'cancelled', 'expired', 'awaiting_verification']);
const CARGO_ID_SET = new Set(OFFICIAL_CARGO_CATEGORIES.map((c) => c.id));
const ENQUIRY_TYPE_SET = new Set(ENQUIRY_TYPES.map((t) => t.id));

export function parseIsoDate(dateStr) {
  if (typeof dateStr !== 'string') return null;
  const trimmed = dateStr.trim();
  if (!ISO_DATE_RE.test(trimmed)) return null;
  const [y, m, d] = trimmed.split('-').map(Number);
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

export function diffDaysUtc(laterDate, earlierDate) {
  const a = parseIsoDate(laterDate);
  const b = parseIsoDate(earlierDate);
  if (!a || !b) return null;
  return Math.floor((a.getTime() - b.getTime()) / (24 * 60 * 60 * 1000));
}

export function isOfficialWaterwayUrl(rawUrl) {
  const cleaned = safeHttpUrl(rawUrl);
  if (!cleaned) return false;
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return AUTHORITATIVE_DOMAINS.some((domain) => host === domain || host.endsWith(`.${domain}`));
  } catch {
    return false;
  }
}

export function detectRestrictedNavigationDetails(input) {
  const text = typeof input === 'string' ? input : JSON.stringify(input ?? '');
  const matched = [];
  for (const rule of RESTRICTED_CONTENT_PATTERNS) {
    if (rule.regex.test(text)) {
      matched.push({ id: rule.id, label: rule.label });
    }
  }
  return {
    restricted: matched.length > 0,
    matches: matched,
  };
}

export function hasForbiddenWaterwayPII(input) {
  const text = typeof input === 'string' ? input : JSON.stringify(input ?? '');
  const reasons = [];
  if (AADHAAR_RE.test(text)) reasons.push('aadhaar');
  if (PAN_RE.test(text)) reasons.push('pan');
  if (PHONE_RE.test(text)) reasons.push('phone');
  if (EMAIL_RE.test(text)) reasons.push('email');
  if (IFSC_RE.test(text)) reasons.push('ifsc');
  if (BANK_ACCT_RE.test(text)) reasons.push('bank_account');
  return {
    hasPII: reasons.length > 0,
    reasons,
  };
}

export function computeFreshnessStatus(record, referenceDate = DEFAULT_REFERENCE_DATE) {
  const verifiedDate = record?.lastVerifiedDate || '';
  const interval = Number.isFinite(record?.reviewIntervalDays) && record.reviewIntervalDays > 0
    ? record.reviewIntervalDays
    : 90;
  if (!verifiedDate || !parseIsoDate(verifiedDate)) {
    return { status: 'unverified', ageDays: null, isStale: true, reviewIntervalDays: interval };
  }
  const ageDays = diffDaysUtc(referenceDate, verifiedDate);
  if (ageDays === null || ageDays < 0) {
    return { status: 'needs_date_review', ageDays, isStale: true, reviewIntervalDays: interval };
  }
  if (ageDays > interval) {
    return { status: 'stale', ageDays, isStale: true, reviewIntervalDays: interval };
  }
  return { status: 'current', ageDays, isStale: false, reviewIntervalDays: interval };
}

export function evaluateSeasonalSchedule(scheduleEntry, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!scheduleEntry || typeof scheduleEntry !== 'object') {
    return { status: 'unknown', isActiveOnDate: false };
  }
  const ref = parseIsoDate(referenceDate);
  const start = parseIsoDate(scheduleEntry.effectiveFrom);
  const end = parseIsoDate(scheduleEntry.effectiveTo);
  if (!ref || !start || !end) {
    return { status: 'missing_dates', isActiveOnDate: false };
  }
  if (start.getTime() > end.getTime()) {
    return { status: 'invalid_range', isActiveOnDate: false };
  }
  if (ref.getTime() < start.getTime()) {
    return { status: 'upcoming', isActiveOnDate: false };
  }
  if (ref.getTime() > end.getTime()) {
    return { status: 'ended', isActiveOnDate: false };
  }
  return { status: 'active', isActiveOnDate: true };
}

/**
 * Only return cargo categories & handling services when officially listed.
 */
export function getVerifiedCargoFacilities(terminal) {
  const cf = terminal?.cargoFacilities;
  if (!cf || cf.officiallyListed !== true) {
    return {
      listed: false,
      cargoCategories: [],
      handlingServices: [],
      verificationNote: cf?.verificationNote || 'Cargo handling services are not officially listed for this facility.',
    };
  }
  const categories = Array.isArray(cf.cargoCategories)
    ? cf.cargoCategories.filter((id) => CARGO_ID_SET.has(id))
    : [];
  const handling = Array.isArray(cf.handlingServices)
    ? cf.handlingServices.map((s) => sanitizePlainText(s, { max: 240, multiline: false })).filter(Boolean)
    : [];
  return {
    listed: categories.length > 0 || handling.length > 0,
    cargoCategories: categories,
    handlingServices: handling,
    listedSourceId: cf.listedSourceId || terminal.sourceId || null,
    verificationNote: cf.verificationNote || '',
  };
}

export function detectTerminalConflicts(terminals = [], notices = []) {
  const conflicts = [];
  for (const terminal of terminals) {
    if (terminal.hasConflict) {
      conflicts.push({
        terminalId: terminal.id,
        terminalName: terminal.name,
        kind: 'editorial_flag',
        summary: terminal.conflictDetails?.summary || 'Conflicting schedule or source data flagged for review.',
        conflictingSources: Array.isArray(terminal.conflictDetails?.conflictingSources)
          ? [...terminal.conflictDetails.conflictingSources]
          : [],
        status: terminal.conflictDetails?.status || 'open_editorial_review',
      });
    }
    const activeSeasons = new Map();
    for (const s of terminal.publishedSchedule?.seasonalSchedules || []) {
      const start = parseIsoDate(s.effectiveFrom);
      const end = parseIsoDate(s.effectiveTo);
      if (!start || !end) continue;
      if (start.getTime() > end.getTime()) {
        conflicts.push({
          terminalId: terminal.id,
          terminalName: terminal.name,
          kind: 'invalid_date_boundary',
          summary: `Seasonal schedule "${s.label}" has effectiveFrom (${s.effectiveFrom}) after effectiveTo (${s.effectiveTo}).`,
          status: 'open_editorial_review',
        });
      }
      const key = `${s.season}:${s.effectiveFrom}:${s.effectiveTo}`;
      if (activeSeasons.has(key)) {
        conflicts.push({
          terminalId: terminal.id,
          terminalName: terminal.name,
          kind: 'duplicate_season_window',
          summary: `Overlapping duplicate schedule entries detected for season "${s.season}".`,
          status: 'open_editorial_review',
        });
      }
      activeSeasons.set(key, s.id);
    }
    const terminalNotices = notices.filter((n) => n.terminalId === terminal.id);
    const activeClosures = terminalNotices.filter((n) => n.type === 'temporary_closure' && n.status === 'active');
    if (activeClosures.length > 1) {
      conflicts.push({
        terminalId: terminal.id,
        terminalName: terminal.name,
        kind: 'multiple_active_closures',
        summary: `${activeClosures.length} overlapping active closure notices exist for ${terminal.name}.`,
        status: 'open_editorial_review',
      });
    }
  }
  return conflicts;
}

export function buildNoticeTimeline(notices = [], terminalId = null) {
  const filtered = terminalId ? notices.filter((n) => n.terminalId === terminalId) : notices;
  const events = [];
  for (const notice of filtered) {
    const timelineEntries = Array.isArray(notice.updatesTimeline) ? notice.updatesTimeline : [];
    for (const entry of timelineEntries) {
      events.push({
        noticeId: notice.id,
        terminalId: notice.terminalId,
        waterwayCode: notice.waterwayCode,
        noticeTitle: sanitizePlainText(notice.title, { max: 200, multiline: false }),
        noticeType: notice.type,
        noticeStatus: notice.status,
        date: entry.date || notice.publicationDate || '',
        action: entry.action || 'updated',
        summary: sanitizePlainText(entry.summary || notice.summary, { max: 300, multiline: false }),
        sourceUrl: isOfficialWaterwayUrl(entry.sourceUrl || notice.officialSourceUrl)
          ? entry.sourceUrl || notice.officialSourceUrl
          : '',
        supersedesNoticeId: notice.supersedesNoticeId || null,
        supersededByNoticeId: notice.supersededByNoticeId || null,
      });
    }
  }
  return events.sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

export function projectPublicSources(sources = OFFICIAL_SOURCES, { referenceDate = DEFAULT_REFERENCE_DATE } = {}) {
  return sources.map((source) => {
    const freshness = computeFreshnessStatus(source, referenceDate);
    const hasOfficialUrl = isOfficialWaterwayUrl(source.url);
    return {
      id: source.id,
      sourceName: sanitizePlainText(source.sourceName, { max: 200, multiline: false }),
      authority: sanitizePlainText(source.authority, { max: 200, multiline: false }),
      authorityLevel: source.authorityLevel || 'district',
      jurisdiction: sanitizePlainText(source.jurisdiction, { max: 100, multiline: false }),
      url: hasOfficialUrl ? source.url : '',
      hasOfficialUrl,
      publicationDate: source.publicationDate || '',
      effectiveDate: source.effectiveDate || '',
      lastVerifiedDate: source.lastVerifiedDate || '',
      reviewIntervalDays: freshness.reviewIntervalDays,
      freshness,
      bindingNature: source.bindingNature || 'unverified_submission',
      reviewStatus: source.reviewStatus || 'awaiting_verification',
      hasConflict: Boolean(source.hasConflict),
      missingFields: Array.isArray(source.missingFields) ? [...source.missingFields] : [],
      notes: sanitizePlainText(source.notes || '', { max: 500 }),
    };
  });
}

export function projectPublicTerminals(
  terminals = WATERWAY_TERMINALS,
  sources = OFFICIAL_SOURCES,
  { referenceDate = DEFAULT_REFERENCE_DATE } = {}
) {
  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  return terminals.map((terminal) => {
    const source = sourceMap.get(terminal.sourceId) || null;
    const freshness = computeFreshnessStatus(terminal, referenceDate);
    const verifiedCargo = getVerifiedCargoFacilities(terminal);
    const seasonalSchedules = (terminal.publishedSchedule?.seasonalSchedules || []).map((entry) => ({
      ...entry,
      evaluation: evaluateSeasonalSchedule(entry, referenceDate),
    }));
    const activeSeasonal = seasonalSchedules.filter((s) => s.evaluation.isActiveOnDate);
    const restrictedCheck = detectRestrictedNavigationDetails(terminal.summaryNote || '');
    const officialSourceUrl = source && isOfficialWaterwayUrl(source.url) ? source.url : '';
    const tariffUrl = isOfficialWaterwayUrl(terminal.tariffSchedule?.officialUrl)
      ? terminal.tariffSchedule.officialUrl
      : '';
    const contactPortalUrl = isOfficialWaterwayUrl(terminal.contact?.officialPortalUrl)
      ? terminal.contact.officialPortalUrl
      : '';

    return {
      id: terminal.id,
      name: sanitizePlainText(terminal.name, { max: 200, multiline: false }),
      code: sanitizePlainText(terminal.code || '', { max: 40, multiline: false }),
      waterway: sanitizePlainText(terminal.waterway, { max: 160, multiline: false }),
      waterwayCode: sanitizePlainText(terminal.waterwayCode || '', { max: 32, multiline: false }),
      jurisdiction: sanitizePlainText(terminal.jurisdiction, { max: 100, multiline: false }),
      district: sanitizePlainText(terminal.district, { max: 120, multiline: false }),
      primaryAuthority: sanitizePlainText(terminal.primaryAuthority, { max: 200, multiline: false }),
      operatingAuthorities: Array.isArray(terminal.operatingAuthorities)
        ? terminal.operatingAuthorities.map((a) => ({
            name: sanitizePlainText(a.name, { max: 200, multiline: false }),
            level: a.level || 'state',
            role: sanitizePlainText(a.role || '', { max: 200, multiline: false }),
            officialUrl: isOfficialWaterwayUrl(a.officialUrl) ? a.officialUrl : '',
          }))
        : [],
      isMultiAgency: Boolean(terminal.isMultiAgency || (terminal.operatingAuthorities?.length || 0) > 1),
      facilityType: terminal.facilityType || 'passenger_only',
      serviceModes: Array.isArray(terminal.serviceModes) ? [...terminal.serviceModes] : [],
      passengerServices: terminal.passengerServices?.available
        ? {
            available: true,
            label: sanitizePlainText(terminal.passengerServices.label || 'Passenger services', { max: 200, multiline: false }),
            scheduleSummary: sanitizePlainText(terminal.passengerServices.scheduleSummary || '', { max: 400 }),
            accessibilityNote: sanitizePlainText(terminal.passengerServices.accessibilityNote || '', { max: 300 }),
            sourceId: terminal.passengerServices.sourceId || terminal.sourceId,
          }
        : null,
      cargoFacilities: verifiedCargo,
      rawCargoListedFlag: Boolean(terminal.cargoFacilities?.officiallyListed),
      publishedSchedule: {
        summary: sanitizePlainText(terminal.publishedSchedule?.summary || '', { max: 400 }),
        standardHours: sanitizePlainText(terminal.publishedSchedule?.standardHours || '', { max: 240 }),
        seasonalSchedules,
        activeSeasonal,
      },
      contact: {
        officeName: sanitizePlainText(terminal.contact?.officeName || '', { max: 200, multiline: false }),
        officialPortalUrl: contactPortalUrl,
        phone: null, // Never expose unverified personal or fabricated phone numbers
        email: null,
        addressNote: sanitizePlainText(terminal.contact?.addressNote || '', { max: 300 }),
        missingContactNotice: sanitizePlainText(terminal.contact?.missingContactNotice || '', { max: 240 }),
      },
      tariffSchedule: {
        status: terminal.tariffSchedule?.status || 'not_listed',
        title: sanitizePlainText(terminal.tariffSchedule?.title || 'Tariff schedule', { max: 200, multiline: false }),
        officialUrl: tariffUrl,
        effectiveDate: terminal.tariffSchedule?.effectiveDate || '',
        summary: sanitizePlainText(terminal.tariffSchedule?.summary || '', { max: 400 }),
      },
      sourceId: terminal.sourceId || '',
      officialSourceUrl,
      sourceName: source?.sourceName || '',
      publicationDate: terminal.publicationDate || '',
      effectiveDate: terminal.effectiveDate || '',
      lastVerifiedDate: terminal.lastVerifiedDate || '',
      reviewIntervalDays: freshness.reviewIntervalDays,
      freshness,
      hasConflict: Boolean(terminal.hasConflict),
      conflictDetails: terminal.hasConflict ? terminal.conflictDetails : null,
      missingFields: Array.isArray(terminal.missingFields) ? [...terminal.missingFields] : [],
      restrictedDetailsExcluded: !restrictedCheck.restricted,
      summaryNote: restrictedCheck.restricted
        ? 'Summary withheld pending removal of restricted navigation details.'
        : sanitizePlainText(terminal.summaryNote || '', { max: 400 }),
    };
  });
}

export function projectPublicNotices(
  notices = FACILITY_NOTICES,
  { referenceDate = DEFAULT_REFERENCE_DATE, includeHistorical = true } = {}
) {
  return notices
    .filter((n) => {
      const check = detectRestrictedNavigationDetails(`${n.title || ''} ${n.summary || ''}`);
      return !check.restricted;
    })
    .filter((n) => (includeHistorical ? true : n.status === 'active' || n.status === 'amended'))
    .map((n) => {
      const status = NOTICE_STATUSES.has(n.status) ? n.status : 'awaiting_verification';
      const evalWindow = evaluateSeasonalSchedule(
        { effectiveFrom: n.effectiveFrom, effectiveTo: n.effectiveTo },
        referenceDate
      );
      const effectiveStatus =
        (status === 'active' || status === 'amended') && evalWindow.status === 'ended'
          ? 'expired'
          : status;
      return {
        id: n.id,
        terminalId: n.terminalId || '',
        waterwayCode: sanitizePlainText(n.waterwayCode || '', { max: 32, multiline: false }),
        jurisdiction: sanitizePlainText(n.jurisdiction || '', { max: 100, multiline: false }),
        district: sanitizePlainText(n.district || '', { max: 120, multiline: false }),
        type: n.type || 'navigation_notice',
        severity: n.severity || 'info',
        status: effectiveStatus,
        rawStatus: status,
        title: sanitizePlainText(n.title, { max: 200, multiline: false }),
        summary: sanitizePlainText(n.summary, { max: 600 }),
        publicationDate: n.publicationDate || '',
        effectiveFrom: n.effectiveFrom || '',
        effectiveTo: n.effectiveTo || '',
        lastVerifiedDate: n.lastVerifiedDate || '',
        windowEvaluation: evalWindow,
        sourceId: n.sourceId || '',
        officialSourceUrl: isOfficialWaterwayUrl(n.officialSourceUrl) ? n.officialSourceUrl : '',
        supersedesNoticeId: n.supersedesNoticeId || null,
        supersededByNoticeId: n.supersededByNoticeId || null,
        updatesTimeline: Array.isArray(n.updatesTimeline)
          ? n.updatesTimeline.map((entry) => ({
              date: entry.date || '',
              action: entry.action || 'updated',
              summary: sanitizePlainText(entry.summary || '', { max: 300, multiline: false }),
              sourceUrl: isOfficialWaterwayUrl(entry.sourceUrl) ? entry.sourceUrl : '',
            }))
          : [],
      };
    });
}

export function indexTerminals(terminals = []) {
  const byWaterway = {};
  const byDistrict = {};
  const byAuthority = {};
  const byJurisdiction = {};

  for (const t of terminals) {
    const ww = t.waterway || 'Unspecified';
    byWaterway[ww] = byWaterway[ww] || [];
    byWaterway[ww].push(t.id);

    const dist = t.district || 'Unspecified';
    byDistrict[dist] = byDistrict[dist] || [];
    byDistrict[dist].push(t.id);

    const jur = t.jurisdiction || 'Unspecified';
    byJurisdiction[jur] = byJurisdiction[jur] || [];
    byJurisdiction[jur].push(t.id);

    const authorities = Array.isArray(t.operatingAuthorities) && t.operatingAuthorities.length > 0
      ? t.operatingAuthorities.map((a) => a.name)
      : [t.primaryAuthority || 'Unspecified'];
    for (const auth of authorities) {
      byAuthority[auth] = byAuthority[auth] || [];
      if (!byAuthority[auth].includes(t.id)) byAuthority[auth].push(t.id);
    }
  }

  return { byWaterway, byDistrict, byAuthority, byJurisdiction };
}

export function filterAndSearchTerminals(
  terminals = [],
  filters = {},
  { referenceDate = DEFAULT_REFERENCE_DATE } = {}
) {
  const query = sanitizePlainText(filters.query || '', { max: 160, multiline: false }).toLowerCase();
  const waterway = filters.waterway && filters.waterway !== 'all' ? filters.waterway : '';
  const jurisdiction = filters.jurisdiction && filters.jurisdiction !== 'all' ? filters.jurisdiction : '';
  const district = filters.district && filters.district !== 'all' ? filters.district : '';
  const authority = filters.authority && filters.authority !== 'all' ? filters.authority : '';
  const serviceMode = filters.serviceMode && filters.serviceMode !== 'all' ? filters.serviceMode : '';
  const cargoCategory = filters.cargoCategory && filters.cargoCategory !== 'all' ? filters.cargoCategory : '';
  const freshnessFilter = filters.freshness && filters.freshness !== 'all' ? filters.freshness : '';
  const season = filters.season && filters.season !== 'all' ? filters.season : '';
  const multiAgencyOnly = Boolean(filters.multiAgencyOnly);
  const sortBy = filters.sortBy || 'name';

  const results = terminals.filter((t) => {
    if (waterway && t.waterwayCode !== waterway && t.waterway !== waterway) return false;
    if (jurisdiction && t.jurisdiction !== jurisdiction) return false;
    if (district && t.district !== district) return false;
    if (authority) {
      const names = (t.operatingAuthorities || []).map((a) => a.name);
      if (t.primaryAuthority !== authority && !names.includes(authority)) return false;
    }
    if (multiAgencyOnly && !t.isMultiAgency) return false;
    if (serviceMode === 'passenger' && !t.passengerServices?.available) return false;
    if (serviceMode === 'cargo' && !t.cargoFacilities?.listed) return false;
    if (serviceMode === 'mixed' && (!t.passengerServices?.available || !t.cargoFacilities?.listed)) return false;
    if (cargoCategory && !(t.cargoFacilities?.cargoCategories || []).includes(cargoCategory)) return false;
    if (freshnessFilter === 'stale' && !t.freshness?.isStale) return false;
    if (freshnessFilter === 'current' && t.freshness?.isStale) return false;
    if (freshnessFilter === 'conflicting' && !t.hasConflict) return false;
    if (season) {
      const hasSeason = (t.publishedSchedule?.seasonalSchedules || []).some((s) => s.season === season);
      if (!hasSeason) return false;
    }
    if (query) {
      const haystack = [
        t.name,
        t.code,
        t.waterway,
        t.district,
        t.jurisdiction,
        t.primaryAuthority,
        ...(t.operatingAuthorities || []).map((a) => a.name),
        ...(t.cargoFacilities?.cargoCategories || []),
        t.summaryNote,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });

  results.sort((a, b) => {
    if (sortBy === 'newest_verified') {
      return String(b.lastVerifiedDate || '').localeCompare(String(a.lastVerifiedDate || ''));
    }
    if (sortBy === 'conflicts_first') {
      return Number(Boolean(b.hasConflict)) - Number(Boolean(a.hasConflict)) || a.name.localeCompare(b.name);
    }
    if (sortBy === 'waterway') {
      return a.waterwayCode.localeCompare(b.waterwayCode) || a.name.localeCompare(b.name);
    }
    return a.name.localeCompare(b.name);
  });

  return {
    items: results,
    total: results.length,
    referenceDate,
    orderingNote:
      sortBy === 'newest_verified'
        ? 'Ordered by most recent verification date first.'
        : sortBy === 'conflicts_first'
          ? 'Ordered with flagged schedule conflicts first for editorial visibility.'
          : sortBy === 'waterway'
            ? 'Ordered by waterway code, then terminal name.'
            : 'Ordered alphabetically by terminal name.',
  };
}

export function validateServiceEnquiry(input = {}) {
  const errors = {};
  const terminalId = sanitizePlainText(input.terminalId || '', { max: 80, multiline: false });
  const enquiryType = sanitizePlainText(input.enquiryType || '', { max: 60, multiline: false });
  const serviceCategory = sanitizePlainText(input.serviceCategory || 'passenger', { max: 30, multiline: false });
  const cargoCategory = sanitizePlainText(input.cargoCategory || '', { max: 60, multiline: false });
  const preferredDate = sanitizePlainText(input.preferredDate || '', { max: 20, multiline: false });
  const jurisdiction = sanitizePlainText(input.jurisdiction || '', { max: 100, multiline: false });
  const vesselOrShipmentNote = sanitizePlainText(input.vesselOrShipmentNote || '', { max: 500 });
  const questionSummary = sanitizePlainText(input.questionSummary || '', { max: 1000 });
  const organisationLabel = sanitizePlainText(input.organisationLabel || '', { max: 120, multiline: false });

  if (!terminalId) errors.terminalId = 'Select a terminal for this enquiry.';
  if (!ENQUIRY_TYPE_SET.has(enquiryType)) errors.enquiryType = 'Select a valid enquiry type.';
  if (!['passenger', 'cargo', 'general'].includes(serviceCategory)) {
    errors.serviceCategory = 'Choose passenger, cargo, or general.';
  }
  if (serviceCategory === 'cargo' && cargoCategory && !CARGO_ID_SET.has(cargoCategory)) {
    errors.cargoCategory = 'Select an officially defined cargo category.';
  }
  if (preferredDate && !parseIsoDate(preferredDate)) {
    errors.preferredDate = 'Enter a valid date in YYYY-MM-DD format.';
  }
  if (questionSummary.length < 15) {
    errors.questionSummary = 'Describe your enquiry in at least 15 characters (without personal IDs or phone numbers).';
  }

  const combinedText = [organisationLabel, vesselOrShipmentNote, questionSummary].join(' ');
  const pii = hasForbiddenWaterwayPII(combinedText);
  if (pii.hasPII) {
    errors.pii = `Remove personal/sensitive data (${pii.reasons.join(', ')}) before saving or exporting this enquiry draft.`;
  }
  const restricted = detectRestrictedNavigationDetails(combinedText);
  if (restricted.restricted) {
    errors.restricted = `Remove restricted navigation or security details (${restricted.matches.map((m) => m.label).join(', ')}).`;
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    sanitized: {
      terminalId,
      enquiryType,
      serviceCategory,
      cargoCategory: serviceCategory === 'cargo' ? cargoCategory : '',
      preferredDate,
      jurisdiction,
      organisationLabel,
      vesselOrShipmentNote,
      questionSummary,
    },
  };
}

export function buildPrintableTerminalSummary(terminal, notices = [], { referenceDate = DEFAULT_REFERENCE_DATE } = {}) {
  if (!terminal) return '';
  const relatedNotices = notices.filter((n) => n.terminalId === terminal.id);
  const lines = [
    `# ${terminal.name} (${terminal.code || 'ID pending'})`,
    `Reference date: ${referenceDate}`,
    `Waterway: ${terminal.waterway}`,
    `Jurisdiction: ${terminal.jurisdiction} | District: ${terminal.district}`,
    `Primary Authority: ${terminal.primaryAuthority}`,
    `Multi-Agency: ${terminal.isMultiAgency ? 'Yes' : 'No'}`,
    '',
    '## Operating Authorities',
    ...(terminal.operatingAuthorities || []).map((a) => `- ${a.name} (${a.level}) — ${a.role} | ${a.officialUrl || 'Official URL pending'}`),
    '',
    '## Service Separation',
    `- Passenger Services: ${terminal.passengerServices?.available ? terminal.passengerServices.label : 'Not operated at this facility'}`,
    `- Cargo Facilities (officially listed only): ${terminal.cargoFacilities?.listed ? (terminal.cargoFacilities.cargoCategories || []).join(', ') : 'Not officially listed'}`,
    '',
    '## Provenance & Verification Dates',
    `- Official Source URL: ${terminal.officialSourceUrl || 'Pending verification'}`,
    `- Publication Date: ${terminal.publicationDate || 'Not listed'}`,
    `- Effective Date: ${terminal.effectiveDate || 'Not listed'}`,
    `- Last Verified Date: ${terminal.lastVerifiedDate || 'Not verified'}`,
    `- Freshness Status: ${terminal.freshness?.status || 'unverified'}${terminal.freshness?.isStale ? ' (STALE — verify on official portal)' : ''}`,
    `- Schedule Conflict Flag: ${terminal.hasConflict ? `YES — ${terminal.conflictDetails?.summary || 'Pending editorial review'}` : 'None flagged'}`,
    '',
    '## Tariff Schedule',
    `- ${terminal.tariffSchedule?.title || 'Tariff schedule'} (${terminal.tariffSchedule?.status || 'not_listed'})`,
    `- Effective Date: ${terminal.tariffSchedule?.effectiveDate || 'Not listed'}`,
    `- Official Link: ${terminal.tariffSchedule?.officialUrl || 'Pending verification'}`,
    '',
    '## Related Facility Notices',
    ...(relatedNotices.length > 0
      ? relatedNotices.map((n) => `- [${n.status.toUpperCase()}] ${n.title} (${n.effectiveFrom || 'date pending'} to ${n.effectiveTo || 'open'}) — ${n.officialSourceUrl || 'URL pending'}`)
      : ['- No notices in this directory extract.']),
    '',
    'Note: Civic Help Setu does not submit bookings or guarantee berth/ferry availability. Restricted navigation and security details are excluded. Always confirm live status on the official authority portal.',
  ];
  return lines.join('\n');
}

export function buildEnquiryExportMarkdown(enquiry, terminal) {
  const enquiryLabel = ENQUIRY_TYPES.find((e) => e.id === enquiry?.enquiryType)?.label || enquiry?.enquiryType || 'General enquiry';
  const lines = [
    '# Inland Waterway Service Enquiry Draft (Preparation Only)',
    '',
    '> Non-submission notice: This structured draft is prepared locally for reference. Civic Help Setu does NOT transmit or submit enquiries to any government or port authority.',
    '',
    `- Terminal: ${terminal?.name || enquiry?.terminalId || 'Not selected'}`,
    `- Waterway: ${terminal?.waterway || 'Not listed'}`,
    `- Jurisdiction / District: ${terminal?.jurisdiction || enquiry?.jurisdiction || 'Not listed'} / ${terminal?.district || 'Not listed'}`,
    `- Primary Authority: ${terminal?.primaryAuthority || 'Verify on official portal'}`,
    `- Official Portal: ${terminal?.contact?.officialPortalUrl || terminal?.officialSourceUrl || 'Not listed'}`,
    `- Enquiry Type: ${enquiryLabel}`,
    `- Service Category: ${enquiry?.serviceCategory || 'general'}`,
    enquiry?.cargoCategory ? `- Cargo Category: ${enquiry.cargoCategory}` : null,
    enquiry?.preferredDate ? `- Preferred Date: ${enquiry.preferredDate}` : null,
    enquiry?.organisationLabel ? `- Organisation / Role Label: ${enquiry.organisationLabel}` : null,
    '',
    '## Vessel / Shipment Note',
    enquiry?.vesselOrShipmentNote || 'None provided.',
    '',
    '## Enquiry Summary',
    enquiry?.questionSummary || '',
    '',
    'Privacy & safety reminder: Do not add Aadhaar, PAN, personal phone numbers, bank details, or restricted navigation/security details before sharing through an official authority channel.',
  ].filter((l) => l !== null);
  return lines.join('\n');
}

export function migrateInlandWaterwayState(rawState = null) {
  const base = {
    schemaVersion: DIRECTORY_SCHEMA_VERSION,
    consentGranted: false,
    lowBandwidth: false,
    actorId: null,
    updatedAt: '',
    enquiryDraft: {
      terminalId: '',
      enquiryType: 'cargo_handling_slot',
      serviceCategory: 'cargo',
      cargoCategory: '',
      preferredDate: '',
      jurisdiction: '',
      organisationLabel: '',
      vesselOrShipmentNote: '',
      questionSummary: '',
    },
    reviewConfirmed: false,
    savedEnquiries: [],
  };
  if (!rawState || typeof rawState !== 'object') return base;

  // Non-destructive upgrade from v0 to v1
  const draft = rawState.enquiryDraft || rawState.draft || {};
  return {
    ...base,
    schemaVersion: DIRECTORY_SCHEMA_VERSION,
    consentGranted: Boolean(rawState.consentGranted),
    lowBandwidth: Boolean(rawState.lowBandwidth),
    actorId: rawState.actorId || null,
    updatedAt: typeof rawState.updatedAt === 'string' ? rawState.updatedAt : '',
    reviewConfirmed: Boolean(rawState.reviewConfirmed),
    enquiryDraft: {
      ...base.enquiryDraft,
      terminalId: sanitizePlainText(draft.terminalId || '', { max: 80, multiline: false }),
      enquiryType: ENQUIRY_TYPE_SET.has(draft.enquiryType) ? draft.enquiryType : 'cargo_handling_slot',
      serviceCategory: ['passenger', 'cargo', 'general'].includes(draft.serviceCategory)
        ? draft.serviceCategory
        : 'cargo',
      cargoCategory: sanitizePlainText(draft.cargoCategory || '', { max: 60, multiline: false }),
      preferredDate: sanitizePlainText(draft.preferredDate || '', { max: 20, multiline: false }),
      jurisdiction: sanitizePlainText(draft.jurisdiction || '', { max: 100, multiline: false }),
      organisationLabel: sanitizePlainText(draft.organisationLabel || '', { max: 120, multiline: false }),
      vesselOrShipmentNote: sanitizePlainText(draft.vesselOrShipmentNote || '', { max: 500 }),
      questionSummary: sanitizePlainText(draft.questionSummary || '', { max: 1000 }),
    },
    savedEnquiries: Array.isArray(rawState.savedEnquiries)
      ? rawState.savedEnquiries.slice(0, 25).map((item) => ({
          id: sanitizePlainText(item.id || '', { max: 80, multiline: false }),
          createdAt: sanitizePlainText(item.createdAt || '', { max: 40, multiline: false }),
          terminalId: sanitizePlainText(item.terminalId || '', { max: 80, multiline: false }),
          enquiryType: sanitizePlainText(item.enquiryType || '', { max: 60, multiline: false }),
          serviceCategory: sanitizePlainText(item.serviceCategory || '', { max: 30, multiline: false }),
          questionSummary: sanitizePlainText(item.questionSummary || '', { max: 1000 }),
        }))
      : [],
  };
}

export function rollbackInlandWaterwayState(v1State) {
  const normalized = migrateInlandWaterwayState(v1State);
  return {
    schemaVersion: 'chs-inland-waterway/v0',
    consentGranted: normalized.consentGranted,
    lowBandwidth: normalized.lowBandwidth,
    actorId: normalized.actorId,
    updatedAt: normalized.updatedAt,
    draft: { ...normalized.enquiryDraft },
    savedEnquiries: [...normalized.savedEnquiries],
  };
}

function simpleHash(payload) {
  let h1 = 0xdeadbeef ^ payload.length;
  let h2 = 0x41c6ce57 ^ payload.length;
  for (let i = 0; i < payload.length; i += 1) {
    const ch = payload.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
}

export function computeRecordFingerprint(record) {
  return simpleHash(JSON.stringify(record || {}));
}

export function computeStableId(prefix, seed) {
  return `${prefix}-${simpleHash(String(seed || 'default'))}`;
}

export function createWaterwayGovernanceEngine({
  sources = OFFICIAL_SOURCES,
  terminals = WATERWAY_TERMINALS,
  notices = FACILITY_NOTICES,
  enforceClientPermission = false,
} = {}) {
  const sourceMap = new Map(sources.map((s) => [s.id, structuredClone(s)]));
  const terminalMap = new Map(terminals.map((t) => [t.id, structuredClone(t)]));
  const noticeMap = new Map(notices.map((n) => [n.id, structuredClone(n)]));
  const auditLog = [];

  function appendAudit({ actorRef, targetKind, targetId, decision, reason }) {
    const prevHash = auditLog.length > 0 ? auditLog[auditLog.length - 1].entryHash : 'GENESIS';
    const safeReason = minimizeForExternal(sanitizePlainText(reason || '', { max: 400, multiline: false }));
    const at = new Date().toISOString();
    const entryHash = simpleHash(`${prevHash}|${actorRef}|${targetKind}|${targetId}|${decision}|${safeReason}|${at}`);
    const entry = {
      id: `aud-${auditLog.length + 1}`,
      at,
      actorRef: sanitizePlainText(actorRef || 'reviewer', { max: 80, multiline: false }),
      targetKind,
      targetId,
      decision,
      reason: safeReason,
      prevHash,
      entryHash,
    };
    auditLog.push(entry);
    return structuredClone(entry);
  }

  return {
    getReviewQueue(actor) {
      if (enforceClientPermission) requirePermission('inlandWaterway.review', actor);
      return {
        sources: Array.from(sourceMap.values()).filter(
          (s) => s.reviewStatus !== 'approved' || s.hasConflict || (s.missingFields?.length || 0) > 0
        ),
        terminals: Array.from(terminalMap.values()).filter(
          (t) => t.hasConflict || !t.cargoFacilities?.officiallyListed
        ),
        notices: Array.from(noticeMap.values()).filter((n) => n.status === 'awaiting_verification'),
      };
    },

    moderateItem(actor, { targetKind = 'source', targetId, decision, reason, actorRef = 'reviewer' } = {}) {
      if (enforceClientPermission) requirePermission('inlandWaterway.review', actor);
      if (!MODERATION_DECISIONS.has(decision)) {
        return { ok: false, status: 400, error: 'Unsupported moderation decision.' };
      }
      const cleanReason = sanitizePlainText(reason || '', { max: 400, multiline: false });
      if (cleanReason.length < 5) {
        return { ok: false, status: 400, error: 'Provide a neutral review reason (at least 5 characters).' };
      }
      const map = targetKind === 'terminal' ? terminalMap : targetKind === 'notice' ? noticeMap : sourceMap;
      const item = map.get(targetId);
      if (!item) {
        return { ok: false, status: 404, error: 'Record not found.' };
      }
      if (decision === 'approved') {
        if (item.hasConflict) {
          return { ok: false, status: 409, error: 'Resolve open conflict flags before approving this record.' };
        }
        if (targetKind === 'source' && !isOfficialWaterwayUrl(item.url)) {
          return { ok: false, status: 409, error: 'Attach a valid official HTTPS source URL before approving.' };
        }
      }
      const next = {
        ...item,
        reviewStatus: decision,
        hasConflict: decision === 'conflicting' ? true : item.hasConflict,
      };
      if (targetKind === 'notice' && decision === 'approved' && next.status === 'awaiting_verification') {
        next.status = 'active';
      }
      map.set(targetId, next);
      const audit = appendAudit({ actorRef, targetKind, targetId, decision, reason: cleanReason });
      return { ok: true, status: 200, item: structuredClone(next), audit };
    },

    getAuditLog(actor) {
      if (enforceClientPermission) requirePermission('inlandWaterway.audit', actor);
      return auditLog.map((e) => structuredClone(e));
    },
  };
}
