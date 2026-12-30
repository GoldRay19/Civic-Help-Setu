import {
  BIS_PARAMETERS,
  FRESHNESS_STATUSES,
  FRESHNESS_WINDOW_DAYS,
  INCIDENT_CATEGORIES,
  JURISDICTIONS,
  LAB_ACCREDITATION_TYPES,
  LAB_SAMPLE_STALE_DAYS,
  PROCESS_STAGES,
  SAMPLE_TYPES,
  SOURCE_CATALOG,
  URGENCY_OPTIONS,
} from './catalog.js';
import { safeOfficialHttpsUrl } from './privacy.js';

const MS_PER_DAY = 86400000;
const STRICT_URBAN_LOCAL_BODY_IDS = new Set([
  'djb_served',
  'bmc_mumbai',
  'bwssb_bengaluru',
  'cmwssb_chennai',
]);

export function getTodayIso() {
  return new Date().toISOString().slice(0, 10);
}

export function isValidCalendarDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  if (!Number.isFinite(parsed.getTime())) return false;
  return parsed.toISOString().slice(0, 10) === value;
}

export function daysBetweenIso(earlierIso, laterIso) {
  if (!isValidCalendarDate(earlierIso) || !isValidCalendarDate(laterIso)) return null;
  const diff = Date.parse(`${laterIso}T00:00:00Z`) - Date.parse(`${earlierIso}T00:00:00Z`);
  return Math.floor(diff / MS_PER_DAY);
}

export function evaluateSourceFreshness(source, options = {}) {
  const {
    today = getTodayIso(),
    maxAgeDays = FRESHNESS_WINDOW_DAYS,
    simulateStatus = 'none',
    conflictingIds = [],
    expiredIds = [],
    unavailableIds = [],
  } = options;

  if (!source || typeof source !== 'object') {
    return {
      status: 'unavailable',
      linkAllowed: false,
      label: 'Unavailable',
      reason: 'Source metadata is missing.',
      ageDays: null,
    };
  }

  if (unavailableIds.includes(source.id) || simulateStatus === 'unavailable' || source.status === 'unavailable') {
    return {
      status: 'unavailable',
      linkAllowed: false,
      label: 'Unavailable',
      reason:
        source.availabilityNote ||
        'Official source data is currently marked unavailable. Check the national portal directory and local authority directly.',
      ageDays: null,
    };
  }

  if (conflictingIds.includes(source.id) || simulateStatus === 'conflicting' || source.status === 'conflicting') {
    return {
      status: 'conflicting',
      linkAllowed: false,
      label: 'Conflicting guidance',
      reason:
        source.conflictNote ||
        'Conflicting official notices or portal instructions were flagged for review. Actionable link is withheld until verified.',
      ageDays: null,
    };
  }

  if (expiredIds.includes(source.id) || simulateStatus === 'expired' || source.status === 'expired') {
    return {
      status: 'expired',
      linkAllowed: false,
      label: 'Expired / superseded',
      reason:
        source.expiredNote ||
        'This rule or notice version is marked expired or superseded. Verify the active replacement on the official portal.',
      ageDays: null,
    };
  }

  if (source.status === 'unverified') {
    return {
      status: 'unverified',
      linkAllowed: false,
      label: 'Unverified',
      reason: 'Source has not been verified against the live issuing authority portal.',
      ageDays: null,
    };
  }

  if (source.status && !FRESHNESS_STATUSES.includes(source.status)) {
    return {
      status: 'unverified',
      linkAllowed: false,
      label: 'Unverified status',
      reason: 'Source carries an unrecognized freshness status and is withheld pending review.',
      ageDays: null,
    };
  }

  const safeUrl = safeOfficialHttpsUrl(source.url);
  if (!safeUrl) {
    return {
      status: 'unverified',
      linkAllowed: false,
      label: 'Unverified URL',
      reason: 'URL failed HTTPS or official-host allowlist validation and is withheld.',
      ageDays: null,
    };
  }

  if (!isValidCalendarDate(today) || !isValidCalendarDate(source.lastVerifiedDate)) {
    return {
      status: 'unverified',
      linkAllowed: false,
      label: 'Unverified date',
      reason: 'Last-verified date is missing or is not a valid calendar date.',
      ageDays: null,
    };
  }

  if (
    source.publishedDate !== null &&
    source.publishedDate !== undefined &&
    (!isValidCalendarDate(source.publishedDate) || source.publishedDate > source.lastVerifiedDate)
  ) {
    return {
      status: 'unverified',
      linkAllowed: false,
      label: 'Unverified date',
      reason: 'Publication date is invalid or later than the last-verified date.',
      ageDays: null,
    };
  }

  const ageDays = daysBetweenIso(source.lastVerifiedDate, today);
  if (ageDays === null || ageDays < 0) {
    return {
      status: 'unverified',
      linkAllowed: false,
      label: 'Unverified date',
      reason: 'Last-verified date is in the future relative to the evaluation date.',
      ageDays: null,
    };
  }

  if (source.status === 'stale') {
    return {
      status: 'stale',
      linkAllowed: true,
      label: 'Stale (flagged for review)',
      reason:
        source.staleNote ||
        'Marked stale for re-verification. Confirm live rules, notices, and helpline details before acting.',
      ageDays,
    };
  }

  if (ageDays > maxAgeDays) {
    return {
      status: 'stale',
      linkAllowed: true,
      label: `Stale (${ageDays}d since check)`,
      reason: `Exceeds the ${maxAgeDays}-day review cycle. Re-verify live rules, notices, and helpline details before acting.`,
      ageDays,
    };
  }

  return {
    status: 'active',
    linkAllowed: true,
    label: `Verified (${ageDays}d ago)`,
    reason: `Checked within the ${maxAgeDays}-day review window. Confirm live notices on the official page.`,
    ageDays,
  };
}

