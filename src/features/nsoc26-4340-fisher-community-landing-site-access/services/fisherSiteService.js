/**
 * src/features/nsoc26-4340-fisher-community-landing-site-access/services/fisherSiteService.js
 * 
 * Service layer for Fisher Community Landing-Site Access and Coastal Permit Information Hub.
 * 
 * Provides data management operations: import, update, validation, filtering, and search.
 * All operations are idempotent and source-provenance-aware.
 * Never infers missing values; surfaces uncertainty explicitly.
 */

import {
  DEFAULT_STALENESS_THRESHOLD_DAYS,
  ACCESS_RULE_TYPE,
  PERMIT_STATUS,
  FACILITY_TYPE,
  FACILITY_CONDITION,
  SEASONAL_NOTICE_TYPE,
  AUTHORITY_TYPE,
  FisherSiteCase,
} from '../models/fisherSiteModel.js';

// ---------------------------------------------------------------------------
// In-memory record store (replace with persistence in production)
// ---------------------------------------------------------------------------

/** @type {Map<string, FisherSiteCase>} */
const FISHER_SITE_RECORDS = new Map();

/** @type {number} */
let nextIdCounter = 1;

/**
 * Generate a stable ID for a new fisher site record.
 * @param {string} [prefix] - Optional prefix
 * @returns {string} - Stable ID
 */
function generateStableId(prefix = 'FS') {
  const id = `${prefix}-${nextIdCounter++}`;
  return id;
}

/**
 * Validate that a URL string is a valid http(s) URL.
 * @param {string} url - URL to validate
 * @returns {boolean} - True if valid
 */
