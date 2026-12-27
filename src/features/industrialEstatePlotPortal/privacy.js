/**
 * @file privacy.js
 * @description Privacy safeguards, forbidden applicant/allottee field detection,
 * PII text redaction, CWE-1236 CSV formula-injection neutralization, and safe
 * public-notice summary exporters for the Industrial Estate Plot Allotment Portal (#6218).
 *
 * Guarantees:
 * - Zero private applicant, allottee, PAN, Aadhaar, GSTIN, CIN, Udyam, bank, or personal
 *   contact records are stored, displayed, or exported.
 */

import { formatArea, formatAreaRange } from './units.js';

export const FORBIDDEN_PRIVATE_KEYS = Object.freeze([
  'applicantName',
  'applicantEmail',
  'applicantPhone',
  'applicantAddress',
  'applicationId',
  'allotteeName',
  'allotteeEmail',
  'allotteePhone',
  'allotteeAddress',
  'tenantName',
  'ownerName',
  'promoterName',
  'directorName',
  'personalPhone',
  'personalEmail',
  'mobile',
  'mobileNumber',
  'phone',
  'aadhaar',
  'aadhaarNumber',
  'pan',
  'panNumber',
  'gstin',
  'cin',
  'udyamNumber',
  'bankAccount',
  'bankAccountNumber',
  'ifsc',
  'upiId',
  'leaseAmountInr',
  'individualPlotPremium',
  'turnoverInr',
  'privatePlotNo',
  'allotmentOrderPersonalRef',
  'password',
  'accessToken',
  'bearerToken',
  'apiKey',
]);

const FORBIDDEN_KEY_SET = new Set(FORBIDDEN_PRIVATE_KEYS.map((k) => k.toLowerCase()));

const REDACTION_PATTERNS = Object.freeze([
  { label: 'PAN', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/g, replacement: '[REDACTED-PAN]' },
  { label: 'GSTIN', regex: /\b\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]\b/g, replacement: '[REDACTED-GSTIN]' },
  { label: 'CIN', regex: /\b[LU]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6}\b/g, replacement: '[REDACTED-CIN]' },
  { label: 'Udyam', regex: /\bUDYAM-[A-Z]{2}-\d{2}-\d{7}\b/gi, replacement: '[REDACTED-UDYAM]' },
  { label: 'Aadhaar', regex: /\b\d{4}\s\d{4}\s\d{4}\b/g, replacement: '[REDACTED-AADHAAR]' },
  { label: 'Email', regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, replacement: '[REDACTED-EMAIL]' },
  { label: 'Phone', regex: /(?:\+91[\s-]?)?\b[6-9]\d{9}\b/g, replacement: '[REDACTED-PHONE]' },
  { label: 'IFSC', regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g, replacement: '[REDACTED-IFSC]' },
  { label: 'Bearer', regex: /\bBearer\s+[A-Za-z0-9._-]+/gi, replacement: 'Bearer [REDACTED-TOKEN]' },
]);

/**
 * Check if an object tree contains any forbidden private applicant/allottee keys.
 * Returns an array of dotted key paths where forbidden keys were found.
 */
export function findForbiddenPrivateKeys(value, prefix = '', visited = new WeakSet()) {
  if (!value || typeof value !== 'object') return [];
  if (visited.has(value)) return [];
  visited.add(value);

  const findings = [];
  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      findings.push(...findForbiddenPrivateKeys(item, `${prefix}[${index}]`, visited));
    });
    return findings;
  }

  Object.keys(value).forEach((key) => {
    const path = prefix ? `${prefix}.${key}` : key;
    if (FORBIDDEN_KEY_SET.has(key.toLowerCase())) {
      findings.push(path);
    } else {
      findings.push(...findForbiddenPrivateKeys(value[key], path, visited));
    }
  });
  return findings;
}

/**
 * Redact common personal and private-business identifiers from free-form text.
 */
export function redactSensitiveText(input) {
  if (typeof input !== 'string') return '';
  let result = input;
  for (const rule of REDACTION_PATTERNS) {
    result = result.replace(rule.regex, rule.replacement);
  }
  return result;
}

/**
 * Recursively strip any forbidden private applicant/allottee keys from an object
 * before export or display, returning a clean deep copy.
 */
