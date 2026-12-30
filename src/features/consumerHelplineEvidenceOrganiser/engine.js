/**
 * @file engine.js
 * @description Pure logic for sensitive payment-credential detection and
 * redaction, validation, source freshness classification, chronological
 * timeline ordering, summary generation, safe exports, and fault-tolerant
 * localStorage persistence for the Consumer Helpline Complaint Evidence
 * Organiser (#7891).
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import {
  COMMUNICATION_CHANNELS,
  DISPUTE_CATEGORIES,
  FIELD_LIMITS,
  INVOICE_DOC_TYPES,
  INVOICE_STATUSES,
  JURISDICTION_SCOPES,
  OFFICIAL_SOURCES,
  ORGANISER_META,
  PAYMENT_MODE_LABELS,
  PRE_SUBMISSION_CHECKLIST,
} from './catalog.js';

export const STORAGE_KEY = 'chs_consumer_helpline_evidence_v1';

// Deliberately ordered so specific payment labels catch credentials before
// generic rules while avoiding false positives on simple dates or short amounts.
const PAYMENT_CREDENTIAL_RULES = [
  {
    label: 'OTP/PIN',
    pattern: /\b(?:otp|pin|passcode|mpin|tpin|upi\s*pin)\s*[:=#-]?\s*\d{4,8}\b/gi,
    replacement: '[REDACTED_OTP]',
  },
  {
    label: 'CVV/CVC',
    pattern: /\b(?:cvv|cvc|cvn|cid|security\s*code)\s*[:=#-]?\s*\d{3,4}\b/gi,
    replacement: '[REDACTED_CVV]',
  },
  {
    label: 'card number',
    pattern: /(?<!\d)(?:\d{4}[\s-]){2,3}\d{3,7}(?!\d)/g,
    replacement: '[REDACTED_CARD]',
  },
  {
    label: 'card number',
    pattern: /(?<!\d)\d{13,19}(?!\d)/g,
    replacement: '[REDACTED_CARD]',
  },
  {
    label: 'card expiry',
    pattern: /\b(?:exp(?:iry|ires)?|valid\s*thru)\s*[:=#-]?\s*(?:0[1-9]|1[0-2])\s*\/\s*(?:\d{2}|\d{4})\b/gi,
    replacement: '[REDACTED_EXPIRY]',
  },
  {
    label: 'bank account number',
    pattern: /\b(?:acct?|account|a\/c|iban)\s*(?:no\.?|number|#)?\s*[:=#-]?\s*[A-Z0-9]{6,22}\b/gi,
    replacement: '[REDACTED_ACCOUNT]',
  },
  {
    label: 'IFSC code',
    pattern: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi,
    replacement: '[REDACTED_IFSC]',
  },
  {
    label: 'UPI handle',
    pattern:
      /\b[A-Za-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|upi|ibl|paytm|apl|axl|fbl|kotak|pingpay|waaxis|wahdfcbank|waicici|wasbi)\b/gi,
    replacement: '[REDACTED_UPI]',
  },
  {
    label: 'grievance/case reference',
    pattern:
      /\b(?:CC|DC|SC|NC|DCDRC|SCDRC|NCDRC|NCH|CONF|DOCKET|DIARY|EJG)[/-][A-Z0-9/-]{3,}\b/gi,
    replacement: '[REDACTED_CASE_REF]',
  },
];

const PAYMENT_CREDENTIAL_LABELS = new Set([
  'OTP/PIN',
  'CVV/CVC',
  'card number',
  'card expiry',
  'bank account number',
  'IFSC code',
  'UPI handle',
  'credential or token',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Parses a strict YYYY-MM-DD date string into UTC midnight Date or null.
 */
export function parseIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return null;
  const [yearStr, monthStr, dayStr] = value.trim().split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return dt;
}

/**
 * Returns whole days between two YYYY-MM-DD dates (later minus earlier).
 */
export function diffDaysIso(earlierIso, laterIso) {
  const earlier = parseIsoDate(earlierIso);
  const later = parseIsoDate(laterIso);
  if (!earlier || !later) return null;
  return Math.round((later.getTime() - earlier.getTime()) / 86400000);
}

/**
 * Detects sensitive personal data and payment credentials in raw text.
 */
