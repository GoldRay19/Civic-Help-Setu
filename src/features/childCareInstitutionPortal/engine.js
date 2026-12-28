/**
 * @file engine.js
 * @description Pure domain logic for Child Care Institution (CCI) recognition,
 * inspection disclosure filtering, source freshness/conflict evaluation,
 * jurisdiction authority resolution, safe reporting routing, and privacy-safe
 * export generation (Issue #6462).
 */

import {
  OFFICIAL_SOURCES,
  SAFE_REPORTING_CHANNELS,
  SAMPLE_INSTITUTIONS,
  STATE_PROFILES,
} from './catalog.js';
import { findForbiddenKeys, neutralizeCsvCell, stripForbiddenKeys } from './privacy.js';
import {
  DATA_LAYERS,
  INSTITUTION_TYPES,
  REVIEW_DUE_THRESHOLD_DAYS,
  SOURCE_HEALTH_STATUSES,
  STALE_THRESHOLD_DAYS,
  isIsoDateString,
  isOfficialIndianGovUrl,
} from './schema.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function getTodayIsoDate(now = new Date()) {
  if (typeof now === 'string' && isIsoDateString(now)) return now;
  const dateObj = now instanceof Date ? now : new Date(now);
  if (Number.isNaN(dateObj.getTime())) return new Date().toISOString().slice(0, 10);
  return dateObj.toISOString().slice(0, 10);
}

export function daysBetweenIsoDates(fromIso, toIso) {
  if (!isIsoDateString(fromIso) || !isIsoDateString(toIso)) return null;
  const fromMs = Date.parse(`${fromIso}T00:00:00Z`);
  const toMs = Date.parse(`${toIso}T00:00:00Z`);
  return Math.floor((toMs - fromMs) / MS_PER_DAY);
}

/**
 * Evaluates source provenance health and staleness deterministically.
 * Priority: missing_provenance -> conflicting -> unavailable -> stale -> review_due_soon -> healthy.
 */
export function evaluateSourceHealth(provenance, { conflicts = [], referenceDate } = {}) {
  const today = getTodayIsoDate(referenceDate);
  if (
    !provenance ||
    typeof provenance !== 'object' ||
    !isOfficialIndianGovUrl(provenance.sourceUrl) ||
    !provenance.jurisdiction ||
    !isIsoDateString(provenance.verifiedAt)
  ) {
    return {
      status: 'missing_provenance',
      meta: SOURCE_HEALTH_STATUSES.missing_provenance,
      ageDays: null,
      detail: 'Missing HTTPS .gov.in/.nic.in URL, jurisdiction, or valid verification date.',
    };
  }

  if (Array.isArray(conflicts) && conflicts.length > 0) {
    const ageDays = daysBetweenIsoDates(provenance.verifiedAt, today);
    return {
      status: 'conflicting',
      meta: SOURCE_HEALTH_STATUSES.conflicting,
      ageDays,
      detail: `${conflicts.length} conflicting disclosure${conflicts.length > 1 ? 's' : ''} flagged for manual verification.`,
    };
  }

  if (provenance.retrievalStatus === 'unavailable' || provenance.retrievalStatus === 'withdrawn') {
    const ageDays = daysBetweenIsoDates(provenance.verifiedAt, today);
    return {
      status: 'unavailable',
      meta: SOURCE_HEALTH_STATUSES.unavailable,
      ageDays,
      detail: 'Official disclosure could not be retrieved or is currently unavailable online.',
    };
  }

  const ageDays = daysBetweenIsoDates(provenance.verifiedAt, today);
  if (ageDays === null || ageDays < 0) {
    return {
      status: 'review_due_soon',
      meta: SOURCE_HEALTH_STATUSES.review_due_soon,
      ageDays,
      detail: 'Verification date is ahead of the current clock; re-check official portal directly.',
    };
  }

  if (ageDays > STALE_THRESHOLD_DAYS) {
    return {
      status: 'stale',
      meta: SOURCE_HEALTH_STATUSES.stale,
      ageDays,
      detail: `Last verified ${ageDays} days ago (exceeds ${STALE_THRESHOLD_DAYS}-day threshold).`,
    };
  }

  if (ageDays > REVIEW_DUE_THRESHOLD_DAYS) {
    return {
      status: 'review_due_soon',
      meta: SOURCE_HEALTH_STATUSES.review_due_soon,
      ageDays,
      detail: `Last verified ${ageDays} days ago (review due after ${REVIEW_DUE_THRESHOLD_DAYS} days).`,
    };
  }

  return {
    status: 'healthy',
    meta: SOURCE_HEALTH_STATUSES.healthy,
    ageDays,
    detail: `Last verified ${ageDays} day${ageDays === 1 ? '' : 's'} ago.`,
  };
}

