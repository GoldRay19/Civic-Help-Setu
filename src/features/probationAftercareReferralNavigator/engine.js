import {
  DISTRICTS,
  NAVIGATOR_META,
  OFFICIAL_SOURCES,
  SAFETY_FLAG_OPTIONS,
  SERVICE_CATEGORIES,
  SERVICE_DIRECTORY,
  SUPPORT_PERSONA_OPTIONS,
  URGENT_SAFETY_HELPLINES,
} from './catalog.js';
import {
  isOfficialGovHttpsUrl,
  safeHttpsUrl,
  safeShareableOfficialUrl,
  sanitizeAndRedactText,
  sanitizeExportPayload,
} from './privacy.js';
import {
  isValidIsoDate,
  validateReferralBriefInput,
  validateSourceCorrectionInput,
} from './schema.js';

const MS_PER_DAY = 86_400_000;

export function diffDaysUtc(fromIso, toIso) {
  if (!isValidIsoDate(fromIso) || !isValidIsoDate(toIso)) return null;
  const [fy, fm, fd] = fromIso.split('-').map(Number);
  const [ty, tm, td] = toIso.split('-').map(Number);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / MS_PER_DAY);
}

export function evaluateFreshness(
  record,
  referenceDate = NAVIGATOR_META.referenceDate,
  maxAgeDays = NAVIGATOR_META.freshnessMaxAgeDays,
) {
  const baseState = record?.freshnessState || 'incomplete';
  const verifiedAt = record?.lastVerifiedAt || '';

  if (!isValidIsoDate(verifiedAt) || !isValidIsoDate(referenceDate)) {
    return {
      status: baseState === 'unavailable' ? 'unavailable' : 'incomplete',
      badge: baseState === 'unavailable' ? '[UNAVAILABLE]' : '[INCOMPLETE]',
      ageDays: null,
      warning: 'Verification date is missing or invalid; confirm directly with the official office.',
    };
  }

  const ageDays = diffDaysUtc(verifiedAt, referenceDate);
  if (ageDays < 0) {
    return {
      status: 'incomplete',
      badge: '[DATE CHECK]',
      ageDays,
      warning: `Listed verification date (${verifiedAt}) is ahead of reference date (${referenceDate}). Confirm directly.`,
    };
  }

  if (baseState === 'unavailable') {
    return {
      status: 'unavailable',
      badge: '[UNAVAILABLE]',
      ageDays,
      warning: 'Service or notice could not be confirmed or is temporarily unavailable. Use listed remote fallbacks.',
    };
  }

  if (baseState === 'conflicting') {
    return {
      status: 'conflicting',
      badge: '[CONFLICT]',
      ageDays,
      warning: 'Conflicting local notices reported; confirm active procedure with DLSA or the supervising office.',
    };
  }

  if (baseState === 'incomplete') {
    return {
      status: 'incomplete',
      badge: '[INCOMPLETE]',
      ageDays,
      warning: 'District details are incomplete; verify intake hours and vacancy before travelling.',
    };
  }

  if (ageDays > maxAgeDays) {
    return {
      status: 'outdated',
      badge: '[OUTDATED]',
      ageDays,
      warning: `Last verified ${ageDays} days ago (exceeds ${maxAgeDays}-day review limit). Re-verify against current official notice.`,
    };
  }

  return {
    status: 'verified',
    badge: '[VERIFIED]',
    ageDays,
    warning: '',
  };
}

export function getDistrictById(districtId) {
  return DISTRICTS.find((d) => d.id === districtId) || DISTRICTS[0];
}

export function getSourceById(sourceId) {
  return OFFICIAL_SOURCES.find((s) => s.id === sourceId) || null;
}

export function getCategoryById(categoryId) {
  return SERVICE_CATEGORIES.find((c) => c.id === categoryId) || SERVICE_CATEGORIES[0];
}

/**
 * Evaluates urgent safety flags and urgency level to route users immediately
 * to official 24x7 emergency and crisis support numbers.
 */
