import { useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import {
  AUTHORITIES,
  DATA_KIND_LABELS,
  DIRECTORY_META,
  FACILITY_TYPE_META,
  INITIAL_REVIEW_QUEUE,
  OFFICIAL_SOURCES,
  PLAIN_LANGUAGE_GLOSSARY,
  RECORD_STATUS_META,
  SAFETY_BOUNDARIES,
  SERVICE_RECORDS,
  STATE_PROFILES,
  TRIAGE_META,
} from './catalog.js';
import {
  buildDatasetAudit,
  buildPrintableRecordBrief,
  classifyReportTriage,
  detectDuplicateLocations,
  evaluateFreshness,
  evaluateServiceHourChange,
  filterServiceRecords,
  getRecordFreshness,
  resolveAuthorityInfo,
  sortServiceRecords,
} from './engine.js';
import { safeOfficialUrl } from './privacy.js';
import ReviewQueuePanel from './ReviewQueuePanel.jsx';
import './workspace.css';

const TABS = [
  { id: 'directory', label: 'Directory & Filters' },
  { id: 'triage', label: 'Routine vs Hazard' },
  { id: 'review', label: 'Review Queue' },
  { id: 'sources', label: 'Official Sources' },
  { id: 'glossary', label: 'Glossary & Limits' },
];

const DEFAULT_FILTERS = {
  query: '',
  stateId: 'all',
  districtId: 'all',
  facilityType: 'all',
  triageClass: 'all',
  status: 'all',
  freshness: 'all',
  requireStepFree: false,
  requireAccessibleStall: false,
  requireHandwashing: false,
  requirePublishedHours: false,
  onlyChangedHours: false,
  onlyDuplicates: false,
};

function formatAvailability(val) {
  if (val === 'yes') return 'Yes (published)';
  if (val === 'partial') return 'Partial (published)';
  if (val === 'no') return 'No (authority stated absent)';
  return 'Not published';
}

export default function EmergencySanitationWasteDirectory({
  initialRecords = SERVICE_RECORDS,
  initialSources = OFFICIAL_SOURCES,
  initialReviewQueue = INITIAL_REVIEW_QUEUE,
  referenceDate = DIRECTORY_META.referenceDate,
}) {
  const [activeTab, setActiveTab] = useState('directory');
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [sortBy, setSortBy] = useState('hazard_first');
  const [feedMode, setFeedMode] = useState('ready'); // ready | loading | error | unavailable
  const [retryCount, setRetryCount] = useState(0);
  const [lowBandwidth, setLowBandwidth] = useState(false);
  const [triageInput, setTriageInput] = useState('');
  const [selectedAuthority, setSelectedAuthority] = useState({
    stateId: 'odisha',
    authorityId: 'spcb-pcc',
  });
  const [selectedReviewRecordId, setSelectedReviewRecordId] = useState(
    initialRecords[0]?.id || '',
  );
  const [copiedId, setCopiedId] = useState('');
  const tabRefs = useRef([]);

  const sourceMap = useMemo(
    () => new Map(initialSources.map((s) => [s.id, s])),
    [initialSources],
  );
  const stateMap = useMemo(
    () => new Map(STATE_PROFILES.map((s) => [s.id, s])),
    [],
  );
  const authorityMap = useMemo(
    () => new Map(AUTHORITIES.map((a) => [a.id, a])),
    [],
  );

  const audit = useMemo(
    () => buildDatasetAudit(initialRecords, initialSources, referenceDate),
    [initialRecords, initialSources, referenceDate],
  );

  const duplicateInfo = useMemo(
    () => detectDuplicateLocations(initialRecords),
    [initialRecords],
  );

  const availableDistricts = useMemo(() => {
    if (filters.stateId === 'all') {
      return STATE_PROFILES.flatMap((st) =>
        st.districts.map((d) => ({ ...d, stateName: st.name })),
      );
    }
    const st = stateMap.get(filters.stateId);
    return st ? st.districts.map((d) => ({ ...d, stateName: st.name })) : [];
  }, [filters.stateId, stateMap]);

  const filteredRecords = useMemo(() => {
    const matched = filterServiceRecords(initialRecords, filters, {
      sources: initialSources,
      referenceDate,
    });
    return sortServiceRecords(matched, sortBy, {
      sources: initialSources,
      referenceDate,
    });
  }, [initialRecords, filters, initialSources, referenceDate, sortBy]);

  const triagePreview = useMemo(
    () => (triageInput.trim() ? classifyReportTriage(triageInput) : null),
    [triageInput],
  );

  const resolvedAuthority = useMemo(
    () =>
      resolveAuthorityInfo(
        selectedAuthority.stateId,
        selectedAuthority.authorityId,
        initialSources,
      ),
    [selectedAuthority, initialSources],
  );

  const fallbackPortals = useMemo(
    () =>
      ['sachet-ndma', 'cpcb-spcb-directory', 'osdma-emergency', 'ksdma-main', 'asdma-main']
        .map((id) => sourceMap.get(id))
        .filter(Boolean),
    [sourceMap],
  );

  const handleTabKeyDown = (event, index) => {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    else return;

    event.preventDefault();
    setActiveTab(TABS[nextIndex].id);
    if (tabRefs.current[nextIndex]) {
      tabRefs.current[nextIndex].focus();
    }
  };

  const handleCopyBrief = async (record) => {
    const brief = buildPrintableRecordBrief(record, initialSources, referenceDate);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(brief);
      }
      setCopiedId(record.id);
    } catch {
      setCopiedId('');
    }
  };

  const openReviewForRecord = (recordId) => {
    setSelectedReviewRecordId(recordId);
    setActiveTab('review');
  };

  const updateFilter = (key, value) => {
    setFilters((prev) => {
      if (key === 'stateId') return { ...prev, stateId: value, districtId: 'all' };
      return { ...prev, [key]: value };
    });
  };

  return (
    <div className={`eswd-root${lowBandwidth ? ' eswd-root--compact' : ''}`}>
      <div className="eswd-container">
        <StandardPageHeader
          eyebrow="Emergency Sanitation & Public Health"
          badgeText="Text-first · Low-bandwidth"
          badgeType="warning"
          title="Emergency Sanitation & Safe Waste Collection Service Directory"
          subtitle="Officially referenced emergency sanitation facilities, temporary toilets, waste collection points, and hazardous waste reporting channels — with published-only details, routine-vs-hazard separation, and a privacy-safe review queue."
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Emergency Sanitation & Waste Directory' },
          ]}
          align="left"
          maxWidth="840px"
        >
          <button
            type="button"
            className="eswd-btn eswd-btn--secondary"
            aria-pressed={lowBandwidth}
            onClick={() => setLowBandwidth((prev) => !prev)}
          >
            {lowBandwidth ? 'Standard view' : 'Low-bandwidth text view'}
          </button>
          <button
            type="button"
            className="eswd-btn eswd-btn--ghost"
            onClick={() => window.print()}
          >
            Print plain guide
          </button>
        </StandardPageHeader>

        <div className="eswd-callout eswd-callout--info" role="note">
          <strong>Data provenance & limits:</strong> {DIRECTORY_META.disclaimer} Reference date:{' '}
          <strong>{referenceDate}</strong>.
        </div>

        <div className="eswd-callout eswd-callout--danger" role="note">
          <strong>Safety boundary — no DIY hazardous handling:</strong>{' '}
          Do not touch, open, move, burn, or attempt to clean up chemical spills, industrial drums,
          medical/sharps waste, or raw sewage. Keep clear and report to the responsible authority.
        </div>

        {(audit.staleRecordCount > 0 || audit.staleSourcesCount > 0) && (
          <div className="eswd-callout eswd-callout--warning" role="status">
            <strong>Stale-data notice:</strong> {audit.staleRecordCount} listing(s) and{' '}
            {audit.staleSourcesCount} linked official reference(s) exceed the freshness window (
            {DIRECTORY_META.recordStaleAfterDays}d for emergency listings). Always confirm with the
            responsible authority before travelling.
          </div>
        )}

        <section className="eswd-summary-strip" aria-label="Directory summary">
          <div className="eswd-stat-card">
            <span className="eswd-stat-value">{audit.totalRecords}</span>
            <span className="eswd-stat-label">Total sample listings</span>
          </div>
          <div className="eswd-stat-card">
            <span className="eswd-stat-value">{audit.immediateHazardCount}</span>
            <span className="eswd-stat-label">Immediate hazard channels</span>
          </div>
          <div className="eswd-stat-card">
            <span className="eswd-stat-value">{audit.duplicateClusterCount}</span>
            <span className="eswd-stat-label">Duplicate clusters flagged</span>
          </div>
          <div className="eswd-stat-card">
            <span className="eswd-stat-value">{audit.changedHoursCount}</span>
            <span className="eswd-stat-label">Changed service hours</span>
          </div>
          <div className="eswd-stat-card">
            <span className="eswd-stat-value">{audit.staleRecordCount}</span>
            <span className="eswd-stat-label">Stale listings (&gt;7d / old source)</span>
          </div>
          <div className="eswd-stat-card">
            <span className="eswd-stat-value">{audit.unavailableCount}</span>
            <span className="eswd-stat-label">Unavailable upstream feeds</span>
          </div>
        </section>

        <div className="eswd-tablist" role="tablist" aria-label="Directory sections">
          {TABS.map((tab, idx) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                id={`eswd-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-controls={`eswd-panel-${tab.id}`}
                tabIndex={isSelected ? 0 : -1}
                className={`eswd-tab${isSelected ? ' is-active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <section
          id="eswd-panel-directory"
          role="tabpanel"
          aria-labelledby="eswd-tab-directory"
          hidden={activeTab !== 'directory'}
          className="eswd-panel"
        >
          <div className="eswd-toolbar-row">
            <div>
              <h2 className="eswd-section-title">Service directory</h2>
              <p className="eswd-lead">
                Accessibility, service windows, and last-confirmed dates appear only when published
                by the responsible authority.
              </p>
            </div>
            <div className="eswd-state-switches" role="group" aria-label="Preview feed states">
              <button
                type="button"
                className="eswd-btn eswd-btn--ghost"
                onClick={() => setFeedMode('loading')}
              >
                Preview loading
              </button>
              <button
                type="button"
                className="eswd-btn eswd-btn--ghost"
                onClick={() => setFeedMode('unavailable')}
              >
                Preview unavailable source
              </button>
              <button
                type="button"
                className="eswd-btn eswd-btn--ghost"
                onClick={() => setFeedMode('error')}
              >
                Preview feed error
              </button>
              {feedMode !== 'ready' && (
                <button
                  type="button"
                  className="eswd-btn eswd-btn--secondary"
                  onClick={() => setFeedMode('ready')}
                >
                  Show directory
                </button>
              )}
            </div>
          </div>

          {feedMode === 'loading' && (
            <LoadingState
              title="Refreshing sanitation directory notices"
              message="Checking official source dates, duplicate flags, and service-hour updates..."
            />
          )}

          {feedMode === 'error' && (
            <ErrorState
              title="Upstream sanitation status feed unavailable"
              errorCode="FEED_TIMEOUT"
              message="Could not refresh emergency sanitation and waste notices. No availability is assumed. Use the official portals below."
              retryCount={retryCount}
              maxRetries={3}
              retryLabel="Retry loading directory"
              onRetry={() => {
                setRetryCount((c) => c + 1);
                setFeedMode('ready');
              }}
              fallbackContent={
                <div className="eswd-fallback-links">
                  <p className="eswd-small"><strong>Official fallback portals:</strong></p>
                  <ul className="eswd-compact-list">
                    {fallbackPortals.map((src) => (
                      <li key={src.id}>
                        <a href={safeOfficialUrl(src.url)} target="_blank" rel="noopener noreferrer">
                          {src.title}
                        </a>{' '}
                        ({src.jurisdiction}, verified {src.lastVerifiedAt})
                      </li>
                    ))}
                  </ul>
                </div>
              }
            />
          )}

          {feedMode === 'unavailable' && (
            <div className="eswd-callout eswd-callout--danger" role="alert">
              <h3>Official source temporarily unavailable</h3>
              <p className="eswd-small">
                The upstream municipal or disaster-management notice source cannot be reached right
                now. Do not assume any temporary toilet or waste collection point is open. Check the
                official portals below directly.
              </p>
              <ul className="eswd-compact-list">
                {fallbackPortals.map((src) => (
                  <li key={src.id}>
                    <a href={safeOfficialUrl(src.url)} target="_blank" rel="noopener noreferrer">
                      {src.title}
                    </a>{' '}
                    — {safeOfficialUrl(src.url)} ({src.jurisdiction})
                  </li>
                ))}
              </ul>
              <div className="eswd-actions">
                <button
                  type="button"
                  className="eswd-btn eswd-btn--secondary"
                  onClick={() => setFeedMode('ready')}
                >
                  Return to cached directory
                </button>
              </div>
            </div>
          )}

          {feedMode === 'ready' && (
            <>
              <div className="eswd-filters">
                <div className="eswd-filter-grid">
                  <div className="eswd-field">
                    <label htmlFor="eswd-search">Search listings</label>
                    <input
                      id="eswd-search"
                      type="search"
                      placeholder="Ward, landmark, toilets, chemical, sewage..."
                      value={filters.query}
                      onChange={(e) => updateFilter('query', e.target.value)}
                    />
                  </div>
                  <div className="eswd-field">
                    <label htmlFor="eswd-state">State</label>
                    <select
                      id="eswd-state"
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
                  <div className="eswd-field">
                    <label htmlFor="eswd-district">District</label>
                    <select
                      id="eswd-district"
                      value={filters.districtId}
                      onChange={(e) => updateFilter('districtId', e.target.value)}
                    >
                      <option value="all">All districts</option>
                      {availableDistricts.map((dist) => (
                        <option key={dist.id} value={dist.id}>
                          {dist.name} ({dist.stateName})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="eswd-field">
                    <label htmlFor="eswd-type">Service type</label>
                    <select
                      id="eswd-type"
                      value={filters.facilityType}
                      onChange={(e) => updateFilter('facilityType', e.target.value)}
                    >
                      <option value="all">All service types</option>
                      {Object.entries(FACILITY_TYPE_META).map(([id, meta]) => (
                        <option key={id} value={id}>
                          {meta.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="eswd-field">
                    <label htmlFor="eswd-triage">Triage category</label>
                    <select
                      id="eswd-triage"
                      value={filters.triageClass}
                      onChange={(e) => updateFilter('triageClass', e.target.value)}
                    >
                      <option value="all">Routine & immediate hazards</option>
                      <option value="immediate_hazard">Immediate public-health hazard</option>
                      <option value="routine_civic">Routine civic complaint</option>
                    </select>
                  </div>
                  <div className="eswd-field">
                    <label htmlFor="eswd-status">Verification status</label>
                    <select
                      id="eswd-status"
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
                  <div className="eswd-field">
                    <label htmlFor="eswd-freshness">Freshness window</label>
                    <select
                      id="eswd-freshness"
                      value={filters.freshness}
                      onChange={(e) => updateFilter('freshness', e.target.value)}
                    >
                      <option value="all">Any confirmation age</option>
                      <option value="fresh">Fresh (≤3 days)</option>
                      <option value="stale">Stale (&gt;7 days or stale source)</option>
                      <option value="unknown">Date not published</option>
                    </select>
                  </div>
                  <div className="eswd-field">
                    <label htmlFor="eswd-sort">Sort order</label>
                    <select
                      id="eswd-sort"
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value)}
                    >
                      <option value="hazard_first">Hazards & alerts first</option>
                      <option value="needs_attention">Needs attention first</option>
                      <option value="recently_confirmed">Most recently confirmed</option>
                      <option value="name">Name (A–Z)</option>
                    </select>
                  </div>
                </div>

                <fieldset className="eswd-check-group">
                  <legend>Filter by published features & change flags</legend>
                  <label className="eswd-chip-check">
                    <input
                      type="checkbox"
                      checked={filters.requireStepFree}
                      onChange={(e) => updateFilter('requireStepFree', e.target.checked)}
                    />
                    Step-free access published
                  </label>
                  <label className="eswd-chip-check">
                    <input
                      type="checkbox"
                      checked={filters.requireAccessibleStall}
                      onChange={(e) => updateFilter('requireAccessibleStall', e.target.checked)}
                    />
                    Accessible stall published
                  </label>
                  <label className="eswd-chip-check">
                    <input
                      type="checkbox"
                      checked={filters.requireHandwashing}
                      onChange={(e) => updateFilter('requireHandwashing', e.target.checked)}
                    />
                    Handwashing published
                  </label>
                  <label className="eswd-chip-check">
                    <input
                      type="checkbox"
                      checked={filters.requirePublishedHours}
                      onChange={(e) => updateFilter('requirePublishedHours', e.target.checked)}
                    />
                    Published hours only
                  </label>
                  <label className="eswd-chip-check">
                    <input
                      type="checkbox"
                      checked={filters.onlyChangedHours}
                      onChange={(e) => updateFilter('onlyChangedHours', e.target.checked)}
                    />
                    Changed service hours
                  </label>
                  <label className="eswd-chip-check">
                    <input
                      type="checkbox"
                      checked={filters.onlyDuplicates}
                      onChange={(e) => updateFilter('onlyDuplicates', e.target.checked)}
                    />
                    Possible duplicates
                  </label>
                </fieldset>

                <div className="eswd-toolbar-row">
                  <p className="eswd-meta" role="status" aria-live="polite">
                    Showing <strong>{filteredRecords.length}</strong> of {initialRecords.length}{' '}
                    sample listings
                  </p>
                  <button
                    type="button"
                    className="eswd-btn eswd-btn--ghost"
                    onClick={() => setFilters(DEFAULT_FILTERS)}
                  >
                    Clear all filters
                  </button>
                </div>
              </div>

              {filteredRecords.length === 0 ? (
                <EmptyState
                  title="No sanitation or waste listings match your filters"
                  message="No records matched your current filters. Clear filters to view all sample listings and official hazard reporting channels."
                  actionLabel="Clear all filters"
                  onAction={() => setFilters(DEFAULT_FILTERS)}
                  provenanceNote="Unlisted locations are not assumed open or closed — verify via official SDMA/ULB portals."
                />
              ) : (
                <div className="eswd-card-list">
                  {filteredRecords.map((rec) => {
                    const statusMeta = RECORD_STATUS_META[rec.status] || {
                      label: rec.status,
                      symbol: '?',
                      tone: 'neutral',
                    };
                    const typeMeta = FACILITY_TYPE_META[rec.facilityType] || {
                      label: rec.facilityType,
                    };
                    const triageMeta = TRIAGE_META[rec.triageClass] || {
                      label: rec.triageClass,
                      tone: 'neutral',
                    };
                    const freshness = getRecordFreshness(rec, {
                      sources: initialSources,
                      referenceDate,
                    });
                    const hourChange = evaluateServiceHourChange(rec);
                    const duplicatePeers = duplicateInfo.matchesById[rec.id] || [];
                    const authority = authorityMap.get(rec.authorityId);
                    const state = stateMap.get(rec.stateId);
                    const districtName =
                      state?.districts.find((d) => d.id === rec.districtId)?.name ||
                      rec.districtId;

                    return (
                      <article
                        key={rec.id}
                        className={`eswd-record-card eswd-record-card--${statusMeta.tone}${
                          rec.triageClass === 'immediate_hazard' ? ' eswd-record-card--hazard' : ''
                        }`}
                      >
                        <div className="eswd-card-header">
                          <div>
                            <div className="eswd-badge-row">
                              <span className={`eswd-badge eswd-badge--${triageMeta.tone}`}>
                                {triageMeta.label}
                              </span>
                              <span className="eswd-badge eswd-badge--neutral">
                                {typeMeta.label}
                              </span>
                              <span className={`eswd-badge eswd-badge--${statusMeta.tone}`}>
                                {statusMeta.symbol} {statusMeta.label}
                              </span>
                              {hourChange.hasChanged && (
                                <span className="eswd-badge eswd-badge--warning">
                                  Hours changed
                                </span>
                              )}
                              {duplicatePeers.length > 0 && (
                                <span className="eswd-badge eswd-badge--warning">
                                  Duplicate match: {duplicatePeers.join(', ')}
                                </span>
                              )}
                              <span className="eswd-badge eswd-badge--muted">
                                {DATA_KIND_LABELS[rec.dataKind]}
                              </span>
                            </div>
                            <h3 className="eswd-card-title">{rec.name}</h3>
                            <p className="eswd-meta">
                              {rec.wardLabel} · {rec.locationText} · {districtName},{' '}
                              {state?.name || rec.stateId}
                            </p>
                          </div>

                          <div className="eswd-freshness-box">
                            <strong>
                              Last confirmed:{' '}
                              {rec.lastConfirmedAt || 'Not published'}
                            </strong>
                            <span>{freshness.label}</span>
                            {rec.confirmedByAuthority && (
                              <span className="eswd-meta">{rec.confirmedByAuthority}</span>
                            )}
                          </div>
                        </div>

                        {freshness.staleSourceTitles.length > 0 && (
                          <div className="eswd-callout eswd-callout--warning">
                            <strong>Stale linked source:</strong>{' '}
                            {freshness.staleSourceTitles.join('; ')} — confirm details on current
                            official portals.
                          </div>
                        )}

                        {rec.status === 'conflicting' && (
                          <div className="eswd-callout eswd-callout--danger">
                            <strong>Source conflict detected:</strong> {rec.uncertaintyNote}
                          </div>
                        )}

                        {rec.status === 'unavailable' && (
                          <div className="eswd-callout eswd-callout--danger">
                            <strong>Source feed unavailable:</strong> {rec.uncertaintyNote}
                          </div>
                        )}

                        {duplicatePeers.length > 0 && (
                          <div className="eswd-callout eswd-callout--warning">
                            <strong>Possible duplicate location:</strong> Shares ward/landmark with{' '}
                            {duplicatePeers.join(', ')}. Reconcile in the Review Queue before
                            relying on differing service hours.
                          </div>
                        )}

                        <div className="eswd-detail-grid">
                          <div className="eswd-detail-box">
                            <h4>Service window (published only)</h4>
                            <p className="eswd-small">
                              {rec.serviceWindow?.published
                                ? rec.serviceWindow.windowText
                                : 'Not published by responsible authority — confirm locally.'}
                            </p>
                            {hourChange.hasChanged && (
                              <p className="eswd-gap-line eswd-small">
                                <strong>Previous hours:</strong> {hourChange.previousWindow} (changed{' '}
                                {hourChange.changedAt})
                              </p>
                            )}
                            {!lowBandwidth && rec.serviceWindow?.notes && (
                              <p className="eswd-meta">{rec.serviceWindow.notes}</p>
                            )}
                          </div>

                          <div className="eswd-detail-box">
                            <h4>Accessibility & sanitation details</h4>
                            <ul className="eswd-compact-list">
                              <li>Step-free access: {formatAvailability(rec.accessibility?.stepFreeAccess)}</li>
                              <li>Accessible stall: {formatAvailability(rec.accessibility?.accessibleStall)}</li>
                              <li>Handwashing station: {formatAvailability(rec.accessibility?.handwashingStation)}</li>
                              <li>Evening lighting: {formatAvailability(rec.accessibility?.lightingPublished)}</li>
                              <li>Gender-separated units: {formatAvailability(rec.accessibility?.genderSeparated)}</li>
                            </ul>
                            {!lowBandwidth && rec.accessibility?.notes && (
                              <p className="eswd-meta">{rec.accessibility.notes}</p>
                            )}
                          </div>

                          {!lowBandwidth && (
                            <div className="eswd-detail-box">
                              <h4>Responsible authority & guidance</h4>
                              <p className="eswd-small">
                                <strong>{authority?.name || rec.authorityId}</strong>
                              </p>
                              <p className="eswd-small">{rec.reportingNote}</p>
                              <p className="eswd-meta">
                                <strong>Uncertainty:</strong> {rec.uncertaintyNote}
                              </p>
                            </div>
                          )}
                        </div>

                        <div className="eswd-sources-row">
                          <strong>Official sources:</strong>
                          <ul className="eswd-compact-list">
                            {rec.sourceIds.map((sid) => {
                              const src = sourceMap.get(sid);
                              if (!src) return null;
                              const url = safeOfficialUrl(src.url);
                              return (
                                <li key={sid}>
                                  <a href={url} target="_blank" rel="noopener noreferrer">
                                    {src.title}
                                  </a>{' '}
                                  — <span className="eswd-meta">{url}</span> ({src.jurisdiction}, last
                                  verified {src.lastVerifiedAt})
                                </li>
                              );
                            })}
                          </ul>
                        </div>

                        <div className="eswd-actions">
                          <button
                            type="button"
                            className="eswd-btn eswd-btn--secondary"
                            onClick={() => openReviewForRecord(rec.id)}
                          >
                            Flag for review
                          </button>
                          <button
                            type="button"
                            className="eswd-btn eswd-btn--ghost"
                            onClick={() => handleCopyBrief(rec)}
                          >
                            {copiedId === rec.id ? 'Copied plain brief' : 'Copy plain-text brief'}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </section>

        <section
          id="eswd-panel-triage"
          role="tabpanel"
          aria-labelledby="eswd-tab-triage"
          hidden={activeTab !== 'triage'}
          className="eswd-panel"
        >
          <h2 className="eswd-section-title">
            Separate routine civic complaints from immediate public-health hazards
          </h2>
          <p className="eswd-lead">
            Routine upkeep problems and immediate hazardous exposures go to different authorities.
            No unsafe DIY handling instructions are provided on this page.
          </p>

          <div className="eswd-detail-grid">
            {Object.entries(TRIAGE_META).map(([key, meta]) => (
              <div
                key={key}
                className={`eswd-detail-box${
                  key === 'immediate_hazard' ? ' eswd-detail-box--danger' : ''
                }`}
              >
                <div className="eswd-badge-row">
                  <span className={`eswd-badge eswd-badge--${meta.tone}`}>
                    {meta.badgeSymbol} {meta.label}
                  </span>
                </div>
                <p className="eswd-small">{meta.summary}</p>
                <ul className="eswd-compact-list">
                  {meta.guidance.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="eswd-subpanel">
            <h3 className="eswd-subsection-title">Quick issue-type checker (local only)</h3>
            <div className="eswd-field">
              <label htmlFor="eswd-triage-input">
                Describe the sanitation or waste situation in plain words (no personal data)
              </label>
              <textarea
                id="eswd-triage-input"
                rows={2}
                placeholder="e.g. 'Overflowing raw sewage near drinking water tap' or 'Missed household dry waste pickup'"
                value={triageInput}
                onChange={(e) => setTriageInput(e.target.value)}
              />
            </div>
            {triagePreview && (
              <div
                className={`eswd-callout eswd-callout--${
                  triagePreview.triageClass === 'immediate_hazard' ? 'danger' : 'info'
                }`}
                role="status"
                aria-live="polite"
              >
                <p className="eswd-small">
                  <strong>Suggested category:</strong> {triagePreview.meta.label}
                  {triagePreview.matchedSignals.length > 0
                    ? ` (signals: ${triagePreview.matchedSignals.join(', ')})`
                    : ''}
                </p>
                <p className="eswd-small">
                  <strong>Recommended authority:</strong>{' '}
                  {authorityMap.get(triagePreview.recommendedAuthorityId)?.name}
                </p>
                <p className="eswd-meta">
                  This helper does not assess medical risk or send alerts. When in doubt during a
                  disaster, treat unknown waste or sewage contamination as an immediate hazard.
                </p>
              </div>
            )}
          </div>

          <div className="eswd-subpanel">
            <h3 className="eswd-subsection-title">Official authority routing by state</h3>
            <div className="eswd-form-grid">
              <div className="eswd-field">
                <label htmlFor="eswd-auth-state">State</label>
                <select
                  id="eswd-auth-state"
                  value={selectedAuthority.stateId}
                  onChange={(e) =>
                    setSelectedAuthority((prev) => ({ ...prev, stateId: e.target.value }))
                  }
                >
                  {STATE_PROFILES.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="eswd-field">
                <label htmlFor="eswd-auth-dept">Authority type</label>
                <select
                  id="eswd-auth-dept"
                  value={selectedAuthority.authorityId}
                  onChange={(e) =>
                    setSelectedAuthority((prev) => ({ ...prev, authorityId: e.target.value }))
                  }
                >
                  {AUTHORITIES.map((auth) => (
                    <option key={auth.id} value={auth.id}>
                      {auth.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="eswd-authority-card">
              <h4>
                {resolvedAuthority.authority.name} — {resolvedAuthority.state.name}
              </h4>
              <p className="eswd-small">{resolvedAuthority.authority.mandate}</p>
              <ul className="eswd-compact-list">
                {resolvedAuthority.portals.map((src) => (
                  <li key={src.id}>
                    <a href={safeOfficialUrl(src.url)} target="_blank" rel="noopener noreferrer">
                      {src.title}
                    </a>{' '}
                    ({src.jurisdiction}, verified {src.lastVerifiedAt})
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="eswd-callout eswd-callout--danger">
            <h3>Strict no-handling safety boundaries</h3>
            <ul className="eswd-compact-list">
              {SAFETY_BOUNDARIES.map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
            </ul>
          </div>
        </section>

        <section
          id="eswd-panel-review"
          role="tabpanel"
          aria-labelledby="eswd-tab-review"
          hidden={activeTab !== 'review'}
          className="eswd-panel"
        >
          <h2 className="eswd-section-title">Accuracy review queue</h2>
          <p className="eswd-lead">
            Inspect detected duplicate locations, review changed service hours, and draft
            privacy-redacted accuracy flags for inaccurate listings.
          </p>
          <ReviewQueuePanel
            records={initialRecords}
            initialQueue={initialReviewQueue}
            selectedRecordId={selectedReviewRecordId}
            onSelectRecord={setSelectedReviewRecordId}
          />
        </section>

        <section
          id="eswd-panel-sources"
          role="tabpanel"
          aria-labelledby="eswd-tab-sources"
          hidden={activeTab !== 'sources'}
          className="eswd-panel"
        >
          <h2 className="eswd-section-title">Official sources & ownership</h2>
          <p className="eswd-lead">
            Every authoritative reference displays its official URL, responsible owner,
            jurisdiction, and last-verified date.
          </p>
          <div className="eswd-table-wrap">
            <table className="eswd-table">
              <thead>
                <tr>
                  <th scope="col">Source & owner</th>
                  <th scope="col">Jurisdiction</th>
                  <th scope="col">Official URL</th>
                  <th scope="col">Last verified</th>
                  <th scope="col">Freshness</th>
                </tr>
              </thead>
              <tbody>
                {initialSources.map((src) => {
                  const sla = src.freshnessSlaDays || DIRECTORY_META.policyStaleAfterDays;
                  const sf = evaluateFreshness(src.lastVerifiedAt, {
                    referenceDate,
                    agingAfterDays: Math.floor(sla / 2),
                    staleAfterDays: sla,
                  });
                  const safeUrl = safeOfficialUrl(src.url);
                  return (
                    <tr key={src.id}>
                      <td>
                        <strong>{src.title}</strong>
                        <div className="eswd-meta">{src.owner}</div>
                        <div className="eswd-small">{src.summary}</div>
                      </td>
                      <td>{src.jurisdiction}</td>
                      <td>
                        <a href={safeUrl} target="_blank" rel="noopener noreferrer">
                          {safeUrl}
                        </a>
                      </td>
                      <td>{src.lastVerifiedAt}</td>
                      <td>
                        <span
                          className={`eswd-badge eswd-badge--${
                            sf.state === 'stale' || sf.state === 'unknown'
                              ? 'warning'
                              : sf.state === 'aging'
                                ? 'neutral'
                                : 'success'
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
        </section>

        <section
          id="eswd-panel-glossary"
          role="tabpanel"
          aria-labelledby="eswd-tab-glossary"
          hidden={activeTab !== 'glossary'}
          className="eswd-panel"
        >
          <h2 className="eswd-section-title">Plain-language glossary & limitations</h2>
          <dl className="eswd-glossary-grid">
            {PLAIN_LANGUAGE_GLOSSARY.map((item) => (
              <div key={item.term} className="eswd-detail-box">
                <dt>
                  <strong>{item.term}</strong>
                </dt>
                <dd className="eswd-small">{item.definition}</dd>
              </div>
            ))}
          </dl>

          <div className="eswd-callout eswd-callout--info">
            <h3>Known limitations</h3>
            <ul className="eswd-compact-list">
              <li>
                Sample listings are illustrative demonstrations and do not represent live municipal
                status, cubicle counts, water supply, or active disaster notices.
              </li>
              <li>
                No helpline phone numbers, email addresses, or response-time guarantees are invented
                or cached; always check the linked official agency portals for active contacts.
              </li>
              <li>
                The review queue saves locally in your browser with automatic PII redaction and does
                not transmit reports to government systems.
              </li>
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}
