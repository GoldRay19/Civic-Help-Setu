import { useMemo, useRef, useState } from 'react';
import {
  DEFAULT_REFERENCE_DATE,
  INITIAL_LANDING_CENTRES,
} from './catalog.js';
import {
  applyStewardUpdate,
  assessRecordFreshness,
  buildPlainTextSheet,
  computeCentreSummary,
  createIssueReportDraft,
  detectStatusConflicts,
  exportCentresToCsv,
  filterLandingCentres,
  parseCentreCatalog,
  resolveColdChainDisplay,
  routeIssueReport,
} from './directoryEngine.js';
import {
  CATEGORY_TERM_KEYS,
  DEFAULT_STALE_AFTER_DAYS,
  FACILITY_CATEGORIES,
  FACILITY_CATEGORY_ORDER,
  FACILITY_STATUS,
  ISSUE_CATEGORIES,
  STATUS_TERM_KEYS,
  STEWARD_ROLES,
  SUPPORTED_LANGUAGES,
  getLocalizedTerms,
} from './schema.js';
import {
  loadDirectoryState,
  resetDirectoryState,
  saveDirectoryState,
} from './storage.js';
import './directory.css';

const TABS = [
  { id: 'directory', label: 'Facility Directory' },
  { id: 'report', label: 'Report Issue' },
  { id: 'steward', label: 'Steward Verify & History' },
  { id: 'sheet', label: 'Low-Bandwidth & Print Sheet' },
];

const ISSUE_CATEGORY_OPTIONS = [
  { value: ISSUE_CATEGORIES.BROKEN_ICE_MACHINE, label: 'Broken ice machine / plant' },
  { value: ISSUE_CATEGORIES.UNSAFE_AUCTION_FLOOR, label: 'Unsafe auction floor / slip hazard' },
  { value: ISSUE_CATEGORIES.SANITATION_FAILURE, label: 'Sanitation / toilet / drainage failure' },
  { value: ISSUE_CATEGORIES.DRINKING_WATER_ISSUE, label: 'Safe drinking water problem' },
  { value: ISSUE_CATEGORIES.COLD_STORAGE_FAULT, label: 'Cold storage / temperature fault' },
  { value: ISSUE_CATEGORIES.ACCESSIBILITY_BARRIER, label: 'Worker accessibility / lighting barrier' },
  { value: ISSUE_CATEGORIES.OTHER_FACILITY_ISSUE, label: 'Other facility issue' },
];

function statusBadgeClass(status) {
  switch (status) {
    case FACILITY_STATUS.OPEN:
      return 'flcd-badge flcd-badge-open';
    case FACILITY_STATUS.LIMITED:
      return 'flcd-badge flcd-badge-limited';
    case FACILITY_STATUS.CLOSED:
      return 'flcd-badge flcd-badge-closed';
    case FACILITY_STATUS.MAINTENANCE:
      return 'flcd-badge flcd-badge-maintenance';
    case FACILITY_STATUS.UNVERIFIED:
      return 'flcd-badge flcd-badge-unverified';
    default:
      return 'flcd-badge flcd-badge-unknown';
  }
}

function getInitialState() {
  const baseline = parseCentreCatalog(INITIAL_LANDING_CENTRES).valid;
  const saved = loadDirectoryState();
  if (saved?.centres?.length) {
    const parsedSaved = parseCentreCatalog(saved.centres).valid;
    if (parsedSaved.length > 0) {
      return { centres: parsedSaved, issueReports: saved.issueReports || [] };
    }
  }
  return { centres: baseline, issueReports: [] };
}

