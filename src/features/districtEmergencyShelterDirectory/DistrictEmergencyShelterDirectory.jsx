import { useMemo, useState } from 'react';
import { getCurrentActor } from '../../services/accessControl.js';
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
  OFFICIAL_SOURCES,
  PET_POLICY_LABELS,
  PLAIN_LANGUAGE_GLOSSARY,
  RECORD_STATUS_META,
  SHELTERS,
  STATE_PROFILES,
} from './catalog.js';
import {
  buildDatasetAudit,
  buildFacilitySummary,
  buildPrintableShelterBrief,
  evaluateFreshness,
  filterShelters,
  getShelterFreshness,
  resolveAuthority,
  sortShelters,
} from './engine.js';
import { safeOfficialUrl } from './privacy.js';
import CorrectionWorkflow from './CorrectionWorkflow.jsx';
import AuthorityStatusWorkflow from './AuthorityStatusWorkflow.jsx';
import './workspace.css';

const TABS = [
  { id: 'directory', label: 'Directory & Filters' },
  { id: 'status', label: 'Status & Confirmation' },
  { id: 'authority', label: 'Authority & Steps' },
  { id: 'sources', label: 'Official Sources' },
  { id: 'correction', label: 'Correction Workflow' },
  { id: 'glossary', label: 'Plain-Language Glossary' },
];

const DEFAULT_FILTERS = {
  query: '',
  stateId: 'all',
  districtId: 'all',
  departmentId: 'all',
  status: 'all',
  petFilter: 'all',
  freshness: 'all',
  requireRamp: false,
  requireAccessibleToilet: false,
  requireTestedWater: false,
  requireMedical: false,
  requireMenstrualHygiene: false,
  hideSuperseded: false,
};

function formatBoolLabel(val) {
  if (val === 'yes' || val === 'available') return 'Yes (published)';
  if (val === 'partial' || val === 'basic') return 'Partial';
  if (val === 'no') return 'No';
  return 'Not published';
}