function isValidUrl(url) {
  if (!url || typeof url !== 'string') return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Validate that a date string is a valid ISO date.
 * @param {string} dateStr - Date string to validate
 * @returns {boolean} - True if valid
 */
function isValidDate(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') return false;
  const date = new Date(dateStr);
  return !isNaN(date.getTime());
}

/**
 * Validate that a verification status is valid.
 * @param {string} status - Verification status to validate
 * @returns {boolean} - True if valid
 */
function isValidVerificationStatus(status) {
  const valid = ['verified', 'unverified', 'pending', 'disputed'];
  return valid.includes(status);
}

/**
 * Validate a source provenance object.
 * @param {object} provenance - Source provenance to validate
 * @returns {object} - Validation result with isValid and errors
 */
function validateSourceProvenance(provenance) {
  const errors = [];

  if (!provenance) {
    errors.push('Source provenance is required');
    return { isValid: false, errors };
  }

  if (typeof provenance.title !== 'string' || provenance.title.trim().length === 0) {
    errors.push('Source title is required and must be a non-empty string');
  }

  if (typeof provenance.publisher !== 'string' || provenance.publisher.trim().length === 0) {
    errors.push('Publisher is required and must be a non-empty string');
  }

  if (provenance.url && !isValidUrl(provenance.url)) {
    errors.push('Source URL must be a valid http(s) URL');
  }

  if (provenance.publishedAt && !isValidDate(provenance.publishedAt)) {
    errors.push('Published date must be a valid ISO date');
  }

  if (provenance.verifiedAt && !isValidDate(provenance.verifiedAt)) {
    errors.push('Verified date must be a valid ISO date');
  }

  if (provenance.verificationStatus && !isValidVerificationStatus(provenance.verificationStatus)) {
    errors.push('Verification status must be one of: verified, unverified, pending, disputed');
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Validate a fisher site case.
 * @param {FisherSiteCase} site - Site to validate
 * @returns {object} - Validation result with isValid and errors
 */
function validateFisherSite(site) {
  const errors = [];

  if (!site.id) {
    errors.push('Site ID is required');
  }

  if (!site.title || typeof site.title !== 'string' || site.title.trim().length === 0) {
    errors.push('Site title is required and must be a non-empty string');
  }

  // Validate facilities if present
  if (site.facilities && site.facilities.length > 0) {
    site.facilities.forEach((facility, idx) => {
      if (!facility.type) {
        errors.push(`Facility ${idx + 1}: type is required`);
      }
      if (facility.condition && !FACILITY_CONDITION[facility.condition]) {
        errors.push(`Facility ${idx + 1}: condition must be a valid facility condition`);
      }
    });
  }

  // Validate seasonal notices if present
  if (site.seasonalNotices && site.seasonalNotices.length > 0) {
    site.seasonalNotices.forEach((notice, idx) => {
      if (!notice.title || typeof notice.title !== 'string' || notice.title.trim().length === 0) {
        errors.push(`Seasonal notice ${idx + 1}: title is required`);
      }
    });
  }

  // Validate source provenance
  const sourceValidation = validateSourceProvenance(site.sourceProvenance);
  if (!sourceValidation.isValid) {
    errors.push(...sourceValidation.errors.map((e) => `Source: ${e}`));
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Import fisher site records from an array of data objects.
 * Idempotent: existing records with the same ID are updated; new records are added.
 * @param {Array<object>} records - Array of record data objects
 * @returns {object} - Import result with counts
 */
function importRecords(records) {
  const result = { added: 0, updated: 0, skipped: 0, errors: [] };

  records.forEach((recordData) => {
    try {
      const site = FisherSiteCase.fromJSON(recordData);
      const validation = validateFisherSite(site);

      if (!validation.isValid) {
        result.skipped++;
        result.errors.push({
          id: recordData.id || generateStableId(),
          errors: validation.errors,
        });
        return;
      }

      // Check if record already exists
      if (FISHER_SITE_RECORDS.has(site.id)) {
        // Update existing record - merge source provenance carefully
        const existing = FISHER_SITE_RECORDS.get(site.id);
        existing.updateSourceProvenance(site.sourceProvenance);
        // Preserve existing ID, createdAt, and merge other fields
        existing.title = site.title || existing.title;
        existing.description = site.description !== undefined ? site.description : existing.description;
        existing.location = site.location !== undefined ? site.location : existing.location;
        existing.region = site.region !== undefined ? site.region : existing.region;
        existing.defaultAccessRule = site.defaultAccessRule !== undefined ? site.defaultAccessRule : existing.defaultAccessRule;
        existing.permitStatus = site.permitStatus !== undefined ? site.permitStatus : existing.permitStatus;
        existing.facilities = site.facilities;
        existing.facilityConditions = site.facilityConditions;
        existing.seasonalNotices = site.seasonalNotices;
        existing.restrictions = site.restrictions;

        existing.updatedAt = new Date().toISOString();
        result.updated++;
      } else {
        // New record
        FISHER_SITE_RECORDS.set(site.id, site);
        result.added++;
      }
    } catch (err) {
      result.skipped++;
      result.errors.push({
        id: recordData.id || generateStableId(),
        errors: [err.message || 'Unknown import error'],
      });
    }
  });

  return result;
}

/**
 * Get a fisher site record by ID.
 * @param {string} id - Site ID
 * @returns {FisherSiteCase | undefined} - The site record or undefined
 */
function getRecord(id) {
  return FISHER_SITE_RECORDS.get(id);
}

/**
 * Get all fisher site records.
 * @returns {FisherSiteCase[]} - All records
 */
function getAllRecords() {
  return Array.from(FISHER_SITE_RECORDS.values());
}

/**
 * Search fisher site records by plain-language terms and structured attributes.
 * @param {object} options - Search options
 * @param {string} [options.term] - Plain-language search term
 * @param {string} [options.region] - Filter by region
 * @param {ACCESS_RULE_TYPE} [options.accessRule] - Filter by access rule type
 * @param {PERMIT_STATUS} [options.permitStatus] - Filter by permit status
 * @param {FACILITY_TYPE} [options.facilityType] - Filter by facility type
 * @param {boolean} [options.officialOnly] - Only show records with verified sources
 * @param {boolean} [options.staleOk] - Allow stale source information
 * @returns {object} - Search results with records and matching info
 */
function searchRecords({
  term,
  region,
  accessRule,
  permitStatus,
  facilityType,
  officialOnly = true,
  staleOk = false,
}) {
  let results = getAllRecords();

  // Filter by region (case-insensitive partial match)
  if (region) {
    results = results.filter((site) =>
      site.region && site.region.toLowerCase().includes(region.toLowerCase())
    );
  }

  // Filter by access rule type
  if (accessRule) {
    results = results.filter((site) => site.defaultAccessRule === accessRule);
  }

  // Filter by permit status
  if (permitStatus) {
    results = results.filter((site) => site.permitStatus === permitStatus);
  }

  // Filter by facility type (site must have this facility)
  if (facilityType) {
    results = results.filter((site) =>
      site.facilities.some((f) => f.type === facilityType)
    );
  }

  // Filter by plain-language term (search in title and description)
  if (term) {
    const searchLower = term.toLowerCase();
    results = results.filter((site) =>
      site.title.toLowerCase().includes(searchLower) ||
      (site.description && site.description.toLowerCase().includes(searchLower)) ||
      (site.location && site.location.toLowerCase().includes(searchLower))
    );
  }

  // Filter by source verification status
  if (officialOnly) {
    results = results.filter((site) => site.sourceProvenance.verificationStatus === 'verified');
  } else if (!staleOk) {
    // Show only verified and recent sources
    results = results.filter((site) => {
      if (site.sourceProvenance.verificationStatus !== 'verified') return false;
      if (site.isSourceStale()) return false;
      return true;
    });
  }
  // If staleOk, keep all records (staleness will be shown in UI)

  // Sort: verified sources first, then by title
  results.sort((a, b) => {
    // Verified sources come first
    const aVerified = a.sourceProvenance.verificationStatus === 'verified';
    const bVerified = b.sourceProvenance.verificationStatus === 'verified';
    if (aVerified !== bVerified) return aVerified ? -1 : 1;
    // Then alphabetical by title
    if (a.title < b.title) return -1;
    if (a.title > b.title) return 1;
    return 0;
  });

  return {
    records: results,
    count: results.length,
    term,
    region,
    accessRule,
    permitStatus,
    facilityType,
    officialOnly,
    staleOk,
    // Information about matching logic
    matchingLogic: {
      term: term ? `Plain-language search in title/description/region: "${term}"` : 'None',
      region: region ? `Region filter: "${region}"` : 'None',
      accessRule: accessRule ? `Access rule: ${ACCESS_RULE_TYPE[accessRule] || accessRule}` : 'None',
      permitStatus: permitStatus ? `Permit status: ${PERMIT_STATUS[permitStatus] || permitStatus}` : 'None',
      facilityType: facilityType ? `Facility: ${FACILITY_TYPE[facilityType] || facilityType}` : 'None',
      officialOnly: officialOnly ? 'Only verified sources' : 'All sources',
      staleOk: staleOk ? 'Stale sources allowed' : 'Fresh sources required',
    },
  };
}

/**
 * Get stale-source warnings for records that exceed the freshness threshold.
 * @param {number} [stalenessThresholdDays] - Threshold in days (default: 365)
 * @returns {Array} - Array of warning objects
 */
function getStaleSourceWarnings(stalenessThresholdDays = DEFAULT_STALENESS_THRESHOLD_DAYS) {
  const warnings = [];
  const records = getAllRecords();

  records.forEach((site) => {
    if (site.isSourceStale(stalenessThresholdDays)) {
      warnings.push({
        siteId: site.id,
        siteTitle: site.title,
        daysSinceVerification: site.getSourceStalenessAgeDays(stalenessThresholdDays),
        thresholdDays: stalenessThresholdDays,
        message: `Source information is stale (${site.getSourceStalenessAgeDays(
          stalenessThresholdDays
        )} days old, threshold: ${stalenessThresholdDays} days). Please re-verify with the competent authority.`,
      });
    }
  });

  return warnings;
}

/**
 * Get composable filter options for UI filtering.
 * @returns {object} - Filter options with labels and selected state
 */
function getFilterOptions() {
  return {
    regions: getAllRecords()
      .map((site) => site.region)
      .filter((region, index, self) => self.indexOf(region) === index)
      .sort()
      .map((region) => ({
        value: region || 'Unknown',
        label: region || 'Unknown',
        count: getAllRecords().filter(
          (s) => s.region && s.region.toLowerCase() === region.toLowerCase()
        ).length,
      })),
    accessRules: Object.entries(ACCESS_RULE_TYPE).map(([key, value]) => ({
      value,
      label: key.replace(/_/g, ' '),
      count: getAllRecords().filter(
        (s) => s.defaultAccessRule === value
      ).length,
    })),
    permitStatuses: Object.entries(PERMIT_STATUS).map(([key, value]) => ({
      value,
      label: key.replace(/_/g, ' '),
      count: getAllRecords().filter((s) => s.permitStatus === value).length,
    })),
    facilityTypes: Object.entries(FACILITY_TYPE).map(([key, value]) => ({
      value,
      label: key.replace(/_/g, ' '),
      count: getAllRecords().filter(
        (s) => s.facilities.some((f) => f.type === value)
      ).length,
    })),
    verificationStatuses: [
      { value: 'verified', label: 'Verified', count: getAllRecords().filter((s) => s.sourceProvenance.verificationStatus === 'verified').length },
      { value: 'unverified', label: 'Unverified', count: getAllRecords().filter((s) => s.sourceProvenance.verificationStatus === 'unverified').length },
      { value: 'pending', label: 'Pending Review', count: getAllRecords().filter((s) => s.sourceProvenance.verificationStatus === 'pending').length },
      { value: 'disputed', label: 'Disputed', count: getAllRecords().filter((s) => s.sourceProvenance.verificationStatus === 'disputed').length },
    ],
  };
}

/**
 * Export all fisher site records as a JSON-compatible structure.
 * @returns {Array<object>} - Export data
 */
function exportRecords() {
  return getAllRecords().map((site) => site.toJSON());
}

/**
 * Delete a fisher site record by ID (with confirmation).
 * @param {string} id - Site ID to delete
 * @returns {boolean} - True if deleted, false if not found
 */
function deleteRecord(id) {
  if (FISHER_SITE_RECORDS.has(id)) {
    FISHER_SITE_RECORDS.delete(id);
    return true;
  }
  return false;
}

/**
 * Update a fisher site record partially.
 * Only fields provided in the update data will be changed; others remain unchanged.
 * @param {string} id - Site ID to update
 * @param {object} updateData - Partial update data
 * @returns {FisherSiteCase | null} - Updated record or null if not found
 */
function updateRecord(id, updateData) {
  const site = FISHER_SITE_RECORDS.get(id);
  if (!site) return null;

  // Apply partial updates
  if (updateData.title !== undefined) site.title = updateData.title;
  if (updateData.description !== undefined) site.description = updateData.description;
  if (updateData.location !== undefined) site.location = updateData.location;
  if (updateData.region !== undefined) site.region = updateData.region;
  if (updateData.defaultAccessRule !== undefined) site.defaultAccessRule = updateData.defaultAccessRule;
  if (updateData.permitStatus !== undefined) site.permitStatus = updateData.permitStatus;
  if (updateData.facilities !== undefined) site.facilities = updateData.facilities;
  if (updateData.facilityConditions !== undefined) site.facilityConditions = updateData.facilityConditions;
  if (updateData.seasonalNotices !== undefined) site.seasonalNotices = updateData.seasonalNotices;
  if (updateData.sourceProvenance !== undefined) site.updateSourceProvenance(updateData.sourceProvenance);

  site.updatedAt = new Date().toISOString();
  return site;
}

export {
  DEFAULT_STALENESS_THRESHOLD_DAYS,
  ACCESS_RULE_TYPE,
  PERMIT_STATUS,
  FACILITY_TYPE,
  FACILITY_CONDITION,
  SEASONAL_NOTICE_TYPE,
  AUTHORITY_TYPE,
  FisherSiteCase,
  isValidUrl,
  isValidDate,
  isValidVerificationStatus,
  validateSourceProvenance,
  validateFisherSite,
  importRecords,
  getRecord,
  getAllRecords,
  searchRecords,
  getStaleSourceWarnings,
  getFilterOptions,
  exportRecords,
  deleteRecord,
  updateRecord,
};
