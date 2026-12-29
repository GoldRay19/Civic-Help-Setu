/**
 * @file engine.js
 * @description Pure domain logic for Issue #6446:
 * - Source freshness evaluation (verified, aging, stale, expired, conflicting, missing, unavailable)
 * - State/district/department/service authority routing (zero hard-coded locality assumptions)
 * - Inter-agency escalation dependency readiness evaluation
 * - Tailored safe evidence checklist builder
 * - Filtering, sanitized local case creation, redacted draft generation, and safe JSON/CSV/TXT exports
 */

import {
  DEFAULT_REFERENCE_DATE,
  FRESHNESS_THRESHOLDS,
  SCHEMA_VERSION,
  diffIsoDays,
  isValidIsoDate,
  validateCaseRecord,
} from './schema.js';
import {
  escapeCsvCell,
  redactSensitiveText,
  safeOfficialHttpsUrl,
  sanitizePlainLine,
  stripForbiddenKeys,
  validateMaskedReference,
} from './privacy.js';
import {
  DEPARTMENT_OPTIONS,
  ESCALATION_STEPS,
  ISSUE_CATEGORY_OPTIONS,
  OFFICIAL_SOURCES,
  SAFE_EVIDENCE_CHECKLIST,
  SERVICE_VARIATION_OPTIONS,
  STATE_PROFILES,
} from './catalog.js';

/**
 * Evaluates a source record's verification status against a deterministic reference date.
 * Never masks stale, expired, missing, conflicting, or unavailable sources as verified.
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source || typeof source !== 'object') {
    return { status: 'missing', ageDays: null, safeUrl: null, reason: 'Source record is missing.' };
  }

  if (source.catalogStatus === 'unavailable') {
    return {
      status: 'unavailable',
      ageDays: null,
      safeUrl: safeOfficialHttpsUrl(source.sourceUrl),
      reason: source.caveat || 'No live integration or official API is available.',
    };
  }

  if (source.catalogStatus === 'conflicting') {
    return {
      status: 'conflicting',
      ageDays: isValidIsoDate(source.lastVerifiedDate)
        ? diffIsoDays(source.lastVerifiedDate, referenceDate)
        : null,
      safeUrl: safeOfficialHttpsUrl(source.sourceUrl),
      reason: source.caveat || 'Official guidance contains overlapping or conflicting requirements.',
    };
  }

  const safeUrl = safeOfficialHttpsUrl(source.sourceUrl);
  if (source.catalogStatus === 'missing' || !safeUrl || !isValidIsoDate(source.lastVerifiedDate)) {
    return {
      status: 'missing',
      ageDays: null,
      safeUrl,
      reason: 'Missing allowlisted HTTPS official URL or valid last-verified date.',
    };
  }

  const ageDays = diffIsoDays(source.lastVerifiedDate, referenceDate);
  if (ageDays === null) {
    return {
      status: 'missing',
      ageDays: null,
      safeUrl,
      reason: 'Verification date could not be parsed.',
    };
  }

  if (ageDays < 0) {
    return {
      status: 'conflicting',
      ageDays,
      safeUrl,
      reason: 'Last-verified date is ahead of the current reference date — re-check source metadata.',
    };
  }

  if (ageDays <= FRESHNESS_THRESHOLDS.verifiedMaxDays) {
    return {
      status: 'verified',
      ageDays,
      safeUrl,
      reason: `Verified ${ageDays} day(s) before ${referenceDate}.`,
    };
  }

  if (ageDays <= FRESHNESS_THRESHOLDS.agingMaxDays) {
    return {
      status: 'aging',
      ageDays,
      safeUrl,
      reason: `Aging source (${ageDays} days old) — confirm latest version before escalation.`,
    };
  }

  if (ageDays <= FRESHNESS_THRESHOLDS.staleMaxDays) {
    return {
      status: 'stale',
      ageDays,
      safeUrl,
      reason: `Stale source (${ageDays} days old) — verify directly on the official portal.`,
    };
  }

  return {
    status: 'expired',
    ageDays,
    safeUrl,
    reason: `Expired verification (${ageDays} days old) — treat as unverified until refreshed.`,
  };
}

/**
 * Returns enriched sources with freshness metadata and summary health counts.
 */
export function getEnrichedSources(referenceDate = DEFAULT_REFERENCE_DATE, sources = OFFICIAL_SOURCES) {
  return sources.map((source) => ({
    ...source,
    freshness: evaluateSourceFreshness(source, referenceDate),
    safeStatusUrl: safeOfficialHttpsUrl(source.statusCheckUrl),
  }));
}

