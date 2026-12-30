import {
  ALL_FRESHNESS_STATUSES,
  ALLOWED_OFFICIAL_HOSTS,
  ANOMALY_SCENARIOS,
  AUTHORITIES_MATRIX,
  CHECKLIST_GROUPS,
  DEFAULT_REFERENCE_DATE,
  FEATURE_TITLE,
  ISSUE_ID,
  JURISDICTION_PROFILES,
  PROCESS_STAGES,
  SOURCE_CATALOG,
  STALE_AFTER_DAYS,
} from './catalog.js';
import {
  detectSensitiveData,
  hasEmbeddedUrlCredentials,
  redactSensitiveText,
  safeOfficialHttpsUrl,
  safeShareableOfficialUrl,
  sanitizePublicRecord,
} from './privacy.js';

const MS_PER_DAY = 86_400_000;

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const timestamp = Date.parse(`${value}T00:00:00Z`);
  if (!Number.isFinite(timestamp)) return false;
  return new Date(timestamp).toISOString().slice(0, 10) === value;
}

export function getTodayIsoDate() {
  try {
    const now = new Date();
    const year = now.getUTCFullYear();
    const month = String(now.getUTCMonth() + 1).padStart(2, '0');
    const day = String(now.getUTCDate()).padStart(2, '0');
    const formatted = `${year}-${month}-${day}`;
    return isValidIsoDate(formatted) ? formatted : DEFAULT_REFERENCE_DATE;
  } catch {
    return DEFAULT_REFERENCE_DATE;
  }
}

