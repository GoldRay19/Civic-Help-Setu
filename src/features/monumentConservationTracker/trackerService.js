/**
 * Core service layer for the Public Archaeological Monument Conservation
 * Work Notice and Visitor Impact Tracker (#6212).
 *
 * Keeps data indexing, filtering, timeline generation, multi-agency contact
 * routing, printable group visit updates, report validation, and safe CSV
 * export pure and unit-testable.
 */

import {
  CATALOG_REFERENCE_DATE,
  CONSERVATION_NOTICES,
  DATASET_METADATA,
  HERITAGE_AUTHORITIES,
  PROTECTED_MONUMENTS,
} from './catalog.js';
import {
  ACCESS_STATUSES,
  REPORT_CATEGORIES,
  SOURCE_STATUSES,
  WORK_CATEGORIES,
  detectSensitiveSecurityDetails,
  diffCalendarDays,
  evaluateEffectiveWindow,
  evaluateFreshness,
  formatNoticeDate,
  redactPersonalInfo,
} from './schema.js';

/**
 * Simulated async source loader so the UI exercises loading, error, retry,
 * and unavailable-source states with recovery guidance.
 */
export async function loadConservationCatalog({
  simulateMode = 'normal',
  latencyMs = 0,
} = {}) {
  if (latencyMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, latencyMs));
  }

  if (simulateMode === 'error') {
    throw new Error('Unable to reach the conservation notice feed. Verify network connectivity or retry.');
  }

  if (simulateMode === 'unavailable') {
    return {
      sourceAvailable: false,
      unavailableReason:
        'Upstream heritage notice feed is temporarily unavailable. Showing metadata disclaimer only — no closure status is assumed.',
      metadata: DATASET_METADATA,
      authorities: HERITAGE_AUTHORITIES,
      monuments: PROTECTED_MONUMENTS,
      notices: [],
    };
  }

  return {
    sourceAvailable: true,
    unavailableReason: null,
    metadata: DATASET_METADATA,
    authorities: HERITAGE_AUTHORITIES,
    monuments: PROTECTED_MONUMENTS,
    notices: CONSERVATION_NOTICES,
  };
}

/**
 * Returns a Map of authorityId -> authority object.
 */
export function buildAuthorityMap(authorities = HERITAGE_AUTHORITIES) {
  return new Map(authorities.map((a) => [a.id, a]));
}

/**
 * Returns a Map of monumentId -> monument object.
 */
export function buildMonumentMap(monuments = PROTECTED_MONUMENTS) {
  return new Map(monuments.map((m) => [m.id, m]));
}

/**
 * Detect duplicate monument names (case-insensitive trimmed comparison) across
 * distinct monument identifiers so the UI always disambiguates them.
 */
export function findDuplicateMonumentNames(monuments = PROTECTED_MONUMENTS) {
  const byName = new Map();
  for (const m of monuments) {
    const key = String(m.name || '').trim().toLowerCase();
    if (!key) continue;
    const list = byName.get(key) || [];
    list.push(m.id);
    byName.set(key, list);
  }
  const duplicates = new Set();
  for (const ids of byName.values()) {
    if (ids.length > 1) {
      for (const id of ids) duplicates.add(id);
    }
  }
  return duplicates;
}

/**
 * Join notices with monument, authority, duplicate-name flag, freshness status,
 * schedule window, and conflict links without merging official vs editorial layers.
 */
