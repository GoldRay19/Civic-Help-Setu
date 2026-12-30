/**
 * @file privacy.js
 * @description Official-URL allowlist validation, emergency shortcode checks,
 * PII/secret redaction, CWE-1236 CSV neutralization, public/private record isolation,
 * and prohibited chemical-handling instruction guardrails for Issue #8033.
 * Reuses repository-shared dataMinimization.js and safeContent.js helpers.
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, safeTelHref, sanitizePlainText } from '../../utils/safeContent.js';
import { STATUTORY_EMERGENCY_SHORTCODES } from './schema.js';

export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  // Central emergency, disaster management & alert portals
  'www.mha.gov.in',
  'ndmindia.mha.gov.in',
  'www.ndma.gov.in',
  'ndma.gov.in',
  'sachet.ndma.gov.in',
  // Environment, pollution control & industrial safety frameworks
  'moef.gov.in',
  'parivesh.nic.in',
  'cpcb.gov.in',
  'airquality.cpcb.gov.in',
  'dgfasli.gov.in',
  'caqm.nic.in',
  // Official government directories & grievance escalation
  'igod.gov.in',
  'lgdirectory.gov.in',
  'www.india.gov.in',
  'pgportal.gov.in',
  // Verified State / UT pollution control boards, SDMAs & safety directorates
  'dpcc.delhi.gov.in',
  'ddma.delhi.gov.in',
  'labour.delhi.gov.in',
  'www.mpcb.gov.in',
  'mpcb.gov.in',
  'msdma.maharashtra.gov.in',
  'labour.maharashtra.gov.in',
  'www.tnpcb.gov.in',
  'tnsmart.tn.gov.in',
  'gpcb.gujarat.gov.in',
  'www.gsdma.org',
  'www.uppcb.com',
  'rahat.up.nic.in',
  'wbpcb.gov.in',
  'wbdmd.gov.in',
  'kspcb.gov.in',
  'ksndmc.org',
  'hspcb.gov.in',
  'www.osdma.org',
  'asdma.assam.gov.in',
  'sdma.kerala.gov.in',
]);

const ALLOWED_HOST_SET = new Set(ALLOWED_OFFICIAL_HOSTS);
const EMERGENCY_SHORTCODE_SET = new Set(STATUTORY_EMERGENCY_SHORTCODES);

const DOMAIN_SENSITIVE_PATTERNS = Object.freeze([
  {
    id: 'otp_secret',
    label: 'OTP / PIN / password / token',
    regex: /\b(otp|pin|passcode|password|mpin|secret|bearer)\s*[:=-]?\s*[a-zA-Z0-9._~+@#*-]{3,32}\b/gi,
    replacement: '$1 [REDACTED]',
  },
  {
    id: 'aadhaar_vid',
    label: 'Aadhaar or VID-like number',
    regex: /\b(?:\d{4}[\s-]){3}\d{4}\b|\b\d{16}\b|\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED-ID-NUMBER]',
  },
  {
    id: 'labeled_ref',
    label: 'Case / FIR / medical / complaint reference',
    regex:
      /\b(fir|mlc|case|complaint|ticket|ack|acknowledgement|mrn|uhid|abha|ration|employee)\s*(?:no\.?|number|id|#)?\s*[:=-]\s*[a-zA-Z0-9/-]{3,32}\b/gi,
    replacement: '$1 [REDACTED-REF]',
  },
  {
    id: 'bank_account',
    label: 'Long numeric identifier (9–18 digits)',
    regex: /\b\d{9,18}\b/g,
    replacement: '[REDACTED-NUMBER]',
  },
  {
    id: 'labeled_person',
    label: 'Named individual',
    regex: /\b((?:my name is)\s+|(?:name|victim|patient|caller|witness|complainant)\s*[:=-]\s*)[A-Za-z][A-Za-z'-]*(?:\s+[A-Za-z][A-Za-z'-]*){0,3}/gi,
    replacement: '$1[REDACTED-NAME]',
  },
]);

/**
 * Matches actionable chemical-handling, neutralisation, decontamination-agent,
 * or site-entry instructions that this hub strictly forbids.
 */
const PROHIBITED_INSTRUCTION_PATTERNS = Object.freeze([
  /\b(neutrali[sz]e|neutrali[sz]ation\s+(?:with|using|step|procedure|guide|agent|recipe))\b/i,
  /\b(pour|apply|add|mix|spray|douse|sprinkle)\s+(?:bleach|ammonia|baking\s+soda|vinegar|acid|alkali|lime|caustic|soda\s+ash|sand\s+and\s+chemical|foam|solvent|chlorine|hydrogen\s+peroxide)\b/i,
  /\b(contain|absorb|mop\s+up|scoop\s+up|collect|bag|dispose\s+of|pump\s+out|transfer)\s+(?:the\s+)?(?:chemical|spill|leak|sludge|drum|cylinder|residue|material)\b/i,
  /\b(enter|re-?enter|go\s+inside|walk\s+into|access)\s+(?:the\s+)?(?:plant|factory|site|unit|zone|facility|building|premises)\s+(?:to|and|with|wearing)\b/i,
  /\b(shut\s+off|close|turn\s+off|open|vent|purge|tighten|seal|plug|patch)\s+(?:the\s+)?(?:chemical|gas|ammonia|chlorine|pressure|pipeline|tank|cylinder|reactor|valve)\b/i,
  /\b(administer|give|inject|take)\s+(?:an?\s+)?(?:antidote|atropine|oxygen\s+dos|chelating|medication\s+dos)\b/i,
  /\b(?:dosage|ppm\s+exposure\s+limit\s+calculation|scrubber\s+recipe|diy\s+respirator|improvised\s+gas\s+mask)\b/i,
]);

