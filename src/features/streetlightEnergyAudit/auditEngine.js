/**
 * @file auditEngine.js
 * @description Pure domain engine for the Streetlight Energy Audit and Repair Contract
 * Disclosure Explorer (#6230): date-boundary freshness checks, contract phase status,
 * duplicate street disambiguation, overlapping contractor detection, strict estimated-vs-measured
 * separation, aggregate complaint source gating, ward-to-department routing, comparison view,
 * accessible map alternative, printable ward summary, and privacy-safe report draft validation.
 */

import { CATALOG_REFERENCE_DATE, LOCAL_BODIES, SCHEMA_VERSION } from './catalog.js';
import { isOfficialSourceUrl, redactPublicReportText, scanPublicReportText } from './privacy.js';

const MS_PER_DAY = 86_400_000;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function getTodayIso() {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Strictly validates a calendar YYYY-MM-DD date string (rejects 2026-02-30, 2026-13-01, etc.).
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const parsed = Date.parse(`${value}T00:00:00Z`);
  if (!Number.isFinite(parsed)) return false;
  return new Date(parsed).toISOString().slice(0, 10) === value;
}

/**
 * Signed whole-day difference (toDate - fromDate). Returns null for invalid dates.
 */
export function daysBetween(fromDate, toDate) {
  if (!isValidIsoDate(fromDate) || !isValidIsoDate(toDate)) return null;
  const fromMs = Date.parse(`${fromDate}T00:00:00Z`);
  const toMs = Date.parse(`${toDate}T00:00:00Z`);
  return Math.round((toMs - fromMs) / MS_PER_DAY);
}

/**
 * Evaluates disclosure freshness against strict date boundaries.
 * - age < 0  => invalid_future
 * - age >= staleAfterDays => stale
 * - age >= staleAfterDays - 14 => due_soon
 * - else => current
 */
export function evaluateFreshness(
  lastVerifiedDate,
  staleAfterDays = 60,
  referenceDate = CATALOG_REFERENCE_DATE,
) {
  if (!lastVerifiedDate || !isValidIsoDate(lastVerifiedDate)) {
    return {
      status: 'unverified',
      label: 'Verification date unavailable',
      ageDays: null,
      isStale: true,
    };
  }
  if (!isValidIsoDate(referenceDate)) {
    return {
      status: 'unverified',
      label: 'Reference date invalid',
      ageDays: null,
      isStale: true,
    };
  }

  const threshold = Number.isInteger(staleAfterDays) && staleAfterDays > 0 ? staleAfterDays : 60;
  const ageDays = daysBetween(lastVerifiedDate, referenceDate);

  if (ageDays < 0) {
    return {
      status: 'invalid_future',
      label: 'Verification date is in the future — check source',
      ageDays,
      isStale: true,
    };
  }
  if (ageDays >= threshold) {
    return {
      status: 'stale',
      label: `Stale (${ageDays} days since last check · threshold ${threshold} days)`,
      ageDays,
      isStale: true,
    };
  }
  if (threshold > 14 && ageDays >= threshold - 14) {
    return {
      status: 'due_soon',
      label: `Review due soon (${threshold - ageDays} days remaining)`,
      ageDays,
      isStale: false,
    };
  }
  return {
    status: 'current',
    label: `Checked ${ageDays} days ago`,
    ageDays,
    isStale: false,
  };
}

/**
 * Evaluates a repair contract period on inclusive start/end date boundaries.
 */