export function detectSensitiveData(value) {
  if (typeof value !== 'string' || !value.trim()) return [];
  const cleaned = sanitizePlainText(value, { max: FIELD_LIMITS.longText * 2, multiline: true });
  const findings = [];

  for (const rule of PAYMENT_CREDENTIAL_RULES) {
    rule.pattern.lastIndex = 0;
    if (rule.pattern.test(cleaned)) {
      findings.push(rule.label);
    }
    rule.pattern.lastIndex = 0;
  }

  const afterBase = minimizeForExternal(cleaned);
  if (afterBase !== cleaned) {
    if (afterBase.includes('[REDACTED_SECRET]')) findings.push('credential or token');
    if (afterBase.includes('[REDACTED_EMAIL]')) findings.push('email address');
    if (afterBase.includes('[REDACTED_PHONE]')) findings.push('phone number');
    if (afterBase.includes('[REDACTED_AADHAAR]')) findings.push('Aadhaar-like number');
    if (afterBase.includes('[REDACTED_PAN]')) findings.push('PAN-like identifier');
    if (afterBase.includes('[REDACTED_ID]')) findings.push('government ID number');
    if (afterBase.includes('[REDACTED_LOCATION]')) findings.push('exact GPS coordinates');
    if (afterBase.includes('[REDACTED_REF]')) findings.push('reference ID');
  }

  return Array.from(new Set(findings));
}

/**
 * Returns true if text contains payment credentials or secrets that should
 * never be stored in this organiser.
 */
export function hasSensitivePaymentCredential(value) {
  return detectSensitiveData(value).some((item) => PAYMENT_CREDENTIAL_LABELS.has(item));
}

/**
 * Strips markup, control characters, personal identifiers, secrets, and
 * payment credentials before persisting or exporting free-text input.
 */
export function redactSensitiveText(
  value,
  { max = FIELD_LIMITS.summaryText, multiline = true } = {},
) {
  const cleaned = sanitizePlainText(value, { max: max * 2, multiline });
  let output = cleaned;
  for (const rule of PAYMENT_CREDENTIAL_RULES) {
    output = output.replace(rule.pattern, rule.replacement);
  }
  output = minimizeForExternal(output);
  if (!multiline) {
    output = output.replace(/\s+/g, ' ');
  }
  return output.trim().slice(0, max);
}

/**
 * Allows HTTPS URLs only and rejects non-HTTPS schemes, embedded credentials,
 * and control characters.
 */
export function safeHttpsUrl(value) {
  const candidate = safeHttpUrl(value);
  if (!candidate || !candidate.startsWith('https://')) return '';
  return candidate;
}

/**
 * Strips query strings and fragments before displaying or exporting an HTTPS URL.
 */
export function safeShareableHttpsUrl(value) {
  const valid = safeHttpsUrl(value);
  if (!valid) return '';
  const stripped = stripUrlForSharing(valid);
  return stripped && stripped.startsWith('https://') ? stripped : valid;
}

/**
 * Neutralizes spreadsheet formula injection (=, +, -, @, tab, CR) and quotes cell.
 */
export function escapeCsvCell(value) {
  const text = String(value ?? '');
  const neutralized = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

/**
 * Formats an optional INR numeric string safely without throwing.
 */
export function parseAmountInr(raw) {
  const text = String(raw ?? '').replace(/[₹,\s]/g, '').trim();
  if (!text) return { empty: true, valid: true, value: null };
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) {
    return { empty: false, valid: false, value: null };
  }
  const num = Number(text);
  if (!Number.isFinite(num) || num < 0 || num > 1000000000) {
    return { empty: false, valid: false, value: null };
  }
  return { empty: false, valid: true, value: num };
}

export function formatInr(amount) {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) return 'Not specified';
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `INR ${amount.toFixed(2)}`;
  }
}

/**
 * Evaluates source freshness and edge-case status relative to an as-of date.
 */
