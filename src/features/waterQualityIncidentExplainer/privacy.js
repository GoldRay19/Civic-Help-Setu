import {
  ALLOWED_OFFICIAL_HOSTS,
  BASELINE_ISSUE_NUMBER,
  FRESHNESS_STATUSES,
  ISSUE_NUMBER,
} from './catalog.js';

const ALLOWED_MATCH_STATUSES = new Set(['matched', ...FRESHNESS_STATUSES]);

const SENSITIVE_PATTERNS = Object.freeze([
  Object.freeze({
    id: 'aadhaar',
    label: 'Possible Aadhaar / 12-digit ID number',
    regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/,
  }),
  Object.freeze({
    id: 'pan',
    label: 'Possible PAN identifier',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/i,
  }),
  Object.freeze({
    id: 'email',
    label: 'Email address',
    regex: /\b[^\s@]+@[^\s@]+\.[^\s@]{2,}\b/,
  }),
  Object.freeze({
    id: 'phone',
    label: 'Phone / mobile number',
    regex: /(?:\+?91[\s-]?|\b0)[6-9]\d{4}[\s-]?\d{5}\b|\b[6-9]\d{4}[\s-]?\d{5}\b/,
  }),
  Object.freeze({
    id: 'ifsc',
    label: 'Possible bank IFSC code',
    regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/i,
  }),
  Object.freeze({
    id: 'credential',
    label: 'Password / OTP / PIN / bank account mention',
    regex: /\b(?:otp|password|passcode|pin\s*(?:code|no|number)|bank\s*account|a\/c\s*no|account\s*number|passport\s*no)\b/i,
  }),
  Object.freeze({
    id: 'passport',
    label: 'Possible Indian passport number',
    regex: /\b[A-PR-WYa-pr-wy][1-9]\d{6}\b/,
  }),
  Object.freeze({
    id: 'street_address',
    label: 'Possible exact house/flat address',
    regex: /\b(?:house|flat|apt|apartment|door|plot|h\.?no\.?|d\.?no\.?)\s*(?:no\.?|#|:)?\s*\d+[A-Za-z0-9/-]*\b/i,
  }),
]);

const CANONICAL_QUERY_PARAMS = new Set(['PRID', 'lang', 'reg', 'NavigationTarget']);

export function detectSensitiveData(text) {
  const value = String(text || '');
  if (!value.trim()) return [];
  const findings = [];
  for (const rule of SENSITIVE_PATTERNS) {
    if (rule.regex.test(value)) {
      findings.push({ id: rule.id, label: rule.label });
    }
  }
  return findings;
}

export function safeOfficialHttpsUrl(rawUrl, allowlist = ALLOWED_OFFICIAL_HOSTS) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    const hostname = parsed.hostname.toLowerCase();
    if (!allowlist.includes(hostname)) return null;
    return parsed.href;
  } catch {
    return null;
  }
}

export function safeShareableOfficialUrl(rawUrl, { stripAllParams = false } = {}) {
  const valid = safeOfficialHttpsUrl(rawUrl);
  if (!valid) return null;
  try {
    const parsed = new URL(valid);
    parsed.hash = '';
    if (stripAllParams) {
      parsed.search = '';
    } else {
      const cleaned = new URLSearchParams();
      for (const [key, value] of parsed.searchParams.entries()) {
        if (CANONICAL_QUERY_PARAMS.has(key)) {
          cleaned.append(key, value);
        }
      }
      parsed.search = cleaned.toString();
    }
    return parsed.href;
  } catch {
    return null;
  }
}

export function redactSensitiveText(text) {
  let output = String(text || '');
  for (const rule of SENSITIVE_PATTERNS) {
    const globalRegex = new RegExp(rule.regex.source, rule.regex.flags.includes('g') ? rule.regex.flags : `${rule.regex.flags}g`);
    output = output.replace(globalRegex, '[REDACTED]');
  }
  return output;
}

function toSafeNonNegativeInt(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric <= 0) return 0;
  return Math.floor(numeric);
}