export function enrichNotices({
  notices = CONSERVATION_NOTICES,
  monuments = PROTECTED_MONUMENTS,
  authorities = HERITAGE_AUTHORITIES,
  referenceDate = CATALOG_REFERENCE_DATE,
} = {}) {
  const monumentMap = buildMonumentMap(monuments);
  const authorityMap = buildAuthorityMap(authorities);
  const duplicateIds = findDuplicateMonumentNames(monuments);
  const noticeById = new Map(notices.map((n) => [n.id, n]));

  return notices.map((notice) => {
    const monument = monumentMap.get(notice.monumentId) || null;
    const authority = authorityMap.get(notice.authorityId) || null;
    const freshness = evaluateFreshness(notice, referenceDate);
    const effectiveWindow = evaluateEffectiveWindow(notice, referenceDate);
    const conflictsWith = notice.conflictsWithNoticeId
      ? noticeById.get(notice.conflictsWithNoticeId) || null
      : null;
    const supersedes = notice.supersedesNoticeId
      ? noticeById.get(notice.supersedesNoticeId) || null
      : null;
    const supersededBy = notice.supersededByNoticeId
      ? noticeById.get(notice.supersededByNoticeId) || null
      : null;

    return {
      ...notice,
      monument,
      authority,
      isDuplicateName: monument ? duplicateIds.has(monument.id) : false,
      freshness,
      effectiveWindow,
      hasPublicTenderLink: Boolean(notice.tenderUrl),
      hasConflict: Boolean(notice.conflictsWithNoticeId),
      conflictsWithRef: conflictsWith?.documentRef || notice.conflictsWithNoticeId || null,
      supersedesRef: supersedes?.documentRef || notice.supersedesNoticeId || null,
      supersededByRef: supersededBy?.documentRef || notice.supersededByNoticeId || null,
      isHistorical:
        notice.accessStatus === ACCESS_STATUSES.SUPERSEDED ||
        notice.accessStatus === ACCESS_STATUSES.WITHDRAWN,
      isEmergency: notice.workCategory === WORK_CATEGORIES.EMERGENCY_STRUCTURAL_ADVISORY,
    };
  });
}

/**
 * Multi-facet filter supporting text search, jurisdiction, district, authority,
 * routine vs emergency category, access status, tender availability, and historical toggle.
 */
