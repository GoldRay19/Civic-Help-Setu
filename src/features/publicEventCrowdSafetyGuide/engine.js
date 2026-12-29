/**
 * @file engine.js
 * @description Pure deterministic workflow engine for the Public Event Crowd
 * Safety Permission and Complaint Guide (#7325).
 */

import {
  CONCERN_TYPES,
  DOCUMENT_CHECKLIST_ITEMS,
  EMERGENCY_CONTACTS,
  GUIDE_META,
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
  PATHWAY_OPTIONS,
  SAFETY_READINESS_CHECKS,
  TIER_OPTIONS,
  VENUE_TYPES,
} from './catalog.js';
import {
  detectSensitiveData,
  redactGuideText,
  safeHttpUrl,
} from './privacy.js';
import {
  isValidIsoDate,
  isValidTime24h,
  validateCorrectionReportInput,
  validateEventInputs,
} from './schema.js';

function daysBetweenIso(fromIso, toIso) {
  if (!isValidIsoDate(fromIso) || !isValidIsoDate(toIso)) return null;
  const fromMs = Date.parse(`${fromIso}T00:00:00Z`);
  const toMs = Date.parse(`${toIso}T00:00:00Z`);
  return Math.floor((toMs - fromMs) / 86400000);
}

export function evaluateSourceStatus(
  source,
  referenceDate = GUIDE_META.referenceDate,
  staleAfterDays = GUIDE_META.staleAfterDays
) {
  if (!source || typeof source !== 'object') {
    return { effectiveState: 'unavailable', badge: '[UNAVAILABLE]', ageDays: null, isStale: false };
  }

  const ageDays = daysBetweenIso(source.lastVerifiedAt, referenceDate);
  const baseState = source.freshnessState || 'incomplete';
  let effectiveState = baseState;

  if (baseState === 'verified' && ageDays !== null && ageDays > staleAfterDays) {
    effectiveState = 'outdated';
  }

  const badgeMap = {
    verified: '[VERIFIED]',
    outdated: '[OUTDATED]',
    conflicting: '[CONFLICT]',
    incomplete: '[INCOMPLETE]',
    unavailable: '[UNAVAILABLE]',
  };

  return {
    effectiveState,
    badge: badgeMap[effectiveState] || '[INCOMPLETE]',
    ageDays,
    isStale: effectiveState === 'outdated',
  };
}