export function sanitizePublicSummaryRecord({
  jurisdictionId,
  jurisdictionLabel,
  areaType,
  urgencyId,
  categoryId,
  stageId,
  matchStatus,
  checklistCompleted = 0,
  checklistTotal = 0,
  labEntriesCount = 0,
  hasExceedance = false,
  // Explicitly excluded inputs (never propagated into public views):
  // generalArea, referenceId, sampleDate, factualSummary, labValues, rawNotes
} = {}) {
  return Object.freeze({
    scope: 'public-safeguard-preview-only',
    published: false,
    jurisdictionId: redactSensitiveText(String(jurisdictionId || 'unspecified')),
    jurisdictionLabel: redactSensitiveText(String(jurisdictionLabel || 'Unspecified jurisdiction')),
    areaType: areaType === 'rural' ? 'rural' : areaType === 'urban' ? 'urban' : 'unspecified',
    urgencyId: redactSensitiveText(String(urgencyId || 'unspecified')),
    categoryId: redactSensitiveText(String(categoryId || 'unspecified')),
    stageId: redactSensitiveText(String(stageId || 'unspecified')),
    routingMatchStatus: ALLOWED_MATCH_STATUSES.has(matchStatus) ? matchStatus : 'unavailable',
    checklistProgress: `${toSafeNonNegativeInt(checklistCompleted)}/${toSafeNonNegativeInt(checklistTotal)}`,
    labReadingsLogged: toSafeNonNegativeInt(labEntriesCount),
    flaggedReadingsPresent: Boolean(hasExceedance),
    excludedFields: Object.freeze([
      'generalArea',
      'referenceId',
      'sampleDate',
      'factualSummary',
      'rawLabReadings',
      'personalIdentifiers',
    ]),
    privacyNotice:
      'Public-view safeguard strips free-text notes, locality details, complaint reference IDs, exact sample dates, raw readings, and personal identifiers. Nothing entered in this session is published.',
  });
}

function deduplicateFindings(findings) {
  const seen = new Set();
  const unique = [];
  for (const item of findings) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      unique.push(item);
    }
  }
  return unique;
}

export function buildPrivateSessionPacket({
  routing,
  incidentValues = {},
  checkedCount = 0,
  totalChecklist = 0,
  checklistGroups = [],
  checkedItems = {},
  labResults = [],
} = {}) {
  const rawArea = String(incidentValues.generalArea || '').trim();
  const rawRefId = String(incidentValues.referenceId || '').trim();
  const rawSampleDate = String(incidentValues.sampleDate || '').trim();
  const rawSummary = String(incidentValues.factualSummary || '').trim();

  const piiFindings = deduplicateFindings([
    ...detectSensitiveData(rawArea),
    ...detectSensitiveData(rawRefId),
    ...detectSensitiveData(rawSampleDate),
    ...detectSensitiveData(rawSummary),
    ...labResults.flatMap((entry) => [
      ...detectSensitiveData(entry?.rawValue),
      ...detectSensitiveData(entry?.unit),
    ]),
  ]);

  const safeGeneralArea = rawArea ? redactSensitiveText(rawArea) : 'Not provided';
  const safeRefId = rawRefId ? redactSensitiveText(rawRefId) : 'Not provided';
  const safeSampleDate = rawSampleDate ? redactSensitiveText(rawSampleDate) : 'Not provided';
  const safeSummary = rawSummary ? redactSensitiveText(rawSummary) : 'Not provided';

  const lines = [
    'PUBLIC WATER QUALITY INCIDENT REPORTING & LAB RESULT EXPLAINER',
    `Issues: #${ISSUE_NUMBER} (extends #${BASELINE_ISSUE_NUMBER}) | Session-only personal packet`,
    'NOT AN OFFICIAL GOVERNMENT SUBMISSION OR LEGAL DETERMINATION',
    '',
    'JURISDICTION & ROUTING',
    `- State / UT: ${routing?.jurisdiction?.label || 'Not selected'}`,
    `- Area type: ${routing?.areaType || 'Not specified'}`,
    `- Service limit / local body: ${routing?.localBody?.label || 'Not specified'}`,
    `- Routing status: ${routing?.routingStatus || 'unavailable'}`,
    `- Primary local authority: ${routing?.localBody?.localAuthority || 'Confirm locally'}`,
    `- District authority: ${routing?.jurisdiction?.districtAuthority || 'District Collector / Health Officer'}`,
    `- State agency: ${routing?.jurisdiction?.stateAgency || 'Confirm state PHED / Water Board'}`,
    '',
    'INCIDENT DETAILS (PRIVATE SESSION ONLY)',
    ...(piiFindings.length
      ? [
          `- PRIVACY REDACTION NOTICE: Masked sensitive pattern(s): ${piiFindings.map((f) => f.label).join(', ')}.`,
        ]
      : []),
    `- General area / ward: ${safeGeneralArea}`,
    `- Reference / acknowledgement ID: ${safeRefId}`,
    `- Observation / sample date: ${safeSampleDate}`,
    `- Non-sensitive factual summary: ${safeSummary}`,
    '',
    'LAB READINGS COMPARED (BIS IS 10500:2012 REFERENCE ONLY)',
  ];

  if (!labResults.length) {
    lines.push('- No laboratory readings added in this session.');
  } else {
    labResults.forEach((entry) => {
      const sampleDatePart = entry.sampleDate ? `; sample date: ${entry.sampleDate}` : '';
      const safeRawValue = entry.rawValue ? redactSensitiveText(entry.rawValue) : 'missing';
      const safeUnit = entry.unit ? redactSensitiveText(entry.unit) : '(no unit)';
      lines.push(
        `- ${entry.parameterLabel}: ${safeRawValue} ${safeUnit} -> ${entry.statusLabel} (${entry.sampleTypeLabel}; ${entry.accreditationLabel}${sampleDatePart})`,
      );
      if (Array.isArray(entry.caveats) && entry.caveats.length > 0) {
        entry.caveats.forEach((caveat) => {
          lines.push(`  * Caveat: ${caveat}`);
        });
      }
    });
  }

  lines.push('', `CHECKLIST PROGRESS (${checkedCount}/${totalChecklist})`);
  checklistGroups.forEach((group) => {
    lines.push(`[${group.heading}]`);
    group.items.forEach((item, idx) => {
      const key = `${group.heading}:${idx}`;
      lines.push(`${checkedItems[key] ? '[x]' : '[ ]'} ${item}`);
    });
  });

  lines.push('', 'OFFICIAL SOURCES & FRESHNESS');
  (routing?.sources || []).forEach((src) => {
    const status = src.freshness?.status || 'unverified';
    const shareUrl = src.freshness?.linkAllowed
      ? safeShareableOfficialUrl(src.url) || 'URL withheld (unverified)'
      : `URL withheld (${status})`;
    const published = src.publishedDate || 'Not published';
    lines.push(
      `- [${status}] ${src.title} (${src.authority}) | Geo: ${src.geography} | Version: ${src.ruleVersion} | Published: ${published} | Verified: ${src.lastVerifiedDate} | ${shareUrl}`,
    );
  });

  lines.push(
    '',
    'PRIVACY & SCOPE DISCLAIMER',
    'Keep this packet private on your device. Civic Help Setu stores zero entries on servers, cookies, or browser storage.',
    'Do not share Aadhaar, PAN, passport numbers, OTPs, passwords, bank account numbers, or medical records.',
    'Verify all rules, advisories, and testing decisions directly with the competent public authority.',
  );

  return lines.join('\n');
}

