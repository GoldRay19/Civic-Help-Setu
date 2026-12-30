import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AUTHORITY_ROLES,
  COMMUNITY_STALE_HOURS,
  DEFAULT_AS_OF_DATE,
  DEFAULT_AS_OF_ISO,
  HAZARD_TYPES,
  JURISDICTIONS,
  OFFICIAL_CLOSURE_STATUSES,
  OFFICIAL_SOURCES,
  OFFICIAL_STALE_HOURS,
  SAFETY_WARNINGS,
  SEED_COMMUNITY_REPORTS,
  SEED_OFFICIAL_CLOSURES,
  SEVERITY_LEVELS,
  VERIFIED_EMERGENCY_LINES,
} from './catalog.js';
import {
  annotateConflicts,
  clusterCommunityReports,
  evaluateFreshness,
  evaluateRouteGuidance,
  filterItems,
  formatIstTimestamp,
  publishOfficialClosure,
  validateReportDraft,
} from './engine.js';
import { safeHttpUrl } from './privacy.js';
import { clearWorkspaceState, loadWorkspaceState, saveWorkspaceState } from './storage.js';
import './workspace.css';

const TABS = [
  { id: 'board', label: 'Status Board' },
  { id: 'report', label: 'Report Hazard' },
  { id: 'authority', label: 'Authority Review' },
  { id: 'sources', label: 'Official Sources & Safety' },
];

const HAZARD_LABELS = new Map(HAZARD_TYPES.map((item) => [item.id, item.label]));
const SEVERITY_LABELS = new Map(SEVERITY_LEVELS.map((item) => [item.id, item.label]));
const JURISDICTION_MAP = new Map(JURISDICTIONS.map((item) => [item.id, item]));
const STATUS_LABELS = new Map(OFFICIAL_CLOSURE_STATUSES.map((item) => [item.id, item.label]));

function statusBadgeClass(status) {
  if (status === 'verified_closed' || status === 'unavailable') return 'frc-badge frc-badge--closed';
  if (status === 'verified_cleared') return 'frc-badge frc-badge--cleared';
  if (status === 'verified_restricted') return 'frc-badge frc-badge--verified';
  if (status === 'superseded') return 'frc-badge frc-badge--superseded';
  return 'frc-badge frc-badge--conflicting';
}

function toDatetimeLocalIst(isoString) {
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return '2026-12-30T15:00';
  const istMs = dt.getTime() + 5.5 * 60 * 60 * 1000;
  return new Date(istMs).toISOString().slice(0, 16);
}

