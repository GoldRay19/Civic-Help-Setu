/**
 * @file engine.js
 * @description Pure domain engine for freshness classification, layer separation,
 * multi-state/district/department/component filtering, authority routing, local
 * report creation, and formula-safe CSV/JSON exports (#6442).
 */

import {
  DEFAULT_REFERENCE_DATE,
  FRESHNESS_THRESHOLDS_DAYS,
  OUT_OF_SCOPE_NOTICE,
  REPORT_CATEGORIES,
  SAMPLE_DATA_NOTICE,
  SOURCE_HEALTH_META,
  daysBetweenDates,
  isOfficialGovernmentUrl,
  isValidCalendarDate,
  isValidHttpsUrl,
  normalizeText,
  validateProvenance,
} from './schemas.js';
import { neutralizeCsvCell, sanitizeReportPayload } from './privacy.js';

export function evaluateProvenanceFreshness(record, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!record || typeof record !== 'object') {
    return buildHealthResult('missing_provenance', null, ['Missing provenance metadata.']);
  }

  const hasValidUrl = isOfficialGovernmentUrl(record.url);
  const hasValidDate = isValidCalendarDate(record.lastVerifiedDate);
  const hasJurisdiction = Boolean(String(record.jurisdiction || '').trim());

  if (!hasValidUrl || !hasValidDate || !hasJurisdiction) {
    const reasons = [];
    if (!hasValidUrl) reasons.push('Missing or non-official HTTPS government source URL.');
    if (!hasValidDate) reasons.push('Missing valid last-verified date.');
    if (!hasJurisdiction) reasons.push('Missing jurisdiction scope.');
    return buildHealthResult('missing_provenance', null, reasons);
  }

  if (Number(record.conflictingCount) > 1) {
    return buildHealthResult(
      'conflicting',
      daysBetweenDates(record.lastVerifiedDate, referenceDate),
      ['Two or more official disclosures disagree; review both notices side-by-side.'],
    );
  }

  if (record.retrievalStatus === 'unavailable' || record.retrievalStatus === 'withdrawn') {
    return buildHealthResult(
      'unavailable',
      daysBetweenDates(record.lastVerifiedDate, referenceDate),
      ['Official source endpoint was marked unavailable at last check.'],
    );
  }

  const ageDays = daysBetweenDates(record.lastVerifiedDate, referenceDate);
  if (ageDays === null) {
    return buildHealthResult('missing_provenance', null, ['Could not calculate freshness age.']);
  }

  if (ageDays < 0) {
    return buildHealthResult('review_due_soon', ageDays, [
      `Last-verified date (${record.lastVerifiedDate}) is ahead of reference date (${referenceDate}); check clock skew.`,
    ]);
  }

  if (ageDays > FRESHNESS_THRESHOLDS_DAYS.reviewDueMaxDays) {
    return buildHealthResult('stale', ageDays, [
      `Verified ${ageDays} days ago (exceeds ${FRESHNESS_THRESHOLDS_DAYS.reviewDueMaxDays}-day freshness threshold).`,
    ]);
  }

  if (ageDays > FRESHNESS_THRESHOLDS_DAYS.healthyMaxDays) {
    return buildHealthResult('review_due_soon', ageDays, [
      `Verified ${ageDays} days ago (review due between 61 and 90 days).`,
    ]);
  }

  return buildHealthResult('healthy', ageDays, [
    `Verified ${ageDays} day${ageDays === 1 ? '' : 's'} ago against an official HTTPS government portal.`,
  ]);
}

export function classifySourceHealth(centre, referenceDate = DEFAULT_REFERENCE_DATE) {
  const prov = centre?.provenance;
  if (!prov || typeof prov !== 'object') {
    return buildHealthResult('missing_provenance', null, ['Missing provenance metadata.']);
  }

  return evaluateProvenanceFreshness(
    {
      url: prov.sourceUrl,
      lastVerifiedDate: prov.lastVerifiedDate,
      jurisdiction: prov.jurisdiction,
      retrievalStatus: prov.retrievalStatus,
      conflictingCount: Array.isArray(centre.conflictingDisclosures)
        ? centre.conflictingDisclosures.length
        : 0,
    },
    referenceDate,
  );
}

function buildHealthResult(status, ageDays, reasons) {
  const meta = SOURCE_HEALTH_META[status];
  return {
    status,
    label: meta.label,
    prefix: meta.prefix,
    priority: meta.priority,
    tone: meta.tone,
    description: meta.description,
    ageDays,
    reasons,
    isOfficialFact: false,
  };
}

