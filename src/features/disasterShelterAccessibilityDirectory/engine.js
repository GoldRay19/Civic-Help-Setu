/**
 * Pure domain logic for Disaster Shelter Accessibility, Capacity and
 * Essential-Service Directory (#6961).
 */

import {
  ACCESSIBILITY_PRIORITIES,
  BODY_TYPES,
  CAPACITY_STATE_META,
  CATALOG_REFERENCE_DATE,
  DOCUMENT_CHECKLIST_ITEMS,
  ESCALATION_LADDER,
  FRESHNESS_MAX_AGE_DAYS,
  HAZARD_CONTEXTS,
  OFFICIAL_SOURCES,
  PROCESS_STAGES,
  SHELTER_DIRECTORY_DEMO,
  STATES_UT,
  TIER_META,
} from './catalog.js';
import {
  detectShelterSensitiveData,
  redactShelterSensitiveText,
  safeStrippedUrl,
} from './privacy.js';
import {
  isValidIsoDate,
  validateCorrectionReport,
} from './schema.js';
import { sanitizePlainText } from '../../utils/safeContent.js';

const MS_PER_DAY = 86_400_000;

/**
 * Computes age in whole days between two ISO YYYY-MM-DD dates (UTC).
 */
export function daysBetweenIsoDates(olderIso, referenceIso = CATALOG_REFERENCE_DATE) {
  if (!isValidIsoDate(olderIso) || !isValidIsoDate(referenceIso)) return null;
  const older = Date.parse(`${olderIso}T00:00:00Z`);
  const newer = Date.parse(`${referenceIso}T00:00:00Z`);
  return Math.floor((newer - older) / MS_PER_DAY);
}

/**
 * Evaluates effective freshness state.
 * Preserves explicit `conflicting`, `unavailable`, and `incomplete` states;
 * upgrades `verified` records older than 180 days to `outdated`.
 */
export function evaluateSourceStatus(
  record,
  { referenceDate = CATALOG_REFERENCE_DATE, maxAgeDays = FRESHNESS_MAX_AGE_DAYS } = {},
) {
  if (!record || typeof record !== 'object') {
    return {
      effectiveState: 'unavailable',
      ageDays: null,
      isStale: true,
      needsWarning: true,
      reason: 'Missing source record metadata.',
    };
  }

  const ageDays = daysBetweenIsoDates(record.lastVerifiedAt, referenceDate);
  const declared = record.freshnessState || 'incomplete';

  if (declared === 'conflicting') {
    return {
      effectiveState: 'conflicting',
      ageDays,
      isStale: ageDays !== null && ageDays > maxAgeDays,
      needsWarning: true,
      reason: 'Multiple official records disagree; verify directly with the district or local authority.',
    };
  }
  if (declared === 'unavailable') {
    return {
      effectiveState: 'unavailable',
      ageDays,
      isStale: ageDays !== null && ageDays > maxAgeDays,
      needsWarning: true,
      reason: 'Public or live status feed is currently unavailable.',
    };
  }
  if (declared === 'incomplete') {
    return {
      effectiveState: 'incomplete',
      ageDays,
      isStale: ageDays !== null && ageDays > maxAgeDays,
      needsWarning: true,
      reason: 'One or more accessibility, capacity, or utility fields are missing from official records.',
    };
  }
  if (ageDays === null || ageDays > maxAgeDays || declared === 'outdated') {
    return {
      effectiveState: 'outdated',
      ageDays,
      isStale: true,
      needsWarning: true,
      reason:
        ageDays === null
          ? 'Verification date is invalid or missing.'
          : `Last verified ${ageDays} days ago (exceeds ${maxAgeDays}-day review cycle).`,
    };
  }

  return {
    effectiveState: 'verified',
    ageDays,
    isStale: false,
    needsWarning: false,
    reason: `Verified ${Math.max(0, ageDays)} day(s) ago within the ${maxAgeDays}-day review window.`,
  };
}

/**
 * Evaluates a shelter capacity snapshot without fabricating live availability.
 */
