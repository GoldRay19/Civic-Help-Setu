/**
 * Service layer for Inland Port Customs Facilitation Service Directory and Notice Tracker (#6227).
 *
 * Reuses repository PII detection/redaction helpers from civicService3601Module.js
 * and adds shipment-identifier / confidential commercial document guards.
 */

import {
  CUSTOMS_NOTICES,
  DOCUMENT_CHECKLIST_BY_CATEGORY,
  INLAND_PORT_FACILITIES,
  INLAND_PORT_JURISDICTIONS,
  INLAND_PORT_SCHEMA_VERSION,
  INLAND_PORT_SOURCE_REVIEW_DAYS,
  INLAND_PORT_STALE_WARNING_DAYS,
  OFFICIAL_PORTAL_SOURCES,
  PRIVATE_AGENT_SEPARATION_INFO,
  SERVICE_CATEGORIES,
} from '../data/inlandPortCustomsData.js';
import { containsSensitivePII, redactSensitiveText } from './civicService3601Module.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Patterns detecting shipment identifiers or confidential commercial records
 * that should never be entered or exported through this public guide.
 */
export const SHIPMENT_IDENTIFIER_PATTERNS = Object.freeze([
  { name: 'isoContainer', label: 'ISO container number', regex: /\b[A-Z]{4}\d{7}\b/g, replacement: '[REDACTED-CONTAINER]' },
  { name: 'billOfEntryOrShippingBill', label: 'Bill of Entry / Shipping Bill number', regex: /\b(?:BOE|BE|SB)[-\s/:]*\d{5,10}\b/gi, replacement: '[REDACTED-DECLARATION]' },
  { name: 'gstin', label: 'GSTIN', regex: /\b\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]\b/gi, replacement: '[REDACTED-GSTIN]' },
  { name: 'blOrAwb', label: 'Bill of Lading / Air Waybill reference', regex: /\b(?:B\/L|BL|AWB|MAWB|HAWB)[-\s#:]*[A-Z0-9]{6,18}\b/gi, replacement: '[REDACTED-TRANSPORT-DOC]' },
  { name: 'invoiceOrLc', label: 'Commercial invoice or LC number', regex: /\b(?:INV|INVOICE|LC)[-\s#:]*[A-Z0-9/-]{4,18}\b/gi, replacement: '[REDACTED-COMMERCIAL-DOC]' },
  { name: 'iec', label: 'Importer Exporter Code (IEC)', regex: /\bIEC[-\s#:]*[A-Z0-9]{10}\b/gi, replacement: '[REDACTED-IEC]' },
  { name: 'credential', label: 'Credential / OTP / password', regex: /\b(?:otp|password|passcode|dsc\s*pin|token\s*pin)\b/gi, replacement: '[REDACTED-CREDENTIAL]' },
]);

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return dt.getUTCFullYear() === year && dt.getUTCMonth() === month - 1 && dt.getUTCDate() === day;
}

export function isValidHttpsUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function parseIsoDateUtc(value) {
  if (!isValidIsoDate(value)) return null;
  return new Date(`${value}T00:00:00Z`);
}

function toUtcDate(asOf) {
  if (asOf instanceof Date && !Number.isNaN(asOf.getTime())) return asOf;
  if (typeof asOf === 'string' && isValidIsoDate(asOf)) return parseIsoDateUtc(asOf);
  return new Date();
}

export function detectConfidentialTradeOrPII(text) {
  if (typeof text !== 'string' || !text.trim()) {
    return { detected: false, matchedTypes: [] };
  }
  const matchedTypes = [];
  if (containsSensitivePII(text)) {
    matchedTypes.push('personal-identifier');
  }
  for (const pattern of SHIPMENT_IDENTIFIER_PATTERNS) {
    pattern.regex.lastIndex = 0;
    if (pattern.regex.test(text)) {
      matchedTypes.push(pattern.name);
    }
  }
  return {
    detected: matchedTypes.length > 0,
    matchedTypes,
  };
}

export function redactTradeAndPII(text) {
  if (typeof text !== 'string') return '';
  let output = redactSensitiveText(text);
  for (const pattern of SHIPMENT_IDENTIFIER_PATTERNS) {
    pattern.regex.lastIndex = 0;
    output = output.replace(pattern.regex, pattern.replacement);
  }
  return output.trim();
}

export function assessSourceFreshness(lastVerifiedAt, asOf = new Date()) {
  const verifiedDate = parseIsoDateUtc(lastVerifiedAt);
  if (!verifiedDate) {
    return { state: 'unknown', ageDays: null, needsReview: true, label: 'Verification date unavailable' };
  }
  const reference = toUtcDate(asOf);
  const ageDays = Math.floor((reference.getTime() - verifiedDate.getTime()) / 86400000);
  if (ageDays < 0) {
    return { state: 'future-dated', ageDays, needsReview: true, label: 'Verification date is in the future — review required' };
  }
  if (ageDays > INLAND_PORT_SOURCE_REVIEW_DAYS) {
    return { state: 'stale', ageDays, needsReview: true, label: `Stale — last verified ${ageDays} days ago` };
  }
  if (ageDays >= INLAND_PORT_STALE_WARNING_DAYS) {
    return { state: 'due-soon', ageDays, needsReview: false, label: `Review due soon (${ageDays} days old)` };
  }
  return { state: 'current-review', ageDays, needsReview: false, label: `Verified within review window (${ageDays} days ago)` };
}

export function evaluateLinkHealth(record = {}) {
  const url = record.officialSourceUrl || record.canonicalUrl || '';
  if (!isValidHttpsUrl(url)) {
    return { state: 'invalid-url', isFlagged: true, recoveryUrl: record.fallbackArchiveUrl || 'https://www.cbic.gov.in/', message: 'Official source URL is missing or does not use HTTPS.' };
  }
  if (record.linkStatus === 'broken') {
    return {
      state: 'broken',
      isFlagged: true,
      recoveryUrl: record.fallbackArchiveUrl || 'https://www.cbic.gov.in/',
      message: 'Circular link is flagged as broken. Open the issuing portal archive instead.',
    };
  }
  if (record.linkStatus === 'unavailable') {
    return {
      state: 'unavailable',
      isFlagged: true,
      recoveryUrl: record.fallbackArchiveUrl || url,
      message: 'Source feed is temporarily unavailable. Check the issuing portal directly.',
    };
  }
  return { state: 'ok', isFlagged: false, recoveryUrl: url, message: 'Official HTTPS portal link recorded.' };
}

/**
 * Evaluates a notice lifecycle strictly against `asOf`, including staged effective dates,
 * amendments, supersession, and expiry boundaries.
 */
export function evaluateNoticeLifecycle(notice, asOf = new Date()) {
  if (!notice || typeof notice !== 'object') {
    return { status: 'invalid', activeStages: [], upcomingStages: [], message: 'Notice record is invalid.' };
  }
  const refDate = toUtcDate(asOf);
  const refMs = Date.UTC(refDate.getUTCFullYear(), refDate.getUTCMonth(), refDate.getUTCDate());

  if (notice.supersededBy || notice.lifecycleStatus === 'superseded') {
    return {
      status: 'superseded',
      activeStages: [],
      upcomingStages: [],
      supersededBy: notice.supersededBy || null,
      message: notice.supersededBy
        ? `Superseded — check replacement record: ${notice.supersededBy}.`
        : 'Superseded — do not rely on this notice as current.',
    };
  }

  if (notice.expiresAt) {
    const expiry = parseIsoDateUtc(notice.expiresAt);
    if (!expiry) {
      return { status: 'invalid-date', activeStages: [], upcomingStages: [], message: 'Expiry date is invalid.' };
    }
    if (refMs > expiry.getTime()) {
      return { status: 'expired', activeStages: [], upcomingStages: [], message: `Expired on ${notice.expiresAt}.` };
    }
  }

  if (Array.isArray(notice.stagedEffectiveDates) && notice.stagedEffectiveDates.length > 0) {
    const activeStages = [];
    const upcomingStages = [];
    let hasInvalidStage = false;
    for (const stage of notice.stagedEffectiveDates) {
      const stageDate = parseIsoDateUtc(stage?.effectiveDate);
      if (!stageDate) {
        hasInvalidStage = true;
        continue;
      }
      if (refMs >= stageDate.getTime()) activeStages.push(stage);
      else upcomingStages.push(stage);
    }
    if (hasInvalidStage) {
      return { status: 'invalid-date', activeStages, upcomingStages, message: 'One or more staged effective dates are invalid.' };
    }
    if (activeStages.length === 0) {
      return {
        status: 'upcoming',
        activeStages,
        upcomingStages,
        message: `First stage takes effect on ${upcomingStages[0]?.effectiveDate}.`,
      };
    }
    if (upcomingStages.length > 0) {
      return {
        status: 'staged-partial',
        activeStages,
        upcomingStages,
        message: `${activeStages.length} stage(s) active; next stage effective ${upcomingStages[0]?.effectiveDate}.`,
      };
    }
    return {
      status: notice.amendedAt ? 'amended' : 'active',
      activeStages,
      upcomingStages: [],
      message: 'All published rollout stages have reached their effective date.',
    };
  }

  if (notice.effectiveDate) {
    const eff = parseIsoDateUtc(notice.effectiveDate);
    if (!eff) {
      return { status: 'invalid-date', activeStages: [], upcomingStages: [], message: 'Effective date is invalid.' };
    }
    if (refMs < eff.getTime()) {
      return { status: 'upcoming', activeStages: [], upcomingStages: [], message: `Upcoming — effective from ${notice.effectiveDate}.` };
    }
  }

  if (notice.lifecycleStatus === 'unknown' && !notice.effectiveDate) {
    return { status: 'unknown', activeStages: [], upcomingStages: [], message: 'Effective date unavailable — confirm with issuing portal.' };
  }

  if (notice.amendedAt) {
    return { status: 'amended', activeStages: [], upcomingStages: [], message: `Active with amendment dated ${notice.amendedAt}.` };
  }

  return { status: 'active', activeStages: [], upcomingStages: [], message: 'Current published reference.' };
}

export function validateSourceRecord(source) {
  const errors = [];
  if (!source || typeof source !== 'object' || Array.isArray(source)) return ['Source record must be an object.'];
  if (source.schemaVersion !== INLAND_PORT_SCHEMA_VERSION) errors.push('Unsupported source schema version.');
  if (!source.id || typeof source.id !== 'string') errors.push('Source ID is required.');
  if (!source.title || typeof source.title !== 'string') errors.push('Source title is required.');
  if (!source.issuingAuthority || typeof source.issuingAuthority !== 'string') errors.push('Issuing authority is required.');
  if (!isValidHttpsUrl(source.canonicalUrl)) errors.push('Canonical source URL must use HTTPS.');
  if (!isValidIsoDate(source.lastVerifiedAt)) errors.push('Valid last-verified date (YYYY-MM-DD) is required.');
  return errors;
}

export function validateFacilityRecord(facility) {
  const errors = [];
  if (!facility || typeof facility !== 'object' || Array.isArray(facility)) return ['Facility record must be an object.'];
  if (facility.schemaVersion !== INLAND_PORT_SCHEMA_VERSION) errors.push('Unsupported facility schema version.');
  if (!facility.id || typeof facility.id !== 'string') errors.push('Facility ID is required.');
  if (!facility.name || typeof facility.name !== 'string') errors.push('Facility name is required.');
  if (facility.entityKind !== 'customs-authority') errors.push('Facility directory accepts official customs authority entries only.');
  if (!facility.jurisdictionId || !facility.jurisdiction) errors.push('Jurisdiction metadata is required.');
  if (!isValidHttpsUrl(facility.officialSourceUrl)) errors.push('Official HTTPS source URL is required.');
  if (!isValidIsoDate(facility.lastVerifiedAt)) errors.push('Valid last-verified date (YYYY-MM-DD) is required.');
  if (!Array.isArray(facility.serviceScope) || facility.serviceScope.length === 0) errors.push('Service scope list is required.');
  return errors;
}

export function validateNoticeRecord(notice) {
  const errors = [];
  if (!notice || typeof notice !== 'object' || Array.isArray(notice)) return ['Notice record must be an object.'];
  if (notice.schemaVersion !== INLAND_PORT_SCHEMA_VERSION) errors.push('Unsupported notice schema version.');
  if (!notice.id || typeof notice.id !== 'string') errors.push('Notice ID is required.');
  if (!notice.title || typeof notice.title !== 'string') errors.push('Notice title is required.');
  if (!notice.jurisdictionId || !notice.issuingAuthority) errors.push('Jurisdiction and issuing authority are required.');
  if (notice.publicationDate != null && !isValidIsoDate(notice.publicationDate)) errors.push('Publication date must be YYYY-MM-DD or null.');
  if (notice.effectiveDate != null && !isValidIsoDate(notice.effectiveDate)) errors.push('Effective date must be YYYY-MM-DD or null.');
  if (notice.amendedAt != null && !isValidIsoDate(notice.amendedAt)) errors.push('Amended date must be YYYY-MM-DD or null.');
  if (!isValidIsoDate(notice.lastVerifiedAt)) errors.push('Valid last-verified date (YYYY-MM-DD) is required.');
  if (!isValidHttpsUrl(notice.officialSourceUrl)) errors.push('Official source URL must use HTTPS.');
  if (Array.isArray(notice.stagedEffectiveDates)) {
    for (const stage of notice.stagedEffectiveDates) {
      if (!stage?.label || !isValidIsoDate(stage?.effectiveDate)) {
        errors.push('Every staged effective-date entry needs a label and YYYY-MM-DD date.');
        break;
      }
    }
  }
  return errors;
}

export function parseAndValidateNoticeFeed(rawItems = []) {
  if (!Array.isArray(rawItems)) {
    return { valid: [], rejected: [{ reason: 'Feed payload must be an array.', item: rawItems }] };
  }
  const valid = [];
  const rejected = [];
  for (const item of rawItems) {
    const errors = validateNoticeRecord(item);
    if (errors.length === 0) valid.push(item);
    else rejected.push({ id: item?.id || null, errors });
  }
  return { valid, rejected };
}

export function findOverlappingJurisdictions(jurisdictionId, jurisdictions = INLAND_PORT_JURISDICTIONS) {
  if (!jurisdictionId || jurisdictionId === 'all') return [];
  const current = jurisdictions.find((j) => j.id === jurisdictionId);
  if (!current) return [];
  const overlapIds = new Set(current.overlapsWith || []);
  for (const j of jurisdictions) {
    if (j.id !== current.id && Array.isArray(j.overlapsWith) && j.overlapsWith.includes(current.id)) {
      overlapIds.add(j.id);
    }
  }
  return jurisdictions.filter((j) => overlapIds.has(j.id));
}

export function filterFacilities({
  query = '',
  jurisdictionId = 'all',
  facilityType = 'all',
  includeOverlapping = true,
  facilities = INLAND_PORT_FACILITIES,
} = {}) {
  const needle = String(query || '').trim().toLowerCase();
  const allowedJurisdictions = new Set();
  if (jurisdictionId !== 'all') {
    allowedJurisdictions.add(jurisdictionId);
    if (includeOverlapping) {
      for (const ov of findOverlappingJurisdictions(jurisdictionId)) {
        allowedJurisdictions.add(ov.id);
      }
    }
  }

  return facilities.filter((facility) => {
    if (facilityType !== 'all' && facility.facilityType !== facilityType) return false;
    if (jurisdictionId !== 'all') {
      const matchesPrimary = allowedJurisdictions.has(facility.jurisdictionId);
      const matchesOverlap = includeOverlapping
        && Array.isArray(facility.overlappingJurisdictionIds)
        && facility.overlappingJurisdictionIds.includes(jurisdictionId);
      if (!matchesPrimary && !matchesOverlap) return false;
    }
    if (!needle) return true;
    return [
      facility.name,
      facility.jurisdiction,
      facility.customsZone,
      facility.facilityType,
      ...(facility.serviceScope || []),
    ].some((value) => String(value || '').toLowerCase().includes(needle));
  });
}

export function filterNotices({
  query = '',
  jurisdictionId = 'all',
  noticeType = 'all',
  status = 'all',
  flaggedOnly = false,
  includeOverlapping = true,
  asOf = new Date(),
  notices = CUSTOMS_NOTICES,
} = {}) {
  const needle = String(query || '').trim().toLowerCase();
  const allowedJurisdictions = new Set();
  if (jurisdictionId !== 'all') {
    allowedJurisdictions.add(jurisdictionId);
    if (includeOverlapping) {
      for (const ov of findOverlappingJurisdictions(jurisdictionId)) {
        allowedJurisdictions.add(ov.id);
      }
    }
  }

  return notices
    .map((notice) => {
      const lifecycle = evaluateNoticeLifecycle(notice, asOf);
      const linkHealth = evaluateLinkHealth(notice);
      const freshness = assessSourceFreshness(notice.lastVerifiedAt, asOf);
      return { ...notice, lifecycle, linkHealth, freshness };
    })
    .filter((item) => {
      if (noticeType !== 'all' && item.noticeType !== noticeType) return false;
      if (jurisdictionId !== 'all' && !allowedJurisdictions.has(item.jurisdictionId)) return false;
      if (status !== 'all' && item.lifecycle.status !== status) return false;
      if (flaggedOnly && !item.linkHealth.isFlagged && item.lifecycle.status !== 'superseded' && !item.freshness.needsReview) {
        return false;
      }
      if (!needle) return true;
      return [
        item.title,
        item.referenceCode,
        item.summary,
        item.issuingAuthority,
        item.jurisdiction,
      ].some((value) => String(value || '').toLowerCase().includes(needle));
    });
}

export function flagBrokenAndSupersededNotices(notices = CUSTOMS_NOTICES, asOf = new Date()) {
  const brokenLinks = [];
  const unavailableSources = [];
  const supersededNotices = [];
  const staleNotices = [];

  for (const notice of notices) {
    const link = evaluateLinkHealth(notice);
    const lifecycle = evaluateNoticeLifecycle(notice, asOf);
    const freshness = assessSourceFreshness(notice.lastVerifiedAt, asOf);
    if (link.state === 'broken' || link.state === 'invalid-url') brokenLinks.push({ id: notice.id, title: notice.title, recoveryUrl: link.recoveryUrl, message: link.message });
    if (link.state === 'unavailable') unavailableSources.push({ id: notice.id, title: notice.title, recoveryUrl: link.recoveryUrl, message: link.message });
    if (lifecycle.status === 'superseded') supersededNotices.push({ id: notice.id, title: notice.title, supersededBy: lifecycle.supersededBy });
    if (freshness.needsReview) staleNotices.push({ id: notice.id, title: notice.title, ageDays: freshness.ageDays, state: freshness.state });
  }

  return { brokenLinks, unavailableSources, supersededNotices, staleNotices };
}

export function validateEnquiryDraft(draft = {}) {
  const errors = [];
  const validJurisdiction = INLAND_PORT_JURISDICTIONS.some((j) => j.id === draft.jurisdictionId);
  const validCategory = SERVICE_CATEGORIES.some((c) => c.id === draft.serviceCategory);
  if (!validJurisdiction) errors.push('Select an inland port jurisdiction or All India.');
  if (!validCategory) errors.push('Select a published service category.');

  const subject = String(draft.subject || '').trim();
  const question = String(draft.question || '').trim();
  if (subject.length < 5) errors.push('Enter a short factual subject (at least 5 characters).');
  if (question.length < 15) errors.push('Describe your general procedural question (at least 15 characters).');
  if (question.length > 1200) errors.push('Question must be 1200 characters or fewer.');

  const combined = `${subject} ${question} ${String(draft.noticeReference || '')}`;
  const privacyCheck = detectConfidentialTradeOrPII(combined);
  if (privacyCheck.detected) {
    errors.push('Remove personal identifiers, credentials, or shipment/commercial IDs (BoE, SB, container ID, GSTIN, IEC, BL/AWB, invoice/LC) before preparing this template.');
  }

  return {
    valid: errors.length === 0,
    errors,
    sensitiveContentDetected: privacyCheck.detected,
    matchedTypes: privacyCheck.matchedTypes,
  };
}

export function buildEnquiryPreparationTemplate(draft = {}, asOf = new Date()) {
  const validation = validateEnquiryDraft(draft);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors, sensitiveContentDetected: validation.sensitiveContentDetected, text: '' };
  }

  const jurisdiction = INLAND_PORT_JURISDICTIONS.find((j) => j.id === draft.jurisdictionId);
  const category = SERVICE_CATEGORIES.find((c) => c.id === draft.serviceCategory);
  const overlaps = findOverlappingJurisdictions(draft.jurisdictionId);
  const checkedItems = Array.isArray(draft.checklist) ? draft.checklist : [];
  const selectedNotice = CUSTOMS_NOTICES.find((n) => n.id === draft.noticeId) || null;
  const generatedDate = toUtcDate(asOf).toISOString().slice(0, 10);

  const lines = [
    'Civic Help Setu — Official Customs Facilitation Enquiry Preparation Template',
    'Status: User-prepared draft (NOT filed, verified, or transmitted to any authority).',
    `Prepared on: ${generatedDate}`,
    `Jurisdiction: ${jurisdiction.name} (${jurisdiction.customsZone})`,
    `Service category: ${category.label}`,
    `Subject: ${redactTradeAndPII(draft.subject)}`,
    `Notice / Circular reference (optional): ${redactTradeAndPII(draft.noticeReference || (selectedNotice ? selectedNotice.referenceCode : 'Not specified'))}`,
    '',
    'General procedural question (neutral, non-confidential):',
    redactTradeAndPII(draft.question),
    '',
  ];

  if (overlaps.length > 0) {
    lines.push(
      `Overlapping jurisdiction note: Confirm the competent station code among ${jurisdiction.name} and overlapping scope(s): ${overlaps.map((o) => o.name).join('; ')}.`,
      ''
    );
  }

  if (checkedItems.length > 0) {
    lines.push('Document preparation checklist (user-maintained):');
    for (const item of checkedItems) {
      lines.push(`- [${item.checked ? 'x' : ' '}] ${item.label}`);
    }
    lines.push('');
  }

  lines.push('Official source references to verify before sending:');
  const relevantSources = OFFICIAL_PORTAL_SOURCES.filter(
    (src) => src.jurisdictionId === draft.jurisdictionId || src.jurisdictionId === 'india-central'
  );
  for (const src of relevantSources) {
    lines.push(
      `- ${src.title} | ${src.issuingAuthority} | publication: ${src.publicationDate || 'not stated'} | effective: ${src.effectiveDate || 'not stated'} | last verified: ${src.lastVerifiedAt} | ${src.canonicalUrl}`
    );
  }

  lines.push(
    '',
    'Privacy reminder: Do NOT attach or paste Bill of Entry, Shipping Bill, container numbers, invoices, GSTIN, IEC, PAN, Aadhaar, OTPs, or passwords in public channels.',
    'Disclaimer: This template does not constitute legal or tax advice and does not indicate official status or approval.'
  );

  return { ok: true, errors: [], sensitiveContentDetected: false, text: lines.join('\n') };
}

export function buildPrintableChecklistText({
  serviceCategory = 'import-clearance',
  jurisdictionId = 'india-central',
  checkedMap = {},
  asOf = new Date(),
} = {}) {
  const category = SERVICE_CATEGORIES.find((c) => c.id === serviceCategory) || SERVICE_CATEGORIES[0];
  const jurisdiction = INLAND_PORT_JURISDICTIONS.find((j) => j.id === jurisdictionId) || INLAND_PORT_JURISDICTIONS[0];
  const items = DOCUMENT_CHECKLIST_BY_CATEGORY[category.id] || [];
  const facilities = filterFacilities({ jurisdictionId, includeOverlapping: true });
  const generatedDate = toUtcDate(asOf).toISOString().slice(0, 10);

  return [
    'Civic Help Setu — Printable Customs Facilitation Contact & Document Checklist',
    `Generated: ${generatedDate} | Jurisdiction: ${jurisdiction.name}`,
    `Service Category: ${category.label}`,
    '',
    'DOCUMENT PREPARATION CHECKLIST:',
    ...items.map((item) => `- [${checkedMap[item.id] ? 'x' : ' '}] ${item.label}${item.required ? ' (Recommended core step)' : ''}`),
    '',
    'OFFICIAL CUSTOMS AUTHORITY & PORTAL CONTACTS (Verify live hours/contacts at portal):',
    ...facilities.map((f) => `- ${f.name} [${f.facilityType.toUpperCase()}] | ${f.jurisdiction} | Source: ${f.officialSourceUrl} | Last verified: ${f.lastVerifiedAt} | Hours: ${f.operatingHours || 'Verify on official portal'}`),
    '',
    `PRIVATE CLEARING AGENTS (SEPARATE): ${PRIVATE_AGENT_SEPARATION_INFO.boundaryStatement}`,
    'DO NOT write shipment identifiers (BoE/SB/container/BL/invoice numbers) or credentials on shared copies.',
  ].join('\n');
}

/**
 * Loads the directory snapshot asynchronously so the UI can cleanly render
 * loading, ready, stale, empty, error, and unavailable-source states.
 */
export async function loadInlandPortDirectorySnapshot({ fetcher = null, asOf = new Date() } = {}) {
  if (typeof fetcher === 'function') {
    let payload;
    try {
      payload = await fetcher();
    } catch (err) {
      return {
        status: 'error',
        errorMessage: err instanceof Error ? err.message : 'Unable to retrieve customs directory data.',
        recoveryGuidance: 'Retry fetching or open the official CBIC (https://www.cbic.gov.in/) and ICEGATE (https://www.icegate.gov.in/) portals directly.',
        facilities: [],
        notices: [],
        sources: [],
        flags: { brokenLinks: [], unavailableSources: [], supersededNotices: [], staleNotices: [] },
      };
    }

    if (!payload || payload.sourceUnavailable) {
      return {
        status: 'unavailable-source',
        errorMessage: 'The upstream customs notice source is currently unavailable.',
        recoveryGuidance: 'Use the verified official portals directly (CBIC, ICEGATE, DGFT, or your zonal Commissionerate website) to confirm active notices.',
        facilities: [],
        notices: [],
        sources: OFFICIAL_PORTAL_SOURCES,
        flags: { brokenLinks: [], unavailableSources: [], supersededNotices: [], staleNotices: [] },
      };
    }

    const facilities = Array.isArray(payload.facilities) ? payload.facilities : [];
    const parsedNotices = parseAndValidateNoticeFeed(payload.notices || []);
    const sources = Array.isArray(payload.sources) ? payload.sources : OFFICIAL_PORTAL_SOURCES;

    if (facilities.length === 0 && parsedNotices.valid.length === 0) {
      return {
        status: 'empty',
        errorMessage: null,
        recoveryGuidance: 'No records matched the retrieved snapshot. Reset filters or consult the official CBIC / ICEGATE portals.',
        facilities: [],
        notices: [],
        sources,
        rejectedNotices: parsedNotices.rejected,
        flags: { brokenLinks: [], unavailableSources: [], supersededNotices: [], staleNotices: [] },
      };
    }

    const flags = flagBrokenAndSupersededNotices(parsedNotices.valid, asOf);
    const hasStale = sources.some((s) => assessSourceFreshness(s.lastVerifiedAt, asOf).needsReview) || flags.staleNotices.length > 0;
    return {
      status: hasStale ? 'stale' : 'ready',
      errorMessage: null,
      recoveryGuidance: hasStale ? 'One or more sources are past their review window. Confirm directly on the issuing portal.' : null,
      facilities,
      notices: parsedNotices.valid,
      sources,
      rejectedNotices: parsedNotices.rejected,
      flags,
    };
  }

  const flags = flagBrokenAndSupersededNotices(CUSTOMS_NOTICES, asOf);
  const hasStale = OFFICIAL_PORTAL_SOURCES.some((s) => assessSourceFreshness(s.lastVerifiedAt, asOf).needsReview) || flags.staleNotices.length > 0;
  return {
    status: hasStale ? 'stale' : 'ready',
    errorMessage: null,
    recoveryGuidance: hasStale ? 'Some zonal references are past their 90-day review window. Verify current rules directly on the issuing official portal.' : null,
    facilities: INLAND_PORT_FACILITIES,
    notices: CUSTOMS_NOTICES,
    sources: OFFICIAL_PORTAL_SOURCES,
    rejectedNotices: [],
    flags,
  };
}
