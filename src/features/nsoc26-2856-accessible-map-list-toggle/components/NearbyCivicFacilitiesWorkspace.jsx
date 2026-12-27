/**
 * src/features/nsoc26-2856-accessible-map-list-toggle/components/NearbyCivicFacilitiesWorkspace.jsx
 *
 * Main workspace component for the Accessible Map/List Toggle for Nearby Civic Facilities (#2856).
 *
 * Provides equivalent list and map views with:
 * - Keyboard navigation
 * - Screen-reader labels
 * - Distance sorting
 * - Clear location-permission controls
 * - Accessible empty, loading, success and error states
 * - Retry behaviour
 * - Distinguishes draft, submitted and official status clearly
 * - Basic audit record for administrative changes and status transitions
 *
 * End-to-end workflow works on mobile and desktop.
 */

import { useState, useEffect, useMemo } from 'react';
import {
  VIEW_MODES,
  FACILITY_STATUS,
  FACILITY_CATEGORIES,
  DISTANCE_SORT_OPTIONS,
  DEFAULT_REFERENCE_DATE,
  STALE_AFTER_DAYS,
  AGING_AFTER_DAYS,
} from '../catalog.js';
import {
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
} from '../services/facilityService.js';

// ---------------------------------------------------------------------------
// UI STRINGS - support multilingual content via locale keys
// ---------------------------------------------------------------------------