export function stripForbiddenPrivateKeys(value, visited = new WeakSet()) {
  if (value === null || value === undefined || typeof value !== 'object') {
    return typeof value === 'string' ? redactSensitiveText(value) : value;
  }
  if (visited.has(value)) return null;
  visited.add(value);

  if (Array.isArray(value)) {
    return value.map((item) => stripForbiddenPrivateKeys(item, visited));
  }

  const out = {};
  Object.keys(value).forEach((key) => {
    if (!FORBIDDEN_KEY_SET.has(key.toLowerCase())) {
      out[key] = stripForbiddenPrivateKeys(value[key], visited);
    }
  });
  return out;
}

/**
 * Neutralize spreadsheet formula injection (CWE-1236) and safely quote CSV cells.
 */
export function sanitizeCsvCell(value) {
  if (value === null || value === undefined) return '""';
  let text = redactSensitiveText(String(value));
  text = text.replace(/\r?\n/g, ' ').trim();
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  return `"${text.replace(/"/g, '""')}"`;
}

/**
 * Build a sanitized JSON export object for a single estate or a list of estates.
 */
export function buildSafeNoticeExport(payload, meta = {}) {
  const cleanPayload = stripForbiddenPrivateKeys(payload);
  return {
    exportType: meta.exportType || 'industrial-estate-public-notice-summary',
    schemaVersion: meta.schemaVersion || '1.0.0',
    generatedAt: meta.generatedAt || new Date().toISOString(),
    asOfDate: meta.asOfDate || null,
    selectedAreaUnit: meta.areaUnit || 'sqm',
    disclaimer:
      'Public reference summary only. Does not contain applicant or allottee records. Always confirm active rules, fees, deadlines, and plot availability on the linked official authority portal.',
    records: cleanPayload,
  };
}

/**
 * Build a CSV string from estate comparison rows with CWE-1236 formula neutralization.
 */
export function buildComparisonCsv(rows, areaUnit = 'sqm') {
  const headers = [
    'Estate Name',
    'Development Authority',
    'State / Jurisdiction',
    'District',
    'Industrial Category',
    'Application Window Status',
    'Active Notice Deadline',
    'Published Available Plots',
    'Inventory Status',
    `Plot Size Range (${areaUnit})`,
    'Original Published Plot Unit',
    `Total Estate Area (${areaUnit})`,
    'Water Status',
    'Power Status',
    'Road Status',
    'Drainage Status',
    'Waste / CETP Status',
    'Source Health',
    'Last Verified Date',
    'Official Source URL',
  ];

  const lines = [headers.map(sanitizeCsvCell).join(',')];
  for (const row of rows) {
    lines.push(
      [
        row.name,
        row.authorityName,
        row.jurisdiction,
        row.district,
        row.categoryLabel,
        row.windowLabel,
        row.effectiveDeadline || 'Not published',
        row.displayInventoryCount,
        row.inventoryStatusLabel,
        row.plotRangeFormatted.convertedText,
        row.plotRangeOriginalUnit || 'Not published',
        row.totalAreaDisplay,
        row.infraLabels.water,
        row.infraLabels.power,
        row.infraLabels.road,
        row.infraLabels.drainage,
        row.infraLabels.waste,
        row.healthLabel,
        row.lastVerifiedDate || 'Missing',
        row.sourceUrl || 'Unavailable',
      ]
        .map(sanitizeCsvCell)
        .join(',')
    );
  }
  return lines.join('\n');
}

/**
 * Build a plain-text, accessible public notice summary for download.
 */