export function evaluateLicenceWindow(licence, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!licence || !isValidCalendarDate(licence.validUntil)) {
    return {
      status: 'unknown',
      label: 'Validity date not verified',
      daysRemaining: null,
      isExpired: false,
      note: 'Check the live Form 28-C certificate on CDSCO or the State Licensing Authority portal.',
    };
  }
  const daysRemaining = daysBetweenDates(referenceDate, licence.validUntil);
  if (daysRemaining === null) {
    return {
      status: 'unknown',
      label: 'Validity date unavailable',
      daysRemaining: null,
      isExpired: false,
      note: 'Could not compare validity date against the reference date.',
    };
  }
  if (daysRemaining < 0) {
    return {
      status: 'past_validity_date',
      label: `Past listed validity (${Math.abs(daysRemaining)}d ago)`,
      daysRemaining,
      isExpired: true,
      note: 'Renewal may already be filed or approved; confirm live status directly with the SLA/CLAA.',
    };
  }
  if (daysRemaining <= 90) {
    return {
      status: 'renewal_window',
      label: `Renewal due in ${daysRemaining}d`,
      daysRemaining,
      isExpired: false,
      note: 'Listed validity ends within 90 days; confirm current renewal status with the SLA.',
    };
  }
  return {
    status: 'within_listed_dates',
    label: `Within listed dates (${daysRemaining}d remaining)`,
    daysRemaining,
    isExpired: false,
    note: 'Date math only — NOT live legal verification of active licence status.',
  };
}

export function enrichCentreRecord(centre, authoritiesById, referenceDate = DEFAULT_REFERENCE_DATE) {
  const authority = authoritiesById.get(centre.authorityId) || null;
  const sourceHealth = classifySourceHealth(centre, referenceDate);
  const licenceWindow = evaluateLicenceWindow(centre.licence, referenceDate);
  const provenanceCheck = validateProvenance(centre.provenance, referenceDate);
  const hasAdvisoryWithheld =
    sourceHealth.status === 'conflicting' ||
    sourceHealth.status === 'unavailable' ||
    sourceHealth.status === 'missing_provenance';

  return {
    ...centre,
    authority,
    derived: {
      isOfficialFact: false,
      sourceHealth,
      licenceWindow,
      provenanceValid: provenanceCheck.valid,
      provenanceErrors: provenanceCheck.errors,
      advisoryWithheldReason: hasAdvisoryWithheld
        ? `Derived readiness summary withheld (${sourceHealth.label}). Check official sources directly.`
        : null,
    },
  };
}

