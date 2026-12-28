/**
 * Pure domain logic for Wildlife Conflict Compensation Claim
 * and Forest Department Response Tracker (#6957).
 */

import {
  DOCUMENT_CHECKLIST_ITEMS,
  ESCALATION_LADDER,
  JURISDICTION_TIERS,
  OFFICIAL_SOURCES,
  REFERENCE_DATE,
  STALE_AFTER_DAYS,
  getDamageTypeById,
  getJurisdictionById,
  getStatusById,
  getZoneContextById,
} from './catalog.js';
import { redactSensitiveText, toShareableSourceUrl } from './privacy.js';
import { isValidIsoDate } from './schema.js';

const MS_PER_DAY = 86_400_000;

export function buildSourceMap(sources = OFFICIAL_SOURCES) {
  return Object.fromEntries((sources || []).map((s) => [s.id, s]));
}

export function evaluateSourceFreshness(
  lastVerifiedAt,
  referenceDate = REFERENCE_DATE,
  staleAfterDays = STALE_AFTER_DAYS
) {
  if (!isValidIsoDate(lastVerifiedAt) || !isValidIsoDate(referenceDate)) {
    return { status: 'unknown', ageDays: null, label: 'Verification date unavailable' };
  }
  const verifiedMs = Date.parse(`${lastVerifiedAt}T00:00:00Z`);
  const refMs = Date.parse(`${referenceDate}T00:00:00Z`);
  const ageDays = Math.max(0, Math.floor((refMs - verifiedMs) / MS_PER_DAY));
  if (ageDays > staleAfterDays) {
    return {
      status: 'stale',
      ageDays,
      label: `Stale (${ageDays}d old — threshold ${staleAfterDays}d)`,
    };
  }
  return {
    status: 'fresh',
    ageDays,
    label: `Checked ${ageDays}d ago`,
  };
}

export function evaluateRecordQuality(
  record,
  sourceMap = buildSourceMap(),
  referenceDate = REFERENCE_DATE,
  staleAfterDays = STALE_AFTER_DAYS
) {
  const source = record?.sourceId ? sourceMap[record.sourceId] || null : null;
  const freshness = evaluateSourceFreshness(
    record?.lastVerifiedAt || source?.lastVerifiedAt,
    referenceDate,
    staleAfterDays
  );
  const reasons = [];

  if (record?.qualityStatus === 'superseded') {
    reasons.push(
      record.supersededBy
        ? `Superseded by ${record.supersededBy}.`
        : 'Marked superseded; check newer official circular.'
    );
    return { effectiveStatus: 'superseded', freshness, reasons, source, isActionable: false };
  }

  if (record?.conflictFlag || record?.qualityStatus === 'conflicting') {
    reasons.push(
      record?.conflictDetails || 'Conflicting local vs state circular details detected; confirm in writing.'
    );
    return { effectiveStatus: 'conflicting', freshness, reasons, source, isActionable: false };
  }

  if (record?.qualityStatus === 'unavailable' || source?.status === 'unavailable') {
    reasons.push('Primary official source URL is marked unavailable; use alternate official portal or office.');
    return { effectiveStatus: 'unavailable', freshness, reasons, source, isActionable: false };
  }

  const missingRule = !String(record?.ruleVersion || '').trim();
  const missingSource = !source;
  const missingDate = freshness.status === 'unknown';
  if (
    record?.qualityStatus === 'incomplete' ||
    source?.status === 'incomplete' ||
    missingRule ||
    missingSource ||
    missingDate
  ) {
    if (missingRule) reasons.push('Missing rule/circular version.');
    if (missingSource) reasons.push('Missing linked official source reference.');
    if (missingDate) reasons.push('Missing or invalid last-verified date.');
    if (reasons.length === 0) reasons.push('Source metadata is incomplete.');
    return { effectiveStatus: 'incomplete', freshness, reasons, source, isActionable: false };
  }

  if (record?.qualityStatus === 'stale' || source?.status === 'stale' || freshness.status === 'stale') {
    reasons.push(`Verification date exceeds ${staleAfterDays} days (${freshness.label}).`);
    return { effectiveStatus: 'stale', freshness, reasons, source, isActionable: true };
  }

  return {
    effectiveStatus: 'verified',
    freshness,
    reasons: ['Reference metadata present and within freshness threshold.'],
    source,
    isActionable: true,
  };
}

