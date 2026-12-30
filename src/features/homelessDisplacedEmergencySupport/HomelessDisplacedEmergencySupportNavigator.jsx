import { useMemo, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import {
  DATA_KIND_LABELS,
  DISTRICTS,
  NAVIGATOR_META,
  OFFICIAL_SOURCES,
  PLAIN_LANGUAGE_GLOSSARY,
  RECORD_STATUS_META,
  SERVICE_CATEGORIES,
  SUPPORT_SERVICES,
} from './catalog.js';
import {
  buildAccessRuleDisplay,
  buildDatasetAudit,
  buildPlainTextSummary,
  evaluateDateFreshness,
  filterServices,
  getServiceFreshness,
  sortServices,
} from './engine.js';
import { safeOfficialUrl } from './privacy.js';
import IssueReportWorkflow from './IssueReportWorkflow.jsx';
import './workspace.css';

const TABS = [
  { id: 'navigator', label: 'Navigator & Filters' },
  { id: 'quality', label: 'Coverage Gaps & Duplicates' },
  { id: 'sources', label: 'Official Sources' },
  { id: 'report', label: 'Report Inaccessible / Closed' },
  { id: 'glossary', label: 'Plain-Language Guide' },
];

const DEFAULT_FILTERS = {
  query: '',
  stateId: 'all',
  districtId: 'all',
  category: 'all',
  status: 'all',
  freshness: 'all',
  requireRamp: false,
  requireAccessibleToilet: false,
  requireWater: false,
  requireWomenFamilyZone: false,
  duplicatesOnly: false,
};

const CATEGORY_MAP = new Map(SERVICE_CATEGORIES.map((c) => [c.id, c]));

function formatConfirmLabel(value) {
  if (value === 'yes' || value === 'available') return 'Confirmed (sample)';
  if (value === 'partial') return 'Partial';
  if (value === 'no') return 'No';
  return 'Not published';
}

export default function HomelessDisplacedEmergencySupportNavigator({
  initialServices = SUPPORT_SERVICES,
  initialSources = OFFICIAL_SOURCES,
  initialDistricts = DISTRICTS,
  referenceDate = NAVIGATOR_META.referenceDate,
  referenceTimestamp = NAVIGATOR_META.referenceTimestamp,
}) {
  const [activeTab, setActiveTab] = useState('navigator');
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [sortBy, setSortBy] = useState('status_priority');
  const [feedMode, setFeedMode] = useState('ready'); // ready | loading | error | source_unavailable
  const [retryCount, setRetryCount] = useState(0);
  const [reportServiceId, setReportServiceId] = useState(initialServices[0]?.id || '');
  const [copiedId, setCopiedId] = useState('');

  const sourceMap = useMemo(
    () => new Map(initialSources.map((s) => [s.id, s])),
    [initialSources],
  );
  const stateOptions = useMemo(() => {
    const seen = new Map();
    for (const d of initialDistricts) {
      if (!seen.has(d.stateId)) seen.set(d.stateId, d.stateName);
    }
    return [...seen.entries()].map(([id, name]) => ({ id, name }));
  }, [initialDistricts]);

  const districtOptions = useMemo(
    () =>
      filters.stateId === 'all'
        ? initialDistricts
        : initialDistricts.filter((d) => d.stateId === filters.stateId),
    [initialDistricts, filters.stateId],
  );

  const audit = useMemo(
    () =>
      buildDatasetAudit(initialServices, initialSources, initialDistricts, {
        referenceDate,
        referenceTimestamp,
      }),
    [initialServices, initialSources, initialDistricts, referenceDate, referenceTimestamp],
  );

  const filteredServices = useMemo(() => {
    const matched = filterServices(initialServices, filters, {
      sources: initialSources,
      referenceDate,
      referenceTimestamp,
      duplicateServiceIds: audit.duplicateServiceIds,
    });
    return sortServices(matched, sortBy, {
      sources: initialSources,
      referenceDate,
      referenceTimestamp,
    });
  }, [
    initialServices,
    filters,
    initialSources,
    referenceDate,
    referenceTimestamp,
    audit.duplicateServiceIds,
    sortBy,
  ]);

  function updateFilter(key, value) {
    setFilters((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'stateId') next.districtId = 'all';
      return next;
    });
  }

  function resetAll() {
    setFilters(DEFAULT_FILTERS);
    setSortBy('status_priority');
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
      setActiveTab(TABS[nextIndex].id);
      document.getElementById(`hdn-tab-${TABS[nextIndex].id}`)?.focus();
    }
  }

  function openReportFor(serviceId) {
    setReportServiceId(serviceId);
    setActiveTab('report');
  }

  function jumpToService(serviceId) {
    setFilters(DEFAULT_FILTERS);
    setFeedMode('ready');
    setActiveTab('navigator');
    setTimeout(() => {
      const el = document.getElementById(`hdn-service-${serviceId}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el?.focus();
    }, 0);
  }

  function handleCopySummary(service) {
    const text = buildPlainTextSummary(service, initialSources, {
      referenceDate,
      referenceTimestamp,
    });
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(text)
        .then(() => setCopiedId(service.id))
        .catch(() => setCopiedId(''));
    } else {
      setCopiedId(service.id);
    }
  }

  function handleRetry() {
    setRetryCount((c) => c + 1);
    setFeedMode('ready');
  }

  const selectedDistrictCoverage =
    filters.districtId !== 'all'
      ? audit.coverage.find((c) => c.district.id === filters.districtId) || null
      : null;

  return (
    <div className="hdn-root">
      <div className="hdn-container">
        <StandardPageHeader
          eyebrow="Emergency Displacement & Basic Services"
          badgeText="No Proof Required to Browse"
          badgeType="warning"
          align="left"
          maxWidth="900px"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Emergency Support Navigator' },
          ]}
          title="Homeless and Displaced Resident Emergency Support Navigator"
          subtitle="Find officially referenced night shelters, temporary relief centres, food support, sanitation facilities, and identity-document assistance — with timestamps, published access rules, coverage-gap checks, and safe local reporting."
        />

        <div
          className="hdn-callout hdn-callout--info"
          role="region"
          aria-label="Provenance and no-proof browsing notice"
        >
          <p>
            <strong>No proof required to browse:</strong> You do not need an ID, login, or address
            proof to use this navigator. Access rules are shown <em>only where published</em> by an
            official source. {NAVIGATOR_META.disclaimer}
          </p>
        </div>

        {(audit.staleServiceCount > 0 || audit.staleSourceCount > 0) && (
          <div className="hdn-callout hdn-callout--warning" role="status">
            <p>
              <strong>Stale-data notice:</strong> {audit.staleServiceCount} listed record(s) and{' '}
              {audit.staleSourceCount} linked official reference(s) are past their freshness window
              (reference snapshot: <code>{referenceDate}</code> / <code>{referenceTimestamp}</code>).
              Always confirm opening status through official portals before travelling.
            </p>
          </div>
        )}

        <section className="hdn-summary-strip" aria-label="Directory status summary">
          <div className="hdn-stat-card">
            <span className="hdn-stat-value">{audit.totalServices}</span>
            <span className="hdn-stat-label">Listed records (sample)</span>
          </div>
          <div className="hdn-stat-card">
            <span className="hdn-stat-value">{audit.staleServiceCount}</span>
            <span className="hdn-stat-label">Stale records or sources</span>
          </div>
          <div className="hdn-stat-card">
            <span className="hdn-stat-value">{audit.duplicateClusterCount}</span>
            <span className="hdn-stat-label">Duplicate location group(s)</span>
          </div>
          <div className="hdn-stat-card">
            <span className="hdn-stat-value">{audit.coverageGapDistrictCount}</span>
            <span className="hdn-stat-label">Districts with coverage gaps</span>
          </div>
          <div className="hdn-stat-card">
            <span className="hdn-stat-value">{audit.unavailableServiceCount}</span>
            <span className="hdn-stat-label">Unavailable upstream listings</span>
          </div>
        </section>

        <div
          className="hdn-tablist"
          role="tablist"
          aria-label="Emergency support navigator sections"
        >
          {TABS.map((tab, index) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`hdn-tab-${tab.id}`}
                type="button"
                role="tab"
                className={`hdn-tab${selected ? ' is-active' : ''}`}
                aria-selected={selected}
                aria-controls={`hdn-panel-${tab.id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {activeTab === 'navigator' && (
          <section
            id="hdn-panel-navigator"
            role="tabpanel"
            aria-labelledby="hdn-tab-navigator"
            className="hdn-panel"
          >
            <div className="hdn-toolbar-row">
              <div>
                <h2 className="hdn-section-title">Listed emergency support services</h2>
                <p className="hdn-lead">
                  Low-bandwidth plain-text view covering all five support categories. Unconfirmed
                  details are marked <strong>Not published</strong> — never guessed.
                </p>
              </div>
              <div className="hdn-actions" role="group" aria-label="Preview feed resilience states">
                <button
                  type="button"
                  className="hdn-btn hdn-btn--ghost"
                  onClick={() => setFeedMode('loading')}
                >
                  Preview loading
                </button>
                <button
                  type="button"
                  className="hdn-btn hdn-btn--ghost"
                  onClick={() => setFeedMode('source_unavailable')}
                >
                  Preview unavailable source
                </button>
                <button
                  type="button"
                  className="hdn-btn hdn-btn--ghost"
                  onClick={() => setFeedMode('error')}
                >
                  Preview feed error
                </button>
                {feedMode !== 'ready' && (
                  <button
                    type="button"
                    className="hdn-btn hdn-btn--secondary"
                    onClick={() => setFeedMode('ready')}
                  >
                    Return to listings
                  </button>
                )}
              </div>
            </div>

            {feedMode === 'loading' && (
              <LoadingState
                title="Refreshing emergency support directory"
                message="Checking official portal links, availability timestamps, and coverage status…"
              />
            )}

            {feedMode === 'source_unavailable' && (
              <div className="hdn-callout hdn-callout--danger" role="alert">
                <h3>Official upstream source temporarily unavailable</h3>
                <p>
                  We could not refresh live facility notices from the upstream directory. Do not
                  assume a shelter, kitchen, or desk is open or closed. Check these official fallback
                  portals directly:
                </p>
                <ul className="hdn-source-list">
                  <li>
                    <a href="https://sachet.ndma.gov.in/" target="_blank" rel="noopener noreferrer">
                      SACHET — NDMA Alert Portal
                    </a>{' '}
                    (National)
                  </li>
                  <li>
                    <a href="https://www.osdma.org/shelter-locations/" target="_blank" rel="noopener noreferrer">
                      OSDMA Shelter Locations Portal
                    </a>{' '}
                    (State — Odisha)
                  </li>
                  <li>
                    <a
                      href="https://www.india.gov.in/official-website-states-and-union-territories"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      National Portal of India — States &amp; UTs Directory
                    </a>{' '}
                    (National / All States &amp; UTs)
                  </li>
                </ul>
                <div className="hdn-actions">
                  <button
                    type="button"
                    className="hdn-btn hdn-btn--primary"
                    onClick={handleRetry}
                  >
                    Retry source check
                  </button>
                </div>
              </div>
            )}

            {feedMode === 'error' && (
              <ErrorState
                title="Upstream support status feed unavailable"
                errorCode="FEED_UNAVAILABLE"
                message="Could not retrieve live availability updates. Use official government portals below instead of relying on cached information."
                retryCount={retryCount}
                onRetry={handleRetry}
                retryLabel="Retry loading navigator"
                fallbackContent={
                  <ul className="hdn-source-list">
                    <li>
                      <a href="https://sachet.ndma.gov.in/" target="_blank" rel="noopener noreferrer">
                        SACHET — NDMA Official Alerts
                      </a>
                    </li>
                    <li>
                      <a href="https://pgportal.gov.in/" target="_blank" rel="noopener noreferrer">
                        CPGRAMS Public Grievance Portal
                      </a>
                    </li>
                  </ul>
                }
              />
            )}

            {feedMode === 'ready' && (
              <>
                <div className="hdn-filters" aria-label="Filter emergency support services">
                  <div className="hdn-filter-grid">
                    <div className="hdn-field">
                      <label htmlFor="hdn-search">Search services</label>
                      <input
                        id="hdn-search"
                        type="search"
                        placeholder="Shelter, meal, ward, toilet, ID desk…"
                        value={filters.query}
                        onChange={(e) => updateFilter('query', e.target.value)}
                      />
                    </div>

                    <div className="hdn-field">
                      <label htmlFor="hdn-category">Service category</label>
                      <select
                        id="hdn-category"
                        value={filters.category}
                        onChange={(e) => updateFilter('category', e.target.value)}
                      >
                        <option value="all">All 5 categories</option>
                        {SERVICE_CATEGORIES.map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {cat.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="hdn-field">
                      <label htmlFor="hdn-state">State</label>
                      <select
                        id="hdn-state"
                        value={filters.stateId}
                        onChange={(e) => updateFilter('stateId', e.target.value)}
                      >
                        <option value="all">All states</option>
                        {stateOptions.map((st) => (
                          <option key={st.id} value={st.id}>
                            {st.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="hdn-field">
                      <label htmlFor="hdn-district">District</label>
                      <select
                        id="hdn-district"
                        value={filters.districtId}
                        onChange={(e) => updateFilter('districtId', e.target.value)}
                      >
                        <option value="all">All districts</option>
                        {districtOptions.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name} ({d.stateName})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="hdn-field">
                      <label htmlFor="hdn-status">Listing status</label>
                      <select
                        id="hdn-status"
                        value={filters.status}
                        onChange={(e) => updateFilter('status', e.target.value)}
                      >
                        <option value="all">All statuses</option>
                        {Object.entries(RECORD_STATUS_META).map(([key, meta]) => (
                          <option key={key} value={key}>
                            {meta.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="hdn-field">
                      <label htmlFor="hdn-freshness">Freshness</label>
                      <select
                        id="hdn-freshness"
                        value={filters.freshness}
                        onChange={(e) => updateFilter('freshness', e.target.value)}
                      >
                        <option value="all">Any freshness</option>
                        <option value="fresh">Fresh only</option>
                        <option value="stale">Stale only</option>
                        <option value="needs_attention">Needs attention</option>
                      </select>
                    </div>

                    <div className="hdn-field">
                      <label htmlFor="hdn-sort">Sort by</label>
                      <select
                        id="hdn-sort"
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value)}
                      >
                        <option value="status_priority">Status priority</option>
                        <option value="freshness">Most recently verified</option>
                        <option value="name">Name (A–Z)</option>
                      </select>
                    </div>
                  </div>

                  <fieldset className="hdn-check-group">
                    <legend>Confirmed accessibility, facility &amp; quality filters</legend>
                    <label className="hdn-chip-check">
                      <input
                        type="checkbox"
                        checked={filters.requireRamp}
                        onChange={(e) => updateFilter('requireRamp', e.target.checked)}
                      />
                      <span>Step-free ramp</span>
                    </label>
                    <label className="hdn-chip-check">
                      <input
                        type="checkbox"
                        checked={filters.requireAccessibleToilet}
                        onChange={(e) => updateFilter('requireAccessibleToilet', e.target.checked)}
                      />
                      <span>Accessible toilet</span>
                    </label>
                    <label className="hdn-chip-check">
                      <input
                        type="checkbox"
                        checked={filters.requireWater}
                        onChange={(e) => updateFilter('requireWater', e.target.checked)}
                      />
                      <span>Drinking water</span>
                    </label>
                    <label className="hdn-chip-check">
                      <input
                        type="checkbox"
                        checked={filters.requireWomenFamilyZone}
                        onChange={(e) => updateFilter('requireWomenFamilyZone', e.target.checked)}
                      />
                      <span>Women / family zone</span>
                    </label>
                    <label className="hdn-chip-check">
                      <input
                        type="checkbox"
                        checked={filters.duplicatesOnly}
                        onChange={(e) => updateFilter('duplicatesOnly', e.target.checked)}
                      />
                      <span>Duplicate listings only</span>
                    </label>
                  </fieldset>

                  <div className="hdn-toolbar-row">
                    <p className="hdn-small" aria-live="polite">
                      Showing <strong>{filteredServices.length}</strong> of {initialServices.length}{' '}
                      listed records.
                    </p>
                    <button
                      type="button"
                      className="hdn-btn hdn-btn--secondary"
                      onClick={resetAll}
                    >
                      Clear all filters
                    </button>
                  </div>
                </div>

                {audit.duplicateClusterCount > 0 && !filters.duplicatesOnly && (
                  <div className="hdn-callout hdn-callout--warning" role="status">
                    <p>
                      <strong>Duplicate shelter alert:</strong> {audit.duplicateClusterCount}{' '}
                      physical location group appears more than once across notices. Both records
                      remain visible until an authorised authority merges them.{' '}
                      <button
                        type="button"
                        className="hdn-link-btn"
                        onClick={() => updateFilter('duplicatesOnly', true)}
                      >
                        Show duplicate records
                      </button>
                      {' · '}
                      <button
                        type="button"
                        className="hdn-link-btn"
                        onClick={() => setActiveTab('quality')}
                      >
                        Review coverage gaps &amp; duplicates
                      </button>
                    </p>
                  </div>
                )}

                {filteredServices.length === 0 ? (
                  <EmptyState
                    title={
                      selectedDistrictCoverage?.coverageStatus === 'gap'
                        ? `Coverage gap: No published listings for ${selectedDistrictCoverage.district.name}`
                        : 'No support records match your filters'
                    }
                    message={
                      selectedDistrictCoverage?.coverageStatus === 'gap'
                        ? `This dataset has zero published records for ${selectedDistrictCoverage.district.name}. Check official state/district portals on the Official Sources tab or clear filters.`
                        : 'Try clearing one or more filters or switching categories to view other listed options.'
                    }
                    provenanceNote="No proof or ID is required to browse. Missing records mean unpublished here — not necessarily that no facility exists locally."
                    actionLabel="Reset filters"
                    onAction={resetAll}
                  />
                ) : (
                  <div className="hdn-card-list">
                    {filteredServices.map((svc) => {
                      const category = CATEGORY_MAP.get(svc.category);
                      const statusMeta = RECORD_STATUS_META[svc.status] || RECORD_STATUS_META.incomplete;
                      const freshness = getServiceFreshness(svc, {
                        sources: initialSources,
                        referenceDate,
                        referenceTimestamp,
                      });
                      const accessRule = buildAccessRuleDisplay(svc, initialSources);
                      const isDuplicate = audit.duplicateServiceIds.has(svc.id);

                      return (
                        <article
                          key={svc.id}
                          id={`hdn-service-${svc.id}`}
                          tabIndex={-1}
                          className={`hdn-service-card hdn-service-card--${statusMeta.tone}`}
                        >
                          <div className="hdn-card-header">
                            <div>
                              <div className="hdn-badge-row">
                                <span className={`hdn-badge hdn-badge--${statusMeta.tone}`}>
                                  <span aria-hidden="true">{statusMeta.symbol}</span> {statusMeta.label}
                                </span>
                                <span className="hdn-badge hdn-badge--neutral">
                                  {category?.shortLabel || svc.category}
                                </span>
                                <span className="hdn-badge hdn-badge--muted">
                                  {DATA_KIND_LABELS[svc.dataKind] || svc.dataKind}
                                </span>
                                {isDuplicate && (
                                  <span className="hdn-badge hdn-badge--warning">
                                    Possible duplicate
                                  </span>
                                )}
                              </div>
                              <h3 className="hdn-card-title">{svc.name}</h3>
                              <p className="hdn-meta">
                                {svc.wardLabel} · District: <strong>{svc.districtId}</strong> ·{' '}
                                {svc.operatorLabel}
                              </p>
                            </div>

                            <div className="hdn-freshness-box">
                              <span>
                                <strong>Last verified:</strong> {svc.lastVerifiedAt || 'Unavailable'}
                              </span>
                              <span>{freshness.label}</span>
                              <span>
                                <strong>Availability timestamp:</strong>{' '}
                                {svc.availabilityUpdatedAt || 'Unavailable'}
                              </span>
                              <span>{freshness.availability.label}</span>
                            </div>
                          </div>

                          {svc.status === 'unavailable' && (
                            <p className="hdn-gap-line hdn-gap-line--danger">
                              <strong>Source unavailable:</strong> Upstream feed could not be
                              refreshed. Do not rely on this record alone; use official links below.
                            </p>
                          )}

                          {freshness.staleSourceCount > 0 && (
                            <p className="hdn-gap-line">
                              <strong>Stale linked source:</strong>{' '}
                              {freshness.staleSourceTitles.join('; ')}
                            </p>
                          )}

                          <p className="hdn-small">{svc.availabilityNote}</p>

                          <div className="hdn-detail-grid">
                            <div className="hdn-detail-box">
                              <h4>Access rule</h4>
                              <p className="hdn-policy-pill">
                                {accessRule.published
                                  ? 'Published official guidance'
                                  : 'Not published — no proof to browse'}
                              </p>
                              <p className="hdn-small">{accessRule.text}</p>
                              {accessRule.published && accessRule.sourceUrl && (
                                <p className="hdn-meta">
                                  Rule source:{' '}
                                  <a
                                    href={accessRule.sourceUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                  >
                                    {accessRule.sourceTitle}
                                  </a>{' '}
                                  (verified {accessRule.lastVerifiedAt})
                                </p>
                              )}
                            </div>

                            <div className="hdn-detail-box">
                              <h4>Accessibility (where confirmed)</h4>
                              <ul>
                                <li>Step-free ramp: {formatConfirmLabel(svc.accessibility?.stepFreeRamp)}</li>
                                <li>
                                  Accessible toilet: {formatConfirmLabel(svc.accessibility?.accessibleToilet)}
                                </li>
                                <li>Clear signage: {formatConfirmLabel(svc.accessibility?.clearSignage)}</li>
                                <li>
                                  Women / family zone:{' '}
                                  {formatConfirmLabel(svc.accessibility?.womenAndFamilyZone)}
                                </li>
                                <li>Quiet space: {formatConfirmLabel(svc.accessibility?.quietSpace)}</li>
                              </ul>
                              {svc.accessibility?.notes && (
                                <p className="hdn-small">{svc.accessibility.notes}</p>
                              )}
                            </div>

                            <div className="hdn-detail-box">
                              <h4>Facilities &amp; essentials</h4>
                              <ul>
                                <li>Drinking water: {formatConfirmLabel(svc.facilities?.drinkingWater)}</li>
                                <li>
                                  Sanitation / toilets:{' '}
                                  {formatConfirmLabel(svc.facilities?.sanitationToilets)}
                                </li>
                                <li>
                                  Menstrual hygiene:{' '}
                                  {formatConfirmLabel(svc.facilities?.menstrualHygiene)}
                                </li>
                                <li>Cooked meals: {formatConfirmLabel(svc.facilities?.cookedMeals)}</li>
                                <li>
                                  Bedding / storage:{' '}
                                  {formatConfirmLabel(svc.facilities?.beddingAndStorage)}
                                </li>
                                <li>
                                  ID document desk: {formatConfirmLabel(svc.facilities?.documentDesk)}
                                </li>
                              </ul>
                              {svc.facilities?.notes && (
                                <p className="hdn-small">{svc.facilities.notes}</p>
                              )}
                            </div>
                          </div>

                          <div className="hdn-sources-row">
                            <strong>Contact &amp; verification guidance:</strong>{' '}
                            {svc.contactGuidance}
                            <ul>
                              {(svc.sourceIds || []).map((sid) => {
                                const src = sourceMap.get(sid);
                                if (!src) return null;
                                const href = safeOfficialUrl(src.url);
                                return (
                                  <li key={sid}>
                                    {href ? (
                                      <a href={href} target="_blank" rel="noopener noreferrer">
                                        {src.title}
                                      </a>
                                    ) : (
                                      src.title
                                    )}{' '}
                                    ({src.jurisdiction}, verified {src.lastVerifiedAt})
                                  </li>
                                );
                              })}
                            </ul>
                          </div>

                          <div className="hdn-actions">
                            <button
                              type="button"
                              className="hdn-btn hdn-btn--secondary"
                              onClick={() => openReportFor(svc.id)}
                            >
                              Report closed / inaccessible
                            </button>
                            <button
                              type="button"
                              className="hdn-btn hdn-btn--ghost"
                              onClick={() => handleCopySummary(svc)}
                            >
                              {copiedId === svc.id
                                ? 'Plain-text brief copied'
                                : 'Copy plain-text brief'}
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
        )}

        {activeTab === 'quality' && (
          <section
            id="hdn-panel-quality"
            role="tabpanel"
            aria-labelledby="hdn-tab-quality"
            className="hdn-panel"
          >
            <h2 className="hdn-section-title">District Coverage Gaps &amp; Duplicate Shelter Checks</h2>
            <p className="hdn-lead">
              Surfaces missing service categories by district and flags potential duplicate listings
              so data gaps are never hidden.
            </p>

            <h3>District coverage matrix</h3>
            <div className="hdn-table-wrap">
              <table className="hdn-table">
                <thead>
                  <tr>
                    <th scope="col">District</th>
                    <th scope="col">Status</th>
                    {SERVICE_CATEGORIES.map((cat) => (
                      <th key={cat.id} scope="col">
                        {cat.shortLabel}
                      </th>
                    ))}
                    <th scope="col">Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {audit.coverage.map((row) => (
                    <tr key={row.district.id}>
                      <td>
                        <strong>{row.district.name}</strong>
                        <br />
                        <span className="hdn-meta">{row.district.stateName}</span>
                      </td>
                      <td>
                        <span
                          className={`hdn-badge hdn-badge--${
                            row.coverageStatus === 'covered'
                              ? 'success'
                              : row.coverageStatus === 'gap'
                                ? 'danger'
                                : 'warning'
                          }`}
                        >
                          {row.coverageStatus === 'covered'
                            ? 'Covered'
                            : row.coverageStatus === 'gap'
                              ? 'Coverage gap (0 listings)'
                              : 'Partial coverage'}
                        </span>
                      </td>
                      {SERVICE_CATEGORIES.map((cat) => {
                        const cell = row.byCategory[cat.id];
                        return (
                          <td key={cat.id}>
                            {cell.usable === 0
                              ? 'Gap (0 usable)'
                              : `${cell.usable} usable (${cell.current} fresh)`}
                          </td>
                        );
                      })}
                      <td>
                        {row.missingCategories.length > 0
                          ? `Missing: ${row.missingCategories.map((c) => c.shortLabel).join(', ')}`
                          : row.staleOnlyCategories.length > 0
                            ? `Stale only: ${row.staleOnlyCategories.map((c) => c.shortLabel).join(', ')}`
                            : 'All 5 categories listed'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="hdn-authority-card">
              <h3>Detected duplicate location groups ({audit.duplicateClusterCount})</h3>
              {audit.duplicateClusters.length === 0 ? (
                <p className="hdn-small">No duplicate listings detected in the current dataset.</p>
              ) : (
                <ul className="hdn-draft-list">
                  {audit.duplicateClusters.map((cluster) => (
                    <li key={cluster.clusterKey} className="hdn-draft-item">
                      <p className="hdn-small">
                        <strong>{cluster.districtId}</strong> · {cluster.reason} (
                        {cluster.records.length} records retained for reconciliation)
                      </p>
                      <ul className="hdn-source-list">
                        {cluster.records.map((rec) => (
                          <li key={rec.id}>
                            <button
                              type="button"
                              className="hdn-link-btn"
                              onClick={() => jumpToService(rec.id)}
                            >
                              {rec.name}
                            </button>{' '}
                            — status: {rec.status}, verified {rec.lastVerifiedAt || 'unavailable'}
                          </li>
                        ))}
                      </ul>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        )}

        {activeTab === 'sources' && (
          <section
            id="hdn-panel-sources"
            role="tabpanel"
            aria-labelledby="hdn-tab-sources"
            className="hdn-panel"
          >
            <h2 className="hdn-section-title">Official Sources, Ownership &amp; Freshness</h2>
            <p className="hdn-lead">
              Every listing links to one or more public government or statutory portals below. Check
              the jurisdiction, owner, and last-verified date before relying on guidance.
            </p>
            <div className="hdn-table-wrap">
              <table className="hdn-table">
                <thead>
                  <tr>
                    <th scope="col">Source &amp; URL</th>
                    <th scope="col">Jurisdiction</th>
                    <th scope="col">Owner</th>
                    <th scope="col">Last verified</th>
                    <th scope="col">Freshness</th>
                  </tr>
                </thead>
                <tbody>
                  {initialSources.map((src) => {
                    const href = safeOfficialUrl(src.url);
                    const fresh = evaluateDateFreshness(src.lastVerifiedAt, {
                      referenceDate,
                      agingAfterDays: Math.floor(
                        (src.freshnessSlaDays || NAVIGATOR_META.policyStaleAfterDays) / 2,
                      ),
                      staleAfterDays: src.freshnessSlaDays || NAVIGATOR_META.policyStaleAfterDays,
                    });
                    return (
                      <tr key={src.id}>
                        <td>
                          {href ? (
                            <a href={href} target="_blank" rel="noopener noreferrer">
                              {src.title}
                            </a>
                          ) : (
                            src.title
                          )}
                          <br />
                          <span className="hdn-meta">{href}</span>
                          <br />
                          <span className="hdn-small">{src.summary}</span>
                        </td>
                        <td>{src.jurisdiction}</td>
                        <td>{src.owner}</td>
                        <td>{src.lastVerifiedAt}</td>
                        <td>
                          <span
                            className={`hdn-badge hdn-badge--${
                              fresh.state === 'fresh'
                                ? 'success'
                                : fresh.state === 'aging'
                                  ? 'warning'
                                  : 'danger'
                            }`}
                          >
                            {fresh.label}
                          </span>
                          <br />
                          <span className="hdn-meta">{src.verificationNote}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {activeTab === 'report' && (
          <IssueReportWorkflow
            services={initialServices}
            sources={initialSources}
            selectedServiceId={reportServiceId}
            onSelectServiceId={setReportServiceId}
          />
        )}

        {activeTab === 'glossary' && (
          <section
            id="hdn-panel-glossary"
            role="tabpanel"
            aria-labelledby="hdn-tab-glossary"
            className="hdn-panel"
          >
            <h2 className="hdn-section-title">Plain-Language Guide</h2>
            <p className="hdn-lead">
              Short explanations of terms used in this navigator. Designed to read clearly on small
              screens and low-bandwidth connections.
            </p>
            <dl className="hdn-glossary-grid">
              {PLAIN_LANGUAGE_GLOSSARY.map((item) => (
                <div key={item.term} className="hdn-detail-box">
                  <dt>
                    <strong>{item.term}</strong>
                  </dt>
                  <dd className="hdn-small">{item.meaning}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
      </div>
    </div>
  );
}
