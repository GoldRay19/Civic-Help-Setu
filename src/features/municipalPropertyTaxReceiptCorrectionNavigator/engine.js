import { minimizeForExternal } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import {
  DISCREPANCY_TYPES,
  MUNICIPALITIES,
  NAVIGATOR_META,
  OFFICIAL_SOURCES,
  SAFE_DOCUMENT_GUIDANCE,
  TERMINOLOGY_GLOSSARY,
} from './catalog.js';

export const STORAGE_KEY = 'municipal-property-tax-receipt-correction-navigator:v1';

const EXTRA_SENSITIVE_PATTERNS = [
  [
    /\b(?:PID|UPIC|PTIN|SAS|SAC|ASSMT|ASM|CHALLAN|UTR|RRN|TXN|RCPT|REC|TENEMENT|ASSESSEE|HOLDING|DEED|MUT)[-_:/#\s]*[A-Z0-9]{4,24}\b/gi,
    '[REDACTED_PROPERTY_OR_PAYMENT_REF]',
  ],
  [/\b\d{10,22}\b/g, '[REDACTED_NUMBER]'],
  [/\b(?:a\/c|acct|account|bank\s*no|account\s*no)\s*[:#-]?\s*[A-Z0-9-]{6,22}\b/gi, '[REDACTED_ACCOUNT]'],
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  [/\b[a-zA-Z0-9._-]{2,64}@[a-zA-Z]{2,32}\b/g, '[REDACTED_UPI]'],
  [/\b(?:OTP|one[\s-]?time[\s-]?password|verification\s*code)\s*[:#-]?\s*\d{4,8}\b/gi, '[REDACTED_OTP]'],
];

const SENSITIVE_CHECKS = [
  { label: 'Aadhaar-like 12-digit number', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/ },
  { label: 'PAN-like identifier', regex: /\b[A-Z]{5}[0-9]{4}[A-Z]\b/i },
  { label: 'Phone number', regex: /(?<![\d])(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/ },
  { label: 'Email address', regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/ },
  { label: 'UPI handle', regex: /\b[a-zA-Z0-9._-]{2,64}@[a-zA-Z]{2,32}\b/ },
  { label: 'IFSC code', regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/i },
  {
    label: 'Property/receipt/payment reference ID',
    regex: /\b(?:PID|UPIC|PTIN|SAS|SAC|CHALLAN|UTR|RRN|TXN|TENEMENT|ASSESSEE|HOLDING|DEED|MUT)[-_:/#\s]*[A-Z0-9]{4,24}\b/i,
  },
  {
    label: 'OTP / verification code',
    regex: /\b(?:OTP|one[\s-]?time[\s-]?password|verification\s*code)\s*[:#-]?\s*\d{4,8}\b/i,
  },
  {
    label: 'Long bank/account/reference number',
    regex: /\b\d{10,22}\b/,
  },
];

export function safeHttpsUrl(value) {
  const normalized = safeHttpUrl(value);
  if (!normalized) return '';
  try {
    const parsed = new URL(normalized);
    return parsed.protocol === 'https:' ? parsed.href : '';
  } catch {
    return '';
  }
}

export function redactSensitiveText(input, { max = 1200, multiline = true } = {}) {
  const plain = sanitizePlainText(input, { max, multiline });
  if (!plain) return '';
  const base = minimizeForExternal(plain);
  return EXTRA_SENSITIVE_PATTERNS.reduce((acc, [pattern, replacement]) => acc.replace(pattern, replacement), base);
}

export function detectSensitiveData(input) {
  if (typeof input !== 'string' || !input.trim()) return [];
  return SENSITIVE_CHECKS.filter((check) => check.regex.test(input)).map((check) => check.label);
}

export function getDaysSince(dateString, asOfDate = NAVIGATOR_META.asOfDate) {
  if (!dateString || typeof dateString !== 'string') return null;
  const parsed = Date.parse(`${dateString}T00:00:00Z`);
  const asOf = Date.parse(`${asOfDate}T00:00:00Z`);
  if (!Number.isFinite(parsed) || !Number.isFinite(asOf)) return null;
  return Math.floor((asOf - parsed) / 86400000);
}

export function classifySourceFreshness(source, asOfDate = NAVIGATOR_META.asOfDate) {
  if (!source || typeof source !== 'object') {
    return { status: 'unavailable', label: 'Unavailable', warning: 'Source record is missing.' };
  }
  const safeUrl = safeHttpsUrl(source.url);
  if (source.dataStatus === 'unavailable' || !safeUrl) {
    return {
      status: 'unavailable',
      label: 'Link unavailable — verify locally',
      warning: source.notes || 'Official link is unavailable or omitted; confirm directly with the municipal office.',
    };
  }
  if (source.dataStatus === 'conflicting') {
    return {
      status: 'conflicting',
      label: 'Conflicting guidance — verify locally',
      warning: source.notes || 'Published instructions may conflict; confirm active rule before paying or submitting.',
    };
  }
  if (source.dataStatus === 'unverified' || !source.lastVerifiedDate) {
    return {
      status: 'unverified',
      label: 'Unverified — check official site',
      warning: source.notes || 'Last verification date is missing; confirm directly on the official portal.',
    };
  }
  const ageDays = getDaysSince(source.lastVerifiedDate, asOfDate);
  if (ageDays === null || ageDays < 0) {
    return {
      status: 'unverified',
      label: 'Date needs review',
      warning: 'Verification date could not be confirmed against the reference date.',
    };
  }
  if (ageDays > NAVIGATOR_META.staleAfterDays) {
    return {
      status: 'stale',
      label: `Outdated (${ageDays} days since verified)`,
      warning: `Last verified ${source.lastVerifiedDate}. Re-check the live official portal for updated menus, forms, or ward offices.`,
    };
  }
  return {
    status: 'verified',
    label: `Verified ${source.lastVerifiedDate}`,
    warning: '',
  };
}

export function matchMunicipalTerminology(query) {
  const cleaned = sanitizePlainText(query || '', { max: 160, multiline: false }).toLowerCase();
  if (!cleaned) {
    return {
      query: '',
      matchedMunicipalities: [],
      matchedTerms: [],
      unrecognized: false,
    };
  }

  const matchedMunicipalities = MUNICIPALITIES.filter((muni) => {
    const haystack = [
      muni.id,
      muni.name,
      muni.state,
      muni.authorityLabel,
      muni.primaryIdLabel,
      muni.officeUnitLabel,
      ...muni.alternateTerms,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(cleaned) || muni.alternateTerms.some((term) => cleaned.includes(term.toLowerCase()));
  });

  const matchedTerms = TERMINOLOGY_GLOSSARY.filter((entry) => {
    const termLower = entry.term.toLowerCase();
    const meaningLower = entry.meaning.toLowerCase();
    return (
      termLower.includes(cleaned) ||
      meaningLower.includes(cleaned) ||
      termLower.split(/\s*\/\s*/).some((part) => part.length >= 3 && cleaned.includes(part))
    );
  });

  return {
    query: redactSensitiveText(query, { max: 120, multiline: false }),
    matchedMunicipalities,
    matchedTerms,
    unrecognized: matchedMunicipalities.length === 0 && matchedTerms.length === 0,
  };
}

export function getMunicipalityById(id) {
  return MUNICIPALITIES.find((m) => m.id === id) || null;
}

export function getDiscrepancyById(id) {
  return DISCREPANCY_TYPES.find((d) => d.id === id) || null;
}

export function getSourcesForMunicipality(municipalityId, includeEscalation = false, asOfDate = NAVIGATOR_META.asOfDate) {
  const muni = getMunicipalityById(municipalityId);
  const ids = new Set(muni ? muni.sourceIds : ['src-local-fee-unavailable', 'src-mohua', 'src-indiacode']);
  if (includeEscalation) {
    ids.add('src-rbi-cms');
    ids.add('src-cpgrams');
  } else {
    ids.add('src-cpgrams');
  }
  return OFFICIAL_SOURCES.filter((src) => ids.has(src.id)).map((src) => ({
    ...src,
    safeUrl: safeHttpsUrl(src.url),
    freshness: classifySourceFreshness(src, asOfDate),
  }));
}

export function getDocumentChecklist({ discrepancyId, applicantRole }) {
  const discrepancy = getDiscrepancyById(discrepancyId);
  const routing = discrepancy?.routing || 'municipality_reconciliation';
  return SAFE_DOCUMENT_GUIDANCE.filter((doc) => {
    if (doc.requiredFor === 'all') return true;
    if (doc.requiredFor === 'authorised_representative') return applicantRole === 'authorised_representative';
    if (doc.requiredFor === 'bank_and_municipality') return routing === 'bank_and_municipality';
    if (doc.requiredFor === 'municipality_record') return routing === 'municipality_record' || routing === 'municipality_reconciliation';
    return false;
  });
}

export function validateNavigatorInput(form) {
  const errors = {};
  const warnings = [];

  if (!form?.municipalityId || !getMunicipalityById(form.municipalityId)) {
    errors.municipalityId = 'Select your municipality, or choose "Other / Unlisted Municipality".';
  }
  if (!form?.discrepancyId || !getDiscrepancyById(form.discrepancyId)) {
    errors.discrepancyId = 'Select the receipt or account discrepancy you want to resolve.';
  }
  if (form?.applicantRole && !['owner', 'authorised_representative'].includes(form.applicantRole)) {
    errors.applicantRole = 'Choose a valid applicant role.';
  }
  if (form?.paymentDate) {
    const validIso = /^\d{4}-\d{2}-\d{2}$/.test(form.paymentDate);
    if (!validIso || !Number.isFinite(Date.parse(`${form.paymentDate}T00:00:00Z`))) {
      errors.paymentDate = 'Enter a valid payment date (YYYY-MM-DD) or leave it blank.';
    } else if (form.paymentDate > NAVIGATOR_META.asOfDate) {
      errors.paymentDate = 'Payment date cannot be in the future.';
    }
  }

  const sensitiveInNote = detectSensitiveData(form?.note || '');
  if (sensitiveInNote.length > 0) {
    warnings.push(
      `Possible sensitive details detected in your note (${sensitiveInNote.join(', ')}). They are automatically redacted in the generated draft and saved state.`,
    );
  }
  const sensitiveInTerm = detectSensitiveData(form?.termQuery || '');
  if (sensitiveInTerm.length > 0) {
    warnings.push(
      `Do not paste actual identifiers into the terminology finder (${sensitiveInTerm.join(', ')}). Use generic terms like "UPIC", "PID", "PTIN", or "Tenement No".`,
    );
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    warnings,
    sensitiveFindings: Array.from(new Set([...sensitiveInNote, ...sensitiveInTerm])),
  };
}

export function buildCorrectionPlan(form, asOfDate = NAVIGATOR_META.asOfDate) {
  const municipality = getMunicipalityById(form?.municipalityId);
  const discrepancy = getDiscrepancyById(form?.discrepancyId);
  if (!municipality || !discrepancy) {
    return null;
  }

  const applicantRole =
    form?.applicantRole === 'authorised_representative' ? 'authorised_representative' : 'owner';
  const includeBankEscalation = discrepancy.routing === 'bank_and_municipality';
  const sources = getSourcesForMunicipality(municipality.id, includeBankEscalation, asOfDate);
  const checklist = getDocumentChecklist({ discrepancyId: discrepancy.id, applicantRole });
  const sanitizedNote = redactSensitiveText(form?.note || '', { max: 500, multiline: true });
  const safePaymentDate =
    form?.paymentDate && /^\d{4}-\d{2}-\d{2}$/.test(form.paymentDate) ? form.paymentDate : '[INSERT_PAYMENT_DATE_OFFLINE]';
  const safePeriod = sanitizePlainText(form?.financialYear || '', { max: 20, multiline: false }) || '[INSERT_FINANCIAL_YEAR_OFFLINE]';

  const staleOrRiskSources = sources.filter((s) => s.freshness.status !== 'verified');

  const steps = [
    {
      step: 1,
      title: 'Confirm the responsible authority and official portal',
      detail: `Check your printed demand bill to confirm the ${municipality.authorityLabel} (${municipality.officeUnitLabel}) issued the demand using the ${municipality.primaryIdLabel}. Only open official HTTPS links listed below or printed on your municipal bill.`,
    },
    {
      step: 2,
      title: includeBankEscalation
        ? 'Check bank/UPI settlement status before paying again'
        : 'Compare your receipt against the municipal account ledger',
      detail: includeBankEscalation
        ? 'Verify with your bank or UPI app whether the debit is pending, auto-reversed, or settled. Record the complaint ticket offline before initiating any second payment.'
        : `Compare ${municipality.receiptLabels.paymentRefTerm} against ${municipality.receiptLabels.ledgerTerm}. Note the exact mismatch (date, amount, period, account ID, or spelling) offline.`,
    },
    {
      step: 3,
      title: 'Prepare redacted supporting records offline',
      detail:
        applicantRole === 'authorised_representative'
          ? 'Keep copies of the demand bill, payment proof, portal status screenshot, and a signed authorisation letter from the owner ready offline.'
          : 'Keep copies of the demand bill, payment proof, and portal status screenshot ready offline. Crop or mask unrelated personal or bank details.',
    },
    {
      step: 4,
      title: 'Submit the correction request through the official channel',
      detail:
        'Use the municipal portal grievance/rectification form or the designated ward/zone counter confirmed from the live official notice. Insert actual property IDs and payment references ONLY on that official channel.',
    },
    {
      step: 5,
      title: 'Save your acknowledgement and verify locally before escalating',
      detail: includeBankEscalation
        ? 'Keep your municipal acknowledgement and bank ticket numbers offline. If a failed bank/UPI debit remains unresolved after bank escalation (generally after 30 days or unsatisfactory rejection under RBI Integrated Ombudsman guidance), check RBI CMS (https://cms.rbi.org.in/).'
        : 'Save the official acknowledgement number offline and re-check the ledger later. No fixed turnaround time is guaranteed; verify published local timelines and use CPGRAMS only as a general grievance escalation if no municipal channel responds.',
    },
  ];

  const draftLines = [
    'Subject: Request for verification and correction of municipal property tax payment receipt / account record',
    '',
    `To: ${municipality.authorityLabel}`,
    `Municipality: ${municipality.name} (${municipality.state})`,
    `Jurisdiction unit: [INSERT_${municipality.officeUnitLabel.replaceAll(/[^A-Za-z0-9]+/g, '_').toUpperCase()}_OFFLINE]`,
    '',
    `Issue category: ${discrepancy.label}`,
    `Applicant capacity: ${applicantRole === 'authorised_representative' ? 'Authorised representative (attach owner authorisation offline)' : 'Property owner / taxpayer named on the bill'}`,
    `Property identifier (${municipality.primaryIdLabel}): [INSERT_PROPERTY_ID_OFFLINE]`,
    `Payment date: ${safePaymentDate}`,
    `Financial year / period: ${safePeriod}`,
    `Payment / receipt reference: [INSERT_RECEIPT_OR_UTR_OFFLINE]`,
    '',
    'Summary of discrepancy (keep free of Aadhaar, PAN, OTPs, full bank account numbers):',
    sanitizedNote || '[Describe what the bill/ledger shows versus your official payment proof, without pasting sensitive IDs into third-party tools.]',
    '',
    'Requested action:',
    'Please verify the payment settlement record against the municipal account ledger and advise on the next official step to issue or correct the receipt / ledger entry. Please share an acknowledgement reference and the applicable local procedure if additional documents or fees apply.',
    '',
    'Notice:',
    'Prepared locally with Civic Help Setu as an informational draft. Verify all local rules, forms, fees, and submission channels on the official municipal portal before submitting. No outcome or refund is guaranteed.',
  ];

  return {
    municipality,
    discrepancy,
    applicantRole,
    sources,
    staleOrRiskSources,
    checklist,
    steps,
    draftText: draftLines.join('\n'),
    includeBankEscalation,
  };
}

export function loadSavedState(storage = typeof window !== 'undefined' ? window.localStorage : null) {
  if (!storage || typeof storage.getItem !== 'function') {
    return { ok: false, error: 'Browser storage is unavailable; your selections will stay in memory only.', data: null };
  }
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return { ok: true, error: '', data: null };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'Saved draft data was invalid and was ignored.', data: null };
    }
    return {
      ok: true,
      error: '',
      data: {
        municipalityId: typeof parsed.municipalityId === 'string' ? parsed.municipalityId : '',
        discrepancyId: typeof parsed.discrepancyId === 'string' ? parsed.discrepancyId : '',
        applicantRole: parsed.applicantRole === 'authorised_representative' ? 'authorised_representative' : 'owner',
        paymentChannel: typeof parsed.paymentChannel === 'string' ? parsed.paymentChannel : 'upi',
        paymentDate: typeof parsed.paymentDate === 'string' ? parsed.paymentDate : '',
        financialYear: sanitizePlainText(parsed.financialYear || '', { max: 20, multiline: false }),
        note: redactSensitiveText(parsed.note || '', { max: 500, multiline: true }),
        checkedDocs: Array.isArray(parsed.checkedDocs) ? parsed.checkedDocs.filter((id) => typeof id === 'string') : [],
      },
    };
  } catch {
    return { ok: false, error: 'Could not read saved browser data; starting with a clean session.', data: null };
  }
}

export function saveState(state, storage = typeof window !== 'undefined' ? window.localStorage : null) {
  if (!storage || typeof storage.setItem !== 'function') {
    return { ok: false, error: 'Browser storage is unavailable; draft could not be saved locally.' };
  }
  try {
    const sanitized = {
      municipalityId: sanitizePlainText(state?.municipalityId || '', { max: 40, multiline: false }),
      discrepancyId: sanitizePlainText(state?.discrepancyId || '', { max: 60, multiline: false }),
      applicantRole: state?.applicantRole === 'authorised_representative' ? 'authorised_representative' : 'owner',
      paymentChannel: sanitizePlainText(state?.paymentChannel || 'upi', { max: 40, multiline: false }),
      paymentDate: sanitizePlainText(state?.paymentDate || '', { max: 20, multiline: false }),
      financialYear: sanitizePlainText(state?.financialYear || '', { max: 20, multiline: false }),
      note: redactSensitiveText(state?.note || '', { max: 500, multiline: true }),
      checkedDocs: Array.isArray(state?.checkedDocs) ? state.checkedDocs.filter((id) => typeof id === 'string').slice(0, 20) : [],
    };
    storage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
    return { ok: true, error: '' };
  } catch {
    return { ok: false, error: 'Browser storage is full or blocked; draft remains active only for this tab.' };
  }
}
