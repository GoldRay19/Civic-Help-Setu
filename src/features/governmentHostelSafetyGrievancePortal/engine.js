/**
 * @file engine.js
 * @description Pure, deterministic workflow engine for Government Hostel Safety
 * and Grievance Escalation Portal Guide (#7304).
 *
 * Zero DOM dependencies, zero network calls, zero fabricated values.
 */

import {
  PORTAL_META,
  EMERGENCY_HELPLINES,
  INSTITUTION_VARIANTS,
  WORKFLOW_TOPICS,
  STATES_AND_UTS,
  OFFICIAL_SOURCES,
  DISCLOSURE_ITEMS,
  STATUS_EXPLANATIONS,
} from './catalog.js';
import {
  isValidIsoDate,
  validateCorrectionSubmission,
  validateAdminOverride,
} from './schema.js';
import {
  redactHostelText,
  detectSensitiveCategories,
  csvEscapeCell,
} from './privacy.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Computes whole days between two valid YYYY-MM-DD dates (refDate - dateStr).
 * Returns null if either date is missing or invalid.
 */
export function daysBetweenIsoDates(dateStr, referenceDateStr) {
  if (!isValidIsoDate(dateStr) || !isValidIsoDate(referenceDateStr)) return null;
  const [y1, m1, d1] = dateStr.split('-').map(Number);
  const [y2, m2, d2] = referenceDateStr.split('-').map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.floor((t2 - t1) / MS_PER_DAY);
}

/**
 * Evaluates effective freshness state of a source or disclosure item.
 * Guarantees transparent labels: verified, aging, expired, conflicting,
 * incomplete, unavailable.
 */
export function evaluateFreshness(record, referenceDate = PORTAL_META.referenceDate) {
  const effectiveRef = isValidIsoDate(referenceDate) ? referenceDate : PORTAL_META.referenceDate;
  const declared = record?.freshnessState || record?.state || 'unavailable';
  const lastVerifiedAt = record?.lastVerifiedAt ?? null;
  const ageDays = lastVerifiedAt ? daysBetweenIsoDates(lastVerifiedAt, effectiveRef) : null;

  if (declared === 'conflicting') {
    return { status: 'conflicting', badgeLabel: '[CONFLICT]', ageDays, isActionableWarning: true };
  }
  if (declared === 'unavailable') {
    return { status: 'unavailable', badgeLabel: '[UNAVAILABLE]', ageDays, isActionableWarning: true };
  }
  if (declared === 'incomplete') {
    return { status: 'incomplete', badgeLabel: '[INCOMPLETE]', ageDays, isActionableWarning: true };
  }
  if (!lastVerifiedAt || !isValidIsoDate(lastVerifiedAt)) {
    return { status: 'unavailable', badgeLabel: '[NO DATE]', ageDays: null, isActionableWarning: true };
  }
  if (ageDays !== null && ageDays < 0) {
    return { status: 'incomplete', badgeLabel: '[FUTURE DATE]', ageDays, isActionableWarning: true };
  }
  if (declared === 'expired' || (ageDays !== null && ageDays > PORTAL_META.expiredThresholdDays)) {
    return { status: 'expired', badgeLabel: '[EXPIRED]', ageDays, isActionableWarning: true };
  }
  if (declared === 'aging' || (ageDays !== null && ageDays > PORTAL_META.agingThresholdDays)) {
    return { status: 'aging', badgeLabel: '[AGING]', ageDays, isActionableWarning: true };
  }
  return { status: 'verified', badgeLabel: '[VERIFIED]', ageDays, isActionableWarning: false };
}

/**
 * Merges base OFFICIAL_SOURCES with validated administrator overrides.
 */
export function getMergedSources(adminOverrides = [], referenceDate = PORTAL_META.referenceDate) {
  const overrideMap = new Map();
  if (Array.isArray(adminOverrides)) {
    for (const ov of adminOverrides) {
      if (ov?.targetType === 'source' && ov?.targetId) {
        overrideMap.set(ov.targetId, ov);
      }
    }
  }

  return OFFICIAL_SOURCES.map((src) => {
    const ov = overrideMap.get(src.id);
    const merged = ov
      ? {
          ...src,
          sourceUrl: ov.sourceUrl || src.sourceUrl,
          lastVerifiedAt: ov.lastVerifiedAt || src.lastVerifiedAt,
          freshnessState: ov.status || src.freshnessState,
          jurisdiction: ov.jurisdiction || src.jurisdiction,
          notes: ov.note ? `${src.notes} [Admin override: ${ov.note}]` : src.notes,
          hasAdminOverride: true,
          overrideMeta: {
            reviewerRole: ov.reviewerRole,
            updatedAt: ov.updatedAt,
          },
        }
      : { ...src, hasAdminOverride: false, overrideMeta: null };

    return {
      ...merged,
      freshness: evaluateFreshness(merged, referenceDate),
    };
  });
}