export function evaluateSourceFreshness(source, asOfDate = ORGANISER_META.defaultAsOfDate) {
  if (!source || typeof source !== 'object') {
    return { status: 'incomplete', label: 'Incomplete', ageDays: null, caution: true };
  }
  const url = safeShareableHttpsUrl(source.url);
  if (!url || !source.lastVerifiedDate || source.dataStatus === 'incomplete') {
    return {
      status: 'incomplete',
      label: 'Unavailable / Incomplete',
      ageDays: null,
      caution: true,
      url,
    };
  }
  if (source.dataStatus === 'superseded') {
    return {
      status: 'superseded',
      label: 'Superseded — use e-Jagriti',
      ageDays: diffDaysIso(source.lastVerifiedDate, asOfDate),
      caution: true,
      url,
    };
  }
  if (source.dataStatus === 'unavailable') {
    return {
      status: 'unavailable',
      label: 'Unavailable / Legacy',
      ageDays: diffDaysIso(source.lastVerifiedDate, asOfDate),
      caution: true,
      url,
    };
  }
  if (source.dataStatus === 'conflicting') {
    return {
      status: 'conflicting',
      label: 'Conflicting guidance warning',
      ageDays: diffDaysIso(source.lastVerifiedDate, asOfDate),
      caution: true,
      url,
    };
  }
  const ageDays = diffDaysIso(source.lastVerifiedDate, asOfDate);
  if (ageDays === null) {
    return {
      status: 'incomplete',
      label: 'Verification date invalid',
      ageDays: null,
      caution: true,
      url,
    };
  }
  if (ageDays > ORGANISER_META.staleThresholdDays) {
    return {
      status: 'stale',
      label: `Stale (${ageDays}d old — re-verify)`,
      ageDays,
      caution: true,
      url,
    };
  }
  return {
    status: 'verified',
    label: ageDays >= 0 ? `Verified (${source.lastVerifiedDate})` : 'Verified (future ref date)',
    ageDays,
    caution: ageDays < 0,
    url,
  };
}

export function getDefaultOrganiserState() {
  return {
    schemaVersion: ORGANISER_META.schemaVersion,
    asOfDate: ORGANISER_META.defaultAsOfDate,
    jurisdictionScope: 'all_india_nch',
    purchase: {
      sellerName: '',
      itemSummary: '',
      disputeCategory: 'goods_defect',
      purchaseDate: '',
      defectDate: '',
      amountPaidInr: '',
      paymentMode: 'unspecified',
      orderReference: '',
      reliefRequested: '',
      issueNotes: '',
    },
    invoices: [],
    communications: [],
    checkedIds: [],
    updatedAt: '',
  };
}

export function sanitizeInvoiceEntry(entry = {}) {
  const validTypes = new Set(INVOICE_DOC_TYPES.map((t) => t.id));
  const validStatuses = new Set(INVOICE_STATUSES.map((s) => s.id));
  const docType = validTypes.has(entry.docType) ? entry.docType : 'other_doc';
  const status = validStatuses.has(entry.status) ? entry.status : 'ready';
  return {
    id: sanitizePlainText(String(entry.id || ''), { max: 80, multiline: false }),
    label: redactSensitiveText(entry.label || '', { max: FIELD_LIMITS.shortText, multiline: false }),
    docType,
    issueDate: parseIsoDate(entry.issueDate) ? String(entry.issueDate).trim() : '',
    fileRef: redactSensitiveText(entry.fileRef || '', {
      max: FIELD_LIMITS.shortText,
      multiline: false,
    }),
    status,
    notes: redactSensitiveText(entry.notes || '', { max: 300, multiline: false }),
  };
}

export function sanitizeCommunicationEntry(entry = {}) {
  const validChannels = new Set(COMMUNICATION_CHANNELS.map((c) => c.id));
  const validDirections = new Set(['sent', 'received', 'call_note']);
  return {
    id: sanitizePlainText(String(entry.id || ''), { max: 80, multiline: false }),
    date: parseIsoDate(entry.date) ? String(entry.date).trim() : '',
    channel: validChannels.has(entry.channel) ? entry.channel : 'email',
    direction: validDirections.has(entry.direction) ? entry.direction : 'sent',
    counterpart: redactSensitiveText(entry.counterpart || '', {
      max: FIELD_LIMITS.shortText,
      multiline: false,
    }),
    summary: redactSensitiveText(entry.summary || '', {
      max: FIELD_LIMITS.summaryText,
      multiline: true,
    }),
    promisedAction: redactSensitiveText(entry.promisedAction || '', {
      max: 240,
      multiline: false,
    }),
    followUpDate: parseIsoDate(entry.followUpDate) ? String(entry.followUpDate).trim() : '',
  };
}