export function evaluateSafetyRouting({ urgency = 'planning', safetyFlags = [] } = {}) {
  const activeFlagSet = new Set(Array.isArray(safetyFlags) ? safetyFlags : []);
  const matchedFlags = SAFETY_FLAG_OPTIONS.filter((opt) => activeFlagSet.has(opt.id));
  const helplineIds = new Set();

  matchedFlags.forEach((flag) => {
    flag.recommendedHelplineIds.forEach((id) => helplineIds.add(id));
  });

  if (urgency === 'urgent_today' && helplineIds.size === 0) {
    helplineIds.add('erss-112');
    helplineIds.add('telemanas-14416');
    helplineIds.add('nalsa-15100');
  }

  const hasCritical = matchedFlags.some((f) => f.severity === 'critical');
  const isUrgent = hasCritical || matchedFlags.length > 0 || urgency === 'urgent_today';
  const severity = hasCritical ? 'critical' : isUrgent ? 'urgent' : 'routine';

  const recommendedHelplines = URGENT_SAFETY_HELPLINES.filter((h) => helplineIds.has(h.id));
  const actions = matchedFlags.map((f) => f.actionHint);
  if (urgency === 'urgent_today' && matchedFlags.length === 0) {
    actions.push(
      'For same-day safety danger call 112. For mental health crisis call Tele-MANAS 14416. For urgent legal aid call NALSA 15100.',
    );
  }

  return {
    severity,
    isUrgent,
    bannerRequired: isUrgent,
    matchedFlags,
    recommendedHelplines,
    actions,
    disclaimer: 'Do not wait on an online referral directory during an active safety or medical emergency.',
  };
}

/**
 * Evaluates cross-jurisdiction referral requirements comparing home/ordering
 * district vs current/staying district.
 */
export function evaluateCrossJurisdiction({
  homeDistrictId = 'new-delhi-dl',
  currentDistrictId = 'new-delhi-dl',
  category = 'all',
  hasTransferOrderOrNoc = false,
} = {}) {
  const home = getDistrictById(homeDistrictId);
  const current = getDistrictById(currentDistrictId);

  let relation = 'same_district';
  let relationLabel = 'Same District (No Transfer Needed)';
  let transferRequired = false;
  let riskLevel = 'low';
  let summary = `Home/ordering district and current district are both ${current.name}, ${current.stateName}. Local referral rules apply directly.`;
  const requiredSteps = [];
  const bridgingAuthorities = [];

  if (home.id !== current.id) {
    const sameState = home.stateCode === current.stateCode;
    if (sameState) {
      relation = 'inter_district_same_state';
      relationLabel = 'Inter-District Referral (Same State)';
      transferRequired = category === 'all' || category === 'probation' || category === 'aftercare';
      riskLevel = hasTransferOrderOrNoc ? 'medium' : 'high';
      summary = hasTransferOrderOrNoc
        ? `Inter-district move within ${current.stateName} (${home.name} → ${current.name}). With a written transfer order/NOC, coordinate reporting start date with the receiving district office.`
        : `Cross-district move within ${current.stateName} (${home.name} → ${current.name}). Formal probation or care-exit supervision cannot safely relocate without prior written approval or transfer confirmation.`;
      requiredSteps.push(
        `Keep home-district supervision active in ${home.name} until written confirmation is issued for ${current.name}.`,
        'Ask the home-district office or DLSA whether interim reporting by phone or written leave is allowed.',
      );
      bridgingAuthorities.push(
        `Sending office (${home.name} DPO / CWC / DCPU)`,
        `Receiving office (${current.name} DPO / CWC / DCPU)`,
        'District Legal Services Authority (DLSA · Helpline 15100)',
      );
    } else {
      relation = 'inter_state';
      relationLabel = 'Inter-State Referral (Different States / UTs)';
      transferRequired = category !== 'counselling';
      riskLevel = hasTransferOrderOrNoc ? 'medium' : 'high';
      summary = hasTransferOrderOrNoc
        ? `Inter-state move from ${home.name} (${home.stateName}) to ${current.name} (${current.stateName}). Verify acceptance by the receiving state authority before ceasing check-ins in ${home.stateName}.`
        : `Inter-state move from ${home.name} (${home.stateName}) to ${current.name} (${current.stateName}) without a confirmed NOC/transfer order. Do NOT assume probation or aftercare transfers automatically across state borders.`;
      requiredSteps.push(
        `Do not miss scheduled check-ins in ${home.name} (${home.stateName}) while waiting for transfer approval.`,
        'Ask DLSA/counsel (15100) to prepare a written modification or inter-state transfer request if under a court order.',
        'Confirm whether the receiving state accepts the referral, required surety/address documents, and reporting schedule.',
        'Use pan-India remote services (Tele-MANAS 14416, De-addiction 14446, NALSA 15100) immediately during transition gaps.',
      );
      bridgingAuthorities.push(
        `Ordering Court / Home Probation Dept. (${home.stateName})`,
        `Receiving State Probation / Social Welfare / DCPU (${current.stateName})`,
        'SLSA / DLSA Reciprocity Desk (Helpline 15100)',
        'Pan-India Remote Bridge: Tele-MANAS (14416) & De-addiction (14446)',
      );
    }
  } else {
    requiredSteps.push(
      'Confirm the exact district office desk and visiting hours before travelling.',
      'Notify your supervising officer or legal aid counsel before moving out of this district.',
    );
    bridgingAuthorities.push(
      `${current.name} DLSA Front Office (15100)`,
      'Local District Probation / DCPU / Hospital Desk',
    );
  }

  const categoryNote =
    category === 'counselling'
      ? 'Tele-MANAS (14416) works nationwide without transfer orders; hospital OPD clinics may request a continuity summary.'
      : category === 'reintegration'
        ? 'DLSA free legal aid (15100) can coordinate across states; state welfare or skill schemes may have residency rules.'
        : category === 'probation'
          ? 'Court-ordered probation usually requires formal court permission or officer-to-officer acceptance before changing reporting district.'
          : category === 'aftercare'
            ? 'Youth aftercare (JJ Act Sec. 46) across districts/states requires CWC/DCPU coordination to avoid dropping support.'
            : category === 'rehabilitation'
              ? 'Publicly funded IRCA centres may accept out-of-district referrals subject to bed capacity; call 14446 first.'
              : 'Remote helplines (14416, 14446, 15100) bridge care immediately while formal probation or aftercare transfers are pending.';

  return {
    homeDistrict: home,
    currentDistrict: current,
    relation,
    relationLabel,
    isCrossJurisdiction: home.id !== current.id,
    transferRequired,
    hasTransferOrderOrNoc: Boolean(hasTransferOrderOrNoc),
    riskLevel,
    summary,
    categoryNote,
    requiredSteps,
    bridgingAuthorities,
    remoteBridgeAvailable: true,
    remoteBridgeHelplines: ['14416', '14446', '15100'],
  };
}