/**
 * Evaluates a single official source entry from OFFICIAL_SOURCES.
 */
export function evaluateOfficialSourceRecord(source, referenceDate) {
  if (!source) {
    return evaluateSourceHealth(null, { referenceDate });
  }
  return evaluateSourceHealth(
    {
      sourceUrl: source.url,
      jurisdiction: source.jurisdiction,
      verifiedAt: source.verifiedAt,
      retrievalStatus: source.retrievalStatus,
    },
    { referenceDate }
  );
}

/**
 * Enriches institution records with derived source health and type metadata.
 */
export function enrichInstitutions(institutions = SAMPLE_INSTITUTIONS, referenceDate) {
  const typeMap = new Map(INSTITUTION_TYPES.map((t) => [t.id, t]));
  return institutions.map((item) => ({
    ...item,
    typeMeta: typeMap.get(item.institutionType) || {
      id: item.institutionType,
      label: item.institutionType,
      categoryGroup: 'Unknown',
      plainDescription: '',
    },
    sourceHealth: evaluateSourceHealth(item.provenance, {
      conflicts: item.conflicts,
      referenceDate,
    }),
  }));
}

export function getDistrictOptions(stateCode, institutions = SAMPLE_INSTITUTIONS) {
  if (!stateCode || stateCode === 'ALL') {
    const allDistricts = new Set();
    STATE_PROFILES.forEach((p) => p.districts.forEach((d) => allDistricts.add(d)));
    institutions.forEach((i) => allDistricts.add(i.district));
    return Array.from(allDistricts).sort();
  }
  const profile = STATE_PROFILES.find((p) => p.code === stateCode);
  const districts = new Set(profile ? profile.districts : []);
  institutions
    .filter((i) => i.stateCode === stateCode)
    .forEach((i) => districts.add(i.district));
  return Array.from(districts).sort();
}

export function filterInstitutions(enrichedRecords, filters = {}) {
  const {
    query = '',
    stateCode = 'ALL',
    district = 'ALL',
    institutionType = 'ALL',
    recognitionStatus = 'ALL',
    sourceHealth = 'ALL',
    onlyOpenCorrectiveActions = false,
  } = filters;

  const normalizedQuery = query.trim().toLowerCase();

  return enrichedRecords.filter((rec) => {
    if (stateCode !== 'ALL' && rec.stateCode !== stateCode) return false;
    if (district !== 'ALL' && rec.district !== district) return false;
    if (institutionType !== 'ALL' && rec.institutionType !== institutionType) return false;
    if (recognitionStatus !== 'ALL' && rec.recognition?.status !== recognitionStatus) return false;
    if (sourceHealth !== 'ALL' && rec.sourceHealth?.status !== sourceHealth) return false;
    if (
      onlyOpenCorrectiveActions &&
      rec.correctiveAction?.status !== 'open' &&
      rec.correctiveAction?.status !== 'conflicting_notices'
    ) {
      return false;
    }

    if (normalizedQuery) {
      const haystack = [
        rec.displayName,
        rec.institutionCode,
        rec.stateName,
        rec.district,
        rec.department,
        rec.typeMeta?.label,
        rec.publicOfficeSummary,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(normalizedQuery)) return false;
    }

    return true;
  });
}

