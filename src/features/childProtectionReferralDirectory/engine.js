/**
 * @file engine.js
 * @description Pure logic engine for jurisdiction resolution, source freshness
 * & conflict grouping, guided workflow branching, tailored document checklists,
 * and multi-facet directory filtering (#6899).
 */

import {
  CHECKLIST_ITEMS,
  DIRECTORY_RECORDS,
  STATE_PROFILES,
} from './catalog.js';
import { filterPubliclySafeRecords } from './privacy.js';
import {
  AREA_TYPE_META,
  AREA_TYPES,
  DEFAULT_REFERENCE_DATE,
  FRESHNESS_STATUS,
  GEOGRAPHY_TIER_META,
  GEOGRAPHY_TIERS,
  REQUIREMENT_LEVEL_META,
  STALE_AFTER_DAYS,
  evaluateSourceFreshness,
} from './schema.js';

/**
 * Identify conflictGroupIds shared by two or more directory records.
 * @param {Array<object>} records
 * @returns {Set<string>}
 */
export function buildConflictingGroupIds(records = DIRECTORY_RECORDS) {
  const counts = new Map();
  for (const record of records) {
    if (!record?.conflictGroupId) continue;
    counts.set(record.conflictGroupId, (counts.get(record.conflictGroupId) || 0) + 1);
  }
  const conflicting = new Set();
  for (const [groupId, count] of counts.entries()) {
    if (count >= 2) conflicting.add(groupId);
  }
  return conflicting;
}

/**
 * Enrich directory records with evaluated freshness status, safe URLs,
 * supersession references, and conflict flags. Always filters out any
 * private/non-public records via the public-display gate.
 * @param {Array<object>} records
 * @param {{ referenceDate?: string, staleAfterDays?: number }} [options]
 * @returns {Array<object>}
 */
export function enrichDirectoryRecords(records = DIRECTORY_RECORDS, options = {}) {
  const publicRecords = filterPubliclySafeRecords(records);
  const conflictingGroupIds = buildConflictingGroupIds(publicRecords);
  const byId = new Map(publicRecords.map((r) => [r.id, r]));
  const referenceDate = options.referenceDate || DEFAULT_REFERENCE_DATE;
  const staleAfterDays = options.staleAfterDays || STALE_AFTER_DAYS;

  return publicRecords.map((record) => {
    const freshness = evaluateSourceFreshness(record, {
      referenceDate,
      staleAfterDays,
      conflictingGroupIds,
    });
    const supersedingRecord = record.supersededBy ? byId.get(record.supersededBy) || null : null;
    return {
      ...record,
      freshness,
      supersededByLabel: supersedingRecord ? supersedingRecord.name : record.supersededBy || '',
      supersededByVersion: supersedingRecord ? supersedingRecord.ruleVersion || '' : '',
      tierOrder: GEOGRAPHY_TIER_META[record.tier]?.order || 99,
      tierLabel: GEOGRAPHY_TIER_META[record.tier]?.label || record.tier,
    };
  });
}

/**
 * Build grouped conflict pairs for side-by-side transparent rendering.
 * @param {Array<object>} enrichedRecords
 * @returns {Array<{ groupId: string, summary: string, records: Array<object> }>}
 */
export function groupConflictingRecords(enrichedRecords = []) {
  const groups = new Map();
  for (const record of enrichedRecords) {
    if (record.freshness?.status !== FRESHNESS_STATUS.CONFLICTING || !record.conflictGroupId) {
      continue;
    }
    if (!groups.has(record.conflictGroupId)) {
      groups.set(record.conflictGroupId, {
        groupId: record.conflictGroupId,
        summary:
          record.conflictSummary ||
          'Multiple official notices conflict for this geography. Confirm directly with the issuing authority.',
        records: [],
      });
    }
    groups.get(record.conflictGroupId).records.push(record);
  }
  return [...groups.values()];
}

/**
 * Resolve complete 4-tier jurisdiction context for a selected State/UT and area type.
 * @param {{
 *   stateCode?: string,
 *   areaType?: string,
 *   records?: Array<object>,
 *   referenceDate?: string,
 *   staleAfterDays?: number
 * }} params
 */