export function evaluateShelterCapacity(
  shelter,
  { referenceDate = CATALOG_REFERENCE_DATE } = {},
) {
  const cap = shelter?.capacity || { state: 'unavailable' };
  const sourceStatus = evaluateSourceStatus(shelter, { referenceDate });
  let effectiveState = cap.state || 'unavailable';

  if (sourceStatus.effectiveState === 'outdated' && effectiveState === 'reported_available') {
    effectiveState = 'outdated';
  }
  if (sourceStatus.effectiveState === 'conflicting') {
    effectiveState = 'conflicting';
  }

  const meta = CAPACITY_STATE_META[effectiveState] || CAPACITY_STATE_META.unavailable;
  const remainingEstimate =
    effectiveState !== 'conflicting' &&
    effectiveState !== 'outdated' &&
    effectiveState !== 'unavailable' &&
    typeof cap.usableFloorEstimate === 'number' &&
    typeof cap.reportedOccupancy === 'number'
      ? Math.max(0, cap.usableFloorEstimate - cap.reportedOccupancy)
      : null;

  return {
    effectiveState,
    label: meta.label,
    code: meta.code,
    tone: meta.tone,
    guidanceNote: meta.note,
    designRated: typeof cap.designRated === 'number' ? cap.designRated : null,
    usableFloorEstimate:
      typeof cap.usableFloorEstimate === 'number' ? cap.usableFloorEstimate : null,
    accessibleSpaces: typeof cap.accessibleSpaces === 'number' ? cap.accessibleSpaces : null,
    reportedOccupancy:
      typeof cap.reportedOccupancy === 'number' ? cap.reportedOccupancy : null,
    remainingEstimate,
    snapshotNote: sanitizePlainText(cap.note ?? '', { max: 400, multiline: false }),
    isLiveConfirmed: false,
  };
}

/**
 * Resolves the four-tier authority pathway (central → state → district →
 * local body) for a resident's jurisdiction and need.
 */
export function resolveAuthorityPathway({
  stateId = 'all_india',
  bodyType = 'municipal_corp',
  hazardId = 'flood_cyclone',
  priorityId = 'mobility_wheelchair',
  referenceDate = CATALOG_REFERENCE_DATE,
} = {}) {
  const state = STATES_UT.find((s) => s.id === stateId) || STATES_UT[0];
  const body = BODY_TYPES.find((b) => b.id === bodyType) || BODY_TYPES[0];
  const hazard = HAZARD_CONTEXTS.find((h) => h.id === hazardId) || HAZARD_CONTEXTS[0];
  const priority =
    ACCESSIBILITY_PRIORITIES.find((p) => p.id === priorityId) || ACCESSIBILITY_PRIORITIES[0];

  const primaryTier =
    body.id === 'revenue_camp' || hazard.id === 'landslide_flashflood'
      ? 'district'
      : 'local_body';

  const uncertaintyFlags = [];
  if (state.id === 'all_india') {
    uncertaintyFlags.push(
      'No specific state selected: verify your state SDMA and district portal before relying on local shelter lists.',
    );
  }
  if (body.id === 'cantonment') {
    uncertaintyFlags.push(
      'Cantonment boards operate separately from neighbouring municipalities; cross-check relief coordination with the DDMA.',
    );
  }
  if (body.id === 'autonomous_tribal') {
    uncertaintyFlags.push(
      'Autonomous district council and state/district revenue notices can overlap; confirm which body controls activation and repairs.',
    );
  }
  if (priority.id === 'medical_chronic') {
    uncertaintyFlags.push(
      'General shelters rarely provide ICU-grade equipment or uninterrupted medical oxygen. Confirm health-facility fallback options locally.',
    );
  }
  if (priority.id === 'service_animal_pet') {
    uncertaintyFlags.push(
      'No single national shelter pet-entry rule applies uniformly. Verify entry rules for service animals and household pets directly.',
    );
  }

  const provenance = {
    authority: `${body.localAuthority} · DDMA · ${state.sdmaAuthority}`,
    sourceUrl: safeStrippedUrl(state.sdmaUrl),
    lastVerifiedAt: referenceDate,
    geography: `${state.name} — ${body.label}`,
    ruleVersion: state.ruleVersion,
    freshnessState: state.id === 'all_india' ? 'incomplete' : 'verified',
  };

  return {
    state,
    body,
    hazard,
    priority,
    primaryTier,
    primaryTierMeta: TIER_META[primaryTier],
    tiers: [
      { ...TIER_META.central, authority: 'NDMA / SACHET / DePwD / MHA', url: 'https://ndma.gov.in/' },
      { ...TIER_META.state, authority: state.sdmaAuthority, url: safeStrippedUrl(state.sdmaUrl) },
      { ...TIER_META.district, authority: `District Collector / DDMA (${state.name})`, url: 'https://www.india.gov.in/official-website-states-and-union-territories' },
      { ...TIER_META.local_body, authority: body.localAuthority, url: safeStrippedUrl(state.sdmaUrl) },
    ],
    separationNotices: [
      'Civic Help Setu is an information and navigation aid only — NOT a government service, legal determination, or emergency dispatch system.',
      'Viewing a directory entry does NOT reserve a bed, confirm live open status, or guarantee shelter accommodation.',
      'In immediate life-safety danger, contact local official emergency control rooms or dial 112.',
    ],
    uncertaintyFlags,
    provenance,
  };
}

/**
 * Filters illustrative shelter directory records safely with sanitized search.
 */
