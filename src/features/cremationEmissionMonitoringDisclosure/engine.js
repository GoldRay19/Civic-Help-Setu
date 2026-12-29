/**
 * Pure domain logic for the Public Cremation Ground Environmental Compliance and
 * Emission Monitoring Disclosure explorer (#6475).
 *
 * STRICT NEUTRALITY INVARIANT:
 * - Never emits unsupported compliance conclusions ("compliant", "non-compliant",
 *   "violating", "illegal", "polluting").
 * - Missing records, stale dates, or broken URLs are surfaced explicitly as
 *   disclosure-availability states, never as findings of wrongdoing.
 */

import {
  AGING_AFTER_DAYS,
  CENTRAL_OFFICIAL_SOURCES,
  COMPLAINT_AND_ESCALATION_STEPS,
  DEFAULT_REFERENCE_DATE,
  JURISDICTION_PROFILES,
  STALE_AFTER_DAYS,
} from './catalog.js';
import {
  escapeCsvCell,
  inspectAndRedactText,
  validateMaskedReference,
  validateOfficialUrl,
} from './privacy.js';

export const NON_VERDICT_NOTICE =
  'Civic Help Setu summarizes published disclosure metadata only. It does NOT certify compliance, declare violations, verify facility eligibility, or submit applications/complaints.';

function parseIsoDate(value) {
  if (!value || typeof value !== 'string') return null;
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const timestamp = Date.parse(`${value}T00:00:00Z`);
  return Number.isNaN(timestamp) ? null : timestamp;
}

export function daysBetween(earlierIso, laterIso = DEFAULT_REFERENCE_DATE) {
  const start = parseIsoDate(earlierIso);
  const end = parseIsoDate(laterIso);
  if (start === null || end === null) return null;
  return Math.floor((end - start) / 86400000);
}

/**
 * Evaluates source freshness and availability without deleting stale/broken entries.
 */
export function evaluateSourceFreshness(source = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const explicitStatus = source.sourceStatus || 'incomplete';
  const ageDays = daysBetween(source.lastVerifiedDate, referenceDate);

  if (explicitStatus === 'historical') {
    return {
      state: 'historical',
      label: 'Historical reference (non-binding)',
      ageDays,
      requiresWarning: true,
      warning: 'Historical document kept for context only — not a current rule or site-specific limit.',
    };
  }

  if (explicitStatus === 'unavailable') {
    return {
      state: 'unavailable',
      label: 'Source unavailable',
      ageDays,
      requiresWarning: true,
      warning: 'Official link could not be confirmed available. Missing access does not prove non-compliance; check the authority portal or RTI.',
    };
  }

  if (explicitStatus === 'conflicting') {
    return {
      state: 'conflicting',
      label: 'Conflicting / overlapping agency info',
      ageDays,
      requiresWarning: true,
      warning: 'Multiple agencies or notices overlap for this item. Confirm the competent authority before acting.',
    };
  }

  if (explicitStatus === 'incomplete' || ageDays === null) {
    return {
      state: 'incomplete',
      label: 'Pending verification / incomplete',
      ageDays,
      requiresWarning: true,
      warning: 'Verification date or official source link is incomplete. Confirm directly on the relevant government portal.',
    };
  }

  if (explicitStatus === 'stale' || ageDays > STALE_AFTER_DAYS) {
    return {
      state: 'stale',
      label: `Stale (${ageDays} days old)`,
      ageDays,
      requiresWarning: true,
      warning: `Last verified ${ageDays} days ago (exceeds ${STALE_AFTER_DAYS}-day threshold). Re-verify before relying on this link.`,
    };
  }

  if (explicitStatus === 'aging' || ageDays > AGING_AFTER_DAYS) {
    return {
      state: 'aging',
      label: `Aging (${ageDays} days old)`,
      ageDays,
      requiresWarning: true,
      warning: `Last verified ${ageDays} days ago. Consider checking the official portal for recent updates.`,
    };
  }

  return {
    state: 'verified',
    label: `Verified (${ageDays} days ago)`,
    ageDays,
    requiresWarning: false,
    warning: null,
  };
}