export function resolveJurisdictionContext({
  stateCode = 'KA',
  areaType = AREA_TYPES.URBAN,
  records = DIRECTORY_RECORDS,
  referenceDate = DEFAULT_REFERENCE_DATE,
  staleAfterDays = STALE_AFTER_DAYS,
} = {}) {
  const normalizedArea = areaType === AREA_TYPES.RURAL ? AREA_TYPES.RURAL : AREA_TYPES.URBAN;
  const stateProfile =
    STATE_PROFILES.find((s) => s.code === stateCode) || STATE_PROFILES[0];
  const areaMeta = AREA_TYPE_META[normalizedArea];
  const enrichedAll = enrichDirectoryRecords(records, { referenceDate, staleAfterDays });

  const scopedRecords = enrichedAll.filter(
    (rec) =>
      (rec.stateCode === 'ALL' || rec.stateCode === stateProfile.code) &&
      (!Array.isArray(rec.areaTypes) || rec.areaTypes.includes(normalizedArea)),
  );

  const tierBuckets = {
    [GEOGRAPHY_TIERS.CENTRAL]: scopedRecords.filter((r) => r.tier === GEOGRAPHY_TIERS.CENTRAL),
    [GEOGRAPHY_TIERS.STATE]: scopedRecords.filter((r) => r.tier === GEOGRAPHY_TIERS.STATE),
    [GEOGRAPHY_TIERS.DISTRICT]: scopedRecords.filter((r) => r.tier === GEOGRAPHY_TIERS.DISTRICT),
    [GEOGRAPHY_TIERS.LOCAL]: scopedRecords.filter((r) => r.tier === GEOGRAPHY_TIERS.LOCAL),
  };

  const counts = {
    [FRESHNESS_STATUS.ACTIVE]: 0,
    [FRESHNESS_STATUS.STALE]: 0,
    [FRESHNESS_STATUS.OUTDATED]: 0,
    [FRESHNESS_STATUS.CONFLICTING]: 0,
    [FRESHNESS_STATUS.INCOMPLETE]: 0,
    [FRESHNESS_STATUS.UNAVAILABLE]: 0,
  };

  for (const rec of scopedRecords) {
    const status = rec.freshness.status;
    counts[status] = (counts[status] || 0) + 1;
  }

  const alerts = [];
  if (counts[FRESHNESS_STATUS.CONFLICTING] > 0) {
    alerts.push(
      `Conflicting official notices (${counts[FRESHNESS_STATUS.CONFLICTING]} entries): both versions are shown side by side so you can verify directly.`,
    );
  }
  if (counts[FRESHNESS_STATUS.OUTDATED] > 0) {
    alerts.push(
      `Outdated / superseded circular detected (${counts[FRESHNESS_STATUS.OUTDATED]} entry): use the linked replacement notice.`,
    );
  }
  if (counts[FRESHNESS_STATUS.STALE] > 0) {
    alerts.push(
      `Stale verification (${counts[FRESHNESS_STATUS.STALE]} entry exceeds ${staleAfterDays} days): recheck on the official portal.`,
    );
  }
  if (counts[FRESHNESS_STATUS.INCOMPLETE] > 0) {
    alerts.push(
      `Incomplete metadata (${counts[FRESHNESS_STATUS.INCOMPLETE]} entry is missing provenance fields): verify with the next higher official tier.`,
    );
  }
  if (counts[FRESHNESS_STATUS.UNAVAILABLE] > 0) {
    alerts.push(
      `Local directory contact unavailable (${counts[FRESHNESS_STATUS.UNAVAILABLE]} entry): statutory services remain active — use State/Central fallback or 1098 / 112.`,
    );
  }
  if (tierBuckets[GEOGRAPHY_TIERS.DISTRICT].length === 0) {
    alerts.push(
      `No district-tier record is published here for ${stateProfile.name} (${areaMeta.label}); refer to the State/UT office and 1098 / 112.`,
    );
  }
  if (tierBuckets[GEOGRAPHY_TIERS.LOCAL].length === 0) {
    alerts.push(
      `No local-body record is published here for ${stateProfile.name} (${areaMeta.label}); use District/State offices or your nearest Police Station CWPO.`,
    );
  }

  const fallbackAuthority =
    tierBuckets[GEOGRAPHY_TIERS.STATE].find((r) => r.freshness.status === FRESHNESS_STATUS.ACTIVE) ||
    tierBuckets[GEOGRAPHY_TIERS.CENTRAL].find((r) => r.freshness.status === FRESHNESS_STATUS.ACTIVE) ||
    null;

  return {
    stateProfile,
    areaType: normalizedArea,
    areaMeta,
    referenceDate,
    scopedRecords,
    enrichedAll,
    tierBuckets,
    conflictGroups: groupConflictingRecords(scopedRecords),
    dataQualitySummary: {
      total: scopedRecords.length,
      counts,
      hasIssues: alerts.length > 0,
      alerts,
    },
    fallbackAuthority,
  };
}