export default function FloodedRoadClosureTool({
  initialViewState = 'ready',
  initialTab = 'board',
  initialRole = 'community',
  asOfIso = DEFAULT_AS_OF_ISO,
  storageKey = 'default',
} = {}) {
  const [viewState, setViewState] = useState(initialViewState);
  const [activeTab, setActiveTab] = useState(initialTab);
  const [actorRole, setActorRole] = useState(initialRole);
  const [reports, setReports] = useState(() => SEED_COMMUNITY_REPORTS.map((r) => ({ ...r })));
  const [officialClosures, setOfficialClosures] = useState(() =>
    SEED_OFFICIAL_CLOSURES.map((c) => ({ ...c, history: [...(c.history || [])] })),
  );
  const [storageNotice, setStorageNotice] = useState('');
  const [loadErrorMessage, setLoadErrorMessage] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  // Filters
  const [filters, setFilters] = useState({
    query: '',
    jurisdictionId: 'all',
    hazardType: 'all',
    status: 'all',
  });

  // Report form
  const [draft, setDraft] = useState({
    jurisdictionId: JURISDICTIONS[0].id,
    corridor: '',
    hazardType: 'waterlogged_road',
    severity: 'knee_moderate',
    reportedPassable: false,
    observedAt: toDatetimeLocalIst(asOfIso),
    approxLat: '',
    approxLng: '',
    note: '',
  });
  const [reportErrors, setReportErrors] = useState([]);
  const [reportFeedback, setReportFeedback] = useState('');

  // Official publish form
  const [authorityDraft, setAuthorityDraft] = useState({
    jurisdictionId: JURISDICTIONS[0].id,
    corridor: '',
    hazardType: 'submerged_underpass',
    status: 'verified_closed',
    authorityName: '',
    sourceUrl: 'https://www.mcgm.gov.in/',
    summary: '',
    officialAdvisoryNote: '',
    supersedesId: '',
    linkedClusterId: '',
  });
  const [authorityErrors, setAuthorityErrors] = useState([]);
  const [authorityFeedback, setAuthorityFeedback] = useState('');

  const tabRefs = useRef([]);

  useEffect(() => {
    const loaded = loadWorkspaceState(storageKey);
    if (!loaded.ok) {
      setLoadErrorMessage(loaded.error || 'Could not load saved local reports.');
      return;
    }
    if (loaded.data) {
      if (Array.isArray(loaded.data.reports) && loaded.data.reports.length > 0) {
        setReports(loaded.data.reports);
      }
      if (Array.isArray(loaded.data.officialClosures) && loaded.data.officialClosures.length > 0) {
        setOfficialClosures(loaded.data.officialClosures);
      }
    }
    if (loaded.storageMode === 'memory') {
      setStorageNotice('Browser storage is unavailable. Changes are kept in session memory only.');
    }
  }, [storageKey]);

  const persistState = (nextReports, nextClosures) => {
    const saved = saveWorkspaceState(storageKey, {
      reports: nextReports,
      officialClosures: nextClosures,
    });
    if (!saved.ok) {
      setStorageNotice(saved.error || 'Could not save to browser storage; using session memory.');
    }
  };

  const sourceAvailable = viewState !== 'unavailable-source';

  const clusters = useMemo(() => {
    const grouped = clusterCommunityReports(reports, { asOfIso });
    return annotateConflicts(grouped, officialClosures, asOfIso);
  }, [reports, officialClosures, asOfIso]);

  const filteredClosures = useMemo(() => {
    const decorated = officialClosures.map((closure) => {
      const freshness = evaluateFreshness(closure.lastVerifiedAt, {
        asOfIso,
        staleHours: OFFICIAL_STALE_HOURS,
        status: closure.status,
      });
      return {
        ...closure,
        freshness,
        isStale: freshness.state === 'stale',
        hasConflict: closure.status === 'conflicting',
      };
    });
    return filterItems(decorated, filters);
  }, [officialClosures, filters, asOfIso]);

  const filteredClusters = useMemo(() => filterItems(clusters, filters), [clusters, filters]);

  const staleCount = useMemo(() => {
    const staleClusters = clusters.filter((c) => c.isStale).length;
    const staleClosures = officialClosures.filter(
      (c) =>
        c.status !== 'superseded' &&
        evaluateFreshness(c.lastVerifiedAt, { asOfIso, staleHours: OFFICIAL_STALE_HOURS, status: c.status }).state === 'stale',
    ).length;
    return staleClusters + staleClosures;
  }, [clusters, officialClosures, asOfIso]);

  const conflictCount = useMemo(() => {
    const clusterConflicts = clusters.filter((c) => c.hasConflict).length;
    const closureConflicts = officialClosures.filter((c) => c.status === 'conflicting').length;
    return clusterConflicts + closureConflicts;
  }, [clusters, officialClosures]);

  const handleTabKeyDown = (event, index) => {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    else return;
    event.preventDefault();
    setActiveTab(TABS[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  };

  const resetFilters = () => {
    setFilters({ query: '', jurisdictionId: 'all', hazardType: 'all', status: 'all' });
    setStatusMessage('Filters reset.');
  };

  const handleSubmitReport = (event) => {
    event.preventDefault();
    setReportFeedback('');
    const result = validateReportDraft(draft, asOfIso);
    if (!result.ok) {
      setReportErrors(result.errors);
      return;
    }
    setReportErrors([]);
    const nextReports = [result.record, ...reports];
    setReports(nextReports);
    persistState(nextReports, officialClosures);

    const notes = ['Saved locally as UNVERIFIED. It will never generate a safe route until verified by an authority.'];
    if (result.hadSensitiveData) {
      notes.push(`Sensitive details removed automatically: ${result.redactedKinds.join(', ')}.`);
    }
    if (result.coordinatesCoarsened) {
      notes.push(`Coordinates rounded to approximate grid (${result.record.approxLat}, ${result.record.approxLng}) to protect privacy.`);
    }
    setReportFeedback(notes.join(' '));
    setStatusMessage('New unverified community observation added to Status Board.');
    setDraft((prev) => ({
      ...prev,
      corridor: '',
      approxLat: '',
      approxLng: '',
      note: '',
      reportedPassable: false,
    }));
  };

  const handlePublishOfficial = (event) => {
    event.preventDefault();
    setAuthorityFeedback('');
    const result = publishOfficialClosure({
      actorRole,
      draft: authorityDraft,
      existingClosures: officialClosures,
      supersedesId: authorityDraft.supersedesId,
      asOfIso,
    });
    if (!result.ok) {
      setAuthorityErrors(result.errors);
      return;
    }
    setAuthorityErrors([]);
    setOfficialClosures(result.closures);
    persistState(reports, result.closures);
    setAuthorityFeedback(
      `Published locally (demo only) as ${result.published.noticeCode} (${STATUS_LABELS.get(result.published.status) || result.published.status}). Version history preserved.`,
    );
    setStatusMessage(`Official demo notice ${result.published.noticeCode} published.`);
    setAuthorityDraft((prev) => ({
      ...prev,
      corridor: '',
      summary: '',
      officialAdvisoryNote: '',
      supersedesId: '',
      linkedClusterId: '',
    }));
  };

  const handlePrefillReviewFromCluster = (cluster) => {
    const jurisdiction = JURISDICTION_MAP.get(cluster.jurisdictionId);
    setAuthorityDraft((prev) => ({
      ...prev,
      jurisdictionId: cluster.jurisdictionId,
      corridor: cluster.corridor,
      hazardType: cluster.hazardType,
      sourceUrl: jurisdiction?.portalUrl || prev.sourceUrl,
      linkedClusterId: cluster.id,
      supersedesId: cluster.matchedOfficialClosureId || '',
    }));
    setActiveTab('authority');
  };

  const handleResetDemo = () => {
    clearWorkspaceState(storageKey);
    setReports(SEED_COMMUNITY_REPORTS.map((r) => ({ ...r })));
    setOfficialClosures(SEED_OFFICIAL_CLOSURES.map((c) => ({ ...c, history: [...(c.history || [])] })));
    setStorageNotice('');
    setLoadErrorMessage('');
    setReportFeedback('');
    setAuthorityFeedback('');
    setReportErrors([]);
    setAuthorityErrors([]);
    setStatusMessage('Illustrative demo records restored.');
  };

  const activePublisherRole = AUTHORITY_ROLES.find((role) => role.id === actorRole);

  return (
    <main className="frc-page" aria-labelledby="frc-heading">
      <header className="frc-header">
        <h1 id="frc-heading">Flooded Road and Underpass Closure Verification Tool</h1>
        <p className="frc-subtitle">
          Plain-language reporting and verification workflow for waterlogged roads, submerged underpasses, and officially closed public routes. Built for low-bandwidth devices.
        </p>
        <div className="frc-meta-row">
          <span className="frc-chip">Illustrative offline demo — no live agency feed</span>
          <span className="frc-chip">Reference date: {DEFAULT_AS_OF_DATE}</span>
          <span className="frc-chip">Community stale after {COMMUNITY_STALE_HOURS}h</span>
          <span className="frc-chip">Official notices stale after {OFFICIAL_STALE_HOURS}h</span>
          <span className="frc-chip">Stale flagged: {staleCount}</span>
          <span className="frc-chip">Conflicts flagged: {conflictCount}</span>
        </div>
      </header>

      <section className="frc-warning-banner" aria-labelledby="frc-safety-heading">
        <h2 id="frc-safety-heading">Safety Warning: Never Enter Flooded Roads or Underpasses</h2>
        <ul>
          {SAFETY_WARNINGS.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </section>

      <div className="frc-state-controls">
        <label htmlFor="frc-view-state">View state (check failure &amp; fallback states):</label>
        <select
          id="frc-view-state"
          value={viewState}
          onChange={(e) => setViewState(e.target.value)}
        >
          <option value="ready">Ready (offline demo records)</option>
          <option value="loading">Loading</option>
          <option value="unavailable-source">Official source unavailable</option>
          <option value="error">Load error</option>
        </select>
        <button type="button" className="frc-btn frc-btn--secondary" onClick={handleResetDemo}>
          Reset demo data
        </button>
      </div>

      {statusMessage && (
        <p className="frc-state-banner" role="status" aria-live="polite">
          {statusMessage}
        </p>
      )}
      {(storageNotice || loadErrorMessage) && (
        <p className="frc-state-banner frc-state-banner--warn" role="status" aria-live="polite">
          {loadErrorMessage || storageNotice}
        </p>
      )}

      {viewState === 'loading' && (
        <section className="frc-state-banner" role="status" aria-live="polite">
          <h2>Loading road closure records...</h2>
          <p className="frc-note">Checking local observations and official notice snapshots. Do not enter flooded roads or underpasses while waiting.</p>
        </section>
      )}

      {viewState === 'error' && (
        <section className="frc-state-banner frc-state-banner--error" role="alert">
          <h2>Could not load closure verification records</h2>
          <p>
            Official status could not be loaded right now. Treat all waterlogged roads and submerged underpasses as unsafe and check your municipal or traffic police portal directly.
          </p>
          <div className="frc-actions">
            <button type="button" className="frc-btn" onClick={() => setViewState('ready')}>
              Retry loading offline records
            </button>
          </div>
        </section>
      )}

      {viewState === 'unavailable-source' && (
        <section className="frc-state-banner frc-state-banner--warn" role="alert">
          <h2>Official closure source is unavailable</h2>
          <p>
            Live municipal, traffic police, or disaster-management feeds are unavailable or not connected. All route advisories are blocked. You can still view official portal links and draft privacy-minimized local observations below.
          </p>
        </section>
      )}

      <div className="frc-tablist" role="tablist" aria-label="Flooded road verification sections">
        {TABS.map((tab, index) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => { tabRefs.current[index] = el; }}
              id={`frc-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={`frc-panel-${tab.id}`}
              tabIndex={isSelected ? 0 : -1}
              className="frc-tab"
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {viewState !== 'loading' && viewState !== 'error' && (
        <>
          {activeTab === 'board' && (
            <section
              id="frc-panel-board"
              role="tabpanel"
              aria-labelledby="frc-tab-board"
              className="frc-panel"
            >
              <div className="frc-card">
                <h2>Filter closures &amp; observations</h2>
                <div className="frc-grid">
                  <div className="frc-field">
                    <label htmlFor="frc-filter-q">Search corridor or notice</label>
                    <input
                      id="frc-filter-q"
                      type="search"
                      value={filters.query}
                      placeholder="e.g. underpass, subway, DEMO-MUM"
                      onChange={(e) => setFilters((prev) => ({ ...prev, query: e.target.value }))}
                    />
                  </div>
                  <div className="frc-field">
                    <label htmlFor="frc-filter-jurisdiction">Jurisdiction</label>
                    <select
                      id="frc-filter-jurisdiction"
                      value={filters.jurisdictionId}
                      onChange={(e) => setFilters((prev) => ({ ...prev, jurisdictionId: e.target.value }))}
                    >
                      <option value="all">All jurisdictions</option>
                      {JURISDICTIONS.map((j) => (
                        <option key={j.id} value={j.id}>{j.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="frc-field">
                    <label htmlFor="frc-filter-hazard">Hazard type</label>
                    <select
                      id="frc-filter-hazard"
                      value={filters.hazardType}
                      onChange={(e) => setFilters((prev) => ({ ...prev, hazardType: e.target.value }))}
                    >
                      <option value="all">All hazards</option>
                      {HAZARD_TYPES.map((h) => (
                        <option key={h.id} value={h.id}>{h.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="frc-field">
                    <label htmlFor="frc-filter-status">Status / freshness</label>
                    <select
                      id="frc-filter-status"
                      value={filters.status}
                      onChange={(e) => setFilters((prev) => ({ ...prev, status: e.target.value }))}
                    >
                      <option value="all">All statuses</option>
                      <option value="unverified">Unverified community clusters</option>
                      <option value="verified_closed">Verified closed</option>
                      <option value="verified_restricted">Verified restricted</option>
                      <option value="verified_cleared">Verified cleared</option>
                      <option value="conflicting">Conflicting updates</option>
                      <option value="stale">Stale observations/notices</option>
                      <option value="unavailable">Source unavailable</option>
                      <option value="superseded">Superseded history</option>
                    </select>
                  </div>
                </div>
                <div className="frc-actions">
                  <button type="button" className="frc-btn frc-btn--secondary" onClick={resetFilters}>
                    Reset filters
                  </button>
                </div>
              </div>

              {filteredClosures.length === 0 && filteredClusters.length === 0 && (
                <div className="frc-empty" role="status">
                  <p><strong>No matching closures or community observations.</strong></p>
                  <p className="frc-note">Absence of reports does not mean a road or underpass is dry or safe to pass.</p>
                  <button type="button" className="frc-btn frc-btn--secondary" onClick={resetFilters}>
                    Clear filters
                  </button>
                </div>
              )}

              {filteredClosures.length > 0 && (
                <div className="frc-stack">
                  <h2>Official Closure Notices (Illustrative Demo Snapshots)</h2>
                  {filteredClosures.map((closure) => {
                    const jurisdiction = JURISDICTION_MAP.get(closure.jurisdictionId);
                    const safeUrl = safeHttpUrl(closure.sourceUrl);
                    const matchedCluster = clusters.find((c) => c.matchedOfficialClosureId === closure.id);
                    const routeGuidance = evaluateRouteGuidance({
                      cluster: matchedCluster || null,
                      officialClosure: closure,
                      sourceAvailable,
                      asOfIso,
                    });
                    const cardClass =
                      closure.status === 'superseded'
                        ? 'frc-card frc-card--muted'
                        : closure.status === 'conflicting' || closure.isStale
                          ? 'frc-card frc-card--warn'
                          : 'frc-card frc-card--danger';

                    return (
                      <article key={closure.id} className={cardClass}>
                        <div className="frc-card-top">
                          <span className={statusBadgeClass(closure.status)}>
                            {STATUS_LABELS.get(closure.status) || closure.status}
                          </span>
                          <span className="frc-badge frc-badge--stale">{closure.freshness.label}</span>
                          <span className="frc-chip">{closure.noticeCode}</span>
                          <span className="frc-chip">{jurisdiction?.label || closure.jurisdictionId}</span>
                          <span className="frc-chip">Demo snapshot</span>
                        </div>
                        <h3>{closure.corridor}</h3>
                        <p>{closure.summary}</p>
                        <p className="frc-note">
                          <strong>Hazard:</strong> {HAZARD_LABELS.get(closure.hazardType) || closure.hazardType}
                          {' · '}
                          <strong>Authority:</strong> {closure.authorityName}
                          {' · '}
                          <strong>Last verified:</strong> {closure.lastVerifiedAt ? formatIstTimestamp(closure.lastVerifiedAt) : 'Unavailable'}
                        </p>
                        {safeUrl && (
                          <p className="frc-note">
                            <strong>Official source:</strong>{' '}
                            <a href={safeUrl} target="_blank" rel="noopener noreferrer">
                              {safeUrl}
                            </a>
                          </p>
                        )}
                        <div className="frc-route-block">
                          <strong>{routeGuidance.label}:</strong> {routeGuidance.reason}
                        </div>
                        {Array.isArray(closure.history) && closure.history.length > 0 && (
                          <details className="frc-details">
                            <summary>Notice history ({closure.history.length} version{closure.history.length === 1 ? '' : 's'})</summary>
                            <ul className="frc-list">
                              {closure.history.map((entry) => (
                                <li key={`${closure.id}-${entry.version}`}>
                                  <strong>{entry.version}</strong> ({formatIstTimestamp(entry.recordedAt)}) — {entry.authorityName} — {STATUS_LABELS.get(entry.status) || entry.status}: {entry.summary}
                                </li>
                              ))}
                            </ul>
                          </details>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}

              {filteredClusters.length > 0 && (
                <div className="frc-stack">
                  <h2>Clustered Community Observations (Unverified)</h2>
                  <p className="frc-note">
                    Nearby or matching reports within 500 m (approximate) or the same corridor label inside a 4-hour window are grouped to reduce duplicates. Individual conflicting observations are preserved.
                  </p>
                  {filteredClusters.map((cluster) => {
                    const jurisdiction = JURISDICTION_MAP.get(cluster.jurisdictionId);
                    const routeGuidance = evaluateRouteGuidance({
                      cluster,
                      officialClosure: null,
                      sourceAvailable,
                      asOfIso,
                    });
                    return (
                      <article
                        key={cluster.id}
                        className={`frc-card ${cluster.hasConflict || cluster.isStale ? 'frc-card--warn' : 'frc-card--danger'}`}
                      >
                        <div className="frc-card-top">
                          <span className="frc-badge frc-badge--unverified">Unverified community report</span>
                          <span className="frc-chip">
                            {cluster.reportCount} report{cluster.reportCount === 1 ? '' : 's'} clustered
                          </span>
                          <span className={`frc-badge ${cluster.isStale ? 'frc-badge--stale' : 'frc-badge--warn'}`}>
                            {cluster.freshness.label}
                          </span>
                          {cluster.hasConflict && (
                            <span className="frc-badge frc-badge--conflicting">Conflicting updates</span>
                          )}
                          <span className="frc-chip">{jurisdiction?.label || cluster.jurisdictionId}</span>
                        </div>
                        <h3>{cluster.corridor}</h3>
                        <p className="frc-note">
                          <strong>Hazard:</strong> {HAZARD_LABELS.get(cluster.hazardType) || cluster.hazardType}
                          {' · '}
                          <strong>Highest reported depth:</strong> {SEVERITY_LABELS.get(cluster.highestSeverity) || cluster.highestSeverity}
                          {' · '}
                          <strong>Latest observation:</strong> {formatIstTimestamp(cluster.latestObservedAt)}
                        </p>
                        {cluster.approxLat !== null && cluster.approxLng !== null && (
                          <p className="frc-note">
                            <strong>Approximate area (privacy-rounded):</strong> {cluster.approxLat}, {cluster.approxLng}
                          </p>
                        )}
                        <p className="frc-note"><strong>Safety warning:</strong> {cluster.safetyWarning}</p>
                        {cluster.conflictReasons.length > 0 && (
                          <ul className="frc-alert-list">
                            {cluster.conflictReasons.map((reason) => (
                              <li key={reason}><strong>Conflict:</strong> {reason}</li>
                            ))}
                          </ul>
                        )}
                        <div className="frc-route-block">
                          <strong>{routeGuidance.label}:</strong> {routeGuidance.reason}
                        </div>
                        <div className="frc-actions">
                          <button
                            type="button"
                            className="frc-btn frc-btn--secondary"
                            onClick={() => handlePrefillReviewFromCluster(cluster)}
                          >
                            Send to Authority Review
                          </button>
                        </div>
                        <details className="frc-details">
                          <summary>View individual reports in cluster ({cluster.reportCount})</summary>
                          <ul className="frc-list">
                            {cluster.reports.map((report) => (
                              <li key={report.id}>
                                {formatIstTimestamp(report.observedAt)} — {report.reportedPassable ? 'Claimed passable (unverified)' : 'Reported flooded/unsafe'} — {SEVERITY_LABELS.get(report.severity) || report.severity}: {report.note || 'No note added.'}
                              </li>
                            ))}
                          </ul>
                        </details>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {activeTab === 'report' && (
            <section
              id="frc-panel-report"
              role="tabpanel"
              aria-labelledby="frc-tab-report"
              className="frc-panel"
            >
              <form className="frc-card" onSubmit={handleSubmitReport} noValidate>
                <h2>Submit an Approximate-Location Flood Observation</h2>
                <p className="frc-note">
                  Stored locally in your browser as <strong>UNVERIFIED</strong>. Do not include names, phone numbers, email addresses, house numbers, or vehicle numbers — sensitive patterns are stripped automatically, and optional coordinates are rounded to ~1.1 km.
                </p>

                {reportErrors.length > 0 && (
                  <div className="frc-state-banner frc-state-banner--error" role="alert">
                    <strong>Please fix these fields:</strong>
                    <ul className="frc-alert-list">
                      {reportErrors.map((err) => (
                        <li key={err}>{err}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {reportFeedback && (
                  <div className="frc-state-banner frc-state-banner--warn" role="status" aria-live="polite">
                    {reportFeedback}
                  </div>
                )}

                <div className="frc-grid">
                  <div className="frc-field">
                    <label htmlFor="frc-rpt-jurisdiction">Jurisdiction</label>
                    <select
                      id="frc-rpt-jurisdiction"
                      value={draft.jurisdictionId}
                      onChange={(e) => setDraft((prev) => ({ ...prev, jurisdictionId: e.target.value }))}
                    >
                      {JURISDICTIONS.map((j) => (
                        <option key={j.id} value={j.id}>{j.label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="frc-field">
                    <label htmlFor="frc-rpt-hazard">Hazard type</label>
                    <select
                      id="frc-rpt-hazard"
                      value={draft.hazardType}
                      onChange={(e) => setDraft((prev) => ({ ...prev, hazardType: e.target.value }))}
                    >
                      {HAZARD_TYPES.map((h) => (
                        <option key={h.id} value={h.id}>{h.label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="frc-field">
                    <label htmlFor="frc-rpt-severity">Observed depth / severity</label>
                    <select
                      id="frc-rpt-severity"
                      value={draft.severity}
                      onChange={(e) => setDraft((prev) => ({ ...prev, severity: e.target.value }))}
                    >
                      {SEVERITY_LEVELS.map((s) => (
                        <option key={s.id} value={s.id}>{s.label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="frc-field">
                    <label htmlFor="frc-rpt-observed">Observed at (IST)</label>
                    <input
                      id="frc-rpt-observed"
                      type="datetime-local"
                      value={draft.observedAt}
                      onChange={(e) => setDraft((prev) => ({ ...prev, observedAt: e.target.value }))}
                    />
                  </div>
                </div>

                <div className="frc-field" style={{ marginTop: '0.85rem' }}>
                  <label htmlFor="frc-rpt-corridor">Approximate road, landmark, or underpass</label>
                  <input
                    id="frc-rpt-corridor"
                    type="text"
                    value={draft.corridor}
                    placeholder="e.g. Market Railway Underpass North Approach"
                    onChange={(e) => setDraft((prev) => ({ ...prev, corridor: e.target.value }))}
                  />
                </div>

                <div className="frc-grid" style={{ marginTop: '0.85rem' }}>
                  <div className="frc-field">
                    <label htmlFor="frc-rpt-lat">Optional approx. latitude (rounded to 0.01°)</label>
                    <input
                      id="frc-rpt-lat"
                      type="text"
                      inputMode="decimal"
                      value={draft.approxLat}
                      placeholder="e.g. 19.04"
                      onChange={(e) => setDraft((prev) => ({ ...prev, approxLat: e.target.value }))}
                    />
                  </div>
                  <div className="frc-field">
                    <label htmlFor="frc-rpt-lng">Optional approx. longitude (rounded to 0.01°)</label>
                    <input
                      id="frc-rpt-lng"
                      type="text"
                      inputMode="decimal"
                      value={draft.approxLng}
                      placeholder="e.g. 72.86"
                      onChange={(e) => setDraft((prev) => ({ ...prev, approxLng: e.target.value }))}
                    />
                  </div>
                </div>

                <div className="frc-field" style={{ marginTop: '0.85rem' }}>
                  <label htmlFor="frc-rpt-note">Short safety observation (no personal data)</label>
                  <textarea
                    id="frc-rpt-note"
                    rows={3}
                    value={draft.note}
                    placeholder="Observed from a safe, dry spot. Describe visible water depth markers or barricades."
                    onChange={(e) => setDraft((prev) => ({ ...prev, note: e.target.value }))}
                  />
                </div>

                <label className="frc-checkbox" style={{ marginTop: '0.75rem' }}>
                  <input
                    type="checkbox"
                    checked={draft.reportedPassable}
                    onChange={(e) => setDraft((prev) => ({ ...prev, reportedPassable: e.target.checked }))}
                  />
                  Observer thinks a lane looked passable (still unverified — never generates a safe route)
                </label>

                <div className="frc-actions">
                  <button type="submit" className="frc-btn">Save unverified report locally</button>
                </div>
              </form>
            </section>
          )}

          {activeTab === 'authority' && (
            <section
              id="frc-panel-authority"
              role="tabpanel"
              aria-labelledby="frc-tab-authority"
              className="frc-panel"
            >
              <div className="frc-card">
                <h2>Official Closure Verification &amp; Publishing (Local Demo Simulation)</h2>
                <p className="frc-note">
                  Only traffic, municipal, highway, or disaster-management authority roles can publish official closure notices. This local simulation does <strong>not</strong> transmit updates to any government agency.
                </p>

                <div className="frc-field" style={{ maxWidth: 420, marginBottom: '0.9rem' }}>
                  <label htmlFor="frc-actor-role">Simulated reviewer role</label>
                  <select
                    id="frc-actor-role"
                    value={actorRole}
                    onChange={(e) => {
                      setActorRole(e.target.value);
                      setAuthorityErrors([]);
                      setAuthorityFeedback('');
                    }}
                  >
                    {AUTHORITY_ROLES.map((role) => (
                      <option key={role.id} value={role.id}>{role.label}</option>
                    ))}
                  </select>
                </div>

                {!activePublisherRole?.canPublish && (
                  <p className="frc-state-banner frc-state-banner--warn" role="status">
                    Read-only mode: Community viewers cannot publish official closures. Select an authority role above to test the verification workflow.
                  </p>
                )}

                {authorityErrors.length > 0 && (
                  <div className="frc-state-banner frc-state-banner--error" role="alert">
                    <ul className="frc-alert-list">
                      {authorityErrors.map((err) => (
                        <li key={err}>{err}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {authorityFeedback && (
                  <div className="frc-state-banner" role="status" aria-live="polite">
                    {authorityFeedback}
                  </div>
                )}

                <form onSubmit={handlePublishOfficial} noValidate>
                  <div className="frc-grid">
                    <div className="frc-field">
                      <label htmlFor="frc-off-jurisdiction">Jurisdiction</label>
                      <select
                        id="frc-off-jurisdiction"
                        value={authorityDraft.jurisdictionId}
                        onChange={(e) => {
                          const nextJ = JURISDICTION_MAP.get(e.target.value);
                          setAuthorityDraft((prev) => ({
                            ...prev,
                            jurisdictionId: e.target.value,
                            sourceUrl: nextJ?.portalUrl || prev.sourceUrl,
                          }));
                        }}
                      >
                        {JURISDICTIONS.map((j) => (
                          <option key={j.id} value={j.id}>{j.label}</option>
                        ))}
                      </select>
                    </div>
                    <div className="frc-field">
                      <label htmlFor="frc-off-hazard">Hazard type</label>
                      <select
                        id="frc-off-hazard"
                        value={authorityDraft.hazardType}
                        onChange={(e) => setAuthorityDraft((prev) => ({ ...prev, hazardType: e.target.value }))}
                      >
                        {HAZARD_TYPES.map((h) => (
                          <option key={h.id} value={h.id}>{h.label}</option>
                        ))}
                      </select>
                    </div>
                    <div className="frc-field">
                      <label htmlFor="frc-off-status">Verification decision</label>
                      <select
                        id="frc-off-status"
                        value={authorityDraft.status}
                        onChange={(e) => setAuthorityDraft((prev) => ({ ...prev, status: e.target.value }))}
                      >
                        {OFFICIAL_CLOSURE_STATUSES.filter((s) => s.id !== 'superseded').map((s) => (
                          <option key={s.id} value={s.id}>{s.label}</option>
                        ))}
                      </select>
                    </div>
                    <div className="frc-field">
                      <label htmlFor="frc-off-supersedes">Supersede existing notice (optional)</label>
                      <select
                        id="frc-off-supersedes"
                        value={authorityDraft.supersedesId}
                        onChange={(e) => setAuthorityDraft((prev) => ({ ...prev, supersedesId: e.target.value }))}
                      >
                        <option value="">None (new notice)</option>
                        {officialClosures
                          .filter((c) => c.status !== 'superseded')
                          .map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.noticeCode} — {c.corridor}
                            </option>
                          ))}
                      </select>
                    </div>
                  </div>

                  <div className="frc-grid" style={{ marginTop: '0.85rem' }}>
                    <div className="frc-field">
                      <label htmlFor="frc-off-corridor">Corridor / underpass name</label>
                      <input
                        id="frc-off-corridor"
                        type="text"
                        value={authorityDraft.corridor}
                        onChange={(e) => setAuthorityDraft((prev) => ({ ...prev, corridor: e.target.value }))}
                      />
                    </div>
                    <div className="frc-field">
                      <label htmlFor="frc-off-authority">Verifying authority name</label>
                      <input
                        id="frc-off-authority"
                        type="text"
                        placeholder="e.g. Municipal Traffic Desk"
                        value={authorityDraft.authorityName}
                        onChange={(e) => setAuthorityDraft((prev) => ({ ...prev, authorityName: e.target.value }))}
                      />
                    </div>
                  </div>

                  <div className="frc-field" style={{ marginTop: '0.85rem' }}>
                    <label htmlFor="frc-off-url">Official source URL (https:// required)</label>
                    <input
                      id="frc-off-url"
                      type="url"
                      value={authorityDraft.sourceUrl}
                      onChange={(e) => setAuthorityDraft((prev) => ({ ...prev, sourceUrl: e.target.value }))}
                    />
                  </div>

                  <div className="frc-field" style={{ marginTop: '0.85rem' }}>
                    <label htmlFor="frc-off-summary">Verification summary</label>
                    <textarea
                      id="frc-off-summary"
                      rows={3}
                      value={authorityDraft.summary}
                      onChange={(e) => setAuthorityDraft((prev) => ({ ...prev, summary: e.target.value }))}
                    />
                  </div>

                  <div className="frc-field" style={{ marginTop: '0.85rem' }}>
                    <label htmlFor="frc-off-advisory">Official signage / advisory note (optional)</label>
                    <input
                      id="frc-off-advisory"
                      type="text"
                      placeholder="Follow on-site traffic barricades; do not invent routes."
                      value={authorityDraft.officialAdvisoryNote}
                      onChange={(e) => setAuthorityDraft((prev) => ({ ...prev, officialAdvisoryNote: e.target.value }))}
                    />
                  </div>

                  <div className="frc-actions">
                    <button type="submit" className="frc-btn">
                      Publish official notice (demo)
                    </button>
                  </div>
                </form>
              </div>
            </section>
          )}

          {activeTab === 'sources' && (
            <section
              id="frc-panel-sources"
              role="tabpanel"
              aria-labelledby="frc-tab-sources"
              className="frc-panel"
            >
              <div className="frc-card">
                <h2>Established Emergency Lines (Confirm Locally)</h2>
                <p className="frc-note">
                  Only widely established national codes are listed. Local control-room numbers, office hours, and restoration timelines are intentionally omitted because they cannot be verified offline.
                </p>
                <ul className="frc-list">
                  {VERIFIED_EMERGENCY_LINES.map((line) => (
                    <li key={line.number}>
                      <strong>{line.number}</strong> — {line.label}: {line.scope}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="frc-card">
                <h2>Official Guidance &amp; Portal Sources</h2>
                <div className="frc-grid">
                  {OFFICIAL_SOURCES.map((source) => {
                    const href = safeHttpUrl(source.url);
                    return (
                      <article key={source.id} className="frc-card">
                        <div className="frc-card-top">
                          <span className="frc-badge frc-badge--verified">{source.verificationStatus}</span>
                          <span className="frc-chip">Last verified: {source.lastVerifiedDate}</span>
                        </div>
                        <h3>{source.title}</h3>
                        <p className="frc-note"><strong>Authority:</strong> {source.authority}</p>
                        <p className="frc-note"><strong>Jurisdiction:</strong> {source.jurisdiction}</p>
                        <p>{source.purpose}</p>
                        <p className="frc-note"><strong>Limitation:</strong> {source.limitations}</p>
                        {href && (
                          <p className="frc-note">
                            <a href={href} target="_blank" rel="noopener noreferrer">
                              {href}
                            </a>
                          </p>
                        )}
                      </article>
                    );
                  })}
                </div>
              </div>

              <div className="frc-card">
                <h2>Source Ownership, Update Process &amp; Limitations</h2>
                <ul className="frc-list">
                  <li><strong>Source ownership:</strong> Road closure decisions and barricading orders are owned by the respective Municipal Corporation / ULB, State PWD, NHAI, Traffic Police, or District Disaster Management Authority (DDMA).</li>
                  <li><strong>Update process:</strong> Community observations enter as unverified local drafts, cluster automatically within 500 m or matching corridor labels over 4 hours, and remain flagged stale after {COMMUNITY_STALE_HOURS} hours. Official notices require an authority role, valid HTTPS source URL, and supersede prior active notices while keeping version history; official notices are flagged stale after {OFFICIAL_STALE_HOURS} hours.</li>
                  <li><strong>Limitations:</strong> This build contains illustrative offline demo snapshots only. It does not connect to live municipal, traffic, police, or weather APIs, does not send complaints to authorities, and never generates safe routes.</li>
                </ul>
              </div>
            </section>
          )}
        </>
      )}
    </main>
  );
}
