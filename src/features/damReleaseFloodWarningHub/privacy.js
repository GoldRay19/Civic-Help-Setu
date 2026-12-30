/**
 * Privacy minimization, official-URL allowlisting, public-release gating, and
 * sensitive-infrastructure redaction guards for Issue #8096.
 *
 * Reuses repository-standard helpers from src/utils/safeContent.js and
 * src/utils/dataMinimization.js so dynamic content remains safe plain text.
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, safeTelHref, sanitizePlainText } from '../../utils/safeContent.js';
import { APPROVAL_STATUS } from './schema.js';

export const SAFE_TEXT_MAX_LENGTH = 640;

/**
 * Allowlist of official government/regulator domains verified in this repository.
 * Maintainers must verify HTTPS support and domain ownership before adding hosts.
 */
export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  'sachet.ndma.gov.in',
  'ndma.gov.in',
  'ndmindia.mha.gov.in',
  'ndrf.gov.in',
  'cwc.gov.in',
  'jalshakti-dowr.gov.in',
  'indiawris.gov.in',
  'mausam.imd.gov.in',
  '112.gov.in',
  'pgportal.gov.in',
  'www.india.gov.in',
  'msdma.maharashtra.gov.in',
  'wrd.maharashtra.gov.in',
  'ksndmc.org',
  'waterresources.karnataka.gov.in',
  'rahat.up.nic.in',
  'irrigation.up.gov.in',
  'revenue.punjab.gov.in',
  'irrigation.punjab.gov.in',
  'www.osdma.org',
  'revenue.odisha.gov.in',
  'sdma.kerala.gov.in',
  'asdma.assam.gov.in',
  'wbdmd.gov.in',
  'www.gsdma.org',
  'tnsmart.tn.gov.in',
  'usdma.uk.gov.in',
  'hpsdma.nic.in',
  'bsdma.bihar.gov.in',
  'dmrelief.rajasthan.gov.in',
  'apsdma.ap.gov.in',
]);

const ALLOWED_HOST_SET = new Set(ALLOWED_OFFICIAL_HOSTS);