export default function FisheriesLandingCentreDirectory({
  referenceDate = DEFAULT_REFERENCE_DATE,
  initialSourceMode = 'normal',
}) {
  const [initial] = useState(getInitialState);
  const [centres, setCentres] = useState(initial.centres);
  const [issueReports, setIssueReports] = useState(initial.issueReports);

  const [activeTab, setActiveTab] = useState('directory');
  const [lang, setLang] = useState('en');
  const [lowBandwidth, setLowBandwidth] = useState(false);
  const [showPrivateVendors, setShowPrivateVendors] = useState(false);
  const [sourceMode, setSourceMode] = useState(initialSourceMode);
  const [statusMessage, setStatusMessage] = useState('');

  // Filters
  const [query, setQuery] = useState('');
  const [stateFilter, setStateFilter] = useState('all');
  const [districtFilter, setDistrictFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [onlyDrinkingWaterSafe, setOnlyDrinkingWaterSafe] = useState(false);
  const [onlyStepFree, setOnlyStepFree] = useState(false);
  const [onlyVerifiedColdChain, setOnlyVerifiedColdChain] = useState(false);
  const [includeSuperseded, setIncludeSuperseded] = useState(false);
  const [onlyStaleOrConflicting, setOnlyStaleOrConflicting] = useState(false);

  // Selected centre for detail / sheet / issue / steward workflows
  const [selectedCentreId, setSelectedCentreId] = useState(
    initial.centres[0]?.id || ''
  );

  // Issue report state
  const [issueCategory, setIssueCategory] = useState(ISSUE_CATEGORIES.BROKEN_ICE_MACHINE);
  const [issueDescription, setIssueDescription] = useState('');
  const [issueFeedback, setIssueFeedback] = useState(null);

  // Steward verification / correction state
  const [actorRole, setActorRole] = useState(STEWARD_ROLES.VIEWER);
  const [stewardCategory, setStewardCategory] = useState(FACILITY_CATEGORIES.ICE_PLANT);
  const [stewardStatus, setStewardStatus] = useState(FACILITY_STATUS.OPEN);
  const [stewardDetails, setStewardDetails] = useState('');
  const [stewardSourceUrl, setStewardSourceUrl] = useState('');
  const [stewardReason, setStewardReason] = useState('');
  const [stewardFeedback, setStewardFeedback] = useState(null);

  const tabRefs = useRef([]);
  const terms = getLocalizedTerms(lang);

  const stateOptions = useMemo(
    () => Array.from(new Set(centres.map((c) => c.state))).sort(),
    [centres]
  );

  const districtOptions = useMemo(() => {
    const scoped =
      stateFilter === 'all' ? centres : centres.filter((c) => c.state === stateFilter);
    return Array.from(new Set(scoped.map((c) => c.district))).sort();
  }, [centres, stateFilter]);

  const filteredCentres = useMemo(() => {
    if (sourceMode === 'empty') return [];
    return filterLandingCentres(
      centres,
      {
        query,
        state: stateFilter,
        district: districtFilter,
        category: categoryFilter,
        status: statusFilter,
        onlyDrinkingWaterSafe,
        onlyStepFree,
        onlyVerifiedColdChain,
        includeSuperseded,
        onlyStaleOrConflicting,
      },
      referenceDate
    );
  }, [
    centres,
    sourceMode,
    query,
    stateFilter,
    districtFilter,
    categoryFilter,
    statusFilter,
    onlyDrinkingWaterSafe,
    onlyStepFree,
    onlyVerifiedColdChain,
    includeSuperseded,
    onlyStaleOrConflicting,
    referenceDate,
  ]);

  const selectedCentre = useMemo(
    () => centres.find((c) => c.id === selectedCentreId) || centres[0] || null,
    [centres, selectedCentreId]
  );

  const summaryStats = useMemo(() => {
    const active = centres.filter((c) => !c.supersededBy);
    let staleCount = 0;
    let conflictCount = 0;
    let unavailableCount = 0;
    for (const c of active) {
      if (assessRecordFreshness(c.lastVerifiedAt, referenceDate).isStale) staleCount += 1;
      if (detectStatusConflicts(c).length > 0) conflictCount += 1;
      if (c.sourceUnavailable) unavailableCount += 1;
    }
    return { activeCount: active.length, staleCount, conflictCount, unavailableCount };
  }, [centres, referenceDate]);

  const liveRoutingPreview = useMemo(
    () => routeIssueReport(selectedCentre, issueCategory),
    [selectedCentre, issueCategory]
  );

  const plainTextSheet = useMemo(
    () =>
      selectedCentre
        ? buildPlainTextSheet(selectedCentre, { lang, referenceDate })
        : 'No landing centre selected.',
    [selectedCentre, lang, referenceDate]
  );

  function announce(msg) {
    setStatusMessage(msg);
  }

  function handleTabKeyDown(event, idx) {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      const next = (idx + 1) % TABS.length;
      setActiveTab(TABS[next].id);
      tabRefs.current[next]?.focus();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      const prev = (idx - 1 + TABS.length) % TABS.length;
      setActiveTab(TABS[prev].id);
      tabRefs.current[prev]?.focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      setActiveTab(TABS[0].id);
      tabRefs.current[0]?.focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      const last = TABS.length - 1;
      setActiveTab(TABS[last].id);
      tabRefs.current[last]?.focus();
    }
  }

  function handleClearFilters() {
    setQuery('');
    setStateFilter('all');
    setDistrictFilter('all');
    setCategoryFilter('all');
    setStatusFilter('all');
    setOnlyDrinkingWaterSafe(false);
    setOnlyStepFree(false);
    setOnlyVerifiedColdChain(false);
    setIncludeSuperseded(false);
    setOnlyStaleOrConflicting(false);
    if (sourceMode === 'empty') setSourceMode('normal');
    announce('All filters cleared.');
  }

  function handleRetrySource() {
    setSourceMode('normal');
    announce('Reloaded local verified snapshot.');
  }

  function handleIssueSubmit(event) {
    event.preventDefault();
    const result = createIssueReportDraft({
      centre: selectedCentre,
      category: issueCategory,
      description: issueDescription,
      nowIso: `${referenceDate}T10:00:00Z`,
    });
    if (!result.ok) {
      setIssueFeedback({ type: 'error', messages: result.errors });
      announce(`Issue report needs attention: ${result.errors.join(' ')}`);
      return;
    }
    const nextReports = [result.report, ...issueReports];
    setIssueReports(nextReports);
    saveDirectoryState({ centres, issueReports: nextReports });
    setIssueDescription('');
    setIssueFeedback({
      type: 'ok',
      report: result.report,
      redactedCount: result.redactedCount,
    });
    announce(
      `Local issue report prepared and routed to ${result.report.routing.officeName}.`
    );
  }

  function handleStewardSubmit(event) {
    event.preventDefault();
    if (!selectedCentre) return;
    const result = applyStewardUpdate({
      centre: selectedCentre,
      actorRole,
      actorLabel:
        actorRole === STEWARD_ROLES.DISTRICT_MODERATOR
          ? 'District Moderator (demo)'
          : 'Data Steward (demo)',
      category: stewardCategory,
      newStatus: stewardStatus,
      newDetails: stewardDetails,
      verifiedDate: referenceDate,
      sourceUrl: stewardSourceUrl || selectedCentre.sourceUrl,
      reason: stewardReason,
      timestampIso: `${referenceDate}T11:30:00Z`,
    });
    if (!result.ok) {
      setStewardFeedback({ type: 'error', message: result.error });
      announce(`Steward update blocked: ${result.error}`);
      return;
    }
    const nextCentres = centres.map((c) => (c.id === result.centre.id ? result.centre : c));
    setCentres(nextCentres);
    saveDirectoryState({ centres: nextCentres, issueReports });
    setStewardReason('');
    setStewardDetails('');
    setStewardFeedback({
      type: 'ok',
      message: `Updated ${stewardCategory} to "${stewardStatus}" and logged edit history entry ${result.historyEntry.id}.`,
    });
    announce('Steward update saved with edit history entry.');
  }

  function handleDownloadCsv() {
    const csv = exportCentresToCsv(filteredCentres, referenceDate);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `fisheries-landing-centres-${referenceDate}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    announce(`Exported ${filteredCentres.length} centres to CSV.`);
  }

  function handlePrintSheet() {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  }

  function handleResetLocalChanges() {
    resetDirectoryState();
    const baseline = parseCentreCatalog(INITIAL_LANDING_CENTRES).valid;
    setCentres(baseline);
    setIssueReports([]);
    setSelectedCentreId(baseline[0]?.id || '');
    setStewardFeedback(null);
    setIssueFeedback(null);
    announce('Reset local changes back to the illustrative baseline dataset.');
  }

  return (
    <main className={`flcd-root${lowBandwidth ? ' flcd-low-bw' : ''}`}>
      <div className="flcd-print-only">
        <strong>Civic Help Setu — Printable Fisheries Landing Centre Sheet</strong>
        {' | '}Reference date: {referenceDate}
        {' | '}Confirm operational availability with the official authority linked on this sheet.
      </div>

      <header className="flcd-header">
        <p className="flcd-eyebrow">Civic Help Setu · {terms.landingCentre}</p>
        <h1>Fisheries Landing Centre Ice, Auction &amp; Cold-Chain Facility Status Directory</h1>
        <p className="flcd-subtitle">
          Track ice access, auction halls, cold storage, sanitation, safe drinking water, and
          worker accessibility independently — so a closed ice plant does not imply the entire
          landing centre is closed.
        </p>
      </header>

      <div className="flcd-sr-only" aria-live="polite" role="status">
        {statusMessage}
      </div>

      <section
        className="flcd-toolbar flcd-no-print"
        aria-label="Language, bandwidth and source state controls"
      >
        <div className="flcd-toolbar-group">
          <label className="flcd-label-inline" htmlFor="flcd-lang-select">
            <span>Labels language</span>
            <select
              id="flcd-lang-select"
              className="flcd-select"
              value={lang}
              onChange={(e) => {
                setLang(e.target.value);
                announce(`Switched fisheries terms language to ${e.target.value}.`);
              }}
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.nativeLabel} ({l.label})
                </option>
              ))}
            </select>
          </label>

          <label className="flcd-label-inline">
            <input
              type="checkbox"
              checked={lowBandwidth}
              onChange={(e) => setLowBandwidth(e.target.checked)}
            />
            <span>Low-bandwidth view</span>
          </label>

          <label className="flcd-label-inline">
            <input
              type="checkbox"
              checked={showPrivateVendors}
              onChange={(e) => setShowPrivateVendors(e.target.checked)}
            />
            <span>Show {terms.privateVendor.toLowerCase()}s</span>
          </label>
        </div>

        <div className="flcd-toolbar-group">
          <label className="flcd-label-inline" htmlFor="flcd-source-mode">
            <span>Data state</span>
            <select
              id="flcd-source-mode"
              className="flcd-select"
              value={sourceMode}
              onChange={(e) => setSourceMode(e.target.value)}
            >
              <option value="normal">Normal (snapshot loaded)</option>
              <option value="loading">Loading</option>
              <option value="error">Error (failed retrieval)</option>
              <option value="unavailable">Unavailable source</option>
              <option value="empty">Empty directory</option>
            </select>
          </label>

          <button type="button" className="flcd-btn" onClick={handleResetLocalChanges}>
            Reset local edits
          </button>
        </div>
      </section>

      <div className="flcd-banner flcd-banner-info">
        <strong>Provenance &amp; Illustrative Demo Notice</strong>
        Official department links below point to verified <code>.gov.in</code> portals indexed in
        this repository. Individual landing-centre statuses, capacities, maintenance notices, and
        vendor rows are <strong>illustrative sample records</strong> for workflow testing — verify
        live availability, rules, and phone numbers directly with the responsible official office.
      </div>

      {summaryStats.staleCount > 0 || summaryStats.conflictCount > 0 ? (
        <div className="flcd-banner flcd-banner-warn" role="alert">
          <strong>
            {terms.staleAlert} &amp; {terms.conflictAlert} alerts active
          </strong>
          {summaryStats.staleCount} active centre record(s) exceed the {DEFAULT_STALE_AFTER_DAYS}
          -day verification window, {summaryStats.conflictCount} record(s) have conflicting status
          reports, and {summaryStats.unavailableCount} record(s) have an unavailable upstream
          source circular. Do not rely on flagged entries without confirming with the district
          fisheries office.
        </div>
      ) : null}

      <div
        className="flcd-tablist flcd-no-print"
        role="tablist"
        aria-label="Directory workspace sections"
      >
        {TABS.map((tab, idx) => (
          <button
            key={tab.id}
            ref={(el) => {
              tabRefs.current[idx] = el;
            }}
            type="button"
            role="tab"
            id={`flcd-tab-${tab.id}`}
            aria-selected={activeTab === tab.id}
            aria-controls={`flcd-panel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            className="flcd-tab"
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* State: Loading */}
      {sourceMode === 'loading' && (
        <section className="flcd-banner flcd-banner-info" role="status" aria-busy="true">
          <strong>Loading fisheries landing-centre records…</strong>
          Fetching official department metadata and latest verification timestamps. On slow
          connections, enable <em>Low-bandwidth view</em> above or print a saved centre sheet.
        </section>
      )}

      {/* State: Error */}
      {sourceMode === 'error' && (
        <section className="flcd-banner flcd-banner-danger" role="alert">
          <strong>Unable to retrieve landing-centre status feed</strong>
          The source fetch failed before updating records. No live availability is assumed. Retry
          loading the last verified snapshot or contact your state fisheries office directly.
          <div style={{ marginTop: '0.6rem' }}>
            <button type="button" className="flcd-btn flcd-btn-primary" onClick={handleRetrySource}>
              Retry with last verified snapshot
            </button>
          </div>
        </section>
      )}

      {/* State: Unavailable source */}
      {sourceMode === 'unavailable' && (
        <section className="flcd-banner flcd-banner-warn" role="alert">
          <strong>Official source portal temporarily unavailable</strong>
          Upstream department circulars could not be reached. Facilities linked to an unreachable
          source must be treated as unconfirmed until verified by the district fisheries office or
          harbour authority.
          <div style={{ marginTop: '0.6rem' }}>
            <button type="button" className="flcd-btn flcd-btn-primary" onClick={handleRetrySource}>
              Return to cached directory view
            </button>
          </div>
        </section>
      )}

      {/* TAB 1: DIRECTORY */}
      {activeTab === 'directory' &&
        sourceMode !== 'loading' &&
        sourceMode !== 'error' &&
        sourceMode !== 'unavailable' && (
          <section
            id="flcd-panel-directory"
            role="tabpanel"
            aria-labelledby="flcd-tab-directory"
          >
            {!lowBandwidth && (
              <div className="flcd-metrics" aria-label="Directory summary counts">
                <div className="flcd-metric-card">
                  <span className="flcd-metric-label">Active records</span>
                  <span className="flcd-metric-value">{summaryStats.activeCount}</span>
                </div>
                <div className="flcd-metric-card">
                  <span className="flcd-metric-label">Stale alerts</span>
                  <span className="flcd-metric-value">{summaryStats.staleCount}</span>
                </div>
                <div className="flcd-metric-card">
                  <span className="flcd-metric-label">Conflicting statuses</span>
                  <span className="flcd-metric-value">{summaryStats.conflictCount}</span>
                </div>
                <div className="flcd-metric-card">
                  <span className="flcd-metric-label">Source unavailable</span>
                  <span className="flcd-metric-value">{summaryStats.unavailableCount}</span>
                </div>
              </div>
            )}

            <div className="flcd-filter-panel">
              <div className="flcd-filter-grid">
                <div className="flcd-field">
                  <label htmlFor="flcd-search">Search name, district or authority</label>
                  <input
                    id="flcd-search"
                    type="search"
                    className="flcd-input"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="e.g. Ernakulam, Goa, Kerala"
                  />
                </div>

                <div className="flcd-field">
                  <label htmlFor="flcd-state">State</label>
                  <select
                    id="flcd-state"
                    className="flcd-select"
                    value={stateFilter}
                    onChange={(e) => {
                      setStateFilter(e.target.value);
                      setDistrictFilter('all');
                    }}
                  >
                    <option value="all">All states</option>
                    {stateOptions.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flcd-field">
                  <label htmlFor="flcd-district">District</label>
                  <select
                    id="flcd-district"
                    className="flcd-select"
                    value={districtFilter}
                    onChange={(e) => setDistrictFilter(e.target.value)}
                  >
                    <option value="all">All districts</option>
                    {districtOptions.map((dist) => (
                      <option key={dist} value={dist}>
                        {dist}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flcd-field">
                  <label htmlFor="flcd-category">Facility category</label>
                  <select
                    id="flcd-category"
                    className="flcd-select"
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                  >
                    <option value="all">All categories</option>
                    {FACILITY_CATEGORY_ORDER.map((cat) => (
                      <option key={cat} value={cat}>
                        {terms[CATEGORY_TERM_KEYS[cat]]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flcd-field">
                  <label htmlFor="flcd-status">Status</label>
                  <select
                    id="flcd-status"
                    className="flcd-select"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                  >
                    <option value="all">Any status</option>
                    {Object.values(FACILITY_STATUS).map((st) => (
                      <option key={st} value={st}>
                        {terms[STATUS_TERM_KEYS[st]]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flcd-checkbox-row">
                <label>
                  <input
                    type="checkbox"
                    checked={onlyDrinkingWaterSafe}
                    onChange={(e) => setOnlyDrinkingWaterSafe(e.target.checked)}
                  />
                  Safe drinking water verified
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={onlyStepFree}
                    onChange={(e) => setOnlyStepFree(e.target.checked)}
                  />
                  Step-free access verified
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={onlyVerifiedColdChain}
                    onChange={(e) => setOnlyVerifiedColdChain(e.target.checked)}
                  />
                  Official cold-chain capacity only
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={onlyStaleOrConflicting}
                    onChange={(e) => setOnlyStaleOrConflicting(e.target.checked)}
                  />
                  Stale / conflicting / unavailable only
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={includeSuperseded}
                    onChange={(e) => setIncludeSuperseded(e.target.checked)}
                  />
                  Include superseded records
                </label>
                <button type="button" className="flcd-btn" onClick={handleClearFilters}>
                  Clear filters
                </button>
                <button type="button" className="flcd-btn" onClick={handleDownloadCsv}>
                  Export CSV
                </button>
              </div>
            </div>

            {filteredCentres.length === 0 ? (
              <div className="flcd-banner flcd-banner-info" role="status">
                <strong>No landing centres match the current view</strong>
                Try clearing search/filter criteria, enabling superseded records, or switching the
                simulated data state back to <em>Normal</em>.
                <div style={{ marginTop: '0.6rem' }}>
                  <button
                    type="button"
                    className="flcd-btn flcd-btn-primary"
                    onClick={handleClearFilters}
                  >
                    Reset filters
                  </button>
                </div>
              </div>
            ) : (
              <div className="flcd-list">
                {filteredCentres.map((centre) => {
                  const summary = computeCentreSummary(centre);
                  const freshness = assessRecordFreshness(centre.lastVerifiedAt, referenceDate);
                  const coldChain = resolveColdChainDisplay(centre, referenceDate);
                  const conflicts = detectStatusConflicts(centre);

                  return (
                    <article
                      key={centre.id}
                      className="flcd-card"
                      aria-labelledby={`centre-heading-${centre.id}`}
                    >
                      <div className="flcd-card-header">
                        <div>
                          <h2 id={`centre-heading-${centre.id}`}>{centre.name}</h2>
                          <p className="flcd-muted" style={{ margin: '0.15rem 0 0' }}>
                            {centre.district}, {centre.state} · {centre.responsibleAuthority}
                          </p>
                        </div>
                        <div className="flcd-badges">
                          <span className="flcd-badge flcd-badge-public">{terms.publicFact}</span>
                          <span className="flcd-badge">{summary.overallLabel}</span>
                          {freshness.isStale && (
                            <span className="flcd-badge flcd-badge-limited">
                              {terms.staleAlert}
                            </span>
                          )}
                          {conflicts.length > 0 && (
                            <span className="flcd-badge flcd-badge-closed">
                              {terms.conflictAlert} ({conflicts.length})
                            </span>
                          )}
                          {centre.sourceUnavailable && (
                            <span className="flcd-badge flcd-badge-limited">
                              Source unavailable
                            </span>
                          )}
                        </div>
                      </div>

                      {centre.supersededBy && (
                        <div className="flcd-banner flcd-banner-warn">
                          <strong>Superseded record</strong>
                          Replaced by <code>{centre.supersededBy}</code>. Retained strictly for
                          audit history.
                        </div>
                      )}

                      {centre.supersedes && (
                        <p className="flcd-muted" style={{ marginTop: 0 }}>
                          Supersedes earlier record <code>{centre.supersedes}</code>.
                        </p>
                      )}

                      {conflicts.length > 0 && (
                        <div className="flcd-banner flcd-banner-danger">
                          <strong>Conflicting status detected</strong>
                          <ul style={{ margin: '0.25rem 0 0', paddingLeft: '1.2rem' }}>
                            {conflicts.map((conflict) => (
                              <li key={conflict.id}>
                                <strong>{terms[CATEGORY_TERM_KEYS[conflict.category]]}:</strong>{' '}
                                {conflict.summary} (base: {conflict.baseStatus}, competing:{' '}
                                {conflict.competingStatus})
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {freshness.isStale && (
                        <div className="flcd-banner flcd-banner-warn">
                          <strong>Freshness warning</strong>
                          {freshness.message} Confirm current status with the district office.
                        </div>
                      )}

                      <dl className="flcd-meta-grid">
                        <div>
                          <dt>Jurisdiction</dt>
                          <dd>{centre.jurisdiction}</dd>
                        </div>
                        <div>
                          <dt>Operating hours</dt>
                          <dd>{centre.operatingHours}</dd>
                        </div>
                        <div>
                          <dt>Access conditions</dt>
                          <dd>{centre.accessConditions}</dd>
                        </div>
                        <div>
                          <dt>Official contact channel</dt>
                          <dd>
                            {centre.officialContact.officeName} —{' '}
                            {centre.officialContact.channelNote}{' '}
                            <a
                              href={centre.officialContact.contactUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              Official portal
                            </a>
                          </dd>
                        </div>
                        <div>
                          <dt>Source URL</dt>
                          <dd>
                            <a
                              href={centre.sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              {centre.sourceLabel}
                            </a>
                          </dd>
                        </div>
                        <div>
                          <dt>Dates (effective / published / last verified)</dt>
                          <dd>
                            Effective: {centre.effectiveDate || 'Not published'} | Published:{' '}
                            {centre.publicationDate || 'Not published'} | Verified:{' '}
                            {centre.lastVerifiedAt || 'Not verified'}
                          </dd>
                        </div>
                      </dl>

                      <div
                        className="flcd-facilities-grid"
                        aria-label={`Facility categories for ${centre.name}`}
                      >
                        {FACILITY_CATEGORY_ORDER.map((cat) => {
                          const fac = centre.facilities[cat];
                          return (
                            <div key={cat} className="flcd-facility-box">
                              <div className="flcd-facility-top">
                                <strong>{terms[CATEGORY_TERM_KEYS[cat]]}</strong>
                                <span className={statusBadgeClass(fac.status)}>
                                  {terms[STATUS_TERM_KEYS[fac.status]]}
                                </span>
                              </div>
                              <p style={{ margin: '0.25rem 0' }}>{fac.details}</p>
                              {cat === FACILITY_CATEGORIES.COLD_STORAGE && (
                                <p className="flcd-muted" style={{ margin: '0.2rem 0' }}>
                                  <strong>Capacity:</strong> {coldChain.capacityLabel}
                                </p>
                              )}
                              {cat === FACILITY_CATEGORIES.DRINKING_WATER && (
                                <p className="flcd-muted" style={{ margin: '0.2rem 0' }}>
                                  <strong>Safe water status:</strong>{' '}
                                  {fac.drinkingWaterSafe === true
                                    ? 'Marked safe'
                                    : fac.drinkingWaterSafe === false
                                      ? 'Caution / unconfirmed quality'
                                      : 'Not published'}
                                </p>
                              )}
                              {cat === FACILITY_CATEGORIES.ACCESSIBILITY && (
                                <p className="flcd-muted" style={{ margin: '0.2rem 0' }}>
                                  <strong>Step-free:</strong>{' '}
                                  {fac.stepFreeAccess === true
                                    ? 'Yes'
                                    : fac.stepFreeAccess === false
                                      ? 'No'
                                      : 'Unknown'}{' '}
                                  · <strong>Lighting:</strong>{' '}
                                  {fac.lightingAvailable === true
                                    ? 'Available'
                                    : fac.lightingAvailable === false
                                      ? 'Partial / unavailable'
                                      : 'Unknown'}
                                </p>
                              )}
                              <p className="flcd-muted" style={{ margin: '0.2rem 0 0' }}>
                                Last verified: {fac.lastVerifiedAt || 'Not verified'}
                              </p>
                            </div>
                          );
                        })}
                      </div>

                      {centre.maintenanceNotices.length > 0 && (
                        <div className="flcd-banner flcd-banner-info">
                          <strong>{terms.maintenanceNotice}s</strong>
                          <ul style={{ margin: '0.25rem 0 0', paddingLeft: '1.2rem' }}>
                            {centre.maintenanceNotices.map((m) => (
                              <li key={m.id}>
                                <strong>{m.title}</strong> ({terms[CATEGORY_TERM_KEYS[m.category]]})
                                — Start: {m.startDate}, Expected restoration:{' '}
                                {m.expectedRestoration || 'Not published'}.{' '}
                                <a href={m.sourceUrl} target="_blank" rel="noopener noreferrer">
                                  Source
                                </a>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {centre.editorialNote && (
                        <div className="flcd-editorial-box">
                          <strong>Editorial explanation (separate from official source record):</strong>{' '}
                          {centre.editorialNote}
                        </div>
                      )}

                      {showPrivateVendors && centre.privateVendorListings.length > 0 && (
                        <div className="flcd-vendor-box">
                          <span className="flcd-badge flcd-badge-private" style={{ marginBottom: '0.35rem' }}>
                            {terms.privateVendor} — Not government verified
                          </span>
                          <ul style={{ margin: '0.25rem 0 0', paddingLeft: '1.2rem' }}>
                            {centre.privateVendorListings.map((v) => (
                              <li key={v.id}>
                                <strong>{v.name}</strong> ({terms[CATEGORY_TERM_KEYS[v.category]]}):{' '}
                                {v.disclosureNote} {v.availabilityNote}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <div className="flcd-toolbar-group flcd-no-print" style={{ marginTop: '0.75rem' }}>
                        <button
                          type="button"
                          className="flcd-btn"
                          onClick={() => {
                            setSelectedCentreId(centre.id);
                            setActiveTab('report');
                          }}
                        >
                          {terms.reportIssue}
                        </button>
                        <button
                          type="button"
                          className="flcd-btn"
                          onClick={() => {
                            setSelectedCentreId(centre.id);
                            setStewardSourceUrl(centre.sourceUrl);
                            setActiveTab('steward');
                          }}
                        >
                          Verify / edit history ({centre.editHistory.length})
                        </button>
                        <button
                          type="button"
                          className="flcd-btn"
                          onClick={() => {
                            setSelectedCentreId(centre.id);
                            setActiveTab('sheet');
                          }}
                        >
                          Printable / text sheet
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

      {/* TAB 2: ISSUE REPORT */}
      {activeTab === 'report' && (
        <section id="flcd-panel-report" role="tabpanel" aria-labelledby="flcd-tab-report">
          <div className="flcd-card">
            <h2 style={{ marginTop: 0 }}>{terms.reportIssue}</h2>
            <p className="flcd-muted">
              Prepare a structured local facility report for broken ice machines, unsafe auction
              floors, sanitation failures, or drinking-water issues. Do not enter personal names,
              phone numbers, Aadhaar, PAN, OTPs, or private vessel details — patterns detected in
              free text are automatically redacted.
            </p>

            <form className="flcd-form" onSubmit={handleIssueSubmit}>
              <div className="flcd-field">
                <label htmlFor="flcd-report-centre">Landing centre</label>
                <select
                  id="flcd-report-centre"
                  className="flcd-select"
                  value={selectedCentre?.id || ''}
                  onChange={(e) => setSelectedCentreId(e.target.value)}
                >
                  {centres.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.district}, {c.state})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flcd-field">
                <label htmlFor="flcd-report-category">Issue type</label>
                <select
                  id="flcd-report-category"
                  className="flcd-select"
                  value={issueCategory}
                  onChange={(e) => setIssueCategory(e.target.value)}
                >
                  {ISSUE_CATEGORY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flcd-banner flcd-banner-info">
                <strong>Automatic routing destination</strong>
                <div>{liveRoutingPreview.officeName}</div>
                <div className="flcd-muted" style={{ marginTop: '0.2rem' }}>
                  {liveRoutingPreview.escalationNote}
                </div>
              </div>

              <div className="flcd-field">
                <label htmlFor="flcd-report-desc">Issue description (no personal data)</label>
                <textarea
                  id="flcd-report-desc"
                  className="flcd-textarea"
                  value={issueDescription}
                  onChange={(e) => setIssueDescription(e.target.value)}
                  placeholder="Describe the facility hazard, exact bay/area, and date observed..."
                  required
                />
              </div>

              <button type="submit" className="flcd-btn flcd-btn-primary">
                Prepare routed report draft
              </button>
            </form>

            {issueFeedback?.type === 'error' && (
              <div className="flcd-banner flcd-banner-danger" role="alert" style={{ marginTop: '1rem' }}>
                <strong>Cannot prepare draft</strong>
                <ul>
                  {issueFeedback.messages.map((m) => (
                    <li key={m}>{m}</li>
                  ))}
                </ul>
              </div>
            )}

            {issueFeedback?.type === 'ok' && (
              <div className="flcd-banner flcd-banner-ok" role="status" style={{ marginTop: '1rem' }}>
                <strong>Draft saved locally &amp; routed</strong>
                Routed to: <strong>{issueFeedback.report.routing.officeName}</strong>.
                {issueFeedback.redactedCount > 0
                  ? ` Redacted ${issueFeedback.redactedCount} sensitive pattern(s) automatically.`
                  : ''}
                <div className="flcd-muted" style={{ marginTop: '0.25rem' }}>
                  {issueFeedback.report.routing.slaNote}
                </div>
              </div>
            )}

            {issueReports.length > 0 && (
              <div style={{ marginTop: '1.25rem' }}>
                <h3>Saved local report drafts ({issueReports.length})</h3>
                <div className="flcd-table-wrap">
                  <table className="flcd-table">
                    <thead>
                      <tr>
                        <th>Centre</th>
                        <th>Category</th>
                        <th>Routed Office</th>
                        <th>Sanitized Description</th>
                      </tr>
                    </thead>
                    <tbody>
                      {issueReports.map((r) => (
                        <tr key={r.id}>
                          <td>{r.centreName}</td>
                          <td>{r.category}</td>
                          <td>{r.routing.officeName}</td>
                          <td>{r.description}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* TAB 3: STEWARD VERIFY & EDIT HISTORY */}
      {activeTab === 'steward' && (
        <section id="flcd-panel-steward" role="tabpanel" aria-labelledby="flcd-tab-steward">
          <div className="flcd-card">
            <h2 style={{ marginTop: 0 }}>Authorized Data Steward Verification &amp; Edit History</h2>
            <p className="flcd-muted">
              Only authorized data stewards or district moderators can verify or correct facility
              statuses. Every change to a verified record requires a written reason and official{' '}
              <code>.gov.in</code> / <code>.nic.in</code> source URL.
            </p>

            <form className="flcd-form" onSubmit={handleStewardSubmit}>
              <div className="flcd-field">
                <label htmlFor="flcd-actor-role">Role (demo access control)</label>
                <select
                  id="flcd-actor-role"
                  className="flcd-select"
                  value={actorRole}
                  onChange={(e) => setActorRole(e.target.value)}
                >
                  <option value={STEWARD_ROLES.VIEWER}>Public viewer (read-only)</option>
                  <option value={STEWARD_ROLES.DATA_STEWARD}>Authorized Data Steward</option>
                  <option value={STEWARD_ROLES.DISTRICT_MODERATOR}>District Moderator</option>
                </select>
              </div>

              <div className="flcd-field">
                <label htmlFor="flcd-steward-centre">Landing centre</label>
                <select
                  id="flcd-steward-centre"
                  className="flcd-select"
                  value={selectedCentre?.id || ''}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSelectedCentreId(nextId);
                    const found = centres.find((c) => c.id === nextId);
                    if (found) setStewardSourceUrl(found.sourceUrl);
                  }}
                >
                  {centres.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flcd-field">
                <label htmlFor="flcd-steward-category">Facility category</label>
                <select
                  id="flcd-steward-category"
                  className="flcd-select"
                  value={stewardCategory}
                  onChange={(e) => setStewardCategory(e.target.value)}
                >
                  {FACILITY_CATEGORY_ORDER.map((cat) => (
                    <option key={cat} value={cat}>
                      {terms[CATEGORY_TERM_KEYS[cat]]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flcd-field">
                <label htmlFor="flcd-steward-status">New verified status</label>
                <select
                  id="flcd-steward-status"
                  className="flcd-select"
                  value={stewardStatus}
                  onChange={(e) => setStewardStatus(e.target.value)}
                >
                  {Object.values(FACILITY_STATUS).map((st) => (
                    <option key={st} value={st}>
                      {terms[STATUS_TERM_KEYS[st]]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flcd-field">
                <label htmlFor="flcd-steward-source">Official source URL (.gov.in / .nic.in)</label>
                <input
                  id="flcd-steward-source"
                  type="url"
                  className="flcd-input"
                  value={stewardSourceUrl}
                  onChange={(e) => setStewardSourceUrl(e.target.value)}
                  placeholder="https://fisheries.kerala.gov.in/..."
                />
              </div>

              <div className="flcd-field">
                <label htmlFor="flcd-steward-details">Updated operational note (optional)</label>
                <input
                  id="flcd-steward-details"
                  type="text"
                  className="flcd-input"
                  value={stewardDetails}
                  onChange={(e) => setStewardDetails(e.target.value)}
                  placeholder="Brief factual update backed by official notice"
                />
              </div>

              <div className="flcd-field">
                <label htmlFor="flcd-steward-reason">
                  Reason for correction / verification (required, min 8 characters)
                </label>
                <textarea
                  id="flcd-steward-reason"
                  className="flcd-textarea"
                  value={stewardReason}
                  onChange={(e) => setStewardReason(e.target.value)}
                  placeholder="Cite notice reference or field inspection finding..."
                />
              </div>

              <button type="submit" className="flcd-btn flcd-btn-primary">
                Save steward verification
              </button>
            </form>

            {stewardFeedback?.type === 'error' && (
              <div className="flcd-banner flcd-banner-danger" role="alert" style={{ marginTop: '1rem' }}>
                <strong>Update rejected</strong>
                {stewardFeedback.message}
              </div>
            )}

            {stewardFeedback?.type === 'ok' && (
              <div className="flcd-banner flcd-banner-ok" role="status" style={{ marginTop: '1rem' }}>
                <strong>Verification saved</strong>
                {stewardFeedback.message}
              </div>
            )}

            {selectedCentre && (
              <div style={{ marginTop: '1.25rem' }}>
                <h3>Edit history for {selectedCentre.name}</h3>
                {selectedCentre.editHistory.length === 0 ? (
                  <p className="flcd-muted">No edits recorded yet for this centre.</p>
                ) : (
                  <div className="flcd-table-wrap">
                    <table className="flcd-table">
                      <thead>
                        <tr>
                          <th>Timestamp</th>
                          <th>Actor</th>
                          <th>Field</th>
                          <th>Change</th>
                          <th>Reason</th>
                          <th>Source</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedCentre.editHistory.map((h) => (
                          <tr key={h.id}>
                            <td>{h.timestamp}</td>
                            <td>
                              {h.actorLabel} ({h.actorRole})
                            </td>
                            <td>{h.fieldChanged}</td>
                            <td>
                              {h.previousValue} → {h.newValue}
                            </td>
                            <td>{h.reason}</td>
                            <td>
                              <a href={h.sourceUrl} target="_blank" rel="noopener noreferrer">
                                Link
                              </a>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {/* TAB 4: LOW-BANDWIDTH & PRINT SHEET */}
      {activeTab === 'sheet' && (
        <section id="flcd-panel-sheet" role="tabpanel" aria-labelledby="flcd-tab-sheet">
          <div className="flcd-card">
            <h2 style={{ marginTop: 0 }}>Low-Bandwidth Text &amp; Printable Centre Information Sheet</h2>
            <p className="flcd-muted">
              Optimized for narrow screens, slow coastal mobile networks, and printed noticeboards.
            </p>

            <div className="flcd-toolbar-group flcd-no-print" style={{ marginBottom: '0.85rem' }}>
              <label className="flcd-label-inline" htmlFor="flcd-sheet-centre">
                <span>Centre</span>
                <select
                  id="flcd-sheet-centre"
                  className="flcd-select"
                  value={selectedCentre?.id || ''}
                  onChange={(e) => setSelectedCentreId(e.target.value)}
                >
                  {centres.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>

              <button type="button" className="flcd-btn flcd-btn-primary" onClick={handlePrintSheet}>
                Print information sheet
              </button>
            </div>

            <pre className="flcd-pre" aria-label="Plain-text landing centre information sheet">
              {plainTextSheet}
            </pre>
          </div>
        </section>
      )}
    </main>
  );
}
