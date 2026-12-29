/**
 * @file engine.js
 * @description Pure domain logic for source freshness auditing, multi-state &
 * multi-department transit routing, produce x origin non-uniformity checks,
 * dynamic document checklists, rule comparison, privacy-safe draft creation, and
 * masked exports (#6452).
 */

import {
  AUTHORITATIVE_SOURCES,
  DEPARTMENT_TRACK_META,
  DISTRICT_TIER_META,
  DOCUMENT_CHECKLIST_ITEMS,
  ESCALATION_LADDER,
  GUIDE_META,
  MOVEMENT_SCOPE_CATALOG,
  ORIGIN_TENURE_CATALOG,
  PROCESS_STEPS,
  PRODUCE_CATALOG,
  SERVICE_VARIATION_META,
  STATE_PROFILES,
} from './catalog.js';
import {
  detectSensitivePatterns,
  escapeCsvCell,
  maskTransitReference,
  redactTransitNote,
  safeHttpsUrl,
  safeShareableHttpsUrl,
  sanitizePrepRecordForStorage,
} from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  NON_OFFICIAL_DISCLAIMER,
  NON_UNIFORMITY_SAFEGUARD,
  STALE_THRESHOLD_DAYS,
  isValidIsoDate,
  validateCorrectionDraft,
  validateRouteSelection,
  validateTransitPrepDraft,
} from './schema.js';

const MS_PER_DAY = 86_400_000;
const SOURCE_BY_ID = new Map(AUTHORITATIVE_SOURCES.map((s) => [s.id, s]));
const STATE_BY_ID = new Map(STATE_PROFILES.map((s) => [s.id, s]));