export function sanitizeOrganiserState(raw) {
  const defaults = getDefaultOrganiserState();
  if (!raw || typeof raw !== 'object') return defaults;

  const validJurisdictions = new Set(JURISDICTION_SCOPES.map((j) => j.id));
  const validCategories = new Set(DISPUTE_CATEGORIES.map((c) => c.id));
  const validPayments = new Set(PAYMENT_MODE_LABELS.map((p) => p.id));
  const validChecklist = new Set(PRE_SUBMISSION_CHECKLIST.map((c) => c.id));
  const p = raw.purchase && typeof raw.purchase === 'object' ? raw.purchase : {};
  const parsedAmount = parseAmountInr(p.amountPaidInr);

  return {
    schemaVersion: ORGANISER_META.schemaVersion,
    asOfDate: parseIsoDate(raw.asOfDate) ? raw.asOfDate : defaults.asOfDate,
    jurisdictionScope: validJurisdictions.has(raw.jurisdictionScope)
      ? raw.jurisdictionScope
      : defaults.jurisdictionScope,
    purchase: {
      sellerName: redactSensitiveText(p.sellerName || '', {
        max: FIELD_LIMITS.shortText,
        multiline: false,
      }),
      itemSummary: redactSensitiveText(p.itemSummary || '', {
        max: FIELD_LIMITS.shortText,
        multiline: false,
      }),
      disputeCategory: validCategories.has(p.disputeCategory)
        ? p.disputeCategory
        : defaults.purchase.disputeCategory,
      purchaseDate: parseIsoDate(p.purchaseDate) ? String(p.purchaseDate).trim() : '',
      defectDate: parseIsoDate(p.defectDate) ? String(p.defectDate).trim() : '',
      amountPaidInr: parsedAmount.valid && !parsedAmount.empty ? String(parsedAmount.value) : '',
      paymentMode: validPayments.has(p.paymentMode)
        ? p.paymentMode
        : defaults.purchase.paymentMode,
      orderReference: redactSensitiveText(p.orderReference || '', {
        max: FIELD_LIMITS.shortText,
        multiline: false,
      }),
      reliefRequested: redactSensitiveText(p.reliefRequested || '', {
        max: 400,
        multiline: true,
      }),
      issueNotes: redactSensitiveText(p.issueNotes || '', {
        max: FIELD_LIMITS.summaryText,
        multiline: true,
      }),
    },
    invoices: Array.isArray(raw.invoices)
      ? raw.invoices
          .filter((item) => item && typeof item === 'object')
          .slice(0, FIELD_LIMITS.maxInvoices)
          .map(sanitizeInvoiceEntry)
          .filter((item) => item.id && item.label)
      : [],
    communications: Array.isArray(raw.communications)
      ? raw.communications
          .filter((item) => item && typeof item === 'object')
          .slice(0, FIELD_LIMITS.maxCommunications)
          .map(sanitizeCommunicationEntry)
          .filter((item) => item.id && item.date && item.summary)
      : [],
    checkedIds: Array.isArray(raw.checkedIds)
      ? Array.from(
          new Set(raw.checkedIds.filter((id) => typeof id === 'string' && validChecklist.has(id))),
        )
      : [],
    updatedAt: sanitizePlainText(String(raw.updatedAt || ''), { max: 30, multiline: false }),
  };
}

/**
 * Validates purchase details and returns field errors, warnings, and detected
 * sensitive-data flags.
 */
