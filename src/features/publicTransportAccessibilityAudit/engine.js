import {
  AUDIT_STAGES,
  AUTHORITIES_MATRIX,
  BARRIER_CATEGORIES,
  CHECKLIST_GROUPS,
  CONFLICT_AND_GAP_REGISTER,
  DEFAULT_REFERENCE_DATE,
  EMERGENCY_SAFETY_NOTICE,
  FEATURE_TITLE,
  ISSUE_ID,
  LOCAL_BODY_TYPES,
  PROCESS_STAGES,
  SCOPE_DISCLAIMER,
  SOURCE_CATALOG,
  STATE_PROFILES,
  STORAGE_DISCLOSURE,
  TRANSPORT_MODES,
  WORKFLOW_FORM_FIELDS,
} from './catalog.js';
import {
  SESSION_STORAGE_POLICY,
  detectSensitivePatterns,
  redactSensitiveText,
  sanitizeOfficialUrl,
  stripToPublicSummary,
} from './privacy.js';

const MS_PER_DAY = 86_400_000;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function parseIsoDateUtc(dateStr) {
  if (typeof dateStr !== 'string' || !ISO_DATE_RE.test(dateStr.trim())) return null;
  const [y, m, d] = dateStr.trim().split('-').map(Number);
  const ts = Date.UTC(y, m - 1, d);
  const check = new Date(ts);
  if (
    Number.isNaN(ts) ||
    check.getUTCFullYear() !== y ||
    check.getUTCMonth() !== m - 1 ||
    check.getUTCDate() !== d
  ) {
    return null;
  }
  return ts;
}

export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  const safeUrl = sanitizeOfficialUrl(source?.url);
  const hasValidUrl = Boolean(safeUrl);

  if (!source) {
    return {
      status: 'unavailable',
      label: 'Unavailable',
      tone: 'neutral',
      ageDays: null,
      hasValidUrl: false,
      safeUrl: null,
      reason: 'Source metadata is missing.',
    };
  }

  const refTs = parseIsoDateUtc(referenceDate);
  const verifiedTs = parseIsoDateUtc(source.lastVerified);
  const maxAgeDays = typeof source.maxAgeDays === 'number' && source.maxAgeDays > 0 ? source.maxAgeDays : 180;
  const ageDays = refTs !== null && verifiedTs !== null ? Math.floor((refTs - verifiedTs) / MS_PER_DAY) : null;

  if (source.explicitStatus === 'outdated' || source.explicitStatus === 'expired') {
    return {
      status: 'outdated',
      label: 'Outdated / Superseded',
      tone: 'danger',
      ageDays,
      hasValidUrl,
      safeUrl,
      reason: source.statusNote || 'Superseded by a newer official rule or notice.',
    };
  }

  if (source.explicitStatus === 'conflicting') {
    return {
      status: 'conflicting',
      label: 'Conflicting guidance',
      tone: 'warning',
      ageDays,
      hasValidUrl,
      safeUrl,
      reason: source.statusNote || 'Conflicting rules or authorities apply; verify locally.',
    };
  }

  if (source.explicitStatus === 'unavailable' || !hasValidUrl) {
    return {
      status: 'unavailable',
      label: 'Official link unavailable',
      tone: 'neutral',
      ageDays,
      hasValidUrl,
      safeUrl,
      reason: source.statusNote || 'No verified public HTTPS URL is currently available for this record.',
    };
  }

  if (source.explicitStatus === 'unverified' || verifiedTs === null || refTs === null) {
    return {
      status: 'unverified',
      label: 'Unverified',
      tone: 'warning',
      ageDays,
      hasValidUrl,
      safeUrl,
      reason: source.statusNote || 'Verification date is missing or link requires manual confirmation.',
    };
  }

  if (ageDays !== null && ageDays < 0) {
    return {
      status: 'unverified',
      label: 'Future verification date',
      tone: 'warning',
      ageDays,
      hasValidUrl,
      safeUrl,
      reason: `Verification date (${source.lastVerified}) is after the reference date (${referenceDate}). Confirm manually.`,
    };
  }

  if (source.explicitStatus === 'stale' || (ageDays !== null && ageDays > maxAgeDays)) {
    return {
      status: 'stale',
      label: 'Stale — re-verify',
      tone: 'warning',
      ageDays,
      hasValidUrl,
      safeUrl,
      reason:
        ageDays !== null && ageDays > maxAgeDays
          ? `Last verified ${ageDays} days ago (exceeds ${maxAgeDays}-day review cycle). Confirm on the official portal.`
          : source.statusNote || 'Marked stale; confirm the latest official circular.',
    };
  }

  if (ageDays !== null && ageDays >= Math.floor(maxAgeDays * 0.8)) {
    return {
      status: 'due_soon',
      label: 'Re-verification due soon',
      tone: 'info',
      ageDays,
      hasValidUrl,
      safeUrl,
      reason: `Last verified ${ageDays} days ago (${maxAgeDays}-day review cycle).`,
    };
  }

  return {
    status: 'active',
    label: 'Active (verified)',
    tone: 'success',
    ageDays,
    hasValidUrl,
    safeUrl,
    reason: source.statusNote || 'Verified official HTTPS source within its current review window.',
  };
}

