/**
 * @file engine.js
 * @description Pure deterministic logic for Issue #7822:
 * - 180-day freshness evaluation for official sources
 * - Jurisdiction-aware authority routing with urgent safety & data-gap flags
 * - Adaptive evidence/document checklists
 * - Non-binding follow-up milestone suggestions (never implies live status)
 * - Source filtering & health summary
 * - Redacted .txt / .json / formula-safe .csv exports
 * - Local unsent source-correction report draft builder
 * - Privacy-safe incident entry factory
 */

import {
  ESCALATION_LADDER,
  EVIDENCE_CHECKLIST_ITEMS,
  GUIDE_METADATA,
  INCIDENT_CATEGORIES,
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
  RULES_FEES_DEADLINES,
  SCHEDULE_I_CATEGORIES,
  FACILITY_TYPES,
} from './catalog.js';
import {
  neutralizeCsvCell,
  redactSensitiveText,
  safeOfficialHttpsUrl,
  sanitizePlainLine,
  stripDisallowedUploadKeys,
  validateMaskedIncidentRef,
} from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  FRESHNESS_MAX_DAYS,
  RECORD_PROVENANCE_TYPES,
  isValidIsoDate,
  validateCorrectionReportInput,
  validateIncidentEntrySchema,
} from './schema.js';