/**
 * Merges base DISCLOSURE_ITEMS with validated administrator overrides and
 * attaches resolved official source metadata.
 */
export function getMergedDisclosures(adminOverrides = [], referenceDate = PORTAL_META.referenceDate) {
  const sources = getMergedSources(adminOverrides, referenceDate);
  const sourceById = new Map(sources.map((s) => [s.id, s]));
  const overrideMap = new Map();

  if (Array.isArray(adminOverrides)) {
    for (const ov of adminOverrides) {
      if (ov?.targetType === 'disclosure' && ov?.targetId) {
        overrideMap.set(ov.targetId, ov);
      }
    }
  }

  return DISCLOSURE_ITEMS.map((item) => {
    const ov = overrideMap.get(item.id);
    const source = sourceById.get(item.sourceId) || null;
    const merged = ov
      ? {
          ...item,
          value: ov.note ? `${item.value} [Admin update: ${ov.note}]` : item.value,
          lastVerifiedAt: ov.lastVerifiedAt || item.lastVerifiedAt,
          state: ov.status || item.state,
          jurisdiction: ov.jurisdiction || item.jurisdiction,
          overrideSourceUrl: ov.sourceUrl || '',
          hasAdminOverride: true,
          overrideMeta: {
            reviewerRole: ov.reviewerRole,
            updatedAt: ov.updatedAt,
          },
        }
      : { ...item, overrideSourceUrl: '', hasAdminOverride: false, overrideMeta: null };

    const effectiveSourceUrl = merged.overrideSourceUrl || source?.sourceUrl || '';
    const effectiveTitle = source?.title || 'Official Source Reference';
    const effectiveAuthority = source?.authority || 'Not specified';

    // If linked source is expired/conflicting/unavailable and item itself claims verified, surface warning
    const itemFreshness = evaluateFreshness(
      {
        freshnessState: merged.state,
        lastVerifiedAt: merged.lastVerifiedAt,
      },
      referenceDate,
    );

    const effectiveFreshness =
      !(merged.hasAdminOverride && merged.overrideSourceUrl) &&
      source &&
      itemFreshness.status === 'verified' &&
      ['expired', 'conflicting', 'unavailable'].includes(source.freshness.status)
        ? source.freshness
        : itemFreshness;

    return {
      ...merged,
      sourceTitle: effectiveTitle,
      sourceAuthority: effectiveAuthority,
      sourceUrl: effectiveSourceUrl,
      freshness: effectiveFreshness,
    };
  });
}

/**
 * Builds the competent authority chain and confidential escalation ladder
 * tailored to institution variant, state/UT, urban/rural area, topic, and safety flags.
 */
