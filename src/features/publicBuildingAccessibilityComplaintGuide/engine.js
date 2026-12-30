import {
  minimizeForExternal,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import {
  safeHttpUrl,
  sanitizePlainText,
} from '../../utils/safeContent.js';
import {
  BARRIER_TYPES,
  EVIDENCE_OPTIONS,
  GUIDE_META,
  OFFICIAL_SOURCES,
  OPERATOR_TYPES,
  SOURCE_STATUS_OPTIONS,
  STATES_AND_UTS,
  STATE_SOURCES,
} from './data.js';

const EXTRA_SENSITIVE_PATTERNS = [
  { label: 'email or handle', pattern: /\b[A-Za-z0-9._%+-]{2,}@[A-Za-z0-9.-]{2,}(?=\b|$)/g, token: '[REDACTED_CONTACT]' },
  { label: 'Aadhaar-like 12-digit number', pattern: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, token: '[REDACTED_ID]' },
  { label: 'phone or account number', pattern: /\b\d{10,18}\b/g, token: '[REDACTED_NUMBER]' },
  { label: 'identity/health reference', pattern: /\b(?:UDID|PMJAY|ABHA|RATION|PASSPORT|PAN)\s*[:#=-]?\s*[A-Z0-9-]{5,}\b/gi, token: '[REDACTED_ID]' },
  { label: 'OTP or passcode', pattern: /\b(?:otp|passcode|password)\s*[:=-]?\s*\S{3,}\b|\bpin\s*[:=-]\s*\d{4,8}\b/gi, token: '[REDACTED_SECRET]' },
  { label: 'exact house or flat number', pattern: /\b(?:flat|apt|apartment|house|door|h\.?\s*no|room|plot)\s*(?:no\.?|#|:)?\s*[A-Z]?\d+[A-Z0-9/-]*\b/gi, token: '[REDACTED_ADDRESS]' },
  { label: 'GPS coordinates', pattern: /\b(?:lat(?:itude)?|lon(?:gitude)?|lng)\s*[:=]?\s*-?\d{1,3}\.\d+\b/gi, token: '[REDACTED_LOCATION]' },
  { label: 'DMS coordinates', pattern: /\b\d{1,3}\s*°\s*\d{1,2}\s*'\s*(?:\d{1,2}(?:\.\d+)?\s*"?)?\s*[NSEW]\b/gi, token: '[REDACTED_LOCATION]' },
  { label: 'official docket or badge ID', pattern: /\b(?:ACK|GRV|TKT|EMP|CASE|DOCKET|REF|NOTICE)-[A-Z0-9-]{3,}\b/gi, token: '[REDACTED_REF]' },
];

export const INITIAL_DRAFT = Object.freeze({
  barrierType: 'entrance',
  operatorType: 'municipal',
  state: '',
  districtOrCity: '',
  buildingLabel: '',
  approximateArea: '',
  observedDate: '',
  description: '',
  alreadyReported: 'no',
  evidenceChecked: [],
  customSource: {
    title: '',
    authority: '',
    url: '',
    lastVerified: '',
    status: 'available',
  },
  reviewedForPrivacy: false,
});

export function isIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = Date.parse(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed)) return false;
  return new Date(parsed).toISOString().slice(0, 10) === value;
}

export function getTodayIsoDate() {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function safeOfficialUrl(rawUrl = '') {
  const trimmed = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  if (!trimmed) return '';
  const valid = safeHttpUrl(trimmed);
  if (!valid) return '';
  try {
    const parsed = new URL(valid);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) return '';
    if (parsed.search || parsed.hash) return '';
    if (!/(?:^|\.)(?:gov|nic)\.in$/i.test(parsed.hostname)) return '';
    return stripUrlForSharing(parsed.toString()) || parsed.toString();
  } catch {
    return '';
  }
}

export function analyzeTextPrivacy(value = '', { max = 1000, multiline = true } = {}) {
  const cleaned = sanitizePlainText(String(value ?? ''), { max, multiline });
  let redacted = minimizeForExternal(cleaned);
  const flags = [];

  if (redacted !== cleaned) {
    flags.push('personal identifier or sensitive contact');
  }

  for (const rule of EXTRA_SENSITIVE_PATTERNS) {
    const next = redacted.replace(rule.pattern, rule.token);
    if (next !== redacted) {
      redacted = next;
      if (!flags.includes(rule.label)) {
        flags.push(rule.label);
      }
    }
  }

  return {
    cleaned,
    redacted,
    changed: redacted !== cleaned,
    flags,
  };
}

export function evaluateSourceFreshness(source, referenceDate = GUIDE_META.referenceDate) {
  if (!source) {
    return {
      status: 'unavailable',
      badge: 'Unavailable',
      tone: 'danger',
      ageDays: null,
      detail: 'Source record is missing. Do not rely on unverified details.',
    };
  }

  if (source.availability === 'unavailable' || source.status === 'unavailable') {
    return {
      status: 'unavailable',
      badge: 'Unavailable when checked',
      tone: 'danger',
      ageDays: null,
      detail:
        source.scopeNote ||
        'This official link or filing channel could not be confirmed when checked. Verify directly on the parent government portal.',
    };
  }

  if (source.availability === 'outdated' || source.status === 'outdated') {
    return {
      status: 'outdated',
      badge: 'Outdated notice',
      tone: 'warning',
      ageDays: null,
      detail: 'Marked as outdated or superseded. Look for the latest official circular before filing.',
    };
  }

  if (!safeOfficialUrl(source.url)) {
    return {
      status: 'unavailable',
      badge: 'No valid official URL',
      tone: 'danger',
      ageDays: null,
      detail: 'Only HTTPS gov.in or nic.in URLs without query parameters are linked as verified official sources.',
    };
  }

  if (!isIsoDate(source.lastVerified) || !isIsoDate(referenceDate) || source.lastVerified > referenceDate) {
    return {
      status: 'unknown_date',
      badge: 'Verification date needs review',
      tone: 'warning',
      ageDays: null,
      detail: 'Last-verified date is missing, invalid, or in the future. Confirm the page directly before relying on it.',
    };
  }

  const ageDays = Math.floor(
    (Date.parse(`${referenceDate}T00:00:00Z`) - Date.parse(`${source.lastVerified}T00:00:00Z`)) /
      86400000,
  );

  if (ageDays > GUIDE_META.outdatedAfterDays) {
    return {
      status: 'outdated',
      badge: `Outdated (${ageDays}d old)`,
      tone: 'danger',
      ageDays,
      detail: `Last verified ${ageDays} days ago. Re-check the official portal before submitting a complaint.`,
    };
  }

  if (ageDays > GUIDE_META.staleAfterDays) {
    return {
      status: 'aging',
      badge: `Recheck due (${ageDays}d old)`,
      tone: 'warning',
      ageDays,
      detail: `Last verified ${ageDays} days ago. Confirm links and rules have not changed.`,
    };
  }

  return {
    status: 'fresh',
    badge: `Verified ${source.lastVerified}`,
    tone: 'success',
    ageDays,
    detail: `Last verified ${ageDays === 0 ? 'today' : `${ageDays} day${ageDays === 1 ? '' : 's'} ago`}. Always confirm applicability on the official page.`,
  };
}

function getSourceById(id) {
  return OFFICIAL_SOURCES.find((source) => source.id === id);
}

export function mapComplaintAuthorities({
  barrierType = 'entrance',
  operatorType = 'municipal',
  state = '',
} = {}) {
  const barrier = BARRIER_TYPES.find((item) => item.id === barrierType) || BARRIER_TYPES[0];
  const operator = OPERATOR_TYPES.find((item) => item.id === operatorType) || OPERATOR_TYPES[2];
  const stateLinks = state && STATE_SOURCES[state] ? STATE_SOURCES[state] : [];
  const hasVerifiedStateLinks = stateLinks.length > 0;

  const barrierActionHint = {
    entrance: 'Request confirmation of a step-free entrance route, ramp condition, handrails, or temporary safe alternative access.',
    building: 'Ask for inspection of lift/stair access, lighting, corridors, and accessible circulation across public floors.',
    toilet: 'Ask the facility manager to restore or provide a usable, unlocked accessible washroom with grab rails and water supply.',
    service_counter: 'Ask for a lowered or seated service point, or immediate alternative assistance while the counter barrier is resolved.',
    signage: 'Request clear high-contrast, tactile, Braille, or plain-language wayfinding and accessible service information.',
  }[barrier.id] || 'Ask the responsible authority to inspect the barrier and explain the next corrective step.';

  let primaryAuthority;
  let escalationPath;
  let jurisdictionNote;

  if (operator.id === 'central') {
    primaryAuthority = {
      role: 'Head of the local Central Government office / building estate unit',
      level: 'Building operator (Central Government)',
      why: 'The local office or maintenance wing (e.g., estate/CPWD unit where applicable) can address immediate operational barriers first.',
      nextAction: barrierActionHint,
    };
    escalationPath = [
      {
        level: 'Central administrative grievance',
        role: 'CPGRAMS (relevant ministry or department)',
        note: 'Use when the office does not act on your written request or you need a central grievance registration number.',
        sourceIds: ['cpgrams-pgportal'],
      },
      {
        level: 'Statutory RPwD Act complaint',
        role: 'Chief Commissioner for Persons with Disabilities (CCPD)',
        note: 'Available for RPwD Act accessibility complaints involving central establishments; review Rule 38 requirements on the official portal.',
        sourceIds: ['ccpd-online-portal', 'ccpd-info'],
      },
    ];
    jurisdictionNote = 'Central establishment complaints generally map to CPGRAMS and the Office of the CCPD. Confirm the exact ministry/department on the official portal.';
  } else if (operator.id === 'state') {
    primaryAuthority = {
      role: 'District Collector / Head of the State or UT office managing the building',
      level: state ? `${state} · State / UT authority` : 'State / UT authority (select state)',
      why: 'State public buildings are operated by the respective state department or district administration.',
      nextAction: barrierActionHint,
    };
    escalationPath = [
      {
        level: 'State grievance / Commissioner for PwD',
        role: state ? `State Commissioner for Persons with Disabilities (${state})` : 'State Commissioner for Persons with Disabilities',
        note: hasVerifiedStateLinks
          ? `Pre-verified discovery links are listed below for ${state}. Confirm complaint category before submitting.`
          : 'No pre-verified state portal URL is listed in this guide. Confirm the official state commissioner or grievance portal directly without relying on third-party websites.',
        sourceIds: hasVerifiedStateLinks ? stateLinks.map((s) => s.id) : [],
      },
      {
        level: 'National reference standard',
        role: 'Harmonised Guidelines (2021) & DEPwD / CPGRAMS',
        note: 'Cite the national guidelines as a reference point and check whether CPGRAMS forwards grievances for your state or UT.',
        sourceIds: ['depwd-harmonised-2021', 'cpgrams-pgportal'],
      },
    ];
    jurisdictionNote = hasVerifiedStateLinks
      ? `Includes verified state-level discovery links for ${state}. Always confirm that the specific department and office fall under that portal.`
      : `State-specific portal links for ${state || 'the selected state/UT'} are not pre-verified in this directory. Do not guess URLs — confirm with your district office or official state government portal.`;
  } else if (operator.id === 'municipal') {
    primaryAuthority = {
      role: 'Municipal Commissioner / Ward Officer / Facility Sanitation or Works Unit',
      level: state ? `${state} · Municipal or local body` : 'Municipal or local body',
      why: 'Local public toilets, ward offices, libraries, and municipal halls are usually maintained by the local urban/rural body.',
      nextAction: barrierActionHint,
    };
    escalationPath = [
      {
        level: 'State oversight / PwD Commissioner',
        role: state ? `State grievance portal or Commissioner for PwD (${state})` : 'State grievance portal or State Commissioner for PwD',
        note: hasVerifiedStateLinks
          ? `Check the ${state} discovery links below to confirm if your municipal body is covered.`
          : 'Confirm your local municipal corporation portal and State Commissioner for Persons with Disabilities directly.',
        sourceIds: hasVerifiedStateLinks ? stateLinks.map((s) => s.id) : [],
      },
      {
        level: 'National reference & policy info',
        role: 'DEPwD / Harmonised Guidelines (2021)',
        note: 'Use national universal accessibility guidance as reference context when drafting your request.',
        sourceIds: ['depwd-harmonised-2021', 'depwd-main'],
      },
    ];
    jurisdictionNote = hasVerifiedStateLinks
      ? `Municipal authority names vary by city/town. Use ${state} state links only after confirming local-body coverage.`
      : `Local-body portals vary by city and district in ${state || 'each state/UT'}. This guide does not invent municipal URLs or helpline numbers.`;
  } else if (operator.id === 'psu_statutory') {
    primaryAuthority = {
      role: 'Branch / Nodal Grievance Officer of the PSU or statutory body',
      level: 'Public sector undertaking / statutory body',
      why: 'Public banks, utilities, and transport agencies maintain their own nodal grievance desks first.',
      nextAction: barrierActionHint,
    };
    escalationPath = [
      {
        level: 'Parent ministry / CPGRAMS',
        role: 'CPGRAMS (if central body) or state department portal',
        note: 'Confirm whether the institution reports to a central ministry (eligible for CPGRAMS) or a state government department.',
        sourceIds: ['cpgrams-pgportal', 'ccpd-info'],
      },
      {
        level: 'National reference standard',
        role: 'CCPD & Harmonised Guidelines (2021)',
        note: 'For central public bodies, confirm CCPD eligibility directly on the official portal.',
        sourceIds: ['ccpd-online-portal', 'depwd-harmonised-2021'],
      },
    ];
    jurisdictionNote = hasVerifiedStateLinks
      ? `Confirm whether this institution is centrally controlled or ${state}-controlled before choosing between CCPD/CPGRAMS and state portals.`
      : 'Jurisdiction depends on whether the body is centrally or state controlled. Verify its parent department before filing.';
  } else {
    primaryAuthority = {
      role: 'Building Front Desk / Notice Board Verification First',
      level: 'Operator not yet confirmed',
      why: 'Sending a complaint to the wrong tier delays follow-up. First check signage, ownership plaques, or receipts for the managing department.',
      nextAction: `Confirm whether the building is run by a central agency, state department, municipal body, or public undertaking, then return to Step 1. ${barrierActionHint}`,
    };
    escalationPath = [
      {
        level: 'Discovery sources',
        role: 'National portals & reference standards',
        note: 'Once you confirm the operator, choose between the central CCPD/CPGRAMS route or your State Commissioner for Persons with Disabilities.',
        sourceIds: ['depwd-harmonised-2021', 'ccpd-info', 'cpgrams-pgportal'],
      },
    ];
    jurisdictionNote = 'Jurisdiction cannot be mapped conclusively while the building operator is unknown. Verify ownership before formally submitting.';
  }

  const orderedSources = [
    ...stateLinks,
    getSourceById('depwd-harmonised-2021'),
    ...(operator.id === 'central' || operator.id === 'psu_statutory' || operator.id === 'unsure'
      ? [getSourceById('ccpd-online-portal'), getSourceById('ccpd-info'), getSourceById('cpgrams-pgportal')]
      : [getSourceById('cpgrams-pgportal'), getSourceById('ccpd-info')]),
    getSourceById('depwd-main'),
    getSourceById('sugamya-bharat-web-status'),
  ].filter(Boolean);

  // Deduplicate by id while preserving order.
  const seen = new Set();
  const sources = orderedSources.filter((src) => {
    if (seen.has(src.id)) return false;
    seen.add(src.id);
    return true;
  });

  return {
    barrier,
    operator,
    state: state || 'Not selected',
    hasVerifiedStateLinks,
    primaryAuthority,
    escalationPath,
    jurisdictionNote,
    sources,
    nonGuaranteeNotice:
      'Filing paths and reference links do not guarantee inspection, remediation, or a specific turnaround time. Confirm current deadlines and filing fees (if any) directly on the official authority portal.',
  };
}

export function validateCustomSource(customSource, referenceDate = GUIDE_META.referenceDate) {
  if (!customSource) return {};
  const hasAnyValue = [
    customSource.title,
    customSource.authority,
    customSource.url,
    customSource.lastVerified,
  ].some((v) => String(v || '').trim().length > 0);
  if (!hasAnyValue) return {};

  const errors = {};
  const titleCheck = analyzeTextPrivacy(customSource.title, { max: 140, multiline: false });
  if (!titleCheck.cleaned) {
    errors.customSourceTitle = 'Enter a title for the official notice you want to attach.';
  } else if (titleCheck.changed) {
    errors.customSourceTitle = `Remove sensitive details (${titleCheck.flags.join(', ')}) from the source title.`;
  }

  const authorityCheck = analyzeTextPrivacy(customSource.authority, { max: 120, multiline: false });
  if (!authorityCheck.cleaned) {
    errors.customSourceAuthority = 'Enter the issuing government department or authority name.';
  } else if (authorityCheck.changed) {
    errors.customSourceAuthority = `Remove sensitive details (${authorityCheck.flags.join(', ')}) from the authority name.`;
  }

  if (customSource.status !== 'unavailable') {
    if (!safeOfficialUrl(customSource.url)) {
      errors.customSourceUrl = 'Enter an HTTPS gov.in or nic.in URL without query strings or fragments, or mark the source as unavailable.';
    }
  } else if (String(customSource.url || '').trim() && !safeOfficialUrl(customSource.url)) {
    errors.customSourceUrl = 'Leave the URL blank if unavailable, or enter an HTTPS gov.in or nic.in URL without query strings.';
  }

  if (!isIsoDate(customSource.lastVerified) || customSource.lastVerified > referenceDate) {
    errors.customSourceDate = 'Enter a valid past or current verification date (YYYY-MM-DD).';
  }

  if (!SOURCE_STATUS_OPTIONS.some((opt) => opt.id === customSource.status)) {
    errors.customSourceStatus = 'Select a valid source availability status.';
  }

  return errors;
}

export function validateStep(stepIndex, draft, referenceDate = GUIDE_META.referenceDate) {
  const errors = {};

  if (stepIndex === 0) {
    if (!BARRIER_TYPES.some((item) => item.id === draft.barrierType)) {
      errors.barrierType = 'Choose the type of accessibility barrier.';
    }
    if (!OPERATOR_TYPES.some((item) => item.id === draft.operatorType)) {
      errors.operatorType = 'Select who operates the public building (or choose Not sure).';
    }
    if (!STATES_AND_UTS.includes(draft.state)) {
      errors.state = 'Select a State or Union Territory so jurisdiction labels stay accurate.';
    }
    const cityCheck = analyzeTextPrivacy(draft.districtOrCity, { max: 80, multiline: false });
    if (!cityCheck.cleaned) {
      errors.districtOrCity = 'Enter a district, city, or town label.';
    } else if (cityCheck.changed) {
      errors.districtOrCity = `Remove sensitive details (${cityCheck.flags.join(', ')}) from the city or district label.`;
    }
    const buildingCheck = analyzeTextPrivacy(draft.buildingLabel, { max: 120, multiline: false });
    if (!buildingCheck.cleaned) {
      errors.buildingLabel = 'Enter the public building name or type (for example, “District Library”).';
    } else if (buildingCheck.changed) {
      errors.buildingLabel = `Remove sensitive details (${buildingCheck.flags.join(', ')}) from the building label.`;
    }
    if (draft.approximateArea) {
      const areaCheck = analyzeTextPrivacy(draft.approximateArea, { max: 120, multiline: false });
      if (areaCheck.changed) {
        errors.approximateArea = `Use an approximate public landmark only. Remove flagged details (${areaCheck.flags.join(', ')}).`;
      }
    }
  }

  if (stepIndex === 1) {
    if (!isIsoDate(draft.observedDate)) {
      errors.observedDate = 'Choose the date you observed the barrier.';
    } else if (draft.observedDate > referenceDate) {
      errors.observedDate = 'The observation date cannot be in the future.';
    }
    const descCheck = analyzeTextPrivacy(draft.description, { max: 1000, multiline: true });
    if (descCheck.cleaned.length < 15) {
      errors.description = 'Describe the barrier in at least 15 characters so the authority knows what to inspect.';
    } else if (descCheck.changed) {
      errors.description = `Sensitive details detected (${descCheck.flags.join(', ')}). Remove or redact them before continuing.`;
    }
    Object.assign(errors, validateCustomSource(draft.customSource, referenceDate));
  }

  return errors;
}

export function buildComplaintDraft(draft, mapping, referenceDate = GUIDE_META.referenceDate) {
  const safeCity = analyzeTextPrivacy(draft.districtOrCity, { max: 80, multiline: false }).redacted;
  const safeBuilding = analyzeTextPrivacy(draft.buildingLabel, { max: 120, multiline: false }).redacted;
  const safeArea = analyzeTextPrivacy(draft.approximateArea, { max: 120, multiline: false }).redacted;
  const safeDescription = analyzeTextPrivacy(draft.description, { max: 1000, multiline: true }).redacted;

  const selectedEvidence = EVIDENCE_OPTIONS.filter((item) =>
    Array.isArray(draft.evidenceChecked) && draft.evidenceChecked.includes(item.id),
  );

  const customSourcePresent =
    draft.customSource &&
    String(draft.customSource.title || '').trim() &&
    Object.keys(validateCustomSource(draft.customSource, referenceDate)).length === 0;

  const lines = [
    'Public Building Accessibility Barrier — Complaint Preparation Draft',
    'Status: LOCAL DRAFT ONLY (not submitted to any government authority)',
    `Prepared on: ${referenceDate}`,
    '',
    '1. Barrier & Building Details',
    `- Barrier category: ${mapping.barrier.label}`,
    `- Public building: ${safeBuilding || 'Not provided'}`,
    `- Location: ${[safeArea, safeCity, draft.state].filter(Boolean).join(', ') || 'Not provided'}`,
    `- Operator type: ${mapping.operator.label}`,
    `- Date observed: ${draft.observedDate || 'Not provided'}`,
    `- Previously flagged to front desk: ${draft.alreadyReported === 'yes' ? 'Yes (user reported)' : 'No / not yet'}`,
    '',
    '2. Factual Barrier Description',
    safeDescription || 'Not provided',
    '',
    '3. Optional Non-Sensitive Evidence Noted (not uploaded here)',
    ...(selectedEvidence.length > 0
      ? selectedEvidence.map((item) => `- [x] ${item.label}`)
      : ['- No optional evidence items selected.']),
    '',
    '4. Suggested Authority Route (confirm applicability before submitting)',
    `- Primary first stop: ${mapping.primaryAuthority.role} (${mapping.primaryAuthority.level})`,
    `- Suggested ask: ${mapping.primaryAuthority.nextAction}`,
    `- Jurisdiction note: ${mapping.jurisdictionNote}`,
    ...mapping.escalationPath.map(
      (step) => `- Escalation (${step.level}): ${step.role} — ${step.note}`,
    ),
    '',
    '5. Official Discovery Sources & Verification Status',
    ...mapping.sources.map((source) => {
      const freshness = evaluateSourceFreshness(source, referenceDate);
      const urlText = safeOfficialUrl(source.url) || 'Unavailable (no verified URL)';
      return `- ${source.title} | ${source.authority} | ${source.jurisdiction} | ${urlText} | last verified: ${source.lastVerified || 'unknown'} | status: ${freshness.badge}`;
    }),
  ];

  if (customSourcePresent) {
    const cSrc = draft.customSource;
    const cFreshness = evaluateSourceFreshness(
      {
        url: cSrc.url,
        lastVerified: cSrc.lastVerified,
        status: cSrc.status,
      },
      referenceDate,
    );
    const cTitle = analyzeTextPrivacy(cSrc.title, { max: 140, multiline: false }).redacted;
    const cAuth = analyzeTextPrivacy(cSrc.authority, { max: 120, multiline: false }).redacted;
    lines.push(
      `- [User-entered, unverified] ${cTitle} | ${cAuth} | ${safeOfficialUrl(cSrc.url) || 'Unavailable'} | last verified: ${cSrc.lastVerified} | status: ${cFreshness.badge}`,
    );
  }

  lines.push(
    '',
    '6. Important Notice',
    '- No files, identity documents, disability certificates, phone numbers, or emails are required by this tool.',
    '- This draft does not guarantee inspection, remediation, or any response timeline.',
    '- Confirm current filing instructions, jurisdiction, and any updates on the official government portal before submitting.',
  );

  return lines.join('\n');
}

function getLocalStorageSafely() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return { storage: window.localStorage, error: '' };
    }
    return { storage: null, error: 'Browser storage is unavailable in this environment.' };
  } catch {
    return { storage: null, error: 'Browser storage is blocked or restricted in this browser.' };
  }
}

export function sanitizeDraft(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const barrierType = BARRIER_TYPES.some((b) => b.id === raw.barrierType) ? raw.barrierType : 'entrance';
  const operatorType = OPERATOR_TYPES.some((o) => o.id === raw.operatorType) ? raw.operatorType : 'municipal';
  const state = STATES_AND_UTS.includes(raw.state) ? raw.state : '';
  const evidenceChecked = Array.isArray(raw.evidenceChecked)
    ? raw.evidenceChecked.filter((id) => EVIDENCE_OPTIONS.some((opt) => opt.id === id))
    : [];

  const rawCustom = raw.customSource && typeof raw.customSource === 'object' ? raw.customSource : {};
  const customStatus = SOURCE_STATUS_OPTIONS.some((opt) => opt.id === rawCustom.status)
    ? rawCustom.status
    : 'available';

  return {
    barrierType,
    operatorType,
    state,
    districtOrCity: analyzeTextPrivacy(raw.districtOrCity || '', { max: 80, multiline: false }).redacted,
    buildingLabel: analyzeTextPrivacy(raw.buildingLabel || '', { max: 120, multiline: false }).redacted,
    approximateArea: analyzeTextPrivacy(raw.approximateArea || '', { max: 120, multiline: false }).redacted,
    observedDate: isIsoDate(raw.observedDate) ? raw.observedDate : '',
    description: analyzeTextPrivacy(raw.description || '', { max: 1000, multiline: true }).redacted,
    alreadyReported: raw.alreadyReported === 'yes' ? 'yes' : 'no',
    evidenceChecked,
    customSource: {
      title: analyzeTextPrivacy(rawCustom.title || '', { max: 140, multiline: false }).redacted,
      authority: analyzeTextPrivacy(rawCustom.authority || '', { max: 120, multiline: false }).redacted,
      url: safeOfficialUrl(rawCustom.url || ''),
      lastVerified: isIsoDate(rawCustom.lastVerified) ? rawCustom.lastVerified : '',
      status: customStatus,
    },
    reviewedForPrivacy: false,
  };
}

export function loadDraft() {
  const { storage, error } = getLocalStorageSafely();
  if (!storage) return { ok: false, draft: null, error };
  try {
    const raw = storage.getItem(GUIDE_META.storageKey);
    if (!raw) return { ok: true, draft: null, error: '' };
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.schemaVersion !== GUIDE_META.schemaVersion) {
      return {
        ok: false,
        draft: null,
        error: 'The saved draft uses an unsupported format and was not loaded. You can clear it below.',
      };
    }
    const clean = sanitizeDraft(parsed.data);
    if (!clean) {
      return {
        ok: false,
        draft: null,
        error: 'The saved draft could not be read cleanly. You can clear it and start fresh.',
      };
    }
    return { ok: true, draft: clean, error: '' };
  } catch {
    return {
      ok: false,
      draft: null,
      error: 'Saved browser data appears corrupted and could not be loaded.',
    };
  }
}

export function saveDraft(draft) {
  const { storage, error } = getLocalStorageSafely();
  if (!storage) return { ok: false, error };
  const clean = sanitizeDraft(draft);
  if (!clean) return { ok: false, error: 'Draft data could not be prepared for saving.' };
  try {
    storage.setItem(
      GUIDE_META.storageKey,
      JSON.stringify({
        schemaVersion: GUIDE_META.schemaVersion,
        savedAt: new Date().toISOString(),
        data: clean,
      }),
    );
    return { ok: true, draft: clean, error: '' };
  } catch {
    return {
      ok: false,
      error: 'Could not save in this browser (storage may be full or blocked). Your draft stays available in memory until you close this tab.',
    };
  }
}

export function clearDraft() {
  const { storage, error } = getLocalStorageSafely();
  if (!storage) return { ok: false, error };
  try {
    storage.removeItem(GUIDE_META.storageKey);
    return { ok: true, error: '' };
  } catch {
    return { ok: false, error: 'Could not clear browser storage in this browser context.' };
  }
}