export function filterShelters(
  shelters = SHELTER_DIRECTORY_DEMO,
  {
    stateId = 'all',
    bodyType = 'all',
    hazardId = 'all',
    accessibilityFeature = 'all',
    essentialService = 'all',
    freshnessState = 'all',
    query = '',
    referenceDate = CATALOG_REFERENCE_DATE,
  } = {},
) {
  const safeQuery = redactShelterSensitiveText(query, { max: 100, multiline: false })
    .toLowerCase()
    .trim();

  return shelters.filter((shelter) => {
    const status = evaluateSourceStatus(shelter, { referenceDate });
    if (stateId !== 'all' && stateId !== 'all_india' && shelter.stateId !== stateId) {
      return false;
    }
    if (bodyType !== 'all' && shelter.bodyType !== bodyType) {
      return false;
    }
    if (hazardId !== 'all' && !shelter.hazardTypes.includes(hazardId)) {
      return false;
    }
    if (accessibilityFeature !== 'all') {
      const val = shelter.accessibility?.[accessibilityFeature];
      if (val !== 'yes' && val !== 'partial' && val !== 'separate_zone') return false;
    }
    if (essentialService !== 'all') {
      const val = shelter.essentialServices?.[essentialService];
      if (val !== 'available' && val !== 'limited' && val !== 'on_call') return false;
    }
    if (freshnessState !== 'all' && status.effectiveState !== freshnessState) {
      return false;
    }
    if (safeQuery) {
      const haystack = [
        shelter.name,
        shelter.districtLabel,
        shelter.localBodyLabel,
        shelter.geography,
        shelter.authority,
        shelter.dataGapNote,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(safeQuery)) return false;
    }
    return true;
  });
}

/**
 * Filters official sources by tier, freshness state, and search text.
 */
export function filterSources(
  sources = OFFICIAL_SOURCES,
  { tier = 'all', freshness = 'all', query = '', referenceDate = CATALOG_REFERENCE_DATE } = {},
) {
  const safeQuery = redactShelterSensitiveText(query, { max: 100, multiline: false })
    .toLowerCase()
    .trim();

  return sources.filter((src) => {
    const status = evaluateSourceStatus(src, { referenceDate });
    if (tier !== 'all' && src.tier !== tier) return false;
    if (freshness !== 'all' && status.effectiveState !== freshness) return false;
    if (safeQuery) {
      const hay = `${src.title} ${src.authority} ${src.geography} ${src.summary}`.toLowerCase();
      if (!hay.includes(safeQuery)) return false;
    }
    return true;
  });
}

/**
 * Builds tailored document/readiness checklist for the chosen priority.
 */
export function buildDocumentChecklist(priorityId = 'mobility_wheelchair') {
  return DOCUMENT_CHECKLIST_ITEMS.filter(
    (item) => item.priority === 'all' || item.priority === priorityId,
  );
}

/**
 * Attaches source provenance & evaluated freshness to process stages.
 */
export function getStagesWithProvenance(referenceDate = CATALOG_REFERENCE_DATE) {
  return PROCESS_STAGES.map((stage) => {
    const source = OFFICIAL_SOURCES.find((s) => s.id === stage.sourceId) || null;
    const status = source ? evaluateSourceStatus(source, { referenceDate }) : null;
    return { ...stage, source, sourceStatus: status };
  });
}

/**
 * Attaches source provenance & evaluated freshness to escalation ladder entries.
 */
export function getEscalationLadder(referenceDate = CATALOG_REFERENCE_DATE) {
  return ESCALATION_LADDER.map((item) => {
    const source = OFFICIAL_SOURCES.find((s) => s.id === item.sourceId) || null;
    const status = source ? evaluateSourceStatus(source, { referenceDate }) : null;
    return { ...item, source, sourceStatus: status };
  });
}

/**
 * Computes transparent data-health summary counts for a collection of records.
 */
export function computeDirectoryHealth(
  records = [],
  { referenceDate = CATALOG_REFERENCE_DATE } = {},
) {
  const counts = {
    total: records.length,
    verified: 0,
    outdated: 0,
    conflicting: 0,
    unavailable: 0,
    incomplete: 0,
  };
  for (const record of records) {
    const { effectiveState } = evaluateSourceStatus(record, { referenceDate });
    if (effectiveState in counts) counts[effectiveState] += 1;
  }
  return counts;
}

/**
 * Validates and redacts an optional non-personal enquiry note.
 */
export function validateEnquiryNote(note = '') {
  const raw = sanitizePlainText(String(note ?? ''), { max: 800, multiline: true });
  const detection = detectShelterSensitiveData(raw, { max: 800, multiline: true });
  return {
    cleaned: detection.redacted,
    hasSensitiveData: detection.hasSensitiveData,
    flags: detection.flags,
    length: detection.redacted.length,
    maxLength: 800,
  };
}