export function validatePurchaseDetails(purchase = {}, asOfDate = ORGANISER_META.defaultAsOfDate) {
  const errors = {};
  const warnings = [];
  const sensitiveFields = [];

  const sellerName = String(purchase.sellerName ?? '').trim();
  const itemSummary = String(purchase.itemSummary ?? '').trim();
  const purchaseDate = String(purchase.purchaseDate ?? '').trim();
  const defectDate = String(purchase.defectDate ?? '').trim();
  const amountResult = parseAmountInr(purchase.amountPaidInr);

  if (!sellerName) {
    errors.sellerName = 'Enter the seller, marketplace, or service provider name.';
  } else if (sellerName.length > FIELD_LIMITS.shortText) {
    errors.sellerName = `Keep seller name within ${FIELD_LIMITS.shortText} characters.`;
  }

  if (!itemSummary) {
    errors.itemSummary = 'Briefly describe the product or service purchased.';
  } else if (itemSummary.length > FIELD_LIMITS.shortText) {
    errors.itemSummary = `Keep product or service summary within ${FIELD_LIMITS.shortText} characters.`;
  }

  if (!purchaseDate) {
    errors.purchaseDate = 'Select or enter the purchase date (YYYY-MM-DD).';
  } else if (!parseIsoDate(purchaseDate)) {
    errors.purchaseDate = 'Use a valid calendar date in YYYY-MM-DD format.';
  } else {
    const daysSincePurchase = diffDaysIso(purchaseDate, asOfDate);
    if (daysSincePurchase !== null && daysSincePurchase < 0) {
      errors.purchaseDate = `Purchase date cannot be after ${asOfDate}.`;
    } else if (daysSincePurchase !== null && daysSincePurchase > 730) {
      warnings.push(
        'Purchase date is more than 2 years ago. Under CPA 2019 Section 69, formal complaints generally have a 2-year limitation period from when the cause of action arose — verify eligibility with a qualified authority.',
      );
    }
  }

  if (defectDate) {
    if (!parseIsoDate(defectDate)) {
      errors.defectDate = 'Use a valid calendar date in YYYY-MM-DD format.';
    } else {
      const daysSinceDefect = diffDaysIso(defectDate, asOfDate);
      if (daysSinceDefect !== null && daysSinceDefect < 0) {
        errors.defectDate = `Issue date cannot be after ${asOfDate}.`;
      }
      if (purchaseDate && parseIsoDate(purchaseDate)) {
        const gap = diffDaysIso(purchaseDate, defectDate);
        if (gap !== null && gap < 0) {
          errors.defectDate = 'Issue/defect date cannot be earlier than the purchase date.';
        }
      }
    }
  }

  if (!amountResult.valid) {
    errors.amountPaidInr = 'Enter a valid non-negative amount in rupees (e.g. 2499 or 2499.50).';
  }

  const textFieldsToScan = [
    ['sellerName', purchase.sellerName],
    ['itemSummary', purchase.itemSummary],
    ['orderReference', purchase.orderReference],
    ['reliefRequested', purchase.reliefRequested],
    ['issueNotes', purchase.issueNotes],
  ];

  for (const [field, value] of textFieldsToScan) {
    const findings = detectSensitiveData(String(value ?? ''));
    if (findings.length > 0) {
      sensitiveFields.push({ field, findings });
      if (findings.some((item) => PAYMENT_CREDENTIAL_LABELS.has(item))) {
        warnings.push(
          `Sensitive payment/credential data detected in ${field} (${findings.join(', ')}). It will be redacted before saving or exporting.`,
        );
      }
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    warnings: Array.from(new Set(warnings)),
    sensitiveFields,
    parsedAmount: amountResult.value,
  };
}

export function validateInvoiceEntry(entry = {}, asOfDate = ORGANISER_META.defaultAsOfDate) {
  const errors = {};
  const label = String(entry.label ?? '').trim();
  const issueDate = String(entry.issueDate ?? '').trim();

  if (!label) {
    errors.label = 'Enter a clear invoice or evidence label (e.g. Tax invoice copy).';
  } else if (label.length > FIELD_LIMITS.shortText) {
    errors.label = `Keep the label within ${FIELD_LIMITS.shortText} characters.`;
  }

  if (issueDate) {
    if (!parseIsoDate(issueDate)) {
      errors.issueDate = 'Use a valid date in YYYY-MM-DD format.';
    } else {
      const age = diffDaysIso(issueDate, asOfDate);
      if (age !== null && age < 0) {
        errors.issueDate = `Document date cannot be after ${asOfDate}.`;
      }
    }
  }

  const findings = Array.from(
    new Set([
      ...detectSensitiveData(String(entry.label ?? '')),
      ...detectSensitiveData(String(entry.fileRef ?? '')),
      ...detectSensitiveData(String(entry.notes ?? '')),
    ]),
  );

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    sensitiveFindings: findings,
  };
}

export function validateCommunicationEntry(entry = {}, asOfDate = ORGANISER_META.defaultAsOfDate) {
  const errors = {};
  const date = String(entry.date ?? '').trim();
  const summary = String(entry.summary ?? '').trim();
  const followUpDate = String(entry.followUpDate ?? '').trim();

  if (!date) {
    errors.date = 'Enter the communication date (YYYY-MM-DD).';
  } else if (!parseIsoDate(date)) {
    errors.date = 'Use a valid date in YYYY-MM-DD format.';
  } else {
    const age = diffDaysIso(date, asOfDate);
    if (age !== null && age < 0) {
      errors.date = `Communication date cannot be after ${asOfDate}.`;
    }
  }

  if (!summary) {
    errors.summary = 'Summarize what was sent, received, or discussed in plain factual language.';
  } else if (summary.length > FIELD_LIMITS.summaryText) {
    errors.summary = `Keep summary within ${FIELD_LIMITS.summaryText} characters.`;
  }

  if (followUpDate && !parseIsoDate(followUpDate)) {
    errors.followUpDate = 'Use a valid follow-up date in YYYY-MM-DD format.';
  }

  const findings = Array.from(
    new Set([
      ...detectSensitiveData(String(entry.counterpart ?? '')),
      ...detectSensitiveData(String(entry.summary ?? '')),
      ...detectSensitiveData(String(entry.promisedAction ?? '')),
    ]),
  );

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    sensitiveFindings: findings,
  };
}