const EXTRA_PII_PATTERNS = [
  { id: 'upi', pattern: /\b[A-Za-z0-9._-]{2,64}@(?:upi|ybl|okaxis|okhdfcbank|okicici|oksbi|paytm|ibl|axl)\b/gi, label: '[REDACTED_UPI]' },
  { id: 'ifsc', pattern: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g, label: '[REDACTED_IFSC]' },
  { id: 'vehicle_plate', pattern: /\b[A-Z]{2}[\s-]?\d{1,2}[\s-]?[A-Z]{1,3}[\s-]?\d{4}\b/gi, label: '[REDACTED_VEHICLE]' },
  { id: 'vid_16', pattern: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, label: '[REDACTED_ID]' },
  { id: 'labeled_name', pattern: /\b(?:citizen|resident|owner|caller|reporter|officer)\s*name\s*[:=]\s*[A-Za-z][A-Za-z .'-]{1,40}/gi, label: '[REDACTED_NAME]' },
];

const INFRASTRUCTURE_REDACTION_RULES = [
  {
    id: 'control_system',
    pattern:
      /\b(?:scada|plc|rtu|telemetry|gate\s+control|spillway\s+override|valve\s+control)\s*(?:password|passcode|pin|key|login|credential|token|ip|port|override|bypass|endpoint)[^.;\n]{0,90}/gi,
    replacement: '[control-system detail omitted]',
  },
  {
    id: 'structural_defect',
    pattern:
      /\b(?:piping|seepage|boil|crack|fissure|under-?seepage|uplift)\s+(?:coordinate|coord|location|depth|width|opening|rate\s+at|at\s+chainage|near\s+gallery)[^.;\n]{0,90}/gi,
    replacement: '[sensitive infrastructure detail omitted]',
  },
  {
    id: 'failure_threshold',
    pattern:
      /\b(?:overtopping|breach|collapse|failure|buckling|slip)\s+(?:threshold|level|head|load|capacity|time|factor)\s*(?:is|of|=|:)?\s*\d+(?:\.\d+)?\s*(?:m|cm|mm|cumecs?|cusecs?|kN|MN|MPa|hrs?|hours?|mins?|minutes?)?\b/gi,
    replacement: '[restricted failure threshold omitted]',
  },
  {
    id: 'internal_code',
    pattern: /\b(?:DSO|NDSA|NDT|DRIP|EAP)[-\s/#:]*(?:VUL|DEF|CRK|FLW|SEC|OVT|FAIL|INT)[A-Z0-9-/]*/gi,
    replacement: '[internal code omitted]',
  },
  {
    id: 'security_gap',
    pattern:
      /\b(?:perimeter|fence|cctv|camera|siren|guard|patrol|gate|access\s+tunnel|gallery|control\s+room)\s+(?:blind\s+spot|unmonitored|unmanned|gap|weak\s+point|bypass|offline\s+schedule|key\s+location|layout|pin|code)[^.;\n]{0,90}/gi,
    replacement: '[security-sensitive detail omitted]',
  },
];

/**
 * Redacts operational infrastructure details that must never appear in public notices.
 */
export function redactSensitiveInfrastructure(input) {
  if (typeof input !== 'string') {
    return { text: '', redactedRules: [], wasRedacted: false };
  }
  let text = input;
  const redactedRules = [];
  for (const rule of INFRASTRUCTURE_REDACTION_RULES) {
    rule.pattern.lastIndex = 0;
    if (rule.pattern.test(text)) {
      redactedRules.push(rule.id);
      rule.pattern.lastIndex = 0;
      text = text.replace(rule.pattern, rule.replacement);
    }
  }
  return { text, redactedRules, wasRedacted: redactedRules.length > 0 };
}

/**
 * Applies plain-text sanitization, PII minimization, and dam infrastructure redaction.
 */
export function sanitizePublicText(input, maxLength = SAFE_TEXT_MAX_LENGTH) {
  if (typeof input !== 'string') {
    return { text: '', piiRedacted: false, securityRedacted: false, redactedRules: [] };
  }

  const base = sanitizePlainText(input, { max: Math.max(maxLength * 2, 1200), multiline: false });
  let piiText = minimizeForExternal(base);
  const extraTriggered = [];
  for (const rule of EXTRA_PII_PATTERNS) {
    rule.pattern.lastIndex = 0;
    if (rule.pattern.test(piiText)) {
      extraTriggered.push(rule.id);
      rule.pattern.lastIndex = 0;
      piiText = piiText.replace(rule.pattern, rule.label);
    }
  }
  const piiRedacted = piiText !== base;

  const infra = redactSensitiveInfrastructure(piiText);
  const bounded =
    maxLength > 0 && infra.text.length > maxLength
      ? `${infra.text.slice(0, maxLength).trimEnd()}…`
      : infra.text;

  return {
    text: bounded,
    piiRedacted,
    securityRedacted: infra.wasRedacted,
    redactedRules: [...extraTriggered, ...infra.redactedRules],
  };
}

/**
 * Validates that a URL is credential-free HTTPS and hosted on an allowlisted
 * official government/regulator domain. Query/fragment values are stripped.
 */
export function validateOfficialSourceUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return { valid: false, url: null, hostname: null, reason: 'missing' };
  }
  const normalized = safeHttpUrl(rawUrl);
  if (!normalized) {
    return { valid: false, url: null, hostname: null, reason: 'malformed_or_unsafe' };
  }
  try {
    const parsed = new URL(normalized);
    if (parsed.protocol !== 'https:') {
      return { valid: false, url: null, hostname: null, reason: 'non_https' };
    }
    const hostname = parsed.hostname.toLowerCase();
    if (!ALLOWED_HOST_SET.has(hostname)) {
      return { valid: false, url: null, hostname, reason: 'host_not_allowlisted' };
    }
    const stripped = stripUrlForSharing(parsed.href);
    return { valid: Boolean(stripped), url: stripped || null, hostname, reason: stripped ? null : 'malformed_or_unsafe' };
  } catch {
    return { valid: false, url: null, hostname: null, reason: 'malformed_or_unsafe' };
  }
}

/**
 * Permits ONLY short national emergency/control-room numbers (3–6 digits such as
 * 112, 1070, 1077) or toll-free 1800 numbers. Personal mobile and arbitrary local
 * landline numbers are blocked to avoid invented or private contacts.
 */
export function isAllowedPublicHelpline(value) {
  if (typeof value !== 'string') return false;
  const compact = value.trim().replace(/[\s-]/g, '');
  if (/^\d{3,6}$/.test(compact)) return true;
  if (/^1800\d{6,7}$/.test(compact)) return true;
  return false;
}

/**
 * Builds a safe tel: URI only if the number passes the public helpline allowlist.
 */
export function safePublicHelplineHref(value) {
  if (!isAllowedPublicHelpline(value)) return '';
  return safeTelHref(value);
}

/**
 * Enforces the public-release gate: unpublished drafts, internal notes, or
 * restricted notices are never rendered or cached.
 */
export function isPubliclyApprovedNotice(raw) {
  if (!raw || typeof raw !== 'object') return false;
  if (raw.restricted === true) return false;
  if (raw.publicReleaseApproved !== true) return false;
  if (raw.approvalStatus !== APPROVAL_STATUS) return false;
  return true;
}

/**
 * Creates a strictly minimized, redacted public-only record safe for offline cache.
 */
export function toOfflineCacheNotice(notice) {
  if (!notice || typeof notice !== 'object') return null;
  if (!isPubliclyApprovedNotice(notice)) return null;
  const checkedUrl = validateOfficialSourceUrl(notice.sourceUrl);
  return {
    id: sanitizePlainText(notice.id, { max: 80, multiline: false }),
    damId: sanitizePlainText(notice.damId, { max: 60, multiline: false }),
    damName: sanitizePublicText(notice.damName, 140).text,
    authority: sanitizePublicText(notice.authority, 160).text,
    riverBasin: sanitizePublicText(notice.riverBasin, 100).text,
    stateCode: sanitizePlainText(notice.stateCode, { max: 8, multiline: false }),
    district: sanitizePublicText(notice.district, 80).text,
    affectedDistricts: Array.isArray(notice.affectedDistricts)
      ? notice.affectedDistricts.slice(0, 12).map((d) => sanitizePublicText(String(d), 80).text).filter(Boolean)
      : [],
    jurisdiction: sanitizePublicText(notice.jurisdiction, 180).text,
    noticeType: notice.noticeType,
    alertLevel: notice.alertLevel,
    status: notice.status,
    evacuationRequired: Boolean(notice.evacuationRequired),
    releaseStatus: sanitizePlainText(notice.releaseStatus || 'unspecified', { max: 40, multiline: false }),
    revision: Number.isInteger(notice.revision) && notice.revision > 0 ? notice.revision : 1,
    supersedesNoticeId: notice.supersedesNoticeId ? sanitizePlainText(notice.supersedesNoticeId, { max: 80, multiline: false }) : null,
    supersededByNoticeId: notice.supersededByNoticeId ? sanitizePlainText(notice.supersededByNoticeId, { max: 80, multiline: false }) : null,
    withdrawalReason: notice.withdrawalReason ? sanitizePublicText(notice.withdrawalReason, 240).text : null,
    publishedAt: notice.publishedAt,
    lastVerifiedDate: notice.lastVerifiedDate || null,
    expiresAt: notice.expiresAt || null,
    sourceUrl: checkedUrl.valid ? checkedUrl.url : null,
    sourceStatus: checkedUrl.valid && notice.sourceStatus !== 'unavailable' ? (notice.sourceStatus || 'available') : 'unavailable',
    isIllustrative: Boolean(notice.isIllustrative),
    approvalStatus: APPROVAL_STATUS,
    publicReleaseApproved: true,
    plainSummary: sanitizePublicText(notice.plainSummary?.en || notice.summary || '', 420).text,
  };
}

/**
 * Generates a strictly local, redacted correction draft for maintainer review.
 * Never published publicly (`isPublicView: false`) and never transmitted.
 */
export function buildRedactedCorrectionDraft({ sourceId, reason, observedDate, proposedUrl, summary, generatedAt }) {
  const safeSummary = sanitizePublicText(summary || '', 500);
  const safeSourceId = sanitizePlainText(sourceId || '', { max: 100, multiline: false });
  const checkedUrl = proposedUrl && proposedUrl.trim() ? validateOfficialSourceUrl(proposedUrl) : { valid: true, url: null, reason: null };

  return {
    isPublicView: false,
    schema: 'chs_dam_release_correction_draft_v1',
    generatedAt: generatedAt || new Date().toISOString().slice(0, 10),
    sourceId: safeSourceId,
    reason,
    observedDate: observedDate || null,
    proposedOfficialUrl: checkedUrl.valid ? checkedUrl.url : null,
    urlRejectedReason: checkedUrl.valid ? null : checkedUrl.reason,
    redactedSummary: safeSummary.text,
    wasRedacted: safeSummary.piiRedacted || safeSummary.securityRedacted,
    redactedRules: safeSummary.redactedRules,
    note: 'Local draft only. Do not include personal data, control-room procedures, or internal infrastructure details.',
  };
}