export function resolveCrowdSafetyPathway({
  jurisdictionId = 'national_central',
  tierId = 'district',
  pathwayId = 'permission_planning',
  venueTypeId = 'open_ground',
  hasTemporaryStructure = false,
  usesLoudspeaker = false,
  crowdCount = '',
  concernTypeId = 'blocked_exits_pre_event',
} = {}) {
  const jurisdiction =
    JURISDICTION_PROFILES.find((item) => item.id === jurisdictionId) ||
    JURISDICTION_PROFILES.find((item) => item.id === 'other_state_ut') ||
    JURISDICTION_PROFILES[0];

  const tier = TIER_OPTIONS.find((item) => item.id === tierId) || TIER_OPTIONS[2];
  const pathway =
    PATHWAY_OPTIONS.find((item) => item.id === pathwayId) || PATHWAY_OPTIONS[0];
  const venue = VENUE_TYPES.find((item) => item.id === venueTypeId) || VENUE_TYPES[0];
  const concern =
    CONCERN_TYPES.find((item) => item.id === concernTypeId) || CONCERN_TYPES[3];

  const tierContact =
    jurisdiction.tierContacts?.[tier.id] ||
    jurisdiction.tierContacts?.district ||
    jurisdiction.tierContacts?.central;

  const sourcesById = new Map(OFFICIAL_SOURCES.map((s) => [s.id, s]));
  const linkedSources = (jurisdiction.sourceIds || [])
    .map((id) => sourcesById.get(id))
    .filter(Boolean)
    .map((src) => ({
      ...src,
      ...evaluateSourceStatus(src),
    }));

  const jurisdictionStatus = evaluateSourceStatus({
    freshnessState: jurisdiction.freshnessState,
    lastVerifiedAt: jurisdiction.lastVerifiedAt,
  });

  const warnings = [];
  if (jurisdictionStatus.effectiveState === 'outdated') {
    warnings.push(
      '[OUTDATED] This jurisdiction profile is overdue for re-verification (>180 days). Confirm live circulars directly on the linked official portals.'
    );
  }
  if (jurisdictionStatus.effectiveState === 'conflicting') {
    warnings.push(
      `[CONFLICT] ${jurisdiction.conflictNote || 'Differing procedures exist locally across agencies. Follow the strictest confirmed instruction.'}`
    );
  }
  if (jurisdictionStatus.effectiveState === 'incomplete') {
    warnings.push(
      `[INCOMPLETE] ${jurisdiction.conflictNote || 'Local rules for this jurisdiction are not yet profiled here. Do not assume another state’s fees or rules apply.'}`
    );
  }

  const requiredAgencies = [];
  if (venue.requiresMunicipalGroundCheck || hasTemporaryStructure) {
    requiredAgencies.push('Municipal Corporation / Local Body (ground, sanitation, temporary structure)');
  }
  if (venue.requiresTrafficCoordination) {
    requiredAgencies.push('Traffic Police / Local Police Station (route, barricades, emergency vehicle lanes)');
  }
  if (venue.requiresFireCapacityCheck || venue.requiresStructuralAndFireCheck || hasTemporaryStructure) {
    requiredAgencies.push('Fire & Emergency Services (Fire NOC / temporary pandal inspection)');
  }
  if (usesLoudspeaker) {
    requiredAgencies.push('Designated Police / DM Authority (written loudspeaker / PA permission under Noise Rules, 2000)');
  }

  const parsedCrowd = Number(crowdCount);
  const hasValidCrowd =
    crowdCount !== '' && Number.isInteger(parsedCrowd) && parsedCrowd > 0 && parsedCrowd <= 1000000;

  if (hasValidCrowd && parsedCrowd >= 500) {
    requiredAgencies.push('District Administration / DDMA (mass-gathering crowd-flow & medical standby coordination)');
  }
  if (requiredAgencies.length === 0) {
    requiredAgencies.push('Local Police Station / Municipal Ward Office (confirm baseline notification requirement)');
  }

  const isImmediateEmergency = pathway.id === 'safety_complaint' && concern.isEmergency;

  return {
    jurisdiction,
    jurisdictionStatus,
    tier,
    tierContact,
    pathway,
    venue,
    concern,
    isImmediateEmergency,
    requiredAgencies: [...new Set(requiredAgencies)],
    warnings,
    linkedSources,
    provenance: {
      authority: jurisdiction.primaryAuthority,
      sourceUrl: safeHttpUrl(tierContact?.portalUrl || 'https://ndma.gov.in/'),
      lastVerifiedAt: jurisdiction.lastVerifiedAt,
      geography: jurisdiction.label,
      ruleVersion: jurisdiction.ruleVersion,
      badge: jurisdictionStatus.badge,
    },
    feeDisclosure: jurisdiction.feeDisclosure,
    leadTimeDisclosure: jurisdiction.leadTimeDisclosure,
  };
}

export function evaluateNoiseRuleCheck({ usesLoudspeaker = false, endTime24h = '' } = {}) {
  if (!usesLoudspeaker) {
    return {
      status: 'not_applicable',
      badge: '[INFO]',
      message: 'Loudspeaker/PA system not selected. Standard ambient noise limits still apply.',
      sourceUrl: 'https://cpcb.nic.in/',
    };
  }

  if (!endTime24h) {
    return {
      status: 'permission_required',
      badge: '[RULE]',
      message:
        'Written permission is required for outdoor loudspeakers/PA systems under Noise Pollution (Regulation and Control) Rules, 2000. Outdoor use is generally restricted between 10:00 PM (22:00) and 06:00 AM (verify local exemptions, if any, on official state orders).',
      sourceUrl: 'https://www.indiacode.nic.in/',
    };
  }

  if (!isValidTime24h(endTime24h)) {
    return {
      status: 'invalid',
      badge: '[INVALID]',
      message: 'Enter a valid 24-hour end time (HH:MM) to check the 22:00–06:00 night restriction window.',
      sourceUrl: 'https://www.indiacode.nic.in/',
    };
  }

  const [hours, minutes] = endTime24h.trim().split(':').map(Number);
  const totalMinutes = hours * 60 + minutes;
  const isNightWindow = totalMinutes > 22 * 60 || totalMinutes < 6 * 60;

  if (isNightWindow) {
    return {
      status: 'night_restriction_warning',
      badge: '[WARNING]',
      message:
        'Selected end time falls inside the 10:00 PM–06:00 AM night-time restriction window under Noise Pollution (Regulation and Control) Rules, 2000. Outdoor PA use is prohibited during this window except closed auditoriums or notified official exemptions.',
      sourceUrl: 'https://cpcb.nic.in/',
    };
  }

  return {
    status: 'daytime_with_permission',
    badge: '[OK]',
    message:
      'Selected end time is within daytime hours (06:00–22:00). Written permission and zone dB(A) limits (Industrial 75, Commercial 65, Residential 55, Silence Zone 50 dB(A) Leq) still apply.',
    sourceUrl: 'https://cpcb.nic.in/',
  };
}

