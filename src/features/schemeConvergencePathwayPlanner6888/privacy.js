/**
 * @file privacy.js
 * @description Data-minimization, PII detection/redaction, official-host URL allowlist,
 * CWE-1236 CSV neutralization, and private/public boundary helpers for Issue #6888.
 *
 * Reuses repository-standard utilities from `src/utils/dataMinimization.js` and
 * `src/utils/safeContent.js` without modifying them.
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

/**
 * Explicitly verified official Indian government / statutory portal hostnames.
 * Add a hostname ONLY after confirming HTTPS access and official government ownership.
 */
export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  // Central portals & statutory frameworks
  'www.myscheme.gov.in',
  'myscheme.gov.in',
  'india.gov.in',
  'services.india.gov.in',
  'dbtbharat.gov.in',
  'pfms.nic.in',
  'pfms.gov.in',
  'myaadhaar.uidai.gov.in',
  'csc.gov.in',
  'findmycsc.nic.in',
  'web.umang.gov.in',
  'umang.gov.in',
  'lgdirectory.gov.in',
  'igod.gov.in',
  'pgportal.gov.in',
  'rtionline.gov.in',
  'nalsa.gov.in',

  // Central scheme portals
  'pmjay.gov.in',
  'beneficiary.nha.gov.in',
  'cgrms.pmjay.gov.in',
  'www.pmkisan.gov.in',
  'pmkisan.gov.in',
  'nfsa.gov.in',
  'awaassoft.pmayg.dord.gov.in',
  'dashboard.pmayg.dord.gov.in',
  'pmay-urban.gov.in',
  'pmaymis.gov.in',
  'nrega.dord.gov.in',
  'nrega.nic.in',
  'nsap.dord.gov.in',
  'nsap.nic.in',
  'eshram.gov.in',
  'scholarships.gov.in',
  'pmsvanidhi.mohua.gov.in',
  'www.swavlambancard.gov.in',
  'swavlambancard.gov.in',
  'depwd.gov.in',

  // State / UT verified portals
  'aaplesarkar.maharashtra.gov.in',
  'grievances.maharashtra.gov.in',
  'sevasindhu.karnataka.gov.in',
  'arogya.karnataka.gov.in',
  'janaspandana.karnataka.gov.in',
  'cmhelpline.tn.gov.in',
  'cmhelpline.tnega.gov.in',
  'jansunwai.up.nic.in',
  'jankalyan.rajasthan.gov.in',
  'sampark.rajasthan.gov.in',
  'swagat.gujarat.gov.in',
  'pgms.delhi.gov.in',
  'edistrict.delhigovt.nic.in',
  'lokshikayat.bihar.gov.in',
  'cmhelpline.mp.gov.in',
  'bsk.wb.gov.in',
  'cmo.kerala.gov.in',
  'janasunani.odisha.gov.in',
  'connect.punjab.gov.in',
  'scholarships.punjab.gov.in',
  'sewasetu.assam.gov.in',
  'cmhelpline.hp.gov.in',
  'cgstate.gov.in',
  'prajavani.telangana.gov.in',
  'aahar.jharkhand.gov.in',
]);

const ALLOWED_HOST_SET = new Set(ALLOWED_OFFICIAL_HOSTS);

/**
 * Domain-specific redaction rules applied on top of `minimizeForExternal` for
 * user-supplied free text (never applied to curated static official descriptions).
 */