export function buildCorrectionReportDraft({
  source,
  issueType = '',
  description = '',
  geography = '',
} = {}) {
  const safeUrl = source?.url ? safeShareableOfficialUrl(source.url) || 'Invalid or non-allowlisted URL' : 'Not selected';
  const findings = deduplicateFindings([
    ...detectSensitiveData(issueType),
    ...detectSensitiveData(description),
    ...detectSensitiveData(geography),
  ]);
  const cleanIssueType = redactSensitiveText(String(issueType || '').trim());
  const cleanDescription = redactSensitiveText(String(description || '').trim());
  const cleanGeography = redactSensitiveText(String(geography || source?.geography || '').trim());

  const lines = [
    'SOURCE CORRECTION REPORT — Civic Help Setu (Water Quality Incident Explainer)',
    `Module issues: #${ISSUE_NUMBER} / #${BASELINE_ISSUE_NUMBER}`,
    `Source entry: ${source?.title || 'General module / unspecified source'}`,
    `Source ID: ${source?.id || 'unspecified'}`,
    `Official URL: ${safeUrl}`,
    `Applicable geography: ${cleanGeography || 'Not specified'}`,
    `Rule / notice version: ${source?.ruleVersion || 'Not specified'}`,
    `Last verified date: ${source?.lastVerifiedDate || 'Not specified'}`,
    `Current source status: ${source?.freshness?.status || source?.status || 'Not specified'}`,
    `Issue category: ${cleanIssueType || 'Not specified'}`,
    `Description (auto-redacted if sensitive patterns detected): ${cleanDescription || 'Not provided'}`,
    '',
    'PRIVACY REMINDER',
    'Submit only public source metadata to the repository issue tracker.',
    'Do NOT attach Aadhaar/PAN, phone numbers, emails, private addresses, complaint receipts, or lab reports containing personal info.',
  ];

  return {
    text: lines.join('\n'),
    piiFindings: findings,
  };
}