export function sortCommunicationsChronologically(entries = []) {
  return [...entries].sort((a, b) => {
    const dateCmp = String(a.date || '').localeCompare(String(b.date || ''));
    if (dateCmp !== 0) return dateCmp;
    return String(a.id || '').localeCompare(String(b.id || ''));
  });
}

function getLabel(list, id, fallback = 'Not specified') {
  return list.find((item) => item.id === id)?.label || fallback;
}

/**
 * Evaluates factual preparation completeness (no outcome prediction).
 */
export function evaluateReadiness(state, asOfDate = ORGANISER_META.defaultAsOfDate) {
  const safe = sanitizeOrganiserState(state);
  const purchaseCheck = validatePurchaseDetails(safe.purchase, asOfDate);
  const readyInvoices = safe.invoices.filter((i) => i.status === 'ready').length;
  const needsRedactionInvoices = safe.invoices.filter((i) => i.status === 'needs_redaction').length;
  const missingInvoices = safe.invoices.filter((i) => i.status === 'missing').length;
  const hasComm = safe.communications.length > 0;
  const hasRelief = Boolean(safe.purchase.reliefRequested);
  const checklistDone = safe.checkedIds.length;

  const missingSteps = [];
  if (!purchaseCheck.valid) missingSteps.push('Complete required purchase details.');
  if (safe.invoices.length === 0) missingSteps.push('Add at least one invoice or proof record.');
  if (needsRedactionInvoices > 0) {
    missingSteps.push(
      `Mask sensitive details on ${needsRedactionInvoices} document${needsRedactionInvoices === 1 ? '' : 's'} marked for redaction.`,
    );
  }
  if (!hasComm) missingSteps.push('Log at least one communication attempt or call note.');
  if (!hasRelief) missingSteps.push('Write the practical remedy/relief you are requesting.');
  if (checklistDone < PRE_SUBMISSION_CHECKLIST.length) {
    missingSteps.push(
      `Review remaining pre-submission checks (${checklistDone}/${PRE_SUBMISSION_CHECKLIST.length} checked).`,
    );
  }

  return {
    purchaseComplete: purchaseCheck.valid,
    purchaseWarnings: purchaseCheck.warnings,
    invoiceCount: safe.invoices.length,
    readyInvoices,
    needsRedactionInvoices,
    missingInvoices,
    communicationCount: safe.communications.length,
    checklistDone,
    checklistTotal: PRE_SUBMISSION_CHECKLIST.length,
    missingSteps,
    readyForReview:
      purchaseCheck.valid &&
      safe.invoices.length > 0 &&
      needsRedactionInvoices === 0 &&
      hasComm &&
      hasRelief &&
      checklistDone === PRE_SUBMISSION_CHECKLIST.length,
  };
}

/**
 * Generates a plain-language, neutral complaint summary draft with verified
 * official citations and clear non-guarantee caveats.
 */
