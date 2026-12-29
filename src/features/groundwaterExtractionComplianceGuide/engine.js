/**
 * @file engine.js
 * @description Pure deterministic workflow engine for Groundwater Extraction Permission
 * and Borewell Compliance Guide (#6876): source freshness evaluation, 4-tier jurisdiction
 * routing, validation, checklist filtering, safe export/import, and non-determination guards.
 */

import {
  ACTIVITY_TYPES,
  ASSESSMENT_ZONE_STATUSES,
  DOCUMENT_CHECKLIST_ITEMS,
  GUIDE_META,
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
  USER_CATEGORIES,
} from './catalog.js';
import {
  DRAFT_SCHEMA_VERSION,
  MAX_IMPORT_BYTES,
  escapeCsvCell,
  isOfficialGovUrl,
  redactGroundwaterNote,
  safeHttpsUrl,
} from './privacy.js';

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86400000;

/**
 * Strictly validates a YYYY-MM-DD calendar date (rejects impossible dates like 2026-02-30).
 */
export function parseIsoDate(value) {
  if (typeof value !== 'string') return null;
  const match = ISO_DATE_RE.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return dt;
}

/**
 * Computes transparent source freshness and trust status without silently hiding gaps.
 * Possible statuses: current | aging | stale | expired | conflicting | unavailable | incomplete
 */
export function evaluateSourceFreshness(source, referenceDate = GUIDE_META.lastReviewedDate) {
  if (!source || typeof source !== 'object') {
    return {
      status: 'incomplete',
      label: 'Incomplete — Missing record',
      symbol: '?',
      ageDays: null,
      isGovDomain: false,
      safeUrl: '',
      detail: 'Source record is missing or unreadable. Verify directly with the competent authority.',
    };
  }

  const safeUrl = safeHttpsUrl(source.url);
  const isGovDomain = safeUrl ? isOfficialGovUrl(safeUrl) : false;
  const refDt = parseIsoDate(referenceDate) || parseIsoDate(GUIDE_META.lastReviewedDate);
  const verifiedDt = parseIsoDate(source.lastVerifiedDate);
  const validToDt = source.validTo ? parseIsoDate(source.validTo) : null;
  const ageDays =
    verifiedDt && refDt ? Math.floor((refDt.getTime() - verifiedDt.getTime()) / MS_PER_DAY) : null;

  if (source.dataStatus === 'unavailable' || (!safeUrl && source.dataStatus !== 'incomplete')) {
    return {
      status: 'unavailable',
      label: 'Unavailable — Use fallback',
      symbol: '×',
      ageDays,
      isGovDomain,
      safeUrl: '',
      detail: source.notes || 'Official link is unavailable or removed. Use the listed fallback portal.',
    };
  }

  if (
    source.dataStatus === 'incomplete' ||
    !source.issuingAuthority ||
    !source.ruleVersion ||
    !verifiedDt
  ) {
    return {
      status: 'incomplete',
      label: 'Incomplete — Verify locally',
      symbol: '?',
      ageDays,
      isGovDomain,
      safeUrl,
      detail: 'Missing issuing authority, rule version, or last-verified date. Do not assume rules apply.',
    };
  }

  if (source.dataStatus === 'conflicting') {
    return {
      status: 'conflicting',
      label: 'Conflicting / Layered Notices',
      symbol: '!',
      ageDays,
      isGovDomain,
      safeUrl,
      detail:
        source.conflictNote ||
        'Multiple overlapping or amended notices apply. Confirm the latest controlling order with the issuing authority.',
    };
  }

  if (validToDt && refDt && validToDt.getTime() < refDt.getTime()) {
    return {
      status: 'expired',
      label: 'Expired — Check replacement',
      symbol: '×',
      ageDays,
      isGovDomain,
      safeUrl,
      detail: `Notice validity ended on ${source.validTo}. Confirm any replacement circular before acting.`,
    };
  }

  if (ageDays !== null && ageDays > GUIDE_META.staleAfterDays) {
    return {
      status: 'stale',
      label: `Outdated / Stale (${ageDays}d)`,
      symbol: '▲',
      ageDays,
      isGovDomain,
      safeUrl,
      detail: `Last verified ${ageDays} days ago (threshold ${GUIDE_META.staleAfterDays} days). Re-verify on the official portal.`,
    };
  }

  if (ageDays !== null && ageDays > GUIDE_META.agingAfterDays) {
    return {
      status: 'aging',
      label: `Review Due (${ageDays}d)`,
      symbol: '◔',
      ageDays,
      isGovDomain,
      safeUrl,
      detail: `Last verified ${ageDays} days ago. Check for recent circulars or amendments.`,
    };
  }

  return {
    status: 'current',
    label: ageDays !== null && ageDays >= 0 ? `Verified (${ageDays}d ago)` : 'Verified',
    symbol: '✓',
    ageDays,
    isGovDomain,
    safeUrl,
    detail: isGovDomain
      ? 'Strict HTTPS official .gov.in / .nic.in domain.'
      : 'HTTPS link verified; confirm host authenticity.',
  };
}