function parseUtcDate(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function daysBetweenIso(fromIso, toIso) {
  if (!isValidIsoDate(fromIso) || !isValidIsoDate(toIso)) return null;
  const diffMs = parseUtcDate(toIso) - parseUtcDate(fromIso);
  return Math.round(diffMs / 86400000);
}

export function addDaysIso(isoDate, days) {
  if (!isValidIsoDate(isoDate) || typeof days !== 'number' || !Number.isFinite(days)) {
    return '';
  }
  const dt = new Date(parseUtcDate(isoDate) + days * 86400000);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function evaluateSourceStatus(
  source,
  referenceDate = DEFAULT_REFERENCE_DATE,
  maxDays = FRESHNESS_MAX_DAYS,
) {
  if (!source || typeof source !== 'object') {
    return { effectiveStatus: 'unavailable', ageDays: null, isStale: false };
  }
  if (source.freshnessState === 'unavailable') {
    return { effectiveStatus: 'unavailable', ageDays: null, isStale: false };
  }
  if (source.freshnessState === 'conflicting') {
    const ageDays = daysBetweenIso(source.lastVerifiedAt, referenceDate);
    return {
      effectiveStatus: 'conflicting',
      ageDays,
      isStale: ageDays !== null && ageDays > maxDays,
    };
  }
  if (source.freshnessState === 'incomplete') {
    const ageDays = daysBetweenIso(source.lastVerifiedAt, referenceDate);
    return {
      effectiveStatus: 'incomplete',
      ageDays,
      isStale: ageDays !== null && ageDays > maxDays,
    };
  }
  const ageDays = daysBetweenIso(source.lastVerifiedAt, referenceDate);
  const isStale =
    source.freshnessState === 'outdated' || (ageDays !== null && ageDays > maxDays);
  return {
    effectiveStatus: isStale ? 'outdated' : 'verified',
    ageDays,
    isStale,
  };
}

export function getSourceById(sourceId, referenceDate = DEFAULT_REFERENCE_DATE) {
  const source = OFFICIAL_SOURCES.find((item) => item.id === sourceId);
  if (!source) return null;
  return {
    ...source,
    ...evaluateSourceStatus(source, referenceDate),
    safeUrl: safeOfficialHttpsUrl(source.sourceUrl, { allowAnyOfficialGov: true }),
  };
}

export function summarizeSourceHealth(
  sources = OFFICIAL_SOURCES,
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  const counts = {
    total: sources.length,
    verified: 0,
    outdated: 0,
    incomplete: 0,
    conflicting: 0,
    unavailable: 0,
    illustrativeDemo: 0,
  };

  for (const src of sources) {
    const { effectiveStatus } = evaluateSourceStatus(src, referenceDate);
    if (counts[effectiveStatus] !== undefined) counts[effectiveStatus] += 1;
    if (src.dataKind === 'illustrative_demo') counts.illustrativeDemo += 1;
  }
  return counts;
}

export function filterOfficialSources({
  sources = OFFICIAL_SOURCES,
  tier = 'all',
  status = 'all',
  query = '',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const q = sanitizePlainLine(query, 120).toLowerCase();
  return sources
    .map((src) => ({
      ...src,
      ...evaluateSourceStatus(src, referenceDate),
      safeUrl: safeOfficialHttpsUrl(src.sourceUrl, { allowAnyOfficialGov: true }),
    }))
    .filter((src) => {
      if (tier !== 'all' && src.tier !== tier) return false;
      if (status !== 'all' && src.effectiveStatus !== status) return false;
      if (q) {
        const hay = `${src.title} ${src.authority} ${src.geography} ${src.ruleVersion} ${src.summary}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
}

export function resolveComplaintRoute({
  stateCode = 'MH',
  facilityTypeId = 'hospital_nursing_home',
  incidentTypeId = 'mixing_municipal_garbage',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const jurisdiction =
    JURISDICTION_PROFILES.find((item) => item.stateCode === stateCode) ||
    JURISDICTION_PROFILES.find((item) => item.stateCode === 'OTHER');

  const facility =
    FACILITY_TYPES.find((item) => item.id === facilityTypeId) || FACILITY_TYPES[0];
  const incident =
    INCIDENT_CATEGORIES.find((item) => item.id === incidentTypeId) || INCIDENT_CATEGORIES[0];

  const usesDgafms = facility.authorityScope === 'dgafms';
  const linkedSourceIds = usesDgafms
    ? ['src-cpcb-role-mapping', 'src-cpcb-bmwm-pdf']
    : jurisdiction.sourceIds || [];
  const linkedSources = linkedSourceIds
    .map((id) => getSourceById(id, referenceDate))
    .filter(Boolean);

  const primarySource = linkedSources[0] || null;
  const effectiveJurisdictionStatus =
    primarySource?.effectiveStatus || jurisdiction.status || 'incomplete';

  const requiresMunicipalContainment =
    facility.id === 'offsite_unknown_dump' ||
    incident.id === 'mixing_municipal_garbage' ||
    incident.id === 'open_dumping_or_burning' ||
    incident.id === 'sharps_injury_hazard';
  const requiresHealthResponse = incident.id === 'exposure_or_needlestick_injury';

  const overlappingAuthorities = [];
  if (
    !usesDgafms &&
    ['hospital_nursing_home', 'clinic_lab_dispensary', 'veterinary_blood_bank'].includes(
      facility.id,
    )
  ) {
    overlappingAuthorities.push({
      id: 'health-department',
      title: 'State / UT Health Department (facility oversight)',
      role: 'The health department may verify healthcare-facility implementation, including authorisation, CBWTF registration, and barcode systems. Use it for health-system oversight; the SPCB/PCC remains the BMWM prescribed authority for a regulatory complaint.',
      source: getSourceById('src-cpcb-role-mapping', referenceDate),
    });
  }
  if (requiresMunicipalContainment) {
    overlappingAuthorities.push({
      id: 'municipal-containment',
      title: 'Municipal / local sanitation body (public-space containment)',
      role: 'Ask the local body for trained, prompt containment of waste found in a public bin, road, drain, or other public space. This operational response does not replace the BMWM complaint to the prescribed authority.',
      source: null,
    });
  }
  if (requiresHealthResponse) {
    overlappingAuthorities.push({
      id: 'health-response',
      title: 'Healthcare exposure response (facility infection-control / post-exposure officer)',
      role: 'Seek urgent clinical assessment. For an exposure at a healthcare facility, notify its infection-control or post-exposure officer; a public-space exposure can be routed through the district health office. Keep patient and medical identifiers out of public complaint text.',
      source: getSourceById('src-dghs-exposure-guidance', referenceDate),
    });
  }

  const dataWarnings = [];
  if (effectiveJurisdictionStatus === 'outdated') {
    dataWarnings.push(
      'Source snapshot is older than 180 days ([OUTDATED]). Re-verify the live SPCB/PCC complaint page before acting.',
    );
  } else if (effectiveJurisdictionStatus === 'conflicting') {
    dataWarnings.push(
      'Official portals show diverging submission links ([CONFLICT]). Confirm the active portal directly on the board website.',
    );
  } else if (effectiveJurisdictionStatus === 'incomplete') {
    dataWarnings.push(
      'State-specific portal URL, complaint fee, and SLA are not yet catalogued here ([INCOMPLETE]). Do not assume another state’s rules apply.',
    );
  }

  return {
    jurisdiction: {
      ...jurisdiction,
      safePortalUrl: safeOfficialHttpsUrl(jurisdiction.portalUrl, {
        allowAnyOfficialGov: true,
      }),
      effectiveStatus: effectiveJurisdictionStatus,
    },
    facility,
    incident,
    primaryAuthority: usesDgafms
      ? 'Director General, Armed Forces Medical Services (DGAFMS)'
      : jurisdiction.authorityName,
    primaryAuthorityNote: usesDgafms
      ? 'CPCB material identifies DGAFMS as the prescribed authority for Armed Forces healthcare establishments under the Ministry of Defence. Confirm that this facility is within that jurisdiction; this guide does not have a verified public DGAFMS complaint portal.'
      : 'The State PCB / UT PCC is the prescribed authority for BMWM Rules complaints. Other health or municipal channels can support facility oversight, urgent care, or safe public-space containment as described below.',
    authorityPortalUrl: usesDgafms
      ? null
      : safeOfficialHttpsUrl(jurisdiction.portalUrl, { allowAnyOfficialGov: true }),
    requiresHealthResponse,
    overlappingAuthorities,
    requiresMunicipalContainment,
    urgentSafetyWarning: Boolean(incident.urgentSafety),
    municipalChannelNote: requiresMunicipalContainment
      ? jurisdiction.localBodyNote
      : 'If biomedical waste spills outside the facility boundary into a public bin or road, also notify the local municipal sanitation wing.',
    dataWarnings,
    linkedSources,
    escalationSteps: ESCALATION_LADDER,
    ruleVersion: GUIDE_METADATA.ruleVersion,
    referenceDate,
    isLiveStatusAvailable: false,
  };
}

export function buildEvidenceChecklist({
  incidentTypeId = 'mixing_municipal_garbage',
  facilityTypeId = 'hospital_nursing_home',
} = {}) {
  return EVIDENCE_CHECKLIST_ITEMS.filter(
    (item) =>
      item.appliesTo.includes('all') ||
      item.appliesTo.includes(incidentTypeId) ||
      item.appliesTo.includes(facilityTypeId),
  );
}

export function buildRulesMatrix(referenceDate = DEFAULT_REFERENCE_DATE) {
  return RULES_FEES_DEADLINES.map((rule) => {
    const src = getSourceById(rule.sourceId, referenceDate);
    const effectiveStatus =
      rule.status === 'incomplete'
        ? 'incomplete'
        : src?.effectiveStatus || rule.status;
    return {
      ...rule,
      effectiveStatus,
      source: src,
    };
  });
}

export function buildFollowUpMilestones(observedDate) {
  if (!isValidIsoDate(observedDate)) {
    return {
      valid: false,
      milestones: [],
      error: 'Enter a valid observation date (YYYY-MM-DD) to generate non-binding follow-up reminders.',
    };
  }
  return {
    valid: true,
    error: '',
    disclaimer:
      'Non-binding personal reminders only — actual response deadlines depend on the concerned SPCB/PCC citizen charter, not this estimate.',
    milestones: [
      {
        id: 'day-0',
        offsetDays: 0,
        targetDate: observedDate,
        label: 'Document safely & file initial SPCB/PCC complaint (if not yet filed)',
        binding: false,
      },
      {
        id: 'day-7',
        offsetDays: 7,
        targetDate: addDaysIso(observedDate, 7),
        label: 'Personal check: confirm you received an acknowledgement or diary number on the official portal',
        binding: false,
      },
      {
        id: 'day-21',
        offsetDays: 21,
        targetDate: addDaysIso(observedDate, 21),
        label: 'Personal check: consider following up with the SPCB/PCC regional office or state grievance portal',
        binding: false,
      },
      {
        id: 'day-30',
        offsetDays: 30,
        targetDate: addDaysIso(observedDate, 30),
        label: 'Personal check: evaluate CPCB/CPGRAMS escalation or an RTI request for public Form III / Form IV / inspection records',
        binding: false,
      },
    ],
  };
}

export function createSafeIncidentEntry(rawInput) {
  const safeInput = stripDisallowedUploadKeys(rawInput);
  const refCheck = validateMaskedIncidentRef(safeInput.maskedRef);
  const summaryRedaction = redactSensitiveText(sanitizePlainLine(safeInput.shortSummary, 240));
  const notesRedaction = redactSensitiveText(sanitizePlainLine(safeInput.redactedNotes, 600));
  const districtRedaction = redactSensitiveText(sanitizePlainLine(safeInput.districtLabel, 80));

  const candidate = {
    id:
      sanitizePlainLine(safeInput.id, 64) ||
      `bmw-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    maskedRef: refCheck.value,
    stateCode: sanitizePlainLine(safeInput.stateCode, 8).toUpperCase(),
    incidentTypeId: sanitizePlainLine(safeInput.incidentTypeId, 60),
    facilityTypeId: sanitizePlainLine(safeInput.facilityTypeId, 60),
    statusId: sanitizePlainLine(safeInput.statusId, 40) || 'preparing_notes',
    observedDate: sanitizePlainLine(safeInput.observedDate, 10),
    followUpDate: sanitizePlainLine(safeInput.followUpDate, 10),
    districtLabel: districtRedaction.sanitized,
    shortSummary: summaryRedaction.sanitized.slice(0, 160),
    redactedNotes: notesRedaction.sanitized,
    provenance:
      safeInput.provenance === RECORD_PROVENANCE_TYPES.ILLUSTRATIVE_SAMPLE
        ? RECORD_PROVENANCE_TYPES.ILLUSTRATIVE_SAMPLE
        : RECORD_PROVENANCE_TYPES.USER_ENTERED,
    isIllustrativeSample: Boolean(safeInput.isIllustrativeSample),
    officiallyConfirmed: false,
  };

  const schemaCheck = validateIncidentEntrySchema(rawInput?.file || rawInput?.attachment ? rawInput : candidate);
  if (!schemaCheck.valid) {
    return { valid: false, errors: schemaCheck.errors, entry: null, redactedCount: 0, findings: [] };
  }

  return {
    valid: true,
    errors: [],
    entry: candidate,
    redactedCount:
      summaryRedaction.redactedCount +
      notesRedaction.redactedCount +
      districtRedaction.redactedCount,
    findings: [
      ...summaryRedaction.findings,
      ...notesRedaction.findings,
      ...districtRedaction.findings,
    ],
  };
}

export function buildRedactedTextExport({ entries = [], route = null } = {}) {
  const lines = [
    'Civic Help Setu — Biomedical Waste Complaint & Compliance Summary (Local Draft)',
    'NOTICE: Independent informational platform. NOT an official government filing or live status.',
    `Rule version: ${GUIDE_METADATA.ruleVersion}`,
    `Reference date: ${GUIDE_METADATA.referenceDate}`,
    '',
  ];
  if (route) {
    lines.push(
      `Jurisdiction: ${route.jurisdiction.stateName} (${route.jurisdiction.effectiveStatus.toUpperCase()})`,
      `Competent Authority: ${route.primaryAuthority}`,
      `Official Portal: ${route.jurisdiction.safePortalUrl || 'Verify via https://cpcb.nic.in/'}`,
      `Issue Category: ${route.incident.label}`,
      '',
    );
  }
  lines.push(`Local Redacted Entries (${entries.length}):`);
  for (const item of entries) {
    const safeSummary = redactSensitiveText(item.shortSummary).sanitized;
    const safeNotes = redactSensitiveText(item.redactedNotes || '').sanitized;
    lines.push(
      `- [${item.maskedRef}] (${item.observedDate}) ${item.stateCode} · ${item.statusId}${
        item.isIllustrativeSample ? ' [ILLUSTRATIVE SAMPLE]' : ''
      }`,
      `  Summary: ${safeSummary}`,
    );
    if (safeNotes) lines.push(`  Notes: ${safeNotes}`);
  }
  lines.push(
    '',
    'Privacy reminder: Confirm no patient faces, names, UHID/MRN, ward/bed labels, or discharge summaries are included before submitting externally.',
  );
  return lines.join('\n');
}

export function buildRedactedJsonExport(entries = []) {
  const sanitizedEntries = entries.map((item) => ({
    maskedRef: item.maskedRef,
    stateCode: item.stateCode,
    districtLabel: redactSensitiveText(item.districtLabel || '').sanitized,
    incidentTypeId: item.incidentTypeId,
    facilityTypeId: item.facilityTypeId,
    statusId: item.statusId,
    observedDate: item.observedDate,
    followUpDate: item.followUpDate || '',
    shortSummary: redactSensitiveText(item.shortSummary || '').sanitized,
    redactedNotes: redactSensitiveText(item.redactedNotes || '').sanitized,
    provenance: item.provenance,
    isIllustrativeSample: Boolean(item.isIllustrativeSample),
    officiallyConfirmed: false,
  }));
  return JSON.stringify(
    {
      schema: GUIDE_METADATA.slug,
      ruleVersion: GUIDE_METADATA.ruleVersion,
      exportedAt: new Date().toISOString(),
      notice:
        'Local unsent draft only. Independent informational tool — not an official government record.',
      entries: sanitizedEntries,
    },
    null,
    2,
  );
}

export function buildSafeCsvExport(entries = []) {
  const headers = [
    'Masked Ref',
    'State',
    'District / Area',
    'Incident Type',
    'Facility Type',
    'Local Status',
    'Observed Date',
    'Follow-Up Reminder',
    'Short Summary (Redacted)',
    'Provenance',
  ];
  const rows = [headers.map(neutralizeCsvCell).join(',')];
  for (const item of entries) {
    rows.push(
      [
        item.maskedRef,
        item.stateCode,
        redactSensitiveText(item.districtLabel || '').sanitized,
        item.incidentTypeId,
        item.facilityTypeId,
        item.statusId,
        item.observedDate,
        item.followUpDate || '',
        redactSensitiveText(item.shortSummary || '').sanitized,
        item.isIllustrativeSample ? 'illustrative_sample' : 'user_entered',
      ]
        .map(neutralizeCsvCell)
        .join(','),
    );
  }
  return rows.join('\n');
}

export function buildCorrectionReportDraft(input) {
  const safeInput = stripDisallowedUploadKeys(input);
  const check = validateCorrectionReportInput(safeInput);
  if (!check.valid) {
    return { valid: false, errors: check.errors, draft: null };
  }
  const safeUrl = safeOfficialHttpsUrl(safeInput.officialUrl, {
    allowAnyOfficialGov: true,
  });
  return {
    valid: true,
    errors: [],
    draft: {
      feature: GUIDE_METADATA.slug,
      issueNumber: GUIDE_METADATA.issueNumber,
      issueType: safeInput.issueType,
      geography: sanitizePlainLine(safeInput.geography, 100),
      officialUrl: safeUrl || '',
      summary: sanitizePlainLine(safeInput.summary, 600),
      generatedAt: new Date().toISOString(),
      status: 'local_unsent_draft',
      instruction:
        'Civic Help Setu does not transmit this form automatically. Submit verified corrections via a GitHub issue or PR updating src/features/biomedicalWasteComplaintGuide/catalog.js.',
    },
  };
}

export function getScheduleICategories() {
  return SCHEDULE_I_CATEGORIES.map((item) => ({
    ...item,
    source: getSourceById(item.sourceId),
  }));
}
