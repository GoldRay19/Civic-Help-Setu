/**
 * @file engine.js
 * @description Pure domain logic for freshness/conflict evaluation, directory
 * normalization, jurisdiction-aware routing, filtering, checklists, correction
 * workflows, admin overrides, and safe JSON/CSV exports (#7305).
 */

import {
  ACCESSIBILITY_FIELD_LABELS,
  BASE_CHECKLIST_BY_INTENT,
  FACILITY_GOVERNANCE_OVERLAYS,
  LIBRARY_TYPE_LABELS,
  OFFICIAL_SYSTEM_SOURCES,
  SERVICE_WORKFLOW_INTENTS,
  VERIFIED_LIBRARY_FACILITIES,
  getAdditionalAccessLibraryRecords,
} from './catalog.js';
import {
  escapeCsvCell,
  redactLibraryNote,
  safeShareableHttpsUrl,
} from './privacy.js';
import {
  AGING_AFTER_DAYS,
  DEFAULT_REFERENCE_DATE,
  STALE_AFTER_DAYS,
  isValidIsoDate,
} from './schema.js';

export const UNKNOWN_LABEL = 'Not verified — check official portal';

export function daysBetweenIso(fromDate, toDate) {
  if (!isValidIsoDate(fromDate) || !isValidIsoDate(toDate)) return null;
  const start = Date.parse(`${fromDate}T00:00:00Z`);
  const end = Date.parse(`${toDate}T00:00:00Z`);
  return Math.round((end - start) / 86400000);
}

/**
 * Evaluates source freshness and explicit data-quality state transparently.
 */