export function computeSummaryMetrics(enrichedRecords) {
  return enrichedRecords.reduce(
    (acc, rec) => {
      acc.total += 1;
      if (rec.recognition?.status === 'registered') acc.registered += 1;
      if (
        rec.correctiveAction?.status === 'open' ||
        rec.correctiveAction?.status === 'conflicting_notices'
      ) {
        acc.actionAttention += 1;
      }
      if (rec.sourceHealth?.status === 'stale' || rec.sourceHealth?.status === 'unavailable') {
        acc.staleOrUnavailable += 1;
      }
      if (rec.sourceHealth?.status === 'conflicting') acc.conflicting += 1;
      return acc;
    },
    {
      total: 0,
      registered: 0,
      actionAttention: 0,
      staleOrUnavailable: 0,
      conflicting: 0,
    }
  );
}

/**
 * Resolves the responsible authority, state/district variations, required forms,
 * steps, documents, and freshness status for a given state + user scenario.
 */
export function resolveAuthorityGuidance(stateCode = 'MH', scenario = 'verify_recognition', referenceDate) {
  const profile = STATE_PROFILES.find((p) => p.code === stateCode) || STATE_PROFILES[0];
  const source = OFFICIAL_SOURCES.find((s) => s.id === profile.sourceId) || OFFICIAL_SOURCES[0];
  const sourceHealth = evaluateOfficialSourceRecord(source, referenceDate);

  const scenarioFocusMap = {
    verify_recognition: {
      id: 'verify_recognition',
      title: 'Check CCI recognition & quarterly inspection status',
      summary: `Confirm Form 28 registration status, sanctioned capacity, and the latest quarterly Form 46 inspection disclosure with ${profile.districtAuthority}.`,
      keySteps: [
        `Identify whether the institution falls under CNCP (CWC) or CCL (JJB) in ${profile.name}.`,
        'Request or inspect the current Form 28 registration validity period and sanctioned capacity — separate from any inspection summary.',
        'Check whether a quarterly District Inspection Committee visit (Section 54) is published for the last 90 days.',
        'If online disclosures are missing, stale, or conflicting, contact the district office directly rather than assuming status.',
      ],
    },
    register_or_renew: {
      id: 'register_or_renew',
      title: 'Apply for registration or renewal (Section 41)',
      summary: `Organizations operating residential child care facilities must apply via Form 27 (with NGO-DARPAN ID) for District Magistrate review and Form 28 issuance by ${profile.departmentName}.`,
      keySteps: profile.requiredSteps,
    },
    report_concern: {
      id: 'report_concern',
      title: 'Raise a child safeguarding or non-compliance concern',
      summary: `Route urgent danger to 112 / Childline 1098 first, then escalate formal institutional concerns to ${profile.stateCommission}, ${profile.districtAuthority}, or NCPCR eBaalNidan without disclosing child identities publicly.`,
      keySteps: [
        'For immediate danger, call 112. For care, protection, or suspected neglect/abuse, call Childline 1098 immediately.',
        'Do not photograph, record, or publish any identifying details about children or residents (JJ Act Sec 74).',
        `For formal institutional follow-up in ${profile.name}, notify ${profile.districtAuthority} or file via NCPCR eBaalNidan.`,
        'Ask for an official acknowledgement/docket number and keep only a masked reminder locally.',
      ],
    },
  };

  const focus = scenarioFocusMap[scenario] || scenarioFocusMap.verify_recognition;

  return {
    profile,
    source,
    sourceHealth,
    focus,
    statutoryAnchors: [
      OFFICIAL_SOURCES.find((s) => s.id === 'src_jj_act_2015'),
      OFFICIAL_SOURCES.find((s) => s.id === 'src_mission_vatsalya'),
      OFFICIAL_SOURCES.find((s) => s.id === 'src_ncpcr'),
    ].filter(Boolean),
  };
}

/**
 * Returns emergency-first safe reporting route prioritized for the chosen urgency.
 */
