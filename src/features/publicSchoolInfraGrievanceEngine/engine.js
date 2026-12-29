/**
 * Pure, deterministic authority mapping, jurisdiction variation, conflict detection,
 * source freshness evaluation, and redacted export engine (#7496).
 *
 * Unverified community reports are NEVER accepted as inputs to authority routing
 * or source health calculations.
 */

import {
  DEFAULT_AS_OF_DATE,
  ENGINE_CONFIG,
  ISSUE_CATEGORIES,
  OFFICIAL_SOURCES,
  getIssueCategoryById,
  getJurisdictionById,
  getSchoolTypeById,
  getSeverityById,
} from './catalog.js';
import { maskReferenceCode, redactWithAudit, safeOfficialUrl } from './privacy.js';
import { isValidIsoDate, validateGrievanceDraft } from './schema.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function toUtcMs(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/**
 * Evaluates a single official source's freshness, provenance, and review status
 * against a deterministic reference date (`asOfDate`).
 *
 * @param {Record<string, unknown>} source
 * @param {string} [asOfDate]
 * @returns {Record<string, unknown>}
 */
export function evaluateSourceStatus(source, asOfDate = DEFAULT_AS_OF_DATE) {
  const referenceDate = isValidIsoDate(asOfDate) ? asOfDate : DEFAULT_AS_OF_DATE;
  const windowDays =
    ENGINE_CONFIG.freshnessWindowDays[source.category] ?? ENGINE_CONFIG.freshnessWindowDays.portal_directory;

  if (!isValidIsoDate(source.lastVerifiedAt)) {
    return {
      ...source,
      safeUrl: safeOfficialUrl(source.url),
      effectiveStatus: 'incomplete',
      freshnessState: 'unknown',
      ageDays: null,
      freshnessWindowDays: windowDays,
      statusReason: 'Last verification date is missing or invalid; treat as unconfirmed.',
    };
  }

  const ageDays = Math.floor((toUtcMs(referenceDate) - toUtcMs(source.lastVerifiedAt)) / MS_PER_DAY);

  // Future verification date indicates a data/clock conflict.
  if (ageDays < 0) {
    return {
      ...source,
      safeUrl: safeOfficialUrl(source.url),
      effectiveStatus: 'conflict',
      freshnessState: 'conflict',
      ageDays,
      freshnessWindowDays: windowDays,
      statusReason: `Verification date (${source.lastVerifiedAt}) is after reference date (${referenceDate}).`,
    };
  }

  if (source.verificationStatus === 'unavailable') {
    return {
      ...source,
      safeUrl: safeOfficialUrl(source.url),
      effectiveStatus: 'unavailable',
      freshnessState: 'unavailable',
      ageDays,
      freshnessWindowDays: windowDays,
      statusReason: 'No live API or verified real-time feed is connected for this record.',
    };
  }

  if (source.verificationStatus === 'out_of_scope') {
    return {
      ...source,
      safeUrl: safeOfficialUrl(source.url),
      effectiveStatus: 'out_of_scope',
      freshnessState: ageDays > windowDays ? 'outdated' : 'current',
      ageDays,
      freshnessWindowDays: windowDays,
      statusReason: 'Applicable only to a narrow subset (e.g. central authorities only).',
    };
  }

  if (source.verificationStatus === 'conflict') {
    return {
      ...source,
      safeUrl: safeOfficialUrl(source.url),
      effectiveStatus: 'conflict',
      freshnessState: 'conflict',
      ageDays,
      freshnessWindowDays: windowDays,
      statusReason: 'Overlapping or conflicting agency responsibility requires local confirmation.',
    };
  }

  if (ageDays > windowDays) {
    return {
      ...source,
      safeUrl: safeOfficialUrl(source.url),
      effectiveStatus: 'outdated',
      freshnessState: 'outdated',
      ageDays,
      freshnessWindowDays: windowDays,
      statusReason: `Last verified ${ageDays} days ago, exceeding the ${windowDays}-day freshness window.`,
    };
  }

  const dueSoonCutoff = Math.floor(windowDays * ENGINE_CONFIG.dueSoonThresholdRatio);
  const freshnessState = ageDays >= dueSoonCutoff ? 'due_soon' : 'current';
  const effectiveStatus = source.verificationStatus;

  return {
    ...source,
    safeUrl: safeOfficialUrl(source.url),
    effectiveStatus,
    freshnessState,
    ageDays,
    freshnessWindowDays: windowDays,
    statusReason:
      freshnessState === 'due_soon'
        ? `Verified ${ageDays} days ago; scheduled for re-verification soon (${windowDays}-day window).`
        : `Verified ${ageDays} days ago within the ${windowDays}-day window.`,
  };
}

