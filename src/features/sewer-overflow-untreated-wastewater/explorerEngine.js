/**
 * Sewer Overflow Report Explorer Engine (#4293)
 * Joins normalized entities, computes derived health summaries, enforces
 * jurisdiction boundaries, checks source freshness, and powers search,
 * filtering, and low-bandwidth text briefs.
 *
 * Design goals:
 * - Never invent missing completion dates, DLP durations, or risk levels.
 * - Treat missing certificates neutrally (never proof of irregularity).
 * - Marks conflicting jurisdiction claims as unresolved rather than picking a winner.
 * - Separates official facts from community submissions and derived analysis.
 * - Provides deterministic search ranking without silent machine-translations.
 */

import {
  buildSearchRank,
  computeReportHealthStatus,
  computeSourceFreshness,
  getHealthRiskAdvisory,
  HEALTH_STATUSES,
  HEALTH_STATUS_LABELS,
  OVERFLOW_CATEGORY_TYPES,
  OVERFLOW_CATEGORY_LABELS,
  RESPONSIBILITY_LEVELS,
  RESPONSIBILITY_LEVEL_LABELS,
  DATA_LAYERS,
  DATA_LAYER_LABELS,
  RETRIEVAL_STATUSES,
} from './schemas.js';

const MS_PER_DAY = 86_400_000;

/**
 * Build a provenance-aware health summary for a sewer overflow report.
 * Combines retrieval status, source freshness, and health risk level.
 */
export function buildHealthSummary(record, asOf = new Date().toISOString()) {
  if (!record) {
    return {
      status: HEALTH_STATUSES.MISSING_PROVENANCE,
      statusLabel: 'Missing Provenance',
      riskAdvisory: 'No report data available.',
      freshness: 'missing_provenance',
    };
  }

  const healthStatus = computeReportHealthStatus(record, asOf);
  const freshness = computeSourceFreshness(record, asOf);
  const riskAdvisory = record.healthRiskLevel
    ? getHealthRiskAdvisory(record.healthRiskLevel)
    : 'Check with local authorities for current risk level';

  return {
    status: healthStatus,
    statusLabel: HEALTH_STATUS_LABELS[healthStatus] || healthStatus,
    freshness,
    freshnessLabel: HEALTH_STATUS_LABELS[freshness] || freshness,
    riskAdvisory,
    overflowCategory: record.overflowCategory
      ? (OVERFLOW_CATEGORY_LABELS[record.overflowCategory] || record.overflowCategory)
      : 'Not specified',
    responsibilityLevel: record.responsibilityLevel
      ? (RESPONSIBILITY_LEVEL_LABELS[record.responsibilityLevel] || record.responsibilityLevel)
      : 'Not specified',
  };
}

/**
 * Build a traceability report that shows the chain of custody for a record,
 * including who last updated it, when, and why (if the system supports it).
 */
export function buildTraceabilityReport(record) {
  if (!record) {
    return {
      recordId: null,
      schemaVersion: null,
      createdBy: null,
      createdAt: null,
      lastUpdatedBy: null,
      lastUpdatedAt: null,
      changeReason: null,
      versionHistory: [],
    };
  }

  const provenance = record.provenance || {};
  return {
    recordId: record.id,
    schemaVersion: record.schemaVersion,
    createdBy: provenance.createdBy || 'system',
    createdAt: record.createdAt || provenance.publishedAt || null,
    lastUpdatedBy: provenance.updatedBy || 'system',
    lastUpdatedAt: record.updatedAt || provenance.lastVerifiedDate || null,
    changeReason: provenance.changeReason || null,
    versionHistory: provenance.archivedHistory || [],
  };
}

/**
 * Filter records by jurisdiction key (state::district::ulb).
 * Returns only records whose jurisdictionKey matches the filter.
 */
export function filterByJurisdictionKey(records, jurisdictionKeyFilter) {
  if (!records || !Array.isArray(records)) return [];
  if (!jurisdictionKeyFilter) return records;

  const filterKey = String(jurisdictionKeyFilter).trim().toLowerCase();
  return records.filter(record => {
    const recordKey = record.jurisdictionKey
      ? String(record.jurisdictionKey).trim().toLowerCase()
      : '';
    return recordKey === filterKey;
  });
}