function getSourceWithFreshness(source, referenceDate) {
  return {
    ...source,
    freshness: evaluateSourceFreshness(source, referenceDate),
  };
}

function buildPrimaryAuthority(stateProfile, mode, localBody, barrier) {
  if (mode.id === 'aviation') {
    return {
      tier: 'National',
      title: 'Airport Operator / Airline Grievance Desk (via AirSewa & DGCA)',
      detail:
        'Aviation accessibility is centrally regulated across India under DGCA CAR Section 3, Series M, Part I. State bus or municipal authorities do not govern boarding or terminal accessibility.',
      sourceId: 'airsewa-portal',
    };
  }

  if (mode.id === 'railways') {
    return {
      tier: 'National',
      title: 'Station Master / Divisional Railway Manager (via RailMadad — 139)',
      detail:
        'Indian Railways stations, lifts, platforms, and coaches fall directly under Central Railway Zone jurisdiction across all states/UTs.',
      sourceId: 'railmadad-portal',
    };
  }

  if (mode.id === 'metro_rail') {
    if (stateProfile.id === 'west_bengal') {
      return {
        tier: 'National',
        title: 'Kolkata Metro Railway (Indian Railways Zone — use RailMadad)',
        detail:
          'Unlike JV metro corporations in Delhi, Bengaluru, or Chennai, Kolkata Metro operates as a Central Indian Railways zone. Use RailMadad / CCPD for station-interior barriers.',
        sourceId: 'railmadad-portal',
      };
    }
    return {
      tier: 'State / UT',
      title: stateProfile.metroAuthority,
      detail:
        'Station interiors (lifts, escalators, tactile strips, fare gates) sit with the Metro SPV; footpaths and feeder bays outside station exits typically sit with the local body or PWD.',
      sourceId: stateProfile.sourceIds.find((id) => id.includes('dmrc') || id.includes('bmrcl') || id.includes('cmrl')) || 'harmonised-2021',
    };
  }

  if (mode.id === 'last_mile') {
    return {
      tier: localBody.id === 'rural_block' ? 'District' : 'Local / Field',
      title: `${stateProfile.localFootpathAuthority} (${localBody.label})`,
      detail:
        'Footpaths, kerb ramps, crossings, and approach tracks depend on exact road ownership (municipal, cantonment, development authority, panchayat, state PWD, or NHAI on national highways).',
      sourceId: 'harmonised-2021',
    };
  }

  if (mode.id === 'state_bus') {
    return {
      tier: 'State / UT',
      title: stateProfile.stateBusAuthority,
      detail:
        barrier.id === 'station_amenities'
          ? 'Inter-city terminal toilets, waiting halls, and parking typically sit with the depot/ISBT manager or municipal/development corporation managing the terminal.'
          : 'Inter-city fleet, boarding, and depot barriers belong to the State Road Transport Corporation or State Transport Department.',
      sourceId: stateProfile.sourceIds.find((id) => !id.includes('scpd') && !id.includes('sjsa') && !id.includes('dwdsc') && !id.includes('scd') && !id.includes('sje') && !id.includes('wb-portal') && !id.includes('dmrc') && !id.includes('bmrcl') && !id.includes('cmrl')) || 'morth-bus-code',
    };
  }

  // Default: city_bus
  if (barrier.id === 'station_amenities' || barrier.id === 'boarding_physical') {
    return {
      tier: 'Local / Field',
      title: `${stateProfile.cityBusAuthority} · Local asset owner (${localBody.label})`,
      detail:
        'Confirm whether the barrier is on the bus itself (operator/fleet complaint) or at the shelter, kerb, or waiting bay (municipal body, PWD, or smart-city SPV).',
      sourceId: stateProfile.sourceIds.find((id) => !id.includes('scpd') && !id.includes('sjsa') && !id.includes('dwdsc') && !id.includes('scd') && !id.includes('sje') && !id.includes('wb-portal') && !id.includes('dmrc') && !id.includes('bmrcl') && !id.includes('cmrl')) || 'morth-bus-code',
    };
  }

  return {
    tier: 'State / UT',
    title: stateProfile.cityBusAuthority,
    detail:
      'City bus service barriers generally route to the city bus undertaking or depot controller first, while physical shelter/kerb defects may require a parallel municipal ticket.',
    sourceId: stateProfile.sourceIds.find((id) => !id.includes('scpd') && !id.includes('sjsa') && !id.includes('dwdsc') && !id.includes('scd') && !id.includes('sje') && !id.includes('wb-portal') && !id.includes('dmrc') && !id.includes('bmrcl') && !id.includes('cmrl')) || 'morth-bus-code',
  };
}

