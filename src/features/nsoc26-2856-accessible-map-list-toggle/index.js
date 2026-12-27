/**
 * src/features/nsoc26-2856-accessible-map-list-toggle/index.js
 *
 * Entry point for the Accessible Map/List Toggle for Nearby Civic Facilities (#2856).
 *
 * Exports:
 * - Models: Facility class, hasForbiddenPII utility
 * - Services: facilityService with all API operations
 * - Catalog: VIEW_MODES, FACILITY_STATUS, FACILITY_CATEGORIES constants
 * - Main component: NearbyCivicFacilitiesWorkspace
 */

export { VIEW_MODES, FACILITY_STATUS, FACILITY_CATEGORIES, DISTANCE_SORT_OPTIONS } from './catalog.js';
export {
  Facility,
  hasForbiddenPII,
  FACILITY_STATUS_LABELS,
} from './models/facilityModel.js';
export {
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
} from './services/facilityService.js';
export NearbyCivicFacilitiesWorkspace from '../NearbyCivicFacilitiesWorkspace.jsx';

// Export types for TypeScript users (if applicable)
export type { Facility as FacilityModel } from './models/facilityModel.js';
export type { ViewMode } from './catalog.js';
export type { FacilityStatus } from './models/facilityModel.js';