/**
 * Filter enriched directory records across search query, state, tier, area type, and freshness status.
 * @param {Array<object>} enrichedRecords
 * @param {{ query?: string, stateCode?: string, tier?: string, areaType?: string, freshnessStatus?: string }} filters
 * @returns {Array<object>}
 */
export function filterDirectoryRecords(enrichedRecords = [], filters = {}) {
  const query = typeof filters.query === 'string' ? filters.query.trim().toLowerCase() : '';
  const stateCode = filters.stateCode || 'ALL_STATES';
  const tier = filters.tier || 'ALL_TIERS';
  const areaType = filters.areaType || 'ALL_AREAS';
  const freshnessStatus = filters.freshnessStatus || 'ALL_STATUSES';

  return enrichedRecords
    .filter((rec) => {
      if (stateCode !== 'ALL_STATES' && rec.stateCode !== 'ALL' && rec.stateCode !== stateCode) {
        return false;
      }
      if (tier !== 'ALL_TIERS' && rec.tier !== tier) {
        return false;
      }
      if (
        areaType !== 'ALL_AREAS' &&
        Array.isArray(rec.areaTypes) &&
        !rec.areaTypes.includes(areaType)
      ) {
        return false;
      }
      if (freshnessStatus !== 'ALL_STATUSES' && rec.freshness?.status !== freshnessStatus) {
        return false;
      }
      if (query) {
        const haystack = [
          rec.id,
          rec.name,
          rec.roleSummary,
          rec.districtLabel,
          rec.issuingAuthority,
          rec.applicableGeography,
          rec.ruleVersion,
          rec.tierLabel,
          ...(rec.serviceScopes || []),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    })
    .sort((a, b) => a.tierOrder - b.tierOrder || a.name.localeCompare(b.name));
}

const ROLE_NOTES = Object.freeze({
  guardian:
    'Ask the receiving authority for a written acknowledgement / reference number and ask about free legal aid (15100) if you need help navigating orders.',
  frontline:
    'Document only neutral, factual observations and follow your institution’s official safeguarding protocol without questioning the child repeatedly. Confirm any mandatory-reporting rule with statutory authorities or legal counsel.',
  citizen:
    'Prioritise immediate safety via 112 / 1098. Do not confront anyone, investigate independently, or post identifying details on social media or group chats.',
  young_person:
    'You deserve to be safe and heard. If you are in danger right now call 112; for confidential child support and guidance call Childline 1098 or speak to a trusted safe adult.',
});

const REPORT_STATUS_NOTES = Object.freeze({
  not_yet:
    'Start with emergency/helpline intake (112 for immediate danger; 1098 for care & protection) before preparing paperwork.',
  helpline:
    'Keep the helpline call date and reference ID privately. If no follow-up occurred or risk changed, call back immediately or contact the District CWC / DCPU.',
  formal:
    'Focus on case-safe follow-up: track official review dates, confirm active CWC/SJPU contacts, and escalate through SCPS / SCPCR / NCPCR or DLSA (15100) if stalled.',
  unsure_status:
    'Contact the receiving office (1098, Police Station CWPO, or DCPU) to confirm whether an official entry exists and obtain a non-identifying reference number.',
});

/**
 * Resolve guided workflow guidance, official stages, linked records, and fallback notices
 * based on user decision selections and jurisdiction context.
 */
export function resolveGuidedWorkflow({
  situation = 'unsure',
  role = 'citizen',
  reportStatus = 'not_yet',
  jurisdictionContext,
} = {}) {
  const byId = new Map((jurisdictionContext?.enrichedAll || []).map((r) => [r.id, r]));
  const pickRecords = (ids) => ids.map((id) => byId.get(id)).filter(Boolean);

  const stateRecord = jurisdictionContext?.tierBuckets?.[GEOGRAPHY_TIERS.STATE]?.find(
    (r) => r.freshness?.status !== FRESHNESS_STATUS.OUTDATED,
  );
  const districtRecord = jurisdictionContext?.tierBuckets?.[GEOGRAPHY_TIERS.DISTRICT]?.[0];
  const localRecord = jurisdictionContext?.tierBuckets?.[GEOGRAPHY_TIERS.LOCAL]?.[0];

  const baseOutcomes = {
    immediate: {
      priorityLevel: 'emergency',
      headline: 'Immediate danger: call 112 (or 1098) now — leave forms for later',
      summary:
        'Civic Help Setu cannot dispatch help or alert authorities. Move to a safe location if safe to do so and contact statutory emergency responders immediately.',
      primaryAuthorityLabel: '112 ERSS / Nearest Police Station / 1098 Child Helpline',
      immediateSteps: [
        'Call 112 right now for police or emergency medical dispatch.',
        'Call Childline 1098 for dedicated child care and protection response.',
        'Stay in a safe public place with a trusted adult if possible; do not confront anyone causing harm.',
        'Once safe, request and store only a non-identifying reference number privately.',
      ],
      recommendedStageIds: ['stage-triage', 'stage-intake', 'stage-cwc'],
      linkedIds: ['central-mwcd-vatsalya', 'central-indiacode-jj-pocso'],
    },
    missing: {
      priorityLevel: 'urgent_statutory',
      headline: 'Missing or lost child: report promptly to police (112 / FIR) & 1098',
      summary:
        'Under Supreme Court guidance referenced in national frameworks, missing-child concerns should be formally registered at the nearest police station for TrackChild coordination without arbitrary waiting periods.',
      primaryAuthorityLabel: 'Nearest Police Station (CWPO / SJPU), 112, 1098 & TrackChild',
      immediateSteps: [
        'Dial 112 and 1098 immediately with the broad last-seen area and timing.',
        'Visit the nearest police station to request mandatory FIR registration and ask for TrackChild entry.',
        'Share any photograph exclusively with the Police Investigating Officer — never post publicly.',
        'Contact the district CWC / DCPU and keep the non-identifying FIR / helpline reference privately.',
      ],
      recommendedStageIds: ['stage-triage', 'stage-intake', 'stage-cwc', 'stage-followup'],
      linkedIds: ['central-trackchild', 'central-mwcd-vatsalya', 'central-nalsa'],
    },
    harm: {
      priorityLevel: 'urgent_statutory',
      headline: 'Care & protection concern: route via 1098, DCPU / CWC, or SJPU',
      summary:
        'Share concerns strictly with authorised statutory bodies. Avoid questioning the child repeatedly, confronting suspected perpetrators, or recording graphic details in online tools.',
      primaryAuthorityLabel: 'Childline 1098, District CWC / DCPU, SJPU (or 112 if risk escalates)',
      immediateSteps: [
        'If risk escalates to immediate danger at any moment, dial 112 immediately.',
        'Call 1098 or approach the district Child Welfare Committee (CWC) / DCPU.',
        'Keep only brief, neutral, non-identifying date/locality notes privately on paper.',
        'Ask DLSA (15100) for free legal aid guidance if unsure about procedures or mandatory duties.',
      ],
      recommendedStageIds: ['stage-intake', 'stage-cwc', 'stage-care-plan', 'stage-escalation'],
      linkedIds: ['central-indiacode-jj-pocso', 'central-ncpcr', 'central-nalsa'],
    },
    labour: {
      priorityLevel: 'guided_navigation',
      headline: 'Child labour or trafficking risk: route via 1098, District Task Force & PENCIL',
      summary:
        'Child and adolescent labour complaints involve the District Labour Officer / Task Force, SJPU, and CWC. Do not intervene confrontationally or photograph the child.',
      primaryAuthorityLabel: '1098 / 112, District Labour Officer & Task Force, PENCIL Portal, CWC',
      immediateSteps: [
        'If a child appears held against their will or in immediate danger, dial 112 immediately.',
        'Report through 1098 or the official PENCIL portal / District Labour Office.',
        'Record only broad workplace area and date — do not gather photos or confront employers.',
        'Track official follow-up through the District Task Force / CWC or escalate to SCPCR / NCPCR.',
      ],
      recommendedStageIds: ['stage-intake', 'stage-cwc', 'stage-care-plan', 'stage-escalation'],
      linkedIds: ['central-pencil-labour', 'central-mwcd-vatsalya', 'central-ncpcr'],
    },
    support: {
      priorityLevel: 'guided_navigation',
      headline: 'Care, sponsorship & follow-up: coordinate with District DCPU / CWC',
      summary:
        'Sponsorship, foster care, institutional inspection queries, and ongoing care plans are administered by District Child Protection Units and CWCs under Mission Vatsalya and State rules.',
      primaryAuthorityLabel: 'District Child Protection Unit (DCPU / DCPO) & CWC / State WCD',
      immediateSteps: [
        'Verify your State/UT’s active Mission Vatsalya / sponsorship rules on the official portal.',
        'Ask the DCPU/DCPO what documents apply locally; requirements vary by State.',
        'Prepare prior official orders privately offline — do not upload child records here.',
        'For delayed responses, escalate to SCPS, SCPCR/NCPCR, or DLSA (15100).',
      ],
      recommendedStageIds: ['stage-care-plan', 'stage-followup', 'stage-escalation'],
      linkedIds: ['central-mwcd-vatsalya', 'central-ncpcr', 'central-nalsa'],
    },
    unsure: {
      priorityLevel: 'guided_navigation',
      headline: 'Unsure where to start: call 1098 (or 112 if unsafe) for statutory routing',
      summary:
        'You do not need to classify a legal category before seeking help. Authorised staff at 1098, DCPU, or DLSA (15100) can guide you to the right district office.',
      primaryAuthorityLabel: 'Childline 1098, District DCPU / CWC, or DLSA 15100',
      immediateSteps: [
        'If anyone might be in immediate danger, dial 112 first.',
        'Call 1098 to describe only broad, safe facts and ask which district office applies.',
        'Use the 4-tier Directory tab to check State/UT variations and source freshness.',
        'Ask DLSA (15100) if you need confidential free legal guidance.',
      ],
      recommendedStageIds: ['stage-triage', 'stage-intake', 'stage-escalation'],
      linkedIds: ['central-mwcd-vatsalya', 'central-ncpcr', 'central-nalsa'],
    },
  };

  const chosen = baseOutcomes[situation] || baseOutcomes.unsure;
  const linkedRecords = [
    ...pickRecords(chosen.linkedIds),
    ...(stateRecord ? [stateRecord] : []),
    ...(districtRecord ? [districtRecord] : []),
    ...(localRecord ? [localRecord] : []),
  ];

  // Deduplicate by id while preserving order.
  const seenIds = new Set();
  const uniqueLinkedRecords = linkedRecords.filter((rec) => {
    if (seenIds.has(rec.id)) return false;
    seenIds.add(rec.id);
    return true;
  });

  const fallbackNote =
    localRecord?.freshness?.status === FRESHNESS_STATUS.UNAVAILABLE ||
    localRecord?.freshness?.status === FRESHNESS_STATUS.INCOMPLETE ||
    districtRecord?.freshness?.status === FRESHNESS_STATUS.STALE ||
    districtRecord?.freshness?.status === FRESHNESS_STATUS.CONFLICTING
      ? `Local/district source caveat for ${jurisdictionContext?.stateProfile?.name || 'selected State'}: confirm active office details via ${jurisdictionContext?.fallbackAuthority?.name || 'State WCD / 1098 / 112'}.`
      : '';

  return {
    ...chosen,
    situation,
    role,
    reportStatus,
    roleGuidance: ROLE_NOTES[role] || ROLE_NOTES.citizen,
    statusGuidance: REPORT_STATUS_NOTES[reportStatus] || REPORT_STATUS_NOTES.not_yet,
    safeguardingReminders: [
      'Never post a child’s name, photograph, address, school, or case details publicly (Section 74 JJ Act, 2015).',
      'Do not question the child repeatedly or attempt independent investigation.',
      'This tool stores nothing on any server; all selections remain local to your browser session.',
    ],
    linkedRecords: uniqueLinkedRecords,
    fallbackNote,
  };
}

/**
 * Filter and enrich document preparation checklist items for the selected
 * situation and urban/rural area type, attaching point-of-use source records.
 */
export function buildChecklistForSelection({
  situation = 'unsure',
  areaType = AREA_TYPES.URBAN,
  enrichedRecords = [],
} = {}) {
  const byId = new Map(enrichedRecords.map((r) => [r.id, r]));
  const normalizedArea = areaType === AREA_TYPES.RURAL ? AREA_TYPES.RURAL : AREA_TYPES.URBAN;

  return CHECKLIST_ITEMS.filter(
    (item) =>
      item.situations.includes(situation) &&
      item.areaTypes.includes(normalizedArea),
  ).map((item) => ({
    ...item,
    requirementMeta:
      REQUIREMENT_LEVEL_META[item.requirementLevel] || REQUIREMENT_LEVEL_META.unverified,
    sourceRecord: byId.get(item.sourceId) || null,
  }));
}