export function evaluateSourceFreshness(source, today = DEFAULT_REFERENCE_DATE) {
  const issues = [];
  const declaredStatus = ALL_FRESHNESS_STATUSES.includes(source?.status)
    ? source.status
    : 'unverified';

  if (!source || typeof source !== 'object') {
    return {
      status: 'unverified',
      label: 'Unverified metadata',
      linkAllowed: false,
      safeUrl: null,
      shareableUrl: null,
      badgeTone: 'danger',
      ageDays: null,
      dateIntegrityIssues: ['Missing source record'],
      reason: 'Source record is missing or malformed.',
      fallbackNote: 'Verify directly on Ministry of Power (powermin.gov.in) or your State Electricity Regulatory Commission.',
    };
  }

  if (!isValidIsoDate(today)) {
    issues.push(`Invalid reference date: ${String(today)}`);
  }
  if (!isValidIsoDate(source.lastVerifiedDate)) {
    issues.push('Invalid or missing lastVerifiedDate');
  } else if (isValidIsoDate(today) && source.lastVerifiedDate > today) {
    issues.push('lastVerifiedDate is in the future');
  }

  for (const dateField of ['publishedDate', 'effectiveDate', 'expiresOn']) {
    const dateVal = source[dateField];
    if (dateVal !== null && dateVal !== undefined && !isValidIsoDate(dateVal)) {
      issues.push(`Invalid ${dateField}`);
    }
  }

  if (
    isValidIsoDate(source.publishedDate) &&
    isValidIsoDate(source.lastVerifiedDate) &&
    source.publishedDate > source.lastVerifiedDate
  ) {
    issues.push('publishedDate is later than lastVerifiedDate');
  }

  if (
    isValidIsoDate(source.publishedDate) &&
    isValidIsoDate(source.expiresOn) &&
    source.expiresOn < source.publishedDate
  ) {
    issues.push('expiresOn is earlier than publishedDate');
  }

  if (
    isValidIsoDate(source.effectiveDate) &&
    isValidIsoDate(source.expiresOn) &&
    source.expiresOn < source.effectiveDate
  ) {
    issues.push('expiresOn is earlier than effectiveDate');
  }

  if (
    source.reviewAfterDays !== undefined &&
    source.reviewAfterDays !== null &&
    (!Number.isInteger(source.reviewAfterDays) || source.reviewAfterDays <= 0)
  ) {
    issues.push('Invalid reviewAfterDays');
  }

  const safeUrl = source.url ? safeOfficialHttpsUrl(source.url, ALLOWED_OFFICIAL_HOSTS) : null;
  const shareableUrl = source.url
    ? safeShareableOfficialUrl(source.url, ALLOWED_OFFICIAL_HOSTS)
    : null;

  if (source.url && !safeUrl) {
    issues.push('URL is not an allowlisted HTTPS official domain');
  }

  const ageDays =
    isValidIsoDate(today) && isValidIsoDate(source.lastVerifiedDate) && source.lastVerifiedDate <= today
      ? Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${source.lastVerifiedDate}T00:00:00Z`)) / MS_PER_DAY)
      : null;

  const thresholdDays =
    Number.isInteger(source.reviewAfterDays) && source.reviewAfterDays > 0
      ? source.reviewAfterDays
      : STALE_AFTER_DAYS;

  const issueSuffix = issues.length > 0 ? ` Metadata check flagged: ${issues.join('; ')}.` : '';

  if (declaredStatus === 'unavailable') {
    return {
      status: 'unavailable',
      label: 'Unavailable',
      linkAllowed: false,
      safeUrl: null,
      shareableUrl: null,
      badgeTone: 'danger',
      ageDays,
      dateIntegrityIssues: issues,
      reason: `${source.note || 'Official portal link is currently unavailable or not monitored live.'}${issueSuffix}`,
      fallbackNote: 'Use your printed bill helpline, subdivision office counter receipt, or registered post.',
    };
  }

  const isExpiredByDate =
    issues.length === 0 &&
    isValidIsoDate(today) &&
    isValidIsoDate(source.expiresOn) &&
    source.expiresOn < today;

  if (declaredStatus === 'expired' || isExpiredByDate) {
    return {
      status: 'expired',
      label: 'Expired / Superseded',
      linkAllowed: false,
      safeUrl: null,
      shareableUrl: null,
      badgeTone: 'danger',
      ageDays,
      dateIntegrityIssues: issues,
      reason: `${
        source.expiredNote ||
        (isExpiredByDate
          ? `This notice or circular expired on ${source.expiresOn}.`
          : source.note || 'This notice or circular has been superseded.')
      }${issueSuffix}`,
      fallbackNote: 'Use the current active notification listed for this jurisdiction instead.',
    };
  }

  if (declaredStatus === 'conflicting') {
    return {
      status: 'conflicting',
      label: 'Conflicting / Verify status',
      linkAllowed: false,
      safeUrl,
      shareableUrl,
      badgeTone: 'warning',
      ageDays,
      dateIntegrityIssues: issues,
      reason: `${source.conflictNote || source.note || 'Conflicting or draft-versus-notified guidance detected.'}${issueSuffix}`,
      fallbackNote: 'Clickable action link is withheld pending verification. Check the official Gazette and your SERC Supply Code.',
    };
  }

  const isNotYetEffective =
    issues.length === 0 &&
    isValidIsoDate(today) &&
    isValidIsoDate(source.effectiveDate) &&
    source.effectiveDate > today;

  if (issues.length > 0 || isNotYetEffective || declaredStatus === 'unverified' || !safeUrl) {
    return {
      status: 'unverified',
      label: isNotYetEffective ? 'Not yet effective' : 'Unverified',
      linkAllowed: false,
      safeUrl: null,
      shareableUrl: null,
      badgeTone: 'warning',
      ageDays,
      dateIntegrityIssues: issues,
      reason:
        issues.length > 0
          ? `Metadata check flagged: ${issues.join('; ')}.`
          : isNotYetEffective
            ? `Effective date (${source.effectiveDate}) is after reference date ${today}. Confirm whether prior rules still apply.`
            : source.note || 'Official URL or verification record is incomplete.',
      fallbackNote: 'Confirm directly with your issuing licensee, SERC, or Ministry of Power.',
    };
  }

  if (declaredStatus === 'stale' || (ageDays !== null && ageDays > thresholdDays)) {
    return {
      status: 'stale',
      label: 'Stale — re-verify',
      linkAllowed: true,
      safeUrl,
      shareableUrl,
      badgeTone: 'warning',
      ageDays,
      dateIntegrityIssues: [],
      reason: `Last verified ${ageDays ?? thresholdDays + 1} day(s) ago (review window: ${thresholdDays} days). Confirm the page is still active before acting.`,
      fallbackNote: 'Cross-check against your latest bill header and SERC portal.',
    };
  }

  return {
    status: 'active',
    label: 'Active (verified)',
    linkAllowed: true,
    safeUrl,
    shareableUrl,
    badgeTone: 'ok',
    ageDays,
    dateIntegrityIssues: [],
    reason: `Verified within the ${thresholdDays}-day review window (${ageDays ?? 0} day(s) since last check).`,
    fallbackNote: null,
  };
}

export function validateSourceCatalog(sources = SOURCE_CATALOG, today = DEFAULT_REFERENCE_DATE) {
  const problems = [];
  const seenIds = new Set();

  for (const source of sources) {
    if (!source.id || typeof source.id !== 'string') {
      problems.push('Source entry is missing a string id');
      continue;
    }
    if (seenIds.has(source.id)) {
      problems.push(`Duplicate source id: ${source.id}`);
    }
    seenIds.add(source.id);

    for (const requiredKey of ['title', 'authority', 'tier', 'geography', 'ruleVersion', 'status']) {
      if (!source[requiredKey]) {
        problems.push(`${source.id}: missing ${requiredKey}`);
      }
    }

    if (!ALL_FRESHNESS_STATUSES.includes(source.status)) {
      problems.push(`${source.id}: unsupported status "${source.status}"`);
    }

    if (source.url && !safeOfficialHttpsUrl(source.url, ALLOWED_OFFICIAL_HOSTS)) {
      problems.push(`${source.id}: URL rejected by allowlist (${source.url})`);
    }

    if (!isValidIsoDate(source.lastVerifiedDate)) {
      problems.push(`${source.id}: invalid lastVerifiedDate (${String(source.lastVerifiedDate)})`);
    }

    for (const dateField of ['publishedDate', 'effectiveDate', 'expiresOn']) {
      if (source[dateField] !== null && source[dateField] !== undefined && !isValidIsoDate(source[dateField])) {
        problems.push(`${source.id}: invalid ${dateField} (${String(source[dateField])})`);
      }
    }

    if (
      isValidIsoDate(source.publishedDate) &&
      isValidIsoDate(source.lastVerifiedDate) &&
      source.publishedDate > source.lastVerifiedDate
    ) {
      problems.push(`${source.id}: publishedDate exceeds lastVerifiedDate`);
    }

    if (
      isValidIsoDate(source.publishedDate) &&
      isValidIsoDate(source.expiresOn) &&
      source.expiresOn < source.publishedDate
    ) {
      problems.push(`${source.id}: expiresOn precedes publishedDate`);
    }

    if (
      isValidIsoDate(source.effectiveDate) &&
      isValidIsoDate(source.expiresOn) &&
      source.expiresOn < source.effectiveDate
    ) {
      problems.push(`${source.id}: expiresOn precedes effectiveDate`);
    }

    if (
      source.reviewAfterDays !== undefined &&
      source.reviewAfterDays !== null &&
      (!Number.isInteger(source.reviewAfterDays) || source.reviewAfterDays <= 0)
    ) {
      problems.push(`${source.id}: invalid reviewAfterDays (${String(source.reviewAfterDays)})`);
    }

    if (isValidIsoDate(today) && isValidIsoDate(source.lastVerifiedDate) && source.lastVerifiedDate > today) {
      problems.push(`${source.id}: lastVerifiedDate is after reference date ${today}`);
    }
  }

  return problems;
}

export function getEvaluatedSources(sources = SOURCE_CATALOG, today = DEFAULT_REFERENCE_DATE) {
  return sources.map((source) => ({
    ...source,
    evaluation: evaluateSourceFreshness(source, today),
  }));
}

export function resolveJurisdictionRouting({
  profileId = 'other-unconfirmed',
  districtOrCircle = '',
  anomalyId = 'spike',
  today = DEFAULT_REFERENCE_DATE,
} = {}) {
  const profile =
    JURISDICTION_PROFILES.find((item) => item.id === profileId) ||
    JURISDICTION_PROFILES.find((item) => item.id === 'other-unconfirmed');

  const scenario =
    ANOMALY_SCENARIOS.find((item) => item.id === anomalyId) ||
    ANOMALY_SCENARIOS[0];

  const cleanDistrict = redactSensitiveText(districtOrCircle).trim();
  const sourceById = new Map(SOURCE_CATALOG.map((item) => [item.id, item]));
  const profileSources = profile.sourceIds
    .map((id) => sourceById.get(id))
    .filter(Boolean)
    .map((source) => ({
      ...source,
      evaluation: evaluateSourceFreshness(source, today),
    }));

  const warnings = [profile.localVariationWarning];
  if (profile.id === 'mh-msedcl' && !cleanDistrict) {
    warnings.push('No district or circle entered yet. For Maharashtra, confirm your district against MERC/EO/2026/0225 before choosing an Ombudsman bench.');
  }
  if (profile.id === 'other-unconfirmed') {
    warnings.push('Licensee not confirmed. No state-specific deadline, testing fee, or Ombudsman address is assumed.');
  }
  if (scenario.isExcludedFromCgrf) {
    warnings.push('Statutory exclusion alert: Section 126/135 penal or theft notices generally fall outside ordinary CGRF jurisdiction. Verify the exact notice section immediately.');
  }

  const effectiveStages = scenario.isExcludedFromCgrf
    ? PROCESS_STAGES.map((stage) =>
        stage.id === 'cgrf' || stage.id === 'ombudsman'
          ? {
              ...stage,
              statusMeaning:
                'Caution: Ordinary CGRF/Ombudsman routes generally exclude Section 126 (unauthorized use) and Section 135 (theft) assessments. Follow the written objection and appellate authority instructions stated on your statutory notice.',
            }
          : stage,
      )
    : PROCESS_STAGES;

  return {
    profile,
    scenario,
    districtOrCircle: cleanDistrict,
    authorities: AUTHORITIES_MATRIX,
    sources: profileSources,
    warnings,
    stages: effectiveStages,
    hasActiveFallbackOnly: profile.id === 'other-unconfirmed',
  };
}

function parseOptionalNumber(rawValue) {
  if (rawValue === '' || rawValue === null || rawValue === undefined) {
    return { provided: false, valid: true, value: null };
  }
  const normalized = String(rawValue).trim();
  if (!normalized) {
    return { provided: false, valid: true, value: null };
  }
  const num = Number(normalized);
  if (!Number.isFinite(num)) {
    return { provided: true, valid: false, value: null };
  }
  return { provided: true, valid: true, value: num };
}

export function analyzeBillingAnomaly(input = {}) {
  const currentUnits = parseOptionalNumber(input.currentUnits);
  const baselineAvgUnits = parseOptionalNumber(input.baselineAvgUnits);
  const billingDays = parseOptionalNumber(input.billingDays);
  const priorReading = parseOptionalNumber(input.priorReading);
  const currentReading = parseOptionalNumber(input.currentReading);
  const multiplier = parseOptionalNumber(input.multiplier);

  const errors = [];
  if (!currentUnits.valid || (currentUnits.provided && currentUnits.value < 0)) {
    errors.push('Current billed units must be a non-negative number.');
  }
  if (!baselineAvgUnits.valid || (baselineAvgUnits.provided && baselineAvgUnits.value < 0)) {
    errors.push('6-cycle average units must be a non-negative number.');
  }
  if (!billingDays.valid || (billingDays.provided && (billingDays.value <= 0 || billingDays.value > 366))) {
    errors.push('Billing cycle days must be between 1 and 366.');
  }
  if (!priorReading.valid || (priorReading.provided && priorReading.value < 0)) {
    errors.push('Previous meter reading must be a non-negative number.');
  }
  if (!currentReading.valid || (currentReading.provided && currentReading.value < 0)) {
    errors.push('Current meter reading must be a non-negative number.');
  }
  if (!multiplier.valid || (multiplier.provided && (multiplier.value <= 0 || multiplier.value > 10000))) {
    errors.push('Multiplying factor (MF) must be greater than 0 and at most 10,000.');
  }

  const disclaimer =
    'Arithmetic cross-check only — NOT a meter accuracy test, legal finding of overcharging, or guarantee of refund or stay.';

  if (errors.length > 0) {
    return {
      status: 'invalid',
      headline: 'Check numeric entries',
      errors,
      findings: [],
      ratio: null,
      expectedUnitsFromReadings: null,
      readingDifference: null,
      dailyAverage: null,
      caveats: [],
      disclaimer,
    };
  }

  const hasAnyNumeric =
    currentUnits.provided ||
    baselineAvgUnits.provided ||
    billingDays.provided ||
    priorReading.provided ||
    currentReading.provided;

  const hasFlags = Boolean(
    input.hasReplacement || input.isEstimated || input.hasSolarNetMeter || input.isPrepaid,
  );

  if (!hasAnyNumeric && !hasFlags) {
    return {
      status: 'empty',
      headline: 'No bill figures entered yet',
      errors: [],
      findings: [],
      ratio: null,
      expectedUnitsFromReadings: null,
      readingDifference: null,
      dailyAverage: null,
      caveats: [],
      disclaimer,
    };
  }

  const findings = [];
  const caveats = [];
  let status = 'ok';
  let headline = 'Entered figures reviewed — no major arithmetic anomaly detected';
  let ratio = null;
  let expectedUnitsFromReadings = null;
  let readingDifference = null;
  let dailyAverage = null;

  const effectiveMultiplier = multiplier.provided ? multiplier.value : 1;

  if (currentUnits.provided && billingDays.provided) {
    dailyAverage = Number((currentUnits.value / billingDays.value).toFixed(2));
    findings.push(`Implied daily consumption: ${dailyAverage} units/day across ${billingDays.value} day(s).`);
  }

  if (priorReading.provided && currentReading.provided) {
    if (currentReading.value < priorReading.value) {
      status = 'rollover-or-replacement';
      headline = 'Current reading is lower than previous reading (possible rollover or meter swap)';
      findings.push(
        `Current reading (${currentReading.value}) is below previous reading (${priorReading.value}). Do not calculate a negative bill — check for a meter replacement memo or display rollover.`,
      );
      caveats.push(
        'Reading dropped below the previous reading: confirm the old-meter final reading memo and new smart-meter opening reading before citing any spike or drop ratio.',
      );
    } else {
      expectedUnitsFromReadings = Number(
        ((currentReading.value - priorReading.value) * effectiveMultiplier).toFixed(2),
      );
      findings.push(
        `Units from readings ((${currentReading.value} - ${priorReading.value}) × MF ${effectiveMultiplier}): ${expectedUnitsFromReadings} units.`,
      );
      if (currentUnits.provided) {
        readingDifference = Number((currentUnits.value - expectedUnitsFromReadings).toFixed(2));
        const tolerance = Math.max(1, expectedUnitsFromReadings * 0.01);
        if (Math.abs(readingDifference) > tolerance) {
          status = 'reading-mismatch';
          headline = 'Billed units differ from reading delta × multiplier';
          findings.push(
            `Difference of ${readingDifference > 0 ? '+' : ''}${readingDifference} units between billed units (${currentUnits.value}) and reading delta (${expectedUnitsFromReadings}). Ask the utility to explain catch-up units, estimates, or CT/MF adjustments.`,
          );
        }
      }
    }
  } else if (priorReading.provided !== currentReading.provided) {
    findings.push(
      'Enter both previous and current meter readings to verify the reading delta × multiplying factor.',
    );
  }

  if (currentUnits.provided && baselineAvgUnits.provided) {
    if (baselineAvgUnits.value === 0) {
      if (status === 'ok') {
        status = 'insufficient-baseline';
        headline = 'Baseline average is 0 — ratio comparison unavailable';
      }
      findings.push(
        'Cannot compute a ratio against a 0-unit 6-cycle average (for example, a newly occupied or previously locked premises). Document prior occupancy before citing a spike ratio.',
      );
    } else {
      ratio = Number((currentUnits.value / baselineAvgUnits.value).toFixed(2));
      findings.push(
        `Comparison vs 6-cycle average: ${ratio}× (${currentUnits.value} vs ${baselineAvgUnits.value} units).`,
      );
      if (ratio > 5) {
        status = 'flagged-high';
        headline = `High spike flagged (${ratio}× the 6-cycle average)`;
        caveats.push(
          'Proposed Ministry of Power draft amendments mention an automatic 30-day review when consumption exceeds 5× (or drops below 1/5th of) the prior 6-cycle average — CONFIRM whether this exact threshold is notified and adopted by your State Electricity Regulatory Commission (SERC) before citing it.',
        );
      } else if (ratio === 0) {
        status = 'flagged-low';
        headline = 'Zero billed units flagged (0× the 6-cycle average)';
        caveats.push(
          'Zero billed units against a positive 6-cycle average may reflect vacancy or disconnection, OR a stuck/non-communicating smart meter that can trigger a later catch-up bill. Verify the physical display promptly.',
        );
      } else if (ratio > 0 && ratio < 0.2) {
        status = 'flagged-low';
        headline = `Unusually low consumption flagged (${ratio}× the 6-cycle average)`;
        caveats.push(
          'A sharp drop below 1/5th (0.2×) of the 6-cycle average can indicate a stuck/non-communicating meter, leading to a later catch-up bill. Report promptly and verify the actual display.',
        );
      } else if (ratio >= 2 && status === 'ok') {
        findings.push(
          `Consumption is ${ratio}× your 6-cycle average — still below the 5× proposed auto-flag threshold, but worth checking seasonal appliances, billing days, or prior estimated bills.`,
        );
      } else if (ratio <= 0.5 && status === 'ok') {
        findings.push(
          `Consumption is ${ratio}× your 6-cycle average — check whether fewer billing days, vacancy, or a missed smart-meter read explain the drop.`,
        );
      }
    }
  } else if (currentUnits.provided && !baselineAvgUnits.provided && status === 'ok') {
    status = 'insufficient-baseline';
    headline = 'Add 6-cycle average units for a baseline ratio comparison';
  }

  if (input.hasReplacement) {
    caveats.push('Meter replacement checked: attach the old meter final-reading memo and new meter opening reading; verify no days were double-billed.');
  }
  if (input.isEstimated) {
    caveats.push('Estimated/provisional bill checked: request bill revision using a date-stamped actual meter reading.');
  }
  if (input.hasSolarNetMeter) {
    caveats.push('Solar net-metering checked: record both Import and Export registers and confirm net/gross metering status on the bill.');
  }
  if (input.isPrepaid) {
    caveats.push('Smart prepaid meter checked: compare daily kWh deltas against daily deductions, fixed charges, and arrears amortization.');
  }

  return {
    status,
    headline,
    errors: [],
    findings,
    ratio,
    expectedUnitsFromReadings,
    readingDifference,
    dailyAverage,
    caveats,
    disclaimer,
  };
}

export function validateDisputeInputs(values = {}) {
  const missing = [];
  if (!String(values.profileId || '').trim()) {
    missing.push('Jurisdiction / distribution licensee');
  }
  if (!String(values.stage || '').trim()) {
    missing.push('Current process stage');
  }

  const sensitivityCheck = detectSensitiveData(
    [values.districtOrCircle, values.referenceId, values.summaryNotes].filter(Boolean).join('\n'),
  );

  return {
    isValid: missing.length === 0,
    missing,
    sensitivityWarning: sensitivityCheck,
  };
}

export function buildDisputePacket({
  values = {},
  checkedItems = {},
  anomalyResult = null,
  routing = null,
  today = DEFAULT_REFERENCE_DATE,
} = {}) {
  const resolved =
    routing ||
    resolveJurisdictionRouting({
      profileId: values.profileId,
      districtOrCircle: values.districtOrCircle,
      anomalyId: values.anomalyId,
      today,
    });

  const totalCount = CHECKLIST_GROUPS.reduce((sum, group) => sum + group.items.length, 0);
  const completedCount = CHECKLIST_GROUPS.reduce(
    (sum, group) =>
      sum +
      group.items.filter((_, index) => Boolean(checkedItems[`${group.heading}:${index}`])).length,
    0,
  );

  const sensitivityCheck = detectSensitiveData(
    [values.districtOrCircle, values.stage, values.referenceId, values.summaryNotes]
      .filter(Boolean)
      .join('\n'),
  );

  const safeDistrict = redactSensitiveText(values.districtOrCircle || '').trim() || 'Not provided';
  const safeStage = redactSensitiveText(values.stage || '').trim() || 'Not provided';
  const safeReference = redactSensitiveText(values.referenceId || '').trim() || 'Not provided';
  const safeSummary = redactSensitiveText(values.summaryNotes || '').trim() || 'Not provided';

  const privateLines = [
    FEATURE_TITLE.toUpperCase(),
    `Issue: #${ISSUE_ID} | Session-only personal preparation record (not submitted anywhere)`,
    `Generated on reference date: ${today}`,
    '',
    ...(sensitivityCheck.hasSensitiveData
      ? [
          `PRIVACY REDACTION NOTICE: Sensitive pattern(s) masked automatically (${sensitivityCheck.labels.join(', ')}).`,
          '',
        ]
      : []),
    'JURISDICTION & SCENARIO',
    `- Licensee / Profile: ${resolved.profile.label}`,
    `- Local Body / Type: ${resolved.profile.localBodyType}`,
    `- District / Circle / Ward (general): ${safeDistrict}`,
    `- Scenario / Decision Point: ${resolved.scenario.label}`,
    `- Current Process Stage: ${safeStage}`,
    `- Optional Complaint Reference (kept private): ${safeReference}`,
    '',
    'NON-SENSITIVE FACTUAL SUMMARY',
    safeSummary,
    '',
  ];

  if (anomalyResult && anomalyResult.status !== 'empty') {
    privateLines.push('ARITHMETIC ANOMALY CROSS-CHECK (NOT A METER TEST)');
    privateLines.push(`- Status: ${anomalyResult.headline}`);
    if (anomalyResult.status === 'invalid' && Array.isArray(anomalyResult.errors)) {
      anomalyResult.errors.forEach((line) => privateLines.push(`- Input error: ${line}`));
    }
    anomalyResult.findings.forEach((line) => privateLines.push(`- ${line}`));
    anomalyResult.caveats.forEach((line) => privateLines.push(`- Caveat: ${line}`));
    privateLines.push('');
  }

  privateLines.push('AUTHORITY & ESCALATION MATRIX');
  resolved.authorities.forEach((entry) =>
    privateLines.push(`- [${entry.level}] ${entry.body}: ${entry.role}`),
  );
  privateLines.push('');

  privateLines.push(`CHECKLIST PROGRESS (${completedCount}/${totalCount})`);
  CHECKLIST_GROUPS.forEach((group) => {
    privateLines.push(`[${group.heading}]`);
    group.items.forEach((text, index) => {
      const key = `${group.heading}:${index}`;
      privateLines.push(`${checkedItems[key] ? '- [x] ' : '- [ ] '}${text}`);
    });
  });

  privateLines.push('', 'OFFICIAL SOURCES & FRESHNESS');
  resolved.sources.forEach((source) => {
    const linkPart = source.evaluation.linkAllowed && source.evaluation.shareableUrl
      ? source.evaluation.shareableUrl
      : 'link withheld pending verification';
    const publishedPart = source.publishedDate || 'Not published';
    privateLines.push(
      `- [${source.evaluation.status}] ${source.title} | Authority: ${source.authority} | Geo: ${source.geography} | Version: ${source.ruleVersion} | Published: ${publishedPart} | Verified: ${source.lastVerifiedDate} | ${linkPart}`,
    );
  });

  privateLines.push(
    '',
    'IMPORTANT BOUNDARIES',
    'Civic Help Setu is an information and navigation aid, not a government service, legal determination, meter test, emergency dispatch system, or guarantee of outcome.',
    'Do not include passwords, OTPs, Aadhaar, PAN, passport numbers, bank account numbers, UPI IDs, or sensitive account credentials.',
  );

  // Public-view safeguard: strip private reference ID, notes, and raw bill figures completely.
  const publicSafeRecord = sanitizePublicRecord({
    issue: ISSUE_ID,
    licenseeProfile: resolved.profile.label,
    localBodyType: resolved.profile.localBodyType,
    generalArea: values.districtOrCircle || 'Unspecified',
    scenario: resolved.scenario.label,
    stage: values.stage || 'Initial check',
    checklistProgress: `${completedCount}/${totalCount}`,
    anomalyCategory: anomalyResult ? anomalyResult.status : 'empty',
    // Intentionally excluded by PUBLIC_VIEW_FORBIDDEN_FIELDS:
    referenceId: values.referenceId,
    privateNotes: values.summaryNotes,
    meterReadings: 'omitted-from-public-view',
    billAmounts: 'omitted-from-public-view',
  });

  const publicPreviewText = [
    'PUBLIC-VIEW SAFEGUARD PREVIEW (PRIVATE FIELDS REMOVED)',
    `Jurisdiction: ${publicSafeRecord.licenseeProfile} (${publicSafeRecord.localBodyType})`,
    `General area: ${publicSafeRecord.generalArea || 'Unspecified'}`,
    `Scenario: ${publicSafeRecord.scenario}`,
    `Stage: ${publicSafeRecord.stage}`,
    `Checklist completion: ${publicSafeRecord.checklistProgress}`,
    `Anomaly check status: ${publicSafeRecord.anomalyCategory}`,
    'Omitted from public views: complaint references, personal notes, raw meter readings, bill amounts, consumer/account IDs, phone, email, OTP, Aadhaar, PAN, and bank/UPI data.',
  ].join('\n');

  return {
    privatePacketText: privateLines.join('\n'),
    publicPreviewText,
    publicSafeRecord,
    sensitiveWarnings: sensitivityCheck,
    completedCount,
    totalCount,
  };
}

