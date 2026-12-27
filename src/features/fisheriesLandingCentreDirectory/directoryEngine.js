/**
 * Pure domain logic for the Fisheries Landing Centre Ice, Auction &
 * Cold-Chain Facility Status Directory (Issue #6204).
 */

import {
  DEFAULT_COLD_CHAIN_STALE_DAYS,
  DEFAULT_STALE_AFTER_DAYS,
  FACILITY_CATEGORIES,
  FACILITY_CATEGORY_ORDER,
  FACILITY_STATUS,
  ISSUE_CATEGORIES,
  ISSUE_ROUTING_AUTHORITY,
  STEWARD_ROLES,
  daysBetweenIsoDates,
  escapeCsvCell,
  findProhibitedPiiKeys,
  getLocalizedTerms,
  parseCentreRecord,
  redactFreeTextPii,
  validateSourceUrl,
} from './schema.js';

/**
 * Evaluate whether a record or individual facility date is stale relative to referenceDate.
 * Boundary rule: ageDays > staleAfterDays is stale; ageDays === staleAfterDays is still current.
 */
export function assessRecordFreshness(
  lastVerifiedAt,
  referenceDate,
  staleAfterDays = DEFAULT_STALE_AFTER_DAYS
) {
  if (!lastVerifiedAt) {
    return {
      isStale: true,
      state: 'missing_verification',
      ageDays: null,
      message: 'No verification date recorded. Confirm availability directly with the fisheries office.',
    };
  }
  const ageDays = daysBetweenIsoDates(lastVerifiedAt, referenceDate);
  if (ageDays === null) {
    return {
      isStale: true,
      state: 'invalid_date',
      ageDays: null,
      message: 'Verification date could not be parsed. Treat status as unverified.',
    };
  }
  if (ageDays < 0) {
    return {
      isStale: false,
      state: 'future_date_check',
      ageDays,
      message: 'Verification date is ahead of the current date; double-check date entry.',
    };
  }
  if (ageDays > staleAfterDays) {
    return {
      isStale: true,
      state: 'stale',
      ageDays,
      message: `Last verified ${ageDays} days ago (exceeds ${staleAfterDays}-day freshness threshold).`,
    };
  }
  return {
    isStale: false,
    state: 'current',
    ageDays,
    message: `Verified ${ageDays} day${ageDays === 1 ? '' : 's'} ago.`,
  };
}

/**
 * Compute overall landing-centre operational summary WITHOUT letting a closed
 * ice plant (or any single non-blocking amenity) imply the entire centre is closed.
 */
export function computeCentreSummary(centre) {
  const facilities = centre?.facilities || {};
  const entries = FACILITY_CATEGORY_ORDER.map((category) => ({
    category,
    status: facilities[category]?.status || FACILITY_STATUS.UNKNOWN,
  }));

  const openCount = entries.filter((e) => e.status === FACILITY_STATUS.OPEN).length;
  const limitedCount = entries.filter((e) => e.status === FACILITY_STATUS.LIMITED).length;
  const closedCount = entries.filter((e) => e.status === FACILITY_STATUS.CLOSED).length;
  const maintenanceCount = entries.filter((e) => e.status === FACILITY_STATUS.MAINTENANCE).length;
  const unknownCount = entries.filter(
    (e) => e.status === FACILITY_STATUS.UNKNOWN || e.status === FACILITY_STATUS.UNVERIFIED
  ).length;

  const auctionStatus = facilities[FACILITY_CATEGORIES.AUCTION_HALL]?.status;
  const iceStatus = facilities[FACILITY_CATEGORIES.ICE_PLANT]?.status;

  let overallLabel = 'Status unconfirmed';
  if (centre?.supersededBy) {
    overallLabel = 'Superseded record';
  } else if (openCount > 0 || limitedCount > 0) {
    if (iceStatus === FACILITY_STATUS.CLOSED || iceStatus === FACILITY_STATUS.MAINTENANCE) {
      overallLabel = 'Centre active (ice plant unavailable)';
    } else if (closedCount > 0 || maintenanceCount > 0) {
      overallLabel = 'Partially operating';
    } else if (limitedCount > 0) {
      overallLabel = 'Open with limited facilities';
    } else {
      overallLabel = 'Operating';
    }
  } else if (closedCount === entries.length && entries.length > 0) {
    overallLabel = 'All listed facilities closed';
  } else if (auctionStatus === FACILITY_STATUS.CLOSED && openCount === 0) {
    overallLabel = 'Auction hall closed — other services unconfirmed';
  }

  return {
    overallLabel,
    counts: {
      open: openCount,
      limited: limitedCount,
      closed: closedCount,
      maintenance: maintenanceCount,
      unknown: unknownCount,
    },
    isWholeCentreClosed: closedCount === entries.length && entries.length > 0,
  };
}