export function validateOfficialUrl(rawUrl) {
  if (rawUrl === null || rawUrl === undefined || rawUrl === '') {
    return { valid: false, normalizedUrl: null, reason: 'URL not provided.' };
  }
  const safe = safeHttpUrl(rawUrl);
  if (!safe) {
    return { valid: false, normalizedUrl: null, reason: 'URL is malformed or uses a disallowed scheme or credentials.' };
  }
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') {
      return { valid: false, normalizedUrl: null, reason: 'Only HTTPS official URLs are permitted.' };
    }
    const hostname = parsed.hostname.toLowerCase();
    if (!ALLOWED_HOST_SET.has(hostname)) {
      return { valid: false, normalizedUrl: null, reason: `Host "${hostname}" is not on the verified official allowlist.` };
    }
    return { valid: true, normalizedUrl: parsed.href, hostname, reason: null };
  } catch {
    return { valid: false, normalizedUrl: null, reason: 'Could not parse URL.' };
  }
}

export function getSafeOfficialHref(rawUrl) {
  const check = validateOfficialUrl(rawUrl);
  return check.valid ? check.normalizedUrl : '';
}

export function getSafeEmergencyTelHref(shortcode) {
  const text = String(shortcode ?? '').trim();
  if (!EMERGENCY_SHORTCODE_SET.has(text)) return '';
  return safeTelHref(text);
}

export function getDisplayUrlForSharing(rawUrl) {
  const check = validateOfficialUrl(rawUrl);
  if (!check.valid) return '';
  return stripUrlForSharing(check.normalizedUrl);
}

export function detectSensitiveData(text) {
  if (typeof text !== 'string' || !text.trim()) return [];
  const findings = [];
  const baseRedacted = minimizeForExternal(text);
  if (baseRedacted !== text) {
    findings.push('Personal contact, identity, location, or secret pattern');
  }
  for (const rule of DOMAIN_SENSITIVE_PATTERNS) {
    rule.regex.lastIndex = 0;
    if (rule.regex.test(text)) {
      findings.push(rule.label);
    }
  }
  return Array.from(new Set(findings));
}

export function redactSensitiveText(text, { max = 1200 } = {}) {
  const cleaned = sanitizePlainText(text, { max, multiline: true });
  if (!cleaned) return { redacted: '', findings: [], changed: false };
  const findings = detectSensitiveData(cleaned);
  let output = minimizeForExternal(cleaned);
  for (const rule of DOMAIN_SENSITIVE_PATTERNS) {
    rule.regex.lastIndex = 0;
    output = output.replace(rule.regex, rule.replacement);
  }
  output = output.replace(/\s{2,}/g, ' ').trim();
  return {
    redacted: output,
    findings,
    changed: output !== cleaned,
  };
}

export function detectProhibitedHandlingTerms(text) {
  if (typeof text !== 'string' || !text.trim()) return [];
  const matches = [];
  for (const pattern of PROHIBITED_INSTRUCTION_PATTERNS) {
    const match = text.match(pattern);
    if (match) matches.push(match[0]);
  }
  return matches;
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) and safely quotes CSV cells.
 */
export function escapeCsvCell(value) {
  let str = value === null || value === undefined ? '' : String(value);
  str = sanitizePlainText(str, { max: 2000, multiline: false });
  if (/^[\s]*[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

/**
 * Strict projection for public source catalog exports.
 * Rejects any record marked non-public, user-submitted, containing sensitive patterns,
 * or carrying a non-allowlisted URL.
 */
export function toPublicSourceRecord(record) {
  if (!record || typeof record !== 'object') return null;
  if (record.isPublicView === false || record.userSubmitted === true) return null;
  if (record.userNotes || record.personalNotes) return null;

  const urlCheck = record.url ? validateOfficialUrl(record.url) : { valid: true, normalizedUrl: '' };
  if (record.url && !urlCheck.valid) return null;

  const fieldsToScan = [
    record.id,
    record.title,
    record.authority,
    record.jurisdiction,
    record.notes,
    record.conflictOrGapNote,
  ].filter(Boolean).join(' | ');

  if (detectSensitiveData(fieldsToScan).length > 0) return null;
  if (detectProhibitedHandlingTerms(fieldsToScan).length > 0) return null;

  return {
    id: sanitizePlainText(record.id, { max: 80, multiline: false }),
    title: sanitizePlainText(record.title, { max: 200, multiline: false }),
    authority: sanitizePlainText(record.authority, { max: 200, multiline: false }),
    tier: sanitizePlainText(record.tier, { max: 40, multiline: false }),
    jurisdiction: sanitizePlainText(record.jurisdiction, { max: 160, multiline: false }),
    url: urlCheck.normalizedUrl || '',
    publicationDate: record.publicationDate || '',
    lastVerifiedDate: record.lastVerifiedDate || '',
    verificationStatus: sanitizePlainText(record.verificationStatus, { max: 40, multiline: false }),
    conflictOrGapNote: sanitizePlainText(record.conflictOrGapNote || '', { max: 400, multiline: false }),
  };
}