export function getSourceById(sourceId, catalog = SOURCE_CATALOG) {
  return catalog.find((entry) => entry.id === sourceId) || null;
}

export function enrichSource(source, options = {}) {
  return {
    ...source,
    freshness: evaluateSourceFreshness(source, options),
  };
}

export function resolveJurisdictionRouting(input = {}, options = {}) {
  const {
    stateId = 'delhi',
    localBodyId = '',
    areaType = 'urban',
    urgencyId = 'active_supply_issue',
    categoryId = 'discolouration_odour_taste',
    stageId = 'initial_check',
  } = input;

  const catalog = options.catalog || SOURCE_CATALOG;
  const simulateStatus = options.simulateStatus || 'none';
  const evalOptions = {
    today: options.today,
    maxAgeDays: options.maxAgeDays,
    simulateStatus,
    conflictingIds: options.conflictingIds || [],
    expiredIds: options.expiredIds || [],
    unavailableIds: options.unavailableIds || [],
  };

  const jurisdiction =
    JURISDICTIONS.find((j) => j.id === stateId) ||
    JURISDICTIONS.find((j) => j.id === 'other');

  const hasLocalBodyId = Boolean(String(localBodyId || '').trim());
  const matchedLocalBody = hasLocalBodyId
    ? jurisdiction.localBodies.find((lb) => lb.id === localBodyId)
    : null;
  const localBodyUnrecognized = hasLocalBodyId && !matchedLocalBody;
  const localBody =
    matchedLocalBody ||
    (localBodyUnrecognized
      ? jurisdiction.localBodies.find((lb) => lb.matchStatus !== 'matched') ||
        jurisdiction.localBodies[0]
      : jurisdiction.localBodies[0]);

  const urgency =
    URGENCY_OPTIONS.find((u) => u.id === urgencyId) || URGENCY_OPTIONS[1];
  const category =
    INCIDENT_CATEGORIES.find((c) => c.id === categoryId) || INCIDENT_CATEGORIES[0];
  const stage =
    PROCESS_STAGES.find((s) => s.id === stageId) || PROCESS_STAGES[0];

  const sourceIdSet = new Set();
  (localBody.sourceIds || []).forEach((id) => sourceIdSet.add(id));

  // Always include central drinking-water context & safe fallback references
  if (areaType === 'rural' || categoryId === 'missing_or_disputed_lab_report') {
    sourceIdSet.add('jjm-wqmis-reports');
    sourceIdSet.add('jjm-wqms-framework');
  }
  if (categoryId === 'chemical_or_industrial_suspect' || categoryId === 'sewage_drain_ingress') {
    sourceIdSet.add('cpcb-water-quality-data');
    sourceIdSet.add('cpcb-spcb-directory');
  }
  sourceIdSet.add('jal-shakti-ddws');
  sourceIdSet.add('cpcb-bis-standards-pdf');
  if (localBody.matchStatus !== 'matched' || jurisdiction.coverageStatus === 'unavailable') {
    sourceIdSet.add('india-gov-state-directory');
  }
  if (stageId === 'delayed_or_repeat' || stageId === 'appeal_or_oversight') {
    sourceIdSet.add('cpgrams-portal');
  }

  const sources = [...sourceIdSet]
    .map((id) => getSourceById(id, catalog))
    .filter(Boolean)
    .map((src) => enrichSource(src, evalOptions));

  const fallbackSources = ['india-gov-state-directory', 'jal-shakti-ddws', 'cpgrams-portal']
    .map((id) => getSourceById(id, catalog))
    .filter(Boolean)
    .map((src) => enrichSource(src, { ...evalOptions, simulateStatus: 'none' }));

  const localSources = (localBody.sourceIds || [])
    .map((id) => getSourceById(id, catalog))
    .filter(Boolean)
    .map((src) => enrichSource(src, evalOptions));

  let routingStatus = localBody.matchStatus === 'matched' ? 'matched' : 'unavailable';
  const advisories = [];

  if (localBodyUnrecognized) {
    advisories.push(
      'The provided local-body identifier does not match the selected State/UT. Showing the safe fallback boundary instead of assuming a municipal water board.',
    );
  }

  if (simulateStatus === 'conflicting') {
    routingStatus = 'conflicting';
    advisories.push(
      'Simulated conflict active: Local/state notices are flagged as conflicting. Verify directly with your water utility and district office before acting.',
    );
  } else if (simulateStatus === 'expired') {
    routingStatus = 'expired';
    advisories.push(
      'Simulated expired-notice state active: Referenced notices are treated as superseded; clickable action links are withheld.',
    );
  } else if (simulateStatus === 'unavailable') {
    routingStatus = 'unavailable';
    advisories.push(
      'Simulated unavailable-data state active: Official local portal metadata is marked unavailable. Use fallback directory references below.',
    );
  } else if (localBody.matchStatus === 'matched') {
    if ((localBody.sourceIds || []).length > 0 && localSources.length === 0) {
      routingStatus = 'unavailable';
      advisories.push(
        'Local authority source records are missing from the active catalog. Use the national fallback directories below.',
      );
    } else if (localSources.some((src) => src.freshness.status === 'conflicting')) {
      routingStatus = 'conflicting';
      advisories.push(
        'One or more local authority sources are marked conflicting in the catalog. Actionable conflicting links are withheld; verify directly with the utility and district office.',
      );
    } else if (localSources.some((src) => src.freshness.status === 'expired')) {
      routingStatus = 'expired';
      advisories.push(
        'One or more local authority sources are marked expired or superseded. Verify current notices directly via the national fallback directories or authority portal.',
      );
    } else if (
      localSources.length > 0 &&
      localSources.every(
        (src) => src.freshness.status === 'unavailable' || src.freshness.status === 'unverified',
      )
    ) {
      routingStatus = 'unavailable';
      advisories.push(
        'All local authority source records for this selection are currently unverified or unavailable. Use the national fallback directories below.',
      );
    } else if (localSources.some((src) => src.freshness.status === 'stale')) {
      advisories.push(
        'One or more local authority sources are stale or exceed the review window. Re-verify live rules, notices, and helpline details before acting.',
      );
    }
  }

  if (localBody.matchStatus !== 'matched') {
    advisories.push(
      'No exact municipal utility profile applies to this selection. Civic Help Setu will NOT apply another city’s or state’s water-board rules.',
    );
  }
  if (areaType === 'rural' && STRICT_URBAN_LOCAL_BODY_IDS.has(localBody.id)) {
    advisories.push(
      'Rural area type is paired with an urban municipal utility boundary. Confirm whether your habitation is served by this urban board or by a Gram Panchayat / VWSC / state PHED scheme.',
    );
  }
  if (areaType === 'rural') {
    advisories.push(jurisdiction.ruralNote);
  }
  if (urgency.id === 'acute_health_or_contamination') {
    advisories.push(urgency.guidance);
  }
  if (category.id === 'chemical_or_industrial_suspect') {
    advisories.push(
      'For suspected industrial discharge or river/groundwater pollution, also check your State Pollution Control Board (SPCB) via the CPCB directory.',
    );
  }
  if (category.id === 'missing_or_disputed_lab_report') {
    advisories.push(
      'Missing or outdated public reports never establish that water is safe to drink. Ask the utility or district lab for a dated, point-specific test.',
    );
  }

  const processStages = buildProcessStages({
    jurisdiction,
    localBody,
    areaType,
    urgency,
    category,
    stage,
  });

  const escalationPlan = buildSafeEscalationPlan({
    jurisdiction,
    localBody,
    areaType,
    urgency,
    category,
    stage,
  });

  return {
    jurisdiction,
    localBody,
    areaType,
    urgency,
    category,
    stage,
    routingStatus,
    advisories,
    sources,
    fallbackSources,
    processStages,
    escalationPlan,
  };
}

