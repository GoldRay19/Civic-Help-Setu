/**
 * @file CremationEmissionDisclosure.jsx
 * @description Public Cremation Ground Environmental Compliance and Emission
 * Monitoring Disclosure Explorer (#6475).
 *
 * Surfaces dated permissions, operating conditions, published monitoring records,
 * corrective notices, stale/unavailable source states, and jurisdiction-aware
 * official complaint routes — without unsupported compliance conclusions.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import {
  CROSS_LINKS,
  DEFAULT_REFERENCE_DATE,
  DEPARTMENT_ROLES,
  FUEL_TYPES,
  ILLUSTRATIVE_SAMPLE_DISCLOSURES,
  ILLUSTRATIVE_SAMPLE_REFERENCE_LOGS,
  JURISDICTION_PROFILES,
  RECORD_CATEGORIES,
} from './catalog.js';
import {
  buildAuthorityRoutingPlan,
  buildDocumentTimeline,
  evaluateSourceFreshness,
  filterFacilityDisclosures,
  summarizeFacilityDisclosure,
} from './engine.js';
import { validateOfficialUrl } from './privacy.js';
import {
  clearReferenceEntries,
  loadReferenceEntries,
  saveReferenceEntries,
} from './storage.js';
import {
  GLOSSARY_ITEMS,
  SUPPORTED_LANGUAGES,
  getUiCopy,
} from './translations.js';
import ReferenceLogPanel from './ReferenceLogPanel.jsx';
import './workspace.css';

const TAB_KEYS = ['explorer', 'timeline', 'routing', 'log', 'glossary'];

function badgeClassForFreshness(state) {
  switch (state) {
    case 'verified':
      return 'cemd-badge cemd-badge--ok';
    case 'aging':
      return 'cemd-badge cemd-badge--warn';
    case 'stale':
    case 'unavailable':
      return 'cemd-badge cemd-badge--error';
    case 'conflicting':
    case 'incomplete':
      return 'cemd-badge cemd-badge--warn';
    case 'historical':
    default:
      return 'cemd-badge cemd-badge--info';
  }
}

function lifecycleLabel(status) {
  switch (status) {
    case 'superseded':
      return 'Superseded revision';
    case 'published_current':
      return 'Published (current doc)';
    case 'published_record':
      return 'Published monitoring record';
    case 'authority_action_pending':
      return 'Notice published (follow-up pending)';
    case 'follow_up_published':
      return 'Follow-up note published';
    case 'historical_non_binding':
      return 'Historical / non-binding';
    case 'unpublished':
      return 'Not yet published';
    case 'needs_reverification':
      return 'Needs re-verification';
    case 'source_unavailable':
      return 'Source link unavailable';
    default:
      return 'Published metadata';
  }
}

function SafeSourceLink({ url, label }) {
  const check = validateOfficialUrl(url, { allowIllustrative: true });
  if (!check.valid) {
    return (
      <span className="cemd-badge cemd-badge--muted">
        Source link unavailable or omitted
      </span>
    );
  }
  const isPlaceholder = check.hostKind === 'illustrative_placeholder';
  return (
    <span className="cemd-link-wrap">
      <a
        href={check.safeUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="cemd-source-link"
      >
        {label || check.hostname}
      </a>
      <span className={isPlaceholder ? 'cemd-badge cemd-badge--info' : 'cemd-badge cemd-badge--ok'}>
        {isPlaceholder ? 'Illustrative placeholder' : 'Official HTTPS'}
      </span>
    </span>
  );
}

export default function CremationEmissionDisclosure({
  initialDisclosures = ILLUSTRATIVE_SAMPLE_DISCLOSURES,
  referenceDate = DEFAULT_REFERENCE_DATE,
  loading = false,
  error = null,
  onRetry = null,
}) {
  const [lang, setLang] = useState('en');
  const [activeTab, setActiveTab] = useState('explorer');
  const [lowBandwidth, setLowBandwidth] = useState(false);

  const [query, setQuery] = useState('');
  const [stateId, setStateId] = useState('all');
  const [district, setDistrict] = useState('all');
  const [department, setDepartment] = useState('all');
  const [fuelType, setFuelType] = useState('all');
  const [category, setCategory] = useState('all');
  const [sourceHealth, setSourceHealth] = useState('all');

  const [routingStateId, setRoutingStateId] = useState('MH');
  const [routingDistrict, setRoutingDistrict] = useState('Pune');

  const [localEntries, setLocalEntries] = useState(() => loadReferenceEntries());
  const [announcement, setAnnouncement] = useState('');

  const tabRefs = useRef({});
  const copy = useMemo(() => getUiCopy(lang), [lang]);

  useEffect(() => {
    saveReferenceEntries(localEntries);
  }, [localEntries]);

  const availableDistricts = useMemo(() => {
    const set = new Set();
    initialDisclosures.forEach((d) => {
      if (stateId === 'all' || d.stateId === stateId) set.add(d.district);
    });
    return [...set].sort();
  }, [initialDisclosures, stateId]);

  const filteredDisclosures = useMemo(
    () =>
      filterFacilityDisclosures(
        initialDisclosures,
        {
          query,
          stateId,
          district,
          department,
          fuelType,
          category,
          sourceHealth,
          includeSamples: true,
        },
        referenceDate
      ),
    [
      initialDisclosures,
      query,
      stateId,
      district,
      department,
      fuelType,
      category,
      sourceHealth,
      referenceDate,
    ]
  );

  const timelineItems = useMemo(
    () => buildDocumentTimeline(filteredDisclosures, referenceDate),
    [filteredDisclosures, referenceDate]
  );

  const routingPlan = useMemo(
    () => buildAuthorityRoutingPlan(routingStateId, routingDistrict, referenceDate),
    [routingStateId, routingDistrict, referenceDate]
  );

  const overviewStats = useMemo(() => {
    let records = 0;
    let flagged = 0;
    filteredDisclosures.forEach((facility) => {
      const s = summarizeFacilityDisclosure(facility, referenceDate);
      records += s.total;
      flagged += s.stale + s.unavailable + s.conflicting + s.incomplete;
    });
    return {
      facilities: filteredDisclosures.length,
      records,
      flagged,
    };
  }, [filteredDisclosures, referenceDate]);

  function resetFilters() {
    setQuery('');
    setStateId('all');
    setDistrict('all');
    setDepartment('all');
    setFuelType('all');
    setCategory('all');
    setSourceHealth('all');
    setAnnouncement('All filters cleared.');
  }

  function handleTabKeyDown(event, currentIndex) {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft')
      nextIndex = (currentIndex - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      const nextTab = TAB_KEYS[nextIndex];
      setActiveTab(nextTab);
      tabRefs.current[nextTab]?.focus();
    }
  }

  function handleAddEntry(entry) {
    setLocalEntries((prev) => [entry, ...prev]);
  }

  function handleRemoveEntry(id) {
    setLocalEntries((prev) => prev.filter((item) => item.id !== id));
  }

  function handleClearEntries() {
    clearReferenceEntries();
    setLocalEntries([]);
  }

  return (
    <main className={`cemd-root${lowBandwidth ? ' cemd-root--compact' : ''}`}>
      <div className="cemd-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          badgeText={copy.badge}
          badgeType="neutral"
          title={copy.title}
          subtitle={copy.subtitle}
          align="left"
          maxWidth="920px"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Cremation Emission Disclosure' },
          ]}
        >
          <div className="cemd-toolbar" role="region" aria-label="Display preferences">
            <div className="cemd-lang-group" role="group" aria-label="Language selection">
              {SUPPORTED_LANGUAGES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`cemd-btn cemd-btn--small${lang === item.id ? ' cemd-btn--primary' : ''}`}
                  aria-pressed={lang === item.id}
                  onClick={() => {
                    setLang(item.id);
                    setAnnouncement(`Language changed to ${item.label}.`);
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <label className="cemd-toggle">
              <input
                type="checkbox"
                checked={lowBandwidth}
                onChange={(e) => setLowBandwidth(e.target.checked)}
              />
              <span>{copy.lowBandwidthToggle}</span>
            </label>
            <span className="cemd-meta">
              Reference date: <time dateTime={referenceDate}>{referenceDate}</time>
            </span>
          </div>
        </StandardPageHeader>

        <section className="cemd-callout cemd-callout--warn" role="note" aria-label="Important disclaimer">
          <strong>{copy.nonVerdictBannerTitle}</strong>
          <p>{copy.nonVerdictBannerBody}</p>
        </section>

        <p className="cemd-sr-only" aria-live="polite" role="status">
          {announcement}
        </p>

        <div className="cemd-tablist" role="tablist" aria-label="Disclosure workspace sections">
          {TAB_KEYS.map((key, index) => (
            <button
              key={key}
              ref={(el) => {
                tabRefs.current[key] = el;
              }}
              id={`cemd-tab-${key}`}
              type="button"
              role="tab"
              aria-selected={activeTab === key}
              aria-controls={`cemd-tabpanel-${key}`}
              tabIndex={activeTab === key ? 0 : -1}
              className={`cemd-tab${activeTab === key ? ' cemd-tab--active' : ''}`}
              onClick={() => setActiveTab(key)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
            >
              {copy.tabs[key]}
            </button>
          ))}
        </div>

        {loading && (
          <LoadingState
            title={copy.loadingTitle}
            message={copy.loadingMessage}
          />
        )}

        {!loading && error && (
          <ErrorState
            title={copy.errorTitle}
            message={typeof error === 'string' ? error : copy.errorFallback}
            onRetry={onRetry}
          />
        )}

        {!loading && !error && activeTab === 'explorer' && (
          <section
            id="cemd-tabpanel-explorer"
            role="tabpanel"
            aria-labelledby="cemd-tab-explorer"
            className="cemd-panel"
          >
            <div className="cemd-callout cemd-callout--info" role="note">
              <strong>Sample Data Notice:</strong> {copy.sampleBanner}
            </div>

            <div className="cemd-stats" aria-label="Disclosure summary counts">
              <div className="cemd-stat-card">
                <span className="cemd-stat-value">{overviewStats.facilities}</span>
                <span className="cemd-stat-label">Facilities shown</span>
              </div>
              <div className="cemd-stat-card">
                <span className="cemd-stat-value">{overviewStats.records}</span>
                <span className="cemd-stat-label">Dated / indexed records</span>
              </div>
              <div className="cemd-stat-card">
                <span className="cemd-stat-value">{overviewStats.flagged}</span>
                <span className="cemd-stat-label">Stale / unavailable / flagged</span>
              </div>
            </div>

            <fieldset className="cemd-filters">
              <legend>{copy.filtersTitle}</legend>
              <div className="cemd-form-grid">
                <div className="cemd-field">
                  <label htmlFor="cemd-search">{copy.searchLabel}</label>
                  <input
                    id="cemd-search"
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={copy.searchPlaceholder}
                  />
                </div>
                <div className="cemd-field">
                  <label htmlFor="cemd-filter-state">State / UT</label>
                  <select
                    id="cemd-filter-state"
                    value={stateId}
                    onChange={(e) => {
                      setStateId(e.target.value);
                      setDistrict('all');
                    }}
                  >
                    <option value="all">All states / UTs</option>
                    {JURISDICTION_PROFILES.filter((p) => p.id !== 'OTHER').map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.state}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="cemd-field">
                  <label htmlFor="cemd-filter-district">District</label>
                  <select
                    id="cemd-filter-district"
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                  >
                    <option value="all">All districts</option>
                    {availableDistricts.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="cemd-field">
                  <label htmlFor="cemd-filter-department">Department role</label>
                  <select
                    id="cemd-filter-department"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                  >
                    <option value="all">All departments</option>
                    {DEPARTMENT_ROLES.map((dept) => (
                      <option key={dept.id} value={dept.id}>
                        {dept.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="cemd-field">
                  <label htmlFor="cemd-filter-fuel">Fuel / technology</label>
                  <select
                    id="cemd-filter-fuel"
                    value={fuelType}
                    onChange={(e) => setFuelType(e.target.value)}
                  >
                    <option value="all">All fuel types</option>
                    {FUEL_TYPES.map((ft) => (
                      <option key={ft.id} value={ft.id}>
                        {ft.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="cemd-field">
                  <label htmlFor="cemd-filter-category">Record type</label>
                  <select
                    id="cemd-filter-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    <option value="all">All record types</option>
                    {RECORD_CATEGORIES.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {copy.categories[cat.id] || cat.id}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="cemd-field">
                  <label htmlFor="cemd-filter-health">Source verification state</label>
                  <select
                    id="cemd-filter-health"
                    value={sourceHealth}
                    onChange={(e) => setSourceHealth(e.target.value)}
                  >
                    <option value="all">All source states</option>
                    <option value="verified">Verified (&lt;= 90 days)</option>
                    <option value="aging">Aging (&gt; 90 days)</option>
                    <option value="stale">Stale (&gt; 180 days)</option>
                    <option value="unavailable">Unavailable</option>
                    <option value="conflicting">Conflicting / overlapping</option>
                    <option value="incomplete">Incomplete / unpublished</option>
                    <option value="historical">Historical reference</option>
                  </select>
                </div>
              </div>
              <div className="cemd-actions">
                <button type="button" className="cemd-btn" onClick={resetFilters}>
                  {copy.resetFilters}
                </button>
              </div>
            </fieldset>

            {filteredDisclosures.length === 0 ? (
              <EmptyState
                title={copy.emptyTitle}
                message={copy.emptyMessage}
                actionLabel={copy.resetFilters}
                onAction={resetFilters}
              />
            ) : (
              <div className="cemd-facility-grid">
                {filteredDisclosures.map((facility) => {
                  const summary = summarizeFacilityDisclosure(facility, referenceDate);
                  return (
                    <article key={facility.id} className="cemd-facility-card">
                      <div className="cemd-card-header">
                        <div>
                          <h2>{facility.name}</h2>
                          <p className="cemd-meta">
                            {facility.district}, {facility.state} · {facility.departmentLabel}
                          </p>
                        </div>
                        <span className="cemd-badge cemd-badge--info">
                          Illustrative sample · Not official
                        </span>
                      </div>

                      <p className="cemd-neutral-note">{facility.neutralScopeNote}</p>
                      <p className="cemd-summary-line">{summary.neutralSummaryText}</p>

                      <ul className="cemd-record-list">
                        {facility.records.map((record) => {
                          const freshness = evaluateSourceFreshness(record, referenceDate);
                          return (
                            <li key={record.id} className="cemd-record-item">
                              <div className="cemd-record-head">
                                <h3>{record.title}</h3>
                                <div className="cemd-badge-row">
                                  <span className="cemd-badge cemd-badge--neutral">
                                    {copy.categories[record.category] || record.category}
                                  </span>
                                  <span className={badgeClassForFreshness(freshness.state)}>
                                    {freshness.label}
                                  </span>
                                </div>
                              </div>
                              <p className="cemd-meta">
                                Authority: {record.issuingAuthority}
                                {record.documentRef ? ` · Ref: ${record.documentRef}` : ''}
                                {record.publishedDate ? ` · Published: ${record.publishedDate}` : ' · Published: Not listed'}
                                {record.samplingDate ? ` · Sampled: ${record.samplingDate}` : ''}
                                {record.lastVerifiedDate ? ` · Last verified: ${record.lastVerifiedDate}` : ''}
                              </p>
                              <p className="cemd-meta">
                                Record state: <strong>{lifecycleLabel(record.lifecycleStatus)}</strong>
                              </p>
                              <p>{record.summary}</p>
                              {freshness.requiresWarning && (
                                <p className="cemd-warning-inline" role="note">
                                  {freshness.warning}
                                </p>
                              )}
                              {record.monitoringDetails && (
                                <div className="cemd-subdetail">
                                  <strong>Monitoring metadata:</strong>{' '}
                                  {record.monitoringDetails.monitoringType} —{' '}
                                  {record.monitoringDetails.parametersListed.join('; ')}
                                </div>
                              )}
                              {record.conditionDetails && (
                                <div className="cemd-subdetail">
                                  <strong>Operating details:</strong>{' '}
                                  {record.conditionDetails.pollutionControlDevice} ·{' '}
                                  {record.conditionDetails.monitoringCadence}
                                </div>
                              )}
                              <div className="cemd-source-row">
                                <SafeSourceLink
                                  url={record.sourceUrl}
                                  label="View source document"
                                />
                              </div>
                            </li>
                          );
                        })}
                      </ul>

                      <div className="cemd-card-footer">
                        <button
                          type="button"
                          className="cemd-btn cemd-btn--small"
                          onClick={() => {
                            setRoutingStateId(facility.stateId);
                            setRoutingDistrict(facility.district);
                            setActiveTab('routing');
                            setAnnouncement(`Opened official authority routing for ${facility.state}.`);
                          }}
                        >
                          See complaint &amp; RTI route for {facility.state}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {!loading && !error && activeTab === 'timeline' && (
          <section
            id="cemd-tabpanel-timeline"
            role="tabpanel"
            aria-labelledby="cemd-tab-timeline"
            className="cemd-panel"
          >
            <h2>Dated Source Document &amp; Revision Timeline</h2>
            <p className="cemd-muted">
              Ordered with the most recent sampling/publication dates first. Superseded revisions
              and historical proposals remain visible with explicit labels so changes over time
              can be audited without overwriting past context.
            </p>
            {timelineItems.length === 0 ? (
              <EmptyState
                title={copy.emptyTitle}
                message="Adjust filters in the Disclosure Explorer to view dated documents."
                actionLabel={copy.resetFilters}
                onAction={resetFilters}
              />
            ) : (
              <ol className="cemd-timeline">
                {timelineItems.map((item) => (
                  <li key={item.id} className="cemd-timeline-item">
                    <div className="cemd-record-head">
                      <h3>{item.title}</h3>
                      <span className={badgeClassForFreshness(item.freshness.state)}>
                        {item.freshness.label}
                      </span>
                    </div>
                    <p className="cemd-meta">
                      {item.facilityName} ({item.district}, {item.state}) ·{' '}
                      {copy.categories[item.category] || item.category}
                    </p>
                    <p className="cemd-meta">
                      Ref: <code>{item.documentRef}</code> · Published:{' '}
                      {item.publishedDate || 'Not published'} · Sampling:{' '}
                      {item.samplingDate || 'N/A'} · Verified:{' '}
                      {item.lastVerifiedDate || 'Pending'}
                    </p>
                    <p className="cemd-meta">
                      Status: <strong>{lifecycleLabel(item.lifecycleStatus)}</strong>
                      {item.supersededById ? ` (superseded by ${item.supersededById})` : ''}
                      {item.supersedesId ? ` (supersedes ${item.supersedesId})` : ''}
                    </p>
                    <p>{item.summary}</p>
                    <SafeSourceLink url={item.urlCheck.safeUrl} label="Document URL" />
                  </li>
                ))}
              </ol>
            )}
          </section>
        )}

        {!loading && !error && activeTab === 'routing' && (
          <section
            id="cemd-tabpanel-routing"
            role="tabpanel"
            aria-labelledby="cemd-tab-routing"
            className="cemd-panel"
          >
            <h2>Official Authorities, State Variations &amp; Complaint Routes</h2>
            <p className="cemd-muted">
              Select your State/UT and district to identify the responsible pollution board,
              municipal department role, required documents, and verified government URLs.
            </p>

            <div className="cemd-form-grid">
              <div className="cemd-field">
                <label htmlFor="cemd-routing-state">State / Union Territory</label>
                <select
                  id="cemd-routing-state"
                  value={routingStateId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setRoutingStateId(nextId);
                    const nextProfile = JURISDICTION_PROFILES.find((p) => p.id === nextId);
                    setRoutingDistrict(nextProfile?.districts[0] || '');
                  }}
                >
                  {JURISDICTION_PROFILES.map((profile) => (
                    <option key={profile.id} value={profile.id}>
                      {profile.state}
                    </option>
                  ))}
                </select>
              </div>
              <div className="cemd-field">
                <label htmlFor="cemd-routing-district">District</label>
                <select
                  id="cemd-routing-district"
                  value={routingDistrict}
                  onChange={(e) => setRoutingDistrict(e.target.value)}
                >
                  {routingPlan.profile.districts.map((dist) => (
                    <option key={dist} value={dist}>
                      {dist}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <article className="cemd-facility-card">
              <div className="cemd-card-header">
                <div>
                  <h3>{routingPlan.profile.pollutionAuthority}</h3>
                  <p className="cemd-meta">
                    Jurisdiction: {routingPlan.selectedDistrict}, {routingPlan.profile.state} ·
                    Last verified: {routingPlan.profile.lastVerifiedDate}
                  </p>
                </div>
                <span className={badgeClassForFreshness(routingPlan.freshness.state)}>
                  {routingPlan.freshness.label}
                </span>
              </div>
              <p>
                <strong>Municipal / Department role:</strong>{' '}
                {routingPlan.profile.municipalDepartment}
              </p>
              <p>
                <strong>District escalation role:</strong> {routingPlan.profile.districtRole}
              </p>
              <p>{routingPlan.profile.variationNote}</p>
              {routingPlan.freshness.requiresWarning && (
                <p className="cemd-warning-inline" role="note">
                  {routingPlan.freshness.warning}
                </p>
              )}
              <div className="cemd-source-row">
                <SafeSourceLink
                  url={routingPlan.profile.pollutionPortalUrl}
                  label="Open official board portal"
                />
              </div>
              {routingPlan.regionalBody && (
                <div className="cemd-subdetail">
                  <strong>Regional body:</strong> {routingPlan.regionalBody.name} —{' '}
                  {routingPlan.regionalBody.note}{' '}
                  <SafeSourceLink url={routingPlan.regionalBody.url} label="CAQM Portal" />
                </div>
              )}

              <h4>Required details / documents to prepare</h4>
              <ul className="cemd-simple-list">
                {routingPlan.profile.requiredDocuments.map((doc) => (
                  <li key={doc}>{doc}</li>
                ))}
              </ul>
            </article>

            <h3>5-step neutral complaint &amp; RTI process</h3>
            <ol className="cemd-steps">
              {routingPlan.steps.map((s) => (
                <li key={s.step} className="cemd-record-item">
                  <strong>
                    Step {s.step}: {s.title}
                  </strong>{' '}
                  <span className="cemd-badge cemd-badge--neutral">{s.authorityLevel}</span>
                  <p>{s.detail}</p>
                </li>
              ))}
            </ol>

            <h3>Verified Central Government References</h3>
            <ul className="cemd-record-list">
              {routingPlan.centralReferences.map((source) => (
                <li key={source.id} className="cemd-record-item">
                  <div className="cemd-record-head">
                    <strong>{source.title}</strong>
                    <span className={badgeClassForFreshness(source.freshness.state)}>
                      {source.freshness.label}
                    </span>
                  </div>
                  <p className="cemd-meta">
                    {source.authority} · {source.jurisdiction} · Published:{' '}
                    {source.publishedDate || 'Not specified'} · Last verified:{' '}
                    {source.lastVerifiedDate}
                  </p>
                  <p>{source.summary}</p>
                  <p className="cemd-meta">
                    <em>Scope:</em> {source.bindingNote}
                  </p>
                  <SafeSourceLink url={source.url} label={source.url} />
                </li>
              ))}
            </ul>

            <h3>Related Civic Help Setu Guides</h3>
            <ul className="cemd-record-list">
              {CROSS_LINKS.map((item) => (
                <li key={item.to} className="cemd-record-item">
                  <Link to={item.to} className="cemd-source-link">
                    {item.label}
                  </Link>
                  <p className="cemd-meta">{item.note}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {!loading && !error && activeTab === 'log' && (
          <div
            id="cemd-tabpanel-log"
            role="tabpanel"
            aria-labelledby="cemd-tab-log"
          >
            <ReferenceLogPanel
              facilities={initialDisclosures}
              entries={localEntries}
              sampleEntries={ILLUSTRATIVE_SAMPLE_REFERENCE_LOGS}
              referenceDate={referenceDate}
              copy={copy}
              onAddEntry={handleAddEntry}
              onRemoveEntry={handleRemoveEntry}
              onClearEntries={handleClearEntries}
              onAnnounce={setAnnouncement}
            />
          </div>
        )}

        {!loading && !error && activeTab === 'glossary' && (
          <section
            id="cemd-tabpanel-glossary"
            role="tabpanel"
            aria-labelledby="cemd-tab-glossary"
            className="cemd-panel"
          >
            <h2>{copy.glossaryHeading}</h2>
            <p className="cemd-muted">{copy.glossaryIntro}</p>
            <dl className="cemd-glossary">
              {GLOSSARY_ITEMS.map((item) => (
                <div key={item.term} className="cemd-record-item">
                  <dt>
                    <strong>{item.term}</strong>
                  </dt>
                  <dd>{lang === 'hi' ? item.hi : item.en}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
      </div>
    </main>
  );
}