export function filterEnrichedNotices(items = [], filters = {}) {
  const query = String(filters.search || '').trim().toLowerCase();
  const jurisdiction = filters.jurisdiction || 'all';
  const district = filters.district || 'all';
  const authorityId = filters.authorityId || 'all';
  const workCategory = filters.workCategory || 'all';
  const accessStatus = filters.accessStatus || 'all';
  const sourceFilter = filters.sourceFilter || 'all';
  const includeHistorical = filters.includeHistorical !== false;

  return items.filter((item) => {
    if (!includeHistorical && item.isHistorical) return false;
    if (jurisdiction !== 'all' && item.jurisdiction !== jurisdiction) return false;
    if (district !== 'all' && item.monument?.district !== district) return false;
    if (authorityId !== 'all' && item.authorityId !== authorityId) return false;
    if (workCategory !== 'all' && item.workCategory !== workCategory) return false;
    if (accessStatus !== 'all' && item.accessStatus !== accessStatus) return false;

    if (sourceFilter === 'with_tender' && !item.hasPublicTenderLink) return false;
    if (sourceFilter === 'stale_or_unavailable' && !item.freshness.isStale && item.sourceStatus === SOURCE_STATUSES.AVAILABLE) {
      return false;
    }
    if (sourceFilter === 'conflicts_only' && !item.hasConflict) return false;

    if (query) {
      const haystack = [
        item.monumentId,
        item.monument?.name,
        item.monument?.district,
        item.monument?.state,
        item.documentRef,
        item.title,
        item.authority?.name,
        item.authority?.shortName,
        item.phaseLabel,
        item.tenderRef,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    return true;
  });
}

/**
 * Derive dropdown facet options cleanly from the current monument/authority sets.
 */
export function getDirectoryFacets(monuments = PROTECTED_MONUMENTS, authorities = HERITAGE_AUTHORITIES) {
  const districts = [...new Set(monuments.map((m) => m.district).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b),
  );
  const sortedAuthorities = [...authorities].sort((a, b) => a.shortName.localeCompare(b.shortName));
  return { districts, authorities: sortedAuthorities };
}

/**
 * Compute transparent summary KPIs across enriched notices.
 */
export function computeSummaryMetrics(items = []) {
  const uniqueMonuments = new Set(items.map((i) => i.monumentId).filter(Boolean));
  return {
    totalNotices: items.length,
    monumentCount: uniqueMonuments.size,
    emergencyCount: items.filter((i) => i.isEmergency && !i.isHistorical).length,
    routineCount: items.filter((i) => !i.isEmergency && !i.isHistorical).length,
    conflictCount: items.filter((i) => i.hasConflict).length,
    staleOrUnavailableCount: items.filter((i) => i.freshness.isStale).length,
    withdrawnOrSupersededCount: items.filter((i) => i.isHistorical).length,
    tenderLinkedCount: items.filter((i) => i.hasPublicTenderLink).length,
  };
}

/**
 * Build a chronological timeline of notice publications, phase transitions,
 * amendments, supersessions, reopenings, and withdrawn restrictions.
 */
export function buildAmendmentTimeline(enrichedNotices = [], monumentId = 'all') {
  const filtered =
    monumentId && monumentId !== 'all'
      ? enrichedNotices.filter((n) => n.monumentId === monumentId)
      : enrichedNotices;

  const events = filtered.map((n) => {
    let eventType = 'published';
    if (n.accessStatus === ACCESS_STATUSES.WITHDRAWN) eventType = 'withdrawn';
    else if (n.accessStatus === ACCESS_STATUSES.SUPERSEDED) eventType = 'superseded';
    else if (n.accessStatus === ACCESS_STATUSES.REOPENED) eventType = 'reopened';
    else if (n.amendsNoticeId || n.supersedesNoticeId) eventType = 'amended';
    else if (n.isEmergency) eventType = 'emergency_advisory';

    return {
      id: `evt-${n.id}`,
      noticeId: n.id,
      date: n.publicationDate || n.effectiveDate || null,
      effectiveDate: n.effectiveDate,
      lastVerifiedDate: n.lastVerifiedDate,
      eventType,
      monumentId: n.monumentId,
      monumentName: n.monument?.name || n.monumentId,
      district: n.monument?.district || 'Unknown',
      documentRef: n.documentRef,
      phaseLabel: n.phaseLabel,
      title: n.title,
      accessStatus: n.accessStatus,
      workCategory: n.workCategory,
      authorityName: n.authority?.shortName || n.authorityId,
      supersedesRef: n.supersedesRef,
      supersededByRef: n.supersededByRef,
      conflictsWithRef: n.conflictsWithRef,
      withdrawalReason: n.withdrawalReason,
      officialSummary: n.officialRecord?.summary || null,
      sourceUrl: n.sourceUrl,
      isStale: n.freshness.isStale,
    };
  });

  // Sort newest first; records with missing dates placed at the bottom deterministically
  return events.sort((a, b) => {
    if (!a.date && !b.date) return a.noticeId.localeCompare(b.noticeId);
    if (!a.date) return 1;
    if (!b.date) return -1;
    return b.date.localeCompare(a.date);
  });
}

/**
 * Resolve the responsible heritage authority for a damaged-signage or
 * inaccessible-visitor-information report, honoring multi-agency zone mapping.
 */
export function resolveResponsibleAuthority({
  monumentId,
  zone = 'core_monument',
  monuments = PROTECTED_MONUMENTS,
  authorities = HERITAGE_AUTHORITIES,
  referenceDate = CATALOG_REFERENCE_DATE,
} = {}) {
  const monument = monuments.find((m) => m.id === monumentId) || null;
  const authorityMap = buildAuthorityMap(authorities);

  if (!monument) {
    return {
      resolved: false,
      reason: 'Select a protected monument to identify the responsible heritage authority.',
      monument: null,
      authority: null,
      isMultiAgency: false,
      contactWarning: null,
    };
  }

  const mappedAuthorityId = monument.zoneAuthorityMap?.[zone] || monument.primaryAuthorityId;
  const authority = authorityMap.get(mappedAuthorityId) || authorityMap.get(monument.primaryAuthorityId) || null;

  if (!authority) {
    return {
      resolved: false,
      reason: 'No verified custodian contact is mapped for this site/zone.',
      monument,
      authority: null,
      isMultiAgency: monument.coManagingAuthorityIds.length > 0,
      contactWarning: 'Contact record unavailable; verify custodian through the official state or ASI directory.',
    };
  }

  const contactAge = diffCalendarDays(authority.lastVerifiedDate, referenceDate);
  let contactWarning = null;
  if (authority.contactVerificationStatus === 'unverified_contact') {
    contactWarning =
      'This authority desk contact requires re-verification. Use the official portal link rather than relying on unverified third-party numbers.';
  } else if (contactAge === null || contactAge > 90) {
    contactWarning =
      'Authority contact metadata is older than 90 days. Verify current desk details on the official portal.';
  }

  return {
    resolved: true,
    monument,
    zone,
    authority,
    isMultiAgency: monument.coManagingAuthorityIds.length > 0,
    contactWarning,
  };
}

/**
 * Validate and build a privacy-safe, security-screened damaged-signage report
 * routed to the verified responsible authority. Nothing is transmitted externally.
 */
export function validateAndCreateSignageReport(input = {}, options = {}) {
  const errors = [];
  const monumentId = String(input.monumentId || '').trim();
  const zone = String(input.zone || 'core_monument').trim();
  const category = String(input.category || '').trim();
  const observationDate = String(input.observationDate || '').trim();
  const rawDescription = String(input.description || '').trim();
  const rawLocationHint = String(input.locationHint || '').trim();

  if (!monumentId) errors.push('Please select a protected monument.');
  if (!Object.values(REPORT_CATEGORIES).includes(category)) {
    errors.push('Please choose a valid issue category.');
  }
  if (rawDescription.length < 12) {
    errors.push('Please provide at least 12 characters describing the signage or accessibility issue.');
  }
  if (observationDate && !/^\d{4}-\d{2}-\d{2}$/.test(observationDate)) {
    errors.push('Observation date must be in YYYY-MM-DD format.');
  }

  // Block heritage-security/theft-facilitating details strictly
  const combinedText = `${rawLocationHint} ${rawDescription}`;
  const secCheck = detectSensitiveSecurityDetails(combinedText);
  if (secCheck.blocked) {
    for (const match of secCheck.matches) {
      errors.push(`Security safeguard: ${match.reason}`);
    }
  }

  const routing = resolveResponsibleAuthority({
    monumentId,
    zone,
    monuments: options.monuments || PROTECTED_MONUMENTS,
    authorities: options.authorities || HERITAGE_AUTHORITIES,
    referenceDate: options.referenceDate || CATALOG_REFERENCE_DATE,
  });

  if (monumentId && !routing.resolved) {
    errors.push(routing.reason || 'Responsible authority could not be resolved.');
  }

  if (errors.length > 0) {
    return { ok: false, errors, report: null };
  }

  const descClean = redactPersonalInfo(rawDescription);
  const locClean = redactPersonalInfo(rawLocationHint);
  const redactions = [...new Set([...descClean.redactions, ...locClean.redactions])];

  const reportId = `SGN-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;

  return {
    ok: true,
    errors: [],
    report: {
      id: reportId,
      createdAt: options.nowIso || new Date().toISOString(),
      monumentId,
      monumentName: routing.monument?.name || monumentId,
      district: routing.monument?.district || null,
      zone,
      category,
      locationHint: locClean.sanitized || 'Public visitor area',
      description: descClean.sanitized,
      observationDate: observationDate || null,
      redactionsApplied: redactions,
      routedAuthority: {
        id: routing.authority.id,
        name: routing.authority.name,
        publicDeskLabel: routing.authority.publicDeskLabel,
        verifiedContactUrl: routing.authority.verifiedContactUrl,
        contactVerificationStatus: routing.authority.contactVerificationStatus,
        lastVerifiedDate: routing.authority.lastVerifiedDate,
      },
      contactWarning: routing.contactWarning,
      submissionMode: 'local_draft_only',
    },
  };
}

/**
 * Build a structured printable site visit update for schools and tour groups.
 */
export function buildPrintableVisitUpdate({
  monument,
  notices = [],
  referenceDate = CATALOG_REFERENCE_DATE,
  groupName = '',
} = {}) {
  if (!monument) return null;

  const siteNotices = notices.filter((n) => n.monumentId === monument.id);
  const activeEmergency = siteNotices.filter((n) => n.isEmergency && !n.isHistorical);
  const activeRoutine = siteNotices.filter((n) => !n.isEmergency && !n.isHistorical);
  const historical = siteNotices.filter((n) => n.isHistorical);
  const hasConflict = siteNotices.some((n) => n.hasConflict);
  const hasStaleOrUnavailable = siteNotices.some((n) => n.freshness.isStale);

  const lines = [
    `SITE VISIT CONSERVATION UPDATE — ${monument.name} (${monument.id})`,
    `Location: ${monument.district}, ${monument.state} | Jurisdiction: ${monument.protectionLevel}`,
    `Prepared against reference date: ${formatNoticeDate(referenceDate)}`,
    groupName ? `Group / School: ${groupName}` : 'Group / School: Not specified',
    '',
  ];

  if (monument.duplicateGroupKey) {
    lines.push(`DISAMBIGUATION NOTE: ${monument.schoolGroupNote}`);
    lines.push('');
  }

  if (hasConflict) {
    lines.push('WARNING: Conflicting notices exist across authorities at this site. Verify both orders before departure.');
    lines.push('');
  }

  if (hasStaleOrUnavailable) {
    lines.push('DATA FRESHNESS WARNING: One or more notices are stale or have an unavailable official source.');
    lines.push('');
  }

  lines.push(`EMERGENCY STRUCTURAL ADVISORIES (${activeEmergency.length}):`);
  if (activeEmergency.length === 0) {
    lines.push('  - None currently recorded in this dataset.');
  } else {
    for (const n of activeEmergency) {
      lines.push(
        `  - [${n.documentRef || 'No Ref'}] ${n.title} | Status: ${n.accessStatus} | Expected reopening: ${formatNoticeDate(n.expectedReopeningDate)} | Verified: ${formatNoticeDate(n.lastVerifiedDate)}`,
      );
    }
  }

  lines.push('');
  lines.push(`ROUTINE CONSERVATION & ACCESS NOTICES (${activeRoutine.length}):`);
  if (activeRoutine.length === 0) {
    lines.push('  - None currently recorded in this dataset.');
  } else {
    for (const n of activeRoutine) {
      lines.push(
        `  - [${n.documentRef || 'No Ref'}] ${n.title} | Status: ${n.accessStatus} | Effective: ${formatNoticeDate(n.effectiveDate)} | Verified: ${formatNoticeDate(n.lastVerifiedDate)}`,
      );
      if (n.editorialExplanation?.diversionNotes) {
        lines.push(`    Diversion: ${n.editorialExplanation.diversionNotes}`);
      }
      if (n.tenderUrl) {
        lines.push(`    Tender / Work Order: ${n.tenderRef || 'Link'} (${n.tenderUrl})`);
      }
    }
  }

  lines.push('');
  lines.push('ACCESSIBILITY BASELINE:');
  lines.push(`  - Step-free entrance: ${monument.accessibilityBaseline.stepFreeEntrance ? 'Yes' : 'No / confirm on site'}`);
  lines.push(`  - Accessible restroom: ${monument.accessibilityBaseline.accessibleRestroom ? 'Yes' : 'Not available / confirm'}`);
  lines.push(`  - Wheelchair drop-off: ${monument.accessibilityBaseline.wheelchairDropOff}`);
  lines.push(`  - Audio guide: ${monument.accessibilityBaseline.audioGuide ? 'Available' : 'Not listed'}`);

  lines.push('');
  lines.push(`AMENDED / WITHDRAWN HISTORY COUNT: ${historical.length}`);
  lines.push('Reminder: Illustrative reference data — always re-verify live access on the official authority portal before travelling.');

  return {
    monument,
    referenceDate,
    groupName: groupName.trim() || null,
    activeEmergency,
    activeRoutine,
    historical,
    hasConflict,
    hasStaleOrUnavailable,
    plainText: lines.join('\n'),
  };
}

/**
 * Formula-safe CSV cell escaping to prevent spreadsheet formula injection.
 */
export function escapeCsvCell(value) {
  const str = value === null || value === undefined ? '' : String(value);
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  const escaped = neutralized.replace(/"/g, '""');
  return `"${escaped}"`;
}

/**
 * Export enriched notices to a clean CSV string with explicit provenance columns.
 */
export function exportNoticesToCsv(enrichedNotices = []) {
  const headers = [
    'notice_id',
    'monument_id',
    'monument_name',
    'district',
    'jurisdiction',
    'authority',
    'document_ref',
    'work_category',
    'access_status',
    'publication_date',
    'effective_date',
    'expected_reopening_date',
    'last_verified_date',
    'source_freshness',
    'source_url',
    'tender_ref',
    'tender_url',
    'conflict_with_ref',
  ];

  const rows = enrichedNotices.map((n) => [
    n.id,
    n.monumentId,
    n.monument?.name || '',
    n.monument?.district || '',
    n.jurisdiction,
    n.authority?.name || n.authorityId,
    n.documentRef || '',
    n.workCategory,
    n.accessStatus,
    n.publicationDate || 'Not officially published',
    n.effectiveDate || 'Not officially published',
    n.expectedReopeningDate || 'Not officially published',
    n.lastVerifiedDate || 'Not officially published',
    n.freshness?.status || n.sourceStatus,
    n.sourceUrl || 'Not officially published',
    n.tenderRef || '',
    n.tenderUrl || 'No public tender/work-order link published',
    n.conflictsWithRef || '',
  ]);

  return [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}