function toUtcMs(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/**
 * Evaluates an official source entry against `referenceDate`, surfacing stale,
 * unavailable, conflicting, incomplete (missing date), and superseded states.
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source || typeof source !== 'object') {
    return {
      status: 'incomplete',
      label: 'Missing Source',
      symbol: '[MISS]',
      ageDays: null,
      needsCaution: true,
      clickableUrl: '',
      summary: 'Source record is missing or malformed.',
    };
  }

  const effectiveRef = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;
  const safeUrl = safeHttpsUrl(source.sourceUrl);
  const declared = source.dataStatus || 'verified';

  if (declared === 'unavailable' || !safeUrl) {
    return {
      status: 'unavailable',
      label: 'Portal Unavailable',
      symbol: '[UNAVAIL]',
      ageDays: null,
      needsCaution: true,
      clickableUrl: '',
      summary:
        source.offlineFallback ||
        'Official link is unavailable or lacks a verified HTTPS government host. Use the local office fallback.',
    };
  }

  if (declared === 'superseded') {
    const replacement = source.supersededBy ? SOURCE_BY_ID.get(source.supersededBy) : null;
    return {
      status: 'superseded',
      label: 'Superseded Provision',
      symbol: '[SUPERSEDED]',
      ageDays:
        source.lastVerifiedDate && isValidIsoDate(source.lastVerifiedDate)
          ? Math.floor((toUtcMs(effectiveRef) - toUtcMs(source.lastVerifiedDate)) / MS_PER_DAY)
          : null,
      needsCaution: true,
      clickableUrl: safeUrl,
      summary: replacement
        ? `Superseded by "${replacement.title}". Do not rely on the legacy rule alone.`
        : 'Superseded by a newer amendment or portal rule.',
    };
  }

  if (declared === 'conflicting') {
    return {
      status: 'conflicting',
      label: 'Conflicting Field Practice',
      symbol: '[CONFLICT]',
      ageDays:
        source.lastVerifiedDate && isValidIsoDate(source.lastVerifiedDate)
          ? Math.floor((toUtcMs(effectiveRef) - toUtcMs(source.lastVerifiedDate)) / MS_PER_DAY)
          : null,
      needsCaution: true,
      clickableUrl: safeUrl,
      summary:
        'Overlapping state transit rules and Gram Sabha/CFR practices reported. Confirm written applicability with both DFO and SDLC/Tribal Office.',
    };
  }

  if (!source.lastVerifiedDate || !isValidIsoDate(source.lastVerifiedDate) || declared === 'incomplete') {
    return {
      status: 'incomplete',
      label: 'Missing Verification Date',
      symbol: '[MISSING-DATE]',
      ageDays: null,
      needsCaution: true,
      clickableUrl: safeUrl,
      summary:
        'Verification date is unrecorded. Confirm current rules, royalties, and pass formats directly with the issuing authority.',
    };
  }

  const ageDays = Math.floor((toUtcMs(effectiveRef) - toUtcMs(source.lastVerifiedDate)) / MS_PER_DAY);
  if (declared === 'stale' || ageDays > STALE_THRESHOLD_DAYS) {
    return {
      status: 'stale',
      label: `Stale (>${STALE_THRESHOLD_DAYS}d)`,
      symbol: '[STALE]',
      ageDays,
      needsCaution: true,
      clickableUrl: safeUrl,
      summary: `Last verified ${ageDays} days before ${effectiveRef} (threshold ${STALE_THRESHOLD_DAYS} days). Re-verify exempted species and fees on the official portal.`,
    };
  }

  return {
    status: 'verified',
    label: 'Verified',
    symbol: '[VERIFIED]',
    ageDays,
    needsCaution: false,
    clickableUrl: safeUrl,
    summary: `Verified on ${source.lastVerifiedDate} (${Math.max(0, ageDays)} days before ${effectiveRef}).`,
  };
}

/**
 * Determines the primary authorized office and exact permit/exemption posture
 * for a specific Produce x Origin x Movement x State combination.
 */
export function determineAuthorityAndPermitPosture(selection, stateProfile) {
  const { produceCategory, originTenure, movementScope, districtTier } = selection;

  // Protected / Reserved forest timber or salvage
  if (produceCategory === 'timber_forest_salvage') {
    return {
      postureCode: 'strict_forest_tp_required',
      postureLabel: 'Official Forest Transit Permit Required (Strict)',
      primaryAuthority: 'Range Forest Officer (RFO) / Divisional Forest Officer (DFO)',
      summary:
        'Forest or depot timber is strictly governed by IFA/State Forest Transit Rules. Community MFP exemptions never cover commercial timber.',
      recommendedChannel: 'ntps_online',
    };
  }

  // Protected Area / Eco-Sensitive Zone caution
  if (districtTier === 'eco_sensitive_buffer' || originTenure === 'reserved_protected_forest') {
    if (originTenure === 'reserved_protected_forest' && produceCategory !== 'mfp_non_nationalized') {
      return {
        postureCode: 'forest_dept_permit_check',
        postureLabel: 'Range / DFO Permit Verification Required',
        primaryAuthority: 'Range Forest Officer (RFO) / Wildlife Warden / DFO',
        summary:
          'Without a recognized CFR title, notified Reserved/Protected Forests and ESZ buffers require explicit Forest/Wildlife permission before collection or transit.',
        recommendedChannel: 'range_dfo_counter',
      };
    }
  }

  // Non-forest private bamboo (2017 Amendment)
  if (produceCategory === 'bamboo_private' && originTenure === 'private_revenue_land') {
    return {
      postureCode: 'non_forest_bamboo_exemption',
      postureLabel: 'Exempted from Central IFA Tree Permit (Carry Origin Proof / NTPS Self-NOC)',
      primaryAuthority: 'Revenue Landholder Origin Proof + NTPS Self-NOC / Check-Post Verification',
      summary:
        'Bamboo grown on private non-forest land is exempt from IFA 1927 tree-felling/transit rules, but motorized or inter-state transit should carry RoR/Patta proof and NTPS Self-NOC to prevent check-post delays.',
      recommendedChannel: movementScope === 'collection_only' || movementScope === 'headload_local_sale' ? 'range_dfo_counter' : 'ntps_online',
    };
  }

  // Nationalized MFP (Tendu/Kendu/Sal seed)
  if (produceCategory === 'mfp_nationalized_tendu') {
    return {
      postureCode: 'state_monopoly_or_cfr_check',
      postureLabel: 'Check State Nationalized MFP vs CFR/PESA Override',
      primaryAuthority:
        originTenure === 'cfr_gram_sabha' || originTenure === 'pesa_scheduled_area'
          ? `Gram Sabha CFRMC + State Tribal/MFP Federation Check (${stateProfile.name})`
          : `State MFP Federation / Forest Department (${stateProfile.name})`,
      summary:
        'Nationalized MFPs like Tendu/Kendu leaves do NOT automatically share non-nationalized MFP exemptions. Verify state trade rules vs recognized CFR Gram Sabha transit powers.',
      recommendedChannel:
        originTenure === 'cfr_gram_sabha' ? 'gram_sabha_frc' : 'range_dfo_counter',
    };
  }

  // FRA Section 3(1)(c) & Rule 2(1)(d) MFP (Non-nationalized MFP or CFR Bamboo)
  if (
    (produceCategory === 'mfp_non_nationalized' || produceCategory === 'bamboo_forest_cfr') &&
    (originTenure === 'cfr_gram_sabha' || originTenure === 'pesa_scheduled_area' || originTenure === 'ifr_patta_land')
  ) {
    if (movementScope === 'headload_local_sale' || movementScope === 'collection_only') {
      return {
        postureCode: 'fra_headload_livelihood',
        postureLabel: 'FRA Section 3(1)(c) & Rule 2(1)(d) Livelihood Collection / Head-Load',
        primaryAuthority: 'Gram Sabha / Forest Rights Committee (FRC) / CFRMC',
        summary:
          'Recognized communities have ownership and livelihood rights to collect and transport MFP locally via head-load, bicycle, or handcart without forest royalty.',
        recommendedChannel: 'gram_sabha_frc',
      };
    }
    return {
      postureCode: 'gram_sabha_transit_pass',
      postureLabel: 'Gram Sabha / CFRMC Transit Pass (Verify State Check-Post Coordination)',
      primaryAuthority: 'Gram Sabha Authorized Transit Pass Committee (+ SDLC/RFO coordination where state requires)',
      summary:
        'FRA 2012 Amendment Rules empower a Gram Sabha-constituted committee to issue transit passes for CFR MFP; carry CFR Form-C and resolution copies for motorized check-posts.',
      recommendedChannel: 'gram_sabha_frc',
    };
  }

  // Private agroforestry timber
  if (produceCategory === 'timber_agroforestry') {
    return {
      postureCode: 'agroforestry_ntps_schedule',
      postureLabel: 'Verify State Exempted-Species Schedule (NTPS Self-NOC vs Formal TP)',
      primaryAuthority: 'Range Forest Officer (RFO) / DFO via NTPS or State Portal',
      summary:
        'State rules split private farm trees into exempted species (NTPS Self-NOC) and regulated/reserved species (site inspection, hammer mark, and formal TP).',
      recommendedChannel: 'ntps_online',
    };
  }

  // Medicinal plants / biodiversity
  if (produceCategory === 'medicinal_biodiversity') {
    return {
      postureCode: 'medicinal_forest_and_bmc',
      postureLabel: 'Verify Forest Range Permit + Biodiversity (BMC) Compliance',
      primaryAuthority: 'Range Forest Officer / DFO + Local Biodiversity Management Committee (BMC)',
      summary:
        'Check seasonal harvest schedules, Wildlife Act prohibited flora lists, state medicinal transit passes, and BMC intimation for commercial bio-resource trade.',
      recommendedChannel: 'state_forest_portal',
    };
  }

  return {
    postureCode: 'verify_range_and_gram_sabha',
    postureLabel: 'Confirm Origin Proof with Range Office & Gram Sabha',
    primaryAuthority: 'Range Forest Officer (RFO) / Local Gram Sabha',
    summary:
      'Because this combination crosses tenure or produce categories, confirm applicable state schedules before harvest or motorized transport.',
    recommendedChannel: 'range_dfo_counter',
  };
}

/**
 * Generates contextual non-uniformity safeguard warnings preventing users from
 * assuming identical rules across species, tenures, or states.
 */
export function buildNonUniformityWarnings(selection, stateProfile) {
  const warnings = [];
  const { produceCategory, originTenure, movementScope, districtTier } = selection;

  if (produceCategory === 'bamboo_private' && originTenure !== 'private_revenue_land') {
    warnings.push(
      'Mismatch alert: You selected "Private-Land Bamboo" with a non-private tenure. The 2017 Indian Forest Act amendment ONLY exempts bamboo grown on non-forest/private land—forest bamboo follows FRA CFR or Forest Dept transit rules.'
    );
  }
  if (produceCategory === 'bamboo_forest_cfr' && originTenure === 'private_revenue_land') {
    warnings.push(
      'Origin clarification: Bamboo grown on private revenue land is governed by the 2017 non-forest exemption and NTPS Self-NOC rather than forest CFR rules.'
    );
  }
  if (produceCategory === 'mfp_nationalized_tendu') {
    warnings.push(
      'Nationalized produce caution: Tendu/Kendu leaves and sal seeds have state-specific trade laws that differ sharply from non-nationalized MFPs even in neighbouring districts.'
    );
  }
  if (districtTier === 'eco_sensitive_buffer') {
    warnings.push(
      'Protected Area / ESZ caution: Buffer zones around National Parks, Wildlife Sanctuaries, and Tiger Reserves impose Wildlife Protection Act restrictions that override standard transit assumptions.'
    );
  }
  if (movementScope === 'inter_district_state') {
    warnings.push(
      'Inter-district / inter-state transit caution: Crossing district or state boundaries exposes consignments to differing state exempted-species lists; verify destination-state NTPS/check-post requirements.'
    );
  }
  if (stateProfile.id === 'other_state_ut') {
    warnings.push(
      'Generic State/UT fallback active: State-specific exempted-species lists and PESA notifications vary widely. Confirm local notifications with your DFO or SDLC.'
    );
  }
  if (warnings.length === 0) {
    warnings.push(
      `Species & locality safeguard (${stateProfile.name}): Exemptions apply only to the exact species, land tenure, and movement mode verified in writing; neighbouring beats or species may require different permits.`
    );
  }
  return warnings;
}

/**
 * Filters and ranks document checklist items for the current selection.
 */
export function resolveDocumentChecklist(selection) {
  const { produceCategory, originTenure, movementScope } = selection;
  return DOCUMENT_CHECKLIST_ITEMS.map((doc) => {
    const matchesProduce = doc.appliesToProduces.includes(produceCategory);
    const matchesTenure = doc.appliesToTenures.includes(originTenure);
    const matchesMovement = doc.appliesToMovements.includes(movementScope);

    let priority = 'conditional';
    if (matchesProduce && matchesTenure && matchesMovement) {
      priority = 'required';
    } else if (!matchesProduce && !matchesTenure) {
      priority = 'optional_reference';
    }

    const source = SOURCE_BY_ID.get(doc.sourceId) || null;
    return {
      ...doc,
      priority,
      sourceTitle: source ? source.title : 'Official Rule Reference',
      sourceLastVerified: source ? source.lastVerifiedDate : null,
    };
  }).filter((doc) => doc.priority !== 'optional_reference');
}

/**
 * Resolves the complete jurisdiction-aware, non-uniformity-safe workflow state.
 */
export function resolveTransitWorkflow(rawSelection = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const effectiveRefDate = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;
  const fallbackState = STATE_BY_ID.get('other_state_ut');
  const stateProfile = STATE_BY_ID.get(rawSelection.stateId) || fallbackState;

  const selection = {
    stateId: stateProfile.id,
    produceCategory: PRODUCE_CATALOG[rawSelection.produceCategory]
      ? rawSelection.produceCategory
      : 'mfp_non_nationalized',
    originTenure: ORIGIN_TENURE_CATALOG[rawSelection.originTenure]
      ? rawSelection.originTenure
      : 'cfr_gram_sabha',
    movementScope: MOVEMENT_SCOPE_CATALOG[rawSelection.movementScope]
      ? rawSelection.movementScope
      : 'headload_local_sale',
    districtTier: DISTRICT_TIER_META[rawSelection.districtTier]
      ? rawSelection.districtTier
      : 'fifth_schedule_pesa',
    departmentTrack: DEPARTMENT_TRACK_META[rawSelection.departmentTrack]
      ? rawSelection.departmentTrack
      : 'gram_sabha_tribal',
    serviceVariation: SERVICE_VARIATION_META[rawSelection.serviceVariation]
      ? rawSelection.serviceVariation
      : 'gram_sabha_frc',
  };

  const validation = validateRouteSelection(selection, new Set(STATE_BY_ID.keys()));
  const produce = PRODUCE_CATALOG[selection.produceCategory];
  const origin = ORIGIN_TENURE_CATALOG[selection.originTenure];
  const movement = MOVEMENT_SCOPE_CATALOG[selection.movementScope];
  const districtTier = DISTRICT_TIER_META[selection.districtTier];
  const departmentTrack = DEPARTMENT_TRACK_META[selection.departmentTrack];
  const serviceVariation = SERVICE_VARIATION_META[selection.serviceVariation];

  const authorityPosture = determineAuthorityAndPermitPosture(selection, stateProfile);
  const nonUniformityWarnings = buildNonUniformityWarnings(selection, stateProfile);
  const checklist = resolveDocumentChecklist(selection);

  const relevantSourceIds = Array.from(
    new Set([
      ...stateProfile.sourceIds,
      ...produce.sourceIds,
      'src-central-nalsa-cpgrams',
      'src-central-rti',
    ])
  );

  const relevantSources = relevantSourceIds
    .map((id) => SOURCE_BY_ID.get(id))
    .filter(Boolean)
    .map((src) => ({
      ...src,
      freshness: evaluateSourceFreshness(src, effectiveRefDate),
    }));

  const allSourcesAudited = AUTHORITATIVE_SOURCES.map((src) => ({
    ...src,
    freshness: evaluateSourceFreshness(src, effectiveRefDate),
  }));

  const sourceHealthSummary = {
    total: relevantSources.length,
    cautionCount: relevantSources.filter((s) => s.freshness.needsCaution).length,
    unavailableCount: relevantSources.filter((s) => s.freshness.status === 'unavailable').length,
    staleCount: relevantSources.filter((s) => s.freshness.status === 'stale').length,
    conflictingCount: relevantSources.filter((s) => s.freshness.status === 'conflicting').length,
    incompleteCount: relevantSources.filter((s) => s.freshness.status === 'incomplete').length,
  };

  return {
    meta: GUIDE_META,
    referenceDate: effectiveRefDate,
    validation,
    selection,
    stateProfile,
    produce,
    origin,
    movement,
    districtTier,
    departmentTrack,
    serviceVariation,
    authorityPosture,
    nonUniformityWarnings,
    checklist,
    processSteps: PROCESS_STEPS.map((s) => ({
      ...s,
      source: SOURCE_BY_ID.get(s.sourceId) || null,
    })),
    escalationLadder: ESCALATION_LADDER.map((tier) => ({
      ...tier,
      source: SOURCE_BY_ID.get(tier.sourceId) || null,
    })),
    relevantSources,
    allSourcesAudited,
    sourceHealthSummary,
    safeguards: {
      nonOfficial: NON_OFFICIAL_DISCLAIMER,
      nonUniformity: NON_UNIFORMITY_SAFEGUARD,
    },
  };
}

/**
 * Compares two Produce x Origin x State scenarios side-by-side to demonstrate
 * explicitly why rules are NOT uniform across produce types or locations.
 */
export function compareProduceLocations(leftSelection, rightSelection, referenceDate = DEFAULT_REFERENCE_DATE) {
  const left = resolveTransitWorkflow(leftSelection, referenceDate);
  const right = resolveTransitWorkflow(rightSelection, referenceDate);

  const differences = [];
  if (left.stateProfile.id !== right.stateProfile.id) {
    differences.push(
      `State rules differ: ${left.stateProfile.name} (${left.stateProfile.primaryRulesName}) vs ${right.stateProfile.name} (${right.stateProfile.primaryRulesName}).`
    );
  }
  if (left.authorityPosture.primaryAuthority !== right.authorityPosture.primaryAuthority) {
    differences.push(
      `Issuing authority differs: "${left.authorityPosture.primaryAuthority}" vs "${right.authorityPosture.primaryAuthority}".`
    );
  }
  if (left.authorityPosture.postureLabel !== right.authorityPosture.postureLabel) {
    differences.push(
      `Transit posture differs: "${left.authorityPosture.postureLabel}" vs "${right.authorityPosture.postureLabel}".`
    );
  }
  if (left.produce.riskLevel !== right.produce.riskLevel) {
    differences.push(
      `Regulatory sensitivity differs: ${left.produce.shortTag} (${left.produce.riskLevel}) vs ${right.produce.shortTag} (${right.produce.riskLevel}).`
    );
  }
  if (differences.length === 0) {
    differences.push(
      'Both scenarios share the same general posture here, yet exact species schedules, check-posts, and seasonal dates must still be verified locally.'
    );
  }

  return { left, right, differences };
}

export function calculateChecklistReadiness(checklist = [], checkedIds = []) {
  const checkedSet = new Set(Array.isArray(checkedIds) ? checkedIds : []);
  const required = checklist.filter((item) => item.priority === 'required');
  const requiredChecked = required.filter((item) => checkedSet.has(item.id)).length;
  const totalChecked = checklist.filter((item) => checkedSet.has(item.id)).length;
  return {
    total: checklist.length,
    totalChecked,
    requiredTotal: required.length,
    requiredChecked,
    percentRequired: required.length > 0 ? Math.round((requiredChecked / required.length) * 100) : 100,
  };
}

/**
 * Creates a privacy-safe, masked, local-only transit preparation log record.
 */
export function createTransitPrepDraft(input = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const validStateIds = new Set(STATE_BY_ID.keys());
  const validation = validateTransitPrepDraft(input, validStateIds);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors, record: null, sensitiveFindings: [] };
  }

  const combinedText = [input.shortLabel, input.districtHint, input.notes].filter(Boolean).join('\n');
  const sensitiveFindings = detectSensitivePatterns(combinedText);

  const quantityLabel =
    validation.quantityNumeric !== null
      ? `${validation.quantityNumeric} ${input.quantityUnit || 'quintal'}`
      : 'Not specified';

  const record = sanitizePrepRecordForStorage({
    id: `prep-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    isSample: false,
    shortLabel: input.shortLabel,
    stateId: input.stateId,
    districtTier: input.districtTier,
    districtHint: input.districtHint || '',
    produceCategory: input.produceCategory,
    originTenure: input.originTenure,
    movementScope: input.movementScope,
    departmentTrack: input.departmentTrack,
    serviceVariation: input.serviceVariation,
    maskedReference: maskTransitReference(input.rawReference || ''),
    plannedDate: input.plannedDate || '',
    quantityLabel,
    notes: input.notes || '',
    createdAt: isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE,
  });

  return {
    ok: true,
    errors: [],
    record,
    sensitiveFindings,
  };
}

/**
 * Builds a plain-text preparation summary for local download or printing.
 * Never outputs raw PII or unmasked transit references.
 */
export function buildPlainTextPacket(workflow, drafts = [], checkedIds = []) {
  const checkedSet = new Set(checkedIds || []);
  const lines = [
    GUIDE_META.title,
    `Rule Snapshot: ${GUIDE_META.ruleVersion} | Reference Date: ${workflow.referenceDate}`,
    `DISCLAIMER: ${NON_OFFICIAL_DISCLAIMER}`,
    `SAFEGUARD: ${NON_UNIFORMITY_SAFEGUARD}`,
    '',
    `State/UT: ${workflow.stateProfile.name}`,
    `District/Area Tier: ${workflow.districtTier.label}`,
    `Produce Category: ${workflow.produce.label}`,
    `Origin Tenure: ${workflow.origin.label}`,
    `Movement Scope: ${workflow.movement.label}`,
    `Authorized Office Posture: ${workflow.authorityPosture.postureLabel}`,
    `Primary Authority: ${workflow.authorityPosture.primaryAuthority}`,
    '',
    'Checklist Readiness:',
    ...workflow.checklist.map(
      (item) =>
        `- [${checkedSet.has(item.id) ? 'x' : ' '}] (${item.priority.toUpperCase()}) ${item.title}`
    ),
    '',
    'Official Sources & Verification Dates:',
    ...workflow.relevantSources.map((src) => {
      const shareUrl = src.freshness.clickableUrl
        ? safeShareableHttpsUrl(src.freshness.clickableUrl)
        : 'Unavailable — use office fallback';
      return `- ${src.freshness.symbol} ${src.title} | ${src.jurisdiction} | Verified: ${
        src.lastVerifiedDate || 'Not recorded'
      } | ${shareUrl}`;
    }),
  ];

  if (Array.isArray(drafts) && drafts.length > 0) {
    lines.push('', 'Saved Local Preparation Notes (Masked & Redacted):');
    drafts.forEach((d, idx) => {
      const safe = sanitizePrepRecordForStorage(d);
      lines.push(
        `${idx + 1}. ${safe.shortLabel} | Ref: ${safe.maskedReference} | Planned Date: ${
          safe.plannedDate || 'Not set'
        } | Qty: ${safe.quantityLabel || 'Not set'}`
      );
      if (safe.notes) lines.push(`   Note: ${safe.notes}`);
    });
  }

  return lines.join('\n');
}

/**
 * Builds a CSV export of local preparation notes with formula-injection neutralization.
 */
export function buildCsvExport(drafts = []) {
  const header = [
    'id',
    'is_sample',
    'short_label',
    'state_id',
    'district_tier',
    'district_hint',
    'produce_category',
    'origin_tenure',
    'movement_scope',
    'masked_reference',
    'planned_date',
    'quantity',
    'notes',
    'disclaimer',
  ]
    .map(escapeCsvCell)
    .join(',');

  const rows = (Array.isArray(drafts) ? drafts : []).map((d) => {
    const safe = sanitizePrepRecordForStorage(d);
    return [
      safe.id,
      safe.isSample ? 'sample_non_pii' : 'local_user_draft',
      safe.shortLabel,
      safe.stateId,
      safe.districtTier,
      safe.districtHint,
      safe.produceCategory,
      safe.originTenure,
      safe.movementScope,
      safe.maskedReference,
      safe.plannedDate,
      safe.quantityLabel,
      safe.notes,
      'Civic Help Setu preparation log — not an official government pass',
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return [header, ...rows].join('\n');
}

/**
 * Builds a sanitized JSON export object.
 */
export function buildJsonExport(workflow, drafts = []) {
  return JSON.stringify(
    {
      schemaVersion: GUIDE_META.ruleVersion,
      exportedAtReferenceDate: workflow.referenceDate,
      disclaimer: NON_OFFICIAL_DISCLAIMER,
      nonUniformitySafeguard: NON_UNIFORMITY_SAFEGUARD,
      selection: workflow.selection,
      authorityPosture: workflow.authorityPosture,
      sources: workflow.relevantSources.map((s) => ({
        id: s.id,
        title: s.title,
        jurisdiction: s.jurisdiction,
        lastVerifiedDate: s.lastVerifiedDate,
        freshnessStatus: s.freshness.status,
        url: s.freshness.clickableUrl ? safeShareableHttpsUrl(s.freshness.clickableUrl) : null,
      })),
      preparationNotes: (Array.isArray(drafts) ? drafts : []).map(sanitizePrepRecordForStorage),
    },
    null,
    2
  );
}

/**
 * Builds an offline source-correction report draft (never submitted to any server).
 */
export function buildCorrectionDraft(input = {}, workflow = null) {
  const validation = validateCorrectionDraft(input);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors, draftText: '', sensitiveFindings: [] };
  }

  const findings = detectSensitivePatterns(input.description || '');
  const cleanDescription = redactTransitNote(input.description || '', {
    max: 1200,
    multiline: true,
  });
  const safeUrl = input.replacementUrl ? safeShareableHttpsUrl(input.replacementUrl) : '';

  const draftText = [
    `Civic Help Setu — Offline Source/Rule Correction Draft (Issue #6452)`,
    `Category: ${input.category}`,
    workflow ? `State Context: ${workflow.stateProfile.name} (${workflow.produce.shortTag})` : '',
    `Description (redacted): ${cleanDescription}`,
    safeUrl ? `Suggested Official URL: ${safeUrl}` : 'Suggested Official URL: None provided',
    'Note: Saved/copied locally only — review and open a community issue or PR manually if desired.',
  ]
    .filter(Boolean)
    .join('\n');

  return {
    ok: true,
    errors: [],
    draftText,
    sensitiveFindings: findings,
  };
}
