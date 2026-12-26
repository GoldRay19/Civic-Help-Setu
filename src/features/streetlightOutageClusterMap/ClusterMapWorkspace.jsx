import { useMemo, useState } from 'react';
import {
  CHECKLIST_GROUPS,
  CORRECTION_REASONS,
  CRITICAL_ZONES,
  DEFAULT_REFERENCE_DATE,
  DOCUMENT_CATEGORIES,
  FOLLOW_UP_MILESTONES,
  INITIAL_OBSERVATIONS,
  JURISDICTION_PROFILES,
  MODULE_VERSION,
  OFFICIAL_SOURCES,
  RESPONSIBLE_AUTHORITIES,
  SAMPLE_CLUSTERS,
  VALID_STAGE_TRANSITIONS,
  WORKFLOW_STAGES,
} from './catalog.js';
import {
  buildChecklistExport,
  calculateChecklistProgress,
  compareRuleVersions,
  createCorrectionDraft,
  createResidentObservation,
  enrichClusters,
  evaluateSourceFreshness,
  filterClusters,
  getStageMeta,
  resolveJurisdictionRule,
  transitionClusterStage,
} from './clusterEngine.js';
import { isSafeOfficialUrl, validateSafeText } from './privacy.js';
import './clusterMap.css';

const TABS = Object.freeze([
  { id: 'official', label: 'Official Disclosures & Sources' },
  { id: 'observations', label: 'Resident Observations (Unverified)' },
  { id: 'private', label: 'Private Notes & Checklist' },
  { id: 'correction', label: 'Report Correction / Stale Source' },
]);

const FRESHNESS_LABELS = Object.freeze({
  fresh: 'Fresh',
  aging: 'Aging',
  stale: 'Stale',
  conflicting: 'Conflicting',
  unavailable: 'Source unavailable',
  unverified: 'Unverified date',
});

const INITIAL_FILTERS = Object.freeze({
  query: '',
  jurisdictionId: 'all',
  stage: 'all',
  criticalZone: 'all',
  freshness: 'all',
});

function freshnessBadgeClass(status) {
  return `slcm-badge slcm-badge-${FRESHNESS_LABELS[status] ? status : 'unverified'}`;
}

function stageTone(stage) {
  if (stage === 'escalated') return '#b91c1c';
  if (stage === 'verified_restored') return '#15803d';
  if (stage === 'restoration_claimed') return '#1d4ed8';
  if (stage === 'commitment_issued') return '#0f766e';
  return '#b45309';
}