export function evaluateContractPeriod(contract, referenceDate = CATALOG_REFERENCE_DATE) {
  if (!contract || (!contract.startDate && !contract.endDate)) {
    return { status: 'unknown', label: 'Contract period not disclosed', daysRemaining: null };
  }
  const { startDate, endDate } = contract;
  if (!isValidIsoDate(referenceDate)) {
    return { status: 'unknown', label: 'Reference date invalid', daysRemaining: null };
  }
  if (startDate && !isValidIsoDate(startDate)) {
    return { status: 'unknown', label: 'Invalid contract start date', daysRemaining: null };
  }
  if (endDate && !isValidIsoDate(endDate)) {
    return { status: 'unknown', label: 'Invalid contract end date', daysRemaining: null };
  }
  if (startDate && endDate && daysBetween(startDate, endDate) < 0) {
    return { status: 'invalid', label: 'Contract end date precedes start date', daysRemaining: null };
  }

  if (startDate && daysBetween(referenceDate, startDate) > 0) {
    const startsIn = daysBetween(referenceDate, startDate);
    return {
      status: 'upcoming',
      label: `Upcoming (starts in ${startsIn} days on ${startDate})`,
      daysRemaining: null,
    };
  }
  if (endDate) {
    const daysRemaining = daysBetween(referenceDate, endDate);
    if (daysRemaining < 0) {
      return {
        status: 'expired',
        label: `Expired (${Math.abs(daysRemaining)} days past ${endDate})`,
        daysRemaining,
      };
    }
    if (daysRemaining <= 30) {
      return {
        status: 'expiring_soon',
        label:
          daysRemaining === 0
            ? `Ends today (${endDate})`
            : `Expiring soon (${daysRemaining} days left until ${endDate})`,
        daysRemaining,
      };
    }
    return {
      status: 'active',
      label: `Active (${daysRemaining} days left until ${endDate})`,
      daysRemaining,
    };
  }
  return { status: 'active', label: `Active since ${startDate} (end date unavailable)`, daysRemaining: null };
}

/**
 * Validates and normalizes a project disclosure record. Rejects records missing core identifiers.
 */
export function normalizeProjectRecord(raw) {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Project record must be an object.');
  }
  const required = ['id', 'title', 'localBodyId', 'wardId', 'streetName', 'streetSegmentId'];
  for (const field of required) {
    if (typeof raw[field] !== 'string' || !raw[field].trim()) {
      throw new Error(`Project record missing required field "${field}".`);
    }
  }

  const localBody = LOCAL_BODIES.find((lb) => lb.id === raw.localBodyId);
  if (!localBody) {
    throw new Error(`Unknown localBodyId "${raw.localBodyId}" on record "${raw.id}".`);
  }

  const sourceCheck = raw.officialSourceUrl
    ? isOfficialSourceUrl(raw.officialSourceUrl, raw.localBodyId)
    : { valid: false, reason: 'Official source URL missing.' };

  return {
    ...raw,
    schemaVersion: raw.schemaVersion || SCHEMA_VERSION,
    jurisdiction: raw.jurisdiction || localBody.jurisdiction,
    dataOrigin: raw.dataOrigin === 'official_source_reference' ? 'official_source_reference' : 'demonstration',
    recordStatus: ['active', 'amended', 'superseded', 'retracted'].includes(raw.recordStatus)
      ? raw.recordStatus
      : 'active',
    officialSourceValid: sourceCheck.valid,
    officialSourceReason: sourceCheck.reason,
    uniqueStreetKey: buildUniqueStreetKey(raw),
    disambiguatedStreetLabel: `${raw.streetName} — ${raw.wardName || raw.wardId} (${localBody.shortName} · ${raw.streetSegmentId})`,
    lampTechnology: raw.lampTechnology || 'Not Disclosed',
    attachmentStatus: ['linked', 'missing', 'pending_verification'].includes(raw.attachmentStatus)
      ? raw.attachmentStatus
      : 'missing',
    auditPeriods: Array.isArray(raw.auditPeriods) ? raw.auditPeriods : [],
  };
}

/**
 * Validates and normalizes an entire disclosure array, rejecting duplicate IDs.
 */
export function indexProjectRecords(records) {
  if (!Array.isArray(records)) return [];
  const seen = new Set();
  const indexed = [];
  for (const raw of records) {
    const normalized = normalizeProjectRecord(raw);
    if (seen.has(normalized.id)) {
      throw new Error(`Duplicate project record ID "${normalized.id}".`);
    }
    seen.add(normalized.id);
    indexed.push(normalized);
  }
  return indexed;
}