export function buildComplaintSummary(state, asOfDate = ORGANISER_META.defaultAsOfDate) {
  const safe = sanitizeOrganiserState(state);
  const jurisdiction =
    JURISDICTION_SCOPES.find((j) => j.id === safe.jurisdictionScope) || JURISDICTION_SCOPES[0];
  const amount = parseAmountInr(safe.purchase.amountPaidInr);
  const sortedComms = sortCommunicationsChronologically(safe.communications);
  const activeSources = OFFICIAL_SOURCES.filter(
    (s) => !evaluateSourceFreshness(s, asOfDate).caution,
  );

  const lines = [
    'CONSUMER COMPLAINT EVIDENCE SUMMARY (DRAFT FOR PERSONAL REVIEW)',
    'Notice: Prepared locally using Civic Help Setu. This is not a government filing, legal advice, or guarantee of any refund or outcome.',
    'Privacy: Sensitive payment credentials (card number, CVV, OTP, PIN, UPI ID, bank account, password) must NOT be included.',
    '',
    `Prepared against reference date: ${safe.asOfDate || asOfDate}`,
    `Jurisdiction scope: ${jurisdiction.label} [${jurisdiction.badge}]`,
    `Jurisdiction note: ${jurisdiction.guidance}`,
    '',
    '1. PURCHASE DETAILS',
    `- Seller / Provider: ${safe.purchase.sellerName || 'Not provided'}`,
    `- Product / Service: ${safe.purchase.itemSummary || 'Not provided'}`,
    `- Issue Category: ${getLabel(DISPUTE_CATEGORIES, safe.purchase.disputeCategory)}`,
    `- Purchase Date: ${safe.purchase.purchaseDate || 'Not provided'}`,
    `- Issue / Defect Date: ${safe.purchase.defectDate || 'Not provided'}`,
    `- Consideration Paid: ${amount.valid && !amount.empty ? formatInr(amount.value) : 'Not specified'}`,
    `- Payment Method (broad label only): ${getLabel(PAYMENT_MODE_LABELS, safe.purchase.paymentMode)}`,
    `- Order / Invoice Reference (redacted if needed): ${safe.purchase.orderReference || 'Not provided'}`,
    '',
    '2. ISSUE DESCRIPTION (FACTUAL)',
    safe.purchase.issueNotes || 'Not provided yet.',
    '',
    '3. INVOICES & SUPPORTING EVIDENCE',
  ];

  if (safe.invoices.length === 0) {
    lines.push('- No invoice or document records added yet.');
  } else {
    safe.invoices.forEach((doc, idx) => {
      const typeLabel = getLabel(INVOICE_DOC_TYPES, doc.docType, 'Document');
      const statusLabel = getLabel(INVOICE_STATUSES, doc.status, doc.status);
      const datePart = doc.issueDate ? ` | Date: ${doc.issueDate}` : '';
      const refPart = doc.fileRef ? ` | Local file label: ${doc.fileRef}` : '';
      const notesPart = doc.notes ? ` | Note: ${doc.notes}` : '';
      lines.push(`${idx + 1}. ${doc.label} [${typeLabel}] — ${statusLabel}${datePart}${refPart}${notesPart}`);
    });
  }

  lines.push('', '4. CHRONOLOGICAL COMMUNICATION RECORD');
  if (sortedComms.length === 0) {
    lines.push('- No communication records added yet.');
  } else {
    sortedComms.forEach((entry, idx) => {
      const channelLabel = getLabel(COMMUNICATION_CHANNELS, entry.channel, entry.channel);
      const who = entry.counterpart ? ` with ${entry.counterpart}` : '';
      const promise = entry.promisedAction ? ` | Next/Promised: ${entry.promisedAction}` : '';
      const followUp = entry.followUpDate ? ` | Follow-up: ${entry.followUpDate}` : '';
      lines.push(
        `${idx + 1}. ${entry.date} [${channelLabel} / ${entry.direction}]${who}: ${entry.summary}${promise}${followUp}`,
      );
    });
  }

  lines.push(
    '',
    '5. REMEDY / RELIEF REQUESTED',
    safe.purchase.reliefRequested || 'Not provided yet.',
    '',
    '6. VERIFIED OFFICIAL CHANNELS TO CONFIRM BEFORE FILING',
  );

  activeSources.forEach((src) => {
    lines.push(
      `- ${src.title}: ${safeShareableHttpsUrl(src.url)} (${src.jurisdictionLabel}; last verified ${src.lastVerifiedDate})`,
    );
  });

  lines.push(
    '',
    'Reminder: Filing on National Consumer Helpline (1915) is pre-litigation only and does not stop or extend the 2-year statutory limitation period under CPA 2019 Section 69.',
  );

  return lines.join('\n');
}

/**
 * Exports a redacted JSON evidence bundle with verified source metadata.
 */