/**
 * Evaluates all official sources and returns both the list and health counts.
 * @param {{ asOfDate?: string, sources?: readonly Record<string, unknown>[] }} [options]
 */
export function evaluateAllSources({ asOfDate = DEFAULT_AS_OF_DATE, sources = OFFICIAL_SOURCES } = {}) {
  const evaluated = sources.map((source) => evaluateSourceStatus(source, asOfDate));
  const counts = {
    total: evaluated.length,
    verified: 0,
    partial: 0,
    conflict: 0,
    outdated: 0,
    incomplete: 0,
    out_of_scope: 0,
    unavailable: 0,
    dueSoon: 0,
  };
  for (const item of evaluated) {
    if (Object.hasOwn(counts, item.effectiveStatus)) {
      counts[item.effectiveStatus] += 1;
    }
    if (item.freshnessState === 'due_soon') {
      counts.dueSoon += 1;
    }
  }
  return { evaluated, counts, asOfDate };
}

/**
 * Filters evaluated official sources by jurisdiction, tier, status, and search query.
 */
export function filterSources(
  evaluatedSources,
  { jurisdiction = 'all', tier = 'all', status = 'all', query = '' } = {},
) {
  const normalizedQuery = typeof query === 'string' ? query.trim().toLowerCase() : '';
  return evaluatedSources.filter((src) => {
    if (jurisdiction !== 'all' && src.jurisdiction !== 'all' && src.jurisdiction !== jurisdiction) {
      return false;
    }
    if (tier !== 'all' && src.tier !== tier) return false;
    if (status !== 'all' && src.effectiveStatus !== status) return false;
    if (normalizedQuery) {
      const haystack = `${src.id} ${src.title} ${src.publisher} ${src.summary} ${src.notes}`.toLowerCase();
      if (!haystack.includes(normalizedQuery)) return false;
    }
    return true;
  });
}

function buildSourceIndex(evaluatedSources) {
  const map = new Map();
  for (const item of evaluatedSources) {
    map.set(item.id, item);
  }
  return map;
}

function pickSources(sourceMap, ids) {
  return ids.map((id) => sourceMap.get(id)).filter(Boolean);
}

/**
 * Core jurisdiction × school-type × issue-category authority mapping engine.
 * Surfaces agency conflicts, out-of-scope rules, unavailable live feeds,
 * missing data items, and source provenance cleanly.
 *
 * @param {Record<string, unknown>} rawDraft
 * @param {{ asOfDate?: string, checklistDoneIds?: string[] }} [options]
 */