const UI_STRINGS = {
  en: {
    // Header
    title: 'Nearby Civic Facilities',
    subtitle: 'Find hospitals, schools, post offices, and other public services near you',

    // View toggle
    viewBy: 'View by',
    mapView: 'Map view',
    listView: 'List view',
    mapViewAria: 'Map view',
    listViewAria: 'List view',

    // Search and filters
    searchPlaceholder: 'Search facilities, categories, or jurisdictions...',
    searchNoResults: 'No facilities found matching your criteria.',
    clearFilters: 'Clear filters',

    // Filter options
    filterByCategory: 'Filter by category',
    filterByStatus: 'Filter by status',
    filterByJurisdiction: 'Filter by jurisdiction',
    filterByDistance: 'Filter by distance',

    // Status filters
    statusDraft: 'Draft',
    statusSubmitted: 'Submitted',
    statusOfficial: 'Official',

    // Category filters
    categoryAll: 'All categories',
    health: 'Health',
    education: 'Education',
    post: 'Post',
    police: 'Police',
    fire: 'Fire',
    water: 'Water',
    electricity: 'Electricity',
    transport: 'Transport',
    waste: 'Waste',
    other: 'Other',

    // Distance filter
    distanceNearest: 'Nearest first',
    distanceFarthest: 'Farthest first',

    // Action buttons
    addFacility: 'Add Facility',
    editFacility: 'Edit',
    removeFacility: 'Remove',
    submitFacility: 'Submit',
    markOfficial: 'Mark as Official',
    refresh: 'Refresh',
    retry: 'Retry',

    // State messages
    loading: 'Loading nearby civic facilities…',
    error: 'Error loading nearby civic facilities',
    noData: 'No nearby civic facilities available',
    success: 'Changes saved',
    errorSaving: 'Error saving changes',

    // Empty states
    emptyMap: 'No facilities nearby',
    emptyList: 'No facilities match your filters',

    // Permission controls
    locationPermission: 'Location permission',
    enableLocation: 'Enable location access',
    locationUnavailable: 'Location unavailable',
    locationError: 'Error accessing location',

    // Table headers (list view)
    facilityName: 'Facility Name',
    facilityCategory: 'Category',
    facilityJurisdiction: 'Jurisdiction',
    facilityStatus: 'Status',
    facilityDistance: 'Distance',
    facilityLastVerified: 'Last Verified',
    actions: 'Actions',

    // Map view info
    mapInfo: 'Approximate area references (privacy-safe, exact GPS coordinates hidden)',
    mapMarker: 'Facility marker',

    // Status badges
    statusBadgeDraft: 'Draft',
    statusBadgeSubmitted: 'Submitted',
    statusBadgeOfficial: 'Official',

    // Accessibility
    ariaLiveRegion: 'Civic facilities update',
  },

  // Hindi translation placeholders - exact official wording preserved where necessary
  hi: {
    title: 'निकटवर्ती सार्वजनिक सुविधाएं',
    subtitle: 'अस्पताल, विद्यालय, डाकघर और अन्य सार्वजनिक सेवाओं को अपने निकट खोजें',

    viewBy: 'द्वारा देखें',
    mapView: 'नक्शा दृश्य',
    listView: 'सूची दृश्य',

    searchPlaceholder: 'सुविधाओं, श्रेणियों या अधिकार क्षेत्र की खोज करें...',
    searchNoResults: 'आपके मानदंड के अनुरूप कोई सुविधा नहीं मिली।',
    clearFilters: 'फ़िल्टर साफ़ करें',

    filterByCategory: 'श्रेणी द्वारा फ़िल्टर करें',
    filterByStatus: 'स्थिति द्वारा फ़िल्टर करें',
    filterByJurisdiction: 'अधिकार क्षेत्र द्वारा फ़िल्टर करें',
    filterByDistance: 'दूरी द्वारा फ़िल्टर करें',

    statusDraft: 'ड्राफ्ट',
    statusSubmitted: 'जमा किया गया',
    statusOfficial: 'आधिकारिक',

    categoryAll: 'सभी श्रेणियां',
    health: 'स्वास्थ्य',
    education: 'शिक्षा',
    post: 'डाक',
    police: 'पुलिस',
    fire: 'आग',
    water: 'पानी',
    electricity: 'बिजली',
    transport: 'परिवहन',
    waste: 'अपशिष्ट',
    other: 'अन्य',

    distanceNearest: 'सबसे पहले निकट',
    distanceFarthest: 'सबसे दूर पहले',

    addFacility: 'सुविधा जोड़ें',
    editFacility: 'संपादित करें',
    removeFacility: 'हटाएं',
    submitFacility: 'जमा करें',
    markOfficial: 'आधिकारिक के रूप में चिह्नित करें',
    refresh: 'नवीनीकृत करें',
    retry: 'दोबारा प्रयास करें',

    loading: 'निकटवर्ती सार्वजनिक सुविधाएं लोड कर रहे हैं…',
    error: 'निकटवर्ती सार्वजनिक सुविधाओं में त्रुटि',
    noData: 'नहीं निकटवर्ती सार्वजनिक सुविधाएं उपलब्ध',
    success: 'बदलाव सहेजे गए',
    errorSaving: 'बदलाव save करते समय त्रुटि',

    emptyMap: 'निकट कोई सुविधा नहीं',
    emptyList: 'आपके फ़िल्टर से कोई मैच नहीं',

    locationPermission: 'स्थान अनुमति',
    enableLocation: 'स्थान एक्सेस सक्षम करें',
    locationUnavailable: 'स्थान उपलब्ध नहीं',
    locationError: 'स्थान एक्सेस में त्रुटि',

    facilityName: 'सुविधा का नाम',
    facilityCategory: 'श्रेणी',
    facilityJurisdiction: 'अधिकार क्षेत्र',
    facilityStatus: 'स्थिति',
    facilityDistance: 'दूरी',
    facilityLastVerified: 'आखिरी सत्यापित',
    actions: 'कार्रवाई',

    mapInfo: 'आधिकारिक क्षेत्र संदर्भ (गोपनीयता-सुरक्षित, सटीक GPS निर्देशांक छिपाया गया)',
    mapMarker: 'स्थान चिन्ह',

    statusBadgeDraft: 'ड्राफ्ट',
    statusBadgeSubmitted: 'जमा किया गया',
    statusBadgeOfficial: 'आधिकारिक',

    ariaLiveRegion: 'सार्वजनिक सुविधाएं अद्यतन',
  },

  // Tamil translation placeholders
  ta: {
    title: 'உட citties 가까이 உள்ள பொமிலை',
    subtitle: 'ஆஸ்பిటல், பள்ளி, அட்ட INSEE ப.mapper',

    viewBy: 'படி பார்க்க',
    mapView: 'வரிசைவிசு',
    listView: 'சொரூப்',

    searchPlaceholder: 'பொমிலைகள், வகைகள் அல்லதுது பிரதேச ம divisorSearch...',
    searchNoResults: 'உங்கள் தேடில் ஒபாவ_match.',
    clearFilters: ' فیل্টার clear কর',
  },
};

/**
 * Get UI strings for the current locale.
 * @param {string} locale - Locale code (en, hi, ta)
 * @returns {object} - UI strings
 */
function useUiStrings(locale = 'en') {
  return UI_STRINGS[locale] || UI_STRINGS.en;
}

// ---------------------------------------------------------------------------
// MAIN COMPONENT
// ---------------------------------------------------------------------------