export function buildProcessStages({
  jurisdiction,
  localBody,
  areaType,
  urgency,
  category,
  stage,
}) {
  const isRural = areaType === 'rural';
  const stages = [
    {
      id: 'initial_check',
      step: 1,
      title: urgency.id === 'acute_health_or_contamination'
        ? 'Protect health & verify active local alert'
        : 'Confirm supplier jurisdiction & current notices',
      detail: isRural
        ? 'Confirm whether supply is managed by Gram Panchayat / VWSC, state PHED, or a community scheme. Check public advisories on local noticeboards and JJM-WQMIS.'
        : `Verify that ${localBody.localAuthority} serves your ward/locality. Do not use another city’s helpline or assume no online notice means safe water.`,
      active: stage.id === 'initial_check',
    },
    {
      id: 'sample_or_lab_check',
      step: 2,
      title: 'Document observations & request point-specific test',
      detail:
        category.id === 'missing_or_disputed_lab_report'
          ? 'Ask for the collection date, exact sampling point, test method, detection limits, and lab accreditation status (NABL / government lab).'
          : 'Note general area, source type (tap/tanker/handpump), and visible changes. Ask the utility or district lab for a dated water sample test.',
      active: stage.id === 'sample_or_lab_check',
    },
    {
      id: 'complaint_filed',
      step: 3,
      title: 'File directly with the competent authority',
      detail: `Civic Help Setu does not submit complaints. Submit directly through the official authority for ${jurisdiction.label} and retain your reference/acknowledgement number privately.`,
      active: stage.id === 'complaint_filed',
    },
    {
      id: 'delayed_or_repeat',
      step: 4,
      title: 'Track corrective action & re-test results',
      detail: 'If water remains compromised or the ticket closes without testing, request written corrective action and a repeat sample result from the same supply point.',
      active: stage.id === 'delayed_or_repeat',
    },
    {
      id: 'appeal_or_oversight',
      step: 5,
      title: 'Escalate through district, state, or oversight channels',
      detail:
        category.id === 'chemical_or_industrial_suspect'
          ? 'Escalate to the District Collector / Health Officer, State PHED / Water Board, and SPCB/PCC for suspected source pollution; use CPGRAMS if central forwarding applies.'
          : 'Escalate sequentially to District Collector / Health Officer, State Water Board / PHED appellate authority, and CPGRAMS where applicable.',
      active: stage.id === 'appeal_or_oversight',
    },
  ];
  return stages;
}

