/**
 * @file qualityEngine.js
 * @description Pure domain engine for the Government Open Data Dataset Quality Issue
 * and Correction Request Tracker (Issue #6215).
 *
 * Reuses shared repository helpers:
 * - sha256HexSync, canonicalStableStringify from dataQualityPortalData.js
 * - minimizeForExternal, redactPersonalData, redactSecrets from dataMinimization.js
 * - sanitizePlainText, safeHttpUrl from safeContent.js
 *
 * Pure, deterministic, browser + Node ESM compatible. Never mutates inputs.
 */

import {
  canonicalStableStringify,
  sha256HexSync,
} from '../../data/dataQualityPortalData.js';
import {
  minimizeForExternal,
  redactPersonalData,
  redactSecrets,
} from '../../utils/dataMinimization.js';
import {
  safeHttpUrl,
  sanitizePlainText,
} from '../../utils/safeContent.js';
import {
  CATALOG_REFERENCE_DATE,
  EDITORIAL_STATUSES,
  ISSUE_CATEGORIES,
  MAX_HASH_BYTES,
  MAX_PARSED_ROWS,
  MAX_UPLOAD_BYTES,
  OFFICIAL_FEEDBACK_CHANNELS,
  PUBLIC_STATUS_VALUES,
  STALE_VERIFICATION_DAYS,
} from './catalog.js';

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const VALID_CATEGORY_IDS = new Set(ISSUE_CATEGORIES.map((c) => c.id));
const VALID_EDITORIAL_STATUSES = new Set(EDITORIAL_STATUSES);

const ACCUSATORY_TERMS_RE =
  /\b(?:fraud|fraudulent|scam|corrupt|corruption|embezzle|embezzlement|bribery|criminal|falsif(?:y|ied|ication)|kickback|theft)\b/i;

const SENSITIVE_COLUMN_RE =
  /(?:^|_|\b)(?:aadhaar|aadhar|pan|phone|mobile|cell|email|e_?mail|ifsc|bank|account_?no|acct_?no|beneficiary_?name|citizen_?name|applicant_?name|full_?name|resident_?name|owner_?name|voter_?id|epic|passport|dob|date_?of_?birth|address|flat_?no|house_?no|password|passcode|otp|mpin|cvv|secret|token|biometric)(?:$|_|\b)/i;

