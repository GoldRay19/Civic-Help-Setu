/**
 * @file engine.js
 * @description Pure decision-support engine for the Inter-State Migrant Worker
 * Welfare and Registration Guide (#7272).
 *
 * All outputs are deterministic, jurisdiction-aware, source-linked, and
 * transparent about missing, stale, conflicting, expired, or unavailable data.
 */

import {
  GUIDE_META,
  OFFICIAL_SOURCES,
  STATE_PROFILES,
  WORK_SECTORS,
  RATION_CARD_TYPES,
  WELFARE_PROGRAMS,
  DOCUMENT_CHECKLIST,
  EMERGENCY_HELPLINES,
  ESCALATION_LADDER,
} from './catalog.js';
import { isValidIsoDate, validateGuideInput, validateCorrectionDraft } from './schema.js';
import { redactSensitiveText, safeOfficialHttpsUrl, escapeCsvCell } from './privacy.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function daysBetweenIso(fromIso, toIso) {
  if (!isValidIsoDate(fromIso) || !isValidIsoDate(toIso)) return null;
  const [fy, fm, fd] = fromIso.split('-').map(Number);
  const [ty, tm, td] = toIso.split('-').map(Number);
  const fromUtc = Date.UTC(fy, fm - 1, fd);
  const toUtc = Date.UTC(ty, tm - 1, td);
  return Math.floor((toUtc - fromUtc) / MS_PER_DAY);
}

/**
 * Finds a source by ID from OFFICIAL_SOURCES.
 */
export function getSourceById(sourceId) {
  return OFFICIAL_SOURCES.find((src) => src.id === sourceId) || null;
}

/**
 * Evaluates a source record's verification status and freshness without hiding gaps.
 */
export function evaluateSourceFreshness(source, referenceDate = GUIDE_META.referenceDate) {
  if (!source || typeof source !== 'object') {
    return {
      status: 'unavailable',
      label: 'Unavailable',
      ageDays: null,
      isTrustworthy: false,
      needsReverification: true,
      warning: 'Source record is missing. Do not rely on unverified claims; check official government portals directly.',
    };
  }

  const safeUrl = safeOfficialHttpsUrl(source.url || '');
  const hasDate = isValidIsoDate(source.lastVerifiedDate || '');
  const ageDays = hasDate ? daysBetweenIso(source.lastVerifiedDate, referenceDate) : null;

  if (source.dataStatus === 'unavailable' || !safeUrl) {
    return {
      status: 'unavailable',
      label: 'Unavailable / Missing URL',
      ageDays,
      isTrustworthy: false,
      needsReverification: true,
      warning:
        source.feeNote ||
        'Official portal link is unavailable or missing. Verify directly at the District Labour Office or national helpline.',
    };
  }

  if (source.dataStatus === 'expired') {
    return {
      status: 'expired',
      label: 'Expired — Do Not Rely',
      ageDays,
      isTrustworthy: false,
      needsReverification: true,
      warning:
        source.deadlineNote ||
        'This circular or reference has expired. Follow only currently notified rules.',
    };
  }

  if (source.dataStatus === 'conflicting') {
    return {
      status: 'conflicting',
      label: 'Conflicting Guidance',
      ageDays,
      isTrustworthy: false,
      needsReverification: true,
      warning:
        source.conflictNote ||
        'Guidance differs across jurisdictions. Confirm in writing before cancelling existing registration or paying fees.',
    };
  }

  if (!hasDate) {
    return {
      status: 'missing_metadata',
      label: 'Missing Verification Date',
      ageDays: null,
      isTrustworthy: false,
      needsReverification: true,
      warning: 'Verification date is missing. Confirm current status directly on the official portal.',
    };
  }

  if (source.dataStatus === 'stale' || (ageDays !== null && ageDays > GUIDE_META.staleThresholdDays)) {
    return {
      status: 'stale',
      label: `Stale (${ageDays}d since check)`,
      ageDays,
      isTrustworthy: false,
      needsReverification: true,
      warning: `Last verified ${source.lastVerifiedDate} (${ageDays} days ago, over ${GUIDE_META.staleThresholdDays}-day review threshold). Re-verify current rules, fees, and portal URL.`,
    };
  }

  return {
    status: 'verified',
    label: 'Verified Reference',
    ageDays,
    isTrustworthy: true,
    needsReverification: false,
    warning: null,
  };
}