export function buildAuthorityChain({
  variant,
  stateRecord,
  areaType,
  topic,
  residentProfile,
  confidentialMode,
  retaliationRisk,
  immediateSafetyThreat,
}) {
  const bypassLocalDesk = Boolean(confidentialMode || retaliationRisk || immediateSafetyThreat);
  const isMinor = residentProfile === 'minor_student' || variant.id === 'residential_school_emrs';
  const isWoman = residentProfile === 'woman_resident' || variant.id === 'womens_working_hostel';

  const steps = [];

  if (immediateSafetyThreat) {
    steps.push({
      tier: 'Emergency (Immediate)',
      authority: 'Emergency Response Support System (112) / Fire (101) / Ambulance (108)',
      role: 'Immediate life-safety response. Do not wait for hostel administration approval.',
      portalUrl: 'https://112.gov.in/',
      jurisdiction: 'All India (24x7)',
      confidentialNote: 'State only the location and immediate danger.',
      bypassed: false,
      priority: 'critical',
    });
  }

  // Tier 1: Campus / Local Desk (marked bypassed if confidential / retaliation risk)
  const localDeskLabel =
    areaType === 'rural'
      ? 'Hostel Warden / Superintendent & Gram Panchayat / Block Welfare Supervisor'
      : 'Hostel Warden / Superintendent & ULB Sanitary / Building Safety Officer';

  steps.push({
    tier: '1. Campus / Local Desk',
    authority: localDeskLabel,
    role: bypassLocalDesk
      ? 'Marked OPTIONAL / BYPASSED due to confidential, retaliation-risk, or immediate-danger selection.'
      : 'First-instance written acknowledgement, room/allotment clarifications, and routine maintenance.',
    portalUrl: stateRecord.hostelPortalUrl,
    jurisdiction: `${stateRecord.label} (${areaType === 'rural' ? 'Rural' : 'Urban'})`,
    confidentialNote: bypassLocalDesk
      ? 'You may skip this desk directly when anonymity or safety requires it.'
      : 'Keep a dated copy of any written complaint or register entry.',
    bypassed: bypassLocalDesk,
    priority: bypassLocalDesk ? 'skipped' : 'standard',
  });

  // Tier 2: Institutional / District Oversight
  let districtAuthority = 'District Social Welfare / Tribal / Education Officer & District Collector';
  let districtUrl = stateRecord.welfareUrl;
  if (variant.id === 'university_public_hostel') {
    districtAuthority = 'University Grievance Redressal Committee (GRC) & Ombudsperson';
    districtUrl = 'https://samadhaan.ugc.ac.in/';
  } else if (variant.id === 'iti_polytechnic_hostel') {
    districtAuthority = 'Institute Principal & State Directorate of Technical / Vocational Education';
    districtUrl = 'https://www.education.gov.in/';
  } else if (isMinor) {
    districtAuthority = 'District Child Protection Unit (DCPU) & District Education / Tribal Officer';
    districtUrl = 'https://wcd.gov.in/';
  } else if (isWoman) {
    districtAuthority = 'District Women & Child Development Officer / Internal Complaints Committee';
    districtUrl = 'https://missionshakti.wcd.gov.in/';
  }

  steps.push({
    tier: '2. Institutional / District Oversight',
    authority: districtAuthority,
    role: 'Independent review of unresolved complaints, allotment objections, fee disputes, and safety audits.',
    portalUrl: districtUrl,
    jurisdiction: `${stateRecord.label} — District / Institution`,
    confidentialNote:
      confidentialMode || retaliationRisk
        ? 'Request confidential handling in writing; avoid sharing unnecessary personal details in open emails.'
        : 'Cite the date of your earlier written submission and the official rule/circular.',
    bypassed: false,
    priority: 'standard',
  });

  // Tier 3: Sector-Specific & Confidential Regulators
  if (topic.id === 'safety' || isMinor || isWoman || bypassLocalDesk) {
    if (isMinor) {
      steps.push({
        tier: '3. Safeguarding Channel (Minor)',
        authority: 'Child Helpline 1098 & State/National Child Rights Commission',
        role: 'Immediate safeguarding support for residents under 18.',
        portalUrl: 'https://wcd.gov.in/',
        jurisdiction: 'All India',
        confidentialNote: 'Supports confidential assistance for minors.',
        bypassed: false,
        priority: 'high',
      });
    }
    if (isWoman) {
      steps.push({
        tier: '3. Women Safety Commission',
        authority: 'Women Helpline 181 & National Commission for Women (NCW)',
        role: 'Confidential support and statutory complaint tracking for harassment or unsafe hostel conditions.',
        portalUrl: 'https://ncwapps.nic.in/',
        jurisdiction: 'All India',
        confidentialNote: 'Prefer direct official portal submission — do not share case details in Civic Help Setu.',
        bypassed: false,
        priority: 'high',
      });
    }
    if (variant.id === 'university_public_hostel' || variant.id === 'iti_polytechnic_hostel') {
      steps.push({
        tier: '3. Anti-Ragging Monitoring Cell',
        authority: 'UGC National Anti-Ragging Helpline (1800-180-5522)',
        role: 'Dedicated 24x7 anti-ragging escalation supporting anonymous complaints.',
        portalUrl: 'https://antiragging.in/',
        jurisdiction: 'All India (Higher / Technical Ed)',
        confidentialNote: 'Explicitly supports anonymous reporting if retaliation is feared.',
        bypassed: false,
        priority: 'high',
      });
    }
  }

  if (topic.id === 'facilities') {
    steps.push({
      tier: '3. Food & Hygiene Regulator',
      authority: 'FSSAI Food Safety Connect (for mess/catering hygiene)',
      role: 'Consumer reporting channel for unsafe or adulterated hostel mess food.',
      portalUrl: 'https://foodsafetyconnect.fssai.gov.in/',
      jurisdiction: 'All India',
      confidentialNote: 'Describe hygiene conditions and date without uploading resident names.',
      bypassed: false,
      priority: 'standard',
    });
  }

  // Tier 4: State / Central Grievance Portals
  steps.push({
    tier: '4. State Public Grievance Portal',
    authority: stateRecord.grievancePortalLabel,
    role:
      stateRecord.status === 'verified'
        ? 'Official state-level escalation portal for state-run hostels and welfare departments.'
        : 'Partial or unmapped state coverage — verify the correct department portal via the National Directory.',
    portalUrl: stateRecord.grievancePortalUrl,
    jurisdiction: stateRecord.label,
    confidentialNote: 'Record your official portal receipt privately offline.',
    bypassed: false,
    priority: 'standard',
  });

  steps.push({
    tier: '5. Central / Statutory Escalation',
    authority:
      variant.id === 'university_public_hostel'
        ? 'UGC e-Samadhaan / CPGRAMS (central institutions) / NHRC / NALSA'
        : 'CPGRAMS (central bodies only) / NHRC / NALSA (free legal aid)',
    role: 'Central oversight for UGC institutions, central government schemes, severe rights violations, or free legal aid.',
    portalUrl:
      variant.id === 'university_public_hostel' ? 'https://samadhaan.ugc.ac.in/' : 'https://pgportal.gov.in/',
    jurisdiction: 'All India (Statutory Scope Applies)',
    confidentialNote: 'CPGRAMS does not cover state-only hostel disputes — use State Portal instead.',
    bypassed: false,
    priority: 'standard',
  });

  return steps;
}