export function assessCrowdSafetyPlan({
  crowdCount = '',
  venueTypeId = 'open_ground',
  hasTemporaryStructure = false,
  usesLoudspeaker = false,
  eventDate = '',
  endTime24h = '',
  referenceDate = GUIDE_META.referenceDate,
} = {}) {
  const inputValidation = validateEventInputs({ crowdCount, eventDate, endTime24h });
  const venue = VENUE_TYPES.find((v) => v.id === venueTypeId) || VENUE_TYPES[0];
  const parsedCrowd = Number(crowdCount);
  const hasValidCrowd = !inputValidation.errors.crowdCount && crowdCount !== '';

  let riskTier = 'unspecified';
  let riskLabel = 'Unspecified (confirm footfall estimate)';
  let planningPrompts = [
    'Estimate peak concurrent crowd size (not just total day visits) before submitting permission requests.',
    'Do not assume approval timelines or fee waivers — confirm directly with local Police/Fire/Municipal offices.',
  ];

  if (hasValidCrowd) {
    if (parsedCrowd < 100) {
      riskTier = 'small';
      riskLabel = 'Small Gathering (< 100 people)';
      planningPrompts = [
        'Confirm basic venue permission, unobstructed exit doors, and neighbour/noise compliance.',
        'Keep a basic first-aid kit and emergency numbers (112/101/108) visibly posted.',
      ];
    } else if (parsedCrowd < 500) {
      riskTier = 'medium';
      riskLabel = 'Medium Gathering (100–499 people)';
      planningPrompts = [
        'Assign dedicated stewards for separate entry and exit flows.',
        'Keep at least one clear ambulance/fire access path unobstructed from start to finish.',
        'Verify electrical load safety and portable fire extinguishers on site.',
      ];
    } else if (parsedCrowd < 2000) {
      riskTier = 'large';
      riskLabel = 'Large Gathering (500–1,999 people)';
      planningPrompts = [
        'Prepare a scaled site layout showing ingress, circulation, egress, barricades, and holding areas.',
        'Coordinate standby first-aid desk, drinking water, backup lighting, and independent PA system.',
        'Verify whether written Fire NOC and multi-agency police/municipal briefings are mandated locally.',
      ];
    } else {
      riskTier = 'mass';
      riskLabel = 'Mass Gathering (2,000+ people)';
      planningPrompts = [
        'Follow NDMA mass-gathering planning: Unified Command Room, multi-sector density monitoring, serpentine barricades, and dedicated VIP separation.',
        'Maintain continuous, marked fire-tender and ambulance corridors with zero parked vehicles or stalls.',
        'Arrange standby ambulance(s), trauma/first-aid posts, trained volunteers, and clear rumour-control PA announcements.',
      ];
    }
  }

  let leadTimeNote = 'Enter an optional event date to see non-binding planning lead-time prompts.';
  if (eventDate && !inputValidation.errors.eventDate) {
    const daysAhead = daysBetweenIso(referenceDate, eventDate);
    if (daysAhead !== null && daysAhead < 0) {
      leadTimeNote =
        'Entered date is in the past relative to reference date. Use this checklist only for post-event review or complaint documentation.';
    } else if (daysAhead !== null && daysAhead < 7) {
      leadTimeNote =
        `Event is ${daysAhead} day(s) away (non-binding check). Many Police/Fire/Municipal offices require longer advance notice — contact the competent office immediately to verify feasibility.`;
    } else if (daysAhead !== null) {
      leadTimeNote =
        `Event is ${daysAhead} day(s) away (non-binding prompt only — actual statutory deadlines come solely from your local Police/DM/Municipal circular).`;
    }
  }

  const noiseCheck = evaluateNoiseRuleCheck({ usesLoudspeaker, endTime24h });

  return {
    inputValidation,
    venue,
    riskTier,
    riskLabel,
    planningPrompts,
    leadTimeNote,
    noiseCheck,
    structureWarning:
      hasTemporaryStructure || venue.requiresStructuralAndFireCheck
        ? 'Temporary stage/pandal/tent detected: verify structural stability certification, wind anchoring, flame-retardant materials, and electrical grounding.'
        : '',
    readinessChecks: SAFETY_READINESS_CHECKS,
  };
}