const DOMAIN_PII_PATTERNS = Object.freeze([
  // IFSC codes (4 uppercase letters + 0 + 6 alphanumeric)
  { id: 'IFSC', re: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, replacement: '[REDACTED_IFSC]' },
  // UPI handles (avoid double-matching already redacted emails)
  { id: 'UPI', re: /\b[a-z0-9._-]{2,}@[a-z]{2,}\b/gi, replacement: '[REDACTED_UPI]' },
  // Labelled bank account / ration card / UAN / e-Shram / family ID numbers
  {
    id: 'SCHEME_ID',
    re: /\b(?:a\/c|acct|account|bank|ifsc|uan|eshram|e-shram|ration|bpl|apl|nfsa|family\s*id|ppp|samagra|jan\s*aadhaar|beneficiary|abha|pmjay|udid|npci|dbt|application|acknowledg(?:e)?ment|ref(?:erence)?)\s*(?:no\.?|number|id|#|:|-)?\s*[A-Z0-9][A-Z0-9/-]{5,22}\b/gi,
    replacement: '[REDACTED_SCHEME_ID]',
  },
  // Standalone long digit strings (9-18 digits: bank accounts, UAN, ration card numbers)
  { id: 'LONG_NUMBER', re: /(?<![\dA-Za-z])\d{9,18}(?![\dA-Za-z])/g, replacement: '[REDACTED_NUMBER]' },
  // Exact currency/income amounts (minimise sensitive financial disclosure in drafts)
  {
    id: 'INCOME_AMOUNT',
    re: /(?:₹|\bRs\.?|\bINR)\s*\d[\d,]*(?:\.\d{1,2})?/gi,
    replacement: '[REDACTED_AMOUNT]',
  },
  // OTP phrases
  { id: 'OTP', re: /\botp\s*(?:is|:|=|-)?\s*\d{4,8}\b/gi, replacement: '[REDACTED_OTP]' },
]);

/**
 * Validates that a URL uses HTTPS, has no embedded credentials/control chars,
 * and belongs to an explicitly allowlisted official government host.
 * Returns normalized origin + pathname + search-free string, or '' if rejected.
 * @param {unknown} rawUrl
 * @returns {string}
 */
export function safeOfficialUrl(rawUrl) {
  const safe = safeHttpUrl(rawUrl);
  if (!safe) return '';
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') return '';
    const hostname = parsed.hostname.toLowerCase();
    if (!ALLOWED_HOST_SET.has(hostname)) return '';
    // Keep clean canonical path without query/fragment leakage when possible
    return stripUrlForSharing(parsed.href) || '';
  } catch {
    return '';
  }
}

/**
 * Detects whether user-supplied free text appears to contain sensitive personal data.
 * Returns human-readable category labels (never echoes back the matched value).
 * @param {unknown} rawText
 * @returns {string[]}
 */