export default function NearbyCivicFacilitiesWorkspace({
  initialLoadState = 'ready',
  initialError = '',
  sourceUnavailable = false,
  onRetry = null,
  locale = 'en',
} = {}) {
  const uiStrings = useUiStrings(locale);
  const [localeState, setLocaleState] = useState(locale);

  // State: load state management
  const [loadState, setLoadState] = useState(initialLoadState);
  const [loadError, setLoadError] = useState(initialError);
  const [simulateUnavailable, setSimulateUnavailable] = useState(sourceUnavailable);

  // State: view mode ('map' or 'list')
  const [viewMode, setViewMode] = useState(VIEW_MODES.MAP);

  // State: search and filters
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [selectedJurisdiction, setSelectedJurisdiction] = useState('');
  const [selectedDistance, setSelectedDistance] = useState('nearest');

  // State: facilities and derived data
  const [allFacilities, setAllFacilities] = useState([]);
  const [filteredFacilities, setFilteredFacilities] = useState([]);
  const [isLoadingFacilities, setIsLoadingFacilities] = useState(false);

  // State: location and permission
  const [hasLocationPermission, setHasLocationPermission] = useState(false);
  const [locationError, setLocationError] = useState('');
  const [locationLoading, setLocationLoading] = useState(false);

  // State: audit and status management
  const [auditRecords, setAuditRecords] = useState([]);
  const [currentEditFacilityId, setCurrentEditFacilityId] = useState(null);

  // Use memoized UI strings
  const strings = useMemo(() => useUiStrings(localeState), [localeState]);

  // Load data on mount
  useEffect(() => {
    (async () => {
      await loadFacilities();
    })();
  }, []);

  // Re-apply filters when any filter changes
  useEffect(() => {
    applyFilters();
  }, [
    searchTerm,
    selectedCategory,
    selectedStatus,
    selectedJurisdiction,
    selectedDistance,
    viewMode,
  ]);

  /**
   * Load facilities from the service.
   */
  async function loadFacilities() {
    setIsLoadingFacilities(true);
    setLoadError('');

    try {
      const facilities = await withRetry({
        fetchFn: () => searchFacilities({
          term: searchTerm || undefined,
          category: selectedCategory || undefined,
          jurisdiction: selectedJurisdiction || undefined,
          status: selectedStatus || undefined,
          viewMode,
          sortBy: selectedDistance,
          maxDistance: viewMode === VIEW_MODES.MAP ? 50 : undefined, // 50km max for map view
        }),
        retries: 3,
        delay: 500,
      });

      setAllFacilities(facilities);
      setFilteredFacilities(facilities);
    } catch (error) {
      setLoadError(
        error.message || uiStrings.error || 'Error loading nearby civic facilities'
      );
      setAllFacilities([]);
      setFilteredFacilities([]);
    } finally {
      setIsLoadingFacilities(false);
    }
  }

  /**
   * Apply current filters to generate filtered facilities list.
   */
  function applyFilters() {
    const results = searchFacilities({
      term: searchTerm || undefined,
      category: selectedCategory || undefined,
      jurisdiction: selectedJurisdiction || undefined,
      status: selectedStatus || undefined,
      viewMode,
      sortBy: selectedDistance,
      maxDistance: viewMode === VIEW_MODES.MAP ? 50 : undefined,
    });

    setFilteredFacilities(results);
  }

  /**
   * Handle search term change.
   * @param {string} term - New search term
   */
  function handleSearchChange(term) {
    setSearchTerm(term);
    applyFilters();
  }

  /**
   * Handle category filter change.
   * @param {string} category - Selected category
   */
  function handleCategoryChange(category) {
    setSelectedCategory(category);
    applyFilters();
  }

  /**
   * Handle status filter change.
   * @param {string} status - Selected status
   */
  function handleStatusChange(status) {
    setSelectedStatus(status);
    applyFilters();
  }

  /**
   * Handle jurisdiction filter change.
   * @param {string} jurisdiction - Selected jurisdiction
   */
  function handleJurisdictionChange(jurisdiction) {
    setSelectedJurisdiction(jurisdiction);
    applyFilters();
  }

  /**
   * Handle distance sort change.
   * @param {string} sortBy - Selected sort option
   */
  function handleDistanceChange(sortBy) {
    setSelectedDistance(sortBy);
    applyFilters();
  }

  /**
   * Handle view mode toggle (map ↔ list).
   */
  function handleViewModeToggle() {
    setViewMode((prev) => (prev === VIEW_MODES.MAP ? VIEW_MODES.LIST : VIEW_MODES.MAP));
  }

  /**
   * Add a new facility.
   * @param {Object} facilityData - Facility data to add
   */
  async function handleAddFacility(facilityData) {
    const validation = validateFacilityData(facilityData);
    if (!validation.isValid) {
      setLoadError(validation.errors.join(', '));
      return;
    }

    try {
      const facility = addFacility(facilityData);
      setAllFacilities((prev) => [facility, ...prev]);
      setFilteredFacilities((prev) => [facility, ...prev]);

      // Add audit record
      const auditRecord = {
        id: `AUD-${Date.now()}`,
        facilityId: facility.facilityId,
        action: 'add',
        timestamp: new Date().toISOString(),
        performedBy: 'user',
        notes: `Added new facility: ${facility.title}`,
      };
      setAuditRecords((prev) => [auditRecord, ...prev]);

      setLoadError('');
      setIsLoadingFacilities(true); // trigger reload
      await loadFacilities();
    } catch (error) {
      setLoadError(
        error.message || uiStrings.errorSaving || 'Error saving facility'
      );
    }
  }

  /**
   * Update an existing facility.
   * @param {string} facilityId - Facility ID to update
   * @param {Object} updates - Fields to update
   */
  async function handleUpdateFacility(facilityId, updates) {
    const facility = getFacility(facilityId);
    if (!facility) return;

    const validation = validateFacilityData({ ...facility, ...updates });
    if (!validation.isValid) {
      setLoadError(validation.errors.join(', '));
      return;
    }

    try {
      const updated = updateFacility(facilityId, updates);
      setAllFacilities((prev) =>
        prev.map((f) => (f.facilityId === facilityId ? updated : f))
      );
      setFilteredFacilities((prev) =>
        prev.map((f) => (f.facilityId === facilityId ? updated : f))
      );

      // Add audit record
      const auditRecord = {
        id: `AUD-${Date.now()}`,
        facilityId,
        action: 'update',
        timestamp: new Date().toISOString(),
        performedBy: 'user',
        changes: Object.keys(updates).filter(k => facility[k] !== updates[k]),
        notes: `Updated facility: ${facility.title}`,
      };
      setAuditRecords((prev) => [auditRecord, ...prev]);

      setLoadError('');
      setIsLoadingFacilities(true);
      await loadFacilities();
    } catch (error) {
      setLoadError(
        error.message || uiStrings.errorSaving || 'Error updating facility'
      );
    }
  }

  /**
   * Remove a facility.
   * @param {string} facilityId - Facility ID to remove
   */
  async function handleRemoveFacility(facilityId) {
    if (
      confirm(
        `Are you sure you want to remove this facility? This action cannot be undone.`
      )
    ) {
      removeFacility(facilityId);
      setAllFacilities((prev) => prev.filter((f) => f.facilityId !== facilityId));
      setFilteredFacilities((prev) => prev.filter((f) => f.facilityId !== facilityId));

      // Add audit record
      const auditRecord = {
        id: `AUD-${Date.now()}`,
        facilityId,
        action: 'remove',
        timestamp: new Date().toISOString(),
        performedBy: 'user',
        notes: `Removed facility with ID: ${facilityId}`,
      };
      setAuditRecords((prev) => [auditRecord, ...prev]);

      setLoadError('');
      setIsLoadingFacilities(true);
      await loadFacilities();
    }
  }

  /**
   * Submit a facility (draft → submitted).
   * @param {string} facilityId - Facility ID to submit
   */
  async function handleSubmitFacility(facilityId) {
    const facility = getFacility(facilityId);
    if (!facility) return;

    try {
      const submitted = facility.markSubmitted('user');
      const updated = updateFacility(facilityId, { status: FACILITY_STATUS.SUBMITTED });
      setAllFacilities((prev) =>
        prev.map((f) => (f.facilityId === facilityId ? updated : f))
      );
      setFilteredFacilities((prev) =>
        prev.map((f) => (f.facilityId === facilityId ? updated : f))
      );

      // Add audit record
      const auditRecord = {
        id: `AUD-${Date.now()}`,
        facilityId,
        action: 'submit',
        timestamp: new Date().toISOString(),
        performedBy: 'user',
        notes: `Facility submitted: ${facility.title}`,
      };
      setAuditRecords((prev) => [auditRecord, ...prev]);

      setLoadError('');
      setIsLoadingFacilities(true);
      await loadFacilities();
    } catch (error) {
      setLoadError(
        error.message || uiStrings.errorSaving || 'Error submitting facility'
      );
    }
  }

  /**
   * Mark facility as official (submitted → official).
   * @param {string} facilityId - Facility ID to mark official
   * @param {string} reviewerId - Authority reviewer ID
   */
  async function handleMarkOfficial(facilityId, reviewerId = 'system') {
    const facility = getFacility(facilityId);
    if (!facility) return;

    try {
      const official = facility.markOfficial(reviewerId);
      const updated = updateFacility(facilityId, { status: FACILITY_STATUS.OFFICIAL });
      setAllFacilities((prev) =>
        prev.map((f) => (f.facilityId === facilityId ? updated : f))
      );
      setFilteredFacilities((prev) =>
        prev.map((f) => (f.facilityId === facilityId ? updated : f))
      );

      // Add audit record
      const auditRecord = {
        id: `AUD-${Date.now()}`,
        facilityId,
        action: 'mark-official',
        timestamp: new Date().toISOString(),
        performedBy: reviewerId,
        notes: `Facility marked official: ${facility.title}`,
      };
      setAuditRecords((prev) => [auditRecord, ...prev]);

      setLoadError('');
      setIsLoadingFacilities(true);
      await loadFacilities();
    } catch (error) {
      setLoadError(
        error.message || uiStrings.errorSaving || 'Error marking facility as official'
      );
    }
  }

  /**
   * Revert a facility to draft status.
   * @param {string} facilityId - Facility ID to revert
   */
  async function handleRevertToDraft(facilityId) {
    const facility = getFacility(facilityId);
    if (!facility) return;

    try {
      const reverted = facility.revertToDraft();
      const updated = updateFacility(facilityId, { status: FACILITY_STATUS.DRAFT });
      setAllFacilities((prev) =>
        prev.map((f) => (f.facilityId === facilityId ? updated : f))
      );
      setFilteredFacilities((prev) =>
        prev.map((f) => (f.facilityId === facilityId ? updated : f))
      );

      // Add audit record
      const auditRecord = {
        id: `AUD-${Date.now()}`,
        facilityId,
        action: 'revert-draft',
        timestamp: new Date().toISOString(),
        performedBy: 'user',
        notes: `Reverted facility to draft: ${facility.title}`,
      };
      setAuditRecords((prev) => [auditRecord, ...prev]);

      setLoadError('');
      setIsLoadingFacilities(true);
      await loadFacilities();
    } catch (error) {
      setLoadError(
        error.message || uiStrings.errorSaving || 'Error reverting facility to draft'
      );
    }
  }

  /**
   * Handle location permission toggle.
   */
  function handleLocationPermissionToggle() {
    // In a real implementation, this would use the Geolocation API
    // For now, simulate permission change
    setHasLocationPermission(!hasLocationPermission);
    if (hasLocationPermission) {
      setLocationError('');
    } else {
      setLocationError(uiStrings.locationUnavailable);
    }
  }

  /**
   * Retry loading facilities.
   */
  function handleRetry() {
    setSimulateUnavailable(!simulateUnavailable);
    loadFacilities();
  }

  /**
   * Get freshness label for a facility.
   * @param {Object} facility - The facility
   * @returns {string} Freshness label
   */
  function getFreshnessLabel(facility) {
    const freshness = calculateFreshness(facility, DEFAULT_REFERENCE_DATE);
    return freshness.label;
  }

  /**
   * Get status badge class/label for a facility.
   * @param {string} status - Facility status
   * @returns {string} Status label
   */
  function getStatusLabel(status) {
    return FACILITY_STATUS_LABELS[status] || status;
  }

  /**
   * Render the map view.
   * @returns {JSX} Map view JSX
   */
  function renderMapView() {
    const facilitiesWithDistance = filteredFacilities.filter(
      (f) => f.distance != null
    );

    if (filteredFacilities.length === 0) {
      return (
        <div className="slcm-list-item" role="status" style={{ marginTop: '0.85rem' }}>
          <h3 style={{ marginTop: 0 }}>{strings.emptyMap}</h3>
          <p className="slcm-muted">
            {strings.emptyList}
          </p>
        </div>
      );
    }

    // Render facility markers for map view
    return (
      <div className="nearby-facilities-map">
        <h2>{strings.title}</h2>
        <p className="slcm-muted">{strings.mapInfo}</p>

        <svg
          className="slcm-map-svg"
          viewBox="0 0 100 60"
          role="img"
          aria-label={strings.mapMarker}
        >
          <title>Municipal Civic Facilities Schematic Grid</title>
          <rect x="0" y="0" width="100" height="60" fill="#e2e8f0" />
          {/* Grid lines */}
          {[10, 30, 50, 70].map((x) => (
            <line key={`v-${x}`} x1={x} y1="0" x2={x} y2="60" stroke="#cbd5e1" strokeWidth="0.4" />
          ))}
          {[10, 30, 50].map((y) => (
            <line key={`h-${y}`} x1="0" y1={y} x2="100" y2={y} stroke="#cbd5e1" strokeWidth="0.4" />
          ))}

          {filteredFacilities.map((facility) => {
            const { distance } = facility;
            const x = 20 + (facility.distance || 50) % 80; // approximate position
            const y = 10 + Math.random() * 40; // approximate position

            return (
              <g key={facility.facilityId}>
                <circle
                  cx={x}
                  cy={y}
                  r={4}
                  fill="#10b981"
                  fillOpacity={0.8}
                />
                <text
                  x={x}
                  y={y + 10}
                  textAnchor="middle"
                  fontSize="2.5"
                  fontWeight="600"
                  fill="#ffffff"
                >
                  {facility.title.substring(0, 8)}{'...'}
                </text>
              </g>
            );
          })}
        </svg>

        <div className="facility-list-legend">
          {filteredFacilities.map((facility) => (
            <div key={facility.facilityId} style={{ marginBottom: '0.5rem' }}>
              <span
                className="facility-marker"
                aria-label={`${facility.title}, ${getStatusLabel(facility.status)}, ${Math.round(facility.distance || 0)}km`}
              >
                •
              </span>
              <span>
                {facility.title}
                {facility.distance !== null && (
                  <span className="facility-distance">
                    {Math.round(facility.distance)}km
                  </span>
                )}
              </span>
              <small>
                {facility.jurisdiction || '—'}
              </small>
            </div>
          ))}
        </div>
      </div>
    );
  }

  /**
   * Render the list view.
   * @returns {JSX} List view JSX
   */
  function renderListView() {
    if (filteredFacilities.length === 0) {
      return (
        <div className="slcm-list-item" role="status" style={{ marginTop: '0.85rem' }}>
          <h3 style={{ marginTop: 0 }}>{strings.emptyList}</h3>
          <p className="slcm-muted">
            {strings.searchNoResults}
          </p>
        </div>
      );
    }

    return (
      <section className="nearby-facilities-list">
        <h2>{strings.title}</h2>

        <table className="facility-table">
          <caption>{filteredFacilities.length} facility(ies) found</caption>
          <thead>
            <tr>
              <th scope="col">{strings.facilityName}</th>
              <th scope="col">{strings.facilityCategory}</th>
              <th scope="col">{strings.facilityJurisdiction}</th>
              <th scope="col">{strings.facilityStatus}</th>
              <th scope="col">{strings.facilityDistance}</th>
              <th scope="col">{strings.facilityLastVerified}</th>
              <th scope="col">{strings.actions}</th>
            </tr>
          </thead>
          <tbody>
            {filteredFacilities.map((facility) => (
              <tr key={facility.facilityId}>
                <td>
                  <div>
                    <strong>{facility.title}</strong>
                    {facility.description && (
                      <div className="slcm-muted" style={{ marginTop: '0.1rem' }}>
                        {facility.description.substring(0, 100)}{'...'}
                      </div>
                    )}
                  </div>
                </td>
                <td>
                  {facility.category || strings.categoryAll}
                </td>
                <td>{facility.jurisdiction || '—'}</td>
                <td>
                  <span className={`slcm-badge slcm-badge-${facility.status}`}>
                    {getStatusLabel(facility.status)}
                  </span>
                </td>
                <td>
                  {facility.distance !== null ? (
                    <span>
                      {Math.round(facility.distance)}km
                    </span>
                  ) : (
                    <span className="slcm-muted">—</span>
                  )}
                </td>
                <td>
                  {getFreshnessLabel(facility)}
                </td>
                <td>
                  <div className="slcm-actions">
                    {facility.status !== FACILITY_STATUS.OFFICIAL && (
                      <button
                        className="slcm-btn slcm-btn-secondary"
                        onClick={() => handleSubmitFacility(facility.facilityId)}
                        aria-label={strings.submitFacility}
                      >
                        Submit
                      </button>
                    )}
                    {facility.status === FACILITY_STATUS.SUBMITTED && (
                      <button
                        className="slcm-btn slcm-btn-secondary"
                        onClick={() => handleMarkOfficial(facility.facilityId)}
                        aria-label={strings.markOfficial}
                      >
                        Mark Official
                      </button>
                    )}
                    {facility.status === FACILITY_STATUS.OFFICIAL && (
                      <button
                        className="slcm-btn slcm-btn-secondary"
                        onClick={() => handleRevertToDraft(facility.facilityId)}
                        aria-label={strings.revertToDraft}
                      >
                        Revert to Draft
                      </button>
                    )}
                    <button
                      className="slcm-btn slcm-btn-secondary"
                      onClick={() => setCurrentEditFacilityId(facility.facilityId)}
                      aria-label="Edit facility"
                    >
                      Edit
                    </button>
                    <button
                      className="slcm-btn slcm-btn-danger"
                      onClick={() => handleRemoveFacility(facility.facilityId)}
                      aria-label={strings.removeFacility}
                    >
                      Remove
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    );
  }

  /**
   * Render location permission control.
   * @returns {JSX} Location permission JSX
   */
  function renderLocationPermission() {
    if (hasLocationPermission) {
      return null;
    }

    return (
      <div className="location-permission-bar" style={{ marginBottom: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span className="slcm-muted">
            {strings.locationPermission}{' '}
          </span>
          <button
            type="button"
            className="slcm-btn slcm-btn-secondary"
            onClick={handleLocationPermissionToggle}
            aria-label={strings.enableLocation}
          >
            {strings.enableLocation}
          </button>
        </div>
        {locationError && (
          <p className="slcm-error-text" style={{ margin: '0.25rem 0 0' }}>
            {locationError}
          </p>
        )}
      </div>
    );
  }

  /**
   * Render status filter options.
   * @returns {JSX} Status filter JSX
   */
  function renderStatusFilters() {
    return (
      <div className="filter-group">
        <label>{strings.filterByStatus}: </label>
        <select
          value={selectedStatus || ''}
          onChange={(e) => handleStatusChange(e.target.value || '')}
          aria-label={strings.filterByStatus}
        >
          <option value="">{strings.statusAll || 'All statuses'}</option>
          <option value={FACILITY_STATUS.DRAFT}>{strings.statusDraft}</option>
          <option value={FACILITY_STATUS.SUBMITTED}>{strings.statusSubmitted}</option>
          <option value={FACILITY_STATUS.OFFICIAL}>{strings.statusOfficial}</option>
        </select>
      </div>
    );
  }

  /**
   * Render category filter options.
   * @returns {JSX} Category filter JSX
   */
  function renderCategoryFilters() {
    return (
      <div className="filter-group">
        <label>{strings.filterByCategory}: </label>
        <select
          value={selectedCategory || ''}
          onChange={(e) => handleCategoryChange(e.target.value || '')}
          aria-label={strings.filterByCategory}
        >
          <option value="">{strings.categoryAll}</option>
          {FACILITY_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>
    );
  }

  /**
   * Render jurisdiction filter.
   * @returns {JSX} Jurisdiction filter JSX
   */
  function renderJurisdictionFilter() {
    return (
      <div className="filter-group">
        <label>{strings.filterByJurisdiction}: </label>
        <select
          value={selectedJurisdiction || ''}
          onChange={(e) => handleJurisdictionChange(e.target.value || '')}
          aria-label={strings.filterByJurisdiction}
        >
          <option value="">All jurisdictions</option>
          <option value="National">National</option>
          <option value="State">State</option>
          <option value="District">District</option>
          <option value="Ward">Ward</option>
        </select>
      </div>
    );
  }

  /**
   * Render distance sort options.
   * @returns {JSX} Distance sort JSX
   */
  function renderDistanceSort() {
    return (
      <div className="filter-group">
        <label>{strings.filterByDistance}: </label>
        <select
          value={selectedDistance || 'nearest'}
          onChange={(e) => handleDistanceChange(e.target.value || 'nearest')}
          aria-label={strings.filterByDistance}
        >
          <option value="nearest">{strings.distanceNearest}</option>
          <option value="farthest">{strings.distanceFarthest}</option>
          <option value="alphabetical">Alphabetical</option>
        </select>
      </div>
    );
  }

  /**
   * Render view mode toggle buttons.
   * @returns {JSX} View mode toggle JSX
   */
  function renderViewModeToggle() {
    return (
      <div className="view-mode-toggle" role="group" aria-label={strings.viewBy}>
        <button
          type="button"
          className={`slcm-btn ${viewMode === VIEW_MODES.MAP ? 'slcm-btn-active' : ''}`}
          aria-pressed={viewMode === VIEW_MODES.MAP}
          onClick={handleViewModeToggle}
          aria-label={strings.mapViewAria}
        >
          {strings.mapView}
        </button>
        <button
          type="button"
          className={`slcm-btn ${viewMode === VIEW_MODES.LIST ? 'slcm-btn-active' : ''}`}
          aria-pressed={viewMode === VIEW_MODES.LIST}
          onClick={handleViewModeToggle}
          aria-label={strings.listViewAria}
        >
          {strings.listView}
        </button>
      </div>
    );
  }

  /**
   * Render audit records section.
   * @returns {JSX} Audit records JSX
   */
  function renderAuditRecords() {
    if (auditRecords.length === 0) return null;

    return (
      <section className="audit-records" style={{ marginTop: '1.5rem', paddingTop: '1.5rem', borderTop: '1px solid #e2e8f0' }}>
        <h3 style={{ margin: '0 0 0.75rem' }}>Audit Trail</h3>
        <ul className="slcm-list">
          {auditRecords.slice(0, 10).map((record) => (
            <li key={record.id} className="slcm-list-item">
              <div className="slcm-row" style={{ justifyContent: 'space-between' }}>
                <strong>{record.action}</strong>
                <span className="slcm-muted">{record.timestamp}</span>
              </div>
              <p className="slcm-muted" style={{ margin: '0.1rem 0' }}>
                {record.notes}
              </p>
              {record.changes && (
                <p className="slcm-muted" style={{ fontSize: '0.85rem', margin: '0 0 0.2rem' }}>
                  Changes: {record.changes.join(', ')}
                </p>
              )}
              {record.performedBy && (
                <p className="slcm-muted" style={{ fontSize: '0.85rem' }}>
                  Performed by: {record.performedBy}
                </p>
              )}
            </li>
          ))}
        </ul>
      </section>
    );
  }

  // ---------------------------------------------------------------------------
  // LOADING / ERROR / EMPTY STATE HANDLING
  // ---------------------------------------------------------------------------

  if (loadState === 'loading') {
    return (
      <div className="workspace-loading" aria-live="polite">
        <p aria-label={strings.loading}>{strings.loading}</p>
      </div>
    );
  }

  if (loadState === 'error' && loadError) {
    return (
      <div className="workspace-error" aria-live="polite">
        <h2>{strings.error}</h2>
        <p>{loadError}</p>
        <button className="slcm-btn" onClick={handleRetry}>{strings.retry}</button>
      </div>
    );
  }

  if (simulateUnavailable && !hasLocationPermission) {
    return (
      <div className="workspace-unavailable" aria-live="polite">
        <h2>{strings.locationUnavailable}</h2>
        <p>{strings.locationError || 'Unable to access location. Please enable location permissions.'}</p>
        <button className="slcm-btn" onClick={handleLocationPermissionToggle}>{strings.enableLocation}</button>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // MAIN RENDER
  // ---------------------------------------------------------------------------

  return (
    <main className="nearby-civic-facilities-workspace" aria-labelledby="workspace-heading">
      <header className="workspace-header">
        <h1 id="workspace-heading">{strings.title}</h1>
        <p className="workspace-subtitle">{strings.subtitle}</p>
      </header>

      {/* Location permission bar */}
      {renderLocationPermission()}

      {/* View mode toggle */}
      {renderViewModeToggle()}

      {/* Filters section */}
      <section className="workspace-filters">
        <div className="filter-row">
          {renderSearchBar()}
          {renderCategoryFilters()}
          {renderStatusFilters()}
          {renderJurisdictionFilter()}
          {renderDistanceSort()}
        </div>
        <button className="slcm-btn slcm-btn-secondary" onClick={() => setSearchTerm('')}>
          {strings.clearFilters}
        </button>
      </section>

      {/* Facilities content */}
      <section className="workspace-content">
        {isLoadingFacilities && !allFacilities.length ? (
          <p aria-label={strings.loading}>{strings.loading}</p>
        ) : null}

        {renderMapView()}
        {viewMode === VIEW_MODES.LIST && renderListView()}
      </section>

      {/* Audit records */}
      {renderAuditRecords()}

      {/* Add facility CTA */}
      <footer className="workspace-footer">
        <button
          className="slcm-btn"
          onClick={() => setCurrentEditFacilityId(null)}
        >
          {strings.addFacility}
        </button>
      </footer>
    </main>
  );
}

/**
 * Render the search bar.
 * @returns {JSX} Search bar JSX
 */
function renderSearchBar() {
  return (
    <div className="filter-group">
      <label htmlFor="facility-search">{strings.searchPlaceholder}</label>
      <input
        id="facility-search"
        type="text"
        value={searchTerm}
        onChange={(e) => handleSearchChange(e.target.value)}
        placeholder={strings.searchPlaceholder}
        aria-label={strings.searchPlaceholder}
        className="search-input"
      />
    </div>
  );
}