export function exportEvidenceBundleJson(state, asOfDate = ORGANISER_META.defaultAsOfDate) {
  const safe = sanitizeOrganiserState(state);
  const sortedComms = sortCommunicationsChronologically(safe.communications);
  const sources = OFFICIAL_SOURCES.map((src) => {
    const freshness = evaluateSourceFreshness(src, asOfDate);
    return {
      id: src.id,
      title: src.title,
      issuingAuthority: src.issuingAuthority,
      jurisdictionLabel: src.jurisdictionLabel,
      url: freshness.url || '',
      lastVerifiedDate: src.lastVerifiedDate || '',
      status: freshness.status,
      ruleVersion: src.ruleVersion,
    };
  });

  const payload = {
    schemaVersion: ORGANISER_META.schemaVersion,
    tool: ORGANISER_META.id,
    generatedAt: asOfDate,
    disclaimer:
      'Personal preparation draft only. Not a government portal filing, legal advice, or guarantee of refund or resolution. Sensitive payment credentials are redacted and must not be stored.',
    jurisdictionScope: safe.jurisdictionScope,
    purchase: safe.purchase,
    invoices: safe.invoices,
    communications: sortedComms,
    checkedIds: safe.checkedIds,
    summaryText: buildComplaintSummary(safe, asOfDate),
    sources,
  };

  return JSON.stringify(payload, null, 2);
}

/**
 * Exports invoices and communication timeline as a formula-safe CSV file.
 */
export function exportRecordsCsv(state) {
  const safe = sanitizeOrganiserState(state);
  const headers = [
    'record_type',
    'date',
    'category_or_channel',
    'direction_or_status',
    'title_or_counterpart',
    'summary_or_file_ref',
    'notes_or_followup',
  ];

  const rows = [headers.map(escapeCsvCell).join(',')];

  safe.invoices.forEach((doc) => {
    rows.push(
      [
        'invoice_evidence',
        doc.issueDate || '',
        getLabel(INVOICE_DOC_TYPES, doc.docType, 'Document'),
        getLabel(INVOICE_STATUSES, doc.status, doc.status),
        doc.label,
        doc.fileRef || '',
        doc.notes || '',
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  });

  sortCommunicationsChronologically(safe.communications).forEach((entry) => {
    rows.push(
      [
        'communication',
        entry.date,
        getLabel(COMMUNICATION_CHANNELS, entry.channel, entry.channel),
        entry.direction,
        entry.counterpart || '',
        entry.summary,
        [entry.promisedAction, entry.followUpDate ? `follow-up ${entry.followUpDate}` : '']
          .filter(Boolean)
          .join(' | '),
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  });

  return rows.join('\n');
}

let inMemoryFallback = null;

function getSafeStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const probeKey = `${STORAGE_KEY}__probe`;
    window.localStorage.setItem(probeKey, '1');
    window.localStorage.removeItem(probeKey);
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadOrganiserState() {
  const defaults = getDefaultOrganiserState();
  const storage = getSafeStorage();
  try {
    const raw = storage ? storage.getItem(STORAGE_KEY) : inMemoryFallback;
    if (!raw) {
      return {
        state: defaults,
        warning: storage
          ? ''
          : 'Browser storage is unavailable; entries stay in memory for this session only.',
      };
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return {
        state: defaults,
        warning: 'Saved local draft was unreadable and has been safely reset.',
      };
    }
    return {
      state: sanitizeOrganiserState(parsed),
      warning: storage
        ? ''
        : 'Browser storage is unavailable; entries stay in memory for this session only.',
    };
  } catch {
    return {
      state: defaults,
      warning: 'Could not read saved browser data; starting with a clean local draft.',
    };
  }
}

export function saveOrganiserState(state) {
  const sanitized = sanitizeOrganiserState({
    ...state,
    updatedAt: new Date().toISOString().slice(0, 19),
  });
  const serialized = JSON.stringify(sanitized);
  const storage = getSafeStorage();
  if (!storage) {
    inMemoryFallback = serialized;
    return {
      ok: false,
      state: sanitized,
      warning: 'Browser storage is blocked or full; kept safely in memory for this session only.',
    };
  }
  try {
    storage.setItem(STORAGE_KEY, serialized);
    return { ok: true, state: sanitized, warning: '' };
  } catch {
    inMemoryFallback = serialized;
    return {
      ok: false,
      state: sanitized,
      warning: 'Could not save to browser storage (quota or privacy restriction); kept in memory.',
    };
  }
}

export function clearOrganiserState() {
  inMemoryFallback = null;
  const storage = getSafeStorage();
  if (!storage) {
    return { ok: true, state: getDefaultOrganiserState() };
  }
  try {
    storage.removeItem(STORAGE_KEY);
    return { ok: true, state: getDefaultOrganiserState() };
  } catch {
    return {
      ok: false,
      state: getDefaultOrganiserState(),
      warning: 'Could not clear browser storage directly; local draft reset in memory.',
    };
  }
}