export function buildDocumentChecklist({
  pathwayId = 'permission_planning',
  venueTypeId = 'open_ground',
  hasTemporaryStructure = false,
  usesLoudspeaker = false,
  crowdCount = '',
} = {}) {
  const venue = VENUE_TYPES.find((v) => v.id === venueTypeId) || VENUE_TYPES[0];
  const parsedCrowd = Number(crowdCount);
  const isLargeCrowd = Number.isInteger(parsedCrowd) && parsedCrowd >= 500;
  const isStructure = hasTemporaryStructure || Boolean(venue.requiresStructuralAndFireCheck);

  return DOCUMENT_CHECKLIST_ITEMS.filter((item) => {
    if (!item.appliesTo.includes(pathwayId)) return false;
    if (item.requiredWhen === 'always') return true;
    if (item.requiredWhen === 'temporary_structure') return isStructure;
    if (item.requiredWhen === 'high_risk_or_structure') {
      return isStructure || venue.requiresFireCapacityCheck || isLargeCrowd;
    }
    if (item.requiredWhen === 'loudspeaker') return Boolean(usesLoudspeaker);
    if (item.requiredWhen === 'public_road') return Boolean(venue.requiresTrafficCoordination);
    if (item.requiredWhen === 'large_crowd') return isLargeCrowd;
    return false;
  });
}

export function evaluateSafetyConcern(concernTypeId = 'blocked_exits_pre_event') {
  const concern =
    CONCERN_TYPES.find((item) => item.id === concernTypeId) || CONCERN_TYPES[3];
  const contacts = concern.recommendedNumbers
    .map((num) => EMERGENCY_CONTACTS.find((c) => c.number === num))
    .filter(Boolean);

  return {
    concern,
    isImmediateEmergency: Boolean(concern.isEmergency),
    urgencyLabel: concern.isEmergency ? 'IMMEDIATE EMERGENCY — CALL NOW' : 'Non-Emergency Safety Concern',
    contacts,
  };
}

export function filterSources({
  query = '',
  tier = 'all',
  state = 'all',
  includeDemo = true,
  referenceDate = GUIDE_META.referenceDate,
} = {}) {
  const q = String(query || '').trim().toLowerCase();
  return OFFICIAL_SOURCES.map((src) => ({
    ...src,
    ...evaluateSourceStatus(src, referenceDate),
  })).filter((src) => {
    if (!includeDemo && src.dataKind === 'illustrative_demo') return false;
    if (tier !== 'all' && src.tier !== tier) return false;
    if (state !== 'all' && src.effectiveState !== state) return false;
    if (!q) return true;
    const haystack = `${src.title} ${src.authority} ${src.geography} ${src.coverageNote} ${src.ruleVersion}`.toLowerCase();
    return haystack.includes(q);
  });
}

export function summarizeSourceHealth(referenceDate = GUIDE_META.referenceDate) {
  const counts = {
    total: 0,
    official: 0,
    illustrativeDemo: 0,
    verified: 0,
    outdated: 0,
    conflicting: 0,
    incomplete: 0,
    unavailable: 0,
  };

  for (const src of OFFICIAL_SOURCES) {
    const status = evaluateSourceStatus(src, referenceDate);
    counts.total += 1;
    if (src.dataKind === 'illustrative_demo') {
      counts.illustrativeDemo += 1;
    } else {
      counts.official += 1;
    }
    if (counts[status.effectiveState] !== undefined) {
      counts[status.effectiveState] += 1;
    }
  }
  return counts;
}

