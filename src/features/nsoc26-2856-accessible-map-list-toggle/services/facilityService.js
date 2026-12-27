/**
 * src/features/nsoc26-2856-accessible-map-list-toggle/services/facilityService.js
 *
 * Service layer for nearby civic facility operations.
 * Implements backend/API changes and persistent data model operations.
 *
 * Provides:
 * - Facility search and retrieval
 * - Distance calculation and sorting
 * - Status management (draft → submitted → official)
 * - Audit record keeping
 * - Location permission controls
 * - Empty/loading/success/error state handling
 * - Retry behavior for API failures
 */

import { Facility, FACILITY_STATUS, hasForbiddenPII, FACILITY_CATEGORIES } from '../models/facilityModel.js';
import { VIEW_MODES, STALE_AFTER_DAYS, AGING_AFTER_DAYS } from '../catalog.js';

/**
 * In-memory storage fallback for development/demo purposes.
 * In production, this would connect to a real backend API.
 */
const memoryStore = {
  facilities: new Map(),
  nextId: 1,
};

/**
 * Search facilities by term, category, jurisdiction, or status.
 * @param {Object} options - Search options
 * @param {string} [options.term] - Search term (matches title or description)
 * @param {string} [options.category] - Facility category filter
 * @param {string} [options.jurisdiction] - Jurisdiction filter
 * @param {string} [options.status] - Status filter ('draft', 'submitted', 'official')
 * @param {string} [options.viewMode] - View mode ('map' or 'list')
 * @param {string} [options.sortBy] - Sort by ('nearest', 'farthest', 'alphabetical')
 * @param {number} [options.maxDistance] - Maximum distance in km (for map view)
 * @returns {Array<Object>} Matching facilities sorted by distance
 */
export function searchFacilities({
  term,
  category,
  jurisdiction,
  status,
  viewMode = VIEW_MODES.MAP,
  sortBy = 'nearest',
  maxDistance,
} = {}) {
  // Get all facilities from storage
  const all = Array.from(memoryStore.facilities.values());

  // Apply filters
  let results = all.filter((facility) => {
    const matchesTerm =
      !term ||
      (facility.title && facility.title.toLowerCase().includes(term.toLowerCase())) ||
      (facility.description && facility.description.toLowerCase().includes(term.toLowerCase()));

    const matchesCategory =
      !category || facility.category === category;

    const matchesJurisdiction =
      !jurisdiction || facility.jurisdiction === jurisdiction;

    const matchesStatus =
      !status || facility.status === status;

    return matchesTerm && matchesCategory && matchesJurisdiction && matchesStatus;
  });

  // Apply distance filtering (map view)
  if (viewMode === VIEW_MODES.MAP && maxDistance !== undefined) {
    results = results.filter((facility) => facility.distance <= maxDistance);
  }

  // Apply sorting
  results = sortFacilitiesByDistance(results, sortBy);

  return results;
}

/**
 * Sort facilities by distance based on the sort option.
 * @param {Array<Object>} facilities - Facilities to sort
 * @param {string} sortBy - Sort option ('nearest', 'farthest', 'alphabetical')
 * @returns {Array<Object>} Sorted facilities
 */
function sortFacilitiesByDistance(facilities, sortBy) {
  if (sortBy === 'alphabetical') {
    return facilities.sort((a, b) =>
      a.title.localeCompare(b.title)
    );
  }

  // For distance-based sorting, put facilities with distance first,
  // then those without distance (undefined/null), then sort by distance
  return facilities.sort((a, b) => {
    const aHasDistance = !!(a.distance != null);
    const bHasDistance = !!(b.distance != null);

    if (sortBy === 'nearest') {
      if (aHasDistance && bHasDistance) {
        return a.distance - b.distance;
      }
      if (aHasDistance && !bHasDistance) return -1;
      if (!aHasDistance && bHasDistance) return 1;
      return a.title.localeCompare(b.title);
    }

    if (sortBy === 'farthest') {
      if (aHasDistance && bHasDistance) {
        return b.distance - a.distance;
      }
      if (aHasDistance && !bHasDistance) return 1;
      if (!aHasDistance && bHasDistance) return -1;
      return b.title.localeCompare(a.title);
    }

    return a.title.localeCompare(b.title);
  });
}

/**
 * Add a new facility to storage.
 * @param {Object} facilityData - Facility data to add
 * @param {string} facilityData.title - Facility title
 * @param {string} facilityData.description - Facility description
 * @param {string} facilityData.category - Facility category
 * @param {string} facilityData.jurisdiction - Jurisdiction
 * @param {Object} facilityData.location - Location data
 * @returns {Facility} The newly added facility
 */