function buildEscalationPath(stateProfile, mode) {
  const isCentralMode =
    mode.id === 'aviation' ||
    mode.id === 'railways' ||
    (mode.id === 'metro_rail' && stateProfile.id === 'west_bengal');

  if (isCentralMode) {
    return [
      {
        order: 1,
        level: 'Local / Field',
        authority:
          mode.id === 'aviation'
            ? 'Airport Duty Terminal Manager / Airline Nodal Officer (Appellate Officer)'
            : 'Station Master / On-duty Accessibility Helpdesk',
        action: 'Seek immediate interim assistance and record a written/portal docket reference.',
      },
      {
        order: 2,
        level: 'National',
        authority:
          mode.id === 'aviation'
            ? 'AirSewa Portal (Ministry of Civil Aviation) & DGCA'
            : 'RailMadad (139) / Divisional Railway Manager (DRM)',
        action: 'Escalate unresolved complaints or service denial with objective timestamps and masked receipts.',
      },
      {
        order: 3,
        level: 'National',
        authority: 'Chief Commissioner for Persons with Disabilities (CCPD) / CPGRAMS',
        action: 'File a statutory complaint under RPwD Act 2016 Sec. 74–77 for central-establishment non-compliance.',
      },
    ];
  }

  return [
    {
      order: 1,
      level: 'Local / Field',
      authority:
        mode.id === 'last_mile'
          ? `${stateProfile.localFootpathAuthority}`
          : 'Depot Manager / Station Controller / Ward Engineering Office',
      action: 'Record the exact barrier location, stop/bay label, date, and acknowledgement number.',
    },
    {
      order: 2,
      level: 'District',
      authority: 'District Collector / DM, RTO / RTA & District PwD Welfare Officer',
      action: 'Escalate when agencies dispute ownership (operator vs. municipal/PWD) or miss published timelines.',
    },
    {
      order: 3,
      level: 'State / UT',
      authority: stateProfile.scpdName,
      action: 'File a statutory accessibility complaint for unresolved barriers involving state/UT transit bodies or ULBs.',
    },
    {
      order: 4,
      level: 'National',
      authority: 'CPGRAMS (if central funding/NH corridor applies) or CCPD statutory reference',
      action: 'Use only when a central ministry/highway/railway nexus applies or to locate your State Commissioner office.',
    },
  ];
}