export function buildCorrectionReportDraft({
  sourceId = '',
  sourceTitle = '',
  sourceUrl = '',
  sourceVersion = '',
  lastVerifiedDate = '',
  sourceStatus = '',
  geography = '',
  issueType = 'Outdated or broken official link',
  description = '',
} = {}) {
  const rawUrl = String(sourceUrl || '').trim();
  const safeUrl = rawUrl ? safeShareableOfficialUrl(rawUrl, ALLOWED_OFFICIAL_HOSTS) : null;
  const urlHasCredentials = hasEmbeddedUrlCredentials(rawUrl);
  const urlSensitivity = detectSensitiveData(rawUrl);
  const urlWithheldReason =
    rawUrl && !safeUrl
      ? 'Entered URL was withheld because it is not a credential-free HTTPS URL on an allowlisted official host.'
      : null;

  const combinedRaw = [
    sourceId,
    sourceTitle,
    sourceUrl,
    sourceVersion,
    lastVerifiedDate,
    sourceStatus,
    geography,
    issueType,
    description,
  ]
    .filter(Boolean)
    .join('\n');
  const sensitive = detectSensitiveData(combinedRaw);
  const redactedLabels = [...sensitive.labels];
  if (urlHasCredentials && !redactedLabels.includes('Embedded URL credentials')) {
    redactedLabels.push('Embedded URL credentials');
  }
  const hasRedaction = sensitive.hasSensitiveData || urlHasCredentials || urlSensitivity.hasSensitiveData;

  const safeIssueType = redactSensitiveText(issueType).trim() || 'Outdated or broken official link';
  const safeGeography = redactSensitiveText(geography).trim() || 'Not specified';
  const safeVersion = redactSensitiveText(sourceVersion).trim() || 'Not specified';
  const safeVerified = redactSensitiveText(lastVerifiedDate).trim() || 'Not specified';
  const safeStatus = redactSensitiveText(sourceStatus).trim() || 'Not specified';
  const safeDescription =
    redactSensitiveText(description).trim() ||
    'Describe the discrepancy here (non-sensitive details only).';
  const safeTitle = redactSensitiveText(sourceTitle).trim() || 'Unspecified source';
  const safeId = redactSensitiveText(sourceId).trim() || 'unspecified';

  const draftText = [
    `Source Correction Request — Issue #${ISSUE_ID}`,
    `Issue type: ${safeIssueType}`,
    `Source ID: ${safeId}`,
    `Source title: ${safeTitle}`,
    `Public official URL: ${safeUrl || 'Withheld / non-allowlisted / not provided'}`,
    `Applicable geography: ${safeGeography}`,
    `Rule / notice version: ${safeVersion}`,
    `Last verified date: ${safeVerified}`,
    `Current source status: ${safeStatus}`,
    '',
    'Details:',
    safeDescription,
    '',
    'Privacy confirmation: Do not attach electricity bills, consumer numbers, meter serials, complaint receipts, Aadhaar, PAN, phone numbers, emails, OTPs, or private addresses.',
  ].join('\n');

  return {
    draftText,
    redacted: hasRedaction,
    redactedLabels,
    safeUrl,
    urlWithheldReason,
  };
}

export function getOfflineFallbackSummary(routing) {
  if (!routing) {
    return 'Offline mode: verify your printed electricity bill header, helpline (commonly 1912 in several states — verify on bill), and save paper copies of meter photos and receipts.';
  }
  return `Offline mode for ${routing.profile.label}: saved in-session guidance remains readable. Helpline reference: ${routing.profile.helpline}. Do not retry online portals until connectivity returns; keep physical copies of bills, date-stamped meter photos, and inspection memos.`;
}