/**
 * Resolves the complete citizen workflow plan for the selected parameters.
 */
export function resolveWorkflowPlan(input = {}, adminOverrides = []) {
  const variant =
    INSTITUTION_VARIANTS.find((v) => v.id === input.institutionVariantId) || INSTITUTION_VARIANTS[0];
  const stateRecord = STATES_AND_UTS.find((s) => s.id === input.stateId) || STATES_AND_UTS[0];
  const topic = WORKFLOW_TOPICS.find((t) => t.id === input.topicId) || WORKFLOW_TOPICS[0];
  const areaType = input.areaType === 'rural' ? 'rural' : 'urban';
  const residentProfile = ['adult_student', 'minor_student', 'woman_resident', 'pwd_resident'].includes(
    input.residentProfile,
  )
    ? input.residentProfile
    : 'adult_student';

  const confidentialMode = Boolean(input.confidentialMode);
  const retaliationRisk = Boolean(input.retaliationRisk);
  const immediateSafetyThreat = Boolean(input.immediateSafetyThreat);
  const referenceDate = isValidIsoDate(input.referenceDate)
    ? input.referenceDate
    : PORTAL_META.referenceDate;

  const daysNum =
    input.daysWaiting === '' || input.daysWaiting === null || input.daysWaiting === undefined
      ? null
      : Number(input.daysWaiting);
  const validDaysWaiting =
    daysNum !== null && Number.isFinite(daysNum) && daysNum >= 0 && daysNum <= 3650 ? daysNum : null;
  const daysWaitingInvalid =
    input.daysWaiting !== '' &&
    input.daysWaiting !== null &&
    input.daysWaiting !== undefined &&
    validDaysWaiting === null;

  const mergedDisclosures = getMergedDisclosures(adminOverrides, referenceDate);
  const relevantDisclosures = mergedDisclosures.filter(
    (d) =>
      d.topicIds.includes(topic.id) &&
      d.institutionVariantIds.includes(variant.id),
  );

  const mergedSources = getMergedSources(adminOverrides, referenceDate);
  const relevantSourceIds = new Set([
    ...variant.sourceIds,
    ...stateRecord.sourceIds,
    ...relevantDisclosures.map((d) => d.sourceId),
  ]);
  const relevantSources = mergedSources.filter((s) => relevantSourceIds.has(s.id));

  const authorityChain = buildAuthorityChain({
    variant,
    stateRecord,
    areaType,
    topic,
    residentProfile,
    confidentialMode,
    retaliationRisk,
    immediateSafetyThreat,
  });

  const checklist = topic.documents.map((text, idx) => ({
    id: `${topic.id}_doc_${idx + 1}`,
    label: text,
  }));

  if (residentProfile === 'pwd_resident') {
    checklist.push({
      id: `${topic.id}_doc_pwd`,
      label: 'Written reasonable-accommodation note (ramp, ground-floor room, accessible toilet, or caregiver needs).',
    });
  }
  if (confidentialMode || retaliationRisk) {
    checklist.push({
      id: `${topic.id}_doc_conf`,
      label: 'Confidentiality request summary citing preferred anonymous or external-regulator contact channel.',
    });
  }

  const activeStatus =
    STATUS_EXPLANATIONS.find((s) => s.code === input.statusCode) || STATUS_EXPLANATIONS[0];

  const transparencyWarnings = [];
  if (stateRecord.status === 'unavailable') {
    transparencyWarnings.push(
      `${stateRecord.label}: State-specific hostel and grievance portals are unavailable in this catalog. Use the National Directory fallback and verify directly on .gov.in/.nic.in.`,
    );
  }
  if (stateRecord.status === 'incomplete') {
    transparencyWarnings.push(
      `${stateRecord.label}: State mapping is incomplete — confirm the current state grievance portal URL via the official directory.`,
    );
  }
  if (relevantDisclosures.some((d) => d.freshness.status === 'expired')) {
    transparencyWarnings.push(
      'One or more relevant disclosures are marked [EXPIRED] (older than 180 days). Do not rely on expired rules or fee schedules.',
    );
  }
  if (relevantDisclosures.some((d) => d.freshness.status === 'conflicting')) {
    transparencyWarnings.push(
      'One or more relevant disclosures show [CONFLICT] between authority notices. Request written clarification or notify both desks.',
    );
  }
  if (relevantDisclosures.some((d) => d.freshness.status === 'unavailable')) {
    transparencyWarnings.push(
      'Exact fees, deposits, and admission deadlines are institution-specific and marked [UNAVAILABLE] rather than estimated.',
    );
  }
  if (validDaysWaiting !== null && validDaysWaiting >= 30) {
    transparencyWarnings.push(
      `You indicated waiting ${validDaysWaiting} day(s). Because response SLAs vary by state/institution, consider escalating in writing to the next oversight tier.`,
    );
  }

  return {
    meta: { ...PORTAL_META, referenceDate },
    variant,
    stateRecord,
    topic,
    areaType,
    residentProfile,
    confidentialMode,
    retaliationRisk,
    immediateSafetyThreat,
    validDaysWaiting,
    daysWaitingInvalid,
    activeStatus,
    emergencyHelplines: EMERGENCY_HELPLINES,
    authorityChain,
    disclosures: relevantDisclosures,
    sources: relevantSources,
    checklist,
    stages: topic.stages,
    transparencyWarnings,
  };
}