export function buildSafeEscalationPlan({ jurisdiction, localBody, areaType, urgency, category }) {
  const isEmergencyContext =
    urgency?.id === 'acute_health_or_contamination' ||
    category?.id === 'microbial_or_illness_cluster';
  const tiers = [
    {
      tier: '1 · Local / Field',
      authority: areaType === 'rural'
        ? 'Gram Panchayat / VWSC / Block PHED office'
        : localBody.localAuthority,
      when: isEmergencyContext
        ? 'For acute illness or hazardous odour/sewage backflow, stop ingesting the water and call 112 / local health services immediately alongside notifying your local supplier.'
        : 'First point of contact for tap discolouration, tanker quality, standpost/handpump checks, and local inspection.',
      timelineNote: localBody.slaNote,
    },
    {
      tier: '2 · District',
      authority: jurisdiction.districtAuthority,
      when: 'Unresolved local complaints, suspected illness clusters, repeat microbial failure, or need for district lab re-testing.',
      timelineNote: 'Confirm district escalation timelines on official state portals; no statutory SLA is assumed here.',
    },
    {
      tier: '3 · State / UT',
      authority: jurisdiction.stateAgency,
      when: category.id === 'chemical_or_industrial_suspect'
        ? 'Multi-ward supply defects, regulatory standards appeals, or industrial/sewage effluent impacting water sources (SPCB/PCC).'
        : 'Persistent systemic quality issues, appeals against local closure, or laboratory verification disputes.',
      timelineNote: 'Check current state citizen charter or SPCB/PHED orders for exact response windows.',
    },
    {
      tier: '4 · Central / Oversight',
      authority: 'Ministry of Jal Shakti (DDWS) · CPCB · CPGRAMS',
      when: 'National surveillance context (JJM-WQMIS), ambient pollution oversight (CPCB), or forwarding stalled grievances via CPGRAMS.',
      timelineNote: 'Central portals typically forward state/local water-supply complaints to the concerned state department.',
    },
  ];
  return tiers;
}

export function parseLabReading(rawInput) {
  const raw = String(rawInput ?? '').trim();
  if (!raw) {
    return { kind: 'empty', numeric: null, qualifier: null, raw: '' };
  }
  const upper = raw.toUpperCase();
  if (['ND', 'NOT DETECTED', 'NOT DETECTABLE', 'ABSENT', 'NIL', 'NEGATIVE'].includes(upper)) {
    return { kind: 'absent_text', numeric: 0, qualifier: 'absent', raw };
  }
  if (['DETECTED', 'DETECTABLE', 'PRESENT', 'POSITIVE'].includes(upper)) {
    return { kind: 'present_text', numeric: null, qualifier: 'present', raw };
  }
  if (['BDL', 'BLQ', '<DL', 'BELOW DETECTION LIMIT'].includes(upper)) {
    return { kind: 'bdl', numeric: null, qualifier: 'BDL', raw };
  }
  const qualMatch = raw.match(/^(<=|>=|<|>)\s*(\d+(?:\.\d+)?)$/);
  if (qualMatch) {
    const numeric = Number(qualMatch[2]);
    if (!Number.isFinite(numeric)) {
      return { kind: 'unparseable', numeric: null, qualifier: null, raw };
    }
    return {
      kind: 'qualified',
      qualifier: qualMatch[1],
      numeric,
      raw,
    };
  }
  const numMatch = raw.match(/^(\d+(?:\.\d+)?)$/);
  if (numMatch) {
    const numeric = Number(numMatch[1]);
    if (!Number.isFinite(numeric)) {
      return { kind: 'unparseable', numeric: null, qualifier: null, raw };
    }
    return {
      kind: 'numeric',
      qualifier: null,
      numeric,
      raw,
    };
  }
  return { kind: 'unparseable', numeric: null, qualifier: null, raw };
}

