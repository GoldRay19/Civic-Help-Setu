/**
 * Pure branching, freshness-auditing, timeline-estimation, and draft-generation
 * engine for the Road Accident Victim Emergency Support and Compensation
 * Navigator (#7288).
 *
 * Design guarantees:
 * - Emergency services always take precedence over administrative checks.
 * - Clearly separates PM-RAHAT cashless trauma care, Hit-and-Run 2022,
 *   Section 164 fixed compensation, Section 166 MACT, private insurance,
 *   employment-injury routes, and Rah-Veer bystander protection.
 * - Never outputs definitive legal ("you are guaranteed / time-barred") or
 *   medical conclusions ("you have grievous hurt / diagnosis").
 * - Flags missing, stale (>180 days), conflicting, expired, or unavailable
 *   source metadata transparently.
 */

import {
  COMPENSATION_PATHWAYS,
  DOCUMENT_CHECKLIST,
  GUIDE_META,
  JURISDICTIONS,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  containsSensitiveData,
  escapeCsvCell,
  redactSensitiveText,
  safeOfficialHttpsUrl,
} from './privacy.js';
import {
  isValidIsoDate,
  validateCorrectionDraft,
  validateNavigatorInput,
} from './schema.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function toUtcMs(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function addDaysIso(isoDate, days) {
  const dt = new Date(toUtcMs(isoDate) + days * MS_PER_DAY);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addMonthsIso(isoDate, months) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const target = new Date(Date.UTC(y, m - 1 + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  const clampedDay = Math.min(d, lastDay);
  const out = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), clampedDay));
  return `${out.getUTCFullYear()}-${String(out.getUTCMonth() + 1).padStart(2, '0')}-${String(out.getUTCDate()).padStart(2, '0')}`;
}

/**
 * Evaluates a source record's freshness and completeness transparently.
 * @param {Record<string, any>} source
 * @param {string} [referenceDate]
 * @returns {{ status: string, badge: string, ageDays: number | null, warnings: string[], safeUrl: string }}
 */
export function evaluateSourceFreshness(source, referenceDate = GUIDE_META.referenceDate) {
  const warnings = [];
  const safeUrl = safeOfficialHttpsUrl(source?.url);

  if (!source || typeof source !== 'object') {
    return { status: 'unavailable', badge: '[UNAVAILABLE]', ageDays: null, warnings: ['Source record is missing.'], safeUrl: '' };
  }

  if (source.dataStatus === 'unavailable') {
    warnings.push('Official URL or document is currently unavailable — verify directly with the issuing authority.');
    return { status: 'unavailable', badge: '[UNAVAILABLE]', ageDays: null, warnings, safeUrl };
  }

  if (source.dataStatus === 'conflicting') {
    warnings.push('Official legal/policy status is conflicting or pending court adjudication — verify current status before acting.');
    return {
      status: 'conflicting',
      badge: '[CONFLICTING]',
      ageDays: isValidIsoDate(source.lastVerifiedDate) && isValidIsoDate(referenceDate)
        ? Math.floor((toUtcMs(referenceDate) - toUtcMs(source.lastVerifiedDate)) / MS_PER_DAY)
        : null,
      warnings,
      safeUrl,
    };
  }

  if (source.expiresOn && isValidIsoDate(source.expiresOn) && isValidIsoDate(referenceDate) && source.expiresOn < referenceDate) {
    warnings.push(`Source expired on ${source.expiresOn}.`);
    return { status: 'expired', badge: '[EXPIRED]', ageDays: null, warnings, safeUrl };
  }

  if (!source.url || !safeUrl) {
    warnings.push('Missing or non-HTTPS official URL — not linked automatically.');
    return { status: 'missing_url', badge: '[MISSING URL]', ageDays: null, warnings, safeUrl: '' };
  }

  if (!source.lastVerifiedDate || !isValidIsoDate(source.lastVerifiedDate)) {
    warnings.push('Last-verified date is missing or invalid.');
    return { status: 'missing_date', badge: '[MISSING DATE]', ageDays: null, warnings, safeUrl };
  }

  const ageDays = isValidIsoDate(referenceDate)
    ? Math.floor((toUtcMs(referenceDate) - toUtcMs(source.lastVerifiedDate)) / MS_PER_DAY)
    : null;

  if (source.dataStatus === 'stale' || (ageDays !== null && ageDays > GUIDE_META.staleAfterDays)) {
    warnings.push(`Last verified ${ageDays !== null ? `${ageDays} days ago` : `on ${source.lastVerifiedDate}`} (over ${GUIDE_META.staleAfterDays}-day review threshold). Re-verify on the official portal.`);
    return { status: 'stale', badge: '[STALE]', ageDays, warnings, safeUrl };
  }

  return { status: 'verified', badge: '[VERIFIED]', ageDays, warnings, safeUrl };
}