export function validateDraftPrivacy(text = '') {
  return detectSensitiveData(text);
}

export function buildExportText({
  routing,
  assessment,
  checklist,
  checkedDocIds = [],
  checkedSafetyIds = [],
  notes = '',
} = {}) {
  const safeNotes = redactGuideText(notes);
  const lines = [
    'PUBLIC EVENT CROWD SAFETY PERMISSION AND COMPLAINT GUIDE (#7325)',
    `Rule Version: ${GUIDE_META.ruleVersion} | Reference Date: ${GUIDE_META.referenceDate}`,
    'NOTICE: Independent informational summary — NOT a government application or live permit status.',
    '',
    `Jurisdiction: ${routing?.jurisdiction?.label || 'Unknown'} ${routing?.provenance?.badge || ''}`,
    `Authority Tier: ${routing?.tier?.label || 'Unknown'}`,
    `Competent Office: ${routing?.tierContact?.name || 'Verify locally'}`,
    `Official Portal: ${routing?.provenance?.sourceUrl || 'https://ndma.gov.in/'}`,
    `Pathway: ${routing?.pathway?.label || 'Unknown'}`,
    `Fee Note: ${routing?.feeDisclosure || 'Verify locally'}`,
    `Lead-Time Note: ${routing?.leadTimeDisclosure || 'Verify locally'}`,
    '',
    `Risk Tier: ${assessment?.riskLabel || 'Unspecified'}`,
    `Noise Check: ${assessment?.noiseCheck?.badge || ''} ${assessment?.noiseCheck?.message || ''}`,
    '',
    'DOCUMENT / EVIDENCE CHECKLIST:',
    ...(checklist || []).map(
      (item) => `- [${checkedDocIds.includes(item.id) ? 'x' : ' '}] ${item.label}`
    ),
    '',
    'SAFETY READINESS CHECKLIST:',
    ...SAFETY_READINESS_CHECKS.map(
      (item) => `- [${checkedSafetyIds.includes(item.id) ? 'x' : ' '}] ${item.label}`
    ),
  ];

  if (safeNotes.trim()) {
    lines.push('', 'REDACTED LOCAL NOTES:', safeNotes);
  }

  return lines.join('\n');
}

export function buildExportJson({
  routing,
  assessment,
  checklist,
  checkedDocIds = [],
  checkedSafetyIds = [],
  notes = '',
} = {}) {
  const payload = {
    guideId: GUIDE_META.id,
    ruleVersion: GUIDE_META.ruleVersion,
    referenceDate: GUIDE_META.referenceDate,
    disclaimer: GUIDE_META.disclaimer,
    jurisdiction: {
      id: routing?.jurisdiction?.id || '',
      label: routing?.jurisdiction?.label || '',
      statusBadge: routing?.provenance?.badge || '',
      lastVerifiedAt: routing?.provenance?.lastVerifiedAt || '',
      officialPortal: routing?.provenance?.sourceUrl || '',
    },
    pathway: routing?.pathway?.id || '',
    tier: routing?.tier?.id || '',
    riskTier: assessment?.riskTier || 'unspecified',
    noiseCheckBadge: assessment?.noiseCheck?.badge || '',
    requiredAgencies: routing?.requiredAgencies || [],
    checkedDocs: (checklist || [])
      .filter((item) => checkedDocIds.includes(item.id))
      .map((item) => item.id),
    checkedSafetyItems: [...checkedSafetyIds],
    redactedNotes: redactGuideText(notes),
  };
  return JSON.stringify(payload, null, 2);
}

export function buildCorrectionReportDraft(input = {}) {
  const validation = validateCorrectionReportInput(input);
  if (!validation.valid) {
    return { valid: false, errors: validation.errors, draft: null };
  }

  const draft = {
    reportType: 'civic_guide_source_correction',
    guideId: GUIDE_META.id,
    issueNumber: GUIDE_META.issueNumber,
    createdAt: GUIDE_META.referenceDate,
    submitted: false,
    note: 'Local unsent draft only. Submit verified corrections via repository issue or pull request.',
    issueType: validation.sanitized.issueType,
    geography: validation.sanitized.geography,
    officialUrl: validation.sanitized.officialUrl || null,
    summary: validation.sanitized.summary,
  };

  return { valid: true, errors: [], draft };
}