export function explainLabParameter(input = {}, options = {}) {
  const {
    parameterId = 'ph',
    rawValue = '',
    unit = '',
    sampleType = 'consumer_tap',
    chlorination = 'unknown',
    sampleDate = '',
    accreditation = 'unknown',
  } = input;

  const today = options.today || getTodayIso();
  const parameter = BIS_PARAMETERS.find((p) => p.id === parameterId);
  if (!parameter) {
    return {
      status: 'insufficient_or_ambiguous',
      statusLabel: 'Unknown parameter',
      summary: 'Select a supported BIS IS 10500:2012 parameter to view reference guidance.',
      caveats: ['Civic Help Setu cannot interpret unsupported or unlisted parameter codes.'],
      followUp: 'Confirm the parameter name and limit directly on the laboratory report and BIS IS 10500:2012.',
      parameterId,
      parameterLabel: parameterId || 'Unknown',
      rawValue: String(rawValue || '').trim(),
      unit: String(unit || '').trim(),
      sampleTypeLabel: 'Unknown',
      accreditationLabel: 'Unknown',
      standardClause: 'Not available',
    };
  }

  const sampleTypeLabel =
    SAMPLE_TYPES.find((s) => s.id === sampleType)?.label || 'Unknown / not stated';
  const accreditationLabel =
    LAB_ACCREDITATION_TYPES.find((a) => a.id === accreditation)?.label || 'Unknown / not stated';

  const caveats = [];
  if (sampleType === 'unknown' || sampleType === 'storage_tank') {
    caveats.push(
      sampleType === 'storage_tank'
        ? 'Storage-tank samples can reflect building tank cleanliness rather than municipal supply quality.'
        : 'Sample point is unknown; ask the lab whether the sample was taken at the consumer tap, source, or tanker.',
    );
  }
  if (accreditation === 'field_test_kit_ftk') {
    caveats.push(
      'Field Test Kit (FTK) results are screening indicators only — confirm any abnormal or borderline reading in an accredited laboratory.',
    );
  } else if (accreditation === 'private_unverified' || accreditation === 'unknown') {
    caveats.push(
      'Lab accreditation is unverified. Check whether the lab holds NABL ISO/IEC 17025 accreditation or is an official PHED/utility lab.',
    );
  }

  if (!sampleDate) {
    caveats.push('Sample collection date is missing; older or undated results do not reflect current water conditions.');
  } else if (!isValidCalendarDate(sampleDate)) {
    caveats.push('Sample collection date is invalid — verify the exact collection date on the original report.');
  } else {
    const age = daysBetweenIso(sampleDate, today);
    if (age !== null && age < 0) {
      caveats.push('Sample date appears to be in the future; double-check the report before relying on it.');
    } else if (age !== null && age > LAB_SAMPLE_STALE_DAYS) {
      caveats.push(`Sample is ${age} days old (> ${LAB_SAMPLE_STALE_DAYS} days). Water quality changes over time — request a fresh sample if concerned.`);
    }
  }

  const cleanUnit = String(unit || '').trim();
  const normalizedSampleDate = sampleDate
    ? isValidCalendarDate(sampleDate)
      ? sampleDate
      : 'invalid-date'
    : '';
  const baseResult = {
    parameterId: parameter.id,
    parameterLabel: parameter.label,
    rawValue: String(rawValue ?? '').trim(),
    unit: cleanUnit,
    canonicalUnit: parameter.canonicalUnit,
    sampleType,
    sampleTypeLabel,
    sampleDate: normalizedSampleDate,
    accreditation,
    accreditationLabel,
    standardClause: parameter.standardClause,
    plainMeaning: parameter.plainMeaning,
    followUp: parameter.followUp,
  };

  // Validate unit presence & match first (except pure absent/present text for microbiology? Still check unit if provided!)
  const parsed = parseLabReading(rawValue);

  if (parsed.kind === 'empty') {
    return {
      ...baseResult,
      status: 'insufficient_or_ambiguous',
      statusLabel: 'Insufficient input — missing reading',
      summary: 'No reading was entered. Missing data never confirms that water is safe.',
      caveats,
    };
  }

  if (parsed.kind === 'unparseable') {
    const commaHint = /^\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(parsed.raw)
      ? ' Remove thousands commas (for example, write 1200 instead of 1,200) and verify the decimal separator on the original report.'
      : '';
    return {
      ...baseResult,
      status: 'insufficient_or_ambiguous',
      statusLabel: 'Ambiguous reading — cannot parse',
      summary: `Could not compare "${parsed.raw}" directly against BIS IS 10500:2012. Check for typos, ranges, or footnotes on the lab report.${commaHint}`,
      caveats,
    };
  }

  const isMicro = parameter.direction === 'absent';
  if (!cleanUnit && !(isMicro && (parsed.kind === 'absent_text' || parsed.kind === 'present_text'))) {
    return {
      ...baseResult,
      status: 'insufficient_or_ambiguous',
      statusLabel: 'Unit missing — cannot compare',
      summary: `Expected unit ${parameter.acceptedUnits.join(' or ')}. Comparing a bare number without its unit risks misreading (for example, µg/L vs mg/L is a 1,000× difference).`,
      caveats,
    };
  }

  if (cleanUnit && !parameter.acceptedUnits.includes(cleanUnit)) {
    const ppmHint =
      cleanUnit === 'ppm' && parameter.canonicalUnit === 'mg/L'
        ? ' In dilute water samples, 1 ppm is approximately 1 mg/L, but confirm directly with the laboratory before interpreting.'
        : '';
    const ugHint =
      cleanUnit === 'µg/L' && parameter.canonicalUnit === 'mg/L'
        ? ' 1 mg/L equals 1,000 µg/L; this explainer does not auto-convert units silently.'
        : '';
    return {
      ...baseResult,
      status: 'insufficient_or_ambiguous',
      statusLabel: `Unit mismatch (got ${cleanUnit})`,
      summary: `Expected ${parameter.acceptedUnits.join(' or ')} for ${parameter.label}.${ppmHint}${ugHint}`,
      caveats,
    };
  }

  if (parsed.kind === 'bdl') {
    return {
      ...baseResult,
      status: 'insufficient_or_ambiguous',
      statusLabel: 'BDL — check detection limit',
      summary: 'Below Detection Limit (BDL) means the test instrument could not quantify a value below its threshold. Confirm the lab’s numeric detection limit is at or below the BIS acceptable limit before treating it as compliant.',
      caveats,
    };
  }

  // Handle microbiology parameters
  if (parameter.direction === 'absent') {
    if (parsed.kind === 'absent_text') {
      return {
        ...baseResult,
        status: 'within_acceptable',
        statusLabel: 'Not detectable (single parameter)',
        summary: `Reported as "${parsed.raw}" for ${parameter.label}. Under BIS IS 10500:2012, this meets the single-parameter requirement, but does NOT prove overall water safety across untested parameters or later contamination.`,
        caveats,
      };
    }
    if (parsed.kind === 'present_text') {
      return {
        ...baseResult,
        status: 'exceeds_limit',
        statusLabel: 'Exceeds limit — detectable bacteria',
        summary: `${parameter.label} is reported as detectable ("${parsed.raw}"). Under BIS IS 10500:2012, it shall not be detectable in any 100 mL sample (no relaxation).`,
        caveats,
      };
    }
    if (parsed.kind === 'qualified') {
      if ((parsed.qualifier === '<' || parsed.qualifier === '<=') && parsed.numeric === 0) {
        if (parsed.qualifier === '<') {
          return {
            ...baseResult,
            status: 'insufficient_or_ambiguous',
            statusLabel: 'Ambiguous qualifier',
            summary: `Qualifier "${parsed.raw}" is invalid for bacterial counts (counts cannot be negative). Confirm the exact wording on the lab report.`,
            caveats,
          };
        }
        return {
          ...baseResult,
          status: 'within_acceptable',
          statusLabel: 'Not detectable (single parameter)',
          summary: `${parameter.label} (${parsed.raw}) meets the non-detectable requirement for this single test only.`,
          caveats,
        };
      }
      if ((parsed.qualifier === '>' || parsed.qualifier === '>=') && parsed.numeric >= 0) {
        return {
          ...baseResult,
          status: parsed.numeric === 0 && parsed.qualifier === '>=' ? 'insufficient_or_ambiguous' : 'exceeds_limit',
          statusLabel:
            parsed.numeric === 0 && parsed.qualifier === '>='
              ? 'Ambiguous qualifier'
              : 'Exceeds limit — detectable bacteria',
          summary:
            parsed.numeric === 0 && parsed.qualifier === '>='
              ? 'Qualifier ">= 0" does not distinguish absence from presence. Request the exact report wording.'
              : `${parameter.label} (${parsed.raw}) indicates detectable bacterial contamination, failing the BIS IS 10500:2012 requirement.`,
          caveats,
        };
      }
      return {
        ...baseResult,
        status: 'insufficient_or_ambiguous',
        statusLabel: 'Ambiguous detection qualifier',
        summary: `Qualifier "${parsed.raw}" cannot rule out detectable ${parameter.label} in 100 mL. Ask the lab for its exact method detection limit.`,
        caveats,
      };
    }
    if (parsed.numeric === 0) {
      return {
        ...baseResult,
        status: 'within_acceptable',
        statusLabel: 'Not detectable (0 in 100 mL)',
        summary: `Numeric value 0 meets the single-parameter BIS requirement. Other contaminants and later distribution changes are not covered by this reading alone.`,
        caveats,
      };
    }
    return {
      ...baseResult,
      status: 'exceeds_limit',
      statusLabel: 'Exceeds limit — detectable bacteria',
      summary: `${parameter.label} of ${parsed.numeric} ${cleanUnit} exceeds 0 (shall not be detectable in 100 mL). No relaxation applies.`,
      caveats,
    };
  }

  // Handle absent/present text entered on chemical/physical parameter
  if (parsed.kind === 'absent_text' || parsed.kind === 'present_text') {
    return {
      ...baseResult,
      status: 'insufficient_or_ambiguous',
      statusLabel: 'Ambiguous text value',
      summary: `"${parsed.raw}" is not a numeric measurement for ${parameter.label}. Ask the lab for the numeric value and detection limit in ${parameter.canonicalUnit}.`,
      caveats,
    };
  }

  // Handle free residual chlorine floor
  if (parameter.direction === 'chlorine_floor') {
    if (chlorination === 'non_chlorinated') {
      return {
        ...baseResult,
        status: 'insufficient_or_ambiguous',
        statusLabel: 'Not applicable (non-chlorinated)',
        summary: 'Under BIS IS 10500:2012, the minimum 0.2 mg/L free residual chlorine limit applies only when water is chlorinated.',
        caveats,
      };
    }
    if (chlorination === 'unknown') {
      caveats.push(
        'Confirm with the supplier whether the water is chlorinated — the 0.2 mg/L floor applies only to chlorinated supplies.',
      );
    }
    if (parsed.kind === 'qualified') {
      if (parsed.qualifier === '<' && parsed.numeric === 0) {
        return {
          ...baseResult,
          status: 'insufficient_or_ambiguous',
          statusLabel: 'Ambiguous qualifier',
          summary: `Qualifier "${parsed.raw} ${cleanUnit}" is invalid for ${parameter.label} (concentrations cannot be negative). Confirm the exact wording on the lab report.`,
          caveats,
        };
      }
      if ((parsed.qualifier === '<' || parsed.qualifier === '<=') && parsed.numeric <= parameter.acceptableMin) {
        return {
          ...baseResult,
          status: 'below_chlorine_floor',
          statusLabel: 'Below 0.2 mg/L floor (if chlorinated)',
          summary: `${parsed.raw} ${cleanUnit} may fall below the BIS IS 10500:2012 minimum of ${parameter.acceptableMin} mg/L at the consumer end for chlorinated supplies.`,
          caveats,
        };
      }
      if ((parsed.qualifier === '>' || parsed.qualifier === '>=') && parsed.numeric >= parameter.acceptableMin) {
        if (parsed.numeric > 1.0 || (parsed.qualifier === '>' && parsed.numeric >= 1.0)) {
          caveats.push(
            'Reading exceeds 1.0 mg/L (the higher threshold referenced during viral-infection warnings); ask the utility about dosing levels.',
          );
        }
        return {
          ...baseResult,
          status: 'within_acceptable',
          statusLabel: 'Meets chlorine minimum (single parameter)',
          summary: `${parsed.raw} ${cleanUnit} meets the 0.2 mg/L minimum floor for chlorinated water (note: BIS notes 1.0 mg/L may apply during viral-infection alerts).`,
          caveats,
        };
      }
      return {
        ...baseResult,
        status: 'insufficient_or_ambiguous',
        statusLabel: 'Ambiguous chlorine qualifier',
        summary: `Cannot confirm whether "${parsed.raw}" meets the 0.2 mg/L minimum.`,
        caveats,
      };
    }
    if (parsed.numeric < parameter.acceptableMin) {
      return {
        ...baseResult,
        status: 'below_chlorine_floor',
        statusLabel: 'Below 0.2 mg/L floor (if chlorinated)',
        summary: `${parsed.numeric} ${cleanUnit} is below the BIS IS 10500:2012 minimum of ${parameter.acceptableMin} mg/L for chlorinated supplies at the consumer end.`,
        caveats,
      };
    }
    if (parsed.numeric > 1.0) {
      caveats.push('Reading exceeds 1.0 mg/L (the higher threshold referenced during viral-infection warnings); ask the utility about dosing levels.');
    }
    return {
      ...baseResult,
      status: 'within_acceptable',
      statusLabel: 'Meets chlorine minimum (single parameter)',
      summary: `${parsed.numeric} ${cleanUnit} meets the 0.2 mg/L consumer-end minimum for chlorinated water. This single check does not prove overall safety.`,
      caveats,
    };
  }

  // Handle range parameter (pH)
  if (parameter.direction === 'range') {
    if (parsed.kind === 'qualified') {
      return {
        ...baseResult,
        status: 'insufficient_or_ambiguous',
        statusLabel: 'Ambiguous range qualifier',
        summary: `Qualifier "${parsed.raw}" cannot be checked definitively against pH ${parameter.acceptableMin}–${parameter.acceptableMax}. Ask the lab for an exact reading.`,
        caveats,
      };
    }
    if (parsed.numeric < parameter.acceptableMin || parsed.numeric > parameter.acceptableMax) {
      return {
        ...baseResult,
        status: 'exceeds_limit',
        statusLabel: 'Outside acceptable range (no relaxation)',
        summary: `pH ${parsed.numeric} is outside the BIS IS 10500:2012 range of ${parameter.acceptableMin}–${parameter.acceptableMax}. No relaxation applies.`,
        caveats,
      };
    }
    return {
      ...baseResult,
      status: 'within_acceptable',
      statusLabel: 'Within acceptable range (single parameter)',
      summary: `pH ${parsed.numeric} is within ${parameter.acceptableMin}–${parameter.acceptableMax}. Other untested parameters can still make water unsafe.`,
      caveats,
    };
  }

  // Handle upper-bound parameters (max)
  if (parsed.kind === 'qualified') {
    if (parsed.qualifier === '<' && parsed.numeric === 0) {
      return {
        ...baseResult,
        status: 'insufficient_or_ambiguous',
        statusLabel: 'Ambiguous qualifier',
        summary: `Qualifier "${parsed.raw} ${cleanUnit}" is invalid for ${parameter.label} (measured levels cannot be negative). Confirm the exact wording on the lab report.`,
        caveats,
      };
    }
    if (parsed.qualifier === '<' || parsed.qualifier === '<=') {
      if (parsed.numeric <= parameter.acceptableMax) {
        return {
          ...baseResult,
          status: 'within_acceptable',
          statusLabel: 'Within acceptable limit (single parameter)',
          summary: `${parameter.label} (${parsed.raw} ${cleanUnit}) is at or below the BIS acceptable limit of ${parameter.acceptableMax} ${parameter.canonicalUnit}. Does not confirm overall safety.`,
          caveats,
        };
      }
      return {
        ...baseResult,
        status: 'insufficient_or_ambiguous',
        statusLabel: 'Ambiguous upper-bound qualifier',
        summary: `"${parsed.raw} ${cleanUnit}" spans above the acceptable limit (${parameter.acceptableMax} ${parameter.canonicalUnit}), so compliance cannot be confirmed without a lower detection limit.`,
        caveats,
      };
    }
    if (parsed.qualifier === '>' || parsed.qualifier === '>=') {
      const topLimit = parameter.permissibleMax ?? parameter.acceptableMax;
      if (parsed.numeric > topLimit || (parsed.qualifier === '>' && parsed.numeric >= topLimit)) {
        return {
          ...baseResult,
          status: 'exceeds_limit',
          statusLabel: parameter.noRelaxation
            ? 'Exceeds limit (no relaxation)'
            : 'Exceeds permissible limit',
          summary: `${parameter.label} (${parsed.raw} ${cleanUnit}) exceeds ${topLimit} ${parameter.canonicalUnit}.`,
          caveats,
        };
      }
      if (parsed.numeric > parameter.acceptableMax) {
        if (parameter.permissibleMax !== null && parsed.numeric === topLimit) {
          return {
            ...baseResult,
            status: 'insufficient_or_ambiguous',
            statusLabel: 'Ambiguous qualifier (at/above permissible limit)',
            summary: `${parameter.label} (${parsed.raw} ${cleanUnit}) exceeds the acceptable limit (${parameter.acceptableMax} ${parameter.canonicalUnit}) and may exceed the permissible limit (${topLimit} ${parameter.canonicalUnit}). Confirm the exact measured value.`,
            caveats,
          };
        }
        return {
          ...baseResult,
          status: 'between_acceptable_and_permissible',
          statusLabel: 'Above acceptable limit',
          summary: `${parameter.label} (${parsed.raw} ${cleanUnit}) exceeds the acceptable limit (${parameter.acceptableMax} ${parameter.canonicalUnit}); confirm exact value against permissible limit (${parameter.permissibleMax} ${parameter.canonicalUnit}).`,
          caveats,
        };
      }
      return {
        ...baseResult,
        status: 'insufficient_or_ambiguous',
        statusLabel: 'Ambiguous lower-bound qualifier',
        summary: `Cannot verify exact compliance from "${parsed.raw} ${cleanUnit}". Request the measured value.`,
        caveats,
      };
    }
  }

  const val = parsed.numeric;
  if (val <= parameter.acceptableMax) {
    return {
      ...baseResult,
      status: 'within_acceptable',
      statusLabel: 'Within acceptable limit (single parameter)',
      summary: `${parameter.label} (${val} ${cleanUnit}) is within the BIS IS 10500:2012 acceptable limit of ${parameter.acceptableMax} ${parameter.canonicalUnit}. This does NOT confirm overall drinking-water safety.`,
      caveats,
    };
  }
  if (parameter.noRelaxation || parameter.permissibleMax === null) {
    return {
      ...baseResult,
      status: 'exceeds_limit',
      statusLabel: 'Exceeds limit (no relaxation)',
      summary: `${parameter.label} (${val} ${cleanUnit}) exceeds the BIS IS 10500:2012 limit of ${parameter.acceptableMax} ${parameter.canonicalUnit}. No relaxation applies in the absence of an alternate source.`,
      caveats,
    };
  }
  if (val <= parameter.permissibleMax) {
    return {
      ...baseResult,
      status: 'between_acceptable_and_permissible',
      statusLabel: 'Between acceptable & permissible limit',
      summary: `${parameter.label} (${val} ${cleanUnit}) exceeds the acceptable limit (${parameter.acceptableMax} ${parameter.canonicalUnit}) but is within the permissible limit (${parameter.permissibleMax} ${parameter.canonicalUnit}) allowed only in the absence of an alternate source.`,
      caveats,
    };
  }
  return {
    ...baseResult,
    status: 'exceeds_limit',
    statusLabel: 'Exceeds permissible limit',
    summary: `${parameter.label} (${val} ${cleanUnit}) exceeds both the acceptable (${parameter.acceptableMax}) and permissible (${parameter.permissibleMax} ${parameter.canonicalUnit}) limits under BIS IS 10500:2012.`,
    caveats,
  };
}