/**
 * Looks up a jurisdiction profile, falling back safely to Pan-India ('ALL').
 * @param {string} code
 */
export function getJurisdictionProfile(code) {
  const match = JURISDICTIONS.find((j) => j.code === code);
  const fallback = JURISDICTIONS[0];
  if (match) {
    return { ...match, usedFallback: false };
  }
  return { ...fallback, usedFallback: Boolean(code && code !== 'ALL') };
}

/**
 * Core non-binding pathway routing logic.
 * Never returns definitive legal or medical determinations.
 * @param {Record<string, any>} rawInput
 * @param {string} [referenceDate]
 */
export function evaluateAccidentPathways(rawInput, referenceDate = GUIDE_META.referenceDate) {
  const input = {
    jurisdiction: 'ALL',
    emergencySignal: 'stable_post_care',
    incidentType: 'grievous_hurt',
    vehicleStatus: 'unknown',
    employmentNexus: 'unknown',
    hospitalType: 'unknown',
    admittedWithin24h: 'unknown',
    accidentDate: '',
    ...rawInput,
  };

  const validation = validateNavigatorInput(input, referenceDate);
  const jurisdiction = getJurisdictionProfile(input.jurisdiction);
  const warnings = [];

  if (jurisdiction.usedFallback) {
    warnings.push(`Unrecognized jurisdiction code "${String(input.jurisdiction)}" — showing Pan-India national framework.`);
  }
  if (jurisdiction.statePortalStatus === 'stale') {
    warnings.push(`${jurisdiction.name} state-specific details were last reviewed on ${jurisdiction.lastVerifiedDate} (STALE). Confirm directly via 14555 / SLSA / District office.`);
  }

  if (!validation.valid) {
    return {
      valid: false,
      validation,
      emergencyHalted: false,
      jurisdiction,
      recommended: [],
      secondary: [],
      notApplicable: [],
      timelineHints: null,
      warnings: [...warnings, ...validation.errors],
      disclaimer:
        'Please fix the highlighted input values. This guide never guesses missing dates or issues legal/medical conclusions.',
    };
  }

  // Emergency-first safeguard: pause administrative steps whenever active emergency is flagged.
  if (input.emergencySignal === 'active_emergency' || input.emergencySignal === 'unsure') {
    return {
      valid: true,
      validation,
      emergencyHalted: input.emergencySignal === 'active_emergency',
      emergencyCaution: input.emergencySignal === 'unsure',
      jurisdiction,
      recommended: [],
      secondary: [],
      notApplicable: [],
      timelineHints: null,
      warnings: [
        input.emergencySignal === 'active_emergency'
          ? 'EMERGENCY FIRST: Pause paperwork and dial 112 / 108 / 1033 immediately. Seek urgent medical care before reviewing compensation options.'
          : 'If anyone may still be injured or at risk near traffic, call 112 / 108 / 1033 first. Confirm safety before continuing.',
        ...warnings,
      ],
      disclaimer:
        'This tool cannot perform medical triage or determine injury severity. Always follow instructions from emergency medical responders.',
    };
  }

  const byId = Object.fromEntries(COMPENSATION_PATHWAYS.map((p) => [p.id, p]));
  const recommended = [];
  const secondary = [];
  const notApplicable = [];

  const pushUnique = (list, pathway, relevanceNote, confidence = 'informational') => {
    if (!pathway) return;
    if (list.some((item) => item.id === pathway.id)) return;
    list.push({ ...pathway, relevanceNote, confidence });
  };

  // 1. PM-RAHAT Cashless Treatment Scheme (immediate trauma care)
  if (input.incidentType !== 'property_damage_only') {
    if (input.admittedWithin24h === 'no') {
      pushUnique(
        secondary,
        byId['pm-rahat-cashless'],
        'Because admission was reported as AFTER 24 hours, full PM-RAHAT package coverage may not apply under SOP rules — verify exceptions directly with the hospital desk or 14555.',
        'verify_officially',
      );
    } else if (input.hospitalType === 'non_designated') {
      pushUnique(
        recommended,
        byId['pm-rahat-cashless'],
        'At a non-designated hospital, ask for immediate stabilization and safe transfer assistance to a PM-RAHAT / TMS 2.0 designated hospital (call 14555 to confirm nearest empanelled centre).',
        'verify_officially',
      );
    } else {
      pushUnique(
        recommended,
        byId['pm-rahat-cashless'],
        'Relevant for initial trauma care (up to ₹1,50,000 / 7 days) if caused by a motor vehicle and registered on TMS 2.0 + authenticated on eDAR. Confirm status with hospital desk / 14555.',
        'informational',
      );
    }
  } else {
    pushUnique(
      notApplicable,
      byId['pm-rahat-cashless'],
      'Applies to bodily injury / hospitalisation only — not property-damage-only incidents.',
      'informational',
    );
  }

  // 2. Monetary Compensation Routes (branched carefully by vehicle status & injury)
  if (input.incidentType === 'property_damage_only') {
    pushUnique(
      recommended,
      byId['private-insurance-route'],
      'For vehicle or property damage without injury, check your own-damage/third-party motor insurance policy or discuss potential third-party property claims with DLSA / insurer.',
      'verify_officially',
    );
    pushUnique(
      notApplicable,
      byId['hit-and-run-2022'],
      'The 2022 Hit-and-Run scheme covers death and grievous hurt only — not property damage alone.',
      'informational',
    );
    pushUnique(
      notApplicable,
      byId['sec-164-fixed'],
      'Section 164 fixed compensation covers death and grievous hurt only.',
      'informational',
    );
  } else if (input.vehicleStatus === 'untraced_hit_and_run') {
    if (input.incidentType === 'fatal' || input.incidentType === 'grievous_hurt' || input.incidentType === 'uncertain') {
      pushUnique(
        recommended,
        byId['hit-and-run-2022'],
        'Matches untraced hit-and-run criteria if police confirm the offending vehicle cannot be identified (death: ₹2,00,000; grievous hurt: ₹50,000). A doctor/authority must determine whether injuries legally qualify as grievous hurt.',
        'verify_officially',
      );
    } else {
      pushUnique(
        secondary,
        byId['hit-and-run-2022'],
        'Hit-and-Run 2022 covers death and grievous hurt. For non-grievous injuries, verify medical classification with your treating doctor / DLSA before ruling this out.',
        'verify_officially',
      );
    }
    pushUnique(
      secondary,
      byId['sec-166-mact'],
      'Not normally available while a vehicle stays completely untraced — keep police eDAR updates because if the vehicle is later traced, you should ask DLSA (15100) about shifting to Section 164/166.',
      'conditional',
    );
    pushUnique(
      notApplicable,
      byId['sec-164-fixed'],
      'Requires an identified motor vehicle owner/insurer; consider only if the vehicle is later traced.',
      'conditional',
    );
  } else if (input.vehicleStatus === 'identified_insured' || input.vehicleStatus === 'identified_uninsured') {
    pushUnique(
      recommended,
      byId['sec-166-mact'],
      input.vehicleStatus === 'identified_uninsured'
        ? 'Vehicle is identified but reported uninsured: a MACT claim may still proceed against the owner/driver (recovery mechanics are complex — consult DLSA at 15100). Note the contested Section 166(3) 6-month rule.'
        : 'Vehicle is identified and reported insured: primary forum for full adjudicated compensation (death, disability, injury, medical & income loss). Note the contested Section 166(3) 6-month rule.',
      'verify_officially',
    );
    if (input.incidentType === 'fatal' || input.incidentType === 'grievous_hurt' || input.incidentType === 'uncertain') {
      pushUnique(
        recommended,
        byId['sec-164-fixed'],
        'Alternative simplified fixed-sum statutory route (death: ₹5,00,000; grievous hurt: ₹2,50,000) without proving negligence. Consult DLSA (15100) on how choosing Section 164 affects Section 166.',
        'verify_officially',
      );
    }
    pushUnique(
      notApplicable,
      byId['hit-and-run-2022'],
      'Hit-and-Run 2022 applies ONLY when the offending vehicle cannot be identified/traced.',
      'informational',
    );
  } else if (input.vehicleStatus === 'self_or_single_vehicle') {
    pushUnique(
      recommended,
      byId['private-insurance-route'],
      'In single-vehicle / self-accident scenarios, third-party MACT recovery against yourself is generally restricted — review owner-driver Personal Accident (PA) and health policies carefully and consult DLSA (15100).',
      'verify_officially',
    );
    pushUnique(
      secondary,
      byId['sec-164-fixed'],
      'Applicability in single-vehicle cases depends strictly on policy coverage and legal facts — confirm with DLSA (15100) or an advocate.',
      'verify_officially',
    );
    pushUnique(
      notApplicable,
      byId['hit-and-run-2022'],
      'Does not apply unless another untraced motor vehicle caused the accident.',
      'informational',
    );
  } else {
    // Unknown vehicle status: show both branches transparently without guessing.
    warnings.push('Vehicle identification status is "Unknown" — both identified-vehicle (Section 164/166) and untraced hit-and-run (Section 161 / 2022 Scheme) routes are shown for comparison until police confirm status.');
    pushUnique(
      recommended,
      byId['hit-and-run-2022'],
      'Show for comparison IF police later confirm the offending vehicle cannot be traced (death/grievous hurt only).',
      'conditional',
    );
    pushUnique(
      recommended,
      byId['sec-164-fixed'],
      'Show for comparison IF police identify the offending vehicle owner/insurer (death/grievous hurt only).',
      'conditional',
    );
    pushUnique(
      recommended,
      byId['sec-166-mact'],
      'Show for comparison IF police identify the offending vehicle. Remember to verify the contested Section 166(3) 6-month limitation status.',
      'conditional',
    );
  }

  // 3. Always surface private insurance & employment route contextually
  if (input.incidentType !== 'property_damage_only') {
    pushUnique(
      secondary,
      byId['private-insurance-route'],
      'Check separately whether any personal accident, motor PA cover, or health insurance policy also applies (disclose overlapping claims honestly).',
      'informational',
    );
  }
  if (input.employmentNexus === 'yes') {
    pushUnique(
      recommended,
      byId['employment-esic-route'],
      'Because work-related travel was indicated, check ESIC or Employees’ Compensation Act applicability promptly with your employer / ESIC branch / DLSA (15100).',
      'verify_officially',
    );
  } else if (input.employmentNexus === 'unsure') {
    pushUnique(
      secondary,
      byId['employment-esic-route'],
      'If the journey may have been connected to employment, ask DLSA (15100) or ESIC whether workplace-injury rules apply.',
      'conditional',
    );
  }

  // 4. Good Samaritan / Rah-Veer always available as informational protection
  pushUnique(
    secondary,
    byId['rah-veer-good-samaritan'],
    'Applies to any bystander (*Rah-Veer*) who assisted the victim during the Golden Hour — not a victim compensation payout.',
    'informational',
  );

  const timelineHints = input.accidentDate ? estimateTimelineDates(input.accidentDate, referenceDate) : null;

  return {
    valid: true,
    validation,
    emergencyHalted: false,
    emergencyCaution: false,
    jurisdiction,
    recommended,
    secondary,
    notApplicable,
    timelineHints,
    warnings,
    disclaimer:
      'Informational guidance only — NOT a legal opinion, medical diagnosis, eligibility guarantee, or claim filing. Confirm deadlines, fees, and current legal status with DLSA (15100), MACT, or the notified Claims Enquiry Officer.',
  };
}