/**
 * Returns state profile by ID, transparently falling back to other-fallback if unknown.
 */
export function resolveStateProfile(stateId) {
  const found = STATE_PROFILES.find((s) => s.id === stateId);
  if (found) return { profile: found, usedFallback: found.type === 'fallback' };
  const fallback = STATE_PROFILES.find((s) => s.id === 'other-fallback');
  return { profile: fallback, usedFallback: true };
}

/**
 * Filters the official source directory by jurisdiction, status, or text query.
 */
export function filterSources({
  query = '',
  statusFilter = 'all',
  includeIllustrative = true,
  referenceDate = GUIDE_META.referenceDate,
} = {}) {
  const q = String(query || '').trim().toLowerCase();
  return OFFICIAL_SOURCES.map((source) => ({
    ...source,
    freshness: evaluateSourceFreshness(source, referenceDate),
    safeUrl: safeOfficialHttpsUrl(source.url || ''),
  })).filter((entry) => {
    if (!includeIllustrative && entry.dataKind === 'illustrative_edge_case') return false;
    if (statusFilter !== 'all' && entry.freshness.status !== statusFilter) return false;
    if (!q) return true;
    const haystack = [
      entry.title,
      entry.authority,
      entry.jurisdiction,
      entry.feeNote,
      ...(entry.covers || []),
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

/**
 * Core branching engine: produces the full jurisdiction-aware guidance plan.
 */
export function resolveGuidancePlan(rawInput = {}, referenceDate = GUIDE_META.referenceDate) {
  const validation = validateGuideInput(rawInput, referenceDate);
  const originRes = resolveStateProfile(rawInput.originStateId || 'bihar');
  const destRes = resolveStateProfile(rawInput.destinationStateId || 'maharashtra');
  const origin = originRes.profile;
  const destination = destRes.profile;

  const sector = WORK_SECTORS.find((s) => s.id === rawInput.sectorId) || WORK_SECTORS[0];
  const rationType =
    RATION_CARD_TYPES.find((r) => r.id === rawInput.rationCardType) || RATION_CARD_TYPES[2];

  const isInterState =
    origin.id !== destination.id || originRes.usedFallback || destRes.usedFallback;
  const isFallbackCorridor = originRes.usedFallback || destRes.usedFallback;

  const originSource = getSourceById(origin.officialSourceId);
  const destinationSource = getSourceById(destination.officialSourceId);
  const originFreshness = evaluateSourceFreshness(originSource, referenceDate);
  const destinationFreshness = evaluateSourceFreshness(destinationSource, referenceDate);

  const daysNum =
    rawInput.daysAtDestination !== '' &&
    rawInput.daysAtDestination !== undefined &&
    rawInput.daysAtDestination !== null
      ? Number(rawInput.daysAtDestination)
      : null;

  // Registration tracks
  const registrationTracks = [
    {
      id: 'track-eshram',
      title: rawInput.hasEshramUan
        ? 'Update Existing e-Shram Current Address (Do NOT Re-register)'
        : 'e-Shram National Registration (Portable 12-Digit UAN)',
      jurisdiction: 'Central (Pan-India)',
      priority: 'primary',
      action: rawInput.hasEshramUan
        ? 'Keep your existing e-Shram UAN and update your current work city/state only. Duplicate UAN creation is prohibited.'
        : 'Register once if you are an unorganised worker aged 16–59 and not an active EPFO/ESIC member. Save your UAN securely.',
      fee: 'Free online self-registration (verify official CSC charges if assisted).',
      deadline: 'Ongoing — no closing date.',
      sourceId: 'src-eshram',
    },
  ];

  if (sector.hasBocw) {
    const meets90DayHint = Number.isFinite(daysNum) && daysNum >= 90;
    registrationTracks.push({
      id: 'track-bocw',
      title: `Construction Welfare Board (BOCW): ${origin.name} ↔ ${destination.name}`,
      jurisdiction: `${destination.name} (check continuity with ${origin.name})`,
      priority: 'primary',
      action: rawInput.hasOriginBocw
        ? 'Retain your origin-state BOCW registration active while verifying whether destination-state benefits require local 90-day work certification. Do NOT cancel origin membership or pay dual fees without written confirmation.'
        : meets90DayHint
          ? `You reported ${daysNum} days at destination. Many state BOCW boards require proof of 90+ construction workdays in the preceding 12 months — verify accepted proof formats with ${destination.welfareBoardName}.`
          : `BOCW registration typically requires 90+ construction workdays in the preceding 12 months (verify exact rule for ${destination.name}). Start keeping worksite proof of days worked right away.`,
      fee: destination.feeStatus,
      deadline: 'Annual renewal windows vary by state — confirm directly on the state board portal.',
      sourceId: destination.officialSourceId,
      conflictSourceId: 'src-edge-conflicting-bocw',
    });
  }

  if (sector.id === 'factory-msme') {
    registrationTracks.push({
      id: 'track-epfo-esic',
      title: 'Check EPFO / ESIC Coverage First',
      jurisdiction: 'Central (Covered Establishments)',
      priority: 'primary',
      action:
        'If your employer deducts PF or ESI, ask for your UAN / ESIC Insurance Number and confirm family dispensary updates for your destination state.',
      fee: 'No portability fee; statutory contribution-based.',
      deadline: 'Verify monthly deposits on official EPFO/ESIC portals.',
      sourceId: 'src-epfo',
    });
  }

  if (isInterState && rawInput.hiringMode === 'contractor') {
    registrationTracks.push({
      id: 'track-ismw',
      title: 'Contractor Licensing & Inter-State Migrant Safeguards (ISMW / OSHWC)',
      jurisdiction: `Inter-State Corridor (${origin.name} → ${destination.name})`,
      priority: 'important',
      action:
        'Because you were hired through a contractor across state lines, confirm the contractor/principal employer holds valid licensing where applicable and keep written records of promised wage, accommodation, and return-journey terms.',
      fee: 'No worker fee to check contractor status or seek information.',
      deadline: 'Verify terms before departure or immediately on arrival.',
      sourceId: 'src-shramsuvidha',
    });
  }

  // Ration portability plan
  let rationGuidance;
  if (rationType.id === 'nfsa-phh-aay') {
    rationGuidance = {
      status: 'eligible_to_try',
      headline: `ONORC likely applicable across ${origin.name} → ${destination.name}`,
      steps: [
        'Locate an e-PoS enabled Fair Price Shop (FPS) near your destination stay.',
        'Carry your ration card number or Aadhaar number (no need to surrender original documents).',
        'Verify Aadhaar seeding and monthly grain balance via Mera Ration 2.0 or helpline 14445.',
        'If biometric authentication fails at the FPS, ask about official OTP/fallback procedures or call 14445.',
      ],
      caveat:
        'Only subsidized NFSA entitlements port inter-state. State-specific top-up items from your origin state may NOT be available in the destination state.',
      fee: 'No portability fee — pay only the official subsidized issue price.',
      sourceId: 'src-nfsa',
    };
  } else if (rationType.id === 'state-only') {
    rationGuidance = {
      status: 'limited_portability',
      headline: 'State-only (Non-NFSA) cards may NOT work under ONORC',
      steps: [
        'Confirm with your origin Food & Civil Supplies office or helpline 14445 whether your card is classified under NFSA (PHH/AAY) or a state-only scheme.',
        'If state-only, check destination-state eligibility rules directly before assuming grain can be lifted out of state.',
        'Do NOT rely on expired temporary COVID-era non-NFSA relief circulars.',
      ],
      caveat: destination.rationSystem,
      fee: 'Free to verify eligibility on 14445.',
      sourceId: 'src-impds',
    };
  } else {
    rationGuidance = {
      status: 'missing_card',
      headline: 'No ration card or unsure of category',
      steps: [
        'Call national helpline 14445 to check whether your family is already listed on an NFSA card using Aadhaar.',
        'Do NOT pay unofficial agents claiming guaranteed instant ration cards.',
        'Check e-Shram / state food-security notices for current application pathways in your origin or destination state.',
      ],
      caveat: 'Expired emergency circulars cannot be relied on for free grain without a notified active scheme.',
      fee: 'Official ration-card application fees vary by state — confirm directly with Food & Civil Supplies office.',
      sourceId: 'src-nfsa',
    };
  }

  // Emergency & safeguard alerts
  const urgentAlerts = [];
  if (rawInput.immediateDanger) {
    urgentAlerts.push({
      level: 'critical',
      title: 'Immediate Safety / Coercion / Bonded Labour Risk',
      action:
        'Call 112 immediately for police/emergency rescue. For child distress or child labour, call 1098. For women in distress, call 181. Do not enter sensitive personal details into this website.',
      helplines: ['112', '1098', '181'],
      sourceId: 'src-mole',
    });
  }
  if (rawInput.medicalEmergency) {
    urgentAlerts.push({
      level: 'critical',
      title: 'Medical Emergency or Serious Worksite Injury',
      action:
        'Call 108 (ambulance) or 112 right away. Ask whether the hospital is empanelled under PM-JAY or ESIC (if covered) and keep treatment records safely.',
      helplines: ['108', '112'],
      sourceId: 'src-pmjay',
    });
  }
  if (rawInput.documentsWithheld) {
    urgentAlerts.push({
      level: 'high',
      title: 'Original Identity Documents Withheld',
      action:
        'Employers or contractors should not retain your original Aadhaar, ration card, or bank passbook. Contact the District Labour Officer, Police (112 if coerced), or Free Legal Aid (15100). Use DigiLocker to access digital copies.',
      helplines: ['15100', '112'],
      sourceId: 'src-nalsa',
    });
  }
  if (rawInput.unpaidWages) {
    urgentAlerts.push({
      level: 'high',
      title: 'Unpaid / Short-Paid Wages Reported',
      action:
        'Keep a personal log of days worked, site address, and partial payments. File with the destination State Labour Officer (or SAMADHAN for central-sphere sites) and consult DLSA free legal aid (15100).',
      helplines: ['15100'],
      sourceId: 'src-samadhan',
    });
  }
  if (rawInput.agentFeeDemanded) {
    urgentAlerts.push({
      level: 'warning',
      title: 'Unofficial Agent / Extra Fee Demanded',
      action:
        'Self-registration on e-Shram and ONORC portability have no government portability fee. Do NOT pay bribes or hand over OTPs/PINs. Report ration denials or extra charges to 14445.',
      helplines: ['14445', '14434'],
      sourceId: 'src-eshram',
    });
  }

  // Relevant welfare programs
  const relevantPrograms = WELFARE_PROGRAMS.filter((prog) => {
    if (prog.id === 'prog-bocw') return sector.hasBocw;
    if (prog.id === 'prog-epfo-esic') return sector.id === 'factory-msme';
    return true;
  }).map((prog) => ({
    ...prog,
    source: getSourceById(prog.sourceId),
    freshness: evaluateSourceFreshness(getSourceById(prog.sourceId), referenceDate),
  }));

  // Checklist filtered for relevance
  const checklist = DOCUMENT_CHECKLIST.filter((item) => {
    if (item.id === 'doc-workproof') return sector.hasBocw;
    return true;
  }).map((item) => ({
    ...item,
    checked: Array.isArray(rawInput.checkedDocIds) && rawInput.checkedDocIds.includes(item.id),
    source: getSourceById(item.sourceId),
  }));

  const completedChecklistCount = checklist.filter((i) => i.checked).length;

  // Transparent data-quality warnings
  const transparencyWarnings = [...validation.warnings];
  if (originFreshness.needsReverification) {
    transparencyWarnings.push(
      `Origin state source (${origin.name}): ${originFreshness.warning}`,
    );
  }
  if (destinationFreshness.needsReverification) {
    transparencyWarnings.push(
      `Destination state source (${destination.name}): ${destinationFreshness.warning}`,
    );
  }
  if (sector.hasBocw && isInterState) {
    transparencyWarnings.push(
      'BOCW portability varies across states. Confirm cess/benefit continuity directly before surrendering an active origin-state registration.',
    );
  }

  const officialDirectory = [
    {
      role: `Origin State Authority (${origin.name})`,
      name: origin.labourDeptName,
      board: origin.welfareBoardName,
      channel: origin.grievanceChannel,
      lastVerifiedDate: origin.lastVerifiedDate || 'Not verified',
      freshness: originFreshness,
      url: safeOfficialHttpsUrl(originSource?.url || ''),
    },
    {
      role: `Destination State Authority (${destination.name})`,
      name: destination.labourDeptName,
      board: destination.welfareBoardName,
      channel: destination.grievanceChannel,
      lastVerifiedDate: destination.lastVerifiedDate || 'Not verified',
      freshness: destinationFreshness,
      url: safeOfficialHttpsUrl(destinationSource?.url || ''),
    },
    {
      role: 'Central Grievance & Legal Aid',
      name: 'SAMADHAN / CPGRAMS / NALSA',
      board: 'Central-sphere disputes, escalated grievances, free legal aid (15100)',
      channel: 'samadhan.labour.gov.in | pgportal.gov.in | nalsa.gov.in',
      lastVerifiedDate: getSourceById('src-cpgrams')?.lastVerifiedDate || 'Not verified',
      freshness: evaluateSourceFreshness(getSourceById('src-cpgrams'), referenceDate),
      url: safeOfficialHttpsUrl('https://pgportal.gov.in/'),
    },
  ];

  return {
    meta: {
      ...GUIDE_META,
      referenceDate,
      corridorLabel: `${origin.name} → ${destination.name}`,
      isInterState,
      isFallbackCorridor,
    },
    validation,
    origin,
    destination,
    sector,
    rationType,
    originFreshness,
    destinationFreshness,
    registrationTracks,
    rationGuidance,
    urgentAlerts,
    relevantPrograms,
    checklist,
    completedChecklistCount,
    officialDirectory,
    helplines: EMERGENCY_HELPLINES,
    escalationLadder: ESCALATION_LADDER,
    transparencyWarnings,
  };
}

/**
 * Builds a privacy-safe, redacted export artifact in txt, json, or csv format.
 */
export function buildRedactedExport(rawInput = {}, format = 'txt', referenceDate = GUIDE_META.referenceDate) {
  const plan = resolveGuidancePlan(rawInput, referenceDate);
  const safeNotes = redactSensitiveText(rawInput.notes || '', { max: 1000 });
  const dateStamp = isValidIsoDate(referenceDate) ? referenceDate : GUIDE_META.referenceDate;

  if (format === 'json') {
    const payload = {
      disclaimer: GUIDE_META.scopeNotice,
      generatedAtDate: dateStamp,
      ruleVersion: GUIDE_META.ruleVersion,
      corridor: plan.meta.corridorLabel,
      isInterState: plan.meta.isInterState,
      isFallbackCorridor: plan.meta.isFallbackCorridor,
      sector: plan.sector.label,
      rationCategory: plan.rationType.label,
      registrationTracks: plan.registrationTracks.map((t) => ({
        title: t.title,
        jurisdiction: t.jurisdiction,
        action: t.action,
        fee: t.fee,
        deadline: t.deadline,
      })),
      rationStatus: plan.rationGuidance.headline,
      urgentAlerts: plan.urgentAlerts.map((a) => ({
        level: a.level,
        title: a.title,
        helplines: a.helplines,
      })),
      checklistProgress: `${plan.completedChecklistCount}/${plan.checklist.length}`,
      transparencyWarnings: plan.transparencyWarnings,
      redactedNotes: safeNotes,
    };
    return {
      filename: `migrant-welfare-guide-${dateStamp}.json`,
      mimeType: 'application/json;charset=utf-8',
      content: JSON.stringify(payload, null, 2),
    };
  }

  if (format === 'csv') {
    const rows = [
      ['Section', 'Item', 'Jurisdiction', 'Guidance / Status', 'Fee / Deadline Note'],
      ...plan.registrationTracks.map((t) => [
        'Registration',
        t.title,
        t.jurisdiction,
        t.action,
        `${t.fee} | ${t.deadline}`,
      ]),
      [
        'Ration Portability',
        plan.rationGuidance.headline,
        plan.meta.corridorLabel,
        plan.rationGuidance.caveat,
        plan.rationGuidance.fee,
      ],
      ...plan.urgentAlerts.map((a) => [
        `Alert (${a.level})`,
        a.title,
        plan.meta.corridorLabel,
        a.action,
        `Helplines: ${a.helplines.join(', ')}`,
      ]),
      [
        'Notes (Redacted)',
        'User Notes',
        plan.meta.corridorLabel,
        safeNotes || 'None',
        `Checklist: ${plan.completedChecklistCount}/${plan.checklist.length}`,
      ],
    ];
    return {
      filename: `migrant-welfare-guide-${dateStamp}.csv`,
      mimeType: 'text/csv;charset=utf-8',
      content: rows.map((row) => row.map(escapeCsvCell).join(',')).join('\n'),
    };
  }

  const lines = [
    'INTER-STATE MIGRANT WORKER WELFARE & REGISTRATION GUIDE (INFORMATIONAL ONLY)',
    `Notice: ${GUIDE_META.scopeNotice}`,
    `Generated: ${dateStamp} | Rule Version: ${GUIDE_META.ruleVersion}`,
    `Corridor: ${plan.meta.corridorLabel} (${plan.meta.isInterState ? 'Inter-State' : 'Intra-State'})`,
    `Sector: ${plan.sector.label} | Ration Category: ${plan.rationType.label}`,
    '',
    '--- REGISTRATION & PORTABILITY STEPS ---',
    ...plan.registrationTracks.map(
      (t, i) => `${i + 1}. ${t.title} [${t.jurisdiction}]\n   ${t.action}\n   Fee: ${t.fee}\n   Deadline: ${t.deadline}`,
    ),
    '',
    '--- RATION PORTABILITY (ONORC) ---',
    plan.rationGuidance.headline,
    ...plan.rationGuidance.steps.map((s) => `- ${s}`),
    `Caveat: ${plan.rationGuidance.caveat}`,
    '',
    '--- OFFICIAL HELPLINES ---',
    ...plan.helplines.map((h) => `- ${h.number}: ${h.name} (${h.availability})`),
    '',
    '--- CHECKLIST PROGRESS ---',
    `${plan.completedChecklistCount}/${plan.checklist.length} items ready.`,
    ...plan.transparencyWarnings.map((w) => `[CAUTION] ${w}`),
    '',
    '--- REDACTED PERSONAL NOTES ---',
    safeNotes || '(none)',
  ];

  return {
    filename: `migrant-welfare-guide-${dateStamp}.txt`,
    mimeType: 'text/plain;charset=utf-8',
    content: lines.join('\n'),
  };
}

/**
 * Generates a sanitized issue draft for reporting stale, missing, or conflicting data.
 */
export function buildCorrectionDraft(rawDraft = {}) {
  const validation = validateCorrectionDraft(rawDraft);
  if (!validation.valid) {
    return { valid: false, errors: validation.errors, text: '' };
  }
  const safeTopic = redactSensitiveText(rawDraft.topic, { max: 300, multiline: false });
  const safeJurisdiction = redactSensitiveText(rawDraft.jurisdiction, { max: 120, multiline: false });
  const safeDetails = redactSensitiveText(rawDraft.details || '', { max: 800, multiline: true });
  const safeUrl = safeOfficialHttpsUrl(rawDraft.officialUrl || '');

  const text = [
    `[Data Review Suggestion] Issue #${GUIDE_META.issueId}`,
    `Type: ${rawDraft.issueType}`,
    `Jurisdiction: ${safeJurisdiction}`,
    `Topic: ${safeTopic}`,
    safeUrl ? `Official URL: ${safeUrl}` : 'Official URL: (not provided)',
    safeDetails ? `Details (redacted): ${safeDetails}` : 'Details: (none)',
  ].join('\n');

  return { valid: true, errors: {}, text };
}