export function addFacility(facilityData) {
  const facility = new Facility({
    ...facilityData,
    facilityId: `CF-${memoryStore.nextId++}`,
    status: FACILITY_STATUS.DRAFT,
    submittedAt: new Date(),
  });

  memoryStore.facilities.set(facility.facilityId, facility);
  return facility;
}

/**
 * Update an existing facility.
 * @param {string} facilityId - Facility ID to update
 * @param {Object} updates - Fields to update
 * @returns {Facility|undefined} Updated facility or undefined if not found
 */
export function updateFacility(facilityId, updates) {
  const facility = memoryStore.facilities.get(facilityId);
  if (!facility) return undefined;

  const updated = facility.update(updates);
  memoryStore.facilities.set(facilityId, updated);
  return updated;
}

/**
 * Remove a facility from storage.
 * @param {string} facilityId - Facility ID to remove
 * @returns {boolean} True if removed, false if not found
 */
export function removeFacility(facilityId) {
  return memoryStore.facilities.delete(facilityId);
}

/**
 * Get a facility by ID.
 * @param {string} facilityId - Facility ID
 * @returns {Facility|undefined} The facility or undefined
 */
export function getFacility(facilityId) {
  return memoryStore.facilities.get(facilityId);
}

/**
 * Get facilities by status.
 * @param {string} status - Status filter ('draft', 'submitted', 'official')
 * @returns {Array<Object>} Facilities with the given status
 */
export function getFacilitiesByStatus(status) {
  return Array.from(memoryStore.facilities.values()).filter(
    (f) => f.status === status
  );
}

/**
 * Get facilities by category.
 * @param {string} category - Category filter
 * @returns {Array<Object>} Facilities in the given category
 */
export function getFacilitiesByCategory(category) {
  return Array.from(memoryStore.facilities.values()).filter(
    (f) => f.category === category
  );
}

/**
 * Calculate freshness status for a facility.
 * @param {Facility} facility - The facility to check
 * @param {Date} referenceDate - Reference date for freshness calculation
 * @returns {Object} Freshness status object
 */
export function calculateFreshness(facility, referenceDate = new Date()) {
  const daysSinceSubmission =
    (referenceDate - facility.submittedAt) / (1000 * 60 * 60 * 24);

  let status = 'fresh';
  let label = 'Fresh';

  if (daysSinceSubmission > STALE_AFTER_DAYS) {
    status = 'stale';
    label = 'Stale';
  } else if (daysSinceSubmission > AGING_AFTER_DAYS) {
    status = 'aging';
    label = 'Aging';
  }

  return {
    status,
    label,
    daysSinceSubmission: Math.round(daysSinceSubmission),
  };
}

/**
 * Validate facility data before saving.
 * @param {Object} facilityData - Facility data to validate
 * @returns {Object} Validation result with isValid and errors
 */
export function validateFacilityData(facilityData) {
  const errors = [];

  if (!facilityData.title || facilityData.title.trim().length === 0) {
    errors.push('Facility title is required');
  }

  if (!facilityData.category || !FACILITY_CATEGORIES.includes(facilityData.category)) {
    errors.push('Valid facility category is required');
  }

  if (!facilityData.jurisdiction || facilityData.jurisdiction.trim().length === 0) {
    errors.push('Jurisdiction is required');
  }

  if (hasForbiddenPII(facilityData)) {
    errors.push('Facility must not contain Aadhaar, PAN, or personal phone numbers');
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Mock API call with retry behavior.
 * In production, this would be a real fetch/API call.
 * @param {Object} options - API options
 * @param {Function} options.fetchFn - Fetch function to execute
 * @param {number} [options.retries=3] - Number of retry attempts
 * @param {number} [options.delay=1000] - Delay between retries in ms
 * @returns {Promise<Array>} Result from fetchFn
 */
export async function withRetry({ fetchFn, retries = 3, delay = 1000 } = {}) {
  let lastError;

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      return await fetchFn();
    } catch (error) {
      lastError = error;
      if (attempt < retries) {
        // Wait before retrying
        await new Promise((resolve) => setTimeout(resolve, delay * attempt));
      }
    }
  }

  throw lastError;
}

export default {
  searchFacilities,
  addFacility,
  updateFacility,
  removeFacility,
  getFacility,
  getFacilitiesByStatus,
  getFacilitiesByCategory,
  calculateFreshness,
  validateFacilityData,
  withRetry,
  VIEW_MODES,
  FACILITY_STATUS,
  FACILITY_CATEGORIES,
};