export function evaluateFreshness({
  lastVerifiedDate,
  sourceUrl,
  recordStatus = 'verified',
  reviewCadenceDays = 90,
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  if (recordStatus === 'conflicting') {
    return {
      code: 'conflicting',
      label: 'Conflicting Sources',
      tone: 'warning',
      ageDays: daysBetweenIso(lastVerifiedDate, referenceDate),
      needsAttention: true,
      explanation: 'Published sources disagree. Do not rely on one value without confirming with the authority.',
    };
  }
  if (recordStatus === 'expired') {
    return {
      code: 'expired',
      label: 'Expired — Re-verify',
      tone: 'danger',
      ageDays: daysBetweenIso(lastVerifiedDate, referenceDate),
      needsAttention: true,
      explanation: 'This circular or rule has expired or been superseded.',
    };
  }
  if (recordStatus === 'unavailable') {
    return {
      code: 'unavailable',
      label: 'Unavailable',
      tone: 'neutral',
      ageDays: daysBetweenIso(lastVerifiedDate, referenceDate),
      needsAttention: true,
      explanation: 'Official portal or facility attribute is currently unavailable.',
    };
  }
  if (!safeShareableHttpsUrl(sourceUrl) || recordStatus === 'missing_source') {
    return {
      code: 'missing_source',
      label: 'Missing Official Source',
      tone: 'danger',
      ageDays: daysBetweenIso(lastVerifiedDate, referenceDate),
      needsAttention: true,
      explanation: 'No valid HTTPS official source URL is attached.',
    };
  }
  if (!isValidIsoDate(lastVerifiedDate)) {
    return {
      code: 'missing_date',
      label: 'Verification Date Missing',
      tone: 'warning',
      ageDays: null,
      needsAttention: true,
      explanation: 'Verification date is missing or invalid; confirm directly with the library.',
    };
  }

  const ageDays = daysBetweenIso(lastVerifiedDate, referenceDate);
  if (ageDays < 0) {
    return {
      code: 'future_date',
      label: 'Check Date (Future)',
      tone: 'warning',
      ageDays,
      needsAttention: true,
      explanation: 'Verification date is ahead of the selected reference date.',
    };
  }
  if (ageDays > STALE_AFTER_DAYS) {
    return {
      code: 'stale',
      label: `Stale (${ageDays}d old)`,
      tone: 'danger',
      ageDays,
      needsAttention: true,
      explanation: `Last verified over ${STALE_AFTER_DAYS} days ago. Recheck fees, hours, and accessibility on the official portal.`,
    };
  }
  if (ageDays > Math.min(AGING_AFTER_DAYS, reviewCadenceDays)) {
    return {
      code: 'aging',
      label: `Aging (${ageDays}d old)`,
      tone: 'warning',
      ageDays,
      needsAttention: false,
      explanation: `Approaching review cadence (${reviewCadenceDays} days). Consider re-verifying soon.`,
    };
  }
  return {
    code: 'fresh',
    label: `Verified (${ageDays}d ago)`,
    tone: 'success',
    ageDays,
    needsAttention: false,
    explanation: `Within ${reviewCadenceDays}-day review window based on reference date ${referenceDate}.`,
  };
}

export function normalizeAccessibilityFlag(value) {
  if (value === true || value === 'available') return 'available';
  if (value === false || value === 'unavailable') return 'unavailable';
  return 'unknown';
}

export function formatAccessibilityLabel(status) {
  if (status === 'available') return 'Available (Verified)';
  if (status === 'unavailable') return 'Not Available (Reported)';
  return 'Unknown (Unconfirmed)';
}

export function formatCurrency(amount) {
  if (typeof amount !== 'number' || Number.isNaN(amount)) return UNKNOWN_LABEL;
  if (amount === 0) return '₹0 (Free)';
  return `₹${amount.toLocaleString('en-IN')}`;
}

export function formatJurisdictionLabel(facility) {
  if (!facility) return 'Unknown jurisdiction';
  const level = facility.jurisdiction?.level || 'unspecified';
  if (level === 'national') return 'National (India)';
  if (level === 'university') return `University • ${facility.state || 'Unknown'}`;
  if (level === 'municipal') return `Municipal • ${facility.district || facility.state || 'Unknown'}`;
  if (level === 'state') return `State • ${facility.state || 'Unknown'}`;
  if (facility.district && facility.state) return `${facility.district}, ${facility.state}`;
  return facility.state || 'Jurisdiction not specified';
}

/**
 * Builds normalized directory records combining verified seed facilities,
 * specialist/online records, illustrative edge cases, and optional local
 * administrator overrides.
 */
export function buildDirectoryRecords({
  baseFacilities = VERIFIED_LIBRARY_FACILITIES,
  extraFacilities = getAdditionalAccessLibraryRecords(),
  adminOverrides = {},
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const combined = [...(baseFacilities || []), ...(extraFacilities || [])];

  return combined.map((raw) => {
    const overlay = FACILITY_GOVERNANCE_OVERLAYS[raw.id] || {};
    const override = adminOverrides?.[raw.id] || null;

    const rawAccessibility = raw.accessibility || {};
    const accessibility = {
      wheelchairAccessible: normalizeAccessibilityFlag(
        override?.wheelchairAccessible ?? rawAccessibility.wheelchairAccessible
      ),
      brailleSection: normalizeAccessibilityFlag(
        override?.brailleSection ?? rawAccessibility.brailleSection
      ),
      screenReaderWorkstations: normalizeAccessibilityFlag(
        override?.screenReaderWorkstations ?? rawAccessibility.screenReaderWorkstations
      ),
      audioBooksAvailable: normalizeAccessibilityFlag(
        override?.audioBooksAvailable ?? rawAccessibility.audioBooksAvailable
      ),
      accessibleRestrooms: normalizeAccessibilityFlag(
        override?.accessibleRestrooms ?? rawAccessibility.accessibleRestrooms
      ),
    };

    const sourceUrl = safeShareableHttpsUrl(
      override?.sourceUrl !== undefined
        ? override.sourceUrl
        : raw.auditMetadata?.sourceUrl || ''
    );
    const lastVerifiedDate =
      override?.lastVerifiedDate || raw.auditMetadata?.lastVerified || '';
    const recordStatus =
      override?.recordStatus || raw.recordStatus || (sourceUrl ? 'verified' : 'missing_source');
    const ownerRole = override?.ownerRole || raw.ownerRole || overlay.ownerRole || 'Unassigned Maintainer';
    const reviewCadenceDays = raw.reviewCadenceDays || overlay.reviewCadenceDays || 90;

    const freshness = evaluateFreshness({
      lastVerifiedDate,
      sourceUrl,
      recordStatus,
      reviewCadenceDays,
      referenceDate,
    });

    const portalUrl = safeShareableHttpsUrl(raw.officialContact?.portalUrl || '');
    const opacUrl = safeShareableHttpsUrl(raw.officialContact?.opacCatalogueUrl || '');
    const digitalResources = (raw.digitalLearningResources || []).map((item) => ({
      ...item,
      url: safeShareableHttpsUrl(item.url || ''),
    }));
    const complaintChannels = (raw.complaintChannels || overlay.complaintChannels || []).map(
      (channel) => ({
        ...channel,
        url: safeShareableHttpsUrl(channel.url || ''),
      })
    );

    const accessibleCount = Object.values(accessibility).filter((v) => v === 'available').length;
    const unknownCount = Object.values(accessibility).filter((v) => v === 'unknown').length;

    return {
      id: raw.id,
      name: raw.name,
      libraryType: raw.libraryType || 'branch_library',
      libraryTypeLabel: LIBRARY_TYPE_LABELS[raw.libraryType] || 'Public Library',
      managingAuthority: raw.managingAuthority || UNKNOWN_LABEL,
      jurisdiction: raw.jurisdiction || { level: 'unspecified', states: [], districts: [] },
      jurisdictionLabel: formatJurisdictionLabel(raw),
      state: raw.state || 'Unknown',
      district: raw.district || 'Unknown',
      address: raw.address || UNKNOWN_LABEL,
      dataKind: raw.dataKind || 'official_reference',
      recordStatus,
      hasLocalOverride: Boolean(override),
      overrideNote: override?.note || '',
      overrideUpdatedAt: override?.updatedAt || '',
      officialContact: {
        phone: Array.isArray(raw.officialContact?.phone) ? raw.officialContact.phone : [],
        email: raw.officialContact?.email || '',
        portalUrl,
        opacCatalogueUrl: opacUrl,
      },
      operatingHours: {
        hours: raw.operatingHours?.hours || UNKNOWN_LABEL,
        readingRoomHours: raw.operatingHours?.readingRoomHours || UNKNOWN_LABEL,
        closedDays: Array.isArray(raw.operatingHours?.closedDays) ? raw.operatingHours.closedDays : [],
      },
      membershipCategories: Array.isArray(raw.membershipCategories) ? raw.membershipCategories : [],
      membershipSummary: raw.membershipSummary || '',
      statutoryCharges: raw.statutoryCharges || { isFree: null, feeSchedule: [], cautionDeposit: null, lateFinesPerDay: null },
      renewalRules: raw.renewalRules || {
        loanPeriodDays: null,
        maxRenewalsAllowed: null,
        onlineRenewalAvailable: null,
        renewalWindowDays: null,
        conditions: UNKNOWN_LABEL,
      },
      digitalResources,
      requiredDocuments: Array.isArray(raw.requiredDocuments) ? raw.requiredDocuments : [],
      accessibility,
      accessibleSummary: {
        availableCount: accessibleCount,
        unknownCount,
        totalAttributes: Object.keys(ACCESSIBILITY_FIELD_LABELS).length,
      },
      accessibleFormats: raw.accessibleFormats || overlay.accessibleFormats || [],
      assistiveTechNote: raw.assistiveTechNote || overlay.assistiveTechNote || UNKNOWN_LABEL,
      disabilityAccessNote: raw.disabilityAccessNote || overlay.disabilityAccessNote || UNKNOWN_LABEL,
      complaintChannels,
      auditMetadata: {
        sourceUrl,
        effectiveDate: raw.auditMetadata?.effectiveDate || null,
        lastVerifiedDate,
        verifiedBy: raw.auditMetadata?.verifiedBy || UNKNOWN_LABEL,
        ownerRole,
        reviewCadenceDays,
      },
      freshness,
      liveStatusIntegrated: false,
    };
  });
}

export function getFilterOptions(records) {
  const states = Array.from(new Set(records.map((r) => r.state))).sort();
  const types = Array.from(new Set(records.map((r) => r.libraryType))).sort();
  return { states, types };
}

export function filterDirectoryRecords(records, filters = {}) {
  const query = typeof filters.query === 'string' ? filters.query.trim().toLowerCase() : '';
  const state = filters.state || 'all';
  const libraryType = filters.libraryType || 'all';
  const accessibilityNeed = filters.accessibilityNeed || 'all';
  const freshnessFilter = filters.freshness || 'all';
  const includeIllustrative = filters.includeIllustrative !== false;

  return records.filter((record) => {
    if (!includeIllustrative && record.dataKind === 'illustrative_edge_case') return false;
    if (state !== 'all' && record.state !== state) return false;
    if (libraryType !== 'all' && record.libraryType !== libraryType) return false;
    if (freshnessFilter === 'needs_attention' && !record.freshness.needsAttention) return false;
    if (freshnessFilter === 'fresh' && record.freshness.code !== 'fresh') return false;
    if (freshnessFilter === 'stale' && !['stale', 'expired'].includes(record.freshness.code)) return false;

    if (accessibilityNeed !== 'all') {
      if (record.accessibility[accessibilityNeed] !== 'available') return false;
    }

    if (query) {
      const haystack = [
        record.name,
        record.state,
        record.district,
        record.managingAuthority,
        record.libraryTypeLabel,
        record.accessibleFormats.join(' '),
        record.digitalResources.map((d) => `${d.name} ${d.description}`).join(' '),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    return true;
  });
}

/**
 * Jurisdiction-aware workflow router for a chosen library and service intent.
 */
export function resolveServiceWorkflow({ library, intent = 'membership', referenceDate = DEFAULT_REFERENCE_DATE } = {}) {
  const intentMeta =
    SERVICE_WORKFLOW_INTENTS.find((item) => item.id === intent) ||
    SERVICE_WORKFLOW_INTENTS[0];

  if (!library) {
    return {
      intent: intentMeta.id,
      intentLabel: intentMeta.label,
      plainExplanation: intentMeta.plainExplanation,
      primaryAuthority: UNKNOWN_LABEL,
      jurisdictionLabel: 'Not selected',
      officialPortalUrl: '',
      sourceUrl: '',
      lastVerifiedDate: '',
      warnings: ['No library selected. Choose a facility from the directory to view jurisdiction-specific rules.'],
      checklist: BASE_CHECKLIST_BY_INTENT[intentMeta.id] || [],
      followUpSteps: [],
      escalationChannels: [],
    };
  }

  const warnings = [];
  if (library.dataKind === 'illustrative_edge_case') {
    warnings.push('Illustrative edge-case record only — not a real government library. Do not act on this entry.');
  }
  if (library.freshness.needsAttention) {
    warnings.push(`${library.freshness.label}: ${library.freshness.explanation}`);
  }
  if (!library.auditMetadata.effectiveDate) {
    warnings.push('Effective date is not published in the verified source for this library.');
  }

  const isCentral =
    library.jurisdiction?.level === 'national' ||
    library.managingAuthority.includes('Ministry of Culture') ||
    library.managingAuthority.includes('Ministry of Education');

  const checklist = [...(BASE_CHECKLIST_BY_INTENT[intentMeta.id] || [])];
  if (intentMeta.id === 'membership' && library.requiredDocuments.length > 0) {
    library.requiredDocuments.forEach((doc, idx) => {
      checklist.push({
        id: `${library.id}-doc-${idx}`,
        label: `${doc.name}${doc.type === 'conditional' ? ' (Conditional)' : ' (Required)'}`,
        required: doc.type === 'required',
        note: doc.condition || 'Confirm current acceptance rules on the official portal.',
      });
    });
  }

  const followUpSteps = buildFollowUpSteps({ library, intent: intentMeta.id, isCentral, referenceDate });

  const escalationChannels =
    library.complaintChannels.length > 0
      ? library.complaintChannels
      : [
          {
            level: 'Verification Required',
            channel: 'No verified complaint channel on file — check official portal or state Directorate of Public Libraries.',
            url: library.officialContact.portalUrl || '',
            jurisdiction: library.jurisdictionLabel,
            responseSla: UNKNOWN_LABEL,
          },
        ];

  if (intentMeta.id === 'disability_access' && !escalationChannels.some((c) => c.url.includes('ccdisabilities'))) {
    escalationChannels.push({
      level: 'National Reference (RPwD)',
      channel: 'CCPD (Chief Commissioner for Persons with Disabilities)',
      url: 'https://ccdisabilities.nic.in/',
      jurisdiction: 'National (India)',
      responseSla: UNKNOWN_LABEL,
    });
  }

  return {
    intent: intentMeta.id,
    intentLabel: intentMeta.label,
    plainExplanation: intentMeta.plainExplanation,
    primaryAuthority: library.managingAuthority,
    jurisdictionLabel: library.jurisdictionLabel,
    isCentralJurisdiction: isCentral,
    officialPortalUrl: library.officialContact.portalUrl,
    sourceUrl: library.auditMetadata.sourceUrl,
    lastVerifiedDate: library.auditMetadata.lastVerifiedDate,
    freshness: library.freshness,
    warnings,
    checklist,
    followUpSteps,
    escalationChannels,
    liveStatusDisclaimer: 'Live queue, seat count, and response SLA tracking are not integrated.',
  };
}

function buildFollowUpSteps({ library, intent, isCentral, referenceDate }) {
  if (intent === 'membership') {
    return [
      `Re-verify published membership fees and hours on ${library.officialContact.portalUrl || 'the official library portal'} (reference date: ${referenceDate}).`,
      'Prepare required ID/address documents without uploading them to Civic Help Setu.',
      'Submit application at the circulation desk or official portal and collect a dated payment/deposit receipt.',
      'Record your renewal window locally (no card numbers) so you can renew before overdue fines apply.',
    ];
  }
  if (intent === 'accessible_formats') {
    return [
      'Confirm Braille/DAISY/audiobook availability and specific assistive software versions directly with the desk.',
      'Check parallel national open-accessible options like Sugamya Pustakalaya (https://sugamyapustakalaya.in) for print-disability access.',
      'If a published accessible format is unavailable, log a correction report in this directory or contact the library helpdesk.',
    ];
  }
  if (intent === 'digital_resources') {
    return [
      'Identify whether each resource is open access, card-required, or on-premises intranet only.',
      'Access only HTTPS official portals; never enter library passwords or tokens on third-party sites.',
      'If a link is broken or requires an unexpected licence fee, submit a sanitized correction report.',
    ];
  }
  if (intent === 'disability_access') {
    return [
      'Document the barrier factually (location, date, and nature of obstacle) without including personal medical details.',
      'Raise a written request with the library authority citing RPwD Act 2016 barrier-free access expectations.',
      isCentral
        ? 'If unresolved, escalate via CPGRAMS or CCPD (for central institutions).'
        : 'If unresolved, escalate to the State Directorate of Public Libraries and the State Commissioner for Persons with Disabilities.',
    ];
  }
  return [
    'Contact the facility helpdesk first and note the date, channel, and summary response.',
    isCentral
      ? 'Escalate central-institution grievances via CPGRAMS (pgportal.gov.in).'
      : 'Escalate state/municipal library grievances through the State Directorate of Public Libraries portal.',
    'For disability-access grievances, use CCPD (central) or your State Commissioner for Persons with Disabilities.',
    'If a directory rule or link here is outdated, submit a correction draft so maintainers can re-verify.',
  ];
}

export function buildGovernanceSummary(records, corrections = []) {
  const counts = {
    total: records.length,
    official: records.filter((r) => r.dataKind === 'official_reference').length,
    illustrative: records.filter((r) => r.dataKind === 'illustrative_edge_case').length,
    fresh: records.filter((r) => r.freshness.code === 'fresh').length,
    aging: records.filter((r) => r.freshness.code === 'aging').length,
    staleOrExpired: records.filter((r) => ['stale', 'expired'].includes(r.freshness.code)).length,
    conflictingOrUnavailable: records.filter((r) =>
      ['conflicting', 'unavailable', 'missing_source', 'missing_date'].includes(r.freshness.code)
    ).length,
    withLocalOverrides: records.filter((r) => r.hasLocalOverride).length,
    pendingCorrections: corrections.filter((c) => c.status === 'pending').length,
    approvedCorrections: corrections.filter((c) => c.status === 'approved').length,
  };
  return counts;
}

export function buildSourceAuditRows(records, referenceDate = DEFAULT_REFERENCE_DATE) {
  const facilityRows = records.map((record) => ({
    id: `fac-${record.id}`,
    title: record.name,
    type: 'Facility Record',
    jurisdiction: record.jurisdictionLabel,
    authority: record.managingAuthority,
    url: record.auditMetadata.sourceUrl,
    lastVerifiedDate: record.auditMetadata.lastVerifiedDate,
    ownerRole: record.auditMetadata.ownerRole,
    dataKind: record.dataKind,
    freshness: record.freshness,
  }));

  const systemRows = OFFICIAL_SYSTEM_SOURCES.map((source) => ({
    id: source.id,
    title: source.title,
    type: 'Statutory / System Source',
    jurisdiction: source.jurisdiction,
    authority: source.authority,
    url: safeShareableHttpsUrl(source.url),
    lastVerifiedDate: source.lastVerifiedDate,
    ownerRole: source.ownerRole,
    dataKind: source.dataKind,
    freshness: evaluateFreshness({
      lastVerifiedDate: source.lastVerifiedDate,
      sourceUrl: source.url,
      recordStatus: source.status,
      reviewCadenceDays: 180,
      referenceDate,
    }),
  }));

  return [...facilityRows, ...systemRows];
}

export function createCorrectionRecord({ libraryId, libraryName, issueType, summary, evidenceUrl, observedDate, nowIso }) {
  const timestamp = nowIso || new Date().toISOString();
  return {
    id: `corr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    libraryId,
    libraryName: libraryName || 'General Directory Catalog',
    issueType,
    summary: redactLibraryNote(summary, { max: 600, multiline: true }),
    evidenceUrl: safeShareableHttpsUrl(evidenceUrl || ''),
    observedDate: observedDate || '',
    status: 'pending',
    submittedAt: timestamp.slice(0, 10),
    reviewerNote: '',
    reviewedAt: '',
  };
}

export function createFollowUpRecord({ libraryId, intent, title, status, targetDate, notes, nowIso }) {
  const timestamp = nowIso || new Date().toISOString();
  return {
    id: `fu-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    libraryId,
    intent,
    title: redactLibraryNote(title, { max: 140, multiline: false }),
    status,
    targetDate: targetDate || '',
    notes: redactLibraryNote(notes || '', { max: 400, multiline: true }),
    updatedAt: timestamp.slice(0, 10),
  };
}

export function exportRecordsAsCsv(records) {
  const header = [
    'ID',
    'Library Name',
    'Type',
    'Jurisdiction',
    'Data Kind',
    'Freshness',
    'Last Verified',
    'Update Owner',
    'Wheelchair Access',
    'Braille',
    'Screen Reader',
    'Audiobooks',
    'Accessible Restrooms',
    'Official Source URL',
  ];
  const rows = records.map((r) => [
    r.id,
    r.name,
    r.libraryTypeLabel,
    r.jurisdictionLabel,
    r.dataKind,
    r.freshness.label,
    r.auditMetadata.lastVerifiedDate || 'MISSING',
    r.auditMetadata.ownerRole,
    r.accessibility.wheelchairAccessible,
    r.accessibility.brailleSection,
    r.accessibility.screenReaderWorkstations,
    r.accessibility.audioBooksAvailable,
    r.accessibility.accessibleRestrooms,
    r.auditMetadata.sourceUrl || 'MISSING',
  ]);
  return [header, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}

export function exportGovernanceBundleJson({ records, corrections, adminOverrides, auditLog, referenceDate }) {
  return JSON.stringify(
    {
      exportedAt: referenceDate || DEFAULT_REFERENCE_DATE,
      independentPlatformNotice: 'Local Civic Help Setu export — not an official government filing.',
      recordCount: records.length,
      pendingCorrections: corrections.filter((c) => c.status === 'pending').length,
      adminOverrides,
      corrections,
      auditLog,
    },
    null,
    2
  );
}