/**
 * Validates decision workflow inputs before computing routing guidance.
 */
export function validateDecisionInput(input = {}, profiles = JURISDICTION_PROFILES) {
  const errors = {};
  const validProfile = profiles.find((p) => p.id === input.stateId);
  if (!validProfile) {
    errors.stateId = 'Select a state/UT (or "Other / Unlisted State or UT").';
  } else if (
    input.districtId &&
    !validProfile.districts.some((d) => d.id === input.districtId)
  ) {
    errors.districtId = 'Select a valid district option for the chosen state.';
  }

  if (!USER_CATEGORIES.some((c) => c.id === input.userCategory)) {
    errors.userCategory = 'Select a user category.';
  }
  if (!ACTIVITY_TYPES.some((a) => a.id === input.activityType)) {
    errors.activityType = 'Select the compliance task or activity.';
  }
  if (!ASSESSMENT_ZONE_STATUSES.some((z) => z.id === input.zoneStatus)) {
    errors.zoneStatus = 'Select an assessment unit status (or "Unsure").';
  }

  const rawVol = input.dailyVolumeKld;
  if (rawVol !== '' && rawVol !== null && rawVol !== undefined) {
    const strVol = String(rawVol).trim();
    if (strVol !== '') {
      const parsed = Number(strVol);
      if (!Number.isFinite(parsed) || Number.isNaN(parsed) || parsed < 0) {
        errors.dailyVolumeKld = 'Daily extraction volume must be a non-negative number in KLD (m³/day).';
      } else if (parsed > GUIDE_META.maxDailyVolumeKld) {
        errors.dailyVolumeKld = `Enter a realistic value up to ${GUIDE_META.maxDailyVolumeKld.toLocaleString('en-IN')} KLD, or leave blank if unknown.`;
      }
    }
  }

  return {
    ok: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Produces deterministic, jurisdiction-aware routing across Central, State, District,
 * and Local-body layers without ever declaring legal eligibility, exemption, or approval.
 */
export function resolveJurisdictionRouting(
  input,
  {
    profiles = JURISDICTION_PROFILES,
    sources = OFFICIAL_SOURCES,
    referenceDate = GUIDE_META.lastReviewedDate,
  } = {},
) {
  const validation = validateDecisionInput(input, profiles);
  if (!validation.ok) {
    return { ok: false, errors: validation.errors };
  }

  const profile = profiles.find((p) => p.id === input.stateId);
  const district =
    profile.districts.find((d) => d.id === input.districtId) || profile.districts[0];

  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  const ids = new Set(profile.primarySourceIds || []);
  if (Array.isArray(district.overrideSourceIds)) {
    district.overrideSourceIds.forEach((id) => ids.add(id));
  }
  if (input.activityType === 'unauthorized_extraction_report') {
    ids.add('src-cpgrams');
    ids.add('src-ngt');
  }
  if (input.activityType === 'abandoned_borewell_closure') {
    ids.add('src-sc-2010-safety');
  }

  const applicableSources = Array.from(ids)
    .map((id) => sourceMap.get(id))
    .filter(Boolean)
    .map((src) => ({
      ...src,
      freshness: evaluateSourceFreshness(src, referenceDate),
    }));

  const warnings = [];
  const conflicts = [];
  let emergencyNotice = null;
  let volumeNote = null;

  if (profile.conflictNotice) {
    conflicts.push(profile.conflictNotice);
  }

  applicableSources.forEach((src) => {
    if (src.freshness.status === 'conflicting' && src.conflictNote) {
      if (!conflicts.includes(src.conflictNote)) conflicts.push(src.conflictNote);
    }
    if (src.freshness.status === 'stale' || src.freshness.status === 'expired') {
      warnings.push(`${src.title}: ${src.freshness.detail}`);
    }
    if (src.freshness.status === 'unavailable') {
      const fallback = src.fallbackSourceId ? sourceMap.get(src.fallbackSourceId) : null;
      warnings.push(
        `${src.title} is unavailable.${fallback ? ` Use verified fallback: ${fallback.title}.` : ''}`,
      );
    }
    if (src.freshness.status === 'incomplete') {
      warnings.push(`${src.title}: ${src.freshness.detail}`);
    }
  });

  if (
    input.activityType === 'abandoned_borewell_closure' ||
    input.activityType === 'unauthorized_extraction_report'
  ) {
    emergencyNotice = {
      number: GUIDE_META.emergencyNumber,
      title: 'Immediate physical hazard? Call 112',
      message:
        'If a child or person is trapped, or an open borewell poses immediate danger to life, contact emergency services (112) and local police/fire/district administration right away. Civic Help Setu is NOT an emergency dispatch system.',
    };
  }

  const rawVol = String(input.dailyVolumeKld ?? '').trim();
  const volumeKld = rawVol === '' ? null : Number(rawVol);
  if (volumeKld !== null) {
    if (volumeKld <= 5) {
      volumeNote =
        'Entered volume (≤ 5 KLD): Note that CGWA Amendment S.O. 1509(E) contains a 5 KLD drinking/domestic provision for certain industrial/infra/mining projects, BUT state/district/notified-area rules (e.g., Delhi, Chennai, Karnataka notified talukas, Maharashtra protection zones) may still require prior permission or registration. Verify locally.';
    } else if (volumeKld <= 10) {
      volumeNote =
        'Entered volume (5–10 KLD): Verify whether abstraction exceeds local/state domestic thresholds and whether a digital flow meter or NOC is required.';
    } else {
      volumeNote =
        'Entered volume (> 10 KLD): High-volume extraction commonly triggers NOC scrutiny, digital flow meters, piezometers/telemetry, rainwater recharge, and water audits depending on jurisdiction and assessment zone.';
    }
  }

  // Determine high-level informational routing outcome (never a legal determination!)
  let outcomeCode = 'verify_exemption_or_permission';
  let outcomeLabel = 'Verify Exemption or Permission Requirement Officially';
  let outcomeSummary =
    'Confirm your exact block/ward category, local-body notifications, and category-specific rules with the listed authorities before drilling or extracting.';

  if (profile.framework === 'incomplete_fallback') {
    outcomeCode = 'incomplete_verify_locally';
    outcomeLabel = 'Incomplete Coverage — Verify Locally';
    outcomeSummary =
      'This state/district is not fully cataloged. Civic Help Setu does not apply another jurisdiction’s rules here. Check CGWB, CGWA Bhu-Neer, and your State/District Groundwater office.';
  } else if (input.activityType === 'abandoned_borewell_closure') {
    outcomeCode = 'mandatory_safety_closure';
    outcomeLabel = 'Safety Action & Closure Certification Pathway';
    outcomeSummary =
      'Abandoned or dry borewells must be physically secured immediately, filled from bottom to ground level, and certified closed with local authorities under Supreme Court WP(C) 36/2009 orders.';
  } else if (input.activityType === 'unauthorized_extraction_report') {
    outcomeCode = 'reporting_channel';
    outcomeLabel = 'Non-Emergency Official Reporting Pathway';
    outcomeSummary =
      'Route factual, privacy-safe reports to the District Ground Water Council / Collector / local body first, then State Authority or CPGRAMS / NGT as appropriate.';
  } else if (input.activityType === 'noc_renewal_or_expansion') {
    outcomeCode = 'registration_or_renewal_check';
    outcomeLabel = 'Renewal / Modification Preparation Pathway';
    outcomeSummary =
      'Check the issuing portal’s renewal window (often 60–90 days prior to expiry), flow-meter logs, water-audit requirements, and any amended circulars.';
  } else if (
    profile.framework === 'state_led_restricted' ||
    input.zoneStatus === 'notified_restricted' ||
    input.zoneStatus === 'over_exploited' ||
    input.zoneStatus === 'critical' ||
    ['industrial_mining_infra', 'bulk_water_supplier', 'commercial_msme'].includes(
      input.userCategory,
    ) ||
    (volumeKld !== null && volumeKld > 5)
  ) {
    outcomeCode = 'prior_permission_likely_required';
    outcomeLabel = 'Prior Permission / Formal Check Typically Required';
    outcomeSummary =
      'Restricted/critical zones, restricted states (e.g., NCT of Delhi), or non-domestic/bulk extraction generally require prior permission, registration, or written confirmation from the competent authority. Verify exact applicability officially.';
  } else if (input.zoneStatus === 'unknown') {
    outcomeCode = 'verify_exemption_or_permission';
    outcomeLabel = 'Zone Status Unknown — Verify Before Acting';
    outcomeSummary =
      'Because the block/ward assessment category is unsure, do not assume exemption. Look up your exact assessment unit on CGWB or your State portal first.';
  }

  return {
    ok: true,
    profile,
    district,
    authorityStack: [
      { tier: 'central', label: 'Central Authority', detail: profile.authorityStack.central },
      { tier: 'state', label: 'State / UT Authority', detail: profile.authorityStack.state },
      { tier: 'district', label: 'District Committee / Collector', detail: profile.authorityStack.district },
      { tier: 'local_body', label: 'Local Body (ULB / Gram Panchayat)', detail: profile.authorityStack.local_body },
    ],
    outcomeCode,
    outcomeLabel,
    outcomeSummary,
    exemptionCaveat: profile.exemptionCaveat,
    conflicts,
    warnings,
    emergencyNotice,
    volumeNote,
    applicableSources,
    nonDeterminationStatement:
      'Information & navigation aid only: Civic Help Setu does not determine borewell legality, domestic exemption, NOC eligibility, fee amounts, or violations, and does not submit applications.',
  };
}

/**
 * Filters document & safety preparation items for the active jurisdiction routing.
 */
export function buildChecklistForRoute(
  input,
  sources = OFFICIAL_SOURCES,
  referenceDate = GUIDE_META.lastReviewedDate,
) {
  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  return DOCUMENT_CHECKLIST_ITEMS.filter((item) => {
    const matchesActivity = item.activities.includes(input.activityType);
    const matchesCategory =
      item.categories === 'all' || item.categories.includes(input.userCategory);
    return matchesActivity && matchesCategory;
  }).map((item) => {
    const source = sourceMap.get(item.sourceId) || null;
    return {
      ...item,
      source,
      freshness: evaluateSourceFreshness(source, referenceDate),
    };
  });
}

/**
 * Searches and filters the official sources directory cleanly.
 */
export function filterSources(
  sources = OFFICIAL_SOURCES,
  { tier = 'all', freshness = 'all', query = '' } = {},
  referenceDate = GUIDE_META.lastReviewedDate,
) {
  const needle = String(query ?? '').trim().toLowerCase();
  return sources
    .map((src) => ({ ...src, freshness: evaluateSourceFreshness(src, referenceDate) }))
    .filter((entry) => {
      if (tier !== 'all' && entry.tier !== tier) return false;
      if (freshness !== 'all' && entry.freshness.status !== freshness) return false;
      if (!needle) return true;
      const haystack = [
        entry.title,
        entry.issuingAuthority,
        entry.geography,
        entry.ruleVersion,
        entry.notes,
        entry.conflictNote,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(needle);
    });
}

/**
 * Creates a privacy-minimized JSON export of the resident's preparation workspace.
 */
export function buildDraftExportJson(state) {
  const payload = {
    schemaVersion: DRAFT_SCHEMA_VERSION,
    guideVersion: GUIDE_META.guideVersion,
    exportedAt: state.exportedAt || GUIDE_META.lastReviewedDate,
    notice: 'Unencrypted private preparation draft — delete from shared devices after use.',
    decision: {
      stateId: state.decision.stateId,
      districtId: state.decision.districtId,
      userCategory: state.decision.userCategory,
      activityType: state.decision.activityType,
      zoneStatus: state.decision.zoneStatus,
      dailyVolumeKld: state.decision.dailyVolumeKld,
    },
    checklistStatus: state.checklistStatus || {},
    caseLabel: redactGroundwaterNote(state.caseLabel || '', { max: 60, multiline: false }),
    privateNote: redactGroundwaterNote(state.privateNote || '', { max: 500, multiline: true }),
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Validates and safely restores a private draft JSON file.
 * Resets completed checklist items if guideVersion differs so residents re-verify updated rules.
 */
export function parseAndValidateDraftJson(rawText, currentGuideVersion = GUIDE_META.guideVersion) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return { ok: false, error: 'Draft file is empty.' };
  }
  const byteSize = new TextEncoder().encode(rawText).length;
  if (byteSize > MAX_IMPORT_BYTES) {
    return { ok: false, error: 'Draft file exceeds the 16 KB safety limit.' };
  }

  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: 'Draft file is not valid JSON.' };
  }

  if (
    !parsed ||
    typeof parsed !== 'object' ||
    Array.isArray(parsed) ||
    parsed.schemaVersion !== DRAFT_SCHEMA_VERSION ||
    !parsed.decision ||
    typeof parsed.decision !== 'object'
  ) {
    return { ok: false, error: 'Draft schema version is unsupported or malformed.' };
  }

  const validation = validateDecisionInput(parsed.decision);
  if (!validation.ok) {
    return {
      ok: false,
      error: 'Draft contains invalid jurisdiction or category fields.',
    };
  }

  const versionChanged = parsed.guideVersion !== currentGuideVersion;
  const safeStatuses = {};
  if (!versionChanged && parsed.checklistStatus && typeof parsed.checklistStatus === 'object') {
    const allowedIds = new Set(DOCUMENT_CHECKLIST_ITEMS.map((i) => i.id));
    for (const [k, v] of Object.entries(parsed.checklistStatus)) {
      if (allowedIds.has(k) && ['pending', 'ready', 'na'].includes(v)) {
        safeStatuses[k] = v;
      }
    }
  }

  return {
    ok: true,
    versionChanged,
    warning: versionChanged
      ? 'This draft was created with an older guide revision. Completed checklist items were reset so you re-verify updated rules.'
      : null,
    data: {
      decision: {
        stateId: parsed.decision.stateId,
        districtId: parsed.decision.districtId || '',
        userCategory: parsed.decision.userCategory,
        activityType: parsed.decision.activityType,
        zoneStatus: parsed.decision.zoneStatus,
        dailyVolumeKld: parsed.decision.dailyVolumeKld ?? '',
      },
      checklistStatus: safeStatuses,
      caseLabel: redactGroundwaterNote(parsed.caseLabel || '', { max: 60, multiline: false }),
      privateNote: redactGroundwaterNote(parsed.privateNote || '', { max: 500, multiline: true }),
    },
  };
}

/**
 * Generates a plain-text preparation summary that deliberately OMITS private notes
 * and case labels so it is safer to print or hand to an advisor/counter.
 */
export function buildPlainTextSummary(routing, checklist, checklistStatus = {}) {
  if (!routing || !routing.ok) return '';
  const lines = [
    'Civic Help Setu — Groundwater Permission & Borewell Compliance Summary',
    `Guide version: ${GUIDE_META.guideVersion} (Verified: ${GUIDE_META.lastReviewedDate})`,
    'DISCLAIMER: Informational navigation aid only — NOT an approval, legal determination, or filed application.',
    'PRIVACY: Private notes and case labels are intentionally omitted from this summary.',
    '',
    `Jurisdiction: ${routing.profile.state} · ${routing.district.label}`,
    `Outcome Guidance: ${routing.outcomeLabel}`,
    routing.outcomeSummary,
    '',
    'Four-Tier Public Authority Stack:',
    ...routing.authorityStack.map((a) => `- [${a.label}] ${a.detail}`),
    '',
  ];

  if (routing.conflicts.length > 0) {
    lines.push('Conflicts / Overlapping Notices to Verify:');
    routing.conflicts.forEach((c) => lines.push(`! ${c}`));
    lines.push('');
  }

  lines.push('Preparation Checklist:');
  checklist.forEach((item) => {
    const status = checklistStatus[item.id] || 'pending';
    const marker = status === 'ready' ? '[READY]' : status === 'na' ? '[N/A]' : '[PENDING]';
    lines.push(`${marker} ${item.title}`);
  });

  lines.push('');
  lines.push('Official Source URLs:');
  routing.applicableSources.forEach((src) => {
    const urlText = src.freshness.safeUrl || '(Unavailable — use fallback)';
    lines.push(
      `- ${src.title} | ${src.ruleVersion || 'Unspecified version'} | Verified: ${src.lastVerifiedDate || 'Unknown'} | ${urlText}`,
    );
  });

  return lines.join('\n');
}

/**
 * Exports checklist items as CSV with formula-injection neutralization and no private notes.
 */
export function buildChecklistCsv(checklist, checklistStatus = {}, routing = null) {
  const header = [
    'Jurisdiction',
    'Item ID',
    'Tier',
    'Checklist Item',
    'Status',
    'Source Authority',
    'Rule Version',
    'Last Verified',
    'Source Freshness',
    'Official URL',
  ];
  const jurisdiction = routing?.ok ? `${routing.profile.state} - ${routing.district.label}` : 'Unspecified';
  const rows = checklist.map((item) => [
    jurisdiction,
    item.id,
    item.tier,
    item.title,
    checklistStatus[item.id] || 'pending',
    item.source?.issuingAuthority || 'Unknown',
    item.source?.ruleVersion || 'Unspecified',
    item.source?.lastVerifiedDate || 'Unknown',
    item.freshness?.label || 'Unknown',
    item.freshness?.safeUrl || '',
  ]);
  return [header, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}