export function resolveJurisdictionRoute(
  {
    stateId = 'delhi',
    modeId = 'city_bus',
    localBodyType = 'municipal_corp',
    barrierCategory = 'boarding_physical',
    stageId = 'pre_audit',
  } = {},
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  const stateProfile = STATE_PROFILES.find((s) => s.id === stateId) || STATE_PROFILES.find((s) => s.id === 'other_state');
  const mode = TRANSPORT_MODES.find((m) => m.id === modeId) || TRANSPORT_MODES[0];
  const localBody = LOCAL_BODY_TYPES.find((l) => l.id === localBodyType) || LOCAL_BODY_TYPES[0];
  const barrier = BARRIER_CATEGORIES.find((b) => b.id === barrierCategory) || BARRIER_CATEGORIES[0];
  const stage = AUDIT_STAGES.find((st) => st.id === stageId) || AUDIT_STAGES[0];

  const isCentralMode =
    mode.id === 'aviation' ||
    mode.id === 'railways' ||
    (mode.id === 'metro_rail' && stateProfile.id === 'west_bengal');

  // Strictly scope sources: national matching mode + state-specific only for non-central modes
  const matchingSources = SOURCE_CATALOG.filter((source) => {
    const modeMatch = source.modes.includes(mode.id);
    if (!modeMatch) return false;
    if (source.level === 'National') return true;
    if (isCentralMode) return false;
    return stateProfile.sourceIds.includes(source.id);
  }).map((source) => getSourceWithFreshness(source, referenceDate));

  // Ensure the local unavailable register note is always visible for city_bus / last_mile even in fallback
  const localUnavailable = SOURCE_CATALOG.find((s) => s.id === 'ward-shelter-register-unavailable');
  if (
    localUnavailable &&
    (mode.id === 'city_bus' || mode.id === 'last_mile') &&
    !matchingSources.some((s) => s.id === localUnavailable.id)
  ) {
    matchingSources.push(getSourceWithFreshness(localUnavailable, referenceDate));
  }

  const conflicts = CONFLICT_AND_GAP_REGISTER.filter(
    (conflict) =>
      conflict.modes.includes(mode.id) &&
      (conflict.affectedStates === 'all' || conflict.affectedStates.includes(stateProfile.id)),
  ).map((conflict) => ({
    ...conflict,
    sources: conflict.sourceIds
      .map((id) => SOURCE_CATALOG.find((s) => s.id === id))
      .filter(Boolean)
      .map((s) => getSourceWithFreshness(s, referenceDate)),
  }));

  const checklist = CHECKLIST_GROUPS.map((group) => ({
    heading: group.heading,
    items: group.items.map((item) => {
      const relevant = item.modes.includes(mode.id);
      const sourceMeta = SOURCE_CATALOG.find((s) => s.id === item.sourceId);
      return {
        ...item,
        relevant,
        priority: relevant ? 'primary' : 'optional',
        source: sourceMeta ? getSourceWithFreshness(sourceMeta, referenceDate) : null,
      };
    }),
  }));

  const warnings = [];
  if (stateProfile.isFallback) {
    warnings.push({
      id: 'fallback-state',
      tone: 'warning',
      message:
        'Your State/UT is not individually catalogued yet. Civic Help Setu refuses to generalize another state’s bus operator or SCPD portal — confirm local contacts through your District Collectorate or CCPD’s directory.',
    });
  }
  if (mode.id === 'metro_rail' && stateProfile.id === 'west_bengal') {
    warnings.push({
      id: 'kolkata-metro-exception',
      tone: 'info',
      message:
        'Jurisdiction exception: Kolkata Metro operates as an Indian Railways zone (central RailMadad & CCPD route), unlike JV metro corporations in Delhi, Bengaluru, or Chennai.',
    });
  }
  if (localBody.id === 'rural_block' && (mode.id === 'city_bus' || mode.id === 'last_mile')) {
    warnings.push({
      id: 'rural-split',
      tone: 'warning',
      message:
        'Rural transit halts rarely have dedicated municipal shelter portals. Coordinate between the Gram Panchayat, Block Development Office, Zilla Parishad, and State PWD.',
    });
  }
  if (localBody.id === 'cantonment_special') {
    warnings.push({
      id: 'cantonment-split',
      tone: 'info',
      message:
        'Cantonment Boards, development authorities, and industrial townships maintain roads separately from adjoining municipal corporations — confirm road ownership before filing.',
    });
  }
  const flaggedSources = matchingSources.filter((s) =>
    ['outdated', 'stale', 'conflicting', 'unavailable', 'unverified'].includes(s.freshness.status),
  );
  if (flaggedSources.length > 0) {
    warnings.push({
      id: 'source-freshness-alerts',
      tone: 'warning',
      message: `${flaggedSources.length} source record(s) in this route are flagged as outdated, stale, unverified, or unavailable online. Review the freshness badges before citing.`,
    });
  }

  return {
    referenceDate,
    isCentralMode,
    isFallbackState: stateProfile.isFallback,
    stateProfile,
    mode,
    localBody,
    barrier,
    stage,
    primaryAuthority: buildPrimaryAuthority(stateProfile, mode, localBody, barrier),
    escalationPath: buildEscalationPath(stateProfile, mode),
    processStages: PROCESS_STAGES,
    sources: matchingSources,
    conflicts,
    checklist,
    warnings,
    ownerSplitNote: mode.ownerSplitNote,
    variationNote: isCentralMode
      ? 'Central statutory mode: rules apply nationally, though approach footpaths outside station/airport gates remain under local municipal/PWD/NHAI ownership.'
      : stateProfile.variationNote,
    authoritiesMatrix: AUTHORITIES_MATRIX,
  };
}

