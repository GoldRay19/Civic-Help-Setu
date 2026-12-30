import { useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import {
  DATA_KIND_LABELS,
  DIRECTORY_META,
  DISTRIBUTION_POINTS,
  OFFICIAL_SOURCES,
  PLAIN_LANGUAGE_GLOSSARY,
  POINT_STATUS_META,
  SEED_REVIEW_REPORTS,
  SERVICE_TYPE_LABELS,
  STATE_PROFILES,
  VERIFICATION_STEPS,
} from './catalog.js';
import {
  analyzeTimingChanges,
  buildDirectoryAudit,
  buildLowBandwidthCsvExport,
  buildLowBandwidthJsonExport,
  buildLowBandwidthTextExport,
  detectReportConflicts,
  evaluateSourceFreshness,
  filterPoints,
  getPointFreshness,
  sortPoints,
} from './engine.js';
import { safeOfficialUrl } from './privacy.js';
import { loadLocalReports } from './storage.js';
import ReviewQueuePanel from './ReviewQueuePanel.jsx';
import './workspace.css';

const TABS = [
  { id: 'directory', label: 'Directory & Downloads' },
  { id: 'review', label: 'Review Queue' },
  { id: 'sources', label: 'Official Sources' },
  { id: 'guidance', label: 'Guidance & Glossary' },
];

const DEFAULT_FILTERS = {
  query: '',
  stateId: 'all',
  districtId: 'all',
  serviceType: 'all',
  status: 'all',
  freshness: 'all',
  requireStepFree: false,
  requirePriorityQueue: false,
  requireNoId: false,
  onlyChangedTimings: false,
  hideSuperseded: false,
};

function formatAccessValue(val) {
  if (val === 'yes') return 'Yes (published)';
  if (val === 'partial') return 'Partial';
  if (val === 'no') return 'No';
  return 'Not published';
}

function triggerTextDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
}

export default function EmergencyFoodWaterDirectory({
  initialPoints = DISTRIBUTION_POINTS,
  initialSources = OFFICIAL_SOURCES,
  initialSeedReports = SEED_REVIEW_REPORTS,
  referenceDate = DIRECTORY_META.referenceDate,
  referenceDateTime = DIRECTORY_META.referenceDateTime,
}) {
  const [activeTab, setActiveTab] = useState('directory');
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [sortBy, setSortBy] = useState('status_priority');
  const [feedMode, setFeedMode] = useState('ready'); // ready | loading | error | unavailable_source
  const [retryCount, setRetryCount] = useState(0);
  const [verifiedOnlyExport, setVerifiedOnlyExport] = useState(true);
  const [downloadStatus, setDownloadStatus] = useState('');
  const [localReports, setLocalReports] = useState(() => loadLocalReports());
  const [preselectedPointId, setPreselectedPointId] = useState(initialPoints[0]?.id || '');
  const tabRefs = useRef([]);

  const allReports = useMemo(
    () => [...localReports, ...initialSeedReports],
    [localReports, initialSeedReports],
  );
  const localReportIds = useMemo(
    () => new Set(localReports.map((r) => r.id)),
    [localReports],
  );

  const sourceMap = useMemo(
    () => new Map(initialSources.map((s) => [s.id, s])),
    [initialSources],
  );
  const stateMap = useMemo(
    () => new Map(STATE_PROFILES.map((s) => [s.id, s])),
    [],
  );

  const conflictAnalysis = useMemo(
    () => detectReportConflicts(allReports, initialPoints),
    [allReports, initialPoints],
  );

  const audit = useMemo(
    () =>
      buildDirectoryAudit(initialPoints, initialSources, allReports, {
        referenceDate,
        referenceDateTime,
      }),
    [initialPoints, initialSources, allReports, referenceDate, referenceDateTime],
  );

  const availableDistricts = useMemo(() => {
    if (filters.stateId === 'all') {
      return STATE_PROFILES.flatMap((s) =>
        s.districts.map((d) => ({ ...d, stateName: s.name })),
      );
    }
    const st = stateMap.get(filters.stateId);
    return st ? st.districts.map((d) => ({ ...d, stateName: st.name })) : [];
  }, [filters.stateId, stateMap]);

  const filteredPoints = useMemo(() => {
    const matched = filterPoints(initialPoints, filters, {
      sources: initialSources,
      referenceDate,
      referenceDateTime,
    });
    return sortPoints(matched, sortBy, {
      sources: initialSources,
      referenceDate,
      referenceDateTime,
    });
  }, [initialPoints, filters, sortBy, initialSources, referenceDate, referenceDateTime]);

  function handleTabKeyDown(event, idx) {
    let nextIdx;
    if (event.key === 'ArrowRight') nextIdx = (idx + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIdx = 0;
    else if (event.key === 'End') nextIdx = TABS.length - 1;
    else return;
    event.preventDefault();
    setActiveTab(TABS[nextIdx].id);
    tabRefs.current[nextIdx]?.focus();
  }

  function handleFilterChange(key, value) {
    setFilters((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'stateId') next.districtId = 'all';
      return next;
    });
  }

  function handleExport(format) {
    let content;
    let filename;
    let mime;
    if (format === 'txt') {
      content = buildLowBandwidthTextExport(filteredPoints, {
        sources: initialSources,
        referenceDateTime,
        verifiedOnly: verifiedOnlyExport,
      });
      filename = `emergency-food-water-${referenceDate}.txt`;
      mime = 'text/plain';
    } else if (format === 'csv') {
      content = buildLowBandwidthCsvExport(filteredPoints, {
        sources: initialSources,
        verifiedOnly: verifiedOnlyExport,
      });
      filename = `emergency-food-water-${referenceDate}.csv`;
      mime = 'text/csv';
    } else {
      content = buildLowBandwidthJsonExport(filteredPoints, {
        sources: initialSources,
        referenceDateTime,
        verifiedOnly: verifiedOnlyExport,
      });
      filename = `emergency-food-water-${referenceDate}.json`;
      mime = 'application/json';
    }
    const ok = triggerTextDownload(filename, content, mime);
    const bytes = content.length;
    setDownloadStatus(
      ok
        ? `Prepared ${filename} (${bytes} bytes, unverified reports excluded from confirmed list).`
        : `Generated ${format.toUpperCase()} preview (${bytes} bytes). Your browser blocked automatic file download.`,
    );
  }

  async function handleCopyCompactText() {
    const content = buildLowBandwidthTextExport(filteredPoints, {
      sources: initialSources,
      referenceDateTime,
      verifiedOnly: verifiedOnlyExport,
    });
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(content);
        setDownloadStatus(`Copied low-bandwidth text list (${content.length} bytes).`);
        return;
      } catch {
        // Fallback message below
      }
    }
    setDownloadStatus(`Compact text list ready (${content.length} bytes). Use Download .txt if clipboard access is blocked.`);
  }

  function openReportForPoint(pointId) {
    setPreselectedPointId(pointId);
    setActiveTab('review');
  }

  return (
    <div className="efwd-root">
      <div className="efwd-container">
        <StandardPageHeader
          eyebrow="Emergency Disaster Relief Directory"
          badgeText={`Reference snapshot: ${referenceDateTime}`}
          badgeType="warning"
          align="left"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Emergency Food & Water Directory' },
          ]}
          title={DIRECTORY_META.title}
          subtitle="Public directory for officially announced emergency food distribution, community kitchens, and drinking-water support during disasters — with service windows, timing changes, accessibility, eligibility, low-bandwidth downloads, and a segregated review queue."
        />

        <div className="efwd-callout efwd-callout--info" role="note">
          <strong>Provenance &amp; Scope Notice:</strong> This directory uses official government
          portals for authoritative guidance (<code>official_reference</code>). Individual point
          entries are <strong>illustrative demo framework records</strong> (
          <code>illustrative_demo</code>) and do not guarantee live stock, queue wait times, or
          official delivery timelines. Always cross-check active alerts on{' '}
          <a href="https://sachet.ndma.gov.in/" target="_blank" rel="noopener noreferrer">
            SACHET
          </a>{' '}
          or your state disaster management authority.
        </div>

        {(audit.staleCount > 0 || audit.staleSourcesCount > 0) && (
          <div className="efwd-callout efwd-callout--warning" role="status">
            <strong>Stale-data notice:</strong> {audit.staleCount} distribution record
            {audit.staleCount === 1 ? '' : 's'} exceeded the 24-hour confirmation window and{' '}
            {audit.staleSourcesCount} official reference source
            {audit.staleSourcesCount === 1 ? '' : 's'} exceeded its review SLA. Re-verify before
            travelling.
          </div>
        )}

        <section
          className="efwd-summary-strip"
          aria-label="Directory verification summary"
        >
          <div className="efwd-stat-card">
            <span className="efwd-stat-value">{audit.confirmedActiveCount}</span>
            <span className="efwd-stat-label">Confirmed active (official)</span>
          </div>
          <div className="efwd-stat-card">
            <span className="efwd-stat-value">{audit.changedTimingCount}</span>
            <span className="efwd-stat-label">Timing changes noted</span>
          </div>
          <div className="efwd-stat-card">
            <span className="efwd-stat-value">{audit.staleCount}</span>
            <span className="efwd-stat-label">Stale (&gt;24h old)</span>
          </div>
          <div className="efwd-stat-card">
            <span className="efwd-stat-value">{audit.conflictingCount}</span>
            <span className="efwd-stat-label">Conflicting notices</span>
          </div>
          <div className="efwd-stat-card">
            <span className="efwd-stat-value">{audit.unavailableCount}</span>
            <span className="efwd-stat-label">Source unavailable</span>
          </div>
          <div className="efwd-stat-card">
            <span className="efwd-stat-value">{audit.pendingReviewReports}</span>
            <span className="efwd-stat-label">Unverified queue (segregated)</span>
          </div>
        </section>

        <div className="efwd-tablist" role="tablist" aria-label="Emergency food and water directory sections">
          {TABS.map((tab, idx) => {
            const label = tab.id === 'review' ? `${tab.label} (${audit.pendingReviewReports})` : tab.label;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                id={`efwd-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-controls={`efwd-panel-${tab.id}`}
                tabIndex={isActive ? 0 : -1}
                className={`efwd-tab${isActive ? ' is-active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
              >
                {label}
              </button>
            );
          })}
        </div>

        <section
          id="efwd-panel-directory"
          role="tabpanel"
          aria-labelledby="efwd-tab-directory"
          hidden={activeTab !== 'directory'}
        >
          <div className="efwd-panel">
            <div className="efwd-toolbar-row">
              <div>
                <h2 className="efwd-section-title">Official Distribution Directory</h2>
                <p className="efwd-lead" style={{ marginBottom: 0 }}>
                  Filter officially announced food points, community kitchens, and drinking-water
                  support. Unverified closure reports stay in the Review Queue.
                </p>
              </div>
              <div className="efwd-actions" style={{ marginTop: 0 }}>
                <button
                  type="button"
                  className="efwd-btn efwd-btn--ghost"
                  onClick={() => setFeedMode('loading')}
                >
                  Preview loading
                </button>
                <button
                  type="button"
                  className="efwd-btn efwd-btn--ghost"
                  onClick={() => setFeedMode('error')}
                >
                  Preview feed error
                </button>
                <button
                  type="button"
                  className="efwd-btn efwd-btn--ghost"
                  onClick={() => setFeedMode('unavailable_source')}
                >
                  Preview unavailable source
                </button>
              </div>
            </div>

            {feedMode === 'loading' && (
              <LoadingState
                title="Refreshing distribution directory"
                message="Checking official food, community kitchen, and drinking-water notices..."
              />
            )}

            {feedMode === 'error' && (
              <ErrorState
                title="Upstream distribution status feed unavailable"
                errorCode="FEED_TIMEOUT"
                message="Unable to refresh live official notices right now. Do not assume food or drinking-water sites are open."
                retryCount={retryCount}
                retryLabel="Retry loading directory"
                onRetry={() => {
                  setRetryCount((c) => c + 1);
                  setFeedMode('ready');
                }}
                fallbackContent={
                  <div className="efwd-sources-row">
                    <strong>Fallback official portals:</strong>{' '}
                    <a href="https://sachet.ndma.gov.in/" target="_blank" rel="noopener noreferrer">
                      SACHET Alerts
                    </a>{' '}
                    ·{' '}
                    <a href="https://ndma.gov.in/" target="_blank" rel="noopener noreferrer">
                      NDMA
                    </a>{' '}
                    ·{' '}
                    <a href="https://www.osdma.org/" target="_blank" rel="noopener noreferrer">
                      OSDMA
                    </a>{' '}
                    ·{' '}
                    <a href="https://sdma.kerala.gov.in/" target="_blank" rel="noopener noreferrer">
                      KSDMA
                    </a>{' '}
                    ·{' '}
                    <a href="https://asdma.assam.gov.in/" target="_blank" rel="noopener noreferrer">
                      ASDMA
                    </a>
                  </div>
                }
              />
            )}

            {feedMode === 'unavailable_source' && (
              <div className="efwd-callout efwd-callout--danger" role="alert">
                <h3 style={{ margin: '0 0 0.35rem' }}>Official Source Temporarily Unavailable</h3>
                <p style={{ margin: '0 0 0.5rem' }}>
                  One or more regional emergency bulletins could not be reached. Last published
                  records are not guaranteed current. Cross-check directly with{' '}
                  <a href="https://sachet.ndma.gov.in/" target="_blank" rel="noopener noreferrer">
                    SACHET
                  </a>{' '}
                  or{' '}
                  <a href="https://ndmindia.mha.gov.in/" target="_blank" rel="noopener noreferrer">
                    MHA NDM India
                  </a>
                  .
                </p>
                <button
                  type="button"
                  className="efwd-btn efwd-btn--secondary"
                  onClick={() => setFeedMode('ready')}
                >
                  Return to directory snapshot
                </button>
              </div>
            )}

            {feedMode === 'ready' && (
              <>
                <div className="efwd-filters">
                  <div className="efwd-filter-grid">
                    <div className="efwd-field">
                      <label htmlFor="efwd-search">Search food &amp; water points</label>
                      <input
                        id="efwd-search"
                        type="search"
                        value={filters.query}
                        placeholder="Ward, kitchen, water, provider..."
                        onChange={(e) => handleFilterChange('query', e.target.value)}
                      />
                    </div>
                    <div className="efwd-field">
                      <label htmlFor="efwd-service-type">Service type</label>
                      <select
                        id="efwd-service-type"
                        value={filters.serviceType}
                        onChange={(e) => handleFilterChange('serviceType', e.target.value)}
                      >
                        <option value="all">All services</option>
                        {Object.entries(SERVICE_TYPE_LABELS).map(([id, label]) => (
                          <option key={id} value={id}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="efwd-field">
                      <label htmlFor="efwd-state">State</label>
                      <select
                        id="efwd-state"
                        value={filters.stateId}
                        onChange={(e) => handleFilterChange('stateId', e.target.value)}
                      >
                        <option value="all">All states</option>
                        {STATE_PROFILES.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="efwd-field">
                      <label htmlFor="efwd-district">District</label>
                      <select
                        id="efwd-district"
                        value={filters.districtId}
                        onChange={(e) => handleFilterChange('districtId', e.target.value)}
                      >
                        <option value="all">All districts</option>
                        {availableDistricts.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name} ({d.stateName})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="efwd-field">
                      <label htmlFor="efwd-status">Verification status</label>
                      <select
                        id="efwd-status"
                        value={filters.status}
                        onChange={(e) => handleFilterChange('status', e.target.value)}
                      >
                        <option value="all">All statuses</option>
                        {Object.entries(POINT_STATUS_META).map(([id, meta]) => (
                          <option key={id} value={id}>
                            {meta.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="efwd-field">
                      <label htmlFor="efwd-freshness">Freshness</label>
                      <select
                        id="efwd-freshness"
                        value={filters.freshness}
                        onChange={(e) => handleFilterChange('freshness', e.target.value)}
                      >
                        <option value="all">Any freshness</option>
                        <option value="fresh">Fresh (&le;12h)</option>
                        <option value="aging">Aging (13–24h or aging source)</option>
                        <option value="stale">Stale (&gt;24h)</option>
                        <option value="unavailable">Source unavailable</option>
                      </select>
                    </div>
                    <div className="efwd-field">
                      <label htmlFor="efwd-sort">Sort by</label>
                      <select
                        id="efwd-sort"
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value)}
                      >
                        <option value="status_priority">Status priority</option>
                        <option value="newest_confirmation">Newest confirmation</option>
                        <option value="freshness">Freshness first</option>
                        <option value="name_asc">Name (A–Z)</option>
                      </select>
                    </div>
                  </div>

                  <fieldset className="efwd-check-group">
                    <legend>Accessibility, eligibility &amp; updates</legend>
                    <label className="efwd-chip-check">
                      <input
                        type="checkbox"
                        checked={filters.requireStepFree}
                        onChange={(e) => handleFilterChange('requireStepFree', e.target.checked)}
                      />
                      <span>Step-free access</span>
                    </label>
                    <label className="efwd-chip-check">
                      <input
                        type="checkbox"
                        checked={filters.requirePriorityQueue}
                        onChange={(e) => handleFilterChange('requirePriorityQueue', e.target.checked)}
                      />
                      <span>Priority queue</span>
                    </label>
                    <label className="efwd-chip-check">
                      <input
                        type="checkbox"
                        checked={filters.requireNoId}
                        onChange={(e) => handleFilterChange('requireNoId', e.target.checked)}
                      />
                      <span>No ID required</span>
                    </label>
                    <label className="efwd-chip-check">
                      <input
                        type="checkbox"
                        checked={filters.onlyChangedTimings}
                        onChange={(e) => handleFilterChange('onlyChangedTimings', e.target.checked)}
                      />
                      <span>Changed timings only</span>
                    </label>
                    <label className="efwd-chip-check">
                      <input
                        type="checkbox"
                        checked={filters.hideSuperseded}
                        onChange={(e) => handleFilterChange('hideSuperseded', e.target.checked)}
                      />
                      <span>Hide superseded</span>
                    </label>
                  </fieldset>

                  <div className="efwd-toolbar-row">
                    <p className="efwd-small" style={{ margin: 0 }}>
                      Showing <strong>{filteredPoints.length}</strong> of{' '}
                      <strong>{initialPoints.length}</strong> official records
                    </p>
                    <button
                      type="button"
                      className="efwd-link-btn"
                      onClick={() => setFilters(DEFAULT_FILTERS)}
                    >
                      Clear all filters
                    </button>
                  </div>
                </div>

                <div className="efwd-box-alt" aria-label="Downloadable low-bandwidth lists">
                  <div className="efwd-toolbar-row">
                    <div>
                      <strong>Low-bandwidth offline downloads</strong>
                      <p className="efwd-hint">
                        Compact exports with zero images or scripts. Unverified review-queue reports
                        are never included as confirmed availability.
                      </p>
                    </div>
                    <label className="efwd-chip-check">
                      <input
                        type="checkbox"
                        checked={verifiedOnlyExport}
                        onChange={(e) => setVerifiedOnlyExport(e.target.checked)}
                      />
                      <span>Confirmed notices only</span>
                    </label>
                  </div>
                  <div className="efwd-actions">
                    <button
                      type="button"
                      className="efwd-btn efwd-btn--primary"
                      onClick={() => handleExport('txt')}
                    >
                      Download .txt (smallest)
                    </button>
                    <button
                      type="button"
                      className="efwd-btn efwd-btn--secondary"
                      onClick={() => handleExport('csv')}
                    >
                      Download .csv
                    </button>
                    <button
                      type="button"
                      className="efwd-btn efwd-btn--secondary"
                      onClick={() => handleExport('json')}
                    >
                      Download .json
                    </button>
                    <button
                      type="button"
                      className="efwd-btn efwd-btn--ghost"
                      onClick={handleCopyCompactText}
                    >
                      Copy plain-text list
                    </button>
                  </div>
                  {downloadStatus && (
                    <p className="efwd-feedback" role="status" aria-live="polite">
                      {downloadStatus}
                    </p>
                  )}
                </div>

                {filteredPoints.length === 0 ? (
                  <EmptyState
                    title="No distribution points match your filters"
                    message="Try clearing a filter or broadening the service type or district."
                    actionLabel="Clear all filters"
                    onAction={() => setFilters(DEFAULT_FILTERS)}
                  />
                ) : (
                  <div className="efwd-card-list">
                    {filteredPoints.map((point) => {
                      const statusMeta = POINT_STATUS_META[point.status] || POINT_STATUS_META.incomplete;
                      const freshness = getPointFreshness(point, {
                        sources: initialSources,
                        referenceDate,
                        referenceDateTime,
                      });
                      const timing = analyzeTimingChanges(point);
                      const reportGroup = conflictAnalysis.byPoint.get(point.id);
                      const linkedSources = (point.sourceIds || [])
                        .map((id) => sourceMap.get(id))
                        .filter(Boolean);

                      return (
                        <article
                          key={point.id}
                          className={`efwd-card efwd-card--${statusMeta.tone}`}
                        >
                          <div className="efwd-card-header">
                            <div>
                              <div className="efwd-badge-row">
                                <span className={`efwd-badge efwd-badge--${statusMeta.tone}`}>
                                  {statusMeta.label}
                                </span>
                                <span className="efwd-badge efwd-badge--info">
                                  {SERVICE_TYPE_LABELS[point.serviceType] || point.serviceType}
                                </span>
                                {timing.hasTimingChange && (
                                  <span className="efwd-badge efwd-badge--warning">
                                    Timing changed ({timing.changeCount})
                                  </span>
                                )}
                                <span className="efwd-badge efwd-badge--muted">
                                  {DATA_KIND_LABELS[point.dataKind] || point.dataKind}
                                </span>
                              </div>
                              <h3 className="efwd-card-title">{point.name}</h3>
                              <p className="efwd-meta">
                                {point.jurisdiction} · {point.areaLabel}
                              </p>
                            </div>

                            <div className="efwd-freshness-box">
                              <strong>Last confirmation</strong>
                              <span>{point.lastConfirmedAt || 'Unavailable'}</span>
                              <span className="efwd-hint">{freshness.confirmation.label}</span>
                            </div>
                          </div>

                          {point.conflictNote && (
                            <div className="efwd-callout efwd-callout--danger">
                              <strong>Official notice conflict:</strong> {point.conflictNote}
                            </div>
                          )}

                          {point.unavailableNote && (
                            <div className="efwd-callout efwd-callout--danger">
                              <strong>Source unavailable:</strong> {point.unavailableNote}
                            </div>
                          )}

                          {freshness.staleSourceTitles.length > 0 && (
                            <div className="efwd-callout efwd-callout--warning">
                              <strong>Stale linked source:</strong>{' '}
                              {freshness.staleSourceTitles.join('; ')}
                            </div>
                          )}

                          {reportGroup && (
                            <div className="efwd-callout efwd-callout--warning">
                              <strong>
                                {reportGroup.reportCount} unverified report
                                {reportGroup.reportCount === 1 ? '' : 's'} queued
                                {reportGroup.isConflicting ? ' (conflicting)' : ''}:
                              </strong>{' '}
                              Unverified submissions do not change this card&apos;s confirmed status.{' '}
                              <button
                                type="button"
                                className="efwd-link-btn"
                                onClick={() => setActiveTab('review')}
                              >
                                Open Review Queue
                              </button>
                            </div>
                          )}

                          <div className="efwd-detail-grid">
                            <div className="efwd-detail-box">
                              <h4>Verified Provider &amp; Supplies</h4>
                              <ul>
                                <li>
                                  <strong>Provider:</strong> {point.provider?.name}
                                </li>
                                <li>
                                  <strong>Type:</strong> {point.provider?.type}
                                </li>
                                <li>
                                  <strong>Basis:</strong> {point.provider?.verifiedBasis}
                                </li>
                                <li>
                                  <strong>Items:</strong> {point.itemsSummary}
                                </li>
                              </ul>
                            </div>

                            <div className="efwd-detail-box">
                              <h4>Service Window</h4>
                              <ul>
                                <li>
                                  <strong>Hours:</strong> {timing.activeWindow}
                                </li>
                                <li>
                                  <strong>Days:</strong> {point.serviceWindow?.days || 'Not published'}
                                </li>
                                <li>
                                  <strong>Effective from:</strong>{' '}
                                  {point.serviceWindow?.effectiveFrom || 'Not published'}
                                </li>
                              </ul>
                            </div>

                            <div className="efwd-detail-box">
                              <h4>Accessibility</h4>
                              <ul>
                                <li>
                                  <strong>Step-free:</strong>{' '}
                                  {formatAccessValue(point.accessibility?.stepFree)}
                                </li>
                                <li>
                                  <strong>Priority queue:</strong>{' '}
                                  {formatAccessValue(point.accessibility?.priorityQueue)}
                                </li>
                                <li>
                                  <strong>Shaded waiting:</strong>{' '}
                                  {formatAccessValue(point.accessibility?.shadedWaiting)}
                                </li>
                                <li>
                                  <strong>Signage:</strong>{' '}
                                  {point.accessibility?.signageLanguages || 'Not published'}
                                </li>
                              </ul>
                              {point.accessibility?.notes && (
                                <p className="efwd-small">{point.accessibility.notes}</p>
                              )}
                            </div>

                            <div className="efwd-detail-box">
                              <h4>Eligibility</h4>
                              <ul>
                                <li>
                                  <strong>Summary:</strong>{' '}
                                  {point.eligibility?.summary || 'Verify locally'}
                                </li>
                                <li>
                                  <strong>ID required:</strong>{' '}
                                  {point.eligibility?.idRequired === 'no'
                                    ? 'No (life-safety relief)'
                                    : point.eligibility?.idRequired === 'yes'
                                      ? 'Yes'
                                      : 'Not published'}
                                </li>
                              </ul>
                              {point.eligibility?.details && (
                                <p className="efwd-small">{point.eligibility.details}</p>
                              )}
                            </div>
                          </div>

                          {timing.hasTimingChange && (
                            <div className="efwd-timing-history">
                              <strong>Timing change history (previous window superseded):</strong>
                              <ul>
                                {point.timingHistory.map((change, i) => (
                                  <li key={`${point.id}-ch-${i}`}>
                                    {change.changedAt}: <s>{change.previousWindow}</s> &rarr;{' '}
                                    <strong>{change.updatedWindow}</strong> ({change.reason})
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                          <div className="efwd-sources-row">
                            <strong>Official guidance &amp; source links:</strong>
                            <ul>
                              {linkedSources.map((src) => {
                                const url = safeOfficialUrl(src.url);
                                const sf = evaluateSourceFreshness(src, { referenceDate });
                                return (
                                  <li key={src.id}>
                                    {url ? (
                                      <a href={url} target="_blank" rel="noopener noreferrer">
                                        {src.title}
                                      </a>
                                    ) : (
                                      <span>{src.title}</span>
                                    )}{' '}
                                    ({src.jurisdiction} · last verified {src.lastVerifiedAt} ·{' '}
                                    {sf.label})
                                  </li>
                                );
                              })}
                            </ul>
                          </div>

                          <div className="efwd-actions">
                            <button
                              type="button"
                              className="efwd-btn efwd-btn--secondary"
                              onClick={() => openReportForPoint(point.id)}
                            >
                              Report closed, inaccessible, or timing change
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        </section>

        <section
          id="efwd-panel-review"
          role="tabpanel"
          aria-labelledby="efwd-tab-review"
          hidden={activeTab !== 'review'}
        >
          <ReviewQueuePanel
            points={initialPoints}
            reports={allReports}
            localReportIds={localReportIds}
            preselectedPointId={preselectedPointId}
            onReportsChange={(nextLocal) => setLocalReports(nextLocal)}
          />
        </section>

        <section
          id="efwd-panel-sources"
          role="tabpanel"
          aria-labelledby="efwd-tab-sources"
          hidden={activeTab !== 'sources'}
        >
          <div className="efwd-panel">
            <h2 className="efwd-section-title">Official Sources &amp; Ownership</h2>
            <p className="efwd-lead">
              Every guidance link in this directory is scoped by jurisdiction and stamped with its
              last-verified date and review SLA.
            </p>
            <div className="efwd-table-wrap">
              <table className="efwd-table">
                <thead>
                  <tr>
                    <th scope="col">Source &amp; URL</th>
                    <th scope="col">Jurisdiction</th>
                    <th scope="col">Owner</th>
                    <th scope="col">Last Verified</th>
                    <th scope="col">Status</th>
                    <th scope="col">Scope</th>
                  </tr>
                </thead>
                <tbody>
                  {initialSources.map((src) => {
                    const url = safeOfficialUrl(src.url);
                    const sf = evaluateSourceFreshness(src, { referenceDate });
                    const tone =
                      sf.state === 'fresh'
                        ? 'success'
                        : sf.state === 'unavailable'
                          ? 'danger'
                          : 'warning';
                    return (
                      <tr key={src.id}>
                        <td>
                          {url ? (
                            <a href={url} target="_blank" rel="noopener noreferrer">
                              {src.title}
                            </a>
                          ) : (
                            src.title
                          )}
                        </td>
                        <td>{src.jurisdiction}</td>
                        <td>{src.owner}</td>
                        <td>{src.lastVerifiedAt}</td>
                        <td>
                          <span className={`efwd-badge efwd-badge--${tone}`}>{sf.label}</span>
                        </td>
                        <td>{src.scope}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section
          id="efwd-panel-guidance"
          role="tabpanel"
          aria-labelledby="efwd-tab-guidance"
          hidden={activeTab !== 'guidance'}
        >
          <div className="efwd-panel">
            <h2 className="efwd-section-title">Plain-Language Verification Steps</h2>
            <ol className="efwd-steps-list">
              {VERIFICATION_STEPS.map((step) => (
                <li key={step.title} className="efwd-step-card">
                  <h3>{step.title}</h3>
                  <p style={{ margin: 0 }}>{step.body}</p>
                </li>
              ))}
            </ol>

            <h2 className="efwd-section-title" style={{ marginTop: '1.4rem' }}>
              Plain-Language Glossary
            </h2>
            <dl className="efwd-glossary-grid">
              {PLAIN_LANGUAGE_GLOSSARY.map((item) => (
                <div key={item.term} className="efwd-detail-box">
                  <dt style={{ fontWeight: 700 }}>{item.term}</dt>
                  <dd>{item.definition}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      </div>
    </div>
  );
}