/**
 * Estimates non-binding reference calendar milestones from a valid accident ISO date.
 * @param {string} accidentDate
 * @param {string} [referenceDate]
 */
export function estimateTimelineDates(accidentDate, referenceDate = GUIDE_META.referenceDate) {
  if (!isValidIsoDate(accidentDate)) {
    return { valid: false, error: 'Enter a valid accident date in YYYY-MM-DD format.' };
  }
  if (isValidIsoDate(referenceDate) && accidentDate > referenceDate) {
    return { valid: false, error: 'Accident date cannot be in the future relative to the reference date.' };
  }

  const daysElapsed = isValidIsoDate(referenceDate)
    ? Math.floor((toUtcMs(referenceDate) - toUtcMs(accidentDate)) / MS_PER_DAY)
    : null;
  const pmRahatAdmissionBy = addDaysIso(accidentDate, 1);
  const pmRahatEndBy = addDaysIso(accidentDate, 7);
  const sec166SixMonthDate = addMonthsIso(accidentDate, 6);

  return {
    valid: true,
    accidentDate,
    referenceDate,
    daysElapsed,
    pmRahatAdmissionBy,
    pmRahatEndBy,
    sec166SixMonthDate,
    pastPmRahat7Days: daysElapsed !== null ? daysElapsed > 7 : false,
    pastSixMonthStatutoryText: daysElapsed !== null ? referenceDate > sec166SixMonthDate : false,
    disclaimer:
      'Planning aid only — NOT a legal deadline ruling. In particular, Section 166(3)’s 6-month limit is pending Supreme Court adjudication; never assume a claim is barred or safe without checking with DLSA (15100) or an advocate.',
  };
}