/**
 * Determine whether cold-chain capacity may be displayed.
 * Rule: Show capacity ONLY when backed by current, official, verified data.
 */
export function resolveColdChainDisplay(
  centre,
  referenceDate,
  staleAfterDays = DEFAULT_COLD_CHAIN_STALE_DAYS
) {
  const cold = centre?.facilities?.[FACILITY_CATEGORIES.COLD_STORAGE];
  if (!cold) {
    return {
      showCapacity: false,
      capacityLabel: 'Withheld — no official cold-chain record published.',
      reason: 'missing_record',
    };
  }
  if (!cold.officialSourceBacked) {
    return {
      showCapacity: false,
      capacityLabel: 'Withheld — not backed by verified official data.',
      reason: 'not_official_backed',
    };
  }
  const freshness = assessRecordFreshness(cold.lastVerifiedAt, referenceDate, staleAfterDays);
  if (freshness.isStale) {
    return {
      showCapacity: false,
      capacityLabel: 'Withheld — official cold-chain data is stale.',
      reason: freshness.state,
    };
  }
  if (cold.status === FACILITY_STATUS.UNVERIFIED || cold.status === FACILITY_STATUS.UNKNOWN) {
    return {
      showCapacity: false,
      capacityLabel: 'Withheld — facility status is unverified.',
      reason: 'status_unverified',
    };
  }
  if (typeof cold.coldChainCapacityTonnes !== 'number' || !Number.isFinite(cold.coldChainCapacityTonnes)) {
    return {
      showCapacity: false,
      capacityLabel: 'Not officially published.',
      reason: 'capacity_absent',
    };
  }
  return {
    showCapacity: true,
    capacityTonnes: cold.coldChainCapacityTonnes,
    capacityLabel: `${cold.coldChainCapacityTonnes} tonnes (verified ${cold.lastVerifiedAt})`,
    reason: 'verified_current',
  };
}

/**
 * Detect conflicts between a centre's base facility statuses and newer/competing
 * external status reports (or maintenance notices indicating closure while base says open).
 */
export function detectStatusConflicts(centre) {
  const conflicts = [];
  const facilities = centre?.facilities || {};

  for (const ext of centre?.externalStatusReports || []) {
    const base = facilities[ext.category];
    if (!base) continue;
    if (ext.reportedStatus && base.status !== ext.reportedStatus) {
      conflicts.push({
        id: `conflict-ext-${ext.id || ext.category}`,
        category: ext.category,
        type: 'external_report_mismatch',
        baseStatus: base.status,
        competingStatus: ext.reportedStatus,
        competingDate: ext.reportedAt || null,
        sourceLabel: ext.sourceLabel || 'External report',
        sourceUrl: ext.sourceUrl || null,
        summary:
          ext.summary ||
          `Base record reports "${base.status}" while external report states "${ext.reportedStatus}".`,
      });
    }
  }

  for (const notice of centre?.maintenanceNotices || []) {
    const base = facilities[notice.category];
    if (!base) continue;
    if (base.status === FACILITY_STATUS.OPEN) {
      conflicts.push({
        id: `conflict-maint-${notice.id || notice.category}`,
        category: notice.category,
        type: 'maintenance_vs_open_status',
        baseStatus: base.status,
        competingStatus: FACILITY_STATUS.MAINTENANCE,
        competingDate: notice.startDate || null,
        sourceLabel: notice.sourceLabel || 'Maintenance notice',
        sourceUrl: notice.sourceUrl || null,
        summary: `Maintenance notice "${notice.title}" is active from ${notice.startDate} while facility status is still marked open.`,
      });
    }
  }

  return conflicts;
}

/**
 * Filter and annotate landing centres using multi-facet criteria.
 */