export function resolveAuthorityMapping(rawDraft = {}, { asOfDate = DEFAULT_AS_OF_DATE, checklistDoneIds = [] } = {}) {
  const draft = {
    jurisdictionId: rawDraft.jurisdictionId || 'maharashtra',
    schoolTypeId: rawDraft.schoolTypeId || 'state_govt_rural',
    issueCategoryId: rawDraft.issueCategoryId || 'structural_safety',
    severityId: rawDraft.severityId || 'service_unavailable',
    observedOn: rawDraft.observedOn || '',
    zoneLabel: rawDraft.zoneLabel || '',
    referenceCode: rawDraft.referenceCode || '',
    summary: rawDraft.summary || '',
  };

  const validation = validateGrievanceDraft(draft, asOfDate);
  const jurisdiction = getJurisdictionById(draft.jurisdictionId);
  const schoolType = getSchoolTypeById(draft.schoolTypeId);
  const issue = getIssueCategoryById(draft.issueCategoryId);
  const severity = getSeverityById(draft.severityId);

  const { evaluated: evaluatedSources, counts: sourceHealth } = evaluateAllSources({ asOfDate });
  const sourceMap = buildSourceIndex(evaluatedSources);

  const warnings = [];
  const conflicts = [];
  const missingDataItems = [];
  const authorityTiers = [];

  // 1. Emergency triage warning
  if (severity.isEmergency) {
    warnings.push({
      code: 'EMERGENCY_FIRST',
      level: 'danger',
      statusBadge: '[EMERGENCY]',
      title: 'Immediate physical hazard reported — prioritise emergency response',
      message:
        'Do not treat a grievance portal as emergency dispatch. Alert the school head to keep students away from the hazard zone and call 112 / 108 (or 1098 for child safety).',
    });
  }

  // 2. Private unaided scope boundary
  if (!schoolType.inScopeForPublicInfra) {
    warnings.push({
      code: 'PRIVATE_SCHOOL_SCOPE',
      level: 'warning',
      statusBadge: '[OUT-OF-SCOPE]',
      title: 'Private unaided school — public repair grant routing does not apply',
      message:
        'Private unaided schools are outside Samagra Shiksha public civil-work grants. Only statutory safety compliance, RTE norms, and child-protection oversight (State Education Authority / SCPCR / NCPCR) apply.',
    });
  }

  // 3. Unlisted state fallback warning
  if (jurisdiction.id === 'unlisted') {
    warnings.push({
      code: 'UNLISTED_JURISDICTION',
      level: 'warning',
      statusBadge: '[INCOMPLETE]',
      title: 'State / UT not yet configured in local directory',
      message:
        'To avoid inventing portal URLs or timelines, this engine provides the official India.gov.in State & UT Directory. Confirm your local education and engineering offices there.',
    });
    missingDataItems.push('Verified state-specific grievance portal URL and local engineering roster');
  }

  // 4. Agency-split / overlap conflicts
  if (
    schoolType.inScopeForPublicInfra &&
    schoolType.authorityModel !== 'central_autonomous' &&
    jurisdiction.hasAgencySplitConflict
  ) {
    const involvesSplitDomain =
      issue.infrastructureDomain === 'civil_engineering' ||
      issue.infrastructureDomain === 'water_sanitation' ||
      issue.infrastructureDomain === 'electrical_utility' ||
      issue.infrastructureDomain === 'civil_and_local_body';

    if (involvesSplitDomain) {
      conflicts.push({
        code: 'SPLIT_AUTHORITY_CONFLICT',
        statusBadge: '[CONFLICT]',
        title: `Overlapping agency responsibility in ${jurisdiction.label}`,
        summary: jurisdiction.splitConflictSummary,
        tieBreakerStep:
          'Check the school entrance signboard (DoE vs MCD/ULB vs Aided Trust) and ask the School Head / SMC which engineering agency owns the last work order before escalating a misrouted ticket.',
      });
    }
  }

  // 5. Management-specific caveats
  if (schoolType.authorityModel === 'aided_shared') {
    warnings.push({
      code: 'AIDED_SCHOOL_SPLIT',
      level: 'info',
      statusBadge: '[PARTIAL]',
      title: 'Government-aided school: shared maintenance obligation',
      message:
        'Routine building repairs may sit with the private managing trust/society rather than PWD, depending on state grant-in-aid rules. Confirm ownership in school recognition records.',
    });
    missingDataItems.push('State-specific grant-in-aid capital repair responsibility clause');
  }

  if (schoolType.authorityModel === 'tribal_welfare') {
    warnings.push({
      code: 'TRIBAL_WELFARE_CHANNEL',
      level: 'info',
      statusBadge: '[PARTIAL]',
      title: 'Tribal / Social Welfare governance applies',
      message:
        'EMRS campuses route through NESTS/Ministry of Tribal Affairs; state Ashram Shalas route through State Tribal/Social Welfare departments rather than general Education portals.',
    });
    missingDataItems.push('Whether this specific campus is centrally funded EMRS or state-run Ashram Shala');
  }

  // 6. Unavailable live records & statutory caveats
  if (issue.id === 'incomplete_repair_grant') {
    warnings.push({
      code: 'LIVE_FEED_UNAVAILABLE',
      level: 'info',
      statusBadge: '[UNAVAILABLE]',
      title: 'Live repair tender / work-progress records are not connected',
      message:
        'Civic Help Setu cannot confirm whether a repair grant was released, spent, or completed. Check the campus notice board, SMC minutes, or file an official records request.',
    });
    missingDataItems.push('Verified live tender, release-stage, or completion certificate status');
  }

  if (issue.id === 'boundary_ramp_accessibility') {
    warnings.push({
      code: 'ACCESSIBILITY_STATUTORY',
      level: 'info',
      statusBadge: '[VERIFIED]',
      title: 'Statutory barrier-free access norms apply (RTE & RPwD Act)',
      message:
        'Document the physical barrier without identifying any individual child. Accessibility grievances can also be referenced with the State Commissioner for Persons with Disabilities.',
    });
  }

  // Missing user-side facts (never fabricated)
  if (!draft.observedOn) {
    missingDataItems.push('Observation date (needed for factual timeline in official filings)');
  }
  if (!draft.zoneLabel.trim()) {
    missingDataItems.push('General wing/block/area label (without student names)');
  }
  if (!draft.summary.trim()) {
    missingDataItems.push('Factual description of the infrastructure defect');
  }
  if (jurisdiction.profileStatus !== 'verified') {
    missingDataItems.push(`Confirmed disposal SLA for ${jurisdiction.label} (${jurisdiction.disposalSlaNote})`);
  }

  // Build Tiered Authority Chain based on school management model
  if (schoolType.authorityModel === 'central_autonomous') {
    authorityTiers.push(
      {
        tierId: 'school_smc',
        tierLabel: 'Tier 1: School Principal & VMC',
        authorityRole: 'School Principal / Vidyalaya Management Committee (VMC)',
        responsibility: 'Immediate hazard isolation, local maintenance fund action, and written escalation to Regional Office.',
        portalLabel: 'KVS / NVS Official Directory',
        portalUrl: safeOfficialUrl('https://kvsangathan.nic.in/'),
        provenanceState: 'verified',
        reviewState: 'verified',
        slaNote: 'Not confirmed here — check KVS/NVS maintenance circular.',
        sources: pickSources(sourceMap, ['SRC-KVS-008', 'SRC-NVS-009']),
      },
      {
        tierId: 'block_ulb_engineering',
        tierLabel: 'Tier 2: Regional Office & CPWD / Assigned Agency',
        authorityRole: 'Regional Office (KVS/NVS) & Central Engineering Agency (CPWD or notified PSU)',
        responsibility: 'Major civil repairs, structural fitness assessment, electrical safety, and water/sanitation capital works.',
        portalLabel: 'NVS / KVS Regional Oversight',
        portalUrl: safeOfficialUrl('https://navodaya.gov.in/'),
        provenanceState: 'partial',
        reviewState: 'verified',
        slaNote: 'Varies by CPWD / agency work estimate and sanction.',
        sources: pickSources(sourceMap, ['SRC-KVS-008', 'SRC-NVS-009']),
      },
      {
        tierId: 'state_dept_grievance',
        tierLabel: 'Tier 3: Central Public Grievance Portal (CPGRAMS)',
        authorityRole: 'DARPG CPGRAMS → Ministry of Education (Central Autonomous School Cell)',
        responsibility: 'Formal tracked grievance for unresolved central-school infrastructure defects.',
        portalLabel: 'CPGRAMS (pgportal.gov.in)',
        portalUrl: safeOfficialUrl('https://pgportal.gov.in/'),
        provenanceState: 'verified',
        reviewState: 'verified',
        slaNote: 'Central portal displays current tracking window at filing.',
        sources: pickSources(sourceMap, ['SRC-CPGRAMS-004']),
      },
      {
        tierId: 'central_oversight_statutory',
        tierLabel: 'Tier 4: Central RTI & Statutory Child-Rights Oversight',
        authorityRole: 'Central RTI Online (valid for central schools) & NCPCR e-BaalNidan (rights/safety violations)',
        responsibility: 'Request repair/safety records under RTI Act (central authority applies here) or report severe child-safety breaches.',
        portalLabel: 'RTI Online (Central)',
        portalUrl: safeOfficialUrl('https://rtionline.gov.in/'),
        provenanceState: 'verified',
        reviewState: 'verified',
        slaNote: 'Statutory RTI timelines apply to valid public-authority applications.',
        sources: pickSources(sourceMap, ['SRC-RTI-006', 'SRC-EBAALNIDAN-005']),
      },
    );
  } else if (schoolType.authorityModel === 'private_regulatory') {
    authorityTiers.push(
      {
        tierId: 'school_smc',
        tierLabel: 'Tier 1: School Management / Safety Officer',
        authorityRole: 'Private School Management & Principal (written complaint with receipt)',
        responsibility: 'Direct duty to maintain safe building, fire safety, water, and sanitation standards.',
        portalLabel: '',
        portalUrl: '',
        provenanceState: 'out_of_scope',
        reviewState: 'verified',
        slaNote: 'Public repair grant channels do NOT apply.',
        sources: pickSources(sourceMap, ['SRC-DSEL-RTE-002']),
      },
      {
        tierId: 'district_collector_deo',
        tierLabel: 'Tier 2: District Education / Recognition Authority',
        authorityRole: 'District Education Officer (DEO) / Fire & Building Safety Licensing Authority',
        responsibility: 'Verify mandatory safety certificates, RTE recognition conditions, and statutory non-compliance.',
        portalLabel: jurisdiction.deptLabel,
        portalUrl: safeOfficialUrl(jurisdiction.deptUrl),
        provenanceState: jurisdiction.profileStatus === 'incomplete' ? 'incomplete' : 'partial',
        reviewState: 'verified',
        slaNote: jurisdiction.disposalSlaNote,
        sources: pickSources(sourceMap, [...jurisdiction.sourceIds, 'SRC-NDMA-011']),
      },
      {
        tierId: 'central_oversight_statutory',
        tierLabel: 'Tier 3: Statutory Child-Rights Commission',
        authorityRole: `${jurisdiction.statutoryBodyLabel} / NCPCR e-BaalNidan`,
        responsibility: 'Escalation for serious safety hazards or denial of statutory child-safety entitlements.',
        portalLabel: 'e-BaalNidan (NCPCR)',
        portalUrl: safeOfficialUrl('https://ebaalnidan.nic.in/'),
        provenanceState: 'verified',
        reviewState: 'verified',
        slaNote: 'Not confirmed — statutory screening applies.',
        sources: pickSources(sourceMap, ['SRC-EBAALNIDAN-005']),
      },
    );
  } else {
    const engineeringStatus = conflicts.length > 0
      ? 'conflict'
      : jurisdiction.id === 'unlisted'
        ? 'incomplete'
        : schoolType.authorityModel === 'aided_shared' || schoolType.authorityModel === 'tribal_welfare'
          ? 'partial'
          : 'verified';

    const localPortalSources =
      schoolType.authorityModel === 'tribal_welfare'
        ? ['SRC-EMRS-010', 'SRC-SAMAGRA-001', ...jurisdiction.sourceIds]
        : ['SRC-SAMAGRA-001', ...jurisdiction.sourceIds];

    authorityTiers.push(
      {
        tierId: 'school_smc',
        tierLabel: 'Tier 1: School Head & SMC / SDMC',
        authorityRole: `Head of School & ${jurisdiction.committeeTerm}`,
        responsibility: 'Immediate hazard fencing/relocation, minor repairs from composite school grant, and recording the defect in SMC minutes.',
        portalLabel: '',
        portalUrl: '',
        provenanceState: 'verified',
        reviewState: 'verified',
        slaNote: 'Keep a dated acknowledgement or SMC minute reference; do not assume an automatic deadline.',
        sources: pickSources(sourceMap, ['SRC-DSEL-RTE-002', 'SRC-SAMAGRA-001']),
      },
      {
        tierId: 'block_ulb_engineering',
        tierLabel: 'Tier 2: Local Body / Engineering / Utility Division',
        authorityRole:
          schoolType.authorityModel === 'tribal_welfare'
            ? 'NESTS (for EMRS) OR State Tribal / Social Welfare Engineering Cell (for Ashram Shalas)'
            : jurisdiction.localBodyLabel,
        responsibility: `Technical inspection, repair estimate, and civil/WASH/electrical execution for ${issue.shortLabel}.`,
        portalLabel: jurisdiction.deptLabel,
        portalUrl: safeOfficialUrl(jurisdiction.deptUrl),
        provenanceState: engineeringStatus,
        reviewState: conflicts.length > 0 ? 'pending_review' : 'verified',
        slaNote: jurisdiction.disposalSlaNote,
        sources: pickSources(sourceMap, localPortalSources),
      },
      {
        tierId: 'district_collector_deo',
        tierLabel: 'Tier 3: District Education / Samagra Shiksha / Collectorate',
        authorityRole: 'District Education Officer (DEO/BSA/DDPI), District Project Coordinator (Samagra Shiksha) & District Disaster/Safety Authority',
        responsibility: 'Resolve inter-agency delays, prioritise unsafe building declarations, and oversee grant utilisation or social audit follow-up.',
        portalLabel: jurisdiction.deptLabel,
        portalUrl: safeOfficialUrl(jurisdiction.deptUrl),
        provenanceState: jurisdiction.profileStatus,
        reviewState: 'verified',
        slaNote: jurisdiction.disposalSlaNote,
        sources: pickSources(sourceMap, [...jurisdiction.sourceIds, 'SRC-NDMA-011', 'SRC-UDISE-003']),
      },
      {
        tierId: 'state_dept_grievance',
        tierLabel: 'Tier 4: State Public Grievance Portal',
        authorityRole: `${jurisdiction.statePortalLabel}`,
        responsibility: 'Formal tracked complaint with docket number when school and district escalations stall.',
        portalLabel: jurisdiction.statePortalLabel,
        portalUrl: safeOfficialUrl(jurisdiction.statePortalUrl),
        provenanceState: jurisdiction.profileStatus,
        reviewState: 'verified',
        slaNote: jurisdiction.disposalSlaNote,
        sources: pickSources(sourceMap, jurisdiction.sourceIds),
      },
      {
        tierId: 'central_oversight_statutory',
        tierLabel: 'Tier 5: Statutory Oversight & CPGRAMS Forwarding',
        authorityRole: `${jurisdiction.statutoryBodyLabel}, NCPCR e-BaalNidan, and CPGRAMS (state-subject forwarding)`,
        responsibility:
          'Child-safety and RTE-norm violations. Note: Central RTI Online is NOT for state-run schools — use your State RTI process for official repair records.',
        portalLabel: 'e-BaalNidan (NCPCR)',
        portalUrl: safeOfficialUrl('https://ebaalnidan.nic.in/'),
        provenanceState: issue.id === 'boundary_ramp_accessibility' ? 'verified' : 'partial',
        reviewState: 'verified',
        slaNote: 'Statutory screening applies; CPGRAMS forwards state-subject tickets to the State Government.',
        sources: pickSources(
          sourceMap,
          issue.id === 'boundary_ramp_accessibility'
            ? ['SRC-EBAALNIDAN-005', 'SRC-CPGRAMS-004', 'SRC-RPWD-007', 'SRC-RTI-006']
            : ['SRC-EBAALNIDAN-005', 'SRC-CPGRAMS-004', 'SRC-RTI-006'],
        ),
      },
    );
  }

  // Adaptive evidence checklist
  const doneSet = new Set(Array.isArray(checklistDoneIds) ? checklistDoneIds : []);
  const checklist = issue.evidenceItems.map((item) => ({
    ...item,
    completed: doneSet.has(`${issue.id}:${item.id}`),
    key: `${issue.id}:${item.id}`,
  }));
  const requiredItems = checklist.filter((item) => item.required);
  const completedRequired = requiredItems.filter((item) => item.completed).length;

  const overallProvenance =
    !schoolType.inScopeForPublicInfra
      ? 'out_of_scope'
      : conflicts.length > 0
        ? 'conflict'
        : jurisdiction.profileStatus === 'incomplete'
          ? 'incomplete'
          : jurisdiction.profileStatus === 'partial' || schoolType.authorityModel !== 'state_govt_rural'
            ? 'partial'
            : 'verified';

  const readinessPercent = requiredItems.length
    ? Math.round((completedRequired / requiredItems.length) * 100)
    : 100;

  return {
    configVersion: ENGINE_CONFIG.configVersion,
    asOfDate,
    validation,
    jurisdiction,
    schoolType,
    issue,
    severity,
    overallProvenance,
    isEmergency: severity.isEmergency,
    warnings,
    conflicts,
    missingDataItems,
    authorityTiers,
    checklist,
    readiness: {
      completedRequired,
      totalRequired: requiredItems.length,
      percent: readinessPercent,
      isReadyForPortal: validation.valid && completedRequired === requiredItems.length && !severity.isEmergency,
    },
    sourceHealth,
    evaluatedSources,
  };
}