export function summarizeSourceHealth(enrichedSources) {
  const counts = {
    total: 0,
    verified: 0,
    aging: 0,
    stale: 0,
    expired: 0,
    conflicting: 0,
    missing: 0,
    unavailable: 0,
  };
  for (const src of enrichedSources || []) {
    counts.total += 1;
    const key = src?.freshness?.status;
    if (key && Object.prototype.hasOwnProperty.call(counts, key)) {
      counts[key] += 1;
    }
  }
  return counts;
}

/**
 * Filters enriched sources by query string, freshness status, and category.
 */
export function filterSources(
  enrichedSources,
  { query = '', freshnessStatus = 'all', category = 'all' } = {},
) {
  const needle = sanitizePlainLine(query, 100).toLowerCase();
  return (enrichedSources || []).filter((src) => {
    if (freshnessStatus !== 'all' && src.freshness?.status !== freshnessStatus) return false;
    if (category !== 'all' && src.category !== category) return false;
    if (!needle) return true;
    const haystack = [
      src.title,
      src.authority,
      src.jurisdiction,
      src.caveat,
      src.ruleVersion,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(needle);
  });
}

/**
 * Computes jurisdiction-aware routing across state, district, department, service variation,
 * and issue type. Always falls back safely to the national OTHER profile rather than guessing.
 */
export function resolveNavigationPlan({
  stateCode = 'OTHER',
  district = '',
  issueCategory = 'polluted_outfall_discoloration',
  departmentOverride = 'auto',
  serviceVariation = 'urban_municipal_corporation',
  frequency = 'recurring_daily',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const stateProfile =
    STATE_PROFILES.find((s) => s.code === stateCode) ||
    STATE_PROFILES.find((s) => s.code === 'OTHER');

  const issue =
    ISSUE_CATEGORY_OPTIONS.find((item) => item.id === issueCategory) || ISSUE_CATEGORY_OPTIONS[0];

  const service =
    SERVICE_VARIATION_OPTIONS.find((item) => item.id === serviceVariation) ||
    SERVICE_VARIATION_OPTIONS[0];

  const primaryDeptId =
    departmentOverride && departmentOverride !== 'auto'
      ? DEPARTMENT_OPTIONS.some((d) => d.id === departmentOverride)
        ? departmentOverride
        : issue.primaryDept
      : issue.primaryDept;

  const primaryDepartment =
    DEPARTMENT_OPTIONS.find((d) => d.id === primaryDeptId) || DEPARTMENT_OPTIONS[0];

  const parallelIds = new Set(issue.parallelDepts);
  parallelIds.delete(primaryDeptId);
  if (serviceVariation === 'industrial_corridor_boundary') {
    parallelIds.add('industrial_estate_cetp');
  }
  if (serviceVariation === 'peri_urban_or_rural_gp' && primaryDeptId !== 'municipal_swd_sewerage') {
    parallelIds.add('municipal_swd_sewerage');
  }
  if (issue.emergencyFlag) {
    parallelIds.add('drinking_water_overlap');
  }
  if (stateProfile.gangaBasin) {
    parallelIds.add('river_basin_or_irrigation');
  }
  parallelIds.delete(primaryDeptId);

  const parallelDepartments = Array.from(parallelIds)
    .map((id) => DEPARTMENT_OPTIONS.find((d) => d.id === id))
    .filter(Boolean);

  const channels = [
    {
      role: 'primary',
      name:
        primaryDeptId === 'spcb_pcc_pollution_control'
          ? stateProfile.boardName
          : primaryDeptId === 'river_basin_or_irrigation' && stateProfile.gangaBasin
            ? 'National Mission for Clean Ganga (NMCG) / River Basin Agency'
            : primaryDepartment.label,
      portalUrl:
        primaryDeptId === 'spcb_pcc_pollution_control'
          ? safeOfficialHttpsUrl(stateProfile.boardUrl)
          : primaryDeptId === 'river_basin_or_irrigation' && stateProfile.gangaBasin
            ? safeOfficialHttpsUrl('https://nmcg.nic.in/')
            : primaryDeptId === 'municipal_swd_sewerage'
              ? safeOfficialHttpsUrl('https://swachh.city/')
              : safeOfficialHttpsUrl(stateProfile.stateGrievanceUrl),
      statusUrl:
        primaryDeptId === 'spcb_pcc_pollution_control'
          ? safeOfficialHttpsUrl(stateProfile.boardStatusUrl)
          : safeOfficialHttpsUrl(stateProfile.stateGrievanceUrl),
      note:
        primaryDeptId === 'municipal_swd_sewerage'
          ? stateProfile.municipalNote
          : primaryDepartment.mandate,
      lastVerifiedDate: stateProfile.lastVerifiedDate,
      feeInfo: stateProfile.feeInfo,
      slaInfo: stateProfile.slaInfo,
    },
    {
      role: 'parallel_state_portal',
      name: stateProfile.stateGrievancePortalName,
      portalUrl: safeOfficialHttpsUrl(stateProfile.stateGrievanceUrl),
      statusUrl: safeOfficialHttpsUrl(stateProfile.stateGrievanceUrl),
      note: 'Use to track cross-department referrals or escalate if local office rejects responsibility without naming the owner.',
      lastVerifiedDate: stateProfile.lastVerifiedDate,
      feeInfo: stateProfile.feeInfo,
      slaInfo: stateProfile.slaInfo,
    },
    {
      role: 'central_escalation',
      name: 'CPGRAMS (Central Public Grievance Portal)',
      portalUrl: safeOfficialHttpsUrl('https://pgportal.gov.in/'),
      statusUrl: safeOfficialHttpsUrl('https://pgportal.gov.in/'),
      note: 'Escalate persistent unresolved complaints citing prior masked docket numbers and dates.',
      lastVerifiedDate: '2026-12-29',
      feeInfo: 'No filing fee.',
      slaInfo: 'Varies by routed ministry/state department.',
    },
  ];

  if (stateProfile.gangaBasin) {
    channels.push({
      role: 'basin_specific',
      name: 'NMCG — Ganga Basin & Tributary Outfall Desk',
      portalUrl: safeOfficialHttpsUrl('https://nmcg.nic.in/'),
      statusUrl: safeOfficialHttpsUrl('https://nmcg.nic.in/'),
      note: 'Applicable because the selected state falls within the Ganga river basin — confirm whether this outfall drains into a Ganga tributary.',
      lastVerifiedDate: '2026-12-29',
      feeInfo: 'No public fee listed.',
      slaInfo: 'Varies by state executing agency.',
    });
  }

  const stateFreshness = evaluateSourceFreshness(
    {
      sourceUrl: stateProfile.boardUrl,
      lastVerifiedDate: stateProfile.lastVerifiedDate,
      catalogStatus: stateProfile.catalogStatus,
    },
    referenceDate,
  );

  const selectedDistrict = sanitizePlainLine(district, 100) || stateProfile.districts[0];
  const flags = [];
  if (stateProfile.code === 'OTHER') {
    flags.push('Using national fallback — look up your exact State SPCB/PCC and ULB portal manually.');
  }
  if (issue.emergencyFlag) {
    flags.push('Acute hazard / fish-kill selected — prioritize personal safety and emergency local response before filling web forms.');
  }
  if (frequency === 'recurring_daily' || frequency === 'continuous_24x7') {
    flags.push('Recurring discharge — request unannounced sampling and record 3+ dated observations.');
  }
  if (serviceVariation === 'peri_urban_or_rural_gp' || serviceVariation === 'cantonment_or_special_area') {
    flags.push('Boundary overlap risk — copy both the local body and SPCB Regional Office to avoid silent ticket closure.');
  }

  return {
    stateProfile,
    selectedDistrict,
    issue,
    primaryDepartment,
    parallelDepartments,
    service,
    frequency,
    channels,
    flags,
    stateFreshness,
    isFallbackState: stateProfile.code === 'OTHER',
    officiallyVerified: false,
  };
}

/**
 * Evaluates escalation dependency readiness strictly from user-checked local milestones.
 * Returns status ('ready', 'blocked', 'completed') and exact unmet prerequisite titles.
 */
export function evaluateEscalationDependencies(completedStepIds = [], steps = ESCALATION_STEPS) {
  const doneSet = new Set(Array.isArray(completedStepIds) ? completedStepIds : []);
  const byId = new Map(steps.map((step) => [step.id, step]));

  return steps.map((step) => {
    const isCompleted = doneSet.has(step.id);
    const unmetDependencies = (step.dependsOn || [])
      .filter((depId) => !doneSet.has(depId))
      .map((depId) => ({
        id: depId,
        title: byId.get(depId)?.title || depId,
      }));
    const status = isCompleted
      ? 'completed'
      : unmetDependencies.length === 0
        ? 'ready'
        : 'blocked';

    return {
      ...step,
      safeOfficialUrl: safeOfficialHttpsUrl(step.officialUrl),
      dependencyStatus: status,
      unmetDependencies,
      isCompleted,
      isBlocked: status === 'blocked',
    };
  });
}

/**
 * Builds an issue-specific safe evidence checklist (mandatory safety rules always come first).
 */
export function buildEvidenceChecklist(issueCategory = 'polluted_outfall_discoloration') {
  const order = { mandatory_safety: 0, urgent: 1, core: 2, specific: 3 };
  return SAFE_EVIDENCE_CHECKLIST.filter(
    (item) => item.category === 'all' || item.category === issueCategory,
  ).sort((a, b) => (order[a.priority] ?? 9) - (order[b.priority] ?? 9));
}

/**
 * Validates, redacts PII, and constructs a local-only case record.
 * Never sets officiallySubmitted or officiallyVerified to true.
 */
export function createSanitizedCaseRecord(
  rawInput,
  { referenceDate = DEFAULT_REFERENCE_DATE, idPrefix = 'case' } = {},
) {
  const validation = validateCaseRecord(rawInput, { referenceDate });
  const refCheck = validateMaskedReference(rawInput?.maskedReference);

  const errors = { ...validation.errors };
  if (!refCheck.valid) {
    errors.maskedReference = refCheck.error;
  }

  if (Object.keys(errors).length > 0) {
    return {
      ok: false,
      errors,
      warning: refCheck.warning,
      record: null,
      redactions: [],
    };
  }

  const titleCheck = redactSensitiveText(sanitizePlainLine(rawInput.title, 140));
  const localityCheck = redactSensitiveText(sanitizePlainLine(rawInput.localityLabel, 160));
  const summaryCheck = redactSensitiveText(sanitizePlainLine(rawInput.observationSummary, 1500));
  const statusNoteCheck = redactSensitiveText(sanitizePlainLine(rawInput.statusNote || '', 400));

  const redactions = [
    ...titleCheck.redactions,
    ...localityCheck.redactions,
    ...summaryCheck.redactions,
    ...statusNoteCheck.redactions,
  ];
  const redactionCount = redactions.reduce((sum, item) => sum + item.count, 0);

  const uniqueSuffix = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const record = {
    id: `${idPrefix}-${uniqueSuffix}`,
    schemaVersion: SCHEMA_VERSION,
    isIllustrativeSample: false,
    title: titleCheck.text,
    stateCode: sanitizePlainLine(rawInput.stateCode, 12),
    district: sanitizePlainLine(rawInput.district || '', 100),
    localityLabel: localityCheck.text,
    issueCategory: rawInput.issueCategory,
    frequency: rawInput.frequency,
    serviceVariation: rawInput.serviceVariation,
    observedDate: rawInput.observedDate.trim(),
    observationSummary: summaryCheck.text,
    maskedReference: refCheck.value,
    approxCoords: validation.approxCoords,
    status: rawInput.status || 'draft_local_only',
    statusNote: statusNoteCheck.text,
    officiallySubmitted: false,
    officiallyVerified: false,
    redactionCount,
    updatedAt: new Date().toISOString(),
  };

  return {
    ok: true,
    errors: {},
    warning: refCheck.warning,
    record,
    redactions,
  };
}

/**
 * Filters local case notes by search query, state, status, and whether to include samples.
 */
export function filterCases(
  cases,
  { query = '', stateCode = 'all', status = 'all', includeSamples = true } = {},
) {
  const needle = sanitizePlainLine(query, 100).toLowerCase();
  return (cases || []).filter((item) => {
    if (!includeSamples && item.isIllustrativeSample) return false;
    if (stateCode !== 'all' && item.stateCode !== stateCode) return false;
    if (status !== 'all' && item.status !== status) return false;
    if (!needle) return true;
    const hay = [
      item.title,
      item.district,
      item.localityLabel,
      item.observationSummary,
      item.maskedReference,
    ]
      .join(' ')
      .toLowerCase();
    return hay.includes(needle);
  });
}

/**
 * Builds a plain-language, redacted draft summary clearly marked NOT submitted.
 */
export function buildRedactedDraft(record, routingPlan) {
  if (!record) return '';
  const stateName = routingPlan?.stateProfile?.name || record.stateCode;
  const issueLabel =
    ISSUE_CATEGORY_OPTIONS.find((item) => item.id === record.issueCategory)?.label ||
    record.issueCategory;
  const primaryChannel = routingPlan?.channels?.[0]?.name || 'Concerned ULB / SPCB';
  const boardUrl = routingPlan?.stateProfile?.boardUrl || 'https://cpcb.gov.in/';

  const coordsLine = record.approxCoords
    ? `Approximate public coordinates (rounded <=3 decimals): ${record.approxCoords.lat}, ${record.approxCoords.lng}`
    : 'Approximate coordinates: Not provided';

  const lines = [
    '--- DRAFT ONLY — NOT SUBMITTED TO ANY GOVERNMENT AUTHORITY ---',
    'Civic Help Setu Local Preparation Sheet (No Official Filing or Verification)',
    '',
    `Subject: Request for Inspection — ${issueLabel} at ${record.localityLabel}`,
    `Suggested Primary Recipient: ${primaryChannel}`,
    `Jurisdiction: ${record.district || stateName}, ${stateName}`,
    `Official Board Reference: ${boardUrl}`,
    `Date Observed: ${record.observedDate}`,
    `Frequency: ${record.frequency.replace(/_/g, ' ')}`,
    `Local Masked Reference (user note): ${record.maskedReference || 'Not lodged yet'}`,
    coordsLine,
    '',
    'Factual Public-Vantage Observation (Redacted):',
    record.observationSummary,
    '',
    'Requested Public Action:',
    '1. Confirm which department/agency holds jurisdiction over this drain/outfall stretch.',
    '2. Conduct a safe site inspection and statutory sampling where applicable.',
    '3. Share an acknowledgement ticket number and public status-tracking link.',
    '4. Publish remediation / desilting or compliance action timeline as per applicable rules.',
    '',
    'Safety & Privacy Note: No personal IDs, private home addresses, or unverified accusations are included.',
    'Reminder: Submit this text manually only via the official government portal after verifying current instructions.',
    '--- END DRAFT ---',
  ];
  return lines.join('\n');
}

/**
 * Safe JSON export with forbidden-key stripping and explicit non-submission metadata.
 */
export function exportCasesJson(cases, { referenceDate = DEFAULT_REFERENCE_DATE } = {}) {
  const payload = {
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    referenceDate,
    disclaimer:
      'Local-only Civic Help Setu notes. Not an official government filing, status feed, or legal verification.',
    records: stripForbiddenKeys(cases || []),
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Safe CSV export neutralizing spreadsheet formula injection (CWE-1236) on every cell.
 */
export function exportCasesCsv(cases) {
  const headers = [
    'ID',
    'IllustrativeSample',
    'Title',
    'State',
    'District',
    'PublicLocality',
    'IssueCategory',
    'Frequency',
    'ServiceVariation',
    'ObservedDate',
    'MaskedReference',
    'Status',
    'ApproxLat',
    'ApproxLng',
    'ObservationSummary',
    'OfficiallySubmitted',
    'OfficiallyVerified',
  ];
  const rows = (cases || []).map((c) => [
    c.id,
    c.isIllustrativeSample ? 'true' : 'false',
    c.title,
    c.stateCode,
    c.district,
    c.localityLabel,
    c.issueCategory,
    c.frequency,
    c.serviceVariation,
    c.observedDate,
    c.maskedReference,
    c.status,
    c.approxCoords ? c.approxCoords.lat : '',
    c.approxCoords ? c.approxCoords.lng : '',
    c.observationSummary,
    'false',
    'false',
  ]);
  return [headers, ...rows]
    .map((row) => row.map((cell) => escapeCsvCell(cell)).join(','))
    .join('\n');
}

/**
 * Accessible linear plain-text export suitable for screen readers and printing.
 */
export function exportCasesText(cases, { referenceDate = DEFAULT_REFERENCE_DATE } = {}) {
  const header = [
    'Public Drainage Outfall Pollution Complaint & Escalation Navigator',
    `Reference Date: ${referenceDate}`,
    'Notice: Local-only notes. NOT submitted to or verified by any government agency.',
    '',
  ];
  if (!cases || cases.length === 0) {
    return [...header, 'No local case entries saved.'].join('\n');
  }
  const body = cases.flatMap((c, idx) => [
    `${idx + 1}. ${c.title}${c.isIllustrativeSample ? ' [ILLUSTRATIVE SAMPLE]' : ''}`,
    `   Location: ${c.localityLabel} (${c.district || c.stateCode}, ${c.stateCode})`,
    `   Category: ${c.issueCategory} | Frequency: ${c.frequency}`,
    `   Observed: ${c.observedDate} | Status: ${c.status}`,
    `   Masked Reference: ${c.maskedReference || 'None'}`,
    `   Notes: ${c.observationSummary}`,
    '',
  ]);
  return [...header, ...body].join('\n');
}