export function resolveJurisdictionRouting({
  jurisdictionId = 'other',
  damageType = 'crop_damage',
  zoneContext = 'outside_pa_revenue',
  referenceDate = REFERENCE_DATE,
} = {}) {
  const sourceMap = buildSourceMap();
  const jurisdiction = getJurisdictionById(jurisdictionId);
  const damage = getDamageTypeById(damageType);
  const zone = getZoneContextById(zoneContext);

  const sources = (jurisdiction.sourceIds || [])
    .map((id) => sourceMap[id])
    .filter(Boolean)
    .map((src) => ({
      ...src,
      freshness: evaluateSourceFreshness(src.lastVerifiedAt, referenceDate),
      shareableUrl: toShareableSourceUrl(src.url),
    }));

  const warnings = [];
  if (jurisdiction.hasConflictWarning && jurisdiction.conflictNote) {
    warnings.push({ type: 'conflict', text: jurisdiction.conflictNote });
  }
  if (damage.hasOverlapWarning && damage.overlapNote) {
    warnings.push({ type: 'overlap', text: damage.overlapNote });
  }
  if (sources.some((s) => s.status === 'unavailable')) {
    warnings.push({
      type: 'unavailable',
      text: 'One or more linked state wildlife portals are currently flagged unavailable. Use the alternate official portal or written Range Office confirmation.',
    });
  }
  if (sources.some((s) => s.status === 'incomplete')) {
    warnings.push({
      type: 'incomplete',
      text: 'Direct state compensation circular metadata is incomplete in this catalog. Confirm the active circular with your DFO office.',
    });
  }
  if (sources.some((s) => s.status === 'stale' || s.freshness.status === 'stale')) {
    warnings.push({
      type: 'stale',
      text: `At least one official source was checked more than ${STALE_AFTER_DAYS} days ago. Re-verify the latest GR/circular date before relying on it.`,
    });
  }
  if (zone.sensitiveLocationRisk === 'high') {
    warnings.push({
      type: 'privacy',
      text: 'Sensitive habitat/boundary zone: do NOT post exact GPS coordinates of dens, nests, corridors, or compartments in public notes.',
    });
  }

  let routingConfidence = 'moderate';
  if (jurisdiction.id === 'other' || sources.some((s) => s.status === 'incomplete')) {
    routingConfidence = 'verify_locally';
  } else if (jurisdiction.hasConflictWarning || sources.some((s) => s.status === 'unavailable')) {
    routingConfidence = 'limited';
  } else if (sources.every((s) => s.status === 'verified' && s.freshness.status === 'fresh')) {
    routingConfidence = 'high';
  }

  const tierBreakdown = JURISDICTION_TIERS.map((tier) => {
    if (tier.id === 'state') {
      return { ...tier, specificAuthority: jurisdiction.stateDepartment };
    }
    if (tier.id === 'district') {
      return { ...tier, specificAuthority: jurisdiction.districtAuthority };
    }
    if (tier.id === 'local_body') {
      return { ...tier, specificAuthority: jurisdiction.localBodyNote };
    }
    return { ...tier, specificAuthority: tier.authorityNote };
  });

  return {
    jurisdiction,
    damage,
    zone,
    primaryOffice: damage.primaryOfficeType,
    tierBreakdown,
    sources,
    warnings,
    routingConfidence,
    disclaimer:
      'Routing guidance only — confirm the active state Government Resolution (GR) and competent division directly with the Forest Department.',
  };
}