/**
 * Neutral per-facility disclosure summary — counts records and availability states
 * without making any compliance conclusion.
 */
export function summarizeFacilityDisclosure(facility, referenceDate = DEFAULT_REFERENCE_DATE) {
  const records = Array.isArray(facility?.records) ? facility.records : [];
  const counts = {
    total: records.length,
    environmental_permission: 0,
    operating_condition: 0,
    monitoring_record: 0,
    corrective_notice: 0,
    stale: 0,
    unavailable: 0,
    conflicting: 0,
    incomplete: 0,
    historical: 0,
    superseded: 0,
    unpublished: 0,
  };

  for (const record of records) {
    if (record.category in counts) counts[record.category] += 1;
    const freshness = evaluateSourceFreshness(record, referenceDate);
    if (freshness.state in counts) counts[freshness.state] += 1;
    if (record.lifecycleStatus === 'superseded') counts.superseded += 1;
    if (record.lifecycleStatus === 'unpublished') counts.unpublished += 1;
  }

  const parts = [`${counts.total} record${counts.total === 1 ? '' : 's'} indexed`];
  if (counts.stale > 0) parts.push(`${counts.stale} stale`);
  if (counts.unavailable > 0) parts.push(`${counts.unavailable} unavailable`);
  if (counts.conflicting > 0) parts.push(`${counts.conflicting} conflicting`);
  if (counts.unpublished > 0) parts.push(`${counts.unpublished} unpublished`);
  if (counts.historical > 0) parts.push(`${counts.historical} historical`);

  return {
    ...counts,
    neutralSummaryText: `${parts.join(' · ')}. No compliance verdict is assigned.`,
  };
}

/**
 * Filters facility disclosure records across jurisdiction, department, fuel type,
 * record category, source health, and search query.
 */
export function filterFacilityDisclosures(
  facilities,
  filters = {},
  referenceDate = DEFAULT_REFERENCE_DATE
) {
  if (!Array.isArray(facilities)) return [];

  const {
    query = '',
    stateId = 'all',
    district = 'all',
    department = 'all',
    fuelType = 'all',
    category = 'all',
    sourceHealth = 'all',
    includeSamples = true,
  } = filters;

  const q = query.trim().toLowerCase();

  return facilities.filter((facility) => {
    if (!includeSamples && facility.isIllustrativeSample) return false;
    if (stateId !== 'all' && facility.stateId !== stateId) return false;
    if (district !== 'all' && facility.district !== district) return false;
    if (department !== 'all' && facility.department !== department) return false;
    if (fuelType !== 'all' && facility.fuelType !== fuelType) return false;

    const records = Array.isArray(facility.records) ? facility.records : [];

    if (category !== 'all' && !records.some((r) => r.category === category)) {
      return false;
    }

    if (sourceHealth !== 'all') {
      const hasMatchingHealth = records.some(
        (r) => evaluateSourceFreshness(r, referenceDate).state === sourceHealth
      );
      if (!hasMatchingHealth) return false;
    }

    if (q) {
      const haystack = [
        facility.name,
        facility.state,
        facility.district,
        facility.departmentLabel,
        facility.fuelType,
        facility.neutralScopeNote,
        ...records.flatMap((r) => [
          r.title,
          r.documentRef || '',
          r.issuingAuthority,
          r.summary,
        ]),
      ]
        .join(' ')
        .toLowerCase();

      if (!haystack.includes(q)) return false;
    }

    return true;
  });
}

/**
 * Flattens dated disclosure documents across facilities into a chronological timeline
 * (most recent dated items first; undated/unpublished entries grouped at the end).
 */