export function filterLandingCentres(centres, filters = {}, referenceDate) {
  const {
    query = '',
    state = 'all',
    district = 'all',
    category = 'all',
    status = 'all',
    onlyDrinkingWaterSafe = false,
    onlyStepFree = false,
    onlyVerifiedColdChain = false,
    includeSuperseded = false,
    onlyStaleOrConflicting = false,
    staleAfterDays = DEFAULT_STALE_AFTER_DAYS,
  } = filters;

  const needle = typeof query === 'string' ? query.trim().toLowerCase() : '';

  return (Array.isArray(centres) ? centres : []).filter((centre) => {
    if (!includeSuperseded && centre.supersededBy) return false;
    if (state !== 'all' && centre.state !== state) return false;
    if (district !== 'all' && centre.district !== district) return false;

    if (needle) {
      const hay = [
        centre.name,
        centre.district,
        centre.state,
        centre.responsibleAuthority,
        centre.jurisdiction,
        centre.id,
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(needle)) return false;
    }

    if (category !== 'all') {
      const facility = centre.facilities?.[category];
      if (!facility) return false;
      if (status !== 'all' && facility.status !== status) return false;
    } else if (status !== 'all') {
      const anyMatch = FACILITY_CATEGORY_ORDER.some(
        (cat) => centre.facilities?.[cat]?.status === status
      );
      if (!anyMatch) return false;
    }

    if (onlyDrinkingWaterSafe) {
      if (centre.facilities?.[FACILITY_CATEGORIES.DRINKING_WATER]?.drinkingWaterSafe !== true) {
        return false;
      }
    }

    if (onlyStepFree) {
      if (centre.facilities?.[FACILITY_CATEGORIES.ACCESSIBILITY]?.stepFreeAccess !== true) {
        return false;
      }
    }

    if (onlyVerifiedColdChain) {
      const cc = resolveColdChainDisplay(centre, referenceDate, staleAfterDays);
      if (!cc.showCapacity) return false;
    }

    if (onlyStaleOrConflicting) {
      const freshness = assessRecordFreshness(centre.lastVerifiedAt, referenceDate, staleAfterDays);
      const conflicts = detectStatusConflicts(centre);
      if (!freshness.isStale && conflicts.length === 0 && !centre.sourceUnavailable) {
        return false;
      }
    }

    return true;
  });
}

/**
 * Route a structured facility issue report to the relevant fisheries department,
 * local body, or harbour management office based on issue type and jurisdiction.
 */
export function routeIssueReport(centre, issueCategory) {
  if (!centre) {
    return {
      routedTo: ISSUE_ROUTING_AUTHORITY.FISHERIES_DEPARTMENT,
      officeName: 'State Fisheries Department (select a landing centre first)',
      escalationNote: 'Identify the coastal district and landing centre before filing a report.',
      officialUrl: null,
      slaNote: 'Confirm official acknowledgement timelines with the responsible office.',
    };
  }

  switch (issueCategory) {
    case ISSUE_CATEGORIES.SANITATION_FAILURE:
    case ISSUE_CATEGORIES.DRINKING_WATER_ISSUE:
      return {
        routedTo: ISSUE_ROUTING_AUTHORITY.LOCAL_BODY,
        officeName: `${centre.localBody} (with copy to ${centre.responsibleAuthority})`,
        escalationNote:
          'Public sanitation, waste drainage, and drinking-water upkeep typically fall under the local body / harbour sanitation desk; escalate to the District Fisheries Officer if unresolved.',
        officialUrl: centre.officialContact?.contactUrl || centre.sourceUrl,
        slaNote: 'This tool prepares a structured draft only and does not dispatch to government servers.',
      };
    case ISSUE_CATEGORIES.BROKEN_ICE_MACHINE:
    case ISSUE_CATEGORIES.COLD_STORAGE_FAULT:
    case ISSUE_CATEGORIES.UNSAFE_AUCTION_FLOOR:
    case ISSUE_CATEGORIES.ACCESSIBILITY_BARRIER:
      return {
        routedTo: ISSUE_ROUTING_AUTHORITY.FISHERIES_DEPARTMENT,
        officeName: `${centre.responsibleAuthority} — ${centre.district} District Office`,
        escalationNote:
          'Operational safety, ice/cold-chain plant repairs, auction floor hazards, and worker accessibility upgrades route to the responsible Fisheries Department office.',
        officialUrl: centre.officialContact?.contactUrl || centre.sourceUrl,
        slaNote: 'Request a written acknowledgement reference from the district fisheries desk.',
      };
    default:
      return {
        routedTo: ISSUE_ROUTING_AUTHORITY.HARBOUR_MANAGEMENT,
        officeName: `${centre.responsibleAuthority} (${centre.jurisdiction})`,
        escalationNote:
          'General landing-centre reports start with the responsible authority listed for this jurisdiction.',
        officialUrl: centre.officialContact?.contactUrl || centre.sourceUrl,
        slaNote: 'Confirm whether harbour management or local-body offices share jurisdiction.',
      };
  }
}

/**
 * Validate, redact PII from, and create a structured facility issue report draft.
 */