/**
 * Computes source & governance KPIs for the Transparency Ledger and Admin Console.
 */
export function computeGovernanceMetrics({
  adminOverrides = [],
  correctionReports = [],
  referenceDate = PORTAL_META.referenceDate,
} = {}) {
  const sources = getMergedSources(adminOverrides, referenceDate);
  const counts = {
    totalSources: sources.length,
    verified: 0,
    aging: 0,
    expired: 0,
    conflicting: 0,
    incomplete: 0,
    unavailable: 0,
    illustrativeDemo: 0,
    withOverrides: 0,
    pendingReports: 0,
    totalReports: Array.isArray(correctionReports) ? correctionReports.length : 0,
  };

  for (const s of sources) {
    if (s.dataKind === 'illustrative_demo') counts.illustrativeDemo += 1;
    if (s.hasAdminOverride) counts.withOverrides += 1;
    if (counts[s.freshness.status] !== undefined) counts[s.freshness.status] += 1;
  }

  if (Array.isArray(correctionReports)) {
    counts.pendingReports = correctionReports.filter((r) => r.status === 'pending').length;
  }

  return counts;
}

/**
 * Builds a validated, PII-blocked local correction report entry.
 */
export function buildCorrectionReportDraft(input, nowIso = '2026-12-29T00:00:00.000Z') {
  const validation = validateCorrectionSubmission(input);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors, blockedCategories: [], report: null };
  }

  const combinedText = `${validation.cleaned.jurisdictionScope}\n${validation.cleaned.summary}`;
  const blockedCategories = detectSensitiveCategories(combinedText);
  if (blockedCategories.length > 0) {
    return {
      ok: false,
      errors: [
        `Sensitive personal data detected (${blockedCategories.join(', ')}). Remove personal identifiers before creating a report — values are NOT echoed or saved.`,
      ],
      blockedCategories,
      report: null,
    };
  }

  const id = `corr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  return {
    ok: true,
    errors: [],
    blockedCategories: [],
    report: {
      id,
      ...validation.cleaned,
      status: 'pending',
      submittedAt: nowIso,
      triageNote: '',
      triagedAt: '',
    },
  };
}

/**
 * Builds a validated administrator override entry for the local maintenance console.
 */
export function buildAdminOverrideRecord(input, nowIso = '2026-12-29T00:00:00.000Z') {
  const validation = validateAdminOverride(input);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors, override: null };
  }

  const blocked = detectSensitiveCategories(`${validation.cleaned.note}\n${validation.cleaned.jurisdiction}`);
  if (blocked.length > 0) {
    return {
      ok: false,
      errors: [
        `Remove personal identifiers (${blocked.join(', ')}) from administrator notes before saving.`,
      ],
      override: null,
    };
  }

  return {
    ok: true,
    errors: [],
    override: {
      id: `ovr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      ...validation.cleaned,
      updatedAt: nowIso,
    },
  };
}