export function buildDocumentTimeline(facilities, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!Array.isArray(facilities)) return [];

  const items = [];
  for (const facility of facilities) {
    for (const record of facility.records || []) {
      const freshness = evaluateSourceFreshness(record, referenceDate);
      const urlCheck = validateOfficialUrl(record.sourceUrl, { allowIllustrative: true });
      const sortDate = record.samplingDate || record.publishedDate || record.lastVerifiedDate || null;

      items.push({
        id: record.id,
        facilityId: facility.id,
        facilityName: facility.name,
        state: facility.state,
        district: facility.district,
        isIllustrativeSample: Boolean(facility.isIllustrativeSample),
        officiallyConfirmed: Boolean(facility.officiallyConfirmed),
        category: record.category,
        title: record.title,
        documentRef: record.documentRef || 'Not assigned',
        issuingAuthority: record.issuingAuthority,
        publishedDate: record.publishedDate || null,
        samplingDate: record.samplingDate || null,
        lastVerifiedDate: record.lastVerifiedDate || null,
        lifecycleStatus: record.lifecycleStatus,
        supersedesId: record.supersedesId || null,
        supersededById: record.supersededById || null,
        freshness,
        urlCheck,
        summary: record.summary,
        sortKey: parseIsoDate(sortDate) ?? -1,
      });
    }
  }

  return items.sort((a, b) => b.sortKey - a.sortKey);
}

/**
 * Builds a jurisdiction-aware authority & complaint routing plan using verified
 * central and state references.
 */
export function buildAuthorityRoutingPlan(
  stateId = 'OTHER',
  district = '',
  referenceDate = DEFAULT_REFERENCE_DATE
) {
  const profile =
    JURISDICTION_PROFILES.find((item) => item.id === stateId) ||
    JURISDICTION_PROFILES[JURISDICTION_PROFILES.length - 1];

  const freshness = evaluateSourceFreshness(profile, referenceDate);
  const urlCheck = validateOfficialUrl(profile.pollutionPortalUrl, {
    allowIllustrative: false,
  });

  const centralReferences = CENTRAL_OFFICIAL_SOURCES.map((source) => ({
    ...source,
    freshness: evaluateSourceFreshness(source, referenceDate),
    urlCheck: validateOfficialUrl(source.url, { allowIllustrative: false }),
  }));

  return {
    profile,
    selectedDistrict: district || profile.districts[0] || 'Confirm locally',
    freshness,
    urlCheck,
    regionalBody: profile.regionalBody
      ? {
          ...profile.regionalBody,
          freshness: evaluateSourceFreshness(
            {
              lastVerifiedDate: profile.regionalBody.lastVerifiedDate,
              sourceStatus: 'verified',
            },
            referenceDate
          ),
          urlCheck: validateOfficialUrl(profile.regionalBody.url, {
            allowIllustrative: false,
          }),
        }
      : null,
    steps: COMPLAINT_AND_ESCALATION_STEPS,
    centralReferences,
    disclaimer: NON_VERDICT_NOTICE,
  };
}

/**
 * Validates and privacy-sanitizes a user-entered reference log item before local save.
 */