export default function ClusterMapWorkspace({
  initialLoadState = 'ready',
  initialError = '',
  sourceUnavailable = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
  onRetry = null,
} = {}) {
  const [loadState, setLoadState] = useState(initialLoadState);
  const [loadError, setLoadError] = useState(initialError);
  const [simulateUnavailable, setSimulateUnavailable] = useState(sourceUnavailable);

  const [selectedJurisdictionId, setSelectedJurisdictionId] = useState('ulb-standard');
  const [selectedVersionId, setSelectedVersionId] = useState(null);
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [viewMode, setViewMode] = useState('map');
  const [activeTab, setActiveTab] = useState('official');

  const [clusters, setClusters] = useState(() => SAMPLE_CLUSTERS.map((c) => ({ ...c, history: [...c.history] })));
  const [selectedClusterId, setSelectedClusterId] = useState(SAMPLE_CLUSTERS[0].id);
  const [observations, setObservations] = useState(() => INITIAL_OBSERVATIONS.map((o) => ({ ...o })));
  const [checkedMap, setCheckedMap] = useState({});
  const [privateNote, setPrivateNote] = useState('');
  const [privateNoteError, setPrivateNoteError] = useState('');
  const [correctionDrafts, setCorrectionDrafts] = useState([]);

  const [statusMessage, setStatusMessage] = useState('');
  const [transitionStage, setTransitionStage] = useState('');
  const [transitionNote, setTransitionNote] = useState('');
  const [transitionError, setTransitionError] = useState('');

  const [obsForm, setObsForm] = useState({
    clusterId: SAMPLE_CLUSTERS[0].id,
    ward: 'Ward 1',
    feeder: 'Feeder F-11',
    approxGrid: 'Sector W1-A2 (~100m grid)',
    lightState: 'off',
    note: '',
  });
  const [obsError, setObsError] = useState('');

  const [corrForm, setCorrForm] = useState({
    reasonId: CORRECTION_REASONS[0].id,
    targetRef: 'src-ulb-sla-v1',
    details: '',
  });
  const [corrError, setCorrError] = useState('');

  const resolvedRule = useMemo(
    () => resolveJurisdictionRule(JURISDICTION_PROFILES, selectedJurisdictionId, selectedVersionId),
    [selectedJurisdictionId, selectedVersionId]
  );

  const effectiveSources = useMemo(
    () =>
      OFFICIAL_SOURCES.map((source) =>
        simulateUnavailable ? { ...source, availability: 'unavailable' } : source
      ),
    [simulateUnavailable]
  );

  const evaluatedSources = useMemo(
    () =>
      effectiveSources.map((source) => ({
        ...source,
        freshness: evaluateSourceFreshness(source, referenceDate),
      })),
    [effectiveSources, referenceDate]
  );

  const unavailableSourceCount = evaluatedSources.filter((s) => s.freshness.status === 'unavailable').length;
  const staleOrConflictCount = evaluatedSources.filter(
    (s) => s.freshness.status === 'stale' || s.freshness.status === 'conflicting'
  ).length;

  const enrichedClusters = useMemo(
    () => enrichClusters(clusters, observations, effectiveSources, referenceDate, resolvedRule?.rule),
    [clusters, observations, effectiveSources, referenceDate, resolvedRule]
  );

  const filteredClusters = useMemo(
    () => filterClusters(enrichedClusters, filters),
    [enrichedClusters, filters]
  );

  const selectedCluster = useMemo(
    () => enrichedClusters.find((c) => c.id === selectedClusterId) || filteredClusters[0] || null,
    [enrichedClusters, filteredClusters, selectedClusterId]
  );

  const ruleDiffs = useMemo(
    () => compareRuleVersions(resolvedRule?.priorRule, resolvedRule?.rule),
    [resolvedRule]
  );

  const progress = useMemo(() => calculateChecklistProgress(checkedMap), [checkedMap]);

  const exportText = useMemo(
    () =>
      buildChecklistExport({
        jurisdictionName: resolvedRule?.profile?.name,
        ruleVersion: resolvedRule?.rule?.version,
        selectedCluster,
        checkedMap,
        privateNote,
        correctionDrafts,
      }),
    [resolvedRule, selectedCluster, checkedMap, privateNote, correctionDrafts]
  );

  const allowedNextStages = selectedCluster ? VALID_STAGE_TRANSITIONS[selectedCluster.stage] || [] : [];

  function handleRetry() {
    if (onRetry) {
      onRetry();
      return;
    }
    setLoadError('');
    setLoadState('ready');
    setStatusMessage('Monitoring workspace reloaded with verified baseline catalog.');
  }

  function handleJurisdictionChange(nextId) {
    setSelectedJurisdictionId(nextId);
    setSelectedVersionId(null);
    setStatusMessage('Updated jurisdiction rule profile.');
  }

  function handleFilterChange(key, value) {
    setFilters((prev) => ({ ...prev, [key]: value }));
  }

  function handleResetFilters() {
    setFilters(INITIAL_FILTERS);
    setStatusMessage('All search and filter controls reset.');
  }

  function handleSelectCluster(clusterId) {
    setSelectedClusterId(clusterId);
    setObsForm((prev) => ({ ...prev, clusterId }));
    setTransitionStage('');
    setTransitionError('');
    setStatusMessage(`Selected cluster ${clusterId}.`);
  }

  function handleTransitionSubmit(event) {
    event.preventDefault();
    if (!selectedCluster) return;
    const target = transitionStage || allowedNextStages[0];
    const result = transitionClusterStage(selectedCluster, target, {
      layer: 'official',
      note: transitionNote,
      at: referenceDate,
    });
    if (!result.ok) {
      setTransitionError(result.error);
      return;
    }
    setTransitionError('');
    setClusters((prev) => prev.map((item) => (item.id === selectedCluster.id ? result.cluster : item)));
    setTransitionNote('');
    setTransitionStage('');
    setStatusMessage(
      `Updated illustrative workflow status for ${selectedCluster.id} to ${getStageMeta(target).label}.`
    );
  }

  function handleObservationSubmit(event) {
    event.preventDefault();
    const result = createResidentObservation(
      {
        ...obsForm,
        jurisdictionId: selectedJurisdictionId,
      },
      { existingCount: observations.length, today: referenceDate }
    );
    if (!result.ok) {
      setObsError(result.error);
      return;
    }
    setObsError('');
    setObservations((prev) => [result.observation, ...prev]);
    setObsForm((prev) => ({ ...prev, note: '' }));
    setStatusMessage(
      `Added unverified resident observation ${result.observation.id}. It is NOT presented as an official finding.`
    );
  }

  function handlePrivateNoteChange(value) {
    setPrivateNote(value);
    const check = validateSafeText(value, { label: 'Private note', required: false, maxLength: 600 });
    setPrivateNoteError(check.ok ? '' : check.error);
  }

  function handleCorrectionSubmit(event) {
    event.preventDefault();
    const result = createCorrectionDraft(corrForm, {
      existingCount: correctionDrafts.length,
      today: referenceDate,
    });
    if (!result.ok) {
      setCorrError(result.error);
      return;
    }
    setCorrError('');
    setCorrectionDrafts((prev) => [result.draft, ...prev]);
    setCorrForm((prev) => ({ ...prev, details: '' }));
    setStatusMessage(
      `Saved local correction draft ${result.draft.id}. Submit official requests directly to the competent authority.`
    );
  }

  function handlePrintChecklist() {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
    setStatusMessage('Opened printable checklist view.');
  }

  function handleDownloadChecklist() {
    if (typeof window === 'undefined' || typeof Blob === 'undefined' || typeof URL.createObjectURL !== 'function') {
      return;
    }
    const blob = new Blob([exportText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'streetlight-outage-checklist.txt';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setStatusMessage('Exported checklist summary as streetlight-outage-checklist.txt.');
  }

  async function handleCopySummary() {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(exportText);
        setStatusMessage('Checklist summary copied to clipboard.');
      } else {
        setStatusMessage('Clipboard unavailable in this browser; use Export checklist instead.');
      }
    } catch {
      setStatusMessage('Could not copy automatically; use Export checklist instead.');
    }
  }

  function handleTabKeyDown(event, index) {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const delta = event.key === 'ArrowRight' ? 1 : -1;
    const nextIndex = (index + delta + TABS.length) % TABS.length;
    setActiveTab(TABS[nextIndex].id);
  }

  return (
    <main className="slcm-root" aria-labelledby="slcm-heading">
      <a className="slcm-skip-link" href="#slcm-main-content">
        Skip to monitoring map content
      </a>

      <header className="slcm-card slcm-header">
        <p className="slcm-muted" style={{ margin: '0 0 0.25rem' }}>
          Civic Help Setu · Workflow Module v{MODULE_VERSION} · Reference date {referenceDate}
        </p>
        <h1 id="slcm-heading">Municipal Streetlight Outage Cluster &amp; Repair Commitment Monitoring Map</h1>
        <p className="slcm-subtitle">
          Discover official public-lighting records, compare versioned jurisdiction rules, separate official disclosures
          from unverified resident observations, and prepare a privacy-safe follow-up checklist.
        </p>
        <div className="slcm-banner slcm-banner-info" role="note">
          <strong>Important authority &amp; sample notice:</strong> Cluster records on this page are{' '}
          <strong>illustrative workflow examples</strong> — not live municipal telemetry. Direct all formal complaints,
          repair disputes, appeals, and RTI filings to your competent municipal authority or verified official portal.
        </div>
      </header>

      <div aria-live="polite" className="slcm-muted" style={{ minHeight: '1.4rem', marginBottom: '0.35rem' }}>
        {statusMessage}
      </div>

      {loadState === 'loading' && (
        <section className="slcm-card" role="status" aria-busy="true" aria-label="Loading monitoring map">
          <h2>Loading streetlight monitoring data…</h2>
          <p className="slcm-muted">
            Checking official source references, jurisdiction rule versions, and outage cluster records.
          </p>
        </section>
      )}

      {loadState === 'error' && (
        <section className="slcm-card slcm-banner slcm-banner-error" role="alert">
          <h2 style={{ marginTop: 0 }}>Could not load streetlight monitoring data</h2>
          <p>{loadError || 'An unexpected error interrupted loading the monitoring catalog. No data was modified.'}</p>
          <button type="button" className="slcm-btn" onClick={handleRetry}>
            Try again
          </button>
        </section>
      )}

      {loadState === 'ready' && (
        <div id="slcm-main-content">
          {(simulateUnavailable || unavailableSourceCount > 0) && (
            <section className="slcm-banner slcm-banner-error" role="status" aria-label="Unavailable official sources">
              <strong>Unavailable official source detected ({unavailableSourceCount}):</strong>{' '}
              {simulateUnavailable
                ? 'All sources are currently simulated as unavailable. Showing last-verified local reference dates only — confirm live status directly with your municipal authority.'
                : 'One or more feeds cannot be verified right now. Do not treat contractor closures as verified until confirmed by the competent authority.'}
            </section>
          )}

          {staleOrConflictCount > 0 && (
            <section className="slcm-banner slcm-banner-warn" role="status">
              <strong>Source freshness alert:</strong> {staleOrConflictCount} reference record(s) are flagged as{' '}
              <strong>stale</strong> or <strong>conflicting</strong>. Review the Official Disclosures tab before acting
              on any guidance.
            </section>
          )}

          {/* Jurisdiction Rule Configuration & Versioned Guidance */}
          <section className="slcm-card" aria-labelledby="slcm-rules-heading">
            <div className="slcm-row" style={{ justifyContent: 'space-between' }}>
              <h2 id="slcm-rules-heading" style={{ margin: 0 }}>
                1. Jurisdiction Rule Profile &amp; Versioned Guidance
              </h2>
              <div className="slcm-row">
                <button
                  type="button"
                  className="slcm-btn slcm-btn-secondary"
                  aria-pressed={simulateUnavailable}
                  onClick={() => setSimulateUnavailable((prev) => !prev)}
                >
                  {simulateUnavailable ? 'Restore source availability' : 'Preview unavailable-source state'}
                </button>
              </div>
            </div>

            <div className="slcm-grid" style={{ marginTop: '0.85rem' }}>
              <div className="slcm-field">
                <label htmlFor="slcm-jurisdiction">Jurisdiction profile</label>
                <select
                  id="slcm-jurisdiction"
                  value={selectedJurisdictionId}
                  onChange={(e) => handleJurisdictionChange(e.target.value)}
                >
                  {JURISDICTION_PROFILES.map((profile) => (
                    <option key={profile.id} value={profile.id}>
                      {profile.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="slcm-field">
                <label htmlFor="slcm-rule-version">Guidance version</label>
                <select
                  id="slcm-rule-version"
                  value={resolvedRule?.rule?.version || ''}
                  onChange={(e) => setSelectedVersionId(e.target.value)}
                >
                  {(resolvedRule?.profile?.versions || []).map((v) => (
                    <option key={v.version} value={v.version}>
                      {v.version} ({v.status} · effective {v.effectiveDate})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {resolvedRule && (
              <div className="slcm-grid-2" style={{ marginTop: '0.9rem' }}>
                <div className="slcm-list-item">
                  <p style={{ margin: 0 }}>
                    <strong>Scope:</strong> {resolvedRule.profile.scope}
                  </p>
                  <p style={{ margin: '0.35rem 0 0' }}>
                    <strong>Active rule parameters ({resolvedRule.rule.version}):</strong> Cluster threshold{' '}
                    <strong>{resolvedRule.rule.clusterThreshold}</strong> · Repeat window{' '}
                    <strong>{resolvedRule.rule.repeatWindowDays} days</strong> · Critical-zone tagging{' '}
                    <strong>{resolvedRule.rule.requiresCriticalZoneTag ? 'Required' : 'Optional'}</strong>
                  </p>
                  <p className="slcm-muted" style={{ margin: '0.35rem 0 0' }}>
                    {resolvedRule.rule.escalationNote}
                  </p>
                </div>

                <div className="slcm-list-item">
                  <strong>Version comparison ({resolvedRule.priorRule?.version || 'n/a'} → {resolvedRule.rule.version})</strong>
                  {ruleDiffs.length === 0 ? (
                    <p className="slcm-muted" style={{ margin: '0.35rem 0 0' }}>No rule differences recorded.</p>
                  ) : (
                    <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.2rem' }}>
                      {ruleDiffs.map((diff) => (
                        <li key={diff.field}>
                          <strong>{diff.field}:</strong> {diff.from} → {diff.to}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* Search, Filters & View Toggle */}
          <section className="slcm-card" aria-labelledby="slcm-filter-heading">
            <div className="slcm-row" style={{ justifyContent: 'space-between' }}>
              <h2 id="slcm-filter-heading" style={{ margin: 0 }}>
                2. Outage Cluster &amp; Repair Commitment Monitoring Map
              </h2>
              <div className="slcm-row" role="group" aria-label="View mode">
                <button
                  type="button"
                  className="slcm-btn"
                  aria-pressed={viewMode === 'map'}
                  onClick={() => setViewMode('map')}
                >
                  Monitoring map
                </button>
                <button
                  type="button"
                  className="slcm-btn"
                  aria-pressed={viewMode === 'list'}
                  onClick={() => setViewMode('list')}
                >
                  Accessible table
                </button>
              </div>
            </div>

            <div className="slcm-grid" style={{ marginTop: '0.85rem' }}>
              <div className="slcm-field">
                <label htmlFor="slcm-search">Search clusters, wards, or feeders</label>
                <input
                  id="slcm-search"
                  type="search"
                  value={filters.query}
                  placeholder="e.g. Feeder F-11, school, Ward 2"
                  onChange={(e) => handleFilterChange('query', e.target.value)}
                />
              </div>
              <div className="slcm-field">
                <label htmlFor="slcm-filter-stage">Workflow stage</label>
                <select
                  id="slcm-filter-stage"
                  value={filters.stage}
                  onChange={(e) => handleFilterChange('stage', e.target.value)}
                >
                  <option value="all">All stages</option>
                  {WORKFLOW_STAGES.map((stage) => (
                    <option key={stage.id} value={stage.id}>
                      {stage.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="slcm-field">
                <label htmlFor="slcm-filter-zone">Critical zone</label>
                <select
                  id="slcm-filter-zone"
                  value={filters.criticalZone}
                  onChange={(e) => handleFilterChange('criticalZone', e.target.value)}
                >
                  <option value="all">All zones</option>
                  {CRITICAL_ZONES.map((zone) => (
                    <option key={zone.id} value={zone.id}>
                      {zone.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="slcm-field">
                <label htmlFor="slcm-filter-freshness">Source freshness</label>
                <select
                  id="slcm-filter-freshness"
                  value={filters.freshness}
                  onChange={(e) => handleFilterChange('freshness', e.target.value)}
                >
                  <option value="all">All source states</option>
                  <option value="fresh">Fresh</option>
                  <option value="aging">Aging</option>
                  <option value="stale">Stale</option>
                  <option value="conflicting">Conflicting</option>
                  <option value="unavailable">Source unavailable</option>
                </select>
              </div>
            </div>

            <div className="slcm-row" style={{ marginTop: '0.7rem', justifyContent: 'space-between' }}>
              <p className="slcm-muted" style={{ margin: 0 }}>
                Showing <strong>{filteredClusters.length}</strong> of {enrichedClusters.length} illustrative cluster
                record(s). Exact doorstep coordinates are hidden (~100m sector grid only).
              </p>
              <button type="button" className="slcm-btn slcm-btn-secondary" onClick={handleResetFilters}>
                Reset filters
              </button>
            </div>

            {filteredClusters.length === 0 ? (
              <div className="slcm-list-item" role="status" style={{ marginTop: '0.85rem' }}>
                <h3 style={{ marginTop: 0 }}>No matching outage clusters</h3>
                <p className="slcm-muted">
                  No clusters matched your current search or filter combination. Try resetting filters to inspect all
                  illustrative monitoring records.
                </p>
                <button type="button" className="slcm-btn" onClick={handleResetFilters}>
                  Show all clusters
                </button>
              </div>
            ) : viewMode === 'map' ? (
              <div className="slcm-map-wrap" style={{ marginTop: '0.85rem' }}>
                <svg
                  className="slcm-map-svg"
                  viewBox="0 0 100 60"
                  role="img"
                  aria-label="Schematic municipal streetlight corridor map showing approximate ~100m sector clusters"
                >
                  <title>Municipal Streetlight Outage Cluster Schematic Grid</title>
                  <rect x="0" y="0" width="100" height="60" fill="#e2e8f0" />
                  {[20, 40, 60, 80].map((x) => (
                    <line key={`v-${x}`} x1={x} y1="0" x2={x} y2="60" stroke="#cbd5e1" strokeWidth="0.4" />
                  ))}
                  {[15, 30, 45].map((y) => (
                    <line key={`h-${y}`} x1="0" y1={y} x2="100" y2={y} stroke="#cbd5e1" strokeWidth="0.4" />
                  ))}
                  <path d="M 8 22 L 92 22 M 50 6 L 50 54 M 15 44 L 85 36" stroke="#94a3b8" strokeWidth="1.2" fill="none" />
                  {filteredClusters.map((cluster) => {
                    const isSelected = selectedCluster?.id === cluster.id;
                    const radius = Math.min(7, 3.2 + (cluster.affectedPolesCount + cluster.unverifiedCount) * 0.4);
                    return (
                      <g key={cluster.id}>
                        <circle
                          cx={cluster.mapX}
                          cy={cluster.mapY}
                          r={radius + (isSelected ? 1.5 : 0)}
                          fill={stageTone(cluster.stage)}
                          fillOpacity={isSelected ? 0.95 : 0.78}
                          stroke={isSelected ? '#0f172a' : '#ffffff'}
                          strokeWidth={isSelected ? 1.1 : 0.6}
                        />
                        <text
                          x={cluster.mapX}
                          y={cluster.mapY + 1.1}
                          textAnchor="middle"
                          fontSize="3.1"
                          fontWeight="700"
                          fill="#ffffff"
                        >
                          {cluster.affectedPolesCount}
                        </text>
                        <text
                          x={cluster.mapX}
                          y={cluster.mapY + radius + 4.2}
                          textAnchor="middle"
                          fontSize="2.7"
                          fontWeight="600"
                          fill="#0f172a"
                        >
                          {cluster.id}
                        </text>
                      </g>
                    );
                  })}
                </svg>

                <div className="slcm-map-markers" role="group" aria-label="Select outage cluster on map">
                  {filteredClusters.map((cluster) => (
                    <button
                      key={cluster.id}
                      type="button"
                      className="slcm-marker-btn"
                      aria-pressed={selectedCluster?.id === cluster.id}
                      aria-label={`${cluster.id}: ${cluster.title}, ${cluster.stageMeta.label}, ${cluster.freshness.status} source`}
                      onClick={() => handleSelectCluster(cluster.id)}
                    >
                      <span>{cluster.id}</span>
                      <span>· {cluster.ward}</span>
                      <span className={freshnessBadgeClass(cluster.freshness.status)}>
                        {FRESHNESS_LABELS[cluster.freshness.status]}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="slcm-table-scroll" style={{ marginTop: '0.85rem' }}>
                <table className="slcm-table">
                  <caption>Illustrative outage clusters and repair commitment status</caption>
                  <thead>
                    <tr>
                      <th scope="col">Cluster</th>
                      <th scope="col">Approximate location</th>
                      <th scope="col">Workflow status</th>
                      <th scope="col">Source state</th>
                      <th scope="col">Observations (unverified)</th>
                      <th scope="col">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredClusters.map((cluster) => (
                      <tr key={cluster.id}>
                        <td>
                          <strong>{cluster.id}</strong>
                          <div>{cluster.title}</div>
                        </td>
                        <td>
                          {cluster.ward} · {cluster.feeder}
                          <div className="slcm-muted">{cluster.approxGrid}</div>
                        </td>
                        <td>{cluster.stageMeta.label}</td>
                        <td>
                          <span className={freshnessBadgeClass(cluster.freshness.status)}>
                            {FRESHNESS_LABELS[cluster.freshness.status]}
                          </span>
                        </td>
                        <td>{cluster.unverifiedCount} unverified</td>
                        <td>
                          <button
                            type="button"
                            className="slcm-btn slcm-btn-secondary"
                            aria-pressed={selectedCluster?.id === cluster.id}
                            onClick={() => handleSelectCluster(cluster.id)}
                          >
                            {selectedCluster?.id === cluster.id ? 'Selected' : 'Inspect'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Selected Cluster Detail & Status History */}
          {selectedCluster && (
            <section className="slcm-card" aria-labelledby="slcm-selected-heading">
              <div className="slcm-row" style={{ justifyContent: 'space-between' }}>
                <h2 id="slcm-selected-heading" style={{ margin: 0 }}>
                  Selected Cluster: {selectedCluster.id} — {selectedCluster.title}
                </h2>
                <div className="slcm-row">
                  <span className="slcm-badge slcm-badge-official">Illustrative Official Record</span>
                  <span className={freshnessBadgeClass(selectedCluster.freshness.status)}>
                    {FRESHNESS_LABELS[selectedCluster.freshness.status]}
                  </span>
                </div>
              </div>

              <div className="slcm-grid" style={{ marginTop: '0.75rem' }}>
                <div className="slcm-list-item">
                  <strong>Location (privacy-safe grid)</strong>
                  <p style={{ margin: '0.2rem 0 0' }}>
                    {selectedCluster.ward} · {selectedCluster.feeder}
                    <br />
                    {selectedCluster.approxGrid}
                  </p>
                </div>
                <div className="slcm-list-item">
                  <strong>Workflow status</strong>
                  <p style={{ margin: '0.2rem 0 0' }}>
                    {selectedCluster.stageMeta.label}
                    <br />
                    <span className="slcm-muted">Owner: {selectedCluster.stageMeta.owner}</span>
                  </p>
                </div>
                <div className="slcm-list-item">
                  <strong>Cluster threshold check</strong>
                  <p style={{ margin: '0.2rem 0 0' }}>
                    {selectedCluster.affectedPolesCount} sample pole(s) + {selectedCluster.unverifiedCount} unverified
                    observation(s)
                    <br />
                    <span className="slcm-muted">
                      {selectedCluster.meetsClusterThreshold
                        ? 'Meets selected rule threshold for cluster review.'
                        : 'Below selected rule threshold.'}
                    </span>
                  </p>
                </div>
              </div>

              <p style={{ marginTop: '0.75rem' }}>
                <strong>Disclosure note:</strong> {selectedCluster.commitmentNote}
              </p>

              {selectedCluster.hasWarning && (
                <div className="slcm-banner slcm-banner-warn" role="status">
                  <strong>Source warning ({FRESHNESS_LABELS[selectedCluster.freshness.status]}):</strong>{' '}
                  {selectedCluster.freshness.reason}
                </div>
              )}

              <div className="slcm-grid-2" style={{ marginTop: '0.9rem' }}>
                <div>
                  <h3 style={{ marginTop: 0 }}>Status History</h3>
                  <ol className="slcm-list">
                    {selectedCluster.history.map((entry, idx) => (
                      <li key={`${entry.at}-${idx}`} className="slcm-list-item">
                        <div className="slcm-row" style={{ justifyContent: 'space-between' }}>
                          <strong>{getStageMeta(entry.stage).label}</strong>
                          <span
                            className={`slcm-badge ${
                              entry.layer === 'official' ? 'slcm-badge-official' : 'slcm-badge-observation'
                            }`}
                          >
                            {entry.layer === 'official' ? 'Official record (sample)' : 'Unverified observation'}
                          </span>
                        </div>
                        <p className="slcm-muted" style={{ margin: '0.2rem 0' }}>
                          Date: {entry.at}
                        </p>
                        <p style={{ margin: 0 }}>{entry.note}</p>
                      </li>
                    ))}
                  </ol>
                </div>

                <form className="slcm-list-item" onSubmit={handleTransitionSubmit} noValidate>
                  <h3 style={{ marginTop: 0 }}>Practice Official Status Transition</h3>
                  <p className="slcm-muted">
                    Walk through valid workflow transitions locally. Unverified resident observations cannot change
                    official status.
                  </p>
                  <div className="slcm-field">
                    <label htmlFor="slcm-next-stage">Next valid stage</label>
                    <select
                      id="slcm-next-stage"
                      value={transitionStage || allowedNextStages[0] || ''}
                      onChange={(e) => setTransitionStage(e.target.value)}
                    >
                      {allowedNextStages.map((stageId) => (
                        <option key={stageId} value={stageId}>
                          {getStageMeta(stageId).label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="slcm-field" style={{ marginTop: '0.6rem' }}>
                    <label htmlFor="slcm-transition-note">Transition summary note (no personal data)</label>
                    <input
                      id="slcm-transition-note"
                      type="text"
                      value={transitionNote}
                      placeholder="e.g. Sample verification memo recorded"
                      aria-invalid={Boolean(transitionError)}
                      aria-describedby={transitionError ? 'slcm-transition-error' : undefined}
                      onChange={(e) => setTransitionNote(e.target.value)}
                    />
                    {transitionError && (
                      <p id="slcm-transition-error" className="slcm-error-text" role="alert">
                        {transitionError}
                      </p>
                    )}
                  </div>
                  <button type="submit" className="slcm-btn" style={{ marginTop: '0.75rem' }}>
                    Record illustrative transition
                  </button>
                </form>
              </div>
            </section>
          )}

          {/* Separated Trust-Layer Tabs */}
          <nav aria-label="Information layers">
            <div className="slcm-tablist" role="tablist">
              {TABS.map((tab, index) => (
                <button
                  key={tab.id}
                  id={`slcm-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  className="slcm-btn slcm-tab"
                  aria-selected={activeTab === tab.id}
                  aria-controls={`slcm-panel-${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </nav>

          {activeTab === 'official' && (
            <section
              id="slcm-panel-official"
              role="tabpanel"
              aria-labelledby="slcm-tab-official"
              className="slcm-card"
            >
              <div className="slcm-row" style={{ justifyContent: 'space-between' }}>
                <h2 style={{ margin: 0 }}>Official Disclosures, Sources &amp; Public Framework</h2>
                <span className="slcm-badge slcm-badge-official">Official Source Layer</span>
              </div>

              <ul className="slcm-list">
                {evaluatedSources.map((source) => (
                  <li key={source.id} className="slcm-list-item">
                    <div className="slcm-row" style={{ justifyContent: 'space-between' }}>
                      <strong>{source.title}</strong>
                      <span className={freshnessBadgeClass(source.freshness.status)}>
                        {FRESHNESS_LABELS[source.freshness.status]}
                      </span>
                    </div>
                    <p style={{ margin: '0.35rem 0' }}>{source.summary}</p>
                    <p className="slcm-muted" style={{ margin: '0.2rem 0' }}>
                      <strong>Jurisdiction:</strong> {source.jurisdictionLabel} · <strong>Version:</strong>{' '}
                      {source.version} · <strong>Published:</strong> {source.publishedDate || 'Not listed'} ·{' '}
                      <strong>Effective:</strong> {source.effectiveDate || 'Not listed'} ·{' '}
                      <strong>Last verified:</strong> {source.lastVerifiedDate || 'Not listed'}
                    </p>
                    <p style={{ margin: '0.25rem 0' }}>
                      {isSafeOfficialUrl(source.url) ? (
                        <a href={source.url} target="_blank" rel="noopener noreferrer">
                          {source.url} (opens official portal)
                        </a>
                      ) : (
                        <span>Official URL unavailable</span>
                      )}
                    </p>
                    <p className="slcm-muted" style={{ margin: '0.2rem 0 0' }}>
                      {source.freshness.reason} {source.caveat}
                    </p>
                  </li>
                ))}
              </ul>

              <div className="slcm-grid-2" style={{ marginTop: '1.1rem' }}>
                <div>
                  <h3>Responsible Authorities</h3>
                  <ul className="slcm-list">
                    {RESPONSIBLE_AUTHORITIES.map((auth) => (
                      <li key={auth.id} className="slcm-list-item">
                        <strong>
                          [{auth.level}] {auth.name}
                        </strong>
                        <p style={{ margin: '0.25rem 0' }}>{auth.responsibility}</p>
                        <p className="slcm-muted" style={{ margin: 0 }}>
                          {auth.submissionNote}{' '}
                          {auth.officialUrl && isSafeOfficialUrl(auth.officialUrl) && (
                            <a href={auth.officialUrl} target="_blank" rel="noopener noreferrer">
                              Official portal
                            </a>
                          )}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h3>Process Stages, Document Categories &amp; Milestones</h3>
                  <ul className="slcm-list">
                    {WORKFLOW_STAGES.map((stage) => (
                      <li key={stage.id} className="slcm-list-item">
                        <strong>
                          {stage.order}. {stage.label}
                        </strong>
                        <p style={{ margin: '0.2rem 0 0' }}>{stage.summary}</p>
                      </li>
                    ))}
                  </ul>
                  <h4 style={{ marginBottom: '0.3rem' }}>Document Categories</h4>
                  <ul className="slcm-list">
                    {DOCUMENT_CATEGORIES.map((doc) => (
                      <li key={doc.id} className="slcm-list-item">
                        <div className="slcm-row" style={{ justifyContent: 'space-between' }}>
                          <strong>{doc.title}</strong>
                          <span className={`slcm-badge slcm-badge-${doc.layer}`}>{doc.layer}</span>
                        </div>
                        <p className="slcm-muted" style={{ margin: '0.2rem 0 0' }}>
                          {doc.description}
                        </p>
                      </li>
                    ))}
                  </ul>
                  <h4 style={{ marginBottom: '0.3rem' }}>Follow-up Milestones</h4>
                  <ul className="slcm-list">
                    {FOLLOW_UP_MILESTONES.map((ms) => (
                      <li key={ms.id} className="slcm-list-item">
                        <strong>{ms.title}</strong>
                        <p className="slcm-muted" style={{ margin: '0.2rem 0 0' }}>
                          {ms.guidance}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>
          )}

          {activeTab === 'observations' && (
            <section
              id="slcm-panel-observations"
              role="tabpanel"
              aria-labelledby="slcm-tab-observations"
              className="slcm-card"
            >
              <div className="slcm-row" style={{ justifyContent: 'space-between' }}>
                <h2 style={{ margin: 0 }}>Resident Observations (Unverified)</h2>
                <span className="slcm-badge slcm-badge-observation">Unverified — NOT an official finding</span>
              </div>
              <p className="slcm-muted">
                Observations logged here stay in this browser session only and are never presented as official findings.
                Do NOT enter passwords, OTPs, Aadhaar/PAN/passport numbers, phone numbers, email addresses, or exact
                doorstep GPS coordinates.
              </p>

              <form onSubmit={handleObservationSubmit} className="slcm-list-item" noValidate>
                <div className="slcm-grid">
                  <div className="slcm-field">
                    <label htmlFor="slcm-obs-cluster">Link to cluster</label>
                    <select
                      id="slcm-obs-cluster"
                      value={obsForm.clusterId}
                      onChange={(e) => setObsForm((prev) => ({ ...prev, clusterId: e.target.value }))}
                    >
                      {clusters.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.id} — {c.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="slcm-field">
                    <label htmlFor="slcm-obs-ward">Ward / Zone</label>
                    <input
                      id="slcm-obs-ward"
                      type="text"
                      value={obsForm.ward}
                      onChange={(e) => setObsForm((prev) => ({ ...prev, ward: e.target.value }))}
                    />
                  </div>
                  <div className="slcm-field">
                    <label htmlFor="slcm-obs-grid">Approximate sector / corridor (~100m)</label>
                    <input
                      id="slcm-obs-grid"
                      type="text"
                      value={obsForm.approxGrid}
                      onChange={(e) => setObsForm((prev) => ({ ...prev, approxGrid: e.target.value }))}
                    />
                  </div>
                  <div className="slcm-field">
                    <label htmlFor="slcm-obs-state">Observed light condition</label>
                    <select
                      id="slcm-obs-state"
                      value={obsForm.lightState}
                      onChange={(e) => setObsForm((prev) => ({ ...prev, lightState: e.target.value }))}
                    >
                      <option value="off">Off / dark</option>
                      <option value="flickering">Flickering</option>
                      <option value="dim">Dim / partial output</option>
                    </select>
                  </div>
                </div>

                <div className="slcm-field" style={{ marginTop: '0.65rem' }}>
                  <label htmlFor="slcm-obs-note">Factual observation note (privacy-safe)</label>
                  <textarea
                    id="slcm-obs-note"
                    value={obsForm.note}
                    placeholder="Describe approximate corridor condition after dusk without personal details."
                    aria-invalid={Boolean(obsError)}
                    aria-describedby={obsError ? 'slcm-obs-error' : undefined}
                    onChange={(e) => setObsForm((prev) => ({ ...prev, note: e.target.value }))}
                  />
                  {obsError && (
                    <p id="slcm-obs-error" className="slcm-error-text" role="alert">
                      {obsError}
                    </p>
                  )}
                </div>

                <button type="submit" className="slcm-btn" style={{ marginTop: '0.7rem' }}>
                  Log unverified observation
                </button>
              </form>

              <ul className="slcm-list">
                {observations.map((obs) => (
                  <li key={obs.id} className="slcm-list-item">
                    <div className="slcm-row" style={{ justifyContent: 'space-between' }}>
                      <strong>
                        {obs.id} · {obs.clusterId} ({obs.lightState})
                      </strong>
                      <span className="slcm-badge slcm-badge-observation">Unverified observation</span>
                    </div>
                    <p className="slcm-muted" style={{ margin: '0.2rem 0' }}>
                      {obs.ward} · {obs.approxGrid} · Observed {obs.observedAt}
                    </p>
                    <p style={{ margin: 0 }}>{obs.note}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {activeTab === 'private' && (
            <section id="slcm-panel-private" role="tabpanel" aria-labelledby="slcm-tab-private" className="slcm-card">
              <div className="slcm-row" style={{ justifyContent: 'space-between' }}>
                <h2 style={{ margin: 0 }}>Private Notes &amp; Printable Follow-up Checklist</h2>
                <span className="slcm-badge slcm-badge-private">Private — local session only</span>
              </div>
              <p className="slcm-muted">
                Nothing entered here is uploaded or sent to any government office. Never store passwords, OTPs, full
                identity numbers, or bank credentials.
              </p>

              <div className="slcm-field">
                <label htmlFor="slcm-private-note">Personal follow-up note / official reference placeholder</label>
                <textarea
                  id="slcm-private-note"
                  value={privateNote}
                  placeholder="Example: Saved municipal grievance ID in personal folder on 25 Dec; re-check after disclosed window."
                  aria-invalid={Boolean(privateNoteError)}
                  aria-describedby={privateNoteError ? 'slcm-private-error' : undefined}
                  onChange={(e) => handlePrivateNoteChange(e.target.value)}
                />
                {privateNoteError && (
                  <p id="slcm-private-error" className="slcm-error-text" role="alert">
                    {privateNoteError}
                  </p>
                )}
              </div>

              <div style={{ marginTop: '1rem' }}>
                <div className="slcm-row" style={{ justifyContent: 'space-between' }}>
                  <strong>
                    Checklist progress: {progress.completed} / {progress.total} ({progress.percent}%)
                  </strong>
                  <div className="slcm-row">
                    <button type="button" className="slcm-btn" onClick={handlePrintChecklist}>
                      Print checklist
                    </button>
                    <button type="button" className="slcm-btn slcm-btn-secondary" onClick={handleDownloadChecklist}>
                      Export checklist (.txt)
                    </button>
                    <button type="button" className="slcm-btn slcm-btn-secondary" onClick={handleCopySummary}>
                      Copy summary
                    </button>
                  </div>
                </div>
                <div
                  className="slcm-progress-bar"
                  role="progressbar"
                  aria-valuenow={progress.percent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Follow-up checklist completion"
                >
                  <div className="slcm-progress-fill" style={{ width: `${progress.percent}%` }} />
                </div>

                {CHECKLIST_GROUPS.map((group) => (
                  <fieldset key={group.id} className="slcm-list-item" style={{ marginTop: '0.75rem' }}>
                    <legend style={{ fontWeight: 700 }}>{group.heading}</legend>
                    {group.items.map((item) => (
                      <label key={item.id} className="slcm-checklist-item">
                        <input
                          type="checkbox"
                          checked={Boolean(checkedMap[item.id])}
                          onChange={(e) =>
                            setCheckedMap((prev) => ({
                              ...prev,
                              [item.id]: e.target.checked,
                            }))
                          }
                        />
                        <span>{item.text}</span>
                      </label>
                    ))}
                  </fieldset>
                ))}
              </div>
            </section>
          )}

          {activeTab === 'correction' && (
            <section
              id="slcm-panel-correction"
              role="tabpanel"
              aria-labelledby="slcm-tab-correction"
              className="slcm-card"
            >
              <h2 style={{ marginTop: 0 }}>Correction &amp; Stale-Source Reporting Path</h2>
              <p className="slcm-muted">
                Flag outdated URLs, conflicting rule versions, unavailable sources, or inaccurate cluster notes. Drafts
                created here stay local so you can include them in your export or submit feedback through the competent
                authority’s official channel.
              </p>

              <form onSubmit={handleCorrectionSubmit} className="slcm-list-item" noValidate>
                <div className="slcm-grid">
                  <div className="slcm-field">
                    <label htmlFor="slcm-corr-reason">Issue type</label>
                    <select
                      id="slcm-corr-reason"
                      value={corrForm.reasonId}
                      onChange={(e) => setCorrForm((prev) => ({ ...prev, reasonId: e.target.value }))}
                    >
                      {CORRECTION_REASONS.map((reason) => (
                        <option key={reason.id} value={reason.id}>
                          {reason.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="slcm-field">
                    <label htmlFor="slcm-corr-target">Source or cluster ID</label>
                    <input
                      id="slcm-corr-target"
                      type="text"
                      value={corrForm.targetRef}
                      onChange={(e) => setCorrForm((prev) => ({ ...prev, targetRef: e.target.value }))}
                    />
                  </div>
                </div>
                <div className="slcm-field" style={{ marginTop: '0.65rem' }}>
                  <label htmlFor="slcm-corr-details">What needs correction? (no personal data)</label>
                  <textarea
                    id="slcm-corr-details"
                    value={corrForm.details}
                    placeholder="Describe the stale date, broken link, or conflicting rule statement."
                    aria-invalid={Boolean(corrError)}
                    aria-describedby={corrError ? 'slcm-corr-error' : undefined}
                    onChange={(e) => setCorrForm((prev) => ({ ...prev, details: e.target.value }))}
                  />
                  {corrError && (
                    <p id="slcm-corr-error" className="slcm-error-text" role="alert">
                      {corrError}
                    </p>
                  )}
                </div>
                <button type="submit" className="slcm-btn" style={{ marginTop: '0.7rem' }}>
                  Save correction draft
                </button>
              </form>

              {correctionDrafts.length > 0 && (
                <ul className="slcm-list" aria-label="Saved local correction drafts">
                  {correctionDrafts.map((draft) => (
                    <li key={draft.id} className="slcm-list-item">
                      <strong>
                        {draft.id} · {draft.targetRef}
                      </strong>
                      <div className="slcm-muted">
                        {draft.reasonLabel} · {draft.createdAt} · Local draft only
                      </div>
                      <p style={{ margin: '0.2rem 0 0' }}>{draft.details}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>
      )}

      {/* Print-only clean checklist */}
      <aside className="slcm-print" aria-hidden="true">
        <pre>{exportText}</pre>
      </aside>
    </main>
  );
}