export function createIssueReportDraft({ centre, category, description, reporterRole = 'fisher_worker', nowIso }) {
  const errors = [];
  if (!centre || !centre.id) errors.push('Select a valid landing centre.');
  if (!Object.values(ISSUE_CATEGORIES).includes(category)) {
    errors.push('Select a valid issue category.');
  }
  const rawDescription = typeof description === 'string' ? description.trim() : '';
  if (rawDescription.length < 10) {
    errors.push('Describe the facility issue in at least 10 characters.');
  }

  const piiKeys = findProhibitedPiiKeys({ category, description, reporterRole });
  if (piiKeys.length > 0) {
    errors.push(`Remove prohibited PII fields: ${piiKeys.join(', ')}.`);
  }

  const { text: sanitizedDescription, redactedCount } = redactFreeTextPii(rawDescription);
  const routing = routeIssueReport(centre, category);

  if (errors.length > 0) {
    return { ok: false, errors, redactedCount };
  }

  return {
    ok: true,
    report: {
      id: `issue-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      centreId: centre.id,
      centreName: centre.name,
      district: centre.district,
      state: centre.state,
      jurisdiction: centre.jurisdiction,
      category,
      description: sanitizedDescription,
      reporterRole: String(reporterRole || 'fisher_worker').trim(),
      redactedCount,
      routing,
      submittedAt: nowIso || new Date().toISOString(),
      dispatchStatus: 'draft_local_only',
    },
    redactedCount,
  };
}

/**
 * Apply an authorized data steward verification or correction to a centre facility.
 * Mandatory rules:
 * - Only data_steward or district_moderator roles may edit verified records.
 * - Any correction to an already-verified record MUST include a non-empty reason (>= 8 chars).
 * - Preserves an immutable edit-history entry with before/after values, actor role, timestamp, and source URL.
 */
export function applyStewardUpdate({
  centre,
  actorRole,
  actorLabel = 'Data steward',
  category,
  newStatus,
  newDetails,
  verifiedDate,
  sourceUrl,
  reason,
  timestampIso,
}) {
  if (![STEWARD_ROLES.DATA_STEWARD, STEWARD_ROLES.DISTRICT_MODERATOR].includes(actorRole)) {
    return {
      ok: false,
      error: 'Only authorized data stewards or district moderators can verify or correct records.',
    };
  }
  if (!centre || !FACILITY_CATEGORY_ORDER.includes(category)) {
    return { ok: false, error: 'Select a valid landing centre and facility category.' };
  }
  if (!Object.values(FACILITY_STATUS).includes(newStatus)) {
    return { ok: false, error: 'Select a valid facility status.' };
  }

  const trimmedReason = typeof reason === 'string' ? reason.trim() : '';
  const prevFacility = centre.facilities?.[category];
  const isCorrection = prevFacility && prevFacility.status !== newStatus;
  if ((centre.verifiedBySteward || isCorrection) && trimmedReason.length < 8) {
    return {
      ok: false,
      error: 'A correction reason (at least 8 characters) is required when updating verified records.',
    };
  }

  const urlToCheck = sourceUrl && sourceUrl.trim() ? sourceUrl.trim() : centre.sourceUrl;
  const urlCheck = validateSourceUrl(urlToCheck, { requireOfficialDomain: true });
  if (!urlCheck.valid) {
    return { ok: false, error: `Invalid official source URL: ${urlCheck.reason}` };
  }

  const { text: cleanReason } = redactFreeTextPii(trimmedReason);
  const { text: cleanDetails } = redactFreeTextPii(
    typeof newDetails === 'string' && newDetails.trim()
      ? newDetails.trim()
      : prevFacility?.details || 'Updated by authorized steward.'
  );

  const historyEntry = {
    id: `ed-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    timestamp: timestampIso || new Date().toISOString(),
    actorRole,
    actorLabel: String(actorLabel || 'Authorized Steward').trim(),
    fieldChanged: `facilities.${category}.status`,
    previousValue: prevFacility?.status || FACILITY_STATUS.UNKNOWN,
    newValue: newStatus,
    reason: cleanReason || 'Periodic steward verification completed.',
    sourceUrl: urlCheck.url,
  };

  const updatedCentre = {
    ...centre,
    verifiedBySteward: true,
    lastVerifiedAt: verifiedDate || centre.lastVerifiedAt,
    facilities: {
      ...centre.facilities,
      [category]: {
        ...prevFacility,
        status: newStatus,
        details: cleanDetails,
        lastVerifiedAt: verifiedDate || prevFacility?.lastVerifiedAt || centre.lastVerifiedAt,
        officialSourceBacked: true,
      },
    },
    editHistory: [historyEntry, ...(centre.editHistory || [])],
  };

  return { ok: true, centre: updatedCentre, historyEntry };
}

/**
 * Parse a batch of raw landing-centre records and partition valid vs invalid entries.
 */
export function parseCentreCatalog(rawList) {
  const valid = [];
  const rejected = [];
  for (const item of Array.isArray(rawList) ? rawList : []) {
    const parsed = parseCentreRecord(item);
    if (parsed.validation.valid) {
      valid.push(parsed.record);
    } else {
      rejected.push({ id: item?.id || 'unknown', errors: parsed.validation.errors });
    }
  }
  return { valid, rejected };
}

/**
 * Build a low-bandwidth plain-text summary sheet for a landing centre.
 */
export function buildPlainTextSheet(centre, { lang = 'en', referenceDate } = {}) {
  const terms = getLocalizedTerms(lang);
  const summary = computeCentreSummary(centre);
  const coldChain = resolveColdChainDisplay(centre, referenceDate);
  const freshness = assessRecordFreshness(centre.lastVerifiedAt, referenceDate);
  const conflicts = detectStatusConflicts(centre);

  const lines = [
    `${centre.name}`,
    `ID: ${centre.id} | ${centre.district}, ${centre.state}`,
    `Jurisdiction: ${centre.jurisdiction}`,
    `Responsible authority: ${centre.responsibleAuthority}`,
    `Overall summary: ${summary.overallLabel}`,
    `Source layer: ${terms.publicFact}${centre.isIllustrative ? ' (Illustrative demo)' : ''}`,
    `Source URL: ${centre.sourceUrl}`,
    `Effective: ${centre.effectiveDate || 'Not published'} | Published: ${centre.publicationDate || 'Not published'} | Last verified: ${centre.lastVerifiedAt || 'Not verified'}`,
    `Freshness: ${freshness.message}`,
    `Operating hours: ${centre.operatingHours}`,
    `Access conditions: ${centre.accessConditions}`,
    `Cold-chain capacity: ${coldChain.capacityLabel}`,
    'Facilities:',
    ...FACILITY_CATEGORY_ORDER.map((cat) => {
      const f = centre.facilities?.[cat];
      return `- ${cat}: ${f?.status || FACILITY_STATUS.UNKNOWN} (verified: ${f?.lastVerifiedAt || 'n/a'}) — ${f?.details || ''}`;
    }),
  ];

  if (conflicts.length > 0) {
    lines.push('Conflicts:');
    conflicts.forEach((c) => lines.push(`- [${c.category}] ${c.summary}`));
  }
  if (centre.maintenanceNotices?.length > 0) {
    lines.push('Maintenance notices:');
    centre.maintenanceNotices.forEach((m) =>
      lines.push(
        `- ${m.title} (${m.startDate} to ${m.expectedRestoration || 'not published'}) | ${m.sourceUrl}`
      )
    );
  }
  return lines.join('\n');
}

/**
 * Export filtered centres to formula-safe CSV.
 */
export function exportCentresToCsv(centres, referenceDate) {
  const headers = [
    'id',
    'name',
    'state',
    'district',
    'jurisdiction',
    'responsible_authority',
    'overall_status',
    'ice_plant',
    'auction_hall',
    'cold_storage',
    'cold_chain_capacity_display',
    'sanitation',
    'drinking_water',
    'accessibility',
    'last_verified_at',
    'stale_alert',
    'conflict_count',
    'source_url',
  ];

  const rows = (Array.isArray(centres) ? centres : []).map((centre) => {
    const summary = computeCentreSummary(centre);
    const coldChain = resolveColdChainDisplay(centre, referenceDate);
    const freshness = assessRecordFreshness(centre.lastVerifiedAt, referenceDate);
    const conflicts = detectStatusConflicts(centre);

    return [
      centre.id,
      centre.name,
      centre.state,
      centre.district,
      centre.jurisdiction,
      centre.responsibleAuthority,
      summary.overallLabel,
      centre.facilities?.[FACILITY_CATEGORIES.ICE_PLANT]?.status,
      centre.facilities?.[FACILITY_CATEGORIES.AUCTION_HALL]?.status,
      centre.facilities?.[FACILITY_CATEGORIES.COLD_STORAGE]?.status,
      coldChain.capacityLabel,
      centre.facilities?.[FACILITY_CATEGORIES.SANITATION]?.status,
      centre.facilities?.[FACILITY_CATEGORIES.DRINKING_WATER]?.status,
      centre.facilities?.[FACILITY_CATEGORIES.ACCESSIBILITY]?.status,
      centre.lastVerifiedAt || '',
      freshness.isStale ? 'STALE' : 'CURRENT',
      conflicts.length,
      centre.sourceUrl,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return [headers.map(escapeCsvCell).join(','), ...rows].join('\n');
}
