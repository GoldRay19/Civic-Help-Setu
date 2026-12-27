import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { RAW_QUARRY_RECORDS, SNAPSHOT_METADATA } from './catalog.js';
import {
  MISSING_PERIOD_NOTICE,
  buildQuarryIndex,
  exportRecordsToCsv,
  filterGlossary,
  filterQuarryRecords,
  formatPrintableSummary,
  formatSourceCitation,
  preparePublicRecords,
} from './quarryEngine.js';
import { CLOSURE_PHASES, MONITORING_DOMAINS } from './schemas.js';
import {
  clearExplorerPreferences,
  loadExplorerPreferences,
  saveExplorerPreferences,
} from './storage.js';
import './explorer.css';

const TABS = [
  { id: 'register', label: 'Quarry Register' },
  { id: 'detail', label: 'Selected Plan & Monitoring' },
  { id: 'glossary', label: 'Plain-Language Glossary' },
  { id: 'provenance', label: 'Provenance & Maintenance' },
];

const DEFAULT_REFERENCE_DATE = '2026-12-26';

export default function QuarryRehabilitationExplorer({
  initialRecords = RAW_QUARRY_RECORDS,
  referenceDateIso = DEFAULT_REFERENCE_DATE,
  initialViewState = 'ready',
}) {
  const initialPrefs = useMemo(() => loadExplorerPreferences(), []);

  const [viewState, setViewState] = useState(initialViewState);
  const [activeTab, setActiveTab] = useState('register');
  const [query, setQuery] = useState('');
  const [districtFilter, setDistrictFilter] = useState(initialPrefs.preferredDistrict || 'all');
  const [mineralFilter, setMineralFilter] = useState(
    initialPrefs.preferredMineralCategory || 'all'
  );
  const [authorityFilter, setAuthorityFilter] = useState('all');
  const [phaseFilter, setPhaseFilter] = useState('all');
  const [attentionFilter, setAttentionFilter] = useState('all');
  const [sortBy, setSortBy] = useState('lastVerifiedDesc');
  const [glossaryQuery, setGlossaryQuery] = useState('');
  const [liveMessage, setLiveMessage] = useState('');
  const [bookmarkedRefs, setBookmarkedRefs] = useState(
    initialPrefs.bookmarkedPermitRefs || []
  );
  const [preparationNote, setPreparationNote] = useState(initialPrefs.preparationNote || '');
  const [noteRedactionFlags, setNoteRedactionFlags] = useState([]);
  const [copyStatus, setCopyStatus] = useState('');

  const tabRefs = useRef([]);

  const records = useMemo(
    () => preparePublicRecords(initialRecords, { referenceDateIso }),
    [initialRecords, referenceDateIso]
  );

  const index = useMemo(() => buildQuarryIndex(records), [records]);

  const [selectedId, setSelectedId] = useState(() => records[0]?.id || null);

  const filteredRecords = useMemo(
    () =>
      filterQuarryRecords(records, {
        query,
        district: districtFilter,
        mineralCategory: mineralFilter,
        authority: authorityFilter,
        closurePhase: phaseFilter,
        attentionFilter,
        sortBy,
      }),
    [
      records,
      query,
      districtFilter,
      mineralFilter,
      authorityFilter,
      phaseFilter,
      attentionFilter,
      sortBy,
    ]
  );

  const selectedRecord = useMemo(() => {
    const exact = records.find((r) => r.id === selectedId);
    if (exact) return exact;
    return filteredRecords[0] || records[0] || null;
  }, [records, filteredRecords, selectedId]);

  const glossaryEntries = useMemo(() => filterGlossary(glossaryQuery), [glossaryQuery]);

  const aggregateStats = useMemo(() => {
    let totalMilestones = 0;
    let verifiedMilestones = 0;
    let totalMissingPeriods = 0;
    let staleCount = 0;
    let amendedCount = 0;
    let unavailableCount = 0;

    for (const rec of records) {
      totalMilestones += rec.milestoneSummary.counts.total;
      verifiedMilestones += rec.milestoneSummary.counts.verifiedCount;
      totalMissingPeriods += rec.monitoringCoverage.totalMissingCount;
      if (rec.freshness.isStale) staleCount += 1;
      if (rec.planSummary.hasAmendments) amendedCount += 1;
      if (rec.sourceStatus === 'unavailable') unavailableCount += 1;
    }

    return {
      totalSites: records.length,
      totalMilestones,
      verifiedMilestones,
      totalMissingPeriods,
      staleCount,
      amendedCount,
      unavailableCount,
    };
  }, [records]);

  const announce = useCallback((msg) => {
    setLiveMessage(msg);
  }, []);

  useEffect(() => {
    saveExplorerPreferences({
      bookmarkedPermitRefs: bookmarkedRefs,
      preferredDistrict: districtFilter,
      preferredMineralCategory: mineralFilter,
    });
  }, [bookmarkedRefs, districtFilter, mineralFilter]);

  const handleSelectQuarry = (record) => {
    setSelectedId(record.id);
    setActiveTab('detail');
    setCopyStatus('');
    announce(`Opened quarry record ${record.siteName}, permit ${record.permitRef}.`);
  };

  const handleToggleBookmark = (permitRef) => {
    setBookmarkedRefs((prev) => {
      const exists = prev.includes(permitRef);
      const next = exists ? prev.filter((r) => r !== permitRef) : [...prev, permitRef];
      announce(
        exists
          ? `Removed ${permitRef} from saved references.`
          : `Saved ${permitRef} locally on this device.`
      );
      return next;
    });
  };

  const handleResetFilters = () => {
    setQuery('');
    setDistrictFilter('all');
    setMineralFilter('all');
    setAuthorityFilter('all');
    setPhaseFilter('all');
    setAttentionFilter('all');
    setSortBy('lastVerifiedDesc');
    announce('Filters cleared. Showing all quarry records.');
  };

  const handleSaveNote = () => {
    const result = saveExplorerPreferences({ preparationNote });
    setPreparationNote(result.preferences.preparationNote);
    setNoteRedactionFlags(result.redactionFlags);
    announce(
      result.wasRedacted
        ? 'Preparation note saved locally with personal or site-access details redacted.'
        : 'Preparation note saved locally on this device.'
    );
  };

  const handleClearLocalData = () => {
    clearExplorerPreferences();
    setBookmarkedRefs([]);
    setPreparationNote('');
    setNoteRedactionFlags([]);
    setDistrictFilter('all');
    setMineralFilter('all');
    announce('Cleared saved permit bookmarks, filter preferences, and local note.');
  };

  const handleCopyCitation = async () => {
    if (!selectedRecord) return;
    const text = formatSourceCitation(selectedRecord);
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setCopyStatus('Citation copied to clipboard.');
        announce('Source citation copied to clipboard.');
      } else {
        setCopyStatus('Clipboard unavailable here — select and copy the citation text below.');
      }
    } catch {
      setCopyStatus('Could not access clipboard — select and copy the citation text below.');
    }
  };

  const handleDownloadCsv = () => {
    if (typeof document === 'undefined' || typeof URL === 'undefined') return;
    const csv = exportRecordsToCsv(filteredRecords);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.setAttribute('download', 'quarry-rehabilitation-summary.csv');
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    announce(`Exported ${filteredRecords.length} privacy-safe quarry rows as CSV.`);
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const handleRetrySource = () => {
    setViewState('ready');
    announce('Snapshot reloaded successfully.');
  };

  const handleTabKeyDown = (event, currentIndex) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % TABS.length;
    if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + TABS.length) % TABS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex === null) return;

    event.preventDefault();
    const nextTab = TABS[nextIndex];
    setActiveTab(nextTab.id);
    const button = tabRefs.current[nextIndex];
    if (button && typeof button.focus === 'function') {
      button.focus();
    }
  };

  const citationText = selectedRecord ? formatSourceCitation(selectedRecord) : '';
  const printableSummaryText = selectedRecord ? formatPrintableSummary(selectedRecord) : '';

  return (
    <main className="qre-page" aria-labelledby="qre-heading">
      <div className="qre-container">
        <div className="qre-sr-only" aria-live="polite" aria-atomic="true">
          {liveMessage}
        </div>

        <Link to="/learn" className="qre-back-link">
          &larr; Back to Learn &amp; Civic Explorers
        </Link>

        <header className="qre-header">
          <div className="qre-header-main">
            <p className="qre-kicker">Environment &amp; Mining Public Records</p>
            <h1 id="qre-heading">
              Quarry Rehabilitation Plan Milestone &amp; Post-Closure Monitoring Explorer
            </h1>
            <p className="qre-lead">
              Browse published quarry closure plans, amendments, categorized rehabilitation
              milestones, drainage/slope/revegetation monitoring periods, official complaint
              channels, and printable source citations.
            </p>
            <div className="qre-badge-row" aria-label="Snapshot metadata">
              <span className="qre-badge qre-badge-info">{SNAPSHOT_METADATA.snapshotLabel}</span>
              <span className="qre-badge">Snapshot date: {SNAPSHOT_METADATA.generatedAt}</span>
              <span className="qre-badge">Evaluation date: {referenceDateIso}</span>
              <span className="qre-badge">
                Saved locally: {bookmarkedRefs.length} permit{bookmarkedRefs.length === 1 ? '' : 's'}
              </span>
            </div>
          </div>
          <div className="qre-header-actions">
            <button type="button" className="qre-btn" onClick={handleDownloadCsv}>
              Export CSV Summary
            </button>
            <button type="button" className="qre-btn qre-btn-primary" onClick={handlePrint}>
              Print Summary
            </button>
          </div>
        </header>

        <section
          className="qre-banner qre-banner-info"
          role="note"
          aria-label="Data provenance and safety notice"
        >
          <strong>Illustrative demonstration data &amp; operational-safety notice</strong>
          <p>{SNAPSHOT_METADATA.disclaimer}</p>
          <p>
            Operationally sensitive site-access details (gate codes, access keys, explosive storage
            notes, exact internal coordinates) and personal contact details are automatically
            stripped from public-facing views.
          </p>
        </section>

        <div className="qre-toolbar" role="region" aria-label="Data state preview controls">
          <span>
            <strong>View state:</strong>{' '}
            {viewState === 'ready'
              ? 'Snapshot loaded'
              : viewState === 'loading'
                ? 'Loading snapshot'
                : viewState === 'error'
                  ? 'Source retrieval error'
                  : 'Upstream source unavailable'}
          </span>
          <div className="qre-toolbar-group">
            <label htmlFor="qre-state-select" className="qre-sr-only">
              Preview data retrieval state
            </label>
            <select
              id="qre-state-select"
              className="qre-select"
              style={{ width: 'auto' }}
              value={viewState}
              onChange={(e) => {
                setViewState(e.target.value);
                announce(`Switched view state to ${e.target.value}.`);
              }}
            >
              <option value="ready">Normal snapshot</option>
              <option value="loading">Simulate loading state</option>
              <option value="error">Simulate source retrieval error</option>
              <option value="unavailable">Simulate unavailable source</option>
            </select>
          </div>
        </div>

        <div
          className="qre-tablist"
          role="tablist"
          aria-label="Quarry rehabilitation explorer sections"
        >
          {TABS.map((tab, idx) => (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              type="button"
              role="tab"
              id={`qre-tab-${tab.id}`}
              aria-selected={activeTab === tab.id}
              aria-controls={`qre-panel-${tab.id}`}
              tabIndex={activeTab === tab.id ? 0 : -1}
              className="qre-tab"
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {viewState === 'loading' && (
          <section
            className="qre-section"
            aria-busy="true"
            aria-label="Loading quarry rehabilitation records"
          >
            <h2>Loading published closure records…</h2>
            <p className="qre-meta-line">
              Validating source dates, stripping sensitive site-access fields, and checking
              monitoring period boundaries.
            </p>
            <div className="qre-skeleton" aria-hidden="true" />
            <div className="qre-skeleton" aria-hidden="true" />
            <div className="qre-skeleton" aria-hidden="true" />
          </section>
        )}

        {viewState === 'error' && (
          <section
            className="qre-banner qre-banner-danger"
            role="alert"
            aria-labelledby="qre-error-heading"
          >
            <h2 id="qre-error-heading" style={{ marginTop: 0 }}>
              Unable to retrieve quarry closure records
            </h2>
            <p>
              The source feed could not be loaded. This does NOT indicate that any quarry plan is
              invalid or out of compliance.
            </p>
            <ul className="qre-list">
              <li>Retry loading the local snapshot using the button below.</li>
              <li>
                Check the issuing State Mining &amp; Geology Department or District Mineral portal
                directly for the latest approved closure plan copy.
              </li>
              <li>
                If online records remain unreachable, use an official inspection-request or
                information-request channel with the permit reference number.
              </li>
            </ul>
            <div style={{ marginTop: '0.75rem' }}>
              <button type="button" className="qre-btn qre-btn-primary" onClick={handleRetrySource}>
                Retry loading snapshot
              </button>
            </div>
          </section>
        )}

        {viewState === 'unavailable' && (
          <section
            className="qre-banner qre-banner-warn"
            role="status"
            aria-labelledby="qre-unavail-heading"
          >
            <h2 id="qre-unavail-heading" style={{ marginTop: 0 }}>
              Upstream official source temporarily unavailable
            </h2>
            <p>
              One or more official government document portals could not be reached during the last
              verification check. Do not treat cached data as live status; verify directly before
              relying on dates or approvals.
            </p>
            <p>
              Recovery options: retry later, contact the issuing authority’s public records desk
              with the permit reference, or review cached metadata below marked with its last
              verified date.
            </p>
            <div style={{ marginTop: '0.75rem' }}>
              <button type="button" className="qre-btn" onClick={handleRetrySource}>
                Return to cached snapshot
              </button>
            </div>
          </section>
        )}

        {viewState !== 'loading' && viewState !== 'error' && (
          <>
            {/* TAB 1: QUARRY REGISTER */}
            <section
              id="qre-panel-register"
              role="tabpanel"
              aria-labelledby="qre-tab-register"
              hidden={activeTab !== 'register'}
            >
              <div className="qre-summary-grid" aria-label="Register summary statistics">
                <div className="qre-stat-card">
                  <div className="qre-stat-value">{aggregateStats.totalSites}</div>
                  <div className="qre-stat-label">Indexed quarry records</div>
                </div>
                <div className="qre-stat-card">
                  <div className="qre-stat-value">
                    {aggregateStats.verifiedMilestones}/{aggregateStats.totalMilestones}
                  </div>
                  <div className="qre-stat-label">Milestones with verified reports</div>
                </div>
                <div className="qre-stat-card">
                  <div className="qre-stat-value">{aggregateStats.totalMissingPeriods}</div>
                  <div className="qre-stat-label">Missing monitoring periods flagged</div>
                </div>
                <div className="qre-stat-card">
                  <div className="qre-stat-value">{aggregateStats.amendedCount}</div>
                  <div className="qre-stat-label">Amended or extended plans</div>
                </div>
                <div className="qre-stat-card">
                  <div className="qre-stat-value">
                    {aggregateStats.staleCount + aggregateStats.unavailableCount}
                  </div>
                  <div className="qre-stat-label">Stale or unavailable source flags</div>
                </div>
              </div>

              <form
                className="qre-filters"
                aria-label="Filter quarry records"
                onSubmit={(e) => e.preventDefault()}
              >
                <div className="qre-field">
                  <label htmlFor="qre-search">Search permit, site, authority, or district</label>
                  <input
                    id="qre-search"
                    type="search"
                    className="qre-input"
                    placeholder="e.g. DEMO/MQ/A-2019/0412"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </div>

                <div className="qre-field">
                  <label htmlFor="qre-district">District</label>
                  <select
                    id="qre-district"
                    className="qre-select"
                    value={districtFilter}
                    onChange={(e) => setDistrictFilter(e.target.value)}
                  >
                    <option value="all">All districts</option>
                    {index.districts.map((dist) => (
                      <option key={dist} value={dist}>
                        {dist}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="qre-field">
                  <label htmlFor="qre-mineral">Mineral category</label>
                  <select
                    id="qre-mineral"
                    className="qre-select"
                    value={mineralFilter}
                    onChange={(e) => setMineralFilter(e.target.value)}
                  >
                    <option value="all">All mineral categories</option>
                    {index.minerals.map((mineral) => (
                      <option key={mineral} value={mineral}>
                        {mineral}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="qre-field">
                  <label htmlFor="qre-authority">Issuing authority</label>
                  <select
                    id="qre-authority"
                    className="qre-select"
                    value={authorityFilter}
                    onChange={(e) => setAuthorityFilter(e.target.value)}
                  >
                    <option value="all">All authorities</option>
                    {index.authorities.map((auth) => (
                      <option key={auth} value={auth}>
                        {auth}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="qre-field">
                  <label htmlFor="qre-phase">Closure stage</label>
                  <select
                    id="qre-phase"
                    className="qre-select"
                    value={phaseFilter}
                    onChange={(e) => setPhaseFilter(e.target.value)}
                  >
                    <option value="all">All stages</option>
                    {Object.entries(CLOSURE_PHASES).map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="qre-field">
                  <label htmlFor="qre-attention">Data attention flag</label>
                  <select
                    id="qre-attention"
                    className="qre-select"
                    value={attentionFilter}
                    onChange={(e) => setAttentionFilter(e.target.value)}
                  >
                    <option value="all">All records</option>
                    <option value="missing_monitoring">Has missing monitoring periods</option>
                    <option value="amended">Amended or extended plans</option>
                    <option value="stale_or_conflict">Stale or conflicting dates</option>
                    <option value="unavailable">Source unavailable</option>
                  </select>
                </div>

                <div className="qre-field">
                  <label htmlFor="qre-sort">Sort by</label>
                  <select
                    id="qre-sort"
                    className="qre-select"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                  >
                    <option value="lastVerifiedDesc">Most recently verified</option>
                    <option value="siteNameAsc">Site name (A–Z)</option>
                    <option value="permitRefAsc">Permit reference (A–Z)</option>
                    <option value="missingPeriodsDesc">Most missing monitoring periods</option>
                  </select>
                </div>

                <div className="qre-field" style={{ display: 'flex', alignItems: 'flex-end' }}>
                  <button
                    type="button"
                    className="qre-btn"
                    style={{ width: '100%' }}
                    onClick={handleResetFilters}
                  >
                    Clear filters
                  </button>
                </div>
              </form>

              <p className="qre-meta-line" style={{ marginBottom: '0.75rem' }}>
                Showing <strong>{filteredRecords.length}</strong> of{' '}
                <strong>{records.length}</strong> indexed quarry records.
              </p>

              {filteredRecords.length === 0 ? (
                <div className="qre-empty-state" role="status">
                  <h2 style={{ marginTop: 0 }}>No quarry records match your filters</h2>
                  <p className="qre-meta-line">
                    Try clearing one or more filters (district, mineral category, authority, or
                    search text). Absence of a listing in this sample does not mean no permit
                    exists.
                  </p>
                  <button type="button" className="qre-btn" onClick={handleResetFilters}>
                    Reset all filters
                  </button>
                </div>
              ) : (
                <div className="qre-card-grid">
                  {filteredRecords.map((rec) => {
                    const isSelected = selectedRecord?.id === rec.id;
                    const isBookmarked = bookmarkedRefs.includes(rec.permitRef);
                    return (
                      <article
                        key={rec.id}
                        className={`qre-card ${isSelected ? 'qre-card-selected' : ''}`}
                        aria-labelledby={`qre-card-title-${rec.id}`}
                      >
                        <div>
                          <h3 id={`qre-card-title-${rec.id}`}>{rec.siteName}</h3>
                          <p className="qre-meta-line">
                            <strong>Permit:</strong> {rec.permitRef}
                          </p>
                          <p className="qre-meta-line">
                            <strong>Authority:</strong> {rec.authority}
                          </p>
                          <p className="qre-meta-line">
                            <strong>District:</strong> {rec.district} &middot;{' '}
                            <strong>Mineral:</strong> {rec.mineralCategory}
                          </p>
                          <p className="qre-meta-line">
                            <strong>Period:</strong> {rec.reportingPeriod} &middot;{' '}
                            <strong>Last verified:</strong> {rec.lastVerifiedDate}
                          </p>
                        </div>

                        <div className="qre-badge-row">
                          <span className="qre-badge qre-badge-info">
                            {CLOSURE_PHASES[rec.closurePhase] || rec.closurePhase}
                          </span>
                          {rec.isPhasedClosure && (
                            <span className="qre-badge">Phased ({rec.phases?.length || 0})</span>
                          )}
                          {rec.agencyCount > 1 && (
                            <span className="qre-badge">{rec.agencyCount} agencies</span>
                          )}
                          {rec.planSummary.hasAmendments && (
                            <span className="qre-badge qre-badge-warn">Amended / extended</span>
                          )}
                          {rec.freshness.isStale && (
                            <span className="qre-badge qre-badge-alert">Stale data</span>
                          )}
                          {rec.hasConflictingDates && (
                            <span className="qre-badge qre-badge-alert">Conflicting dates</span>
                          )}
                          {rec.sourceStatus === 'unavailable' && (
                            <span className="qre-badge qre-badge-warn">Source unavailable</span>
                          )}
                          {rec.monitoringCoverage.totalMissingCount > 0 ? (
                            <span className="qre-badge qre-badge-warn">
                              {rec.monitoringCoverage.totalMissingCount} missing monitoring period
                              {rec.monitoringCoverage.totalMissingCount === 1 ? '' : 's'}
                            </span>
                          ) : (
                            <span className="qre-badge qre-badge-ok">All window reports posted</span>
                          )}
                        </div>

                        <p style={{ margin: '0.2rem 0 0', fontSize: '0.88rem' }}>{rec.summaryNote}</p>

                        <p className="qre-meta-line">
                          <strong>Milestones:</strong> {rec.milestoneSummary.counts.verifiedCount}{' '}
                          verified report{rec.milestoneSummary.counts.verifiedCount === 1 ? '' : 's'}{' '}
                          published &middot; {rec.milestoneSummary.counts.plannedOnlyCount} planned
                          only
                        </p>

                        <div className="qre-card-actions">
                          <button
                            type="button"
                            className="qre-btn qre-btn-primary"
                            onClick={() => handleSelectQuarry(rec)}
                          >
                            View plan &amp; monitoring
                          </button>
                          <button
                            type="button"
                            className="qre-btn"
                            aria-pressed={isBookmarked}
                            onClick={() => handleToggleBookmark(rec.permitRef)}
                          >
                            {isBookmarked ? 'Saved' : 'Save ref'}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* TAB 2: SELECTED QUARRY DETAIL */}
            <section
              id="qre-panel-detail"
              role="tabpanel"
              aria-labelledby="qre-tab-detail"
              hidden={activeTab !== 'detail'}
            >
              {!selectedRecord ? (
                <div className="qre-empty-state">
                  <h2>No quarry selected</h2>
                  <p>Select a quarry record from the Quarry Register tab to inspect details.</p>
                </div>
              ) : (
                <>
                  <div className="qre-section">
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        justifyContent: 'space-between',
                        gap: '0.75rem',
                        alignItems: 'flex-start',
                      }}
                    >
                      <div>
                        <h2 style={{ marginBottom: '0.25rem' }}>{selectedRecord.siteName}</h2>
                        <p className="qre-meta-line">
                          Permit Reference: <strong>{selectedRecord.permitRef}</strong> &middot;
                          District: <strong>{selectedRecord.district}</strong> &middot; Mineral:{' '}
                          <strong>{selectedRecord.mineralCategory}</strong>
                        </p>
                      </div>
                      <div className="qre-no-print" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <label htmlFor="qre-quick-switch" className="qre-sr-only">
                          Switch selected quarry record
                        </label>
                        <select
                          id="qre-quick-switch"
                          className="qre-select"
                          style={{ width: 'auto' }}
                          value={selectedRecord.id}
                          onChange={(e) => {
                            setSelectedId(e.target.value);
                            setCopyStatus('');
                          }}
                        >
                          {records.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.permitRef} — {r.district}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {selectedRecord.freshness.isStale && (
                      <div className="qre-banner qre-banner-warn" role="status" style={{ marginTop: '0.85rem' }}>
                        <strong>Stale-data warning:</strong>
                        <p>{selectedRecord.freshness.reason}</p>
                      </div>
                    )}

                    {selectedRecord.hasConflictingDates && (
                      <div className="qre-banner qre-banner-danger" role="status" style={{ marginTop: '0.75rem' }}>
                        <strong>Conflicting dates detected:</strong>
                        <p>{selectedRecord.conflictSummary}</p>
                      </div>
                    )}

                    {selectedRecord.sourceStatus === 'unavailable' && (
                      <div className="qre-banner qre-banner-warn" role="status" style={{ marginTop: '0.75rem' }}>
                        <strong>Source temporarily unavailable:</strong>
                        <p>{selectedRecord.sourceUnavailableReason}</p>
                      </div>
                    )}

                    <dl className="qre-dl">
                      <div>
                        <dt>Jurisdiction</dt>
                        <dd>{selectedRecord.jurisdictionLabel}</dd>
                      </div>
                      <div>
                        <dt>Issuing Authority</dt>
                        <dd>{selectedRecord.authority}</dd>
                      </div>
                      <div>
                        <dt>Reporting Period</dt>
                        <dd>{selectedRecord.reportingPeriod}</dd>
                      </div>
                      <div>
                        <dt>Publication Date</dt>
                        <dd>{selectedRecord.publicationDate}</dd>
                      </div>
                      <div>
                        <dt>Effective Date</dt>
                        <dd>{selectedRecord.effectiveDate}</dd>
                      </div>
                      <div>
                        <dt>Last Verified Date</dt>
                        <dd>
                          {selectedRecord.lastVerifiedDate} ({selectedRecord.freshness.status})
                        </dd>
                      </div>
                      <div>
                        <dt>Official Source URL</dt>
                        <dd>
                          {selectedRecord.officialSourceUrl ? (
                            <a
                              href={selectedRecord.officialSourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="qre-link"
                            >
                              {selectedRecord.officialSourceUrl}
                            </a>
                          ) : (
                            'Unavailable'
                          )}
                        </dd>
                      </div>
                      <div>
                        <dt>Jurisdiction Framework Note</dt>
                        <dd>{selectedRecord.jurisdictionProfile.closureFrameworkNote}</dd>
                      </div>
                    </dl>
                  </div>

                  {/* Phased Closure & Multi-Agency Responsibilities */}
                  <div className="qre-section">
                    <h3>Closure Phases &amp; Responsible Agencies</h3>
                    <div className="qre-split-grid">
                      <div className="qre-subbox">
                        <h4 style={{ marginTop: 0 }}>Phased Closure Schedule</h4>
                        <ul className="qre-list">
                          {(selectedRecord.phases || []).map((phase) => (
                            <li key={phase.phaseId}>
                              <strong>{phase.label}</strong> ({phase.plannedWindow}) —{' '}
                              <span>{phase.status.replaceAll('_', ' ')}</span>
                              <div className="qre-meta-line">{phase.note}</div>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div className="qre-subbox">
                        <h4 style={{ marginTop: 0 }}>
                          Responsible Agencies ({selectedRecord.responsibleAgencies?.length || 0})
                        </h4>
                        <ul className="qre-list">
                          {(selectedRecord.responsibleAgencies || []).map((ag) => (
                            <li key={ag.agency}>
                              <strong>{ag.agency}</strong> — {ag.role}
                              <div className="qre-meta-line">Scope: {ag.jurisdictionScope}</div>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>

                  {/* Categorized Milestones — Planned vs Verified Separation */}
                  <div className="qre-section">
                    <h3>Categorized Restoration Milestones: Planned vs. Verified Completion</h3>
                    <p className="qre-meta-line">
                      Planned target dates from closure plans and verified completion reports are
                      intentionally separated. A passed target date does NOT prove non-compliance.
                    </p>
                    <div className="qre-table-scroll" tabIndex={0} aria-label="Restoration milestones table">
                      <table className="qre-table">
                        <thead>
                          <tr>
                            <th scope="col">Category &amp; Commitment</th>
                            <th scope="col">Planned Completion Date</th>
                            <th scope="col">Verified Completion Report</th>
                            <th scope="col">Neutral Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedRecord.milestoneSummary.items.map((ms) => (
                            <tr key={ms.id}>
                              <td>
                                <div className="qre-badge" style={{ marginBottom: '0.25rem' }}>
                                  {ms.categoryLabel}
                                </div>
                                <div>
                                  <strong>{ms.title}</strong>
                                </div>
                                <div className="qre-meta-line">{ms.commitmentText}</div>
                                <div className="qre-meta-line">Agency: {ms.responsibleAgency}</div>
                              </td>
                              <td>
                                <div className="qre-subbox qre-subbox-planned">
                                  <strong>{ms.plannedCompletionDate || 'Not listed'}</strong>
                                  <div className="qre-meta-line">Scheduled plan target</div>
                                </div>
                              </td>
                              <td>
                                {ms.hasVerifiedReport ? (
                                  <div className="qre-subbox qre-subbox-verified">
                                    <strong>{ms.verifiedCompletionReport.reportRef}</strong>
                                    <div className="qre-meta-line">
                                      Report date: {ms.verifiedCompletionReport.reportDate}
                                    </div>
                                    <div className="qre-meta-line">
                                      {ms.verifiedCompletionReport.verifiedBy}
                                    </div>
                                    <div className="qre-meta-line">
                                      {ms.verifiedCompletionReport.summary}
                                    </div>
                                    {ms.verifiedCompletionReport.documentUrl && (
                                      <a
                                        href={ms.verifiedCompletionReport.documentUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="qre-link"
                                      >
                                        Open report link
                                      </a>
                                    )}
                                  </div>
                                ) : (
                                  <span className="qre-meta-line">
                                    No verified completion report published yet
                                  </span>
                                )}
                              </td>
                              <td>
                                <span
                                  className={`qre-badge ${
                                    ms.hasVerifiedReport
                                      ? 'qre-badge-ok'
                                      : ms.plannedDatePassed
                                        ? 'qre-badge-warn'
                                        : 'qre-badge-info'
                                  }`}
                                >
                                  {ms.neutralStatusLabel}
                                </span>
                                {ms.neutralStatusNote && (
                                  <p className="qre-meta-line" style={{ marginTop: '0.3rem' }}>
                                    {ms.neutralStatusNote}
                                  </p>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Post-Closure Monitoring Reports */}
                  <div className="qre-section">
                    <h3>
                      Post-Closure Monitoring Reports ({selectedRecord.monitoringCoverage.cadence})
                    </h3>
                    <p className="qre-meta-line">
                      Expected window:{' '}
                      <strong>
                        {selectedRecord.monitoring?.windowStart} to{' '}
                        {selectedRecord.monitoring?.windowEnd}
                      </strong>{' '}
                      &middot; Published slots:{' '}
                      <strong>
                        {selectedRecord.monitoringCoverage.totalPublishedSlots}/
                        {selectedRecord.monitoringCoverage.totalExpectedSlots}
                      </strong>{' '}
                      &middot; Missing periods:{' '}
                      <strong>{selectedRecord.monitoringCoverage.totalMissingCount}</strong>
                    </p>

                    {selectedRecord.monitoringCoverage.totalMissingCount > 0 && (
                      <div className="qre-banner qre-banner-warn" role="note" style={{ marginTop: '0.6rem' }}>
                        <strong>Missing monitoring periods flagged (neutral notice)</strong>
                        <p>{MISSING_PERIOD_NOTICE}</p>
                      </div>
                    )}

                    <div className="qre-split-grid" style={{ marginTop: '0.75rem' }}>
                      {Object.keys(MONITORING_DOMAINS).map((domainKey) => {
                        const group = selectedRecord.monitoringCoverage.byDomain[domainKey];
                        return (
                          <div key={domainKey} className="qre-subbox">
                            <h4 style={{ marginTop: 0 }}>{group.label}</h4>
                            <p className="qre-meta-line">
                              Published: {group.publishedCount}/{group.expectedCount}
                            </p>
                            {group.missingPeriods.length > 0 && (
                              <div className="qre-badge-row" style={{ marginBottom: '0.5rem' }}>
                                {group.missingPeriods.map((period) => (
                                  <span key={period} className="qre-badge qre-badge-warn">
                                    Missing: {period} (no conclusion)
                                  </span>
                                ))}
                              </div>
                            )}
                            {group.reports.length === 0 ? (
                              <p className="qre-meta-line">
                                No published reports linked for this category in the current
                                snapshot.
                              </p>
                            ) : (
                              <ul className="qre-list">
                                {group.reports.map((rep) => (
                                  <li key={rep.id}>
                                    <strong>{rep.reportingPeriod}</strong> (Source date:{' '}
                                    {rep.sourceDate})
                                    <div className="qre-meta-line">{rep.summary}</div>
                                    <div className="qre-meta-line">By: {rep.submittedBy}</div>
                                    {rep.documentUrl && (
                                      <a
                                        href={rep.documentUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="qre-link"
                                      >
                                        View source report
                                      </a>
                                    )}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Approved Closure Plan Documents & Change History */}
                  <div className="qre-section">
                    <h3>Approved Closure Plans, Amendments &amp; Revision History</h3>
                    <div className="qre-table-scroll" tabIndex={0} aria-label="Closure plan documents table">
                      <table className="qre-table">
                        <thead>
                          <tr>
                            <th scope="col">Version</th>
                            <th scope="col">Document Title</th>
                            <th scope="col">Status</th>
                            <th scope="col">Published / Effective</th>
                            <th scope="col">Source Link</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedRecord.planSummary.allDocuments.map((doc) => (
                            <tr key={doc.id}>
                              <td>
                                <strong>{doc.version}</strong>
                              </td>
                              <td>
                                <strong>{doc.title}</strong>
                                <div className="qre-meta-line">{doc.summary}</div>
                              </td>
                              <td>
                                <span
                                  className={`qre-badge ${
                                    doc.status === 'superseded'
                                      ? 'qre-badge-warn'
                                      : doc.status === 'unavailable'
                                        ? 'qre-badge-alert'
                                        : 'qre-badge-ok'
                                  }`}
                                >
                                  {doc.statusLabel}
                                </span>
                                {doc.supersededBy && (
                                  <div className="qre-meta-line">Replaced by newer revision</div>
                                )}
                              </td>
                              <td>
                                <div>Pub: {doc.publicationDate}</div>
                                <div className="qre-meta-line">Eff: {doc.effectiveDate}</div>
                              </td>
                              <td>
                                {doc.safeUrl ? (
                                  <a
                                    href={doc.safeUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="qre-link"
                                  >
                                    Original document
                                  </a>
                                ) : (
                                  <span className="qre-meta-line">Unavailable</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <h4 style={{ marginTop: '1rem' }}>Change History</h4>
                    {selectedRecord.planSummary.revisionHistory.length === 0 ? (
                      <p className="qre-meta-line">
                        No plan revisions or extensions recorded for this permit in the current
                        snapshot.
                      </p>
                    ) : (
                      <ul className="qre-list">
                        {selectedRecord.planSummary.revisionHistory.map((rev) => (
                          <li key={rev.id}>
                            <strong>
                              {rev.date}: {rev.fromVersion} &rarr; {rev.toVersion} ({rev.changeType})
                            </strong>
                            <div className="qre-meta-line">{rev.reason}</div>
                            <ul>
                              {(rev.changes || []).map((chg, idx) => (
                                <li key={`${rev.id}-${idx}`}>
                                  <strong>{chg.field}:</strong>{' '}
                                  <span>{chg.previousValue}</span> &rarr;{' '}
                                  <span>{chg.newValue}</span>
                                </li>
                              ))}
                            </ul>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {/* Official Complaint & Inspection Request Channels */}
                  <div className="qre-section">
                    <h3>Official Complaint &amp; Inspection Request Channels</h3>
                    <p className="qre-meta-line">
                      Template entries below show where verified authority grievance portals belong.
                      No unverified phone numbers or email addresses are invented here.
                    </p>
                    <ul className="qre-list">
                      {(selectedRecord.complaintChannels || []).map((ch) => (
                        <li key={ch.channelName}>
                          <strong>{ch.channelName}</strong> ({ch.channelType}) — {ch.agency}
                          <div className="qre-meta-line">{ch.referenceNote}</div>
                          {ch.url && (
                            <a
                              href={ch.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="qre-link"
                            >
                              {ch.url}
                            </a>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Printable Summary, Citations & Private Local Preparation Note */}
                  <div className="qre-section">
                    <h3>Printable Summary &amp; Source Citation</h3>
                    <div
                      className="qre-no-print"
                      style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}
                    >
                      <button
                        type="button"
                        className="qre-btn qre-btn-primary"
                        onClick={handleCopyCitation}
                      >
                        Copy citation
                      </button>
                      <button type="button" className="qre-btn" onClick={handlePrint}>
                        Print project summary
                      </button>
                    </div>
                    {copyStatus && (
                      <p className="qre-meta-line" role="status" style={{ marginTop: '0.45rem' }}>
                        {copyStatus}
                      </p>
                    )}

                    <h4 style={{ marginBottom: '0.2rem' }}>Source Citation</h4>
                    <pre className="qre-pre">{citationText}</pre>

                    <details style={{ marginTop: '0.85rem' }}>
                      <summary style={{ cursor: 'pointer', fontWeight: 600 }}>
                        View full printable text summary
                      </summary>
                      <pre className="qre-pre">{printableSummaryText}</pre>
                    </details>

                    <div className="qre-no-print" style={{ marginTop: '1rem' }}>
                      <label htmlFor="qre-prep-note" style={{ display: 'block', fontWeight: 600 }}>
                        Local inspection-request preparation note (stored only in your browser)
                      </label>
                      <p className="qre-meta-line" style={{ marginTop: '0.15rem' }}>
                        Emails, phone numbers, ID numbers, exact GPS coordinates, and site-access
                        codes are automatically redacted before saving.
                      </p>
                      <textarea
                        id="qre-prep-note"
                        className="qre-textarea"
                        placeholder="Draft questions to ask the issuing authority (e.g., request 2026-Q2 drainage report)."
                        value={preparationNote}
                        onChange={(e) => setPreparationNote(e.target.value)}
                      />
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.5rem' }}>
                        <button type="button" className="qre-btn" onClick={handleSaveNote}>
                          Save redacted note locally
                        </button>
                        <button type="button" className="qre-btn" onClick={handleClearLocalData}>
                          Clear saved local data
                        </button>
                      </div>
                      {noteRedactionFlags.length > 0 && (
                        <p className="qre-meta-line" role="status" style={{ marginTop: '0.4rem' }}>
                          Automatically redacted categories: {noteRedactionFlags.join(', ')}.
                        </p>
                      )}
                    </div>
                  </div>
                </>
              )}
            </section>

            {/* TAB 3: GLOSSARY */}
            <section
              id="qre-panel-glossary"
              role="tabpanel"
              aria-labelledby="qre-tab-glossary"
              hidden={activeTab !== 'glossary'}
            >
              <div className="qre-section">
                <h2>Plain-Language Rehabilitation Terminology</h2>
                <p className="qre-meta-line">
                  Clear explanations of common quarry closure, drainage, slope stability, and
                  post-closure monitoring terms.
                </p>
                <div className="qre-field" style={{ maxWidth: '28rem', marginTop: '0.75rem' }}>
                  <label htmlFor="qre-glossary-search">Filter terminology</label>
                  <input
                    id="qre-glossary-search"
                    type="search"
                    className="qre-input"
                    placeholder="e.g. garland drain, overburden, missing"
                    value={glossaryQuery}
                    onChange={(e) => setGlossaryQuery(e.target.value)}
                  />
                </div>

                {glossaryEntries.length === 0 ? (
                  <p className="qre-meta-line" style={{ marginTop: '1rem' }}>
                    No glossary entries matched “{glossaryQuery}”.
                  </p>
                ) : (
                  <div className="qre-card-grid" style={{ marginTop: '1rem' }}>
                    {glossaryEntries.map((entry) => (
                      <article key={entry.term} className="qre-subbox">
                        <h3 style={{ marginTop: 0 }}>{entry.term}</h3>
                        <p style={{ margin: '0 0 0.45rem' }}>{entry.plainDefinition}</p>
                        <p className="qre-meta-line" style={{ margin: 0 }}>
                          <strong>Why it matters:</strong> {entry.whyItMatters}
                        </p>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* TAB 4: PROVENANCE & MAINTENANCE */}
            <section
              id="qre-panel-provenance"
              role="tabpanel"
              aria-labelledby="qre-tab-provenance"
              hidden={activeTab !== 'provenance'}
            >
              <div className="qre-section">
                <h2>Data Provenance, Editorial Review &amp; Maintenance</h2>
                <dl className="qre-dl">
                  <div>
                    <dt>Snapshot ID</dt>
                    <dd>{SNAPSHOT_METADATA.snapshotId}</dd>
                  </div>
                  <div>
                    <dt>Editorial Owner</dt>
                    <dd>{SNAPSHOT_METADATA.editorialOwner}</dd>
                  </div>
                  <div>
                    <dt>Default Stale Threshold</dt>
                    <dd>{SNAPSHOT_METADATA.defaultStaleThresholdDays} calendar days</dd>
                  </div>
                  <div>
                    <dt>Documentation</dt>
                    <dd>docs/quarry-rehabilitation-explorer.md</dd>
                  </div>
                </dl>

                <h3 style={{ marginTop: '1rem' }}>Editorial Checklist Before Publishing Live Records</h3>
                <ul className="qre-list">
                  <li>
                    Attach verified official authority source URLs (<code>https://</code> only) for
                    every closure plan, amendment, extension order, and monitoring report.
                  </li>
                  <li>
                    Record explicit <strong>publication date</strong>, <strong>effective date</strong>,{' '}
                    <strong>last-verified date</strong>, and <strong>reporting period</strong>.
                  </li>
                  <li>
                    Keep superseded plan versions intact and log field-level changes in{' '}
                    <code>revisionHistory</code> rather than overwriting prior targets.
                  </li>
                  <li>
                    Never infer non-compliance from a missing monitoring report or passed target
                    date; document only what the authoritative source publishes.
                  </li>
                  <li>
                    Confirm operationally sensitive site-access details (gate PINs, explosive
                    storage locations, exact internal coordinates, security rosters) and personal
                    identifiers are removed before committing records.
                  </li>
                </ul>
              </div>
            </section>
          </>
        )}
      </div>
    </main>
  );
}