export function validateReferenceEntry(
  formInput = {},
  existingEntries = [],
  referenceDate = DEFAULT_REFERENCE_DATE
) {
  const errors = [];
  const warnings = [];

  const facilityName = (formInput.facilityName || '').trim();
  if (!facilityName) {
    errors.push('Select a facility or enter a short non-personal facility label.');
  }

  const refCheck = validateMaskedReference(formInput.maskedReference);
  if (!refCheck.valid) {
    errors.push(refCheck.error);
  }

  const checkedDate = (formInput.checkedDate || '').trim();
  const checkedTs = parseIsoDate(checkedDate);
  const refTs = parseIsoDate(referenceDate);
  if (checkedTs === null) {
    errors.push('Provide a valid date checked (YYYY-MM-DD).');
  } else if (refTs !== null && checkedTs > refTs) {
    errors.push('Date checked cannot be in the future.');
  }

  const rawUrl = (formInput.sourceUrl || '').trim();
  let safeSourceUrl = '';
  if (rawUrl) {
    const urlCheck = validateOfficialUrl(rawUrl, { allowIllustrative: true });
    if (!urlCheck.valid) {
      errors.push(
        'Optional source URL must be a valid allowlisted HTTPS government URL (or omitted).'
      );
    } else {
      safeSourceUrl = urlCheck.safeUrl;
    }
  }

  const nameRedaction = inspectAndRedactText(facilityName);
  const noteRedaction = inspectAndRedactText(formInput.note || '');
  if (nameRedaction.hasRedactions || noteRedaction.hasRedactions) {
    const allLabels = [
      ...new Set(
        [...nameRedaction.findings, ...noteRedaction.findings].map((f) => f.label)
      ),
    ];
    warnings.push(
      `Personal or sensitive details were automatically redacted before saving: ${allLabels.join(', ')}.`
    );
  }

  if (refCheck.valid && Array.isArray(existingEntries)) {
    const isDuplicate = existingEntries.some(
      (entry) =>
        entry.maskedReference?.toUpperCase() === refCheck.normalized &&
        entry.checkedDate === checkedDate &&
        entry.category === formInput.category
    );
    if (isDuplicate) {
      errors.push(
        'A local entry with the same masked reference, category, and date already exists.'
      );
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors, warnings, entry: null };
  }

  const entry = {
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    facilityId: formInput.facilityId || 'custom-local',
    facilityName: nameRedaction.sanitized,
    stateId: formInput.stateId || 'OTHER',
    maskedReference: refCheck.normalized,
    category: formInput.category || 'monitoring_record',
    checkedDate,
    sourceUrl: safeSourceUrl,
    note: noteRedaction.sanitized,
    provenance: 'user_entered',
    isIllustrativeSample: false,
    officiallyConfirmed: false,
  };

  return { valid: true, errors: [], warnings, entry };
}

export function buildJsonExport(entries = [], referenceDate = DEFAULT_REFERENCE_DATE) {
  return JSON.stringify(
    {
      exportedAt: referenceDate,
      tool: 'Civic Help Setu — Cremation Ground Environmental Compliance & Emission Monitoring Disclosure (#6475)',
      disclaimer: NON_VERDICT_NOTICE,
      entries: entries.map((e) => ({
        facilityName: e.facilityName,
        stateId: e.stateId,
        maskedReference: e.maskedReference,
        category: e.category,
        checkedDate: e.checkedDate,
        sourceUrl: e.sourceUrl || '',
        note: e.note || '',
        provenance: e.provenance || 'user_entered',
        officiallyConfirmed: false,
      })),
    },
    null,
    2
  );
}

export function buildCsvExport(entries = []) {
  const headers = [
    'facilityName',
    'stateId',
    'maskedReference',
    'category',
    'checkedDate',
    'sourceUrl',
    'note',
    'provenance',
    'officiallyConfirmed',
  ];
  const rows = [
    headers.map((h) => escapeCsvCell(h)).join(','),
    ...entries.map((e) =>
      [
        e.facilityName,
        e.stateId,
        e.maskedReference,
        e.category,
        e.checkedDate,
        e.sourceUrl || '',
        e.note || '',
        e.provenance || 'user_entered',
        'false',
      ]
        .map((cell) => escapeCsvCell(cell))
        .join(',')
    ),
  ];
  return rows.join('\n');
}

export function buildTextSummary(entries = [], referenceDate = DEFAULT_REFERENCE_DATE) {
  const lines = [
    'Civic Help Setu — Cremation Ground Emission Monitoring Disclosure Notes',
    `Exported Date: ${referenceDate}`,
    `Notice: ${NON_VERDICT_NOTICE}`,
    '',
  ];

  if (!entries.length) {
    lines.push('No local reference entries saved.');
    return lines.join('\n');
  }

  entries.forEach((e, idx) => {
    lines.push(
      `${idx + 1}. ${e.facilityName} | Ref: ${e.maskedReference} | Category: ${e.category} | Date: ${e.checkedDate} | Provenance: ${e.provenance} (not officially confirmed)`
    );
    if (e.sourceUrl) lines.push(`   Source URL: ${e.sourceUrl}`);
    if (e.note) lines.push(`   Note: ${e.note}`);
  });

  return lines.join('\n');
}