const EXTRA_PII_PATTERNS = Object.freeze([
  { type: 'ifsc', label: 'IFSC bank code', re: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g, mask: '[REDACTED_IFSC]' },
  { type: 'bank_account', label: 'Long bank/account number (11-18 digits)', re: /\b\d{11,18}\b/g, mask: '[REDACTED_ACCOUNT]' },
  {
    type: 'address_marker',
    label: 'Possible flat/house street address',
    re: /\b(?:flat|house|apt|apartment|plot|door)\s*(?:no\.?|#|:)?\s*[A-Za-z0-9/-]{1,12}\b/gi,
    mask: '[REDACTED_ADDRESS]',
  },
]);

export function isSafeHttpUrl(url) {
  return Boolean(safeHttpUrl(url));
}

export function isSafeHttpsUrl(url) {
  const safe = safeHttpUrl(url);
  return safe.startsWith('https://');
}

export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  const match = ISO_DATE_RE.exec(trimmed);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

export function daysBetweenIsoDates(fromDate, toDate) {
  if (!isValidIsoDate(fromDate) || !isValidIsoDate(toDate)) return null;
  const [fy, fm, fd] = fromDate.trim().split('-').map(Number);
  const [ty, tm, td] = toDate.trim().split('-').map(Number);
  const msPerDay = 86400000;
  return Math.floor((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / msPerDay);
}

export function evaluateDatasetFreshness(
  dataset,
  referenceDate = CATALOG_REFERENCE_DATE,
  staleThresholdDays = STALE_VERIFICATION_DAYS
) {
  if (!dataset) {
    return {
      status: 'unavailable',
      ageDays: null,
      isStale: false,
      isSuperseded: false,
      isUnavailable: true,
      recoveryGuidance: 'Select a valid verified catalogue entry.',
    };
  }
  if (dataset.availabilityStatus === 'unavailable' || dataset.revisionStatus === 'unavailable') {
    return {
      status: 'unavailable',
      ageDays: daysBetweenIsoDates(dataset.lastVerifiedDate, referenceDate),
      isStale: true,
      isSuperseded: false,
      isUnavailable: true,
      recoveryGuidance:
        'Upstream source could not be retrieved or verified. Do not assume data removal; retry later, verify directly on the official portal, or select an available snapshot.',
    };
  }
  if (dataset.revisionStatus === 'superseded' || dataset.supersededById) {
    return {
      status: 'superseded',
      ageDays: daysBetweenIsoDates(dataset.lastVerifiedDate, referenceDate),
      isStale: false,
      isSuperseded: true,
      isUnavailable: false,
      recoveryGuidance: dataset.supersededById
        ? `This version is superseded by ${dataset.supersededById}. Switch to the current version unless documenting a historical archive defect.`
        : 'This version is superseded. Check the official portal for the latest release.',
    };
  }
  const ageDays = daysBetweenIsoDates(dataset.lastVerifiedDate, referenceDate);
  if (ageDays === null) {
    return {
      status: 'unverified_date',
      ageDays: null,
      isStale: true,
      isSuperseded: false,
      isUnavailable: false,
      recoveryGuidance: 'Last-verified date is missing or invalid. Confirm manually on the official source page before relying on this record.',
    };
  }
  if (ageDays > staleThresholdDays) {
    return {
      status: 'stale',
      ageDays,
      isStale: true,
      isSuperseded: false,
      isUnavailable: false,
      recoveryGuidance: `Last verified ${ageDays} days ago (exceeds ${staleThresholdDays}-day threshold). Re-check the live source URL before submitting or publishing status.`,
    };
  }
  return {
    status: 'current',
    ageDays,
    isStale: false,
    isSuperseded: false,
    isUnavailable: false,
    recoveryGuidance: '',
  };
}

export function getCatalogFilterOptions(datasets = []) {
  const jurisdictions = Array.from(new Set(datasets.map((d) => d.jurisdiction).filter(Boolean))).sort();
  const statuses = ['current', 'stale', 'superseded', 'unavailable'];
  return { jurisdictions, statuses };
}

export function filterCatalogDatasets(
  datasets = [],
  { search = '', jurisdiction = 'all', status = 'all' } = {},
  referenceDate = CATALOG_REFERENCE_DATE
) {
  const q = sanitizePlainText(search, { max: 120, multiline: false }).toLowerCase();
  return datasets.filter((d) => {
    if (jurisdiction && jurisdiction !== 'all' && d.jurisdiction !== jurisdiction) {
      return false;
    }
    const freshness = evaluateDatasetFreshness(d, referenceDate);
    if (status && status !== 'all' && freshness.status !== status) {
      return false;
    }
    if (!q) return true;
    const haystack = [d.id, d.title, d.publisher, d.sector, d.version, d.jurisdiction]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

export function utf8ByteLength(text = '') {
  return new TextEncoder().encode(String(text)).length;
}

export function computeBoundedChecksum(rawText = '', maxBytes = MAX_HASH_BYTES) {
  const text = String(rawText ?? '');
  const encoder = new TextEncoder();
  const fullBytes = encoder.encode(text);
  const totalBytes = fullBytes.length;

  if (totalBytes <= maxBytes) {
    return {
      algorithm: 'SHA-256',
      digest: sha256HexSync(text),
      scope: 'full_file',
      bytesHashed: totalBytes,
      totalBytes,
    };
  }

  // Decode bounded prefix safely (ignore partial trailing UTF-8 sequence by falling back to binary string slice)
  const sliceBytes = fullBytes.slice(0, maxBytes);
  const prefixText = new TextDecoder('utf-8', { fatal: false }).decode(sliceBytes);
  return {
    algorithm: 'SHA-256',
    digest: sha256HexSync(prefixText),
    scope: 'bounded_prefix',
    bytesHashed: sliceBytes.length,
    totalBytes,
  };
}

/**
 * RFC-4180 aware, bounded, malformed-CSV tolerant parser.
 * Never mutates source files or crashes on unclosed quotes, BOM, CRLF, or huge inputs.
 */
export function parseCsvSample(
  rawInput = '',
  { maxBytes = MAX_UPLOAD_BYTES, maxRows = MAX_PARSED_ROWS } = {}
) {
  const rawString = String(rawInput ?? '');
  const totalBytes = utf8ByteLength(rawString);
  let truncated = false;
  let truncationReason = null;
  let working = rawString;

  if (totalBytes > maxBytes) {
    truncated = true;
    truncationReason = `Input exceeds ${Math.round(maxBytes / (1024 * 1024))} MiB browser parsing limit; inspecting prefix only.`;
    const slice = new TextEncoder().encode(rawString).slice(0, maxBytes);
    working = new TextDecoder('utf-8', { fatal: false }).decode(slice);
  }

  const hasBom = working.startsWith('\uFEFF');
  if (hasBom) {
    working = working.slice(1);
  }

  const malformedIssues = [];
  if (/\uFFFD/.test(working)) {
    malformedIssues.push({
      code: 'encoding_replacement_char',
      row: null,
      message: 'Detected replacement characters (); source file may not be valid UTF-8.',
    });
  }

  if (!working.trim()) {
    return {
      headers: [],
      rows: [],
      malformedIssues,
      truncated,
      truncationReason,
      totalBytes,
      totalRowsSeen: 0,
      hasBom,
      isEmpty: true,
      hasUnclosedQuote: false,
    };
  }

  const allRecords = [];
  let currentRow = [];
  let currentField = '';
  let inQuotes = false;
  let rowIndex = 0;

  const pushRow = () => {
    currentRow.push(currentField);
    currentField = '';
    const isCompletelyBlank = currentRow.length === 1 && currentRow[0].trim() === '';
    if (!isCompletelyBlank) {
      rowIndex += 1;
      allRecords.push(currentRow);
    }
    currentRow = [];
  };

  for (let i = 0; i < working.length; i += 1) {
    const ch = working[i];
    if (inQuotes) {
      if (ch === '"') {
        if (working[i + 1] === '"') {
          currentField += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      if (currentField.length === 0) {
        inQuotes = true;
      } else {
        malformedIssues.push({
          code: 'unescaped_quote',
          row: rowIndex + 1,
          message: `Row ${rowIndex + 1}: unexpected double-quote inside unquoted field.`,
        });
        currentField += ch;
      }
    } else if (ch === ',') {
      currentRow.push(currentField);
      currentField = '';
    } else if (ch === '\r') {
      if (working[i + 1] === '\n') i += 1;
      pushRow();
      if (allRecords.length > maxRows + 1) {
        truncated = true;
        truncationReason =
          truncationReason || `Row count exceeds ${maxRows} rows; showing first ${maxRows} data rows.`;
        break;
      }
    } else if (ch === '\n') {
      pushRow();
      if (allRecords.length > maxRows + 1) {
        truncated = true;
        truncationReason =
          truncationReason || `Row count exceeds ${maxRows} rows; showing first ${maxRows} data rows.`;
        break;
      }
    } else {
      currentField += ch;
    }
  }

  let hasUnclosedQuote = false;
  if (inQuotes) {
    hasUnclosedQuote = true;
    malformedIssues.push({
      code: 'unclosed_quote',
      row: rowIndex + 1,
      message: `Row ${rowIndex + 1}: unclosed double-quoted field detected (EOF reached inside quotes).`,
    });
  }

  if (allRecords.length <= maxRows + 1 && (currentField.length > 0 || currentRow.length > 0)) {
    pushRow();
  }

  const rawHeaders = allRecords[0] || [];
  const headers = rawHeaders.map((h) => h.trim());
  const seenHeaders = new Map();

  headers.forEach((h, idx) => {
    if (!h) {
      malformedIssues.push({
        code: 'empty_header',
        row: 1,
        message: `Header column ${idx + 1} is empty.`,
      });
      return;
    }
    const norm = h.toLowerCase();
    if (seenHeaders.has(norm)) {
      malformedIssues.push({
        code: 'duplicate_header',
        row: 1,
        message: `Duplicate header column "${h}" (columns ${seenHeaders.get(norm) + 1} and ${idx + 1}).`,
      });
    } else {
      seenHeaders.set(norm, idx);
    }
  });

  const dataRows = allRecords.slice(1, maxRows + 1);
  const expectedCols = headers.length;

  dataRows.forEach((row, idx) => {
    if (expectedCols > 0 && row.length !== expectedCols) {
      malformedIssues.push({
        code: 'column_count_mismatch',
        row: idx + 2,
        message: `Row ${idx + 2}: expected ${expectedCols} columns, found ${row.length}.`,
      });
    }
  });

  return {
    headers,
    rows: dataRows,
    malformedIssues,
    truncated,
    truncationReason,
    totalBytes,
    totalRowsSeen: Math.max(0, allRecords.length - 1),
    hasBom,
    isEmpty: headers.length === 0 && dataRows.length === 0,
    hasUnclosedQuote,
  };
}

export function inspectSchemaDrift(parsedHeaders = [], expectedSchemaFields = []) {
  const cleanParsed = parsedHeaders.map((h) => String(h || '').trim()).filter(Boolean);
  const expectedNames = expectedSchemaFields.map((f) => String(f.name || '').trim()).filter(Boolean);

  const parsedByLower = new Map();
  cleanParsed.forEach((h) => {
    const key = h.toLowerCase();
    if (!parsedByLower.has(key)) parsedByLower.set(key, h);
  });

  const expectedByLower = new Map();
  expectedNames.forEach((e) => {
    expectedByLower.set(e.toLowerCase(), e);
  });

  const missingFields = [];
  const caseMismatchedFields = [];
  expectedNames.forEach((e) => {
    const lower = e.toLowerCase();
    if (!parsedByLower.has(lower)) {
      missingFields.push(e);
    } else if (parsedByLower.get(lower) !== e) {
      caseMismatchedFields.push({ expected: e, observed: parsedByLower.get(lower) });
    }
  });

  const addedFields = cleanParsed.filter((h) => !expectedByLower.has(h.toLowerCase()));
  const hasDrift =
    missingFields.length > 0 || addedFields.length > 0 || caseMismatchedFields.length > 0;

  return {
    expectedFields: expectedNames,
    observedFields: cleanParsed,
    missingFields,
    addedFields,
    caseMismatchedFields,
    exactMatch: !hasDrift && expectedNames.length > 0,
    hasDrift,
  };
}

export function scanSampleForPii(rawText = '', headers = []) {
  const text = String(rawText ?? '');
  const sensitiveColumns = headers
    .map((h) => String(h || '').trim())
    .filter((h) => h && SENSITIVE_COLUMN_RE.test(h));

  const findings = [];
  sensitiveColumns.forEach((col) => {
    findings.push({
      type: 'sensitive_column',
      label: `Potentially personal column header "${col}"`,
      count: 1,
      column: col,
    });
  });

  // Reuse repo-wide redaction rules from dataMinimization.js.
  // Count ONLY newly redacted occurrences (ignore already-present [REDACTED_*] tokens).
  const countToken = (str, token) => str.split(token).length - 1;

  const secretRedacted = redactSecrets(text);
  const newSecretHits =
    countToken(secretRedacted, '[REDACTED_SECRET]') - countToken(text, '[REDACTED_SECRET]');
  if (newSecretHits > 0) {
    findings.push({
      type: 'secret_or_token',
      label: 'Possible credential, token, or session identifier',
      count: newSecretHits,
    });
  }

  const personalRedacted = redactPersonalData(text);
  const redactionBuckets = [
    ['[REDACTED_EMAIL]', 'email', 'Email address'],
    ['[REDACTED_PHONE]', 'phone', 'Indian mobile / phone number'],
    ['[REDACTED_AADHAAR]', 'aadhaar', '12-digit Aadhaar-like identifier'],
    ['[REDACTED_PAN]', 'pan', 'PAN-like identifier'],
    ['[REDACTED_ID]', 'govt_id', 'Voter ID / Passport-like identifier'],
    ['[REDACTED_REF]', 'app_ref', 'Personal application/grievance reference ID'],
    ['[REDACTED_LOCATION]', 'coordinates', 'Precise latitude/longitude coordinates'],
  ];

  redactionBuckets.forEach(([token, type, label]) => {
    const matches = countToken(personalRedacted, token) - countToken(text, token);
    if (matches > 0) {
      findings.push({ type, label, count: matches });
    }
  });

  EXTRA_PII_PATTERNS.forEach(({ type, label, re }) => {
    const rx = new RegExp(re.source, re.flags);
    const matches = text.match(rx);
    if (matches && matches.length > 0) {
      findings.push({ type, label, count: matches.length });
    }
  });

  const count = findings.reduce((sum, item) => sum + item.count, 0);
  return {
    hasPii: findings.length > 0,
    findings,
    sensitiveColumns,
    count,
  };
}

function redactCellValue(value = '') {
  let out = minimizeForExternal(String(value ?? ''));
  EXTRA_PII_PATTERNS.forEach(({ re, mask }) => {
    const rx = new RegExp(re.source, re.flags);
    out = out.replace(rx, mask);
  });
  return out;
}

function escapeCsvCell(value = '') {
  const s = String(value ?? '');
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function anonymizeCsvSample(rawText = '', parsedResult = null) {
  const parsed = parsedResult || parseCsvSample(rawText);
  const droppedColumns = [];
  let redactedValuesCount = 0;

  // If tabular with headers, drop sensitive columns and redact remaining cells.
  if (!parsed.isEmpty && parsed.headers.length > 0 && parsed.rows.length > 0 && !parsed.hasUnclosedQuote) {
    const keepIndexes = [];
    parsed.headers.forEach((h, idx) => {
      if (h && SENSITIVE_COLUMN_RE.test(h)) {
        droppedColumns.push(h);
      } else {
        keepIndexes.push(idx);
      }
    });

    const outHeaders = keepIndexes.map((idx) => redactCellValue(parsed.headers[idx]));
    const outRows = parsed.rows.map((row) =>
      keepIndexes.map((idx) => {
        const original = row[idx] ?? '';
        const cleaned = redactCellValue(original);
        if (cleaned !== original) redactedValuesCount += 1;
        return cleaned;
      })
    );

    const csvLines = [
      outHeaders.map(escapeCsvCell).join(','),
      ...outRows.map((r) => r.map(escapeCsvCell).join(',')),
    ];
    const anonymizedText = csvLines.join('\n');
    const postScan = scanSampleForPii(anonymizedText, outHeaders);
    return {
      anonymizedText,
      droppedColumns,
      redactedValuesCount,
      residualPiiCount: postScan.count,
      anonymizationChecksum: computeBoundedChecksum(anonymizedText),
    };
  }

  // Fallback: line/text level redaction when sample is free text or severely malformed
  const anonymizedText = redactCellValue(rawText);
  if (anonymizedText !== String(rawText ?? '')) {
    redactedValuesCount = 1;
  }
  const postScan = scanSampleForPii(anonymizedText, []);
  return {
    anonymizedText,
    droppedColumns,
    redactedValuesCount,
    residualPiiCount: postScan.count,
    anonymizationChecksum: computeBoundedChecksum(anonymizedText),
  };
}

export function computeIssueSignature({
  datasetId = '',
  version = '',
  category = '',
  fieldName = '',
  normalizedDetail = '',
} = {}) {
  const canonical = canonicalStableStringify({
    datasetId: String(datasetId).trim().toLowerCase(),
    version: String(version).trim().toLowerCase(),
    category: String(category).trim().toLowerCase(),
    fieldName: String(fieldName).trim().toLowerCase(),
    normalizedDetail: String(normalizedDetail).trim().toLowerCase().replace(/\s+/g, ' '),
  });
  return `SIG-${sha256HexSync(canonical).slice(0, 12).toUpperCase()}`;
}

export function groupReportsBySignature(reports = []) {
  const buckets = new Map();
  reports.forEach((report) => {
    const signature =
      report.issueSignature ||
      computeIssueSignature({
        datasetId: report.datasetId,
        version: report.version,
        category: report.category,
        fieldName: report.fieldName,
      });
    const groupKey = `${report.datasetId}::${report.version}::${signature}`;
    if (!buckets.has(groupKey)) {
      buckets.set(groupKey, {
        groupKey,
        datasetId: report.datasetId,
        version: report.version,
        signature,
        category: report.category,
        fieldName: report.fieldName,
        reports: [],
        firstCreatedAt: report.createdAt || '',
        latestCreatedAt: report.createdAt || '',
      });
    }
    const bucket = buckets.get(groupKey);
    bucket.reports.push(report);
    if (report.createdAt && (!bucket.firstCreatedAt || report.createdAt < bucket.firstCreatedAt)) {
      bucket.firstCreatedAt = report.createdAt;
    }
    if (report.createdAt && (!bucket.latestCreatedAt || report.createdAt > bucket.latestCreatedAt)) {
      bucket.latestCreatedAt = report.createdAt;
    }
  });

  return Array.from(buckets.values())
    .map((b) => ({ ...b, count: b.reports.length }))
    .sort((a, b) => b.count - a.count || a.groupKey.localeCompare(b.groupKey));
}

export function validateTrackingDates(
  { submittedDate = '', acknowledgementDate = '', responseDate = '' } = {},
  referenceDate = CATALOG_REFERENCE_DATE
) {
  const errors = [];
  const warnings = [];

  const sub = String(submittedDate || '').trim();
  const ack = String(acknowledgementDate || '').trim();
  const res = String(responseDate || '').trim();

  if (sub && !isValidIsoDate(sub)) errors.push('Submitted date must be a valid YYYY-MM-DD calendar date.');
  if (ack && !isValidIsoDate(ack)) errors.push('Acknowledgement date must be a valid YYYY-MM-DD calendar date.');
  if (res && !isValidIsoDate(res)) errors.push('Response date must be a valid YYYY-MM-DD calendar date.');

  if (sub && ack && isValidIsoDate(sub) && isValidIsoDate(ack) && ack < sub) {
    errors.push('Acknowledgement date cannot be earlier than submitted date.');
  }
  if (ack && res && isValidIsoDate(ack) && isValidIsoDate(res) && res < ack) {
    errors.push('Response date cannot be earlier than acknowledgement date.');
  }
  if (sub && res && isValidIsoDate(sub) && isValidIsoDate(res) && res < sub) {
    errors.push('Response date cannot be earlier than submitted date.');
  }

  if (isValidIsoDate(referenceDate)) {
    if (sub && isValidIsoDate(sub) && sub > referenceDate) {
      warnings.push(`Submitted date (${sub}) is in the future compared with reference date ${referenceDate}.`);
    }
    if (ack && isValidIsoDate(ack) && ack > referenceDate) {
      warnings.push(`Acknowledgement date (${ack}) is in the future compared with reference date ${referenceDate}.`);
    }
    if (res && isValidIsoDate(res) && res > referenceDate) {
      warnings.push(`Response date (${res}) is in the future compared with reference date ${referenceDate}.`);
    }
  }

  return { valid: errors.length === 0, errors, warnings };
}

/**
 * Strict public status gate:
 * NEVER claims agency status from user-entered dates.
 * Publishes OFFICIAL_RESPONSE_PUBLISHED ONLY when a verifiable official response URL +
 * publication date + verification date are recorded.
 */
export function derivePublicStatus(report) {
  if (!report) {
    return {
      status: PUBLIC_STATUS_VALUES.NO_VERIFIED_RESPONSE,
      label: 'No verified official response',
      verifiedSourceUrl: null,
      publishedDate: null,
      verifiedDate: null,
    };
  }

  const official = report.officialResponse;
  if (
    official &&
    official.verifiedPublished === true &&
    isSafeHttpsUrl(official.sourceUrl) &&
    isValidIsoDate(official.publishedDate) &&
    isValidIsoDate(official.verifiedDate)
  ) {
    return {
      status: PUBLIC_STATUS_VALUES.OFFICIAL_RESPONSE_PUBLISHED,
      label: 'Official response verifiably published',
      verifiedSourceUrl: official.sourceUrl,
      publishedDate: official.publishedDate,
      verifiedDate: official.verifiedDate,
      summary: sanitizePlainText(official.summary || '', { max: 400 }),
    };
  }

  if (report.editorialStatus !== 'approved_for_public_log') {
    return {
      status: PUBLIC_STATUS_VALUES.PENDING_REVIEW,
      label: 'Pending editorial review (no public agency status)',
      verifiedSourceUrl: null,
      publishedDate: null,
      verifiedDate: null,
    };
  }

  return {
    status: PUBLIC_STATUS_VALUES.NO_VERIFIED_RESPONSE,
    label: 'Logged in public tracker — no verified official response yet',
    verifiedSourceUrl: null,
    publishedDate: null,
    verifiedDate: null,
  };
}

export function validateReportDraft(draft = {}, dataset = null, piiScan = null) {
  const errors = [];
  if (!dataset || !dataset.id) {
    errors.push('Select a verified catalogue dataset before preparing a report.');
  }
  const fieldName = sanitizePlainText(draft.fieldName || '', { max: 120, multiline: false });
  if (!fieldName) {
    errors.push('Field / column name is required.');
  }
  if (!VALID_CATEGORY_IDS.has(draft.category)) {
    errors.push('Choose a valid issue category.');
  }
  const summary = sanitizePlainText(draft.summary || '', { max: 600 });
  if (summary.length < 15) {
    errors.push('Provide a factual issue summary of at least 15 characters.');
  }
  if (ACCUSATORY_TERMS_RE.test(summary)) {
    errors.push(
      'Use neutral, evidence-based wording. Avoid accusatory terms (e.g. fraud, scam, corruption) when describing data anomalies.'
    );
  }
  const sample = String(draft.sampleText || '').trim();
  if (!sample) {
    errors.push('Include a reproducible anonymized example (CSV or text snippet).');
  }
  if (piiScan && piiScan.hasPii) {
    errors.push(
      'Potential personal or sensitive data detected in the sample. Anonymize or redact before adding to the queue or generating a request.'
    );
  }
  return { valid: errors.length === 0, errors };
}

export function applyEditorialDecision(
  report,
  { nextStatus, reviewerNote = '', checkedAt = CATALOG_REFERENCE_DATE } = {}
) {
  if (!report) return { ok: false, error: 'Report not found.' };
  if (!VALID_EDITORIAL_STATUSES.has(nextStatus)) {
    return { ok: false, error: `Invalid editorial status: ${nextStatus}.` };
  }
  const cleanNote = sanitizePlainText(reviewerNote, { max: 500 });
  if (
    ['needs_redaction', 'needs_source_check', 'rejected_duplicate'].includes(nextStatus) &&
    cleanNote.length < 5
  ) {
    return {
      ok: false,
      error: 'A brief editorial note (at least 5 characters) is required for this status.',
    };
  }
  if (nextStatus === 'approved_for_public_log') {
    if (!report.sampleAnonymized || (report.piiFindingsCount || 0) > 0) {
      return {
        ok: false,
        error: 'Cannot approve for public display until personal information is completely redacted.',
      };
    }
  }
  return {
    ok: true,
    report: {
      ...report,
      editorialStatus: nextStatus,
      editorialNotes: cleanNote || report.editorialNotes || '',
      editorialCheckedAt: isValidIsoDate(checkedAt) ? checkedAt : CATALOG_REFERENCE_DATE,
    },
  };
}

export function buildStructuredCorrectionRequest({
  report,
  dataset,
  editorialExplanation = null,
  referenceDate = CATALOG_REFERENCE_DATE,
} = {}) {
  if (!report || !dataset) {
    return null;
  }
  const channel =
    OFFICIAL_FEEDBACK_CHANNELS[dataset.feedbackChannelId] ||
    OFFICIAL_FEEDBACK_CHANNELS.ogd_feedback;
  const publicStatus = derivePublicStatus(report);
  const freshness = evaluateDatasetFreshness(dataset, referenceDate);

  const safeExample = report.sampleAnonymized
    ? report.reproducibleExample
    : anonymizeCsvSample(report.reproducibleExample).anonymizedText;

  const bundle = {
    schema: 'chs-open-data-correction-request/v1',
    generatedDate: referenceDate,
    nonEndorsementNotice:
      'Prepared independently using Civic Help Setu. Original source records are unchanged. User-entered dates do not represent agency status.',
    sourceRecord: {
      datasetId: dataset.id,
      title: dataset.title,
      publisher: dataset.publisher,
      jurisdiction: dataset.jurisdiction,
      version: report.version || dataset.version,
      publicationDate: report.publicationDate || dataset.publicationDate,
      effectiveDate: dataset.effectiveDate,
      lastVerifiedDate: dataset.lastVerifiedDate,
      freshnessStatus: freshness.status,
      sourceUrl: dataset.sourceUrl,
      licence: dataset.licence,
      sourceChecksum: dataset.sourceChecksum,
      checksumAlgorithm: dataset.checksumAlgorithm || 'SHA-256',
      dataKind: dataset.dataKind,
    },
    editorialContext: editorialExplanation
      ? {
          separateFromSourceRecord: true,
          summary: editorialExplanation.summary,
        }
      : null,
    issueReport: {
      reportId: report.id,
      issueSignature:
        report.issueSignature ||
        computeIssueSignature({
          datasetId: dataset.id,
          version: report.version || dataset.version,
          category: report.category,
          fieldName: report.fieldName,
        }),
      category: report.category,
      fieldName: report.fieldName,
      summary: sanitizePlainText(report.summary, { max: 600 }),
      anonymizedExample: safeExample,
      sampleChecksum: report.sampleChecksum || computeBoundedChecksum(safeExample).digest,
      sampleAnonymized: true,
      editorialStatus: report.editorialStatus,
    },
    officialFeedbackChannel: {
      channelName: channel.channelName,
      channelUrl: channel.channelUrl,
      ticketNumberReturned: channel.ticketNumberReturned,
      ticketNumberSummary: channel.ticketNumberSummary,
      submissionNotes: channel.submissionNotes,
    },
    userEnteredTracking: {
      disclaimer: 'User-entered notes only — does not verify or claim agency status.',
      submittedDate: report.userTracking?.submittedDate || null,
      acknowledgementDate: report.userTracking?.acknowledgementDate || null,
      responseDate: report.userTracking?.responseDate || null,
      userReferenceNote: sanitizePlainText(report.userTracking?.userReferenceNote || '', { max: 120 }),
    },
    publicStatus,
  };

  const markdownLines = [
    `# Dataset Correction Request Draft (${bundle.issueReport.reportId})`,
    '',
    `> ${bundle.nonEndorsementNotice}`,
    '',
    '## Source Dataset Reference',
    `- **Title:** ${bundle.sourceRecord.title}`,
    `- **Dataset ID:** ${bundle.sourceRecord.datasetId}`,
    `- **Publisher:** ${bundle.sourceRecord.publisher}`,
    `- **Jurisdiction:** ${bundle.sourceRecord.jurisdiction}`,
    `- **Version:** ${bundle.sourceRecord.version}`,
    `- **Publication Date:** ${bundle.sourceRecord.publicationDate}`,
    `- **Effective Date:** ${bundle.sourceRecord.effectiveDate}`,
    `- **Last Verified Date:** ${bundle.sourceRecord.lastVerifiedDate} (${bundle.sourceRecord.freshnessStatus})`,
    `- **Source URL:** ${bundle.sourceRecord.sourceUrl}`,
    `- **Licence:** ${bundle.sourceRecord.licence}`,
    `- **Source Checksum (${bundle.sourceRecord.checksumAlgorithm}):** ${bundle.sourceRecord.sourceChecksum}`,
    '',
    '## Reported Quality Issue',
    `- **Issue Signature:** ${bundle.issueReport.issueSignature}`,
    `- **Category:** ${bundle.issueReport.category}`,
    `- **Field Name:** ${bundle.issueReport.fieldName}`,
    `- **Summary:** ${bundle.issueReport.summary}`,
    `- **Sample Checksum:** ${bundle.issueReport.sampleChecksum}`,
    '',
    '### Anonymized Reproducible Example',
    '```csv',
    bundle.issueReport.anonymizedExample,
    '```',
    '',
    '## Official Feedback Channel',
    `- **Channel:** ${bundle.officialFeedbackChannel.channelName}`,
    `- **URL:** ${bundle.officialFeedbackChannel.channelUrl}`,
    `- **Ticket Number Returned:** ${bundle.officialFeedbackChannel.ticketNumberSummary}`,
    `- **Notes:** ${bundle.officialFeedbackChannel.submissionNotes}`,
    '',
    '## Public Status',
    `- ${publicStatus.label}`,
    ...(publicStatus.verifiedSourceUrl
      ? [`- Verified Official Response URL: ${publicStatus.verifiedSourceUrl} (Published: ${publicStatus.publishedDate}, Verified: ${publicStatus.verifiedDate})`]
      : []),
    '',
    '## User-Entered Tracking (Not Agency Status)',
    `- Submitted Date: ${bundle.userEnteredTracking.submittedDate || 'Not recorded'}`,
    `- Acknowledgement Date: ${bundle.userEnteredTracking.acknowledgementDate || 'Not recorded'}`,
    `- Response Date: ${bundle.userEnteredTracking.responseDate || 'Not recorded'}`,
  ];

  return {
    bundle,
    markdown: markdownLines.join('\n'),
  };
}