export function buildPlainTextNoticeSummary(enrichedEstate, options = {}) {
  if (!enrichedEstate) return '';
  const unit = options.areaUnit || 'sqm';
  const asOf = options.asOfDate || 'unspecified';
  const src = enrichedEstate.sourceRecord;
  const plotRange = formatAreaRange(src.plotAreaRange, unit);
  const totalArea = enrichedEstate.totalAreaConverted !== null
    ? `${formatArea(enrichedEstate.totalAreaConverted, unit)} (published: ${formatArea(src.totalArea?.value, src.totalArea?.unit)})`
    : 'Not published';

  const lines = [
    'PUBLIC INDUSTRIAL ESTATE NOTICE SUMMARY',
    '=======================================',
    `Estate: ${src.name} (${src.id})`,
    `Authority: ${src.authority.name} (${src.authority.code})`,
    `Jurisdiction: ${src.jurisdiction}`,
    `District: ${src.district}`,
    `Industrial Categories: ${(src.categories || []).join(', ')}`,
    `Record Origin: ${src.recordOrigin} (Reference summary — verify on official portal)`,
    `Reference Date (as of): ${asOf}`,
    `Official Source URL: ${src.sourceUrl || 'Unavailable'}`,
    `Effective Date: ${src.effectiveDate || 'Missing'}`,
    `Publication Date: ${src.publicationDate || 'Missing'}`,
    `Last Verified Date: ${src.lastVerifiedDate || 'Missing'}`,
    `Source Health: ${enrichedEstate.health.overallStatus.toUpperCase()}`,
    '',
    'DISCLAIMER & PRIVACY NOTICE',
    '---------------------------',
    'This summary contains public-notice metadata and editorial context only.',
    'No private applicant, allottee, GSTIN, PAN, Aadhaar, or personal contact records are included.',
    '',
    'EDITORIAL OVERVIEW (Separate from Official Source Record)',
    '---------------------------------------------------------',
    redactSensitiveText(enrichedEstate.editorialExplanation?.summary || 'None provided.'),
    '',
    'PLOT AREA & INVENTORY',
    '---------------------',
    `Total Estate Area: ${totalArea}`,
    `Plot Area Range: ${plotRange.convertedText}${plotRange.isConverted ? ` (published: ${plotRange.originalText})` : ''}`,
    `Available Plots: ${enrichedEstate.inventory.displayText}`,
    `Inventory Status: ${enrichedEstate.inventory.statusLabel}`,
    `Application Window: ${enrichedEstate.window.label}${enrichedEstate.window.effectiveCloseDate ? ` (Effective close: ${enrichedEstate.window.effectiveCloseDate})` : ''}`,
    '',
    'INFRASTRUCTURE STATUS (SEPARATED)',
    '---------------------------------',
  ];

  for (const key of ['water', 'power', 'road', 'drainage', 'waste']) {
    const item = enrichedEstate.infrastructure[key];
    lines.push(
      `- ${key.toUpperCase()}: ${item.statusLabel} | Last Verified: ${item.lastVerifiedDate || 'Missing'} | Source: ${item.sourceUrl || 'Unavailable'}`
    );
    if (item.sourceDetail) lines.push(`  Official note: ${redactSensitiveText(item.sourceDetail)}`);
    if (item.editorialNote) lines.push(`  Editorial note: ${redactSensitiveText(item.editorialNote)}`);
  }

  lines.push('', 'ACTIVE & HISTORICAL NOTICE VERSIONS', '-----------------------------------');
  for (const notice of enrichedEstate.noticeChain.allNotices) {
    lines.push(
      `- [${notice.versionState.toUpperCase()}] v${notice.version} (${notice.noticeType}) ${notice.title}`
    );
    lines.push(
      `  Published: ${notice.publicationDate || 'Missing'} | Effective: ${notice.effectiveDate || 'Missing'} | Verified: ${notice.lastVerifiedDate || 'Missing'} | URL: ${notice.sourceUrl || 'Unavailable'}`
    );
    if (notice.changeSummary) lines.push(`  Change: ${redactSensitiveText(notice.changeSummary)}`);
  }

  lines.push('', 'ELIGIBILITY & ALLOTMENT CRITERIA', '--------------------------------');
  for (const c of [...(src.eligibilityCriteria || []), ...(src.allotmentCriteria || [])]) {
    lines.push(
      `- ${c.label}: ${redactSensitiveText(c.sourceRule)} [Policy: ${c.policyRef} | Effective: ${c.effectiveDate || 'Missing'} | URL: ${c.sourceUrl || 'Unavailable'}]`
    );
  }

  lines.push('', 'FEES, SECURITY DEPOSITS & REFUND RULES', '--------------------------------------');
  for (const fee of src.feesAndDeposits || []) {
    lines.push(
      `- ${fee.label}: ${fee.amountDisplay} | Refund: ${redactSensitiveText(fee.refundRule)} | Effective: ${fee.effectiveDate || 'Missing'} | URL: ${fee.sourceUrl || 'Unavailable'}`
    );
  }

  lines.push('', 'GRIEVANCE CHANNELS', '------------------');
  for (const channel of ['allotment', 'infrastructure']) {
    const ch = src.grievanceChannels?.[channel];
    if (ch) {
      lines.push(`- ${channel.toUpperCase()}: ${ch.authorityOffice} | SLA: ${ch.publishedSla || 'Not published'} | Portal: ${ch.portalUrl || 'Unavailable'}`);
      lines.push(`  Escalation: ${redactSensitiveText(ch.escalationPath || 'Not published')}`);
    }
  }

  return lines.join('\n');
}