export function detectSensitivePatterns(rawText) {
  if (typeof rawText !== 'string' || !rawText.trim()) return [];
  const clean = sanitizePlainText(rawText, { max: 2000, multiline: true });
  const hits = new Set();

  if (minimizeForExternal(clean) !== clean) {
    if (/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(clean)) hits.add('email address');
    if (/(?<![\d])(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/.test(clean)) hits.add('phone number');
    if (/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/.test(clean)) hits.add('Aadhaar-like 12-digit number');
    if (/\b[A-Z]{5}[0-9]{4}[A-Z]\b/i.test(clean)) hits.add('PAN-like identifier');
    if (/\b(?:[A-Z]{3}[0-9]{7}|[A-PR-WY][0-9]{7})\b/i.test(clean)) hits.add('voter/passport-like ID');
    if (/\b(?:SRV|GRV|TKN)-[A-Z0-9-]{4,}\b/i.test(clean)) hits.add('application reference ID');
    if (/-?\d{1,3}\.\d{3,}\s*,\s*-?\d{1,3}\.\d{3,}/.test(clean)) hits.add('exact GPS coordinates');
    if (/\b(?:Bearer|eyJ|sk_|pk_|AIza|password|secret|token|api[_-]?key)/i.test(clean)) {
      hits.add('credential/token');
    }
    if (hits.size === 0) hits.add('personal identifier');
  }

  for (const rule of DOMAIN_PII_PATTERNS) {
    rule.re.lastIndex = 0;
    if (rule.re.test(clean)) {
      if (rule.id === 'IFSC') hits.add('bank IFSC code');
      else if (rule.id === 'UPI') hits.add('UPI handle');
      else if (rule.id === 'SCHEME_ID') hits.add('scheme/bank/ration/family ID');
      else if (rule.id === 'LONG_NUMBER') hits.add('account or ID number');
      else if (rule.id === 'INCOME_AMOUNT') hits.add('exact monetary/income amount');
      else if (rule.id === 'OTP') hits.add('OTP code');
    }
    rule.re.lastIndex = 0;
  }

  return Array.from(hits);
}

/**
 * Strips HTML/control characters and redacts secrets, PII, and scheme/bank IDs from
 * user-supplied free text before rendering previews or generating local drafts.
 * @param {unknown} rawText
 * @param {number} [maxLength]
 * @returns {{ redacted: string, flaggedCategories: string[], wasRedacted: boolean }}
 */
export function redactUserText(rawText, maxLength = 900) {
  const clean = sanitizePlainText(rawText, { max: maxLength, multiline: true });
  if (!clean) {
    return { redacted: '', flaggedCategories: [], wasRedacted: false };
  }

  const flaggedCategories = detectSensitivePatterns(clean);
  let out = minimizeForExternal(clean);
  for (const rule of DOMAIN_PII_PATTERNS) {
    rule.re.lastIndex = 0;
    out = out.replace(rule.re, rule.replacement);
    rule.re.lastIndex = 0;
  }

  return {
    redacted: out.slice(0, maxLength),
    flaggedCategories,
    wasRedacted: out !== clean || flaggedCategories.length > 0,
  };
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) and formats an RFC-4180 CSV cell.
 * @param {unknown} value
 * @returns {string}
 */
export function neutralizeCsvCell(value) {
  const raw = value === null || value === undefined ? '' : String(value);
  const clean = sanitizePlainText(raw, { max: 1000, multiline: false });
  const needsPrefix = /^[=+\-@\t\r]/.test(clean) || /^\s+[=+\-@]/.test(clean);
  const safe = needsPrefix ? `'${clean}` : clean;
  return `"${safe.replaceAll('"', '""')}"`;
}

/**
 * Explicit allowlist projection for exporting public catalog source rows.
 * Never includes user input or internal state.
 * @param {object} source
 * @param {{ status: string, ageDays: number | null }} freshness
 * @returns {object}
 */
export function toPublicSourceRecord(source, freshness) {
  return {
    sourceId: sanitizePlainText(source?.id || '', { max: 80, multiline: false }),
    title: sanitizePlainText(source?.title || '', { max: 200, multiline: false }),
    tier: sanitizePlainText(source?.tier || '', { max: 30, multiline: false }),
    issuingAuthority: sanitizePlainText(source?.issuingAuthority || '', { max: 200, multiline: false }),
    applicableGeography: sanitizePlainText(source?.applicableGeography || '', { max: 160, multiline: false }),
    sourceUrl: source?.sourceUrl ? safeOfficialUrl(source.sourceUrl) : '',
    ruleOrNoticeVersion: sanitizePlainText(source?.ruleOrNoticeVersion || '', { max: 120, multiline: false }),
    lastVerifiedDate: sanitizePlainText(source?.lastVerifiedDate || '', { max: 20, multiline: false }),
    publicationDate: source?.publicationDate
      ? sanitizePlainText(source.publicationDate, { max: 20, multiline: false })
      : '',
    verificationStatus: sanitizePlainText(source?.verificationStatus || '', { max: 40, multiline: false }),
    freshnessStatus: sanitizePlainText(freshness?.status || 'unknown', { max: 20, multiline: false }),
    conflictOrGapNote: sanitizePlainText(source?.conflictOrGapNote || '', { max: 400, multiline: false }),
  };
}

/**
 * Builds a private, non-public personal preparation packet strictly in memory.
 * Free-text fields are redacted and HTML-stripped.
 */
export function buildPrivatePreparationPacket({
  pathway,
  checkedDocIds = [],
  userNotes = '',
  referenceHint = '',
  referenceDate = '',
}) {
  const notesResult = redactUserText(userNotes, 600);
  const refResult = redactUserText(referenceHint, 80);
  const checkedSet = new Set(Array.isArray(checkedDocIds) ? checkedDocIds : []);

  const lines = [
    'PRIVATE PREPARATION PACKET (NOT AN OFFICIAL SUBMISSION OR PUBLIC RECORD)',
    `Tool: Integrated Government Scheme Convergence & Eligibility Pathway Planner (#6888)`,
    `Prepared on (browser local reference date): ${sanitizePlainText(referenceDate, { max: 20, multiline: false }) || 'Unspecified'}`,
    `Jurisdiction: ${pathway?.stateLabel || 'Unspecified'} | Local body: ${pathway?.localBodyLabel || 'Unsure'}`,
    `Situation: ${pathway?.situationLabel || 'Unspecified'}`,
    `Selected schemes (${pathway?.selectedSchemes?.length || 0}): ${
      pathway?.selectedSchemes?.length
        ? pathway.selectedSchemes.map((s) => `${s.name} [${s.level}]`).join(', ')
        : 'None selected'
    }`,
    `Local note (redacted): ${notesResult.redacted || 'None added'}`,
    `Reference hint (redacted): ${refResult.redacted || 'None added'}`,
    '',
    'RECOMMENDED APPLICATION SEQUENCE',
    ...(pathway?.applicationSequence?.length
      ? pathway.applicationSequence.map(
          (item, idx) => `${idx + 1}. ${item.name} — ${item.sequenceReason} (Authority: ${item.issuingAuthority})`
        )
      : ['- No schemes selected yet.']),
    '',
    'PAIRWISE CONVERGENCE CHECK',
    ...(pathway?.convergencePairs?.length
      ? pathway.convergencePairs.map(
          (pair) =>
            `- ${pair.schemeAName} + ${pair.schemeBName}: [${pair.status}] ${pair.summary}`
        )
      : ['- Select at least 2 schemes to compare convergence rules.']),
    '',
    'DOCUMENT PREPARATION CHECKLIST',
    ...(pathway?.documentChecklist?.length
      ? pathway.documentChecklist.map(
          (doc) =>
            `- [${checkedSet.has(doc.id) ? 'x' : ' '}] ${doc.label} (${doc.sharedAcross.length > 1 ? 'Shared' : 'Single-scheme'} — ${doc.issuingOffice})`
        )
      : ['- No scheme-specific documents listed yet.']),
    '',
    'SCOPE & PRIVACY DISCLAIMER',
    'Information and navigation aid only. Civic Help Setu does not approve, sanction, or deliver schemes.',
    'Do not attach Aadhaar, PAN, bank account numbers, OTPs, passwords, or private medical records publicly.',
  ];

  return {
    isPublicView: false,
    officialSubmission: false,
    wasRedacted: notesResult.wasRedacted || refResult.wasRedacted,
    flaggedCategories: Array.from(
      new Set([...notesResult.flaggedCategories, ...refResult.flaggedCategories])
    ),
    text: lines.join('\n'),
  };
}

/**
 * Builds a redacted local markdown draft matching `.github/ISSUE_TEMPLATE/incorrect_information.md`.
 */
export function buildCorrectionReportDraft({
  sourceId = '',
  sourceTitle = '',
  category = '',
  observedDate = '',
  suggestedUrl = '',
  details = '',
}) {
  const detailsResult = redactUserText(details, 900);
  const safeUrl = suggestedUrl ? safeOfficialUrl(suggestedUrl) : '';
  const cleanSourceId = sanitizePlainText(sourceId, { max: 80, multiline: false }) || 'general';
  const cleanSourceTitle = sanitizePlainText(sourceTitle, { max: 180, multiline: false }) || 'Scheme Convergence Planner (#6888)';
  const cleanCategory = sanitizePlainText(category, { max: 60, multiline: false }) || 'other';
  const cleanDate = sanitizePlainText(observedDate, { max: 20, multiline: false }) || 'Not specified';

  const markdown = [
    `**Service Name**`,
    `Integrated Government Scheme Convergence & Eligibility Pathway Planner (#6888) — ${cleanSourceTitle} (\`${cleanSourceId}\`)`,
    '',
    `**What is wrong?**`,
    `- Category: ${cleanCategory}`,
    `- Observed date: ${cleanDate}`,
    '',
    `**Describe the incorrect information**`,
    detailsResult.redacted || 'No description provided.',
    '',
    `**Official Source**`,
    safeUrl || 'Not provided (verify on an official .gov.in / .nic.in portal before filing).',
    '',
    `---`,
    `_Local redacted draft generated in-browser (isPublicView: false). Review before pasting into GitHub Incorrect Information issue template._`,
  ].join('\n');

  return {
    isPublicView: false,
    officialSubmission: false,
    wasRedacted: detailsResult.wasRedacted,
    flaggedCategories: detailsResult.flaggedCategories,
    markdown,
  };
}