/**
 * Builds a privacy-redacted export summary (`.txt` or `.json`).
 */
export function buildExportSummary({
  pathway,
  checkedIds = [],
  enquiryNote = '',
  referenceDate = CATALOG_REFERENCE_DATE,
}) {
  const checklist = buildDocumentChecklist(pathway?.priority?.id);
  const completed = checklist.filter((i) => checkedIds.includes(i.id));
  const pending = checklist.filter((i) => !checkedIds.includes(i.id));
  const noteCheck = validateEnquiryNote(enquiryNote);

  const payload = {
    tool: 'Civic Help Setu — Disaster Shelter Accessibility, Capacity and Essential-Service Directory (#6961)',
    disclaimer:
      'Information and navigation aid only. NOT a government service, bed reservation, legal determination, or emergency dispatch system. In immediate danger, call 112.',
    exportedAt: referenceDate,
    jurisdiction: {
      state: pathway?.state?.name || 'All India',
      localBody: pathway?.body?.label || 'Unspecified',
      hazardContext: pathway?.hazard?.label || 'Unspecified',
      priority: pathway?.priority?.label || 'Unspecified',
      primaryTier: pathway?.primaryTierMeta?.label || 'Unspecified',
      ruleVersion: pathway?.provenance?.ruleVersion || '',
      officialSourceUrl: pathway?.provenance?.sourceUrl || '',
      lastVerifiedAt: pathway?.provenance?.lastVerifiedAt || referenceDate,
    },
    uncertaintyFlags: pathway?.uncertaintyFlags || [],
    checklistCompleted: completed.map((i) => i.label),
    checklistPending: pending.map((i) => i.label),
    redactedNote: noteCheck.cleaned,
    redactionApplied: noteCheck.hasSensitiveData,
  };

  const textLines = [
    payload.tool,
    `Exported (local only): ${payload.exportedAt}`,
    `DISCLAIMER: ${payload.disclaimer}`,
    '',
    'JURISDICTION & ROUTING',
    `- State / UT: ${payload.jurisdiction.state}`,
    `- Managing Body: ${payload.jurisdiction.localBody}`,
    `- Hazard Context: ${payload.jurisdiction.hazardContext}`,
    `- Priority: ${payload.jurisdiction.priority}`,
    `- Primary Tier: ${payload.jurisdiction.primaryTier}`,
    `- Rule Version: ${payload.jurisdiction.ruleVersion}`,
    `- Official Source: ${payload.jurisdiction.officialSourceUrl}`,
    '',
    'UNCERTAINTY / VERIFICATION NOTES',
    ...(payload.uncertaintyFlags.length
      ? payload.uncertaintyFlags.map((f) => `- ${f}`)
      : ['- None flagged for selected combination; still verify live status locally.']),
    '',
    `CHECKLIST (${completed.length}/${checklist.length} ready)`,
    ...completed.map((l) => `[x] ${l}`),
    ...pending.map((l) => `[ ] ${l}`),
    '',
    'NON-PERSONAL PREPARATION NOTE (REDACTED)',
    payload.redactedNote || '(none)',
  ];

  return {
    json: JSON.stringify(payload, null, 2),
    text: textLines.join('\n'),
    payload,
  };
}

/**
 * Builds a validated, privacy-redacted, local-only correction report draft.
 * Nothing is transmitted anywhere.
 */
export function buildCorrectionReportDraft(
  input,
  { referenceDate = CATALOG_REFERENCE_DATE } = {},
) {
  const validation = validateCorrectionReport(input);
  if (!validation.valid) {
    return { valid: false, errors: validation.errors, draft: null };
  }

  const geographyCheck = detectShelterSensitiveData(input.geography, {
    max: 140,
    multiline: false,
  });
  const summaryCheck = detectShelterSensitiveData(input.summary, {
    max: 800,
    multiline: true,
  });
  const cleanUrl = input.officialUrl ? safeStrippedUrl(input.officialUrl) : '';

  const draft = {
    schemaVersion: 'shelter-correction-draft/v1',
    createdAt: referenceDate,
    transmitted: false,
    category: input.category,
    geography: geographyCheck.redacted,
    officialUrl: cleanUrl,
    summary: summaryCheck.redacted,
    redactionApplied: geographyCheck.hasSensitiveData || summaryCheck.hasSensitiveData,
    redactionFlags: Array.from(new Set([...geographyCheck.flags, ...summaryCheck.flags])),
    instructions:
      'Review this local JSON draft and ensure zero personal or medical data remain before pasting into a GitHub issue or pull request.',
  };

  return { valid: true, errors: [], draft };
}