export function validateIncidentForm(values = {}, options = {}) {
  const today = options.today || getTodayIso();
  const errors = {};
  const generalArea = String(values.generalArea || '').trim();
  const sampleDate = String(values.sampleDate || '').trim();
  const summary = String(values.factualSummary || '').trim();
  const referenceId = String(values.referenceId || '').trim();

  if (!generalArea) {
    errors.generalArea = 'Enter a general area, ward, or village name (avoid exact house numbers).';
  } else if (generalArea.length > 120) {
    errors.generalArea = 'Keep general area under 120 characters.';
  }
  if (referenceId.length > 60) {
    errors.referenceId = 'Keep reference ID under 60 characters.';
  }
  if (sampleDate && !isValidCalendarDate(sampleDate)) {
    errors.sampleDate = 'Enter a valid calendar date in YYYY-MM-DD format.';
  } else if (sampleDate && isValidCalendarDate(today) && sampleDate > today) {
    errors.sampleDate = 'Observation or sample date cannot be in the future.';
  }
  if (summary.length > 600) {
    errors.factualSummary = 'Keep factual summary under 600 characters.';
  }
  return errors;
}

export function validateSourceCatalog(catalog = SOURCE_CATALOG) {
  const seen = new Set();
  const issues = [];
  for (const entry of catalog) {
    if (!entry || !entry.id || seen.has(entry.id)) {
      issues.push({ id: entry?.id || 'unknown', reason: 'Missing or duplicate source ID' });
      continue;
    }
    seen.add(entry.id);
    if (!entry.title || !entry.authority || !entry.tier || !entry.geography || !entry.ruleVersion) {
      issues.push({ id: entry.id, reason: 'Missing required authority, tier, geography, or ruleVersion metadata' });
    }
    if (!FRESHNESS_STATUSES.includes(entry.status)) {
      issues.push({ id: entry.id, reason: `Invalid source status: ${String(entry.status)}` });
    }
    if (!safeOfficialHttpsUrl(entry.url)) {
      issues.push({ id: entry.id, reason: 'Non-HTTPS or non-allowlisted official URL' });
    }
    if (!isValidCalendarDate(entry.lastVerifiedDate)) {
      issues.push({ id: entry.id, reason: 'Invalid lastVerifiedDate' });
    }
    if (
      entry.publishedDate !== null &&
      entry.publishedDate !== undefined &&
      (!isValidCalendarDate(entry.publishedDate) || entry.publishedDate > entry.lastVerifiedDate)
    ) {
      issues.push({ id: entry.id, reason: 'Invalid publishedDate relative to lastVerifiedDate' });
    }
  }
  return issues;
}
