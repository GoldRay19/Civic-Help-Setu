import { useMemo, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import {
  CITIZEN_STEPS,
  DATA_KIND_LABELS,
  DEPARTMENTS,
  DIRECTORY_META,
  DISTRIBUTION_POINTS,
  OFFICIAL_SOURCES,
  PLAIN_LANGUAGE_GLOSSARY,
  RECORD_STATUS_META,
  REPORT_TYPE_LABELS,
  SEED_REVIEW_REPORTS,
  SERVICE_TYPE_LABELS,
  STATE_PROFILES,
} from './catalog.js';
import {
  buildDatasetAudit,
  buildLowBandwidthCsv,
  buildLowBandwidthJson,
  buildLowBandwidthText,
  buildPrintablePointBrief,
  evaluateSourceFreshness,
  filterPoints,
  resolveAuthority,
  resolvePublicAvailability,
  sortPoints,
} from './engine.js';
import { safeOfficialUrl } from './privacy.js';
import {
  deleteLocalReport,
  loadLocalReports,
  loadTriageOverrides,
  saveLocalReport,
  saveTriageOverride,
} from './storage.js';
import ReviewQueuePanel from './ReviewQueuePanel.jsx';
import './workspace.css';

const TABS = [
  { id: 'directory', label: 'Directory & Filters' },
  { id: 'queue', label: 'Review Queue' },
  { id: 'sources', label: 'Official Sources' },
  { id: 'authority', label: 'Authority & Steps' },
  { id: 'glossary', label: 'Plain-Language Guide' },
];

const DEFAULT_FILTERS = {
  query: '',
  serviceType: 'all',
  stateId: 'all',
  districtId: 'all',
  status: 'all',
  freshness: 'all',
  requireStepFree: false,
  requirePriorityQueue: false,
  requireNoId: false,
  onlyChangedTimings: false,
  onlyFlaggedConflicts: false,
  onlyConfirmedAvailable: false,
  hideSuperseded: false,
};

function formatYesNo(val) {
  if (val === 'yes') return 'Yes (published)';
  if (val === 'partial') return 'Partial';
  if (val === 'no') return 'No';
  return 'Not published';
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function triggerDownload(artifact) {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return false;
  }
  try {
    const blob = new Blob([artifact.content], { type: artifact.mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = artifact.filename;
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
}

export default function EmergencyFoodWaterVerificationDirectory({
  initialPoints = DISTRIBUTION_POINTS,
  initialSources = OFFICIAL_SOURCES,
  initialSeedReports = SEED_REVIEW_REPORTS,
  referenceTimestamp = DIRECTORY_META.referenceTimestamp,
  referenceDate = DIRECTORY_META.referenceDate,
}) {
  const [activeTab, setActiveTab] = useState('directory');
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [sortBy, setSortBy] = useState('availability_priority');
  const [feedMode, setFeedMode] = useState('ready'); // ready | loading | error | unavailable
  const [retryCount, setRetryCount] = useState(0);
  const [confirmedOnlyExport, setConfirmedOnlyExport] = useState(false);
  const [exportStatus, setExportStatus] = useState('');
  const [copiedPointId, setCopiedPointId] = useState('');
  const [localReports, setLocalReports] = useState(() => loadLocalReports());
  const [triageOverrides, setTriageOverrides] = useState(() => loadTriageOverrides());
  const [queueTargetPointId, setQueueTargetPointId] = useState(
    initialPoints[0]?.id || '',
  );
  const [selectedAuthority, setSelectedAuthority] = useState({
    stateId: 'odisha',
    districtId: 'balasore',
    departmentId: 'ddma-revenue',
  });

  const allReports = useMemo(() => {
    const merged = [...localReports, ...initialSeedReports];
    return merged.map((r) =>
      triageOverrides[r.id] ? { ...r, queueStatus: triageOverrides[r.id] } : r,
    );
  }, [localReports, initialSeedReports, triageOverrides]);

  const sourceMap = useMemo(
    () => new Map(initialSources.map((s) => [s.id, s])),
    [initialSources],
  );
  const stateMap = useMemo(
    () => new Map(STATE_PROFILES.map((s) => [s.id, s])),
    [],
  );

  const timeOpts = useMemo(
    () => ({
      sources: initialSources,
      referenceTimestamp,
      referenceDate,
    }),
    [initialSources, referenceTimestamp, referenceDate],
  );

  const audit = useMemo(
    () =>
      buildDatasetAudit(initialPoints, allReports, initialSources, {
        referenceTimestamp,
        referenceDate,
      }),
    [initialPoints, allReports, initialSources, referenceTimestamp, referenceDate],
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
    const matched = filterPoints(initialPoints, filters, allReports, timeOpts);
    return sortPoints(matched, sortBy, allReports, timeOpts);
  }, [initialPoints, filters, allReports, timeOpts, sortBy]);

  const csvPreview = useMemo(
    () =>
      buildLowBandwidthCsv(filteredPoints, allReports, {
        ...timeOpts,
        confirmedOnly: confirmedOnlyExport,
      }),
    [filteredPoints, allReports, timeOpts, confirmedOnlyExport],
  );

  const txtPreview = useMemo(
    () =>
      buildLowBandwidthText(filteredPoints, allReports, {
        ...timeOpts,
        confirmedOnly: confirmedOnlyExport,
      }),
    [filteredPoints, allReports, timeOpts, confirmedOnlyExport],
  );

  const jsonPreview = useMemo(
    () =>
      buildLowBandwidthJson(filteredPoints, allReports, {
        ...timeOpts,
        confirmedOnly: confirmedOnlyExport,
      }),
    [filteredPoints, allReports, timeOpts, confirmedOnlyExport],
  );

  const authorityInfo = useMemo(
    () =>
      resolveAuthority({
        ...selectedAuthority,
        states: STATE_PROFILES,
        departments: DEPARTMENTS,
        sources: initialSources,
      }),
    [selectedAuthority, initialSources],
  );

  function updateFilter(key, value) {
    setFilters((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'stateId') next.districtId = 'all';
      return next;
    });
  }

  function resetFilters() {
    setFilters(DEFAULT_FILTERS);
    setSortBy('availability_priority');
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
      document.getElementById(`efwv-tab-${targetTab.id}`)?.focus();
    }
  }

  function handleSubmitReport(report) {
    const saved = saveLocalReport(report);
    setLocalReports(saved.reports);
  }

  function handleDeleteReport(reportId) {
    setLocalReports(deleteLocalReport(reportId));
  }

  function handleUpdateQueueStatus(reportId, nextStatus) {
    const saved = saveTriageOverride(reportId, nextStatus);
    if (saved.saved) setTriageOverrides(saved.overrides);
  }

  function openQueueForPoint(pointId) {
    setQueueTargetPointId(pointId);
    setActiveTab('queue');
  }

  function handleDownload(format) {
    const artifact =
      format === 'csv' ? csvPreview : format === 'json' ? jsonPreview : txtPreview;
    const triggered = triggerDownload(artifact);
    setExportStatus(
      triggered
        ? `Prepared ${artifact.filename} (${formatBytes(artifact.bytes)}, ${artifact.rowCount} record(s), checksum ${artifact.checksum}).`
        : `Low-bandwidth ${format.toUpperCase()} ready (${formatBytes(artifact.bytes)}, checksum ${artifact.checksum}).`,
    );
  }

  function handleCopyTextBulletin() {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(txtPreview.content)
        .then(() => setExportStatus(`Copied plain-text bulletin (${formatBytes(txtPreview.bytes)}).`))
        .catch(() => setExportStatus(`Plain-text bulletin ready (${formatBytes(txtPreview.bytes)}).`));
    } else {
      setExportStatus(`Plain-text bulletin ready (${formatBytes(txtPreview.bytes)}).`);
    }
  }

  function handleCopyBrief(point) {
    const brief = buildPrintablePointBrief(point, allReports, initialSources, {
      referenceTimestamp,
      referenceDate,
    });
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(brief)
        .then(() => setCopiedPointId(point.id))
        .catch(() => setCopiedPointId(point.id));
    } else {
      setCopiedPointId(point.id);
    }
  }

  function handleRetryFeed() {
    setRetryCount((c) => c + 1);
    setFeedMode('ready');
  }

  const authorityDistricts = stateMap.get(selectedAuthority.stateId)?.districts || [];

  return (
    <div className="efwv-root">
      <div className="efwv-container">
        <StandardPageHeader
          eyebrow="Disaster Preparedness & Essential Supplies"
          badgeText="Illustrative Sample + Official Links"
          badgeType="warning"
          align="left"
          maxWidth="900px"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Emergency Food & Water Directory' },
          ]}
          title="Emergency Food & Drinking-Water Distribution Verification Directory"
          subtitle="Find officially announced emergency food distribution points, community kitchens, and drinking-water support with verified providers, service windows, changed timings, accessibility, eligibility, confirmation times, and a review queue separating unverified reports from confirmed availability."
        />

        <div className="efwv-callout efwv-callout--warning" role="region" aria-label="Safety and provenance disclaimer">
          <p>
            <strong>Before travelling:</strong> {DIRECTORY_META.disclaimer}{' '}
            Always confirm active alerts on{' '}
            <a
              href={safeOfficialUrl('https://sachet.ndma.gov.in/')}
              target="_blank"
              rel="noopener noreferrer"
            >
              SACHET (sachet.ndma.gov.in)
            </a>{' '}
            or your State/District Disaster Management Authority portal.
          </p>
          <p className="efwv-meta">
            Reference timestamp: <strong>{referenceTimestamp}</strong> · Distribution freshness SLA:{' '}
            <strong>{DIRECTORY_META.pointStaleAfterHours} hours</strong> · Policy link SLA:{' '}
            <strong>{DIRECTORY_META.policyStaleAfterDays} days</strong> · Zero invented contacts or
            live occupancy claims.
          </p>
        </div>

        <section className="efwv-summary-strip" aria-label="Verification status summary">
          <div className="efwv-stat-card">
            <span className="efwv-stat-value">{audit.confirmedAvailableCount}</span>
            <span className="efwv-stat-label">✓ Confirmed sample points (unflagged)</span>
          </div>
          <div className="efwv-stat-card">
            <span className="efwv-stat-value">{audit.changedTimingCount}</span>
            <span className="efwv-stat-label">🕒 Points with changed timings</span>
          </div>
          <div className="efwv-stat-card">
            <span className="efwv-stat-value">{audit.flaggedConflictCount}</span>
            <span className="efwv-stat-label">⚠ Conflicting / issue-flagged points</span>
          </div>
          <div className="efwv-stat-card">
            <span className="efwv-stat-value">{audit.activeQueueCount}</span>
            <span className="efwv-stat-label">Unverified reports in review queue</span>
          </div>
          <div className="efwv-stat-card">
            <span className="efwv-stat-value">{audit.staleOrUnknownPointCount + audit.staleSourceCount}</span>
            <span className="efwv-stat-label">⏱ Stale records or sources</span>
          </div>
        </section>

        <div className="efwv-tablist" role="tablist" aria-label="Food and water directory sections">
          {TABS.map((tab, index) => (
            <button
              key={tab.id}
              id={`efwv-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              aria-controls={`efwv-tabpanel-${tab.id}`}
              tabIndex={activeTab === tab.id ? 0 : -1}
              className={`efwv-tab${activeTab === tab.id ? ' is-active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
            >
              {tab.id === 'queue' ? `${tab.label} (${audit.activeQueueCount})` : tab.label}
            </button>
          ))}
        </div>

        {activeTab === 'directory' && (
          <div
            className="efwv-panel"
            id="efwv-tabpanel-directory"
            role="tabpanel"
            aria-labelledby="efwv-tab-directory"
          >
            <div className="efwv-downloads" role="region" aria-label="Downloadable low-bandwidth lists">
              <div>
                <h2 className="efwv-subheading">Low-bandwidth downloadable lists</h2>
                <p className="efwv-meta">
                  Zero images, zero tracking scripts. Formula-safe CSV, compact plain-text (.txt),
                  and JSON exports built from your current filters.
                </p>
              </div>
              <div className="efwv-downloads-controls">
                <label className="efwv-chip-check" htmlFor="efwv-export-confirmed">
                  <input
                    id="efwv-export-confirmed"
                    type="checkbox"
                    checked={confirmedOnlyExport}
                    onChange={(e) => setConfirmedOnlyExport(e.target.checked)}
                  />
                  <span>Confirmed sample only (exclude flagged & unverified)</span>
                </label>
                <div className="efwv-actions">
                  <button
                    type="button"
                    className="efwv-btn efwv-btn--primary"
                    onClick={() => handleDownload('txt')}
                  >
                    Download TXT ({formatBytes(txtPreview.bytes)})
                  </button>
                  <button
                    type="button"
                    className="efwv-btn"
                    onClick={() => handleDownload('csv')}
                  >
                    Download CSV ({formatBytes(csvPreview.bytes)})
                  </button>
                  <button
                    type="button"
                    className="efwv-btn"
                    onClick={() => handleDownload('json')}
                  >
                    Download JSON ({formatBytes(jsonPreview.bytes)})
                  </button>
                  <button
                    type="button"
                    className="efwv-btn efwv-btn--ghost"
                    onClick={handleCopyTextBulletin}
                  >
                    Copy plain-text list
                  </button>
                </div>
                {exportStatus && (
                  <p className="efwv-meta efwv-export-status" role="status">
                    {exportStatus}
                  </p>
                )}
              </div>
            </div>

            <section className="efwv-filters" aria-label="Filter distribution points">
              <div className="efwv-filter-grid">
                <div className="efwv-field">
                  <label htmlFor="efwv-search">Search points, providers, or areas</label>
                  <input
                    id="efwv-search"
                    type="search"
                    value={filters.query}
                    placeholder="e.g. kitchen, tanker, Balasore, ration"
                    onChange={(e) => updateFilter('query', e.target.value)}
                  />
                </div>
                <div className="efwv-field">
                  <label htmlFor="efwv-service">Service type</label>
                  <select
                    id="efwv-service"
                    value={filters.serviceType}
                    onChange={(e) => updateFilter('serviceType', e.target.value)}
                  >
                    <option value="all">All service types</option>
                    {Object.entries(SERVICE_TYPE_LABELS).map(([id, label]) => (
                      <option key={id} value={id}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="efwv-field">
                  <label htmlFor="efwv-state">State</label>
                  <select
                    id="efwv-state"
                    value={filters.stateId}
                    onChange={(e) => updateFilter('stateId', e.target.value)}
                  >
                    <option value="all">All states</option>
                    {STATE_PROFILES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="efwv-field">
                  <label htmlFor="efwv-district">District</label>
                  <select
                    id="efwv-district"
                    value={filters.districtId}
                    onChange={(e) => updateFilter('districtId', e.target.value)}
                  >
                    <option value="all">All districts</option>
                    {availableDistricts.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.stateName})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="efwv-field">
                  <label htmlFor="efwv-status">Official record status</label>
                  <select
                    id="efwv-status"
                    value={filters.status}
                    onChange={(e) => updateFilter('status', e.target.value)}
                  >
                    <option value="all">All statuses</option>
                    {Object.entries(RECORD_STATUS_META).map(([id, meta]) => (
                      <option key={id} value={id}>
                        {meta.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="efwv-field">
                  <label htmlFor="efwv-freshness">Freshness</label>
                  <select
                    id="efwv-freshness"
                    value={filters.freshness}
                    onChange={(e) => updateFilter('freshness', e.target.value)}
                  >
                    <option value="all">All freshness levels</option>
                    <option value="fresh">Fresh (≤24h)</option>
                    <option value="stale">Stale / unknown (&gt;48h)</option>
                    <option value="needs_attention">Needs attention</option>
                  </select>
                </div>
                <div className="efwv-field">
                  <label htmlFor="efwv-sort">Sort by</label>
                  <select
                    id="efwv-sort"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                  >
                    <option value="availability_priority">Confirmed first</option>
                    <option value="recent_confirmation">Most recently confirmed</option>
                    <option value="changed_timings_first">Changed timings first</option>
                    <option value="name">Name (A–Z)</option>
                  </select>
                </div>
              </div>

              <fieldset className="efwv-check-group">
                <legend>Quick accessibility & verification filters</legend>
                <label className="efwv-chip-check">
                  <input
                    type="checkbox"
                    checked={filters.requireStepFree}
                    onChange={(e) => updateFilter('requireStepFree', e.target.checked)}
                  />
                  <span>Step-free access</span>
                </label>
                <label className="efwv-chip-check">
                  <input
                    type="checkbox"
                    checked={filters.requirePriorityQueue}
                    onChange={(e) => updateFilter('requirePriorityQueue', e.target.checked)}
                  />
                  <span>Priority queue</span>
                </label>
                <label className="efwv-chip-check">
                  <input
                    type="checkbox"
                    checked={filters.requireNoId}
                    onChange={(e) => updateFilter('requireNoId', e.target.checked)}
                  />
                  <span>No ID required</span>
                </label>
                <label className="efwv-chip-check">
                  <input
                    type="checkbox"
                    checked={filters.onlyChangedTimings}
                    onChange={(e) => updateFilter('onlyChangedTimings', e.target.checked)}
                  />
                  <span>Changed timings only</span>
                </label>
                <label className="efwv-chip-check">
                  <input
                    type="checkbox"
                    checked={filters.onlyFlaggedConflicts}
                    onChange={(e) => updateFilter('onlyFlaggedConflicts', e.target.checked)}
                  />
                  <span>Conflicts & review flags</span>
                </label>
                <label className="efwv-chip-check">
                  <input
                    type="checkbox"
                    checked={filters.onlyConfirmedAvailable}
                    onChange={(e) => updateFilter('onlyConfirmedAvailable', e.target.checked)}
                  />
                  <span>Confirmed unflagged only</span>
                </label>
                <label className="efwv-chip-check">
                  <input
                    type="checkbox"
                    checked={filters.hideSuperseded}
                    onChange={(e) => updateFilter('hideSuperseded', e.target.checked)}
                  />
                  <span>Hide superseded</span>
                </label>
              </fieldset>

              <div className="efwv-toolbar-row">
                <p className="efwv-meta" role="status" aria-live="polite">
                  Showing <strong>{filteredPoints.length}</strong> of{' '}
                  <strong>{initialPoints.length}</strong> distribution points.
                </p>
                <div className="efwv-actions">
                  <button type="button" className="efwv-btn efwv-btn--ghost" onClick={() => setFeedMode('loading')}>
                    Preview loading
                  </button>
                  <button type="button" className="efwv-btn efwv-btn--ghost" onClick={() => setFeedMode('error')}>
                    Preview feed error
                  </button>
                  <button type="button" className="efwv-btn efwv-btn--ghost" onClick={() => setFeedMode('unavailable')}>
                    Preview unavailable source
                  </button>
                  <button type="button" className="efwv-btn" onClick={resetFilters}>
                    Clear all filters
                  </button>
                </div>
              </div>
            </section>

            {feedMode === 'loading' ? (
              <LoadingState
                title="Refreshing distribution verification status"
                message="Checking official source timestamps, changed timings, and pending review-queue flags..."
              />
            ) : feedMode === 'error' ? (
              <ErrorState
                title="Upstream food and water verification feed unavailable"
                message="Could not retrieve live updates. Do not assume previously viewed points are open."
                errorCode="FEED_TIMEOUT"
                retryLabel="Retry loading directory"
                retryCount={retryCount}
                onRetry={handleRetryFeed}
                fallbackContent={
                  <p className="efwv-meta">
                    Fallback official alerts:{' '}
                    <a
                      href={safeOfficialUrl('https://sachet.ndma.gov.in/')}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      SACHET Portal
                    </a>{' '}
                    ·{' '}
                    <a
                      href={safeOfficialUrl('https://ndma.gov.in/')}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      NDMA
                    </a>
                  </p>
                }
              />
            ) : feedMode === 'unavailable' ? (
              <div className="efwv-callout efwv-callout--warning" role="alert">
                <h3>Official source temporarily unavailable</h3>
                <p>
                  The upstream district relief bulletin source cannot be reached right now. No
                  unverified review-queue reports will be promoted as confirmed availability during
                  an outage.
                </p>
                <p className="efwv-meta">
                  Use official fallback portals:{' '}
                  <a
                    href={safeOfficialUrl('https://sachet.ndma.gov.in/')}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    SACHET
                  </a>{' '}
                  ·{' '}
                  <a
                    href={safeOfficialUrl('https://ndmindia.mha.gov.in/')}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    NDM India (MHA)
                  </a>
                </p>
                <button type="button" className="efwv-btn" onClick={() => setFeedMode('ready')}>
                  Return to cached sample view
                </button>
              </div>
            ) : filteredPoints.length === 0 ? (
              <EmptyState
                title="No distribution points match your filters"
                message="Try widening the jurisdiction, unchecking one of the requirements, or clearing search text."
                actionLabel="Clear all filters"
                onAction={resetFilters}
                provenanceNote={DATA_KIND_LABELS.illustrative_demo}
              />
            ) : (
              <div className="efwv-card-list">
                {filteredPoints.map((pt) => {
                  const av = resolvePublicAvailability(pt, allReports, timeOpts);
                  const statusMeta = RECORD_STATUS_META[pt.status] || RECORD_STATUS_META.incomplete;
                  const linkedSources = (pt.sourceIds || [])
                    .map((id) => sourceMap.get(id))
                    .filter(Boolean);
                  const isCopied = copiedPointId === pt.id;

                  return (
                    <article
                      key={pt.id}
                      id={`efwv-point-${pt.id}`}
                      className={`efwv-point-card efwv-point-card--${av.effectiveTone}`}
                    >
                      <div className="efwv-card-header">
                        <div>
                          <p className="efwv-meta">
                            {SERVICE_TYPE_LABELS[pt.serviceType]} · {pt.jurisdiction} ·{' '}
                            {DATA_KIND_LABELS[pt.dataKind]}
                          </p>
                          <h3 className="efwv-card-title">{pt.name}</h3>
                        </div>
                        <span className={`efwv-badge efwv-badge--${av.effectiveTone}`}>
                          {statusMeta.symbol} {av.effectiveBadge}
                        </span>
                      </div>

                      {pt.status === 'conflicting' && pt.conflictSummary && (
                        <div className="efwv-callout efwv-callout--danger efwv-inline-note" role="note">
                          <strong>Official conflict detected:</strong> {pt.conflictSummary}
                        </div>
                      )}

                      {pt.status === 'unavailable' && (
                        <div className="efwv-callout efwv-callout--warning efwv-inline-note" role="note">
                          <strong>Source feed unavailable:</strong> Check the official state/national
                          portal directly before travelling.
                        </div>
                      )}

                      {av.freshness.staleSourceCount > 0 && (
                        <div className="efwv-callout efwv-callout--warning efwv-inline-note" role="note">
                          <strong>Stale linked source:</strong>{' '}
                          {av.freshness.staleSourceTitles.join(', ')} exceeded the policy freshness
                          window.
                        </div>
                      )}

                      {av.reportInfo.activeCount > 0 && (
                        <div
                          className={`efwv-callout efwv-inline-note ${
                            av.reportInfo.hasOpposingReports
                              ? 'efwv-callout--danger'
                              : 'efwv-callout--warning'
                          }`}
                          role="note"
                        >
                          <strong>
                            {av.reportInfo.hasOpposingReports
                              ? 'Conflicting unverified reports in Review Queue:'
                              : 'Unverified report(s) under review:'}
                          </strong>{' '}
                          {av.reportInfo.activeCount} report(s) logged (
                          {av.reportInfo.activeReports
                            .map((r) => REPORT_TYPE_LABELS[r.reportType] || r.reportType)
                            .join('; ')}
                          ). Never shown as confirmed availability.{' '}
                          <button
                            type="button"
                            className="efwv-link-btn"
                            onClick={() => openQueueForPoint(pt.id)}
                          >
                            Inspect in Review Queue
                          </button>
                        </div>
                      )}

                      <dl className="efwv-details-grid">
                        <div>
                          <dt>Verified provider</dt>
                          <dd>
                            {pt.providerName}
                            <span className="efwv-submeta">{pt.providerType}</span>
                          </dd>
                        </div>
                        <div>
                          <dt>Service window</dt>
                          <dd>
                            {pt.serviceWindow}
                            {av.scheduleInfo.hasChangedTiming && (
                              <span className="efwv-change-tag">
                                Timing changed ({av.scheduleInfo.changeCount})
                              </span>
                            )}
                          </dd>
                        </div>
                        <div>
                          <dt>Last confirmation time</dt>
                          <dd>
                            {pt.lastConfirmedAt || 'Unavailable'}
                            <span className="efwv-submeta">{av.freshness.label}</span>
                          </dd>
                        </div>
                        <div>
                          <dt>Area / precinct</dt>
                          <dd>
                            {pt.wardLabel}
                            <span className="efwv-submeta">{pt.noticeVersion}</span>
                          </dd>
                        </div>
                        <div>
                          <dt>Accessibility</dt>
                          <dd>
                            Step-free: {formatYesNo(pt.accessibility?.stepFreeAccess)} · Counter:{' '}
                            {formatYesNo(pt.accessibility?.accessibleCounter)} · Priority queue:{' '}
                            {formatYesNo(pt.accessibility?.priorityQueue)}
                            <span className="efwv-submeta">{pt.accessibility?.notes}</span>
                          </dd>
                        </div>
                        <div>
                          <dt>Eligibility</dt>
                          <dd>
                            {pt.eligibility?.summary}
                            <span className="efwv-submeta">{pt.eligibility?.specialNotes}</span>
                          </dd>
                        </div>
                      </dl>

                      {av.scheduleInfo.latestChange && (
                        <div className="efwv-schedule-history">
                          <strong>Latest changed timing:</strong> Previous{' '}
                          <code>{av.scheduleInfo.latestChange.previousWindow}</code> → Updated{' '}
                          <code>{av.scheduleInfo.latestChange.updatedWindow}</code> (effective{' '}
                          {av.scheduleInfo.latestChange.changedAt}).{' '}
                          {av.scheduleInfo.latestChange.reason}
                        </div>
                      )}

                      <div className="efwv-source-line">
                        <strong>Official sources:</strong>{' '}
                        {linkedSources.map((src, idx) => (
                          <span key={src.id}>
                            {idx > 0 ? ' · ' : ''}
                            <a
                              href={safeOfficialUrl(src.url)}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              {src.title}
                            </a>{' '}
                            <span className="efwv-meta">
                              ({src.jurisdiction}, verified {src.lastVerifiedAt})
                            </span>
                          </span>
                        ))}
                      </div>

                      <div className="efwv-toolbar-row efwv-card-actions">
                        <button
                          type="button"
                          className="efwv-btn efwv-btn--ghost"
                          onClick={() => openQueueForPoint(pt.id)}
                        >
                          Report closed, barrier, or timing change
                        </button>
                        <button
                          type="button"
                          className="efwv-btn efwv-btn--ghost"
                          onClick={() => handleCopyBrief(pt)}
                        >
                          {isCopied ? 'Text brief ready / copied' : 'Copy plain-text brief'}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === 'queue' && (
          <ReviewQueuePanel
            points={initialPoints}
            reports={allReports}
            selectedPointId={queueTargetPointId}
            onSubmitReport={handleSubmitReport}
            onDeleteReport={handleDeleteReport}
            onUpdateQueueStatus={handleUpdateQueueStatus}
          />
        )}

        {activeTab === 'sources' && (
          <div
            className="efwv-panel"
            id="efwv-tabpanel-sources"
            role="tabpanel"
            aria-labelledby="efwv-tab-sources"
          >
            <h2 className="efwv-section-title">Official Source Registry & Ownership</h2>
            <p className="efwv-lead">
              Every reference link below uses an official public government or statutory portal with
              explicit jurisdiction, owner, update cadence, and last-verified date.
            </p>
            <div className="efwv-table-wrap">
              <table className="efwv-table">
                <thead>
                  <tr>
                    <th>Source & URL</th>
                    <th>Jurisdiction</th>
                    <th>Owner & cadence</th>
                    <th>Last verified</th>
                    <th>Freshness</th>
                  </tr>
                </thead>
                <tbody>
                  {initialSources.map((src) => {
                    const sf = evaluateSourceFreshness(src.lastVerifiedAt, {
                      referenceDate,
                      staleAfterDays: src.freshnessSlaDays || DIRECTORY_META.policyStaleAfterDays,
                    });
                    return (
                      <tr key={src.id}>
                        <td>
                          <a
                            href={safeOfficialUrl(src.url)}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {src.title}
                          </a>
                          <div className="efwv-meta">{src.scope}</div>
                        </td>
                        <td>{src.jurisdiction}</td>
                        <td>
                          {src.owner}
                          <div className="efwv-meta">{src.updateCadence}</div>
                        </td>
                        <td>{src.lastVerifiedAt}</td>
                        <td>
                          <span
                            className={`efwv-badge efwv-badge--${
                              sf.state === 'fresh'
                                ? 'success'
                                : sf.state === 'aging'
                                  ? 'info'
                                  : 'warning'
                            }`}
                          >
                            {sf.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'authority' && (
          <div
            className="efwv-panel"
            id="efwv-tabpanel-authority"
            role="tabpanel"
            aria-labelledby="efwv-tab-authority"
          >
            <h2 className="efwv-section-title">Responsible Authority & Citizen Steps</h2>
            <p className="efwv-lead">
              Choose your state, district, and department to locate official portals where active
              food distribution and drinking-water bulletins are published. No personal phone
              numbers or unverified helplines are invented here.
            </p>

            <div className="efwv-form-grid">
              <div className="efwv-field">
                <label htmlFor="efwv-auth-state">State</label>
                <select
                  id="efwv-auth-state"
                  value={selectedAuthority.stateId}
                  onChange={(e) => {
                    const nextState = e.target.value;
                    const firstDist = stateMap.get(nextState)?.districts?.[0]?.id || '';
                    setSelectedAuthority((prev) => ({
                      ...prev,
                      stateId: nextState,
                      districtId: firstDist,
                    }));
                  }}
                >
                  {STATE_PROFILES.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="efwv-field">
                <label htmlFor="efwv-auth-district">District</label>
                <select
                  id="efwv-auth-district"
                  value={selectedAuthority.districtId}
                  onChange={(e) =>
                    setSelectedAuthority((prev) => ({
                      ...prev,
                      districtId: e.target.value,
                    }))
                  }
                >
                  {authorityDistricts.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="efwv-field">
                <label htmlFor="efwv-auth-dept">Department</label>
                <select
                  id="efwv-auth-dept"
                  value={selectedAuthority.departmentId}
                  onChange={(e) =>
                    setSelectedAuthority((prev) => ({
                      ...prev,
                      departmentId: e.target.value,
                    }))
                  }
                >
                  {DEPARTMENTS.map((dept) => (
                    <option key={dept.id} value={dept.id}>
                      {dept.shortLabel}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="efwv-callout efwv-callout--info">
              <h3>{authorityInfo.district.eocLabel}</h3>
              <p>{authorityInfo.state.authorityNote}</p>
              <p>
                <strong>{authorityInfo.department.shortLabel}:</strong>{' '}
                {authorityInfo.department.responsibility}
              </p>
              <ul className="efwv-link-list">
                {authorityInfo.officialLinks.map((link) => (
                  <li key={link.id}>
                    <a
                      href={safeOfficialUrl(link.url)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {link.title}
                    </a>{' '}
                    <span className="efwv-meta">
                      ({link.jurisdiction}, last verified {link.lastVerifiedAt})
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <h3 className="efwv-subheading">Citizen step-by-step guide</h3>
            <ol className="efwv-step-list">
              {CITIZEN_STEPS.map((item) => (
                <li key={item.step}>
                  <strong>{item.title}:</strong> {item.detail}
                </li>
              ))}
            </ol>
          </div>
        )}

        {activeTab === 'glossary' && (
          <div
            className="efwv-panel"
            id="efwv-tabpanel-glossary"
            role="tabpanel"
            aria-labelledby="efwv-tab-glossary"
          >
            <h2 className="efwv-section-title">Plain-Language Verification Guide</h2>
            <p className="efwv-lead">
              Short explanations of every status badge, freshness rule, and privacy safeguard used
              in this directory.
            </p>
            <dl className="efwv-glossary">
              {PLAIN_LANGUAGE_GLOSSARY.map((item) => (
                <div key={item.term} className="efwv-glossary-item">
                  <dt>{item.term}</dt>
                  <dd>{item.meaning}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </div>
    </div>
  );
}
