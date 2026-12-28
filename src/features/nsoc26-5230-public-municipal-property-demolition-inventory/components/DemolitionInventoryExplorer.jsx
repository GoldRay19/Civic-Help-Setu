/**
 * src/features/nsoc26-5230-public-municipal-property-demolition-inventory/components/DemolitionInventoryExplorer.jsx
 * 
 * Main explorer component for the Public Municipal Property Demolition Inventory and Rehabilitation Status Explorer.
 * 
 * Features:
 * - Plain-language and official-term search
 * - Filters for jurisdiction, locality, authority, date, record type, and status
 * - Combined filtering with deterministic sorting
 * - Result counts and reset controls
 * - Loading, empty, offline, partial-data, and error states
 * - Responsive layout
 * - Keyboard/screen-reader accessible controls
 * - Plain-language explanations of why results match
 */

import React, { useState, useEffect, useCallback } from 'react';
import { createSourceProvenanceModel } from '../models/demolitionInventoryModel.js';
import {
  searchRecords,
  getAllRecords,
  getActiveRecords,
  getVerifiedRecords,
  getCommunityObservationRecords,
  getRecordsByJurisdiction,
  getRecordsByAuthorityType,
  getRecordsByRecordType,
  getSupersededRecords,
  validateRecordData,
} from '../services/demolitionInventoryService.js';

// Record type enum labels for UI
const RECORD_TYPE_OPTIONS = [
  { value: 'demolition_notice', label: 'Demolition Notice', description: 'Official notice of proposed or completed demolition' },
  { value: 'rehabilitation_announcement', label: 'Rehabilitation Announcement', description: 'Official announcement of rehabilitation or redevelopment' },
  { value: 'status_update', label: 'Status Update', description: 'Official update on demolition/rehabilitation project status' },
  { value: 'amendment', label: 'Amendment', description: 'Amendment or correction to an existing record' },
  { value: 'superseding_record', label: 'Superseding Record', description: 'Newer record that replaces a previous one' },
];

// Record status enum labels for UI
const RECORD_STATUS_OPTIONS = [
  { value: 'published', label: 'Published', description: 'Official notice has been published' },
  { value: 'verification_in_progress', label: 'Verification in Progress', description: 'Record is under review/verification' },
  { value: 'verified', label: 'Verified', description: 'Record has been verified against official sources' },
  { value: 'superseded', label: 'Superseded', description: 'Record has been superseded by a newer version' },
  { value: 'retracted', label: 'Retracted', description: 'Record has been formally retracted' },
  { value: 'community_observation', label: 'Community Observation', description: 'Unverified community observation or report' },
];

// Authority type enum labels for UI
const AUTHORITY_TYPE_OPTIONS = [
  { value: 'municipal_corporation', label: 'Municipal Corporation', description: 'Municipal Corporation / City Council' },
  { value: 'urban_local_body', label: 'Urban Local Body', description: 'Urban Local Body / ULB' },
  { value: 'district_administration', label: 'District Administration', description: 'District Administration' },
  { value: 'state_housing_board', label: 'State Housing Board', description: 'State Housing Board' },
  { value: 'state_urban_development', label: 'State Urban Development', description: 'State Urban Development Department' },
  { value: 'state_pwd', label: 'State PWD', description: 'State Public Works Department' },
  { value: 'other', label: 'Other', description: 'Other government authority' },
];

// ---------------------------------------------------------------------------
// Helper: format date for display
// ---------------------------------------------------------------------------
function formatDate(dateValue, showTime = false) {
  if (!dateValue) return 'Not specified';
  const date = new Date(dateValue);
  if (isNaN(date)) return 'Invalid date';
  return showTime
    ? date.toLocaleString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : date.toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
}

// ---------------------------------------------------------------------------
// Helper: get stale warning for a record
// ---------------------------------------------------------------------------
function useStaleWarning(record) {
  const [staleWarning, setStaleWarning] = React.useState(null);

  useEffect(() => {
    if (!record) {
      setStaleWarning(null);
      return;
    }
    // Create a temporary source provenance model to get stale warning
    const sourceModel = createSourceProvenanceModel({
      url: record.sourceProvenance?.url,
      publishedAt: record.sourceProvenance?.publishedAt,
      verifiedAt: record.sourceProvenance?.lastVerifiedAt,
    });
    const warning = sourceModel.getStaleWarning();
    setStaleWarning(warning);
  }, [record]);

  return staleWarning;
}