/**
 * Filters the official source registry by text query and freshness status.
 */
export function filterOfficialSources(
  { query = '', status = 'all' } = {},
  referenceDate = GUIDE_META.referenceDate,
) {
  const normalizedQuery = String(query).trim().toLowerCase();
  return OFFICIAL_SOURCES.map((source) => ({
    ...source,
    freshness: evaluateSourceFreshness(source, referenceDate),
  })).filter((entry) => {
    if (status !== 'all' && entry.freshness.status !== status) return false;
    if (!normalizedQuery) return true;
    const haystack = [
      entry.title,
      entry.authority,
      entry.jurisdiction,
      entry.note,
      entry.category,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalizedQuery);
  });
}

/**
 * Returns a privacy-safe checklist export string (no personal data stored).
 * @param {string[]} checkedIds
 * @param {string} jurisdictionCode
 */
export function buildChecklistCsv(checkedIds = [], jurisdictionCode = 'ALL') {
  const checkedSet = new Set(checkedIds);
  const jurisdiction = getJurisdictionProfile(jurisdictionCode);
  const header = ['Group', 'Document', 'Prepared Locally', 'Jurisdiction', 'Why Needed', 'Offline Privacy Reminder']
    .map(escapeCsvCell)
    .join(',');
  const rows = DOCUMENT_CHECKLIST.map((item) =>
    [
      item.group,
      item.label,
      checkedSet.has(item.id) ? 'Yes' : 'No',
      jurisdiction.name,
      item.why,
      item.offlineOnlyNote,
    ]
      .map(escapeCsvCell)
      .join(','),
  );
  return [header, ...rows].join('\n');
}

/**
 * Builds a plain-text offline claim preparation sheet with `[FILL OFFLINE]` placeholders.
 */
export function buildOfflinePrepSheet(scenario, checkedIds = []) {
  const checkedSet = new Set(checkedIds);
  const jurisdiction = getJurisdictionProfile(scenario?.jurisdiction);
  const routing = evaluateAccidentPathways(scenario);

  const lines = [
    'ROAD ACCIDENT EMERGENCY & COMPENSATION — OFFLINE PREPARATION SHEET',
    'NOTICE: Independent Civic Help Setu guide. NOT a government application or legal advice.',
    `Jurisdiction: ${jurisdiction.name} (Rule version: ${GUIDE_META.ruleVersion}, Reference: ${GUIDE_META.referenceDate})`,
    '',
    'EMERGENCY & OFFICIAL HELPLINES',
    '- 112 (ERSS Unified Emergency) · 108 (Ambulance) · 1033 (NHAI Highway)',
    '- 14555 (PM-RAHAT / NHA Cashless Desk) · 15100 (NALSA / DLSA Free Legal Aid)',
    '',
    'PRIVATE DETAILS (FILL ON PAPER OFFLINE — DO NOT ENTER ONLINE)',
    '- Accident Date / Time / Location: [FILL OFFLINE]',
    '- Treating Hospital & MLC / TMS 2.0 Ref: [FILL OFFLINE]',
    '- Jurisdictional Police Station & FIR / eDAR Ref: [FILL OFFLINE]',
    '- Vehicle / Insurance Details (if identified): [FILL OFFLINE]',
    '- Claimant / Legal Heir ID & Bank Details: [FILL OFFLINE — submit ONLY to official authority]',
    '',
    'POTENTIAL PATHWAYS TO VERIFY WITH OFFICIALS / DLSA (15100)',
    ...routing.recommended.map((p) => `- [PRIMARY] ${p.title} (${p.statutoryBasis})`),
    ...routing.secondary.map((p) => `- [SECONDARY] ${p.title}`),
    '',
    'DOCUMENT CHECKLIST STATUS',
    ...DOCUMENT_CHECKLIST.map((d) => `- [${checkedSet.has(d.id) ? 'x' : ' '}] ${d.label}`),
  ];
  return lines.join('\n');
}

/**
 * Validates, redacts, and formats a local-only correction / source-gap draft.
 * Never sends data over the network.
 */
export function buildCorrectionDraft(rawDraft) {
  const validation = validateCorrectionDraft(rawDraft);
  if (!validation.valid) {
    return { valid: false, validation, redactedWarning: false, text: '' };
  }

  const rawSummary = String(rawDraft.summary || '');
  const rawJurisdiction = String(rawDraft.jurisdiction || '');
  const redactedWarning = containsSensitiveData(rawSummary) || containsSensitiveData(rawJurisdiction);
  const safeJurisdiction = redactSensitiveText(rawJurisdiction, { max: 120, multiline: false });
  const safeSummary = redactSensitiveText(rawSummary, { max: 1000, multiline: true });
  const safeUrl = rawDraft.officialUrl ? safeOfficialHttpsUrl(rawDraft.officialUrl) : '';

  const text = [
    'ISSUE REPORT DRAFT (LOCAL ONLY — NOT SENT)',
    `Guide: Road Accident Victim Emergency Support & Compensation Navigator (#${GUIDE_META.issueNumber})`,
    `Category: ${rawDraft.category}`,
    `Affected Jurisdiction: ${safeJurisdiction}`,
    `Official Reference URL: ${safeUrl || 'Not provided / unavailable'}`,
    '',
    'Summary (automatically redacted for personal/case identifiers):',
    safeSummary,
    '',
    'Reminder: Review before copying to a public issue tracker. Never include phone numbers, Aadhaar, PAN, vehicle plates, FIR/MLC numbers, or medical records.',
  ].join('\n');

  return { valid: true, validation, redactedWarning, text };
}