export function buildFilterOptions(centres) {
  const statesMap = new Map();
  const districtsByState = new Map();
  const departments = new Set();

  for (const centre of centres) {
    if (centre.stateCode && centre.stateName) {
      statesMap.set(centre.stateCode, centre.stateName);
      if (!districtsByState.has(centre.stateCode)) {
        districtsByState.set(centre.stateCode, new Set());
      }
      if (centre.district) {
        districtsByState.get(centre.stateCode).add(centre.district);
      }
    }
    if (centre.department) departments.add(centre.department);
  }

  const states = Array.from(statesMap.entries())
    .map(([code, name]) => ({ code, name }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const allDistricts = Array.from(
    new Set(centres.map((c) => c.district).filter(Boolean)),
  ).sort((a, b) => a.localeCompare(b));

  const districtsMap = {};
  for (const [code, set] of districtsByState.entries()) {
    districtsMap[code] = Array.from(set).sort((a, b) => a.localeCompare(b));
  }

  return {
    states,
    allDistricts,
    districtsByState: districtsMap,
    departments: Array.from(departments).sort((a, b) => a.localeCompare(b)),
  };
}

export function filterCentres(enrichedCentres, filters = {}) {
  const query = normalizeText(filters.query);
  const stateCode = filters.stateCode && filters.stateCode !== 'all' ? filters.stateCode : null;
  const district = filters.district && filters.district !== 'all' ? filters.district : null;
  const department = filters.department && filters.department !== 'all' ? filters.department : null;
  const centreType = filters.centreType && filters.centreType !== 'all' ? filters.centreType : null;
  const component = filters.component && filters.component !== 'all' ? filters.component : null;
  const healthStatus = filters.healthStatus && filters.healthStatus !== 'all' ? filters.healthStatus : null;
  const voluntaryOnly = Boolean(filters.voluntaryOnly);
  const only24x7 = Boolean(filters.only24x7);
  const bookmarkedOnly = Boolean(filters.bookmarkedOnly);
  const bookmarkedSet = new Set(filters.bookmarkedIds || []);
  const sortBy = filters.sortBy || 'name';

  const matches = enrichedCentres.filter((centre) => {
    if (stateCode && centre.stateCode !== stateCode) return false;
    if (district && centre.district !== district) return false;
    if (department && centre.department !== department) return false;
    if (centreType && centre.centreType !== centreType) return false;
    if (component && !(centre.componentsLicensed || []).includes(component)) return false;
    if (healthStatus && centre.derived.sourceHealth.status !== healthStatus) return false;
    if (voluntaryOnly && !centre.voluntaryDonationAccepted) return false;
    if (only24x7 && !centre.is24x7) return false;
    if (bookmarkedOnly && !bookmarkedSet.has(centre.id)) return false;
    if (query) {
      const haystack = normalizeText(
        [
          centre.name,
          centre.stateName,
          centre.district,
          centre.department,
          centre.licence?.referenceNumber,
          centre.authority?.name,
          ...(centre.componentsLicensed || []),
          centre.derived.sourceHealth.label,
        ].join(' '),
      );
      if (!haystack.includes(query)) return false;
    }
    return true;
  });

  const sorted = [...matches];
  sorted.sort((a, b) => {
    if (sortBy === 'freshness') {
      const pDiff = a.derived.sourceHealth.priority - b.derived.sourceHealth.priority;
      if (pDiff !== 0) return pDiff;
      return a.name.localeCompare(b.name);
    }
    if (sortBy === 'verified_newest') {
      const da = a.provenance?.lastVerifiedDate || '';
      const db = b.provenance?.lastVerifiedDate || '';
      if (db !== da) return db.localeCompare(da);
      return a.name.localeCompare(b.name);
    }
    if (sortBy === 'state_district') {
      const sa = `${a.stateName} ${a.district}`;
      const sb = `${b.stateName} ${b.district}`;
      const sDiff = sa.localeCompare(sb);
      if (sDiff !== 0) return sDiff;
      return a.name.localeCompare(b.name);
    }
    return a.name.localeCompare(b.name);
  });

  return sorted;
}

export function summarizeDirectoryHealth(enrichedCentres) {
  const counts = {
    total: enrichedCentres.length,
    healthy: 0,
    review_due_soon: 0,
    stale: 0,
    unavailable: 0,
    conflicting: 0,
    missing_provenance: 0,
    voluntaryCentres: 0,
    apheresisCapable: 0,
  };
  for (const centre of enrichedCentres) {
    const status = centre.derived.sourceHealth.status;
    if (status in counts) counts[status] += 1;
    if (centre.voluntaryDonationAccepted) counts.voluntaryCentres += 1;
    if ((centre.componentsLicensed || []).includes('sdp_apheresis')) {
      counts.apheresisCapable += 1;
    }
  }
  return counts;
}

export function validateAndCreateLocalReport(rawInput, centresById, nowIso = '2026-12-29T12:00:00.000Z') {
  const sanitized = sanitizeReportPayload(rawInput);
  const errors = {};

  if (!sanitized.centreId || !centresById.has(sanitized.centreId)) {
    errors.centreId = 'Select a blood centre from the directory.';
  }
  const validCategories = new Set(REPORT_CATEGORIES.map((c) => c.id));
  if (!sanitized.category || !validCategories.has(sanitized.category)) {
    errors.category = 'Choose an issue category.';
  }
  if (!sanitized.summary || sanitized.summary.length < 12) {
    errors.summary = 'Describe the listing discrepancy in at least 12 characters (no personal data).';
  }
  if (sanitized.supportingSourceUrl) {
    if (!isValidHttpsUrl(sanitized.supportingSourceUrl)) {
      errors.supportingSourceUrl = 'Supporting link must start with https:// (leave blank if unavailable).';
    }
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors, sanitized, report: null };
  }

  const centre = centresById.get(sanitized.centreId);
  const categoryObj = REPORT_CATEGORIES.find((c) => c.id === sanitized.category);
  const reportId = `local-rpt-${nowIso.replace(/[-:.TZ]/g, '').slice(0, 14)}-${sanitized.centreId.slice(-6)}`;

  const report = {
    id: reportId,
    layer: 'local_draft_report',
    verifiedOfficial: false,
    submittedToGovernment: false,
    status: sanitized.redactionApplied ? 'draft_saved_redacted' : 'draft_saved_local',
    createdAt: nowIso,
    centreId: centre.id,
    centreName: centre.name,
    stateName: centre.stateName,
    district: centre.district,
    category: sanitized.category,
    categoryLabel: categoryObj?.label || sanitized.category,
    summary: sanitized.summary,
    evidenceNote: sanitized.evidenceNote,
    userLicenceRef: sanitized.userLicenceRef,
    supportingSourceUrl: sanitized.supportingSourceUrl,
    supportingUrlIsOfficialGov: isOfficialGovernmentUrl(sanitized.supportingSourceUrl),
    redactionApplied: sanitized.redactionApplied,
    redactedTypes: sanitized.redactedTypes,
  };

  return { valid: true, errors: {}, sanitized, report };
}

export function formatReportSummaryText(report) {
  if (!report) return '';
  const lines = [
    'BLOOD CENTRE LISTING DISCREPANCY NOTE (LOCAL DRAFT — NOT SUBMITTED)',
    `Reference ID: ${report.id}`,
    `Created: ${report.createdAt}`,
    `Centre: ${report.centreName} (${report.stateName} — ${report.district})`,
    `Issue Category: ${report.categoryLabel}`,
    `Summary: ${report.summary}`,
  ];
  if (report.userLicenceRef) lines.push(`Entered Licence Ref (unverified): ${report.userLicenceRef}`);
  if (report.evidenceNote) lines.push(`Additional Note: ${report.evidenceNote}`);
  if (report.supportingSourceUrl) {
    lines.push(
      `Supporting URL: ${report.supportingSourceUrl} (${report.supportingUrlIsOfficialGov ? 'official .gov.in/.nic.in domain' : 'non-government URL — verify independently'})`,
    );
  }
  if (report.redactionApplied) {
    lines.push(`Privacy Redaction Applied: ${report.redactedTypes.join(', ')}`);
  }
  lines.push(
    'Action Required: Submit manually through the relevant State Drugs Control / FDA portal or e-RaktKosh channel. Do not attach patient data.',
  );
  return lines.join('\n');
}

export function exportDirectoryCsv(enrichedCentres) {
  const headers = [
    'centre_id',
    'centre_name',
    'synthetic_sample',
    'state',
    'district',
    'department',
    'centre_type',
    'licence_form',
    'licence_ref',
    'licence_status_reported',
    'licence_valid_until',
    'components_licensed',
    'live_stock_connected',
    'source_health',
    'last_verified_date',
    'official_source_url',
    'official_availability_url',
    'disclaimer',
  ];
  const rows = enrichedCentres.map((centre) => [
    centre.id,
    centre.name,
    String(Boolean(centre.isSyntheticSample)),
    centre.stateName,
    centre.district,
    centre.department,
    centre.centreType,
    centre.licence?.formType || '',
    centre.licence?.referenceNumber || '',
    centre.licence?.statusReported || '',
    centre.licence?.validUntil || '',
    (centre.componentsLicensed || []).join('; '),
    'false',
    centre.derived.sourceHealth.status,
    centre.provenance?.lastVerifiedDate || '',
    centre.provenance?.sourceUrl || '',
    centre.officialAvailabilityUrl || '',
    OUT_OF_SCOPE_NOTICE,
  ]);
  return [headers, ...rows]
    .map((row) => row.map((cell) => neutralizeCsvCell(cell)).join(','))
    .join('\n');
}

export function exportDirectoryJson(enrichedCentres, referenceDate = DEFAULT_REFERENCE_DATE) {
  return JSON.stringify(
    {
      exportedAt: referenceDate,
      sampleDataNotice: SAMPLE_DATA_NOTICE,
      disclaimer: OUT_OF_SCOPE_NOTICE,
      liveStockConnected: false,
      localDraftReportsIncluded: false,
      centres: enrichedCentres.map((centre) => ({
        id: centre.id,
        name: centre.name,
        isSyntheticSample: Boolean(centre.isSyntheticSample),
        stateName: centre.stateName,
        district: centre.district,
        department: centre.department,
        centreType: centre.centreType,
        licence: centre.licence,
        componentsLicensed: centre.componentsLicensed,
        liveStockConnected: false,
        sourceHealth: {
          isOfficialFact: false,
          status: centre.derived.sourceHealth.status,
          label: centre.derived.sourceHealth.label,
          ageDays: centre.derived.sourceHealth.ageDays,
        },
        provenance: centre.provenance,
        officialAvailabilityUrl: centre.officialAvailabilityUrl,
      })),
    },
    null,
    2,
  );
}