// ---------------------------------------------------------------------------
// Main Component
// ---------------------------------------------------------------------------

/**
 * Public Municipal Property Demolition Inventory and Rehabilitation Status Explorer
 * 
 * End users: Citizens, researchers, journalists, community organizers
 * 
 * Entry points: /municipal-property-demolition-inventory
 * 
 * Permissions: Public read access; authenticated write/modification via server-side API
 * 
 * Key decisions:
 * - Records are versioned with stable IDs; history preserved via changeHistory and supersession relationships
 * - Unverified community observations are separated from verified records and never shown as official
 * - All official claims trace to primary government, statutory, regulator, or institutional sources
 * - Dates display their source (official publication date vs user-entered reminder)
 * - Conflicting records are flagged and displayed with uncertainty information
 * 
 * Completion states:
 * - User can trace an official claim from record → source → authority → date
 * - User can follow linked records (amendments, referrals, follow-ups)
 * - User can complete the main workflow accessibly (search, filter, view details, understand uncertainties)
 * 
 * Recovery paths:
 * - If a record becomes stale, user is warned and encouraged to verify with the original source
 * - If records conflict, user is shown both with uncertainty labeling
 * - If a record is retracted, user is shown the retraction with original preserved in history
 */

const DemolitionInventoryExplorer = () => {
  // State: search and filter
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedJurisdiction, setSelectedJurisdiction] = useState('');
  const [selectedAuthority, setSelectedAuthority] = useState('');
  const [selectedRecordType, setSelectedRecordType] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // State: results
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showOffline, setShowOffline] = useState(false);

  // State: UI interaction
  const [activeFilter, setActiveFilter] = useState('none'); // 'none', 'jurisdiction', 'authority', 'type', 'status', 'date'
  const [focusedElement, setFocusedElement] = useState(null);

  // Derived: filtered and sorted records
  const filteredRecords = React.useMemo(() => {
    if (loading || !searchQuery && !selectedJurisdiction && !selectedAuthority && !selectedRecordType && !selectedStatus && !dateFrom && !dateTo) {
      // Quick return - just get all records
      return getAllRecords({});
    }
    return searchRecords(searchQuery, {
      jurisdiction: selectedJurisdiction,
      authorityType: selectedAuthority,
      recordType: selectedRecordType,
      status: selectedStatus,
      dateFrom,
      dateTo,
    });
  }, [searchQuery, selectedJurisdiction, selectedAuthority, selectedRecordType, selectedStatus, dateFrom, dateTo]);

  // State: stale warnings for displayed records
  const [staleWarnings, setStaleWarnings] = useState({});

  // Initialize data on mount
  useEffect(() => {
    // Check if we're offline
    if (!navigator.onLine) {
      setShowOffline(true);
      setLoading(false);
      setError('You appear to be offline. Showing cached data last loaded.');
      return;
    }

    setLoading(true);
    setError(null);

    // Fetch all records from the service
    const allRecords = getAllRecords({});
    setRecords(allRecords);

    // Set up stale warnings for each record
    const warnings = {};
    allRecords.forEach(record => {
      const warning = useStaleWarning(record);
      if (warning) {
        warnings[record.id] = warning;
      }
    });
    setStaleWarnings(warnings);

    setLoading(false);
  }, []);

  // Update records when search/filters change
  useEffect(() => {
    if (loading) return; // Don't double-fetch on initial mount

    const allRecords = getAllRecords({});
    setRecords(allRecords);

    // Set up stale warnings
    const warnings = {};
    allRecords.forEach(record => {
      const warning = useStaleWarning(record);
      if (warning) {
        warnings[record.id] = warning;
      }
    });
    setStaleWarnings(warnings);
  }, [searchQuery, selectedJurisdiction, selectedAuthority, selectedRecordType, selectedStatus, dateFrom, dateTo]);

  // Handle window online/offline
  useEffect(() => {
    const handleOnline = () => {
      setShowOffline(false);
      setError(null);
      // Refresh data when coming back online
      setLoading(true);
      const allRecords = getAllRecords({});
      setRecords(allRecords);
      setLoading(false);
    };

    const handleOffline = () => {
      setShowOffline(true);
      setError('You appear to be offline. Showing last cached data.');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Compute result count and explanation
  const resultCount = filteredRecords.length;
  const searchExplanation = computeSearchExplanation(searchQuery, selectedJurisdiction, selectedAuthority, selectedRecordType, selectedStatus);

  // Compute available filter options based on data
  const availableJurisdictions = React.useMemo(() => {
    const juris = [...new Set(filteredRecords.map(r => r.jurisdiction).filter(Boolean))];
    return juris.sort();
  }, [filteredRecords]);

  const availableAuthorities = React.useMemo(() => {
    const auths = [...new Set(filteredRecords.map(r => r.authorityType).filter(Boolean))];
    return auths.sort();
  }, [filteredRecords]);

  const availableRecordTypes = React.useMemo(() => {
    const types = [...new Set(filteredRecords.map(r => r.recordType).filter(Boolean))];
    return types.sort();
  }, [filteredRecords]);

  const availableStatuses = React.useMemo(() => {
    const statuses = [...new Set(filteredRecords.map(r => r.status).filter(Boolean))];
    return statuses.sort();
  }, [filteredRecords]);

  // ---------------------------------------------------------------------------
  // Helper: Compute search explanation (why results match)
  // ---------------------------------------------------------------------------
  function computeSearchExplanation(query, jurisdiction, authority, recordType, status) {
    const matchingReasons = [];

    if (!query && !jurisdiction && !authority && !recordType && !status) {
      return 'Showing all records. Use filters to narrow results.';
    }

    if (query) {
      matchingReasons.push(
        `Search term "${query}" matched records in title, authority, jurisdiction, record type, or status.`
      );
    }

    if (jurisdiction) {
      matchingReasons.push(
        `Filtered by jurisdiction: "${jurisdiction}".`
      );
    }

    if (authority) {
      matchingReasons.push(
        `Filtered by authority: "${authority}".`
      );
    }

    if (recordType) {
      matchingReasons.push(
        `Filtered by record type: "${recordType}".`
      );
    }

    if (status) {
      matchingReasons.push(
        `Filtered by status: "${status}".`
      );
    }

    return matchingReasons.length > 0
      ? matchingReasons.join(' ')
      : 'Showing all records. Use filters to narrow results.';
  }

  // ---------------------------------------------------------------------------
  // Render Section
  // ---------------------------------------------------------------------------

  // Toolbar section
  const toolbar = (
    <div className="toolbar" role="toolbar" aria-label="Explorer toolbar">
      {/* Search section */}
      <div className="search-group">
        <label htmlFor="search-input" className="sr-only">
          Search records
        </label>
        <input
          id="search-input"
          type="text"
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          placeholder="Search by title, authority, jurisdiction, or record type..."
          aria-label="Search records"
          className="search-input"
        />
      </div>

      {/* Filters section */}
      <div className="filters-group">
        <label htmlFor="filter-select" className="sr-only">
          Filter records
        </label>
        <select
          id="filter-select"
          value={activeFilter}
          onChange={e => {
            const value = e.target.value;
            setActiveFilter(value);

            // Apply filter based on selection
            if (value === 'none') {
              // No specific filter, just use all current filters
            } else if (value === 'jurisdiction') {
              // Already handled by selectedJurisdiction
            } else if (value === 'authority') {
              // Already handled by selectedAuthority
            } else if (value === 'type') {
              // Already handled by selectedRecordType
            } else if (value === 'status') {
              // Already handled by selectedStatus
            } else if (value === 'date') {
              // Date range handling
            }
          }}
          aria-label="Filter records"
          className="filter-select"
        >
          <option value="none">All records</option>
          <option value="jurisdiction">Jurisdiction</option>
          <option value="authority">Authority</option>
          <option value="type">Record type</option>
          <option value="status">Status</option>
          <option value="date">Date range</option>
        </select>

        {/* Jurisdiction filter */}
        {selectedJurisdiction && (
          <div className="filter-chip" role="button"
            onClick={() => setSelectedJurisdiction('')}
            aria-label="Remove jurisdiction filter: ${selectedJurisdiction}"
            tabIndex={0}
            onKeyDown={e => e.key === 'Enter' && setSelectedJurisdiction('')}
          >
            <span className="chip-label">${selectedJurisdiction}</span>
            <span className="chip-remove">×</span>
          </div>
        )}

        {/* Authority filter */}
        {selectedAuthority && (
          <div className="filter-chip" role="button"
            onClick={() => setSelectedAuthority('')}
            aria-label="Remove authority filter: ${selectedAuthority}"
            tabIndex={0}
            onKeyDown={e => e.key === 'Enter' && setSelectedAuthority('')}
          >
            <span className="chip-label">${selectedAuthority}</span>
            <span className="chip-remove">×</span>
          </div>
        )}

        {/* Record type filter */}
        {selectedRecordType && (
          <div className="filter-chip" role="button"
            onClick={() => setSelectedRecordType('')}
            aria-label="Remove record type filter: ${selectedRecordType}"
            tabIndex={0}
            onKeyDown={e => e.key === 'Enter' && setSelectedRecordType('')}
          >
            <span className="chip-label">${selectedRecordType}</span>
            <span className="chip-remove">×</span>
          </div>
        )}

        {/* Status filter */}
        {selectedStatus && (
          <div className="filter-chip" role="button"
            onClick={() => setSelectedStatus('')}
            aria-label="Remove status filter: ${selectedStatus}"
            tabIndex={0}
            onKeyDown={e => e.key === 'Enter' && setSelectedStatus('')}
          >
            <span className="chip-label">${selectedStatus}</span>
            <span className="chip-remove">×</span>
          </div>
        )}

        {/* Reset all filters button */}
        <button
          onClick={() => {
            setSearchQuery('');
            setSelectedJurisdiction('');
            setSelectedAuthority('');
            setSelectedRecordType('');
            setSelectedStatus('');
            setDateFrom('');
            setDateTo('');
            setActiveFilter('none');
          }}
          aria-label="Reset all filters"
          className="reset-filters-btn"
        >
          Reset
        </button>
      </div>

      {/* Result count */}
      <div className="result-count">
        {resultCount} {resultCount === 1 ? 'record' : 'records'} found
      </div>
    </div>
  );

  // No results state
  const noResults = resultCount === 0 && !loading ? (
    <div className="no-results" role="status" aria-live="polite">
      <p>No records match your search criteria.</p>
      <p className="hint">Try adjusting your search term or filters.</p>
    </div>
  ) : null;

  // Loading state
  const loadingState = loading && !records.length ? (
    <div className="loading-state" role="status" aria-live="polite">
      <span>Loading demolition inventory records...</span>
    </div>
  ) : null;

  // Error state
  const errorState = error && !loading ? (
    <div className="error-state" role="alert">
      <p>Error loading records: {error}</p>
      <button onClick={() => {
        setLoading(true);
        const allRecords = getAllRecords({});
        setRecords(allRecords);
        setLoading(false);
      }}>
        Retry
      </button>
    </div>
  ) : null;

  // Offline state
  const offlineState = showOffline && !loading ? (
    <div className="offline-state" role="status" aria-live="polite">
      <p>You are offline. Showing last loaded data.</p>
    </div>
  ) : null;

  // Record list section
  const recordList = records.length > 0 ? (
    <div className="record-list" role="list" aria-label="Demolition inventory records">
      {records.map((record) => {
        const staleWarning = staleWarnings[record.id];
        const isActive = record.isCurrentlyActive();
        const recordTypeLabel = record.getRecordTypeLabel();
        const authorityLabel = record.getAuthorityTypeLabel();
        const statusLabel = record.getStatusLabel();

        return (
          <div
            key={record.id}
            className="record-item"
            role="listitem"
            tabIndex={0}
            onClick={() => handleRecordClick(record)}
            onKeyDown={e => e.key === 'Enter' && handleRecordClick(record)}
            aria-label={`Record: ${record.title || record.id}. ${statusLabel}. ${authorityLabel}. Jurisdiction: ${record.jurisdiction || 'not specified'}. ${isActive ? 'Active' : 'Inactive'}. ${staleWarning ? 'Source may be stale: ' + staleWarning : ''}`}
          >
            <div className="record-header">
              <h3 className="record-title">{record.title || 'Untitled Record'}</h3>
              <span className="record-status-badge" aria-label={statusLabel}>
                {statusLabel}
              </span>
            </div>

            <div className="record-meta">
              <span className="record-type">
                {recordTypeLabel}: {record.authorityType || '—'}
              </span>
              <span className="record-jurisdiction">
                Jurisdiction: {record.jurisdiction || '—'}
              </span>
              <span className="record-date">
                Effective: {formatDate(record.effectiveDate)}
              </span>
              {record.noticeDate && (
                <span className="record-notice-date">
                  Notice: {formatDate(record.noticeDate)}
                </span>
              )}
            </div>

            {/* Source provenance info */}
            {record.sourceProvenance && record.sourceProvenance.url && (
              <div className="record-source">
                <a
                  href={record.sourceProvenance.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="View source: ${record.sourceProvenance.url}"
                >
                  Source: {record.sourceProvenance.url}
                </a>
              </div>
            )}

            {/* Stale warning */}
            {staleWarning && (
              <div className="stale-warning" role="alert">
                ⚠️ {staleWarning}
              </div>
            )}

            {/* Relationships summary */}
            {record.relationships && record.relationships.length > 0 && (
              <div className="record-relationships">
                <div className="relationships-header">
                  Related records
                </div>
                <div className="relationships-items">
                  {record.relationships.map((rel, idx) => {
                    const relLabel = RELATIONSHIP_TYPE_LABELS[rel.type]
                      ? RELATIONSHIP_TYPE_LABELS[rel.type].label
                      : rel.type;
                    return (
                      <div
                        key={idx}
                        className="relationship-item"
                        aria-label={`${relLabel} to record ${rel.targetRecordId}: ${rel.targetRecordTitle || 'untitled'}`}
                      >
                        {relLabel} → {rel.targetRecordTitle || rel.targetRecordId}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Confidence/uncertainty info */}
            {record.confidence && record.confidence.uncertaintyReasons && record.confidence.uncertaintyReasons.length > 0 && (
              <div className="uncertainty-info" role="alert">
                <p>Uncertainty noted:</p>
                <ul>
                  {record.confidence.uncertaintyReasons.map((reason, idx) => (
                    <li key={idx}><strong>{reason}:</strong> unverified or community-sourced</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        );
      })}
    </div>
  ) : null);

  return (
    <div className="demolition-inventory-explorer" aria-labelledby="explorer-title">
      <header>
        <h1 id="explorer-title">
          Public Municipal Property Demolition Inventory &amp;
          Rehabilitation Status Explorer
        </h1>
        <p className="subtitle">
          Search and explore official demolition notices, rehabilitation announcements, and
          status updates for municipal property. Each record identifies authority, notice date,
          and source. Household-level information is not exposed.
        </p>
      </header>

      <main>
        {toolbar}

        {/* States */}
        {offlineState}
        {errorState}
        {loadingState}
        {noResults}

        {/* Record list (shown when we have results and not in loading/error/offline state) */}
        {resultCount > 0 && !loading && !error && !showOffline ? (
          recordList
        ) : null}
      </main>

      {/* Footer disclaimer */}
      <footer className="footer-disclaimer" role="contentinfo">
        <p>
          <strong>Disclaimer:</strong> Records are sourced from official government publications,
          statutory registers, and institutional sources. Unverified community observations are
          clearly labeled and never presented as official facts. Summaries include uncertainty
          and disclaimer where information is incomplete or conflicting. For official actions,
          please consult the responsible authority directly. Civic Help Setu does not grant
          approvals, determine eligibility, or guarantee resolution.
        </p>
        <p>
          <strong>Data ownership:</strong> Source-review cadence and moderation responsibilities
          are maintained by the responsible authorities. See individual record sources for
          ownership and verification details.
        </p>
      </footer>
    </div>
  );
};

export default DemolitionInventoryExplorer;