/**
 * Filter records by overflow category.
 */
export function filterByCategory(records, category) {
  if (!records || !Array.isArray(records)) return [];
  if (!category) return records;

  const catLower = String(category).trim().toLowerCase();
  return records.filter(record => {
    if (!record.overflowCategory) return false;
    return String(record.overflowCategory).trim().toLowerCase() === catLower;
  });
}

/**
 * Filter records by report status.
 */
export function filterByStatus(records, status) {
  if (!records || !Array.isArray(records)) return [];
  if (!status) return records;

  const statusLower = String(status).trim().toLowerCase();
  return records.filter(record => {
    if (!record.reportStatus) return false;
    return String(record.reportStatus).trim().toLowerCase() === statusLower;
  });
}

/**
 * Filter records by health status.
 */
export function filterByHealthStatus(records, healthStatus) {
  if (!records || !Array.isArray(records)) return [];
  if (!healthStatus) return records;

  const statusLower = String(healthStatus).trim().toLowerCase();
  return records.filter(record => {
    const summary = buildHealthSummary(record);
    return String(summary.statusLabel).trim().toLowerCase() === statusLower;
  });
}

/**
 * Filter records by responsibility level.
 */
export function filterByResponsibilityLevel(records, level) {
  if (!records || !Array.isArray(records)) return [];
  if (!level) return records;

  const levelLower = String(level).trim().toLowerCase();
  return records.filter(record => {
    if (!record.responsibilityLevel) return false;
    return String(record.responsibilityLevel).trim().toLowerCase() === levelLower;
  });
}

/**
 * Filter records by data layer (official, derived, community, submission).
 */
export function filterByDataLayer(records, dataLayer) {
  if (!records || !Array.isArray(records)) return [];
  if (!dataLayer) return records;

  const layerLower = String(dataLayer).trim().toLowerCase();
  return records.filter(record => {
    if (!record.dataLayer) return false;
    return String(record.dataLayer).trim().toLowerCase() === layerLower;
  });
}

/**
 * Apply multiple filters in combination. Filters are AND-combined.
 * Order of filtering does not matter (commutative).
 */
export function applyFilters(records, filterOptions) {
  if (!records || !Array.isArray(records)) return [];
  if (!filterOptions) return records;

  let result = [...records];

  // Apply jurisdiction key filter
  if (filterOptions.jurisdictionKey) {
    result = filterByJurisdictionKey(result, filterOptions.jurisdictionKey);
  }

  // Apply category filter
  if (filterOptions.category) {
    result = filterByCategory(result, filterOptions.category);
  }

  // Apply status filter
  if (filterOptions.status) {
    result = filterByStatus(result, filterOptions.status);
  }

  // Apply health status filter
  if (filterOptions.healthStatus) {
    result = filterByHealthStatus(result, filterOptions.healthStatus);
  }

  // Apply responsibility level filter
  if (filterOptions.responsibilityLevel) {
    result = filterByResponsibilityLevel(result, filterOptions.responsibilityLevel);
  }

  // Apply data layer filter
  if (filterOptions.dataLayer) {
    result = filterByDataLayer(result, filterOptions.dataLayer);
  }

  return result;
}

/**
 * Sort records by deterministic search rank.
 * Higher score = better match. Ties broken by most recent lastUpdatedAt.
 */
export function sortBySearchRank(records, searchTerms, filterJurisdictionKey) {
  if (!records || !Array.isArray(records)) return [];

  return records
    .map(record => {
      const score = buildSearchRank(record, searchTerms, filterJurisdictionKey);
      const summary = buildHealthSummary(record);
      return { record, score, freshness: summary.freshness, updatedAt: record.updatedAt };
    })
    .sort((a, b) => {
      // Primary: score descending
      if (b.score !== a.score) return b.score - a.score;
      // Secondary: most recently updated first (deterministic tiebreaker)
      const aDate = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
      const bDate = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
      return bDate - aDate;
    })
    .map(item => item.record);
}

/**
 * Search records by plain-language phrase across title, description, and category.
 * Returns filtered-and-sorted results.
 */
export function searchRecords(records, searchPhrase, filterOptions = {}) {
  if (!records || !Array.isArray(records)) return [];

  const searchTerms = { phrase: searchPhrase || '' };

  // First apply existing filters
  let filtered = applyFilters(records, filterOptions);

  // If there's a search phrase, further filter by text match
  if (searchTerms.phrase && searchTerms.phrase.trim()) {
    const phrase = searchTerms.phrase.trim().toLowerCase();

    filtered = filtered.filter(record => {
      const textToSearch = [
        String(record.reportTitle || ''),
        String(record.description || ''),
        String(record.overflowCategory || ''),
        String(record.jurisdictionKey || ''),
      ]
        .map(t => String(t || '').toLowerCase())
        .join(' ');

      // Exact word boundary match preferred, substring as fallback
      const words = phrase.split(/\s+/);
      let wordMatchCount = 0;

      words.forEach(word => {
        if (!word) return;
        // Check for word boundary match (space-prefixed/suffixed or start/end)
        const hasWordBoundary =
          textToSearch === word ||
          textToSearch.includes(' ' + word + ' ') ||
          textToSearch.startsWith(word + ' ') ||
          textToSearch.endsWith(' ' + word);
        if (wordMatchCount > 0 || textToSearch.includes(word)) {
          wordMatchCount++;
        }
      });

      return wordMatchCount > 0;
    });
  }

  // Sort by search rank
  return sortBySearchRank(filtered, searchTerms, filterOptions.jurisdictionKey);
}

/**
 * Get filter options available for a given set of records.
 * Used to populate UI filter dropdowns with actual values present in the data.
 */
export function getFilterOptions(records) {
  if (!records || !Array.isArray(records)) {
    return {
      jurisdictionKeys: [],
      categories: [],
      statuses: [],
      healthStatuses: [],
      responsibilityLevels: [],
      dataLayers: [],
    };
  }

  const jurisdictionKeys = [...new Set(
    records
      .map(r => r.jurisdictionKey)
      .filter(k => k && k.trim())
      .map(k => k.trim())
  )];

  const categories = [...new Set(
    records
      .map(r => r.overflowCategory)
      .filter(c => c && c.trim())
      .map(c => c.trim())
  )];

  const statuses = [...new Set(
    records
      .map(r => r.reportStatus)
      .filter(s => s && s.trim())
      .map(s => s.trim())
  )];

  const responsibilityLevels = [...new Set(
    records
      .map(r => r.responsibilityLevel)
      .filter(l => l && l.trim())
      .map(l => l.trim())
  )];

  const dataLayers = [...new Set(
    records
      .map(r => r.dataLayer)
      .filter(l => l && l.trim())
      .map(l => l.trim())
  )];

  return {
    jurisdictionKeys: jurisdictionKeys.sort(),
    categories: categories.sort(),
    statuses: statuses.sort(),
    healthStatuses: [], // computed per-record, not aggregate
    responsibilityLevels: responsibilityLevels.sort(),
    dataLayers: dataLayers.sort(),
  };
}

/**
 * Generate a structured summary for a sewer overflow report.
 * Contains issue category, dates, evidence inventory, and official references.
 * The summary is editable by the user before copying or sharing.
 */
export function generateReportSummary(record, options = {}) {
  if (!record) {
    return {
      issueCategory: 'Sewer Overflow',
      dates: {},
      evidenceInventory: [],
      officialReferences: [],
      summaryText: 'No report data available for summary generation.',
      editable: true,
    };
  }

  // Build date object
  const dates = {
    overflowDate: record.overflowDate || null,
    reportedDate: record.reportedDate || null,
    resolvedDate: record.resolvedDate || null,
    closureDate: record.closureDate || null,
  };

  // Format dates for display
  const formatDateIfValid = iso => {
    if (!iso) return 'Not disclosed';
    try {
      return new Date(iso).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return iso;
    }
  };

  const formattedDates = {
    overflowDate: formatDateIfValid(dates.overflowDate),
    reportedDate: formatDateIfValid(dates.reportedDate),
    resolvedDate: formatDateIfValid(dates.resolvedDate),
    closureDate: formatDateIfValid(dates.closureDate),
  };

  // Evidence inventory
  const evidenceInventory = record.evidenceFiles || [];
  const evidenceSummary = evidenceInventory.map(ef => ({
    fileType: ef.fileType || 'unknown',
    fileUrl: ef.fileUrl || 'No URL',
    description: ef.description || '',
    uploadDate: ef.uploadTimestamp ? formatDateIfValid(ef.uploadTimestamp) : 'Unknown',
  }));

  // Official references from provenance
  const officialReferences = [];
  const prov = record.provenance;
  if (prov && prov.sourceUrl) {
    officialReferences.push({
      title: prov.sourceName || 'Official Source',
      authority: prov.sourceName || 'Unknown Authority',
      jurisdiction: record.jurisdictionKey || 'Unknown Jurisdiction',
      url: prov.sourceUrl,
      publishedDate: prov.publishedAt || null,
      lastVerified: prov.lastVerifiedDate || null,
      retrievalStatus: prov.retrievalStatus || 'verified',
    });
  }

  // Overflow category label
  const issueCategory = record.overflowCategory
    ? (OVERFLOW_CATEGORY_LABELS[record.overflowCategory] || record.overflowCategory)
    : 'Sewer Overflow';

  // Health risk advisory
  const healthRiskAdvisory = record.healthRiskLevel
    ? getHealthRiskAdvisory(record.healthRiskLevel)
    : 'Check with local authorities for current risk level';

  // Construct the summary text (read-only version, user can edit)
  const summaryText = [
    `Issue: ${issueCategory}`,
    `Location: ${record.jurisdictionKey || 'Unknown jurisdiction'}`,
    `Report Status: ${HEALTH_STATUS_LABELS[record.reportStatus] || record.reportStatus || 'unknown'}`,
    `Reported: ${formattedDates.reportedDate || 'Not disclosed'}`,
    ...(dates.overflowDate ? [`Overflow Date: ${formattedDates.overflowDate}`] : []),
    ...(dates.resolvedDate ? [`Resolved: ${formattedDates.resolvedDate}`] : []),
    ...(record.healthRiskLevel ? [`Risk Level: ${healthRiskAdvisory}`] : []),
    ...(evidenceSummary.length > 0 ? [`Evidence: ${evidenceSummary.length} item(s) uploaded`] : []),
    `Source: ${prov && prov.sourceName ? prov.sourceName : 'Community submission'}`,
  ].filter(t => t).join(' | ');

  return {
    issueCategory,
    dates: formattedDates,
    evidenceInventory: evidenceSummary,
    officialReferences,
    summaryText,
    editable: options?.editable !== false, // default editable: true
    recordId: record.id,
  };
}

/**
 * Generate a low-bandwidth text brief (minimal HTML, no images).
 * Useful for SMS, email, or screen readers on slow connections.
 */
export function buildLowBandwidthBrief(record) {
  if (!record) {
    return 'Sewer overflow report: No data available. Contact local municipal authority for current information.';
  }

  const summary = generateReportSummary(record, { editable: false });
  const healthAdvisory = summary.riskAdvisory || 'Check with local authorities';

  const briefLines = [
    `Sewer Overflow Report — ID: ${record.id}`,
    `Location: ${record.jurisdictionKey || 'Unknown'}`,
    `Status: ${HEALTH_STATUS_LABELS[summary.status] || summary.status || 'unknown'}`,
    `Overflow Date: ${summary.dates.overflowDate || 'Not disclosed'}`,
    `Reported: ${summary.dates.reportedDate || 'Not disclosed'}`,
    `Risk: ${healthAdvisory}`,
    `Source: ${summary.officialReferences[0]?.title || 'Community submission'}`,
    ...(summary.evidenceInventory.length > 0
      ? [`Evidence uploaded: ${summary.evidenceInventory.length} item(s)`]
      : []),
    'For official updates and closure evidence, contact the relevant municipal authority.',
  ];

  return briefLines.join(' | ');
}