export function buildSafeReportingPlan(situation = 'safety_concern') {
  const isImmediate = situation === 'immediate_danger';
  const orderedIds = isImmediate
    ? ['ch_112', 'ch_1098', 'ch_sjpu', 'ch_cwc_dcpu', 'ch_ebaalnidan', 'ch_dlsa']
    : situation === 'unregistered_or_inspection'
      ? ['ch_cwc_dcpu', 'ch_ebaalnidan', 'ch_1098', 'ch_dlsa', 'ch_sjpu', 'ch_112']
      : ['ch_1098', 'ch_ebaalnidan', 'ch_cwc_dcpu', 'ch_sjpu', 'ch_dlsa', 'ch_112'];

  const channelMap = new Map(SAFE_REPORTING_CHANNELS.map((c) => [c.id, c]));
  const channels = orderedIds.map((id) => channelMap.get(id)).filter(Boolean);

  return {
    situation,
    emergencyFirst: isImmediate || situation === 'safety_concern',
    headline: isImmediate
      ? 'Call 112 right now if a child is in immediate danger'
      : situation === 'unregistered_or_inspection'
        ? 'Contact the district authority or statutory commission — do not investigate privately'
        : 'Call Childline 1098 first for care, protection, or safeguarding concerns',
    privacyReminders: [
      'Never enter, store, or post a child’s name, photo, age, school, or family details (JJ Act 2015, Section 74).',
      'Share specific facts only directly with authorized responders (112, 1098, SJPU, CWC, DCPU, NCPCR).',
      'This portal cannot submit complaints or alert authorities on your behalf.',
    ],
    channels,
  };
}

/**
 * Builds a privacy-safe JSON export payload containing only filtered public
 * sample records and stripped metadata (zero forbidden PII/rating keys).
 */
export function buildSafeExportPayload(enrichedRecords, referenceDate) {
  const exportedAt = getTodayIsoDate(referenceDate);
  const sanitizedRecords = enrichedRecords.map((rec) =>
    stripForbiddenKeys({
      id: rec.id,
      institutionCode: rec.institutionCode,
      displayName: rec.displayName,
      dataLayer: DATA_LAYERS.ILLUSTRATIVE_SAMPLE,
      institutionType: rec.institutionType,
      stateCode: rec.stateCode,
      district: rec.district,
      department: rec.department,
      recognitionStatus: rec.recognition?.status,
      inspectionStatus: rec.inspection?.status,
      lastInspectionDate: rec.inspection?.lastInspectionDate,
      correctiveActionStatus: rec.correctiveAction?.status,
      sourceHealthStatus: rec.sourceHealth?.status,
      sourceUrl: rec.provenance?.sourceUrl,
      verifiedAt: rec.provenance?.verifiedAt,
      conflictsCount: Array.isArray(rec.conflicts) ? rec.conflicts.length : 0,
    })
  );

  const payload = {
    schemaVersion: '1.0.0',
    exportedOn: exportedAt,
    dataNotice:
      'Illustrative privacy-safe sample disclosure export. Contains zero child PII, zero unsupported ratings, and no live government verification claim.',
    recordCount: sanitizedRecords.length,
    records: sanitizedRecords,
  };

  const forbidden = findForbiddenKeys(payload);
  if (forbidden.length > 0) {
    throw new Error(`Export blocked: forbidden keys detected (${forbidden.join(', ')})`);
  }

  return payload;
}

/**
 * Builds a CSV-safe summary string with formula-injection neutralization.
 */
export function buildSafeCsvExport(enrichedRecords) {
  const header = [
    'Code',
    'Display Name (Sample)',
    'State',
    'District',
    'Type',
    'Recognition Status',
    'Inspection Status',
    'Corrective Action Status',
    'Source Health',
    'Verified At',
    'Official Source URL',
  ];
  const rows = enrichedRecords.map((rec) => [
    rec.institutionCode,
    rec.displayName,
    rec.stateName,
    rec.district,
    rec.typeMeta?.label || rec.institutionType,
    rec.recognition?.status || 'unverified',
    rec.inspection?.status || 'unavailable',
    rec.correctiveAction?.status || 'not_published',
    rec.sourceHealth?.status || 'missing_provenance',
    rec.provenance?.verifiedAt || '',
    rec.provenance?.sourceUrl || '',
  ]);

  return [header, ...rows].map((row) => row.map(neutralizeCsvCell).join(',')).join('\n');
}
