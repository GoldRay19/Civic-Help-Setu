import { useMemo, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import {
  ASSET_STATUS_META,
  ASSET_TYPE_LABELS,
  ASSETS,
  DATA_KIND_LABELS,
  OFFICIAL_SOURCES,
  OWNERSHIP_CERTAINTY_META,
  PLAIN_LANGUAGE_GLOSSARY,
  REPAIR_CHANNELS,
  RESPONSIBLE_DEPARTMENTS,
  STATE_PROFILES,
  TRACKER_META,
  TRACKING_MILESTONE_LABELS,
} from './catalog.js';
import {
  buildDatasetAudit,
  buildSafeLocationSummary,
  detectDuplicateAssets,
  evaluateFreshness,
  filterAssets,
  resolveDepartmentMapping,
  sortAssets,
} from './engine.js';
import { safeOfficialUrl } from './privacy.js';
import RepairReportWorkflow from './RepairReportWorkflow.jsx';
import './workspace.css';

const TABS = [
  { id: 'directory', label: 'Asset Directory' },
  { id: 'departments', label: 'Departments & Channels' },
  { id: 'reviews', label: 'Duplicates & Ownership' },
  { id: 'report', label: 'Prepare Offline Report' },
  { id: 'sources', label: 'Sources & Provenance' },
  { id: 'glossary', label: 'Glossary' },
];

const DEFAULT_FILTERS = {
  query: '',
  stateId: 'all',
  assetType: 'all',
  status: 'all',
  ownershipCertainty: 'all',
  trackingAvailability: 'all',
  freshness: 'all',
  showOnlyDuplicates: false,
  hideSuperseded: false,
};

export default function RuralWaterAssetRepairTracker({
  initialAssets = ASSETS,
  initialSources = OFFICIAL_SOURCES,
  initialDepartments = RESPONSIBLE_DEPARTMENTS,
  initialChannels = REPAIR_CHANNELS,
  referenceDate = TRACKER_META.referenceDate,
}) {
  const [activeTab, setActiveTab] = useState('directory');
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [sortBy, setSortBy] = useState('severity');
  const [feedMode, setFeedMode] = useState('ready');
  const [retryCount, setRetryCount] = useState(0);
  const [selectedReportAssetId, setSelectedReportAssetId] = useState(
    initialAssets[0]?.id || '',
  );
  const [copiedAssetId, setCopiedAssetId] = useState('');

  const stateMap = useMemo(
    () => new Map(STATE_PROFILES.map((s) => [s.id, s])),
    [],
  );

  const duplicateReport = useMemo(
    () => detectDuplicateAssets(initialAssets),
    [initialAssets],
  );
  const duplicateAssetIds = useMemo(
    () => new Set(duplicateReport.assetToClusterId.keys()),
    [duplicateReport],
  );

  const audit = useMemo(
    () => buildDatasetAudit(initialAssets, initialSources, referenceDate),
    [initialAssets, initialSources, referenceDate],
  );

  const uncertainAssets = useMemo(
    () => initialAssets.filter((a) => a.ownershipCertainty !== 'confirmed'),
    [initialAssets],
  );

  const filteredAssets = useMemo(() => {
    const matched = filterAssets(initialAssets, filters, {
      referenceDate,
      duplicateAssetIds,
    });
    return sortAssets(matched, sortBy, { referenceDate });
  }, [initialAssets, filters, referenceDate, duplicateAssetIds, sortBy]);

  function updateFilter(key, value) {
    setFilters((prev) => ({ ...prev, [key]: value }));
  }

  function resetFilters() {
    setFilters(DEFAULT_FILTERS);
    setSortBy('severity');
    setFeedMode('ready');
  }

  function handleTabKeyDown(e, index) {
    let nextIndex = -1;
    if (e.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    if (e.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    if (e.key === 'Home') nextIndex = 0;
    if (e.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex >= 0) {
      e.preventDefault();
      const targetTab = TABS[nextIndex];
      setActiveTab(targetTab.id);
      const btn = document.getElementById(`rwrt-tab-${targetTab.id}`);
      if (btn) btn.focus();
    }
  }

  function openReportForAsset(assetId) {
    setSelectedReportAssetId(assetId);
    setActiveTab('report');
  }

  function handleCopyAssetSummary(asset, mapping) {
    const loc = buildSafeLocationSummary(asset.location);
    const lines = [
      `${asset.name} (${ASSET_TYPE_LABELS[asset.assetType] || asset.assetType})`,
      `Code: ${asset.externalRef || asset.id} | Data kind: ${asset.dataKind}`,
      `Location: ${asset.gramPanchayat}, Block ${asset.blockName} | ${loc.label}`,
      `Condition: ${ASSET_STATUS_META[asset.status]?.label || asset.status}`,
      `Ownership: ${mapping.certaintyMeta.label} — ${mapping.primaryDepartment?.name || 'Verify locally'}`,
      `Public tracking: ${TRACKING_MILESTONE_LABELS[asset.publicTrackingStatus] || asset.publicTrackingStatus}`,
    ].join('\n');
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(lines).catch(() => {});
    }
    setCopiedAssetId(asset.id);
  }

  return (
    <div className="rwrt-root">
      <div className="rwrt-container">
        <StandardPageHeader
          eyebrow="Rural Drinking Water · Issue #7812"
          badgeText="Offline-First Directory"
          badgeType="accent"
          title="Public Handpump & Rural Drinking Water Asset Repair Tracker"
          subtitle="Explore public handpumps and rural drinking water points, check responsible department mapping and official repair channels, flag duplicate or disputed assets, and prepare privacy-safe offline repair reports."
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Rural Water Asset Repair Tracker' },
          ]}
          align="left"
          maxWidth="920px"
        />

        <div className="rwrt-callout rwrt-callout--info" role="note">
          <strong>Transparency &amp; Provenance Notice:</strong> {TRACKER_META.disclaimer}
        </div>

        <section className="rwrt-summary-strip" aria-label="Directory summary metrics">
          <div className="rwrt-stat-card">
            <span className="rwrt-stat-value">{audit.totalAssets}</span>
            <span className="rwrt-stat-label">Listed demo water assets</span>
          </div>
          <div className="rwrt-stat-card">
            <span className="rwrt-stat-value">{audit.urgentCount}</span>
            <span className="rwrt-stat-label">Non-functional, unsafe, or contamination risk</span>
          </div>
          <div className="rwrt-stat-card">
            <span className="rwrt-stat-value">{audit.duplicateClusterCount}</span>
            <span className="rwrt-stat-label">Duplicate review cluster(s)</span>
          </div>
          <div className="rwrt-stat-card">
            <span className="rwrt-stat-value">{audit.uncertainOwnershipCount}</span>
            <span className="rwrt-stat-label">Assets with uncertain / shared ownership</span>
          </div>
          <div className="rwrt-stat-card">
            <span className="rwrt-stat-value">{audit.trackingAvailableCount}</span>
            <span className="rwrt-stat-label">With sample status milestone logged</span>
          </div>
        </section>

        <div className="rwrt-tablist" role="tablist" aria-label="Rural water tracker sections">
          {TABS.map((tab, idx) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`rwrt-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={isSelected}
                tabIndex={isSelected ? 0 : -1}
                className={`rwrt-tab${isSelected ? ' is-active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {activeTab === 'directory' && (
          <section className="rwrt-panel" aria-labelledby="rwrt-dir-heading">
            <div className="rwrt-toolbar-row">
              <div>
                <h2 id="rwrt-dir-heading" className="rwrt-section-title">
                  Public Handpump &amp; Water Asset Directory
                </h2>
                <p className="rwrt-lead">
                  Coordinates are coarsened or omitted to protect household privacy. Duplicate
                  records are flagged for physical verification instead of being merged silently.
                </p>
              </div>
              <div className="rwrt-actions">
                <button
                  type="button"
                  className="rwrt-btn rwrt-btn--secondary"
                  onClick={() => setFeedMode('ready')}
                >
                  Show Ready
                </button>
                <button
                  type="button"
                  className="rwrt-btn rwrt-btn--ghost"
                  onClick={() => setFeedMode('loading')}
                >
                  Simulate Loading
                </button>
                <button
                  type="button"
                  className="rwrt-btn rwrt-btn--ghost"
                  onClick={() => setFeedMode('error')}
                >
                  Simulate Error
                </button>
              </div>
            </div>

            <div className="rwrt-filters">
              <div className="rwrt-filter-grid">
                <div className="rwrt-field">
                  <label htmlFor="rwrt-search">Search asset, hamlet, GP, or code</label>
                  <input
                    id="rwrt-search"
                    type="search"
                    value={filters.query}
                    onChange={(e) => updateFilter('query', e.target.value)}
                    placeholder="e.g., Mark-II, Semri, school, DEMO-RJ..."
                  />
                </div>
                <div className="rwrt-field">
                  <label htmlFor="rwrt-filter-state">State</label>
                  <select
                    id="rwrt-filter-state"
                    value={filters.stateId}
                    onChange={(e) => updateFilter('stateId', e.target.value)}
                  >
                    <option value="all">All states</option>
                    {STATE_PROFILES.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="rwrt-field">
                  <label htmlFor="rwrt-filter-type">Asset type</label>
                  <select
                    id="rwrt-filter-type"
                    value={filters.assetType}
                    onChange={(e) => updateFilter('assetType', e.target.value)}
                  >
                    <option value="all">All asset types</option>
                    {Object.entries(ASSET_TYPE_LABELS).map(([id, label]) => (
                      <option key={id} value={id}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="rwrt-field">
                  <label htmlFor="rwrt-filter-status">Condition status</label>
                  <select
                    id="rwrt-filter-status"
                    value={filters.status}
                    onChange={(e) => updateFilter('status', e.target.value)}
                  >
                    <option value="all">All statuses</option>
                    {Object.entries(ASSET_STATUS_META).map(([id, meta]) => (
                      <option key={id} value={id}>
                        {meta.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="rwrt-field">
                  <label htmlFor="rwrt-filter-owner">Ownership certainty</label>
                  <select
                    id="rwrt-filter-owner"
                    value={filters.ownershipCertainty}
                    onChange={(e) => updateFilter('ownershipCertainty', e.target.value)}
                  >
                    <option value="all">All ownership states</option>
                    {Object.entries(OWNERSHIP_CERTAINTY_META).map(([id, meta]) => (
                      <option key={id} value={id}>
                        {meta.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="rwrt-field">
                  <label htmlFor="rwrt-filter-tracking">Public status tracking</label>
                  <select
                    id="rwrt-filter-tracking"
                    value={filters.trackingAvailability}
                    onChange={(e) => updateFilter('trackingAvailability', e.target.value)}
                  >
                    <option value="all">All assets</option>
                    <option value="published">Status milestone logged</option>
                    <option value="missing">Not published / unavailable</option>
                  </select>
                </div>
                <div className="rwrt-field">
                  <label htmlFor="rwrt-sort">Sort by</label>
                  <select
                    id="rwrt-sort"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                  >
                    <option value="severity">Repair / safety priority</option>
                    <option value="ownership_risk">Ownership uncertainty first</option>
                    <option value="recently_verified">Most recently checked</option>
                    <option value="name">Name (A–Z)</option>
                  </select>
                </div>
              </div>

              <div className="rwrt-toolbar-row rwrt-filter-toggles">
                <div className="rwrt-chip-row">
                  <label className="rwrt-chip-check">
                    <input
                      type="checkbox"
                      checked={filters.showOnlyDuplicates}
                      onChange={(e) => updateFilter('showOnlyDuplicates', e.target.checked)}
                    />
                    Only flagged duplicates
                  </label>
                  <label className="rwrt-chip-check">
                    <input
                      type="checkbox"
                      checked={filters.hideSuperseded}
                      onChange={(e) => updateFilter('hideSuperseded', e.target.checked)}
                    />
                    Hide decommissioned
                  </label>
                </div>
                <button
                  type="button"
                  className="rwrt-btn rwrt-btn--secondary"
                  onClick={resetFilters}
                >
                  Reset Filters
                </button>
              </div>
            </div>

            {feedMode === 'loading' ? (
              <LoadingState
                title="Refreshing water asset directory"
                message="Loading local cached directory records..."
              />
            ) : feedMode === 'error' ? (
              <ErrorState
                title="Unable to reach live water status feed"
                message="No live government handpump repair API is configured. Retry or continue using cached offline records and local draft preparation."
                errorCode="OFFLINE_FEED"
                retryCount={retryCount}
                onRetry={() => {
                  setRetryCount((c) => c + 1);
                  setFeedMode('ready');
                }}
              />
            ) : filteredAssets.length === 0 ? (
              <EmptyState
                title="No matching rural water assets"
                message="Adjust your filters or prepare an offline report for an unlisted handpump or drinking water point."
                actionLabel="Reset filters"
                onAction={resetFilters}
                provenanceNote="Showing local illustrative demo records only."
              />
            ) : (
              <div className="rwrt-card-list">
                {filteredAssets.map((asset) => {
                  const statusMeta = ASSET_STATUS_META[asset.status] || ASSET_STATUS_META.unknown;
                  const freshness = evaluateFreshness(asset.lastVerifiedAt, referenceDate);
                  const mapping = resolveDepartmentMapping(asset, {
                    departments: initialDepartments,
                    channels: initialChannels,
                    sources: initialSources,
                  });
                  const safeLoc = buildSafeLocationSummary(asset.location);
                  const clusterId = duplicateReport.assetToClusterId.get(asset.id);
                  const stateObj = stateMap.get(asset.stateId);

                  return (
                    <article
                      key={asset.id}
                      className={`rwrt-asset-card rwrt-asset-card--${statusMeta.tone}`}
                      aria-label={asset.name}
                    >
                      <div className="rwrt-card-header">
                        <div>
                          <div className="rwrt-badge-row">
                            <span className={`rwrt-badge rwrt-badge--${statusMeta.tone}`}>
                              {statusMeta.label}
                            </span>
                            <span className={`rwrt-badge rwrt-badge--${mapping.certaintyMeta.tone}`}>
                              {mapping.certaintyMeta.label}
                            </span>
                            <span className="rwrt-badge rwrt-badge--neutral">
                              {ASSET_TYPE_LABELS[asset.assetType] || asset.assetType}
                            </span>
                            <span className="rwrt-badge rwrt-badge--muted">
                              {DATA_KIND_LABELS[asset.dataKind] || asset.dataKind}
                            </span>
                            {clusterId && (
                              <span className="rwrt-badge rwrt-badge--warning">
                                Possible Duplicate ({clusterId})
                              </span>
                            )}
                          </div>
                          <h3 className="rwrt-card-title">{asset.name}</h3>
                          <p className="rwrt-meta">
                            Ref: {asset.externalRef || asset.id} • {asset.gramPanchayat}, Block{' '}
                            {asset.blockName}, {stateObj?.name || asset.stateId}
                          </p>
                        </div>
                        <div className="rwrt-freshness-box">
                          <strong>Freshness &amp; Tracking</strong>
                          <span>{freshness.label}</span>
                          <span>
                            {TRACKING_MILESTONE_LABELS[asset.publicTrackingStatus] ||
                              asset.publicTrackingStatus}
                          </span>
                        </div>
                      </div>

                      <p className="rwrt-small">{asset.statusNote}</p>

                      <div className="rwrt-detail-grid">
                        <div className="rwrt-detail-box">
                          <h4>Safe Location</h4>
                          <p className="rwrt-small">{asset.hamletLabel}</p>
                          <p className="rwrt-meta">{safeLoc.label}</p>
                          <p className="rwrt-hint">{safeLoc.radiusNote}</p>
                        </div>
                        <div className="rwrt-detail-box">
                          <h4>Responsible Department</h4>
                          <p className="rwrt-small">
                            <strong>{mapping.primaryDepartment?.name || 'Verify with GP/PHED'}</strong>
                          </p>
                          {mapping.secondaryDepartments.length > 0 && (
                            <p className="rwrt-meta">
                              Also check:{' '}
                              {mapping.secondaryDepartments.map((d) => d.name).join('; ')}
                            </p>
                          )}
                          <p className="rwrt-hint">{asset.ownershipNote}</p>
                        </div>
                        <div className="rwrt-detail-box">
                          <h4>Provenance &amp; Data Gaps</h4>
                          <p className="rwrt-small">{asset.publicDataGapNote}</p>
                          <p className="rwrt-hint">
                            Sources: {(asset.sourceIds || []).join(', ')}
                          </p>
                        </div>
                      </div>

                      {mapping.isUncertain && (
                        <div className="rwrt-gap-line rwrt-small">
                          <strong>Uncertain ownership note:</strong> {mapping.ownershipWarning}
                        </div>
                      )}

                      <div className="rwrt-actions">
                        <button
                          type="button"
                          className="rwrt-btn rwrt-btn--primary"
                          onClick={() => openReportForAsset(asset.id)}
                        >
                          Prepare Repair Report
                        </button>
                        <button
                          type="button"
                          className="rwrt-btn rwrt-btn--secondary"
                          onClick={() => handleCopyAssetSummary(asset, mapping)}
                        >
                          {copiedAssetId === asset.id ? 'Summary Copied' : 'Copy Summary'}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {activeTab === 'departments' && (
          <section className="rwrt-panel" aria-labelledby="rwrt-dept-heading">
            <h2 id="rwrt-dept-heading" className="rwrt-section-title">
              Responsible Department Mapping &amp; Official Repair Channels
            </h2>
            <p className="rwrt-lead">
              Responsibility splits across Gram Panchayat/VWSC, Block PHED/RWSS, District DWSM
              labs, and premises departments (Schools/Anganwadis). Verify local state rules before
              escalating.
            </p>
            <div className="rwrt-table-wrap">
              <table className="rwrt-table">
                <thead>
                  <tr>
                    <th>Department / Body</th>
                    <th>Tier</th>
                    <th>Typical Responsibility</th>
                    <th>Official Request Channel</th>
                  </tr>
                </thead>
                <tbody>
                  {initialDepartments.map((dept) => (
                    <tr key={dept.id}>
                      <td><strong>{dept.name}</strong></td>
                      <td>{dept.tier}</td>
                      <td>{dept.typicalScope}</td>
                      <td>{dept.channelLabel}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <h3 className="rwrt-subheading">Official Channels &amp; Status Notes</h3>
            <ul className="rwrt-card-list">
              {initialChannels.map((ch) => {
                const safeHref = safeOfficialUrl(ch.url);
                return (
                  <li key={ch.id} className="rwrt-detail-box">
                    <div className="rwrt-badge-row">
                      <span
                        className={`rwrt-badge ${
                          ch.status === 'degraded_unverified'
                            ? 'rwrt-badge--warning'
                            : 'rwrt-badge--success'
                        }`}
                      >
                        {ch.status}
                      </span>
                      <span className="rwrt-badge rwrt-badge--neutral">{ch.stateId}</span>
                    </div>
                    <h4>{ch.title}</h4>
                    <p className="rwrt-small">{ch.instructions}</p>
                    {safeHref && (
                      <p className="rwrt-meta">
                        Portal:{' '}
                        <a href={safeHref} target="_blank" rel="noopener noreferrer">
                          {safeHref}
                        </a>
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {activeTab === 'reviews' && (
          <section className="rwrt-panel" aria-labelledby="rwrt-reviews-heading">
            <h2 id="rwrt-reviews-heading" className="rwrt-section-title">
              Duplicate Asset Review &amp; Uncertain Ownership Queue
            </h2>
            <p className="rwrt-lead">
              Possible duplicates are kept visible for human verification rather than auto-merged.
              Uncertain ownership entries list concrete joint-verification steps so repairs are not
              blocked by verbal boundary refusals.
            </p>

            <h3 className="rwrt-subheading">
              Potential Duplicate Clusters ({duplicateReport.clusters.length})
            </h3>
            {duplicateReport.clusters.length === 0 ? (
              <p className="rwrt-meta">No potential duplicate asset clusters detected.</p>
            ) : (
              <div className="rwrt-card-list">
                {duplicateReport.clusters.map((cluster) => (
                  <article key={cluster.clusterId} className="rwrt-detail-box">
                    <div className="rwrt-badge-row">
                      <span className="rwrt-badge rwrt-badge--warning">
                        Cluster {cluster.clusterId}
                      </span>
                      <span className="rwrt-badge rwrt-badge--neutral">
                        Confidence: {cluster.highestConfidence}
                      </span>
                    </div>
                    <ul>
                      {cluster.members.map((m) => (
                        <li key={m.id}>
                          <strong>{m.name}</strong> ({m.externalRef || m.id}) — {m.gramPanchayat}
                        </li>
                      ))}
                    </ul>
                    <p className="rwrt-small">
                      <strong>Detection basis:</strong>{' '}
                      {cluster.reasons.map((r) => r.reasonLabel).join('; ')}
                    </p>
                    <p className="rwrt-hint">{cluster.reviewGuidance}</p>
                  </article>
                ))}
              </div>
            )}

            <h3 className="rwrt-subheading">
              Assets with Uncertain, Shared, or Disputed Ownership ({uncertainAssets.length})
            </h3>
            <div className="rwrt-card-list">
              {uncertainAssets.map((asset) => {
                const mapping = resolveDepartmentMapping(asset, {
                  departments: initialDepartments,
                  channels: initialChannels,
                  sources: initialSources,
                });
                return (
                  <article key={asset.id} className="rwrt-detail-box">
                    <div className="rwrt-badge-row">
                      <span className={`rwrt-badge rwrt-badge--${mapping.certaintyMeta.tone}`}>
                        {mapping.certaintyMeta.label}
                      </span>
                    </div>
                    <h4>{asset.name}</h4>
                    <p className="rwrt-small">{asset.ownershipNote}</p>
                    <ul>
                      {mapping.uncertaintySteps.map((step) => (
                        <li key={step}>{step}</li>
                      ))}
                    </ul>
                    <div className="rwrt-actions">
                      <button
                        type="button"
                        className="rwrt-btn rwrt-btn--secondary"
                        onClick={() => openReportForAsset(asset.id)}
                      >
                        Prepare Joint Report
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {activeTab === 'report' && (
          <RepairReportWorkflow
            assets={initialAssets}
            departments={initialDepartments}
            channels={initialChannels}
            sources={initialSources}
            states={STATE_PROFILES}
            selectedAssetId={selectedReportAssetId}
            assetToClusterId={duplicateReport.assetToClusterId}
          />
        )}

        {activeTab === 'sources' && (
          <section className="rwrt-panel" aria-labelledby="rwrt-sources-heading">
            <h2 id="rwrt-sources-heading" className="rwrt-section-title">
              Official Sources &amp; Provenance Metadata
            </h2>
            <p className="rwrt-lead">
              Every official portal link is verified from repository records and carries a last
              checked date. Sample asset rows carry explicit{' '}
              <code>illustrative_demo</code> provenance.
            </p>
            <div className="rwrt-table-wrap">
              <table className="rwrt-table">
                <thead>
                  <tr>
                    <th>Source</th>
                    <th>Authority / Jurisdiction</th>
                    <th>Last Checked</th>
                    <th>Provenance &amp; Limitations</th>
                  </tr>
                </thead>
                <tbody>
                  {initialSources.map((src) => {
                    const fr = evaluateFreshness(src.lastVerifiedAt, referenceDate);
                    const href = safeOfficialUrl(src.url);
                    return (
                      <tr key={src.id}>
                        <td>
                          <strong>{src.title}</strong>
                          {href && (
                            <div className="rwrt-small">
                              <a href={href} target="_blank" rel="noopener noreferrer">
                                {href}
                              </a>
                            </div>
                          )}
                        </td>
                        <td>
                          {src.authority}
                          <div className="rwrt-meta">{src.jurisdiction}</div>
                        </td>
                        <td>
                          <span className={`rwrt-badge rwrt-badge--${fr.tone}`}>
                            {src.lastVerifiedAt}
                          </span>
                        </td>
                        <td>{src.availabilityNote}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {activeTab === 'glossary' && (
          <section className="rwrt-panel" aria-labelledby="rwrt-glossary-heading">
            <h2 id="rwrt-glossary-heading" className="rwrt-section-title">
              Plain-Language Glossary
            </h2>
            <dl className="rwrt-glossary-grid">
              {PLAIN_LANGUAGE_GLOSSARY.map((item) => (
                <div key={item.term} className="rwrt-detail-box">
                  <dt>
                    <strong>{item.term}</strong>
                  </dt>
                  <dd className="rwrt-small">{item.definition}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
      </div>
    </div>
  );
}