export function buildUniqueStreetKey(record) {
  const streetSlug = String(record.streetName || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');
  return `${record.localBodyId}::${record.wardId}::${streetSlug}::${record.streetSegmentId}`;
}

/**
 * Finds street names that appear across multiple wards, segments, or local bodies.
 * @returns {Map<string, Array<{id: string, label: string, localBodyId: string, wardId: string, streetSegmentId: string}>>}
 */
export function findDuplicateStreetNames(records) {
  const byName = new Map();
  for (const record of records) {
    const key = String(record.streetName || '').trim().toLowerCase();
    if (!key) continue;
    const list = byName.get(key) || [];
    list.push({
      id: record.id,
      streetName: record.streetName,
      label: record.disambiguatedStreetLabel || `${record.streetName} — ${record.wardId}`,
      localBodyId: record.localBodyId,
      wardId: record.wardId,
      streetSegmentId: record.streetSegmentId,
    });
    byName.set(key, list);
  }
  const duplicates = new Map();
  for (const [key, list] of byName.entries()) {
    const distinctKeys = new Set(list.map((i) => `${i.localBodyId}::${i.wardId}::${i.streetSegmentId}`));
    if (distinctKeys.size > 1) {
      duplicates.set(key, list);
    }
  }
  return duplicates;
}

/**
 * Detects overlapping contractor jurisdictions where two non-superseded/non-retracted
 * contracts cover the same localBodyId + wardId + streetSegmentId (or overlapGroupId)
 * with intersecting contract date ranges.
 */
export function detectOverlappingContracts(records, referenceDate = CATALOG_REFERENCE_DATE) {
  const eligible = records.filter(
    (r) =>
      r &&
      r.contract &&
      r.contract.contractId &&
      !['superseded', 'retracted'].includes(r.recordStatus),
  );

  const overlaps = [];
  for (let i = 0; i < eligible.length; i += 1) {
    for (let j = i + 1; j < eligible.length; j += 1) {
      const a = eligible[i];
      const b = eligible[j];
      const sameLocation =
        a.localBodyId === b.localBodyId &&
        a.wardId === b.wardId &&
        (a.streetSegmentId === b.streetSegmentId ||
          (a.contract.overlapGroupId && a.contract.overlapGroupId === b.contract.overlapGroupId));
      if (!sameLocation) continue;

      if (a.contract.contractId === b.contract.contractId) continue;

      const aStart = a.contract.startDate;
      const aEnd = a.contract.endDate;
      const bStart = b.contract.startDate;
      const bEnd = b.contract.endDate;

      if (!isValidIsoDate(aStart) || !isValidIsoDate(aEnd) || !isValidIsoDate(bStart) || !isValidIsoDate(bEnd)) {
        continue;
      }

      const overlapStart = aStart > bStart ? aStart : bStart;
      const overlapEnd = aEnd < bEnd ? aEnd : bEnd;
      if (daysBetween(overlapStart, overlapEnd) >= 0) {
        const activeToday =
          isValidIsoDate(referenceDate) &&
          daysBetween(overlapStart, referenceDate) >= 0 &&
          daysBetween(referenceDate, overlapEnd) >= 0;
        overlaps.push({
          key: [a.id, b.id].sort().join('::'),
          localBodyId: a.localBodyId,
          wardId: a.wardId,
          streetName: a.streetName,
          streetSegmentId: a.streetSegmentId,
          overlapStart,
          overlapEnd,
          activeToday,
          contracts: [
            { recordId: a.id, contractId: a.contract.contractId, contractorLabel: a.contract.contractorLabel, phaseLabel: a.contract.phaseLabel },
            { recordId: b.id, contractId: b.contract.contractId, contractorLabel: b.contract.contractorLabel, phaseLabel: b.contract.phaseLabel },
          ],
        });
      }
    }
  }
  return overlaps;
}

/**
 * Filter project disclosures by local body, ward, lamp technology, freshness/attention state,
 * inclusion of superseded/retracted records, and free-text query.
 */
export function filterProjects(records, filters = {}, referenceDate = CATALOG_REFERENCE_DATE) {
  const {
    localBodyId = '',
    wardId = '',
    lampTechnology = '',
    statusFilter = 'all',
    search = '',
    includeSuperseded = true,
  } = filters;

  const overlaps = detectOverlappingContracts(records, referenceDate);
  const overlappingRecordIds = new Set(overlaps.flatMap((o) => o.contracts.map((c) => c.recordId)));
  const terms = String(search || '')
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  return records.filter((record) => {
    if (!includeSuperseded && ['superseded', 'retracted'].includes(record.recordStatus)) {
      return false;
    }
    if (localBodyId && record.localBodyId !== localBodyId) return false;
    if (wardId && record.wardId !== wardId) return false;
    if (lampTechnology && record.lampTechnology !== lampTechnology) return false;

    const freshness = evaluateFreshness(record.lastVerifiedDate, record.staleAfterDays, referenceDate);
    if (statusFilter === 'stale' && !freshness.isStale) return false;
    if (statusFilter === 'missing_attachment' && record.attachmentStatus !== 'missing') return false;
    if (statusFilter === 'overlapping' && !overlappingRecordIds.has(record.id)) return false;
    if (statusFilter === 'amended' && !['amended', 'superseded'].includes(record.recordStatus)) return false;

    if (terms.length > 0) {
      const haystack = [
        record.id,
        record.title,
        record.jurisdiction,
        record.wardId,
        record.wardName,
        record.streetName,
        record.streetSegmentId,
        record.landmark,
        record.lampTechnology,
        record.contract?.contractId,
        record.contract?.contractorLabel,
      ]
        .join(' ')
        .toLowerCase();
      if (!terms.every((t) => haystack.includes(t))) return false;
    }

    return true;
  });
}

/**
 * Strictly separates estimated savings from measured consumption.
 * Never merges, adds, or converts mismatched energy units.
 */
export function buildEnergySeparationSummary(record) {
  const est = record?.estimatedSavings || {};
  const meas = record?.measuredConsumption || {};

  const hasEstimated = typeof est.value === 'number' && Number.isFinite(est.value);
  const hasMeasured = typeof meas.value === 'number' && Number.isFinite(meas.value);

  return {
    estimatedSavings: {
      available: hasEstimated,
      value: hasEstimated ? est.value : null,
      unit: est.unit || 'not specified',
      label: hasEstimated ? `${est.value.toLocaleString('en-IN')} ${est.unit || ''}`.trim() : 'Not published',
      basis: est.basis || 'No estimation basis disclosed',
      methodology: est.methodology || 'Not disclosed',
      classification: 'ESTIMATED (Modeled / Projected)',
    },
    measuredConsumption: {
      available: hasMeasured,
      value: hasMeasured ? meas.value : null,
      unit: meas.unit || 'not specified',
      label: hasMeasured ? `${meas.value.toLocaleString('en-IN')} ${meas.unit || ''}`.trim() : 'Not published',
      meteringBasis: meas.meteringBasis || 'No metering source disclosed',
      billingSource: meas.billingSource || 'Unavailable',
      classification: 'MEASURED (Metered / Billed)',
    },
    unitWarning:
      hasEstimated && hasMeasured && est.unit && meas.unit && est.unit !== meas.unit
        ? `Units differ (${est.unit} vs ${meas.unit}). Do not subtract or compare raw numbers directly.`
        : null,
  };
}

/**
 * Gated aggregate complaint status resolver.
 * Returns counts ONLY when backed by an official, HTTPS allowlisted, freshly verified public source.
 */
export function resolveAggregateComplaintStatus(record, referenceDate = CATALOG_REFERENCE_DATE) {
  const agg = record?.aggregateComplaints;
  if (!agg || agg.hasOfficialPublicSource !== true) {
    return {
      available: false,
      reason:
        agg?.note ||
        'Aggregate complaint status is hidden because no official public source supports it.',
    };
  }

  const urlCheck = isOfficialSourceUrl(agg.officialSourceUrl, record.localBodyId);
  if (!urlCheck.valid) {
    return {
      available: false,
      reason: `Aggregate complaint source rejected: ${urlCheck.reason}`,
    };
  }

  const freshness = evaluateFreshness(agg.lastVerifiedDate, 30, referenceDate);
  if (freshness.isStale) {
    return {
      available: false,
      reason: `Aggregate complaint source is not current (${freshness.label}). Verify directly with the authority.`,
    };
  }

  const validCounts =
    Number.isInteger(agg.totalReceived) &&
    agg.totalReceived >= 0 &&
    Number.isInteger(agg.totalResolved) &&
    agg.totalResolved >= 0 &&
    Number.isInteger(agg.totalPending) &&
    agg.totalPending >= 0;

  if (!validCounts) {
    return {
      available: false,
      reason: 'Aggregate complaint figures are incomplete or malformed.',
    };
  }

  return {
    available: true,
    officialSourceUrl: agg.officialSourceUrl,
    lastVerifiedDate: agg.lastVerifiedDate,
    reportingPeriod: agg.reportingPeriod || 'Period not specified',
    totalReceived: agg.totalReceived,
    totalResolved: agg.totalResolved,
    totalPending: agg.totalPending,
    note: agg.note || 'Official public aggregate figures.',
  };
}

/**
 * Resolves verified ward and department routing for a public dark-stretch report.
 * Refuses automatic routing when ward mapping is unverified or contractors overlap.
 */
export function resolveDepartmentRoute(record, allRecords = [], referenceDate = CATALOG_REFERENCE_DATE) {
  if (!record) {
    return {
      status: 'unavailable',
      canAutoRoute: false,
      message: 'No matching ward corridor selected. Confirm the lighting authority directly.',
    };
  }

  if (['superseded', 'retracted'].includes(record.recordStatus)) {
    return {
      status: 'superseded',
      canAutoRoute: false,
      message: `This record is ${record.recordStatus}. Switch to active record "${record.supersededById || 'latest version'}" before routing.`,
      replacementId: record.supersededById || null,
    };
  }

  const overlaps = detectOverlappingContracts(allRecords, referenceDate).filter((o) =>
    o.contracts.some((c) => c.recordId === record.id),
  );
  if (overlaps.length > 0) {
    return {
      status: 'ambiguous_overlap',
      canAutoRoute: false,
      departmentName: record.departmentRoute?.departmentName || 'Ward Electrical Office',
      officialChannelUrl: record.departmentRoute?.officialChannelUrl || null,
      helpline: record.departmentRoute?.helpline || null,
      overlaps,
      message:
        'Multiple active contracts overlap this street segment. Confirm pole/junction ownership with the municipal ward office before escalating to a contractor.',
    };
  }

  if (!record.departmentRoute?.verifiedMapping) {
    return {
      status: 'unverified_mapping',
      canAutoRoute: false,
      departmentName: record.departmentRoute?.departmentName || 'Unverified ward mapping',
      officialChannelUrl: record.departmentRoute?.officialChannelUrl || null,
      helpline: record.departmentRoute?.helpline || null,
      message:
        record.departmentRoute?.mappingNote ||
        'Ward-to-department mapping is unverified. Do not assume routing; confirm with the local body.',
    };
  }

  return {
    status: 'verified',
    canAutoRoute: true,
    departmentName: record.departmentRoute.departmentName,
    roleLabel: record.departmentRoute.roleLabel,
    officialChannelUrl: record.departmentRoute.officialChannelUrl,
    officialChannelLabel: record.departmentRoute.officialChannelLabel,
    helpline: record.departmentRoute.helpline,
    message: record.departmentRoute.mappingNote || 'Verified official municipal intake channel.',
  };
}

/**
 * Compares two audit periods or contract phases without mixing estimated & measured figures
 * or subtracting incompatible energy units.
 */
export function compareAuditPeriods(leftEntry, rightEntry) {
  if (!leftEntry || !rightEntry) {
    return { valid: false, reason: 'Select two audit periods to compare.' };
  }

  const warnings = [];
  const leftMeasured = leftEntry.measuredConsumption || {};
  const rightMeasured = rightEntry.measuredConsumption || {};
  const leftEst = leftEntry.estimatedSavings || {};
  const rightEst = rightEntry.estimatedSavings || {};

  let measuredDelta = null;
  if (
    typeof leftMeasured.value === 'number' &&
    typeof rightMeasured.value === 'number'
  ) {
    if (leftMeasured.unit && rightMeasured.unit && leftMeasured.unit === rightMeasured.unit) {
      measuredDelta = Number((rightMeasured.value - leftMeasured.value).toFixed(2));
    } else {
      warnings.push(
        `Measured consumption units do not match (${leftMeasured.unit || 'unknown'} vs ${rightMeasured.unit || 'unknown'}). Delta suppressed to avoid misleading comparison.`,
      );
    }
  } else {
    warnings.push('One or both periods lack measured consumption figures.');
  }

  let estimatedDelta = null;
  if (typeof leftEst.value === 'number' && typeof rightEst.value === 'number') {
    if (leftEst.unit && rightEst.unit && leftEst.unit === rightEst.unit) {
      estimatedDelta = Number((rightEst.value - leftEst.value).toFixed(2));
    } else {
      warnings.push(
        `Estimated savings units do not match (${leftEst.unit || 'unknown'} vs ${rightEst.unit || 'unknown'}). Delta suppressed.`,
      );
    }
  }

  if (leftEntry.lampTechnology !== rightEntry.lampTechnology) {
    warnings.push(
      `Lamp technology changed between periods (${leftEntry.lampTechnology || 'Not Disclosed'} → ${rightEntry.lampTechnology || 'Not Disclosed'}).`,
    );
  }
  if (leftEntry.attachmentStatus === 'missing' || rightEntry.attachmentStatus === 'missing') {
    warnings.push('At least one compared period is missing its official report attachment.');
  }
  if (leftEntry.recordStatus === 'superseded' || rightEntry.recordStatus === 'superseded') {
    warnings.push('Comparison includes a superseded draft record.');
  }

  const coverageDelta =
    typeof leftEntry.coveragePercentage === 'number' && typeof rightEntry.coveragePercentage === 'number'
      ? rightEntry.coveragePercentage - leftEntry.coveragePercentage
      : null;

  return {
    valid: true,
    left: leftEntry,
    right: rightEntry,
    measuredDelta,
    measuredUnit: measuredDelta !== null ? leftMeasured.unit : null,
    estimatedDelta,
    estimatedUnit: estimatedDelta !== null ? leftEst.unit : null,
    coverageDelta,
    warnings,
  };
}

/**
 * Validates a public dark-stretch or repeat-failure report draft before saving locally.
 * Blocks private household info, PII, credentials, high-precision GPS, and unsafe infrastructure details.
 */
export function validatePublicReportDraft(draft, allRecords = []) {
  const errors = [];
  const warnings = [];

  if (!draft || typeof draft !== 'object') {
    return { valid: false, errors: ['Report draft is missing.'], warnings: [], privacyScan: { blocked: false, categories: [], labels: [] } };
  }

  const record = allRecords.find((r) => r.id === draft.recordId);
  if (!record) {
    errors.push('Select a verified local body, ward, and street segment.');
  } else if (['superseded', 'retracted'].includes(record.recordStatus)) {
    errors.push('Cannot prepare a report against a superseded or retracted record. Select the active corridor.');
  }

  if (!draft.issueType || !['dark_stretch', 'repeat_failure', 'flickering_crossing'].includes(draft.issueType)) {
    errors.push('Choose an issue type (dark stretch, repeat failure, or flickering crossing).');
  }

  if (!draft.observedDate || !isValidIsoDate(draft.observedDate)) {
    errors.push('Enter a valid observation date (YYYY-MM-DD).');
  } else if (draft.referenceDate && isValidIsoDate(draft.referenceDate) && daysBetween(draft.observedDate, draft.referenceDate) < 0) {
    errors.push('Observation date cannot be in the future.');
  }

  const landmarkText = String(draft.publicLandmark || '').trim();
  const descriptionText = String(draft.description || '').trim();
  if (landmarkText.length < 4) {
    errors.push('Provide a short public landmark or stretch description (minimum 4 characters, no house numbers).');
  }
  if (descriptionText.length < 10) {
    errors.push('Describe the lighting issue in at least 10 characters.');
  }

  if (draft.issueType === 'repeat_failure' && !String(draft.previousRefLabel || '').trim()) {
    warnings.push('For repeat failures, add a non-personal reference note (e.g., "observed again 1 week later") to aid follow-up.');
  }

  const combinedText = `${landmarkText}\n${descriptionText}\n${draft.previousRefLabel || ''}`;
  const privacyScan = scanPublicReportText(combinedText);
  if (privacyScan.blocked) {
    errors.push(
      `Remove private or unsafe details before saving: ${privacyScan.labels.join(', ')}. Use public street landmarks only.`,
    );
  }

  const sanitized = {
    publicLandmark: redactPublicReportText(landmarkText).text,
    description: redactPublicReportText(descriptionText).text,
    previousRefLabel: redactPublicReportText(String(draft.previousRefLabel || '')).text,
  };

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    privacyScan,
    sanitized,
  };
}

/**
 * Builds the accessible non-map ward summary table rows for screen readers and keyboard users.
 */
export function buildAccessibleWardSummaryRows(records, referenceDate = CATALOG_REFERENCE_DATE) {
  const overlaps = detectOverlappingContracts(records, referenceDate);
  const overlapMap = new Map();
  for (const ov of overlaps) {
    for (const c of ov.contracts) {
      overlapMap.set(c.recordId, true);
    }
  }

  return records.map((r) => {
    const freshness = evaluateFreshness(r.lastVerifiedDate, r.staleAfterDays, referenceDate);
    const contractState = evaluateContractPeriod(r.contract, referenceDate);
    const energy = buildEnergySeparationSummary(r);
    return {
      id: r.id,
      jurisdiction: r.jurisdiction,
      localBodyId: r.localBodyId,
      wardId: r.wardId,
      wardName: r.wardName,
      streetLabel: r.disambiguatedStreetLabel,
      lampTechnology: r.lampTechnology,
      coverageLabel:
        typeof r.coverage?.percentage === 'number'
          ? `${r.coverage.percentage}% (${r.coverage.auditedUnits}/${r.coverage.totalUnits} ${r.coverage.unit})`
          : 'Not disclosed',
      estimatedSavingsLabel: energy.estimatedSavings.label,
      measuredConsumptionLabel: energy.measuredConsumption.label,
      contractStatus: contractState.label,
      freshnessLabel: freshness.label,
      isStale: freshness.isStale,
      attachmentMissing: r.attachmentStatus === 'missing',
      hasOverlap: overlapMap.has(r.id),
      recordStatus: r.recordStatus,
    };
  });
}

/**
 * Generates a plain-text printable ward summary suitable for screen readers, download, or print.
 */
export function buildPrintableWardSummary(records, wardLabel = 'All wards', referenceDate = CATALOG_REFERENCE_DATE) {
  const rows = buildAccessibleWardSummaryRows(records, referenceDate);
  const lines = [
    `STREETLIGHT ENERGY AUDIT & REPAIR CONTRACT SUMMARY`,
    `Scope: ${wardLabel}`,
    `Generated against reference date: ${referenceDate}`,
    `Disclaimer: Demonstration records are labeled explicitly; verify official status with the municipal authority.`,
    '',
  ];
  if (rows.length === 0) {
    lines.push('No project disclosures match the selected ward filter.');
    return lines.join('\n');
  }
  for (const row of rows) {
    lines.push(`- ${row.streetLabel} [${row.id}]`);
    lines.push(`  Status: ${row.recordStatus} | Freshness: ${row.freshnessLabel}`);
    lines.push(`  Lamp tech: ${row.lampTechnology} | Coverage: ${row.coverageLabel}`);
    lines.push(`  Estimated savings: ${row.estimatedSavingsLabel} | Measured consumption: ${row.measuredConsumptionLabel}`);
    lines.push(`  Contract: ${row.contractStatus}`);
    if (row.attachmentMissing) lines.push(`  Flag: MISSING REPORT ATTACHMENT`);
    if (row.hasOverlap) lines.push(`  Flag: OVERLAPPING CONTRACTOR JURISDICTION`);
    lines.push('');
  }
  return lines.join('\n');
}

/**
 * Normalizes correction history entries and sorts newest first.
 */
export function getSortedCorrectionHistory(history = [], recordId = '') {
  return [...history]
    .filter((entry) => !recordId || entry.recordId === recordId)
    .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
}

/**
 * Flattens all audit periods across records for the period/phase comparison dropdowns.
 */
export function collectComparablePeriods(records) {
  const items = [];
  for (const record of records) {
    for (const period of record.auditPeriods || []) {
      items.push({
        key: `${record.id}::${period.periodId}`,
        recordId: record.id,
        recordStatus: record.recordStatus,
        streetLabel: record.disambiguatedStreetLabel,
        contractPhase: record.contract?.phaseLabel || 'Not disclosed',
        ...period,
      });
    }
  }
  return items;
}