function enrichService(service, referenceDate, crossContext) {
  const sources = service.sourceIds
    .map((id) => getSourceById(id))
    .filter(Boolean)
    .map((source) => ({
      ...source,
      safeUrl: safeHttpsUrl(source.sourceUrl),
      isOfficial: isOfficialGovHttpsUrl(source.sourceUrl),
      freshness: evaluateFreshness(source, referenceDate),
    }));

  const freshness = evaluateFreshness(service, referenceDate);
  const hasSourceWarning =
    freshness.status !== 'verified' || sources.some((s) => s.freshness.status !== 'verified');
  const isRemote = service.crossJurisdictionRule === 'pan_india_remote';
  const transferAlert =
    crossContext.isCrossJurisdiction &&
    !isRemote &&
    !crossContext.hasTransferOrderOrNoc;

  return {
    ...service,
    freshness,
    sources,
    hasSourceWarning,
    isRemote,
    transferAlert,
    requiresHomeDistrictMatch: service.crossJurisdictionRule === 'home_district_only',
  };
}

/**
 * Searches district services, cleanly separating active/limited listings from
 * unavailable/unverified listings and surfacing automatic remote fallbacks when
 * requested district coverage is missing or unavailable.
 */
export function searchServices({
  currentDistrictId = 'new-delhi-dl',
  homeDistrictId = currentDistrictId,
  category = 'all',
  referralMode = 'all',
  availabilityFilter = 'all',
  query = '',
  includeUnavailable = true,
  hasTransferOrderOrNoc = false,
  referenceDate = NAVIGATOR_META.referenceDate,
} = {}) {
  const crossContext = evaluateCrossJurisdiction({
    homeDistrictId,
    currentDistrictId,
    category,
    hasTransferOrderOrNoc,
  });
  const q = sanitizeAndRedactText(query, { max: 80, multiline: false }).toLowerCase();

  const matchesBaseFilters = (svc) => {
    if (category !== 'all' && svc.category !== category) return false;
    if (referralMode !== 'all' && !svc.referralModes.includes(referralMode)) return false;
    if (availabilityFilter !== 'all' && svc.availabilityStatus !== availabilityFilter) return false;
    if (!includeUnavailable && svc.availabilityStatus === 'unavailable') return false;
    if (q) {
      const hay = `${svc.name} ${svc.operatorType} ${svc.coverageLabel} ${svc.availabilityNote} ${svc.publicChannelLabel} ${svc.category}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  };

  const inCurrentDistrict = SERVICE_DIRECTORY.filter(
    (svc) => svc.districtIds.includes(crossContext.currentDistrict.id) && matchesBaseFilters(svc),
  ).map((svc) => enrichService(svc, referenceDate, crossContext));

  const availableServices = inCurrentDistrict.filter(
    (svc) => svc.availabilityStatus === 'active' || svc.availabilityStatus === 'limited',
  );
  const unavailableOrUnverifiedServices = inCurrentDistrict.filter(
    (svc) => svc.availabilityStatus === 'unavailable' || svc.availabilityStatus === 'unverified',
  );

  const hasUnavailableInScope = unavailableOrUnverifiedServices.some(
    (s) => s.availabilityStatus === 'unavailable',
  );
  const needsFallback =
    availableServices.length === 0 || hasUnavailableInScope || availabilityFilter === 'unavailable';

  const fallbackServices = needsFallback
    ? SERVICE_DIRECTORY.filter(
        (svc) =>
          svc.availabilityStatus === 'active' &&
          svc.crossJurisdictionRule === 'pan_india_remote' &&
          !availableServices.some((existing) => existing.id === svc.id),
      ).map((svc) => enrichService(svc, referenceDate, crossContext))
    : [];

  return {
    crossContext,
    allMatches: inCurrentDistrict,
    availableServices,
    unavailableOrUnverifiedServices,
    fallbackServices,
    hasCoverageGap: availableServices.length === 0,
    hasUnavailableInScope,
  };
}

/**
 * Combines eligibility and offline document preparation steps for selected
 * services. Never decides eligibility automatically.
 */
export function buildEligibilityChecklist(selectedServiceIds = [], checkedMap = {}) {
  const idSet = new Set(Array.isArray(selectedServiceIds) ? selectedServiceIds : []);
  const selected = SERVICE_DIRECTORY.filter((svc) => idSet.has(svc.id));
  const items = [];

  selected.forEach((svc) => {
    svc.documentsOftenAsked.forEach((doc, idx) => {
      const id = `${svc.id}::doc::${idx}`;
      items.push({
        id,
        serviceId: svc.id,
        serviceName: svc.name,
        category: svc.category,
        label: doc,
        checked: Boolean(checkedMap?.[id]),
        offlineOnlyNote: 'Keep original offline. Never upload or type IDs here.',
      });
    });
  });

  const total = items.length;
  const completed = items.filter((item) => item.checked).length;
  return {
    selectedServices: selected,
    items,
    summary: {
      total,
      completed,
      percent: total > 0 ? Math.round((completed / total) * 100) : 0,
    },
  };
}

/**
 * Generates a privacy-safe, redacted, unsent referral brief suitable for
 * taking offline to a DLSA Front Office, Probation Officer, or helpline call.
 */
export function buildReferralBrief({
  persona = 'individual',
  homeDistrictId = 'new-delhi-dl',
  currentDistrictId = 'new-delhi-dl',
  category = 'all',
  urgency = 'planning',
  safetyFlags = [],
  referralMode = 'all',
  hasTransferOrderOrNoc = false,
  selectedServiceIds = [],
  notes = '',
  referenceDate = NAVIGATOR_META.referenceDate,
} = {}) {
  const validation = validateReferralBriefInput({ notes });
  if (!validation.valid) {
    return {
      ok: false,
      error: validation.errors.join(' '),
      sensitiveIssues: validation.sensitiveIssues,
    };
  }

  const safety = evaluateSafetyRouting({ urgency, safetyFlags });
  const cross = evaluateCrossJurisdiction({
    homeDistrictId,
    currentDistrictId,
    category,
    hasTransferOrderOrNoc,
  });
  const personaObj =
    SUPPORT_PERSONA_OPTIONS.find((p) => p.id === persona) || SUPPORT_PERSONA_OPTIONS[0];
  const categoryObj = getCategoryById(category);

  const selected = SERVICE_DIRECTORY.filter((svc) =>
    (Array.isArray(selectedServiceIds) ? selectedServiceIds : []).includes(svc.id),
  ).map((svc) => ({
    id: svc.id,
    name: svc.name,
    category: svc.category,
    availabilityStatus: svc.availabilityStatus,
    crossJurisdictionRule: svc.crossJurisdictionRule,
    publicChannelLabel: svc.publicChannelLabel,
    eligibilitySummary: svc.eligibilityRequirements,
    referralRequirements: svc.referralRequirements,
    officialUrls: svc.sourceIds
      .map((sid) => getSourceById(sid))
      .filter(Boolean)
      .map((s) => safeShareableOfficialUrl(s.sourceUrl))
      .filter(Boolean),
  }));

  const brief = sanitizeExportPayload({
    tool: NAVIGATOR_META.id,
    schemaVersion: NAVIGATOR_META.schemaVersion,
    referenceDate,
    disclaimer: NAVIGATOR_META.infoOnlyNotice,
    submittedToAuthority: false,
    officialDecisionEffect: 'none',
    redacted: true,
    personaLabel: personaObj.label,
    supportCategory: categoryObj.label,
    referralMode,
    urgency,
    safetyRouting: {
      severity: safety.severity,
      isUrgent: safety.isUrgent,
      helplines: safety.recommendedHelplines.map((h) => `${h.number} (${h.shortLabel})`),
      actions: safety.actions,
    },
    jurisdiction: {
      homeDistrict: `${cross.homeDistrict.name}, ${cross.homeDistrict.stateName}`,
      currentDistrict: `${cross.currentDistrict.name}, ${cross.currentDistrict.stateName}`,
      relationLabel: cross.relationLabel,
      transferRequired: cross.transferRequired,
      hasTransferOrderOrNoc: cross.hasTransferOrderOrNoc,
      summary: cross.summary,
      bridgingAuthorities: cross.bridgingAuthorities,
    },
    selectedServices: selected,
    generalNonIdentifyingNote: validation.cleanNotes,
  });

  return { ok: true, brief };
}

export function formatReferralBriefText(brief) {
  const lines = [
    'PROBATION & AFTERCARE PUBLIC SERVICE REFERRAL BRIEF (REDACTED)',
    `[INFO ONLY] ${brief.disclaimer}`,
    `Submitted to any office: NO | Official decision effect: NONE | Date: ${brief.referenceDate}`,
    '',
    `Role / Context: ${brief.personaLabel}`,
    `Support Category: ${brief.supportCategory} | Referral Path: ${brief.referralMode}`,
    `Home / Ordering District: ${brief.jurisdiction.homeDistrict}`,
    `Current District: ${brief.jurisdiction.currentDistrict}`,
    `Jurisdiction Status: ${brief.jurisdiction.relationLabel}`,
    `Transfer / NOC noted: ${brief.jurisdiction.hasTransferOrderOrNoc ? 'Yes (verify acceptance)' : 'No / Pending'}`,
    `Note: ${brief.jurisdiction.summary}`,
  ];

  if (brief.safetyRouting.isUrgent) {
    lines.push('');
    lines.push(`URGENT SAFETY SUPPORT (${brief.safetyRouting.severity.toUpperCase()}):`);
    lines.push(`Helplines: ${brief.safetyRouting.helplines.join(', ')}`);
    brief.safetyRouting.actions.forEach((act) => lines.push(`- ${act}`));
  }

  lines.push('');
  lines.push('Official Emergency & Support Numbers:');
  lines.push('112 (Emergency) | 14416 (Tele-MANAS 24x7) | 1098 (Childline) | 181 (Women/OSC) | 14446 (De-addiction) | 15100 (NALSA Legal Aid)');

  lines.push('');
  lines.push(`Selected Services (${brief.selectedServices.length}):`);
  if (brief.selectedServices.length === 0) {
    lines.push('- No specific service selected yet; ask DLSA Front Office (15100) for local referral options.');
  } else {
    brief.selectedServices.forEach((svc, idx) => {
      lines.push(`${idx + 1}. ${svc.name} [${svc.availabilityStatus.toUpperCase()}]`);
      lines.push(`   Channel: ${svc.publicChannelLabel}`);
      if (svc.officialUrls.length > 0) {
        lines.push(`   Official Sources: ${svc.officialUrls.join(', ')}`);
      }
    });
  }

  if (brief.generalNonIdentifyingNote) {
    lines.push('');
    lines.push(`General Question / Note (Non-identifying): ${brief.generalNonIdentifyingNote}`);
  }

  lines.push('');
  lines.push('REMINDER: Carry originals only to authorised offices offline. Never share passwords, OTPs, or ID scans on public websites.');
  return lines.join('\n');
}

export function summarizeDistrictCoverage(referenceDate = NAVIGATOR_META.referenceDate) {
  const trackedCategories = SERVICE_CATEGORIES.filter((c) => c.id !== 'all').map((c) => c.id);

  return DISTRICTS.map((district) => {
    const services = SERVICE_DIRECTORY.filter((svc) => svc.districtIds.includes(district.id));
    const activeCount = services.filter((s) => s.availabilityStatus === 'active').length;
    const limitedCount = services.filter((s) => s.availabilityStatus === 'limited').length;
    const unavailableCount = services.filter((s) => s.availabilityStatus === 'unavailable').length;
    const unverifiedCount = services.filter((s) => s.availabilityStatus === 'unverified').length;

    const activeCategorySet = new Set(
      services
        .filter((s) => s.availabilityStatus === 'active' || s.availabilityStatus === 'limited')
        .map((s) => s.category),
    );
    const missingCategories = trackedCategories.filter((cat) => !activeCategorySet.has(cat));

    return {
      district,
      freshness: evaluateFreshness(district, referenceDate),
      totalServices: services.length,
      activeCount,
      limitedCount,
      unavailableCount,
      unverifiedCount,
      missingCategories,
      hasGap: missingCategories.length > 0 || unavailableCount > 0,
    };
  });
}

export function filterOfficialSources({
  query = '',
  freshness = 'all',
  dataKind = 'all',
  referenceDate = NAVIGATOR_META.referenceDate,
} = {}) {
  const q = sanitizeAndRedactText(query, { max: 80, multiline: false }).toLowerCase();
  const enriched = OFFICIAL_SOURCES.map((source) => ({
    ...source,
    safeUrl: safeHttpsUrl(source.sourceUrl),
    isOfficial: isOfficialGovHttpsUrl(source.sourceUrl),
    freshness: evaluateFreshness(source, referenceDate),
  }));

  const health = enriched.reduce(
    (acc, src) => {
      acc.total += 1;
      acc[src.freshness.status] = (acc[src.freshness.status] || 0) + 1;
      if (src.dataKind === 'illustrative_demo') acc.demo += 1;
      return acc;
    },
    { total: 0, verified: 0, outdated: 0, conflicting: 0, incomplete: 0, unavailable: 0, demo: 0 },
  );

  const items = enriched.filter((src) => {
    if (freshness !== 'all' && src.freshness.status !== freshness) return false;
    if (dataKind !== 'all' && src.dataKind !== dataKind) return false;
    if (q) {
      const hay = `${src.title} ${src.authority} ${src.jurisdictionScope} ${src.notes}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return { items, health };
}

export function buildSourceCorrectionDraft(input) {
  const validation = validateSourceCorrectionInput(input);
  if (!validation.valid) {
    return {
      ok: false,
      error: validation.errors.join(' '),
      sensitiveIssues: validation.sensitiveIssues,
    };
  }
  const district = getDistrictById(input.districtId);
  const draft = sanitizeExportPayload({
    schemaVersion: NAVIGATOR_META.schemaVersion,
    draftType: 'local_unsent_source_correction',
    transmitted: false,
    officialDecisionEffect: 'none',
    createdAt: NAVIGATOR_META.referenceDate,
    district: `${district.name}, ${district.stateName}`,
    issueType: input.issueType || 'outdated_notice',
    details: validation.cleanDetails,
    suggestedUrl: input.suggestedUrl ? safeShareableOfficialUrl(input.suggestedUrl) : '',
  });
  return { ok: true, draft };
}