/**
 * Generates redacted plain-text and JSON grievance preparation packets.
 * Never includes unverified community reports inside official authority fields.
 */
export function buildRedactedExportPacket(draft, mapping, { lang = 'en' } = {}) {
  const safeZone = redactWithAudit(draft.zoneLabel || '', { max: 120, multiline: false });
  const safeSummary = redactWithAudit(draft.summary || '', { max: 1200, multiline: true });
  const maskedRef = maskReferenceCode(draft.referenceCode || '');
  const totalRedactions = safeZone.redactionCount + safeSummary.redactionCount;

  const jsonPayload = {
    schema: 'chs.public-school-infra-packet.v1',
    isOfficialRecord: false,
    generatedBy: 'Civic Help Setu (independent, not affiliated with any government agency)',
    language: lang,
    asOfDate: mapping.asOfDate,
    configVersion: mapping.configVersion,
    overallProvenance: mapping.overallProvenance,
    privacySummary: {
      redactionCount: totalRedactions,
      referenceCodeMasked: Boolean(maskedRef),
      containsPhotosOrGps: false,
      containsUnverifiedCommunityReports: false,
    },
    caseContext: {
      jurisdiction: mapping.jurisdiction.label,
      schoolType: mapping.schoolType.label,
      issueCategory: mapping.issue.label,
      severity: mapping.severity.label,
      isEmergency: mapping.isEmergency,
      observedOn: draft.observedOn || 'Not provided',
      zoneLabel: safeZone.text || 'Not provided',
      referenceCodeMasked: maskedRef || 'None',
      summary: safeSummary.text || 'Not provided',
    },
    warnings: mapping.warnings.map((w) => `${w.statusBadge} ${w.title}: ${w.message}`),
    conflicts: mapping.conflicts.map((c) => `${c.statusBadge} ${c.title}: ${c.summary} Next step: ${c.tieBreakerStep}`),
    missingDataItems: mapping.missingDataItems,
    authorityRoute: mapping.authorityTiers.map((t) => ({
      tier: t.tierLabel,
      role: t.authorityRole,
      portal: t.portalUrl || 'Verify locally (no official URL confirmed)',
      provenanceState: t.provenanceState,
      reviewState: t.reviewState,
      slaNote: t.slaNote,
    })),
    evidenceChecklist: mapping.checklist.map((item) => ({
      item: item.label,
      required: item.required,
      checked: item.completed,
    })),
  };

  const lines = [
    'CIVIC HELP SETU — PUBLIC SCHOOL INFRASTRUCTURE GRIEVANCE PACKET',
    'Notice: Independent citizen preparation packet. NOT an official government submission.',
    `Config Version: ${mapping.configVersion} | Reference Date: ${mapping.asOfDate}`,
    `Overall Provenance State: [${mapping.overallProvenance.toUpperCase()}]`,
    `Privacy Audit: ${totalRedactions} sensitive pattern(s) redacted | Reference masked: ${maskedRef ? 'Yes' : 'No'}`,
    '',
    '--- CASE DETAILS (REDACTED) ---',
    `State / UT: ${mapping.jurisdiction.label}`,
    `School Type: ${mapping.schoolType.label}`,
    `Issue Category: ${mapping.issue.label}`,
    `Severity: ${mapping.severity.label}`,
    `Observed On: ${draft.observedOn || 'Not provided'}`,
    `General Area / Wing: ${safeZone.text || 'Not provided'}`,
    `Existing Ref (masked): ${maskedRef || 'None'}`,
    `Summary: ${safeSummary.text || 'Not provided'}`,
    '',
  ];

  if (mapping.warnings.length > 0) {
    lines.push('--- WARNINGS & SCOPE BOUNDARIES ---');
    for (const w of mapping.warnings) {
      lines.push(`- ${w.statusBadge} ${w.title}: ${w.message}`);
    }
    lines.push('');
  }

  if (mapping.conflicts.length > 0) {
    lines.push('--- AGENCY CONFLICTS TO VERIFY ---');
    for (const c of mapping.conflicts) {
      lines.push(`- ${c.statusBadge} ${c.title}: ${c.summary}`);
      lines.push(`  Tie-breaker step: ${c.tieBreakerStep}`);
    }
    lines.push('');
  }

  lines.push('--- MAPPED AUTHORITY TIERS ---');
  for (const tier of mapping.authorityTiers) {
    lines.push(`* ${tier.tierLabel} [${tier.provenanceState.toUpperCase()}]`);
    lines.push(`  Role: ${tier.authorityRole}`);
    lines.push(`  Portal: ${tier.portalUrl || 'Verify locally'}`);
    lines.push(`  SLA Note: ${tier.slaNote}`);
  }
  lines.push('');

  if (mapping.missingDataItems.length > 0) {
    lines.push('--- MISSING OR UNCONFIRMED ITEMS ---');
    for (const item of mapping.missingDataItems) {
      lines.push(`- ${item}`);
    }
    lines.push('');
  }

  lines.push('--- EVIDENCE READINESS CHECKLIST ---');
  for (const item of mapping.checklist) {
    lines.push(`[${item.completed ? 'x' : ' '}] (${item.required ? 'Required' : 'Optional'}) ${item.label}`);
  }

  return {
    text: lines.join('\n'),
    json: JSON.stringify(jsonPayload, null, 2),
    jsonPayload,
    redactionCount: totalRedactions,
  };
}

export function getAvailableIssueCategories() {
  return ISSUE_CATEGORIES;
}