export function buildDocumentChecklist({ damageType = 'crop_damage', zoneContext = 'outside_pa_revenue' } = {}) {
  const items = DOCUMENT_CHECKLIST_ITEMS.filter((item) => item.damageTypes.includes(damageType));
  const extraBoundaryNote =
    zoneContext === 'reserve_or_pa' || zoneContext === 'eco_sensitive_buffer' || zoneContext === 'uncertain_zone'
      ? 'Boundary check: ask the Range office to confirm whether territorial or Protected Area (PA) wildlife division holds filing authority.'
      : null;

  return {
    damageType,
    zoneContext,
    requiredCount: items.filter((i) => i.required).length,
    optionalCount: items.filter((i) => !i.required).length,
    items,
    extraBoundaryNote,
    doNotShare: [
      'Aadhaar, PAN, Voter ID, or Passport numbers',
      'Bank account numbers, IFSC codes, UPI handles, or OTPs',
      'Detailed medical diagnoses, ABHA IDs, or sensitive hospital records',
      'Exact GPS coordinates of nests, dens, endangered species, or home doors',
    ],
  };
}

export function filterResponseRecords(
  records = [],
  filters = {},
  sourceMap = buildSourceMap(),
  referenceDate = REFERENCE_DATE
) {
  const q = String(filters.search || '').trim().toLowerCase();
  return (records || [])
    .map((record) => ({
      record,
      quality: evaluateRecordQuality(record, sourceMap, referenceDate),
    }))
    .filter(({ record, quality }) => {
      if (filters.jurisdictionId && filters.jurisdictionId !== 'all' && record.jurisdictionId !== filters.jurisdictionId) {
        return false;
      }
      if (filters.damageType && filters.damageType !== 'all' && record.damageType !== filters.damageType) {
        return false;
      }
      if (filters.qualityStatus && filters.qualityStatus !== 'all' && quality.effectiveStatus !== filters.qualityStatus) {
        return false;
      }
      if (q) {
        const hay = [
          record.title,
          record.geographyLabel,
          record.authority,
          record.ruleVersion,
          record.summary,
          quality.effectiveStatus,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
}

export function computeCatalogHealth(records = [], sources = OFFICIAL_SOURCES, referenceDate = REFERENCE_DATE) {
  const sourceMap = buildSourceMap(sources);
  const byQuality = {
    verified: 0,
    stale: 0,
    incomplete: 0,
    conflicting: 0,
    unavailable: 0,
    superseded: 0,
  };
  for (const rec of records || []) {
    const q = evaluateRecordQuality(rec, sourceMap, referenceDate).effectiveStatus;
    byQuality[q] = (byQuality[q] || 0) + 1;
  }
  const freshSources = (sources || []).filter(
    (s) => s.status === 'verified' && evaluateSourceFreshness(s.lastVerifiedAt, referenceDate).status === 'fresh'
  ).length;
  const staleSources = (sources || []).filter(
    (s) => s.status === 'stale' || evaluateSourceFreshness(s.lastVerifiedAt, referenceDate).status === 'stale'
  ).length;

  return {
    totalRecords: (records || []).length,
    totalSources: (sources || []).length,
    freshSources,
    staleSources,
    byQuality,
  };
}

export function buildEscalationPlan({
  jurisdictionId = 'other',
  damageType = 'crop_damage',
  statusId = 'no_response_delay',
  referenceDate = REFERENCE_DATE,
} = {}) {
  const sourceMap = buildSourceMap();
  const jurisdiction = getJurisdictionById(jurisdictionId);
  const status = getStatusById(statusId);
  const stateRtiSource = (jurisdiction.sourceIds || [])
    .map((id) => sourceMap[id])
    .find((s) => s && /rti/i.test(s.title));
  const stateLegalSource = (jurisdiction.sourceIds || [])
    .map((id) => sourceMap[id])
    .find((s) => s && /nalsa|dlsa|legal/i.test(s.title));

  const steps = ESCALATION_LADDER.map((item) => {
    let source = item.sourceId ? sourceMap[item.sourceId] || null : null;
    if (item.step === 5 && stateRtiSource) source = stateRtiSource;
    if (item.step === 6 && stateLegalSource) source = stateLegalSource;
    const emphasized =
      (item.step === 6 && damageType === 'human_fatality') ||
      (item.step === 4 && statusId === 'no_response_delay') ||
      (item.step === 5 && (statusId === 'under_scrutiny' || statusId === 'sanctioned_awaiting_disbursement')) ||
      (item.step === 1 && statusId === 'intimated_locally');

    return {
      ...item,
      emphasized,
      source: source
        ? {
            ...source,
            freshness: evaluateSourceFreshness(source.lastVerifiedAt, referenceDate),
            shareableUrl: toShareableSourceUrl(source.url),
          }
        : null,
    };
  });

  return {
    jurisdictionName: jurisdiction.name,
    damageType,
    statusLabel: status ? status.label : 'General follow-up',
    statusGuidance: status ? status.nextStep : 'Follow written documentation steps in sequence.',
    steps,
    safetyReminder:
      'Keep escalation peaceful, factual, and documented. Never confront, chase, trap, or harm wildlife. For immediate danger to life, contact 112 directly.',
  };
}

export function buildLocalClaimExport(draft, routing, checklist) {
  const lines = [
    'WILDLIFE CONFLICT CLAIM PREPARATION NOTE (LOCAL DRAFT — UNVERIFIED)',
    'Scope: Information & navigation aid only. NOT submitted to any government office.',
    `Jurisdiction: ${routing?.jurisdiction?.name || draft?.jurisdictionId || 'Unspecified'}`,
    `Rule Version Ref: ${routing?.jurisdiction?.ruleVersion || 'Verify locally'}`,
    `Incident / Damage Type: ${routing?.damage?.label || draft?.damageType || 'Unspecified'}`,
    `Land / Boundary Context: ${routing?.zone?.label || draft?.zoneContext || 'Unspecified'}`,
    `Current Stage (Self-Reported): ${getStatusById(draft?.statusId)?.label || draft?.statusId || 'Intimated locally'}`,
    `Incident Date: ${draft?.incidentDate || 'Not entered'}`,
    `General Locality (Redacted): ${redactSensitiveText(draft?.generalLocality || 'Not entered', { max: 140, multiline: false })}`,
    `Office Contacted (Redacted): ${redactSensitiveText(draft?.officeName || 'Not entered', { max: 140, multiline: false })}`,
    `Primary Office Type: ${routing?.primaryOffice || 'Nearest Range Forest Office (RFO)'}`,
    `Factual Note (Redacted): ${redactSensitiveText(draft?.summaryNote || '', { max: 1000, multiline: true })}`,
    `Checklist Items Required: ${checklist?.requiredCount ?? 0} required / ${checklist?.optionalCount ?? 0} conditional`,
    'Tag: local_draft_unverified',
  ];
  return lines.join('\n');
}

export function buildCorrectionExport(report) {
  return [
    'SOURCE CORRECTION DRAFT (LOCAL — UNSUBMITTED)',
    'Submit via repository issue or pull request citing an official government notice.',
    `Target Source / Rule: ${redactSensitiveText(report?.targetTitle || '', { max: 180, multiline: false })}`,
    `Category: ${report?.category || 'outdated'}`,
    `Suggested Official URL: ${toShareableSourceUrl(report?.sourceUrl || '') || 'Not provided'}`,
    `Summary (Redacted): ${redactSensitiveText(report?.summary || '', { max: 1000, multiline: true })}`,
    'Tag: local_correction_draft_unsubmitted',
  ].join('\n');
}
