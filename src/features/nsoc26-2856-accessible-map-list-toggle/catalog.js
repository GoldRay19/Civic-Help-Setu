/**
 * Catalog for the Accessible Map/List Toggle for Nearby Civic Facilities (#2856).
 *
 * Provides equivalent list and map views with keyboard navigation,
 * screen-reader labels, distance sorting and clear location-permission controls
 * for nearby civic facilities such as hospitals, schools, post offices, and
 * other public services.
 *
 * Distinguishes draft, submitted and official status clearly.
 * Keeps a basic audit record for administrative changes and status transitions.
 */

export const MODULE_VERSION = '1.0.0';

/**
 * View mode constants: 'map' or 'list'
 */
export const VIEW_MODES = Object.freeze({
  MAP: 'map',
  LIST: 'list',
});

/**
 * Facility status constants: 'draft', 'submitted', 'official'
 */
export const FACILITY_STATUS = Object.freeze({
  DRAFT: 'draft',
  SUBMITTED: 'submitted',
  OFFICIAL: 'official',
});

/**
 * Default reference date for freshness calculations
 */
export const DEFAULT_REFERENCE_DATE = new Date();

/**
 * Staleness threshold in days - facilities stale after this many days without verification
 */
export const STALE_AFTER_DAYS = 90;

/**
 * Aging threshold in days - facilities aging after this many days
 */
export const AGING_AFTER_DAYS = 30;

/**
 * Allowed location sources for permission controls
 */
export const ALLOWED_LOCATION_SOURCES = Object.freeze({
  GEOLOCATION: 'geolocation',
  IP_BASED: 'ip_based',
  MANUAL_INPUT: 'manual_input',
});

/**
 * Jurisdiction levels for location permission controls
 */
export const JURISDICTION_LEVELS = Object.freeze({
  NATIONAL: 'national',
  STATE: 'state',
  DISTRICT: 'district',
  WARD: 'ward',
});

/**
 * Distance sorting options
 */
export const DISTANCE_SORT_OPTIONS = Object.freeze([
  { id: 'nearest', label: 'Nearest first' },
  { id: 'farthest', label: 'Farthest first' },
  { id: 'alphabetical', label: 'Alphabetical' },
]);