export default function DistrictEmergencyShelterDirectory({
  initialShelters = SHELTERS,
  initialSources = OFFICIAL_SOURCES,
  referenceDate = DIRECTORY_META.referenceDate,
  actorOverride,
}) {
  const actor = actorOverride !== undefined ? actorOverride : getCurrentActor();
  const [activeTab, setActiveTab] = useState('directory');
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [sortBy, setSortBy] = useState('status_priority');
  const [feedMode, setFeedMode] = useState('ready'); // ready | loading | error
  const [retryCount, setRetryCount] = useState(0);
  const [selectedAuthority, setSelectedAuthority] = useState({
    stateId: 'odisha',
    districtId: 'balasore',
    departmentId: 'sdma-ddma',
  });
  const [correctionShelterId, setCorrectionShelterId] = useState(
    initialShelters[0]?.id || '',
  );
  const [copiedShelterId, setCopiedShelterId] = useState('');

  const sourceMap = useMemo(
    () => new Map(initialSources.map((s) => [s.id, s])),
    [initialSources],
  );
  const stateMap = useMemo(
    () => new Map(STATE_PROFILES.map((s) => [s.id, s])),
    [],
  );
  const departmentMap = useMemo(
    () => new Map(DEPARTMENTS.map((d) => [d.id, d])),
    [],
  );

  const audit = useMemo(
    () => buildDatasetAudit(initialShelters, initialSources, referenceDate),
    [initialShelters, initialSources, referenceDate],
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

  const filteredShelters = useMemo(() => {
    const matched = filterShelters(initialShelters, filters, {
      sources: initialSources,
      referenceDate,
    });
    return sortShelters(matched, sortBy, {
      sources: initialSources,
      referenceDate,
    });
  }, [initialShelters, filters, initialSources, referenceDate, sortBy]);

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
      if (key === 'stateId') {
        next.districtId = 'all';
      }
      return next;
    });
  }

  function resetFilters() {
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
      const btn = document.getElementById(`desd-tab-${TABS[nextIndex].id}`);
      btn?.focus();
    }
  }

  function openCorrectionFor(shelterId) {
    setCorrectionShelterId(shelterId);
    setActiveTab('correction');
  }

  function jumpToShelter(shelterId) {
    setFilters({ ...DEFAULT_FILTERS, query: '' });
    setFeedMode('ready');
    setActiveTab('directory');
    setTimeout(() => {
      const el = document.getElementById(`desd-shelter-${shelterId}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el?.focus();
    }, 0);
  }

  function handleCopyBrief(shelter) {
    const text = buildPrintableShelterBrief(shelter, initialSources, referenceDate);
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(text)
        .then(() => setCopiedShelterId(shelter.id))
        .catch(() => setCopiedShelterId(''));
    } else {
      setCopiedShelterId(shelter.id);
    }
  }

  function handleRetryFeed() {
    setRetryCount((c) => c + 1);
    setFeedMode('ready');
  }

  const authorityDistrictOptions =
    stateMap.get(selectedAuthority.stateId)?.districts || [];

  return (
    <div className="desd-root">
      <div className="desd-container">
        <StandardPageHeader
          eyebrow="Disaster Preparedness & Civic Accessibility"
          badgeText="Illustrative Sample + Official Links"
          badgeType="warning"
          align="left"
          maxWidth="880px"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Emergency Shelter Directory' },
          ]}
          title="Public Emergency Shelter Status, Service & Accessibility Directory"
          subtitle="Review sourced facility information and use the authority-confirmation workflow for opening, broad space-availability, service, and accessibility updates. Community reports stay unverified until a matching source owner reviews them."
        />

        <div className="desd-callout desd-callout--warning" role="region" aria-label="Important safety and provenance notice">
          <p>
            <strong>Before evacuating:</strong> {DIRECTORY_META.disclaimer}{' '}
            Always confirm active shelter openings on{' '}
            <a href={safeOfficialUrl('https://sachet.ndma.gov.in/')} target="_blank" rel="noopener noreferrer">
              SACHET (sachet.ndma.gov.in)
            </a>{' '}
            or with your District Emergency Operation Centre (DEOC).
          </p>
          <p className="desd-meta">
            Reference date: <strong>{referenceDate}</strong> · Facility freshness SLA:{' '}
            <strong>{DIRECTORY_META.facilityStaleAfterDays} days</strong> · Policy SLA:{' '}
            <strong>{DIRECTORY_META.policyStaleAfterDays} days</strong> · Emergency life-safety
            entry should never be delayed waiting for ID documents.
          </p>
        </div>

        <section className="desd-summary-strip" aria-label="Directory data freshness summary">
          <div className="desd-stat-card">
            <span className="desd-stat-value">{audit.dataKindBreakdown.officialSources}</span>
            <span className="desd-stat-label">Official source links</span>
          </div>
          <div className="desd-stat-card">
            <span className="desd-stat-value">{audit.statusCounts.verified}</span>
            <span className="desd-stat-label">✓ Current sample records</span>
          </div>
          <div className="desd-stat-card">
            <span className="desd-stat-value">{audit.statusCounts.stale + audit.staleSourceCount}</span>
            <span className="desd-stat-label">⏱ Stale records/sources</span>
          </div>
          <div className="desd-stat-card">
            <span className="desd-stat-value">
              {audit.statusCounts.conflicting + audit.statusCounts.incomplete + audit.statusCounts.unavailable}
            </span>
            <span className="desd-stat-label">! Conflicting / incomplete / down</span>
          </div>
        </section>

        <div className="desd-tablist" role="tablist" aria-label="Emergency shelter directory sections">
          {TABS.map((tab, idx) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`desd-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`desd-panel-${tab.id}`}
                tabIndex={selected ? 0 : -1}
                className={`desd-tab${selected ? ' is-active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {activeTab === 'directory' && (
          <section
            id="desd-panel-directory"
            role="tabpanel"
            aria-labelledby="desd-tab-directory"
            className="desd-panel"
          >
            <div className="desd-filters" aria-label="Filter shelters">
              <div className="desd-filter-grid">
                <div className="desd-field">
                  <label htmlFor="desd-search">Search shelters, wards, or needs</label>
                  <input
                    id="desd-search"
                    type="search"
                    placeholder="e.g. cyclone, ramp, crate, oxygen, Wayanad"
                    value={filters.query}
                    onChange={(e) => updateFilter('query', e.target.value)}
                  />
                </div>
                <div className="desd-field">
                  <label htmlFor="desd-state">State</label>
                  <select
                    id="desd-state"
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
                <div className="desd-field">
                  <label htmlFor="desd-district">District</label>
                  <select
                    id="desd-district"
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
                <div className="desd-field">
                  <label htmlFor="desd-dept">Responsible department</label>
                  <select
                    id="desd-dept"
                    value={filters.departmentId}
                    onChange={(e) => updateFilter('departmentId', e.target.value)}
                  >
                    <option value="all">All departments</option>
                    {DEPARTMENTS.map((dept) => (
                      <option key={dept.id} value={dept.id}>
                        {dept.shortLabel}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="desd-field">
                  <label htmlFor="desd-status">Record status</label>
                  <select
                    id="desd-status"
                    value={filters.status}
                    onChange={(e) => updateFilter('status', e.target.value)}
                  >
                    <option value="all">All statuses</option>
                    {Object.entries(RECORD_STATUS_META).map(([key, meta]) => (
                      <option key={key} value={key}>
                        {meta.symbol} {meta.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="desd-field">
                  <label htmlFor="desd-pet">Pet & service-animal policy</label>
                  <select
                    id="desd-pet"
                    value={filters.petFilter}
                    onChange={(e) => updateFilter('petFilter', e.target.value)}
                  >
                    <option value="all">Any pet policy</option>
                    <option value="pets_allowed">Pets allowed (crate/separated zone)</option>
                    <option value="service_animals">Service animals permitted inside</option>
                    {Object.entries(PET_POLICY_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="desd-field">
                  <label htmlFor="desd-freshness">Freshness</label>
                  <select
                    id="desd-freshness"
                    value={filters.freshness}
                    onChange={(e) => updateFilter('freshness', e.target.value)}
                  >
                    <option value="all">Any freshness</option>
                    <option value="fresh">Fresh (≤3 days)</option>
                    <option value="stale">Stale or date unavailable</option>
                    <option value="needs_attention">Needs attention / confirm locally</option>
                  </select>
                </div>
                <div className="desd-field">
                  <label htmlFor="desd-sort">Sort by</label>
                  <select
                    id="desd-sort"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                  >
                    <option value="status_priority">Status priority</option>
                    <option value="freshness">Most recently verified</option>
                    <option value="capacity_desc">Published capacity (high to low)</option>
                    <option value="name">Name (A–Z)</option>
                  </select>
                </div>
              </div>

              <fieldset className="desd-check-group">
                <legend>Essential facility filters</legend>
                <label className="desd-chip-check">
                  <input
                    type="checkbox"
                    checked={filters.requireRamp}
                    onChange={(e) => updateFilter('requireRamp', e.target.checked)}
                  />
                  Step-free ramp
                </label>
                <label className="desd-chip-check">
                  <input
                    type="checkbox"
                    checked={filters.requireAccessibleToilet}
                    onChange={(e) => updateFilter('requireAccessibleToilet', e.target.checked)}
                  />
                  Accessible toilet
                </label>
                <label className="desd-chip-check">
                  <input
                    type="checkbox"
                    checked={filters.requireTestedWater}
                    onChange={(e) => updateFilter('requireTestedWater', e.target.checked)}
                  />
                  Daily-tested water
                </label>
                <label className="desd-chip-check">
                  <input
                    type="checkbox"
                    checked={filters.requireMedical}
                    onChange={(e) => updateFilter('requireMedical', e.target.checked)}
                  />
                  First-aid station
                </label>
                <label className="desd-chip-check">
                  <input
                    type="checkbox"
                    checked={filters.requireMenstrualHygiene}
                    onChange={(e) => updateFilter('requireMenstrualHygiene', e.target.checked)}
                  />
                  Menstrual hygiene supplies
                </label>
                <label className="desd-chip-check">
                  <input
                    type="checkbox"
                    checked={filters.hideSuperseded}
                    onChange={(e) => updateFilter('hideSuperseded', e.target.checked)}
                  />
                  Hide superseded notices
                </label>
              </fieldset>

              <div className="desd-toolbar-row">
                <span className="desd-meta" role="status" aria-live="polite">
                  Showing <strong>{filteredShelters.length}</strong> of{' '}
                  <strong>{initialShelters.length}</strong> sample records
                </span>
                <div className="desd-actions">
                  <button
                    type="button"
                    className="desd-btn desd-btn--ghost"
                    onClick={resetFilters}
                  >
                    Reset filters
                  </button>
                  <button
                    type="button"
                    className="desd-btn desd-btn--ghost"
                    onClick={() => setFeedMode('loading')}
                  >
                    Preview loading
                  </button>
                  <button
                    type="button"
                    className="desd-btn desd-btn--ghost"
                    onClick={() => setFeedMode('error')}
                  >
                    Preview feed error
                  </button>
                  {feedMode !== 'ready' && (
                    <button
                      type="button"
                      className="desd-btn desd-btn--secondary"
                      onClick={() => setFeedMode('ready')}
                    >
                      Restore directory
                    </button>
                  )}
                </div>
              </div>
            </div>

            {feedMode === 'loading' && (
              <LoadingState
                title="Refreshing shelter directory status"
                message="Checking official source freshness dates. Please use SACHET or 112 if this is an active emergency."
              />
            )}

            {feedMode === 'error' && (
              <ErrorState
                title="Upstream shelter status feed unavailable"
                errorCode="FEED_TIMEOUT"
                message="The sample upstream district feed could not be loaded right now. Check official State SDMA portals or SACHET directly."
                retryCount={retryCount}
                onRetry={handleRetryFeed}
                retryLabel="Retry loading directory"
                fallbackContent={
                  <ul className="desd-source-list" style={{ marginTop: '0.75rem' }}>
                    {initialSources
                      .filter((s) => ['sachet-ndma', 'osdma-shelters', 'ksdma-main', 'asdma-main'].includes(s.id))
                      .map((s) => (
                        <li key={s.id}>
                          <a href={safeOfficialUrl(s.url)} target="_blank" rel="noopener noreferrer">
                            {s.title}
                          </a>{' '}
                          <span className="desd-meta">({s.jurisdiction})</span>
                        </li>
                      ))}
                  </ul>
                }
              />
            )}

            {feedMode === 'ready' && filteredShelters.length === 0 && (
              <EmptyState
                title="No shelter records match your filters"
                message="Try clearing one or more accessibility, pet policy, or status filters. Absence of a listing does not mean no emergency shelter exists in your ward—confirm with your District EOC."
                provenanceNote="Official fallback: SACHET (sachet.ndma.gov.in) · National Emergency Response 112."
                actionLabel="Clear all filters"
                onAction={resetFilters}
              />
            )}

            {feedMode === 'ready' && filteredShelters.length > 0 && (
              <div className="desd-card-list">
                {filteredShelters.map((shelter) => {
                  const statusMeta =
                    RECORD_STATUS_META[shelter.status] || RECORD_STATUS_META.incomplete;
                  const freshness = getShelterFreshness(shelter, {
                    sources: initialSources,
                    referenceDate,
                  });
                  const summary = buildFacilitySummary(shelter);
                  const stateObj = stateMap.get(shelter.stateId);
                  const districtObj = stateObj?.districts.find(
                    (d) => d.id === shelter.districtId,
                  );
                  const deptObj = departmentMap.get(shelter.departmentId);

                  return (
                    <article
                      key={shelter.id}
                      id={`desd-shelter-${shelter.id}`}
                      tabIndex={-1}
                      className={`desd-shelter-card desd-shelter-card--${statusMeta.tone}`}
                      aria-label={shelter.name}
                    >
                      <div className="desd-card-header">
                        <div>
                          <div className="desd-badge-row">
                            <span className={`desd-badge desd-badge--${statusMeta.tone}`}>
                              <span aria-hidden="true">{statusMeta.symbol}</span>{' '}
                              {statusMeta.label}
                            </span>
                            <span className="desd-badge desd-badge--neutral">
                              {DATA_KIND_LABELS[shelter.dataKind]}
                            </span>
                            <span className="desd-badge desd-badge--muted">
                              Notice {shelter.noticeVersion}
                            </span>
                          </div>
                          <h2 className="desd-card-title">{shelter.name}</h2>
                          <p className="desd-meta">
                            {stateObj?.name || shelter.stateId} /{' '}
                            {districtObj?.name || shelter.districtId} · {shelter.wardLabel} ·{' '}
                            {shelter.shelterType} · Lead: {deptObj?.shortLabel || shelter.departmentId}
                          </p>
                        </div>

                        <div className="desd-freshness-box">
                          <strong>
                            {freshness.state === 'fresh' ? '✓ ' : freshness.state === 'aging' ? '◷ ' : '⏱ '}
                            {freshness.label}
                          </strong>
                          <span className="desd-meta">
                            Last verified: {shelter.lastVerifiedAt || 'Unavailable'}
                          </span>
                          <span className="desd-meta">
                            Published capacity:{' '}
                            <strong>{shelter.publishedCapacity ?? 'Unavailable'}</strong>
                          </span>
                        </div>
                      </div>

                      {shelter.conflictSummary && (
                        <div className="desd-callout desd-callout--danger" role="alert">
                          <strong>Source conflict detected:</strong> {shelter.conflictSummary}
                        </div>
                      )}

                      {shelter.unavailableReason && (
                        <div className="desd-callout desd-callout--danger" role="alert">
                          <strong>Source feed unavailable:</strong> {shelter.unavailableReason}
                        </div>
                      )}

                      {shelter.status === 'superseded' && shelter.supersededById && (
                        <div className="desd-callout desd-callout--info" role="note">
                          <strong>This notice ({shelter.noticeVersion}) has been replaced.</strong>{' '}
                          <button
                            type="button"
                            className="desd-link-btn"
                            onClick={() => jumpToShelter(shelter.supersededById)}
                          >
                            Jump to newer notice ({shelter.supersededById})
                          </button>
                        </div>
                      )}

                      {freshness.staleSourceCount > 0 && (
                        <div className="desd-callout desd-callout--warning" role="note">
                          <strong>Stale linked source:</strong>{' '}
                          {freshness.staleSourceTitles.join(', ')} exceeded the recommended review
                          window. Confirm rules on the official portal.
                        </div>
                      )}

                      <p className="desd-capacity-note">{shelter.capacityDefinition}</p>

                      <div className="desd-detail-grid">
                        <div className="desd-detail-box">
                          <h3>Accessibility</h3>
                          <ul>
                            <li>Step-free ramp: <strong>{formatBoolLabel(shelter.accessibility?.stepFreeRamp)}</strong></li>
                            <li>Accessible toilet: <strong>{formatBoolLabel(shelter.accessibility?.accessibleToilet)}</strong></li>
                            <li>Tactile signage: <strong>{formatBoolLabel(shelter.accessibility?.tactileSignage)}</strong></li>
                            <li>Quiet / sensory zone: <strong>{formatBoolLabel(shelter.accessibility?.quietSensoryZone)}</strong></li>
                            <li>Wheelchair bays: <strong>{shelter.accessibility?.wheelchairBays ?? 'Unknown'}</strong></li>
                          </ul>
                          <p className="desd-small">{shelter.accessibility?.notes}</p>
                        </div>

                        <div className="desd-detail-box">
                          <h3>Sanitation & Hygiene</h3>
                          <ul>
                            <li>Total toilets: <strong>{shelter.sanitation?.totalToilets ?? 'Unknown'}</strong></li>
                            <li>Separate women’s units: <strong>{shelter.sanitation?.separateWomensUnits ?? 'Unknown'}</strong></li>
                            <li>Handwashing stations: <strong>{shelter.sanitation?.handwashingStations ?? 'Unknown'}</strong></li>
                            <li>Menstrual hygiene supplies: <strong>{formatBoolLabel(shelter.sanitation?.menstrualHygieneSupply)}</strong></li>
                          </ul>
                          <p className="desd-small">{shelter.sanitation?.notes}</p>
                        </div>

                        <div className="desd-detail-box">
                          <h3>Drinking Water</h3>
                          <ul>
                            <li>Source: <strong>{shelter.drinkingWater?.sourceType}</strong></li>
                            <li>Daily tested: <strong>{formatBoolLabel(shelter.drinkingWater?.dailyTested)}</strong></li>
                            <li>Storage: <strong>{shelter.drinkingWater?.storageLitres != null ? `${shelter.drinkingWater.storageLitres.toLocaleString('en-IN')} L` : 'Unknown'}</strong></li>
                            <li>Refill schedule: <strong>{shelter.drinkingWater?.refillSchedule}</strong></li>
                            <li>ORS & infant water: <strong>{formatBoolLabel(shelter.drinkingWater?.orsAndInfantWater)}</strong></li>
                          </ul>
                          <p className="desd-small">{shelter.drinkingWater?.notes}</p>
                        </div>

                        <div className="desd-detail-box">
                          <h3>Medical Support</h3>
                          <ul>
                            <li>First-aid station: <strong>{formatBoolLabel(shelter.medicalSupport?.firstAidStation)}</strong></li>
                            <li>Clinical window: <strong>{shelter.medicalSupport?.onCallClinicalWindow}</strong></li>
                            <li>Essential medicines: <strong>{formatBoolLabel(shelter.medicalSupport?.essentialMedicines)}</strong></li>
                            <li>Maternal / infant corner: <strong>{formatBoolLabel(shelter.medicalSupport?.maternalInfantCorner)}</strong></li>
                            <li>Referral: <strong>{shelter.medicalSupport?.referralDistanceBand}</strong></li>
                          </ul>
                          <p className="desd-small">{shelter.medicalSupport?.notes}</p>
                        </div>

                        <div className="desd-detail-box desd-detail-box--wide">
                          <h3>Pet & Service-Animal Policy</h3>
                          <p className="desd-policy-pill">
                            {PET_POLICY_LABELS[shelter.petPolicy?.policy] || 'Not published'}
                          </p>
                          <ul>
                            <li>Service animals permitted inside: <strong>{formatBoolLabel(shelter.petPolicy?.serviceAnimalsPermittedInside)}</strong></li>
                            <li>Dedicated zone: <strong>{shelter.petPolicy?.dedicatedZone}</strong></li>
                            <li>Water & fodder: <strong>{shelter.petPolicy?.waterAndFodder}</strong></li>
                            <li>Vaccination note: <strong>{shelter.petPolicy?.vaccinationGuidance}</strong></li>
                            <li>Veterinary referral: <strong>{shelter.petPolicy?.vetReferralDept}</strong></li>
                          </ul>
                          <p className="desd-small">{shelter.petPolicy?.restrictions}</p>
                        </div>
                      </div>

                      {shelter.missingFields?.length > 0 && (
                        <p className="desd-small desd-gap-line">
                          <strong>Missing disclosures:</strong> {shelter.missingFields.join(', ')}
                        </p>
                      )}

                      {summary.hasGaps && (
                        <p className="desd-small desd-gap-line">
                          <strong>Confirm locally before travel:</strong> {summary.gaps.join(' · ')}
                        </p>
                      )}

                      <div className="desd-docs-row">
                        <strong>Documents & entry:</strong>{' '}
                        {(shelter.requiredDocuments || []).join(' ')}
                      </div>

                      <div className="desd-sources-row">
                        <strong>Official sources:</strong>
                        <ul>
                          {(shelter.sourceIds || []).map((sid) => {
                            const src = sourceMap.get(sid);
                            if (!src) return null;
                            const sf = evaluateFreshness(src.lastVerifiedAt, {
                              referenceDate,
                              agingAfterDays: Math.floor((src.freshnessSlaDays || 180) / 2),
                              staleAfterDays: src.freshnessSlaDays || 180,
                            });
                            return (
                              <li key={sid}>
                                <a
                                  href={safeOfficialUrl(src.url)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  {src.title}
                                </a>{' '}
                                <span className="desd-meta">
                                  ({src.jurisdiction} · verified {src.lastVerifiedAt}
                                  {sf.state === 'stale' ? ' — STALE' : ''})
                                </span>
                              </li>
                            );
                          })}
                        </ul>
                      </div>

                      <div className="desd-actions">
                        <button
                          type="button"
                          className="desd-btn desd-btn--primary"
                          onClick={() => openCorrectionFor(shelter.id)}
                        >
                          Prepare correction draft
                        </button>
                        <button
                          type="button"
                          className="desd-btn desd-btn--secondary"
                          onClick={() => handleCopyBrief(shelter)}
                        >
                          {copiedShelterId === shelter.id
                            ? 'Brief copied'
                            : 'Copy plain-text brief'}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {activeTab === 'status' && (
          <section
            id="desd-panel-status"
            role="tabpanel"
            aria-labelledby="desd-tab-status"
            className="desd-panel"
          >
            <AuthorityStatusWorkflow
              shelters={initialShelters}
              sources={initialSources}
              states={STATE_PROFILES}
              departments={DEPARTMENTS}
              actor={actor}
            />
          </section>
        )}

        {activeTab === 'authority' && (
          <section
            id="desd-panel-authority"
            role="tabpanel"
            aria-labelledby="desd-tab-authority"
            className="desd-panel"
          >
            <h2 className="desd-section-title">
              Find the right authority by state, district & department
            </h2>
            <p className="desd-lead">
              Shelter rules, accessible-camp protocols, and pet arrangements differ across
              states and departments. Select your jurisdiction below to see the responsible
              office and official portals.
            </p>

            <div className="desd-filter-grid">
              <div className="desd-field">
                <label htmlFor="desd-auth-state">State</label>
                <select
                  id="desd-auth-state"
                  value={selectedAuthority.stateId}
                  onChange={(e) => {
                    const nextState = stateMap.get(e.target.value);
                    setSelectedAuthority((prev) => ({
                      ...prev,
                      stateId: e.target.value,
                      districtId: nextState?.districts[0]?.id || '',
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
              <div className="desd-field">
                <label htmlFor="desd-auth-district">District</label>
                <select
                  id="desd-auth-district"
                  value={selectedAuthority.districtId}
                  onChange={(e) =>
                    setSelectedAuthority((prev) => ({ ...prev, districtId: e.target.value }))
                  }
                >
                  {authorityDistrictOptions.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="desd-field">
                <label htmlFor="desd-auth-dept">Department / issue</label>
                <select
                  id="desd-auth-dept"
                  value={selectedAuthority.departmentId}
                  onChange={(e) =>
                    setSelectedAuthority((prev) => ({ ...prev, departmentId: e.target.value }))
                  }
                >
                  {DEPARTMENTS.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="desd-authority-card">
              <h3>{authorityInfo.district.eocLabel}</h3>
              <p className="desd-meta">
                State authority: <strong>{authorityInfo.state.sdmaName}</strong> · Lead
                department: <strong>{authorityInfo.department.label}</strong>
              </p>
              <p>{authorityInfo.department.role}</p>
              <div className="desd-detail-grid">
                <div className="desd-detail-box">
                  <h4>State variation</h4>
                  <p className="desd-small">{authorityInfo.state.variationNote}</p>
                </div>
                <div className="desd-detail-box">
                  <h4>Accessibility variation</h4>
                  <p className="desd-small">{authorityInfo.state.accessibilityNote}</p>
                </div>
                <div className="desd-detail-box">
                  <h4>Pet & animal policy variation</h4>
                  <p className="desd-small">{authorityInfo.state.petPolicyNote}</p>
                </div>
              </div>
              <p className="desd-small">
                <strong>General public emergency numbers:</strong>{' '}
                {authorityInfo.district.generalHelplines.join(' · ')}
              </p>
              <p className="desd-small">{authorityInfo.district.localPortalHint}</p>
              <ul className="desd-source-list">
                {authorityInfo.officialLinks.map((src) => (
                  <li key={src.id}>
                    <a
                      href={safeOfficialUrl(src.url)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {src.title}
                    </a>{' '}
                    <span className="desd-meta">
                      ({src.jurisdiction} · verified {src.lastVerifiedAt})
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <h2 className="desd-section-title" style={{ marginTop: '2rem' }}>
              Citizen step-by-step guide
            </h2>
            <ol className="desd-steps-list">
              {CITIZEN_STEPS.map((st) => {
                const src = sourceMap.get(st.sourceId);
                return (
                  <li key={st.step} className="desd-step-card">
                    <h3>
                      Step {st.step}: {st.title}
                    </h3>
                    <p>{st.plainLanguage}</p>
                    <p className="desd-small">
                      <strong>Documents:</strong> {st.documents}
                    </p>
                    {src && (
                      <p className="desd-small">
                        <strong>Source:</strong>{' '}
                        <a
                          href={safeOfficialUrl(src.url)}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {src.title}
                        </a>{' '}
                        ({src.jurisdiction} · verified {src.lastVerifiedAt})
                      </p>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>
        )}

        {activeTab === 'sources' && (
          <section
            id="desd-panel-sources"
            role="tabpanel"
            aria-labelledby="desd-tab-sources"
            className="desd-panel"
          >
            <h2 className="desd-section-title">
              Official government & statutory sources
            </h2>
            <p className="desd-lead">
              Every time-sensitive claim links back to a public authority source with its
              jurisdiction and last-verified date. Archived sources beyond their review SLA
              are visibly flagged as stale.
            </p>
            <div className="desd-table-wrap">
              <table className="desd-table">
                <thead>
                  <tr>
                    <th scope="col">Source</th>
                    <th scope="col">Jurisdiction</th>
                    <th scope="col">Category</th>
                    <th scope="col">Last verified</th>
                    <th scope="col">Freshness</th>
                  </tr>
                </thead>
                <tbody>
                  {initialSources.map((src) => {
                    const sf = evaluateFreshness(src.lastVerifiedAt, {
                      referenceDate,
                      agingAfterDays: Math.floor((src.freshnessSlaDays || 180) / 2),
                      staleAfterDays: src.freshnessSlaDays || 180,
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
                          <p className="desd-small">{src.summary}</p>
                        </td>
                        <td>{src.jurisdiction}</td>
                        <td>{src.category}</td>
                        <td>{src.lastVerifiedAt}</td>
                        <td>
                          <span
                            className={`desd-badge desd-badge--${
                              sf.state === 'fresh'
                                ? 'success'
                                : sf.state === 'aging'
                                  ? 'warning'
                                  : 'danger'
                            }`}
                          >
                            {sf.state === 'fresh' ? '✓ ' : sf.state === 'aging' ? '◷ ' : '⏱ '}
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
        )}

        {activeTab === 'correction' && (
          <section
            id="desd-panel-correction"
            role="tabpanel"
            aria-labelledby="desd-tab-correction"
          >
            <CorrectionWorkflow
              shelters={initialShelters}
              prefillShelterId={correctionShelterId}
              onSelectShelter={setCorrectionShelterId}
            />
          </section>
        )}

        {activeTab === 'glossary' && (
          <section
            id="desd-panel-glossary"
            role="tabpanel"
            aria-labelledby="desd-tab-glossary"
            className="desd-panel"
          >
            <h2 className="desd-section-title">Plain-language glossary</h2>
            <p className="desd-lead">
              Short definitions for terms commonly used in emergency shelter notices and
              district advisories.
            </p>
            <dl className="desd-glossary-grid">
              {PLAIN_LANGUAGE_GLOSSARY.map((entry) => (
                <div key={entry.term} className="desd-detail-box">
                  <dt>
                    <strong>{entry.term}</strong>
                  </dt>
                  <dd className="desd-small">{entry.meaning}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
      </div>
    </div>
  );
}