export function filterSources(
  sources = SOURCE_CATALOG,
  { query = '', statusFilter = 'all', levelFilter = 'all', modeFilter = 'all' } = {},
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  const term = String(query || '').trim().toLowerCase();
  return sources
    .map((source) => (source.freshness ? source : getSourceWithFreshness(source, referenceDate)))
    .filter((source) => {
      if (statusFilter !== 'all' && source.freshness.status !== statusFilter) return false;
      if (levelFilter !== 'all' && source.level !== levelFilter) return false;
      if (modeFilter !== 'all' && !(source.modes || []).includes(modeFilter)) return false;
      if (!term) return true;
      const haystack = [
        source.name,
        source.issuingAuthority,
        source.applicableGeography,
        source.ruleVersion,
        source.statusNote,
        ...(source.tags || []),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(term);
    });
}

export function validatePreparationForm(values = {}, fields = WORKFLOW_FORM_FIELDS) {
  const errors = {};
  const privacyWarnings = [];

  for (const field of fields) {
    const raw = String(values[field.id] ?? '').trim();
    if (field.required && !raw) {
      errors[field.id] = `${field.label} is required.`;
    } else if (raw.length > 1500) {
      errors[field.id] = `${field.label} must be 1,500 characters or fewer.`;
    }
    if (raw) {
      const findings = detectSensitivePatterns(raw);
      for (const finding of findings) {
        privacyWarnings.push({
          fieldId: field.id,
          fieldLabel: field.label,
          type: finding.type,
          label: finding.label,
          count: finding.count,
        });
      }
    }
  }

  return {
    errors,
    privacyWarnings,
    isValid: Object.keys(errors).length === 0,
  };
}

export function buildPreparationPacketText({
  route,
  values = {},
  checkedIds = {},
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const resolved = route || resolveJurisdictionRoute({}, referenceDate);
  const lines = [
    FEATURE_TITLE.toUpperCase(),
    `Issue: #${ISSUE_ID} | Personal session-only preparation packet (NOT submitted to any government body)`,
    `Reference date: ${resolved.referenceDate}`,
    '',
    'SELECTED JURISDICTION & CONTEXT',
    `- State / UT: ${resolved.stateProfile.label}${resolved.isFallbackState ? ' [FALLBACK — verify locally]' : ''}`,
    `- Transport mode: ${resolved.mode.label}`,
    `- Local body context: ${resolved.localBody.label}`,
    `- Barrier category: ${resolved.barrier.label}`,
    `- Workflow stage: ${resolved.stage.label}`,
    '',
    'PRIMARY RESPONSIBLE AUTHORITY',
    `- [${resolved.primaryAuthority.tier}] ${resolved.primaryAuthority.title}`,
    `  ${resolved.primaryAuthority.detail}`,
    '',
    'ESCALATION PATHWAY',
    ...resolved.escalationPath.map(
      (step) => `${step.order}. [${step.level}] ${step.authority} — ${step.action}`,
    ),
    '',
    'CASE NOTES (AUTO-REDACTED IF SENSITIVE PATTERNS DETECTED)',
    ...WORKFLOW_FORM_FIELDS.map((field) => {
      const raw = String(values[field.id] ?? '').trim();
      const safe = raw ? redactSensitiveText(raw) : 'Not provided';
      return `- ${field.label}: ${safe}`;
    }),
    '',
    'CHECKLIST STATUS',
  ];

  resolved.checklist.forEach((group) => {
    lines.push(`[${group.heading}]`);
    group.items.forEach((item) => {
      lines.push(`${checkedIds[item.id] ? '- [x]' : '- [ ]'} ${item.text}`);
    });
  });

  lines.push('', 'OFFICIAL SOURCES & FRESHNESS');
  resolved.sources.forEach((source) => {
    lines.push(
      `- ${source.name} [${source.freshness.label}] | Authority: ${source.issuingAuthority} | Geography: ${source.applicableGeography} | Version: ${source.ruleVersion} | Last verified: ${source.lastVerified} | URL: ${source.freshness.safeUrl || 'Unavailable online'}`,
    );
  });

  if (resolved.conflicts.length > 0) {
    lines.push('', 'KNOWN CONFLICTS & INFORMATION GAPS');
    resolved.conflicts.forEach((conflict) => {
      lines.push(`- [${conflict.status.toUpperCase()}] ${conflict.title}: ${conflict.guidance}`);
    });
  }

  lines.push(
    '',
    'PRIVACY & STORAGE',
    `- ${STORAGE_DISCLOSURE.summary}`,
    '',
    'IMPORTANT DISCLAIMER',
    `- ${SCOPE_DISCLAIMER}`,
    `- ${EMERGENCY_SAFETY_NOTICE}`,
  );

  return lines.join('\n');
}

export function buildPreparationPacketJson({
  route,
  values = {},
  checkedIds = {},
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const resolved = route || resolveJurisdictionRoute({}, referenceDate);
  const redactedValues = {};
  for (const field of WORKFLOW_FORM_FIELDS) {
    const raw = String(values[field.id] ?? '').trim();
    redactedValues[field.id] = raw ? redactSensitiveText(raw) : '';
  }

  const completedChecklistIds = resolved.checklist
    .flatMap((group) => group.items)
    .filter((item) => Boolean(checkedIds[item.id]))
    .map((item) => item.id);

  return {
    schemaVersion: '1.0',
    issueId: ISSUE_ID,
    generatedAtReferenceDate: resolved.referenceDate,
    submittedToGovernment: false,
    storagePolicy: SESSION_STORAGE_POLICY,
    context: stripToPublicSummary({
      stateId: resolved.stateProfile.id,
      modeId: resolved.mode.id,
      localBodyType: resolved.localBody.id,
      barrierCategory: resolved.barrier.id,
      stageId: resolved.stage.id,
    }),
    primaryAuthority: {
      tier: resolved.primaryAuthority.tier,
      title: resolved.primaryAuthority.title,
      detail: resolved.primaryAuthority.detail,
    },
    escalationPath: resolved.escalationPath,
    redactedNotes: redactedValues,
    completedChecklistIds,
    sources: resolved.sources.map((source) => ({
      id: source.id,
      name: source.name,
      issuingAuthority: source.issuingAuthority,
      applicableGeography: source.applicableGeography,
      ruleVersion: source.ruleVersion,
      lastVerified: source.lastVerified,
      freshnessStatus: source.freshness.status,
      url: source.freshness.safeUrl,
    })),
    conflicts: resolved.conflicts.map((conflict) => ({
      id: conflict.id,
      status: conflict.status,
      title: conflict.title,
      guidance: conflict.guidance,
    })),
    disclaimer: SCOPE_DISCLAIMER,
  };
}

export function buildIncorrectInfoReportDraft({
  route,
  sourceId = '',
  issueCategory = 'outdated_rule',
  observedDetail = '',
  suggestedUrl = '',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const resolved = route || resolveJurisdictionRoute({}, referenceDate);
  const matchedSource = SOURCE_CATALOG.find((s) => s.id === sourceId) || null;
  const rawDetail = String(observedDetail || '').trim();
  const detailFindings = detectSensitivePatterns(rawDetail);
  const safeDetail = redactSensitiveText(rawDetail).slice(0, 600);
  const sanitizedSuggestedUrl = suggestedUrl ? sanitizeOfficialUrl(suggestedUrl) : null;
  const rejectedSuggestedUrl = Boolean(String(suggestedUrl || '').trim()) && !sanitizedSuggestedUrl;

  const publicContext = stripToPublicSummary({
    stateId: resolved.stateProfile.id,
    modeId: resolved.mode.id,
    localBodyType: resolved.localBody.id,
    barrierCategory: resolved.barrier.id,
    stageId: resolved.stage.id,
    sourceId: matchedSource ? matchedSource.id : 'none',
    reportedStatus: matchedSource
      ? evaluateSourceFreshness(matchedSource, referenceDate).status
      : 'missing',
    issueCategory,
  });

  return {
    draft: {
      schemaVersion: '1.0',
      reportType: 'public-source-correction',
      issueRef: ISSUE_ID,
      referenceDate,
      publicViewSafe: true,
      context: publicContext,
      observedChangeSummary: safeDetail || 'No additional detail provided.',
      suggestedOfficialHttpsUrl: sanitizedSuggestedUrl,
    },
    redactedCount: detailFindings.reduce((sum, item) => sum + item.count, 0),
    redactedTypes: detailFindings.map((item) => item.label),
    rejectedSuggestedUrl,
  };
}