/**
 * Filters official sources by query, freshness status, and dataKind.
 */
export function filterSources(sources, { query = '', status = 'all', dataKind = 'all' } = {}) {
  const q = query.trim().toLowerCase();
  return sources.filter((src) => {
    if (status !== 'all' && src.freshness.status !== status) return false;
    if (dataKind !== 'all' && src.dataKind !== dataKind) return false;
    if (!q) return true;
    const haystack = `${src.title} ${src.authority} ${src.jurisdiction} ${src.ownerRole} ${src.notes}`.toLowerCase();
    return haystack.includes(q);
  });
}

/**
 * Exports a redacted plain-text summary of the citizen's routed workflow.
 */
export function buildRedactedTextExport(plan, state = {}) {
  const checkedSet = new Set(Array.isArray(state.checkedDocIds) ? state.checkedDocIds : []);
  const completedSet = new Set(Array.isArray(state.completedStageIds) ? state.completedStageIds : []);
  const lines = [
    'Civic Help Setu — Government Hostel Safety & Grievance Guide (Redacted Local Summary)',
    'NOTICE: Independent informational aid only. Not a government filing or guarantee of outcome.',
    `Reference Date: ${plan.meta.referenceDate}`,
    `Institution Variant: ${plan.variant.label}`,
    `State/UT: ${plan.stateRecord.label} (${plan.areaType})`,
    `Topic: ${plan.topic.label}`,
    `Confidential / Retaliation-Safe Routing: ${plan.confidentialMode || plan.retaliationRisk ? 'YES' : 'NO'}`,
    '',
    '--- Competent Authority Chain ---',
    ...plan.authorityChain.map(
      (s) => `- ${s.tier}: ${s.authority} [${s.jurisdiction}]${s.bypassed ? ' (BYPASSED/OPTIONAL)' : ''} -> ${s.portalUrl}`,
    ),
    '',
    '--- Document & Evidence Checklist ---',
    ...plan.checklist.map((item) => `[${checkedSet.has(item.id) ? 'x' : ' '}] ${item.label}`),
    '',
    '--- Follow-Up Stages ---',
    ...plan.stages.map((st) => `[${completedSet.has(st.id) ? 'x' : ' '}] ${st.title}: ${st.detail}`),
    '',
    '--- Disclosures & Source Provenance ---',
    ...plan.disclosures.map(
      (d) =>
        `- ${d.freshness.badgeLabel} ${d.label}: ${d.value} | Jurisdiction: ${d.jurisdiction} | Last verified: ${d.lastVerifiedAt || 'Not verified'} | Source: ${d.sourceUrl}`,
    ),
    '',
    '--- Redacted Personal Notes ---',
    redactHostelText(state.notes || '(none)'),
  ];
  return lines.join('\n');
}

/**
 * Exports official sources ledger as formula-safe CSV.
 */
export function buildSourcesCsvExport(sources = []) {
  const header = [
    'ID',
    'Title',
    'Authority',
    'Jurisdiction',
    'Status',
    'Last Verified',
    'Data Kind',
    'Owner Role',
    'Review Cadence (Days)',
    'Official URL',
  ]
    .map(csvEscapeCell)
    .join(',');

  const rows = sources.map((s) =>
    [
      s.id,
      s.title,
      s.authority,
      s.jurisdiction,
      s.freshness?.status || s.freshnessState,
      s.lastVerifiedAt || 'not_verified',
      s.dataKind,
      s.ownerRole,
      s.reviewCadenceDays,
      s.sourceUrl,
    ]
      .map(csvEscapeCell)
      .join(','),
  );

  return [header, ...rows].join('\n');
}
