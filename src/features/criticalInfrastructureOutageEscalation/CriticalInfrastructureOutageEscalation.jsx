import { useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import {
  DATA_KIND_LABELS,
  INFRASTRUCTURE_CATEGORIES,
  JURISDICTION_RECORDS,
  OFFICIAL_SOURCES,
  PLAIN_LANGUAGE_GLOSSARY,
  PLANNER_META,
} from './catalog.js';
import {
  buildDatasetAudit,
  evaluateSourceFreshness,
  filterJurisdictions,
  resolveAuthorityRouting,
} from './engine.js';
import { safeOfficialUrl } from './privacy.js';
import { getMissingJurisdictionFields } from './schema.js';
import { loadOutageReports } from './storage.js';
import ReportTrackerPanel from './ReportTrackerPanel.jsx';
import './workspace.css';

const TABS = [
  { id: 'planner', label: 'Route & Escalation Planner' },
  { id: 'tracker', label: 'Evidence & Reference Tracker' },
  { id: 'coverage', label: 'Jurisdiction Coverage' },
  { id: 'sources', label: 'Official Sources' },
  { id: 'glossary', label: 'Glossary & Limits' },
];

const FEED_MODES = [
  { id: 'ready', label: 'Normal view' },
  { id: 'loading', label: 'Loading state' },
  { id: 'stale', label: 'Stale-data preview' },
  { id: 'unavailable', label: 'Unavailable source' },
  { id: 'error', label: 'Error state' },
];

export default function CriticalInfrastructureOutageEscalation({
  initialCategories = INFRASTRUCTURE_CATEGORIES,
  initialJurisdictions = JURISDICTION_RECORDS,
  initialSources = OFFICIAL_SOURCES,
  referenceDate = PLANNER_META.referenceDate,
  initialFeedMode = 'ready',
}) {
  const [activeTab, setActiveTab] = useState('planner');
  const [feedMode, setFeedMode] = useState(initialFeedMode);
  const [retryCount, setRetryCount] = useState(0);
  const [selectedCategoryId, setSelectedCategoryId] = useState(
    initialCategories[0]?.id || '',
  );
  const [selectedSubCauseId, setSelectedSubCauseId] = useState(
    initialCategories[0]?.subCauses?.[0]?.id || '',
  );
  const [selectedJurisdictionId, setSelectedJurisdictionId] = useState(
    initialJurisdictions[0]?.id || '',
  );
  const [coverageQuery, setCoverageQuery] = useState('');
  const [coverageStatus, setCoverageStatus] = useState('all');
  const [localReportCount, setLocalReportCount] = useState(
    () => loadOutageReports().length,
  );
  const tabRefs = useRef(new Map());

  const activeCategory = useMemo(
    () =>
      initialCategories.find((c) => c.id === selectedCategoryId) ||
      initialCategories[0] ||
      null,
    [initialCategories, selectedCategoryId],
  );

  const effectiveJurisdictionId = useMemo(() => {
    if (feedMode === 'stale') return 'stale-jurisdiction-demo';
    if (feedMode === 'unavailable') return 'unavailable-source-demo';
    return selectedJurisdictionId;
  }, [feedMode, selectedJurisdictionId]);

  const routing = useMemo(
    () =>
      resolveAuthorityRouting({
        categoryId: selectedCategoryId,
        subCauseId: selectedSubCauseId,
        jurisdictionId: effectiveJurisdictionId,
        categories: initialCategories,
        jurisdictions: initialJurisdictions,
        sources: initialSources,
        referenceDate,
      }),
    [
      selectedCategoryId,
      selectedSubCauseId,
      effectiveJurisdictionId,
      initialCategories,
      initialJurisdictions,
      initialSources,
      referenceDate,
    ],
  );

  const audit = useMemo(
    () => buildDatasetAudit(initialJurisdictions, initialSources, referenceDate),
    [initialJurisdictions, initialSources, referenceDate],
  );

  const filteredJurisdictions = useMemo(
    () =>
      filterJurisdictions(initialJurisdictions, {
        query: coverageQuery,
        status: coverageStatus,
      }),
    [initialJurisdictions, coverageQuery, coverageStatus],
  );

  function handleSelectCategory(nextCategoryId) {
    setSelectedCategoryId(nextCategoryId);
    const nextCat = initialCategories.find((c) => c.id === nextCategoryId);
    setSelectedSubCauseId(nextCat?.subCauses?.[0]?.id || '');
  }

  function handleTabKeyDown(e, index) {
    let nextIndex = -1;
    if (e.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (e.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (e.key === 'Home') nextIndex = 0;
    else if (e.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex === -1) return;
    e.preventDefault();
    const target = TABS[nextIndex];
    setActiveTab(target.id);
    tabRefs.current.get(target.id)?.focus();
  }

  function handleRetry() {
    setRetryCount((prev) => prev + 1);
    setFeedMode('ready');
  }

  const routingBadge =
    routing.routingStatus === 'cross_agency'
      ? { cls: 'cioe-badge--warning', text: 'Cross-agency handoff required' }
      : routing.routingStatus === 'incomplete_jurisdiction'
        ? { cls: 'cioe-badge--danger', text: 'Incomplete jurisdiction — fallback routing' }
        : { cls: 'cioe-badge--success', text: 'Single primary authority' };

  return (
    <div className="cioe-root">
      <div className="cioe-container">
        <StandardPageHeader
          eyebrow="Emergency Infrastructure Planning"
          badgeText={`Reference date: ${referenceDate}`}
          badgeType="neutral"
          align="left"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Critical Infrastructure Outage Escalation' },
          ]}
          title="Critical Public Infrastructure Emergency Outage Escalation Planner"
          subtitle="Route prolonged failures of evacuation-route street lighting, relief-site public toilets, emergency-facility access ramps, and backup power or water pumping to the responsible municipal, utility, or district authority—using official sources only."
        />

        <div className="cioe-callout cioe-callout--danger" role="note">
          <strong>Immediate life-safety notice:</strong> {PLANNER_META.emergencyNotice}
        </div>
        <div className="cioe-callout cioe-callout--info" role="note">
          <strong>Scope &amp; privacy:</strong> {PLANNER_META.disclaimer}{' '}
          {PLANNER_META.privacyNotice}
        </div>

        <div className="cioe-summary-strip" aria-label="Reference dataset status">
          <div className="cioe-stat-card">
            <span className="cioe-stat-value">{audit.verifiedSources}</span>
            <span className="cioe-stat-label">Verified official sources</span>
          </div>
          <div className="cioe-stat-card">
            <span className="cioe-stat-value">{audit.staleSources}</span>
            <span className="cioe-stat-label">Stale sources flagged</span>
          </div>
          <div className="cioe-stat-card">
            <span className="cioe-stat-value">{audit.unavailableSources}</span>
            <span className="cioe-stat-label">Unavailable sources</span>
          </div>
          <div className="cioe-stat-card">
            <span className="cioe-stat-value">{audit.incompleteJurisdictions}</span>
            <span className="cioe-stat-label">Incomplete jurisdictions</span>
          </div>
          <div className="cioe-stat-card">
            <span className="cioe-stat-value">{localReportCount}</span>
            <span className="cioe-stat-label">Local tracked reports</span>
          </div>
        </div>

        <fieldset className="cioe-mode-bar">
          <legend>View &amp; failure-state preview</legend>
          {FEED_MODES.map((mode) => (
            <button
              key={mode.id}
              type="button"
              className={`cioe-mode-btn${feedMode === mode.id ? ' is-active' : ''}`}
              aria-pressed={feedMode === mode.id}
              onClick={() => setFeedMode(mode.id)}
            >
              {mode.label}
            </button>
          ))}
        </fieldset>

        <div className="cioe-tablist" role="tablist" aria-label="Outage escalation sections">
          {TABS.map((tab, index) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  if (el) tabRefs.current.set(tab.id, el);
                  else tabRefs.current.delete(tab.id);
                }}
                id={`tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-controls={`panel-${tab.id}`}
                tabIndex={isSelected ? 0 : -1}
                className={`cioe-tab${isSelected ? ' is-active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {activeTab === 'planner' && (
          <section
            id="panel-planner"
            role="tabpanel"
            aria-labelledby="tab-planner"
            className="cioe-panel"
          >
            {feedMode === 'loading' ? (
              <LoadingState
                title="Loading outage routing reference"
                message="Checking local authority mappings, official source dates, and freshness rules..."
              />
            ) : feedMode === 'error' ? (
              <ErrorState
                title="Unable to load live outage routing reference"
                errorCode="FEED_UNAVAILABLE"
                message="The live directory could not be reached. Retry below or use the official fallback portals directly."
                onRetry={handleRetry}
                retryCount={retryCount}
                fallbackContent={
                  <ul className="cioe-source-list">
                    {routing.fallbackSources.map((src) => (
                      <li key={src.id}>
                        <a href={src.url} target="_blank" rel="noopener noreferrer">
                          {src.title}
                        </a>{' '}
                        ({src.jurisdiction} · verified {src.lastVerified})
                      </li>
                    ))}
                  </ul>
                }
              />
            ) : (
              <>
                <h2 className="cioe-section-title">Plan Authority Routing &amp; Escalation</h2>
                <p className="cioe-lead">
                  Choose the failed infrastructure, specific outage cause, and jurisdiction record
                  to identify responsible authorities, cross-agency handoffs, and verified timelines.
                </p>

                <div className="cioe-filters">
                  <div className="cioe-form-grid">
                    <div className="cioe-field">
                      <label htmlFor="cioe-category">Infrastructure category</label>
                      <select
                        id="cioe-category"
                        value={selectedCategoryId}
                        onChange={(e) => handleSelectCategory(e.target.value)}
                      >
                        {initialCategories.map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {cat.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="cioe-field">
                      <label htmlFor="cioe-subcause">Failure / outage cause</label>
                      <select
                        id="cioe-subcause"
                        value={selectedSubCauseId}
                        onChange={(e) => setSelectedSubCauseId(e.target.value)}
                      >
                        {(activeCategory?.subCauses || []).map((sc) => (
                          <option key={sc.id} value={sc.id}>
                            {sc.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="cioe-field">
                      <label htmlFor="cioe-jurisdiction">Jurisdiction record</label>
                      <select
                        id="cioe-jurisdiction"
                        value={effectiveJurisdictionId}
                        onChange={(e) => {
                          setFeedMode('ready');
                          setSelectedJurisdictionId(e.target.value);
                        }}
                      >
                        {initialJurisdictions.map((j) => (
                          <option key={j.id} value={j.id}>
                            {j.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {routing.sourceHealth.hasUnavailable && (
                  <div className="cioe-callout cioe-callout--danger" role="alert">
                    <strong>Unavailable source detected:</strong>{' '}
                    Live status or an underlying source feed for this jurisdiction is unreachable.
                    Verify current status directly through the official fallback portals below.
                  </div>
                )}

                {routing.sourceHealth.hasStale && (
                  <div className="cioe-callout cioe-callout--warning" role="alert">
                    <strong>Stale data warning:</strong>{' '}
                    This record or one of its linked sources is older than the verification limit
                    ({PLANNER_META.staleNoticeDays}d for snapshots, {PLANNER_META.staleSourceDays}d
                    for statutory references). Re-check official portals before relying on it.
                  </div>
                )}

                <article className="cioe-routing-card">
                  <div className="cioe-badge-row">
                    <span className={`cioe-badge ${routingBadge.cls}`}>
                      {routingBadge.text}
                    </span>
                    {routing.jurisdiction && (
                      <span className="cioe-badge cioe-badge--neutral">
                        {DATA_KIND_LABELS[routing.jurisdiction.dataKind] ||
                          DATA_KIND_LABELS.illustrative_demo}
                      </span>
                    )}
                    <span className="cioe-badge cioe-badge--neutral">
                      Last verified: {routing.jurisdiction?.lastVerified || 'Unknown'}
                    </span>
                  </div>

                  <h3>{routing.category?.label}</h3>
                  <p className="cioe-small">{routing.category?.crossAgencyNote}</p>

                  {routing.routingStatus === 'incomplete_jurisdiction' ? (
                    <div className="cioe-callout cioe-callout--warning">
                      <strong>Incomplete jurisdiction record</strong>
                      <p className="cioe-small">
                        Missing fields: <strong>{routing.missingFields.join(', ')}</strong>. No
                        local office contact or repair deadline is fabricated here.
                      </p>
                      <p className="cioe-small">{routing.handoffTrigger}</p>
                      <ul className="cioe-source-list">
                        {routing.fallbackSources.map((src) => (
                          <li key={src.id}>
                            <a href={src.url} target="_blank" rel="noopener noreferrer">
                              {src.title}
                            </a>{' '}
                            — {src.jurisdiction} (verified {src.lastVerified})
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <div className="cioe-detail-grid">
                      <div className="cioe-detail-box">
                        <h4>Primary Authority ({routing.primaryAuthority.shortLabel})</h4>
                        <p className="cioe-policy-pill">{routing.primaryAuthority.tierLabel}</p>
                        <p className="cioe-small">
                          <strong>{routing.primaryAuthority.authorityName}</strong>
                        </p>
                        <p className="cioe-meta">{routing.primaryAuthority.scope}</p>
                      </div>

                      <div className="cioe-detail-box">
                        <h4>
                          Supporting / Escalation Authorities ({routing.supportingAuthorities.length})
                        </h4>
                        {routing.supportingAuthorities.length === 0 ? (
                          <p className="cioe-small">None required for initial filing.</p>
                        ) : (
                          <ul>
                            {routing.supportingAuthorities.map((auth) => (
                              <li key={auth.tierId}>
                                <strong>{auth.shortLabel}:</strong> {auth.authorityName}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      <div className="cioe-detail-box cioe-detail-box--wide">
                        <h4>Handoff Trigger &amp; Sequence</h4>
                        <p className="cioe-small">{routing.handoffTrigger}</p>
                        <ol className="cioe-ordered-list">
                          {routing.handoffSteps.map((step) => (
                            <li key={step}>{step}</li>
                          ))}
                        </ol>
                      </div>
                    </div>
                  )}

                  <div className="cioe-detail-box cioe-timeline-box">
                    <h4>Official Escalation Timelines (Verified Only)</h4>
                    <p className="cioe-small">{routing.timelineUncertaintyNote}</p>
                    {routing.verifiedTimelines.length > 0 ? (
                      <ul>
                        {routing.verifiedTimelines.map((tl) => (
                          <li key={tl.sourceId}>
                            <strong>{tl.title}</strong> ({tl.jurisdiction}, verified{' '}
                            {tl.lastVerified}): {tl.timelineLabel}{' '}
                            <a href={tl.url} target="_blank" rel="noopener noreferrer">
                              Official source
                            </a>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="cioe-meta">
                        No verified timeline is currently fresh and available for this selection.
                      </p>
                    )}
                  </div>

                  <div className="cioe-sources-row">
                    <strong>Linked official sources:</strong>
                    <ul className="cioe-source-list">
                      {routing.linkedSources.map((src) => (
                        <li key={src.id}>
                          <a href={src.url} target="_blank" rel="noopener noreferrer">
                            {src.title}
                          </a>{' '}
                          — {src.jurisdiction} · Last verified {src.lastVerified} ·{' '}
                          <span
                            className={`cioe-badge ${
                              src.freshness.state === 'fresh'
                                ? 'cioe-badge--success'
                                : src.freshness.state === 'unavailable'
                                  ? 'cioe-badge--danger'
                                  : 'cioe-badge--warning'
                            }`}
                          >
                            {src.freshness.label}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="cioe-actions">
                    <button
                      type="button"
                      className="cioe-btn cioe-btn--primary"
                      onClick={() => setActiveTab('tracker')}
                    >
                      Open evidence checklist &amp; log report
                    </button>
                  </div>
                </article>
              </>
            )}
          </section>
        )}

        {activeTab === 'tracker' && (
          <ReportTrackerPanel
            routing={routing}
            categories={initialCategories}
            jurisdictions={initialJurisdictions}
            selectedCategoryId={selectedCategoryId}
            selectedSubCauseId={selectedSubCauseId}
            selectedJurisdictionId={effectiveJurisdictionId}
            onSelectCategory={handleSelectCategory}
            onSelectSubCause={setSelectedSubCauseId}
            onSelectJurisdiction={(id) => {
              setFeedMode('ready');
              setSelectedJurisdictionId(id);
            }}
            referenceDate={referenceDate}
            onReportsChange={(next) => setLocalReportCount(next.length)}
          />
        )}

        {activeTab === 'coverage' && (
          <section
            id="panel-coverage"
            role="tabpanel"
            aria-labelledby="tab-coverage"
            className="cioe-panel"
          >
            <h2 className="cioe-section-title">Jurisdiction Coverage Explorer</h2>
            <p className="cioe-lead">
              Review complete, incomplete, stale, and unavailable jurisdiction profiles before
              escalating. Incomplete entries never invent contacts or timelines.
            </p>

            <div className="cioe-filters">
              <div className="cioe-form-grid">
                <div className="cioe-field">
                  <label htmlFor="cioe-cov-query">Search jurisdictions</label>
                  <input
                    id="cioe-cov-query"
                    type="search"
                    value={coverageQuery}
                    placeholder="State, district, authority, or note"
                    onChange={(e) => setCoverageQuery(e.target.value)}
                  />
                </div>
                <div className="cioe-field">
                  <label htmlFor="cioe-cov-status">Record status</label>
                  <select
                    id="cioe-cov-status"
                    value={coverageStatus}
                    onChange={(e) => setCoverageStatus(e.target.value)}
                  >
                    <option value="all">All statuses</option>
                    <option value="verified">Verified</option>
                    <option value="incomplete">Incomplete</option>
                    <option value="stale">Stale</option>
                    <option value="unavailable">Source unavailable</option>
                  </select>
                </div>
              </div>
            </div>

            {filteredJurisdictions.length === 0 ? (
              <EmptyState
                title="No jurisdiction records match your filter"
                message="Try clearing your search or choosing a different status filter."
                actionLabel="Reset filters"
                onAction={() => {
                  setCoverageQuery('');
                  setCoverageStatus('all');
                }}
              />
            ) : (
              <div className="cioe-card-list">
                {filteredJurisdictions.map((j) => {
                  const missing = getMissingJurisdictionFields(j);
                  const isIncomplete = j.recordStatus === 'incomplete' || missing.length > 0;
                  const statusTone = isIncomplete
                    ? 'cioe-badge--danger'
                    : j.recordStatus === 'unavailable'
                      ? 'cioe-badge--danger'
                      : j.recordStatus === 'stale'
                        ? 'cioe-badge--warning'
                        : 'cioe-badge--success';
                  return (
                    <article key={j.id} className="cioe-routing-card">
                      <div className="cioe-toolbar-row">
                        <h3 className="cioe-card-title">{j.label}</h3>
                        <span className={`cioe-badge ${statusTone}`}>
                          {isIncomplete ? 'Incomplete' : j.recordStatus}
                        </span>
                      </div>
                      <p className="cioe-meta">
                        State: {j.state || 'Missing'} · District: {j.district || 'Missing'} · Last
                        verified: {j.lastVerified}
                      </p>
                      <p className="cioe-small">{j.notes}</p>
                      {isIncomplete && (
                        <p className="cioe-small">
                          <strong>Missing fields:</strong> {missing.join(', ')}
                        </p>
                      )}
                      <div className="cioe-actions">
                        <button
                          type="button"
                          className="cioe-btn cioe-btn--secondary"
                          onClick={() => {
                            setFeedMode('ready');
                            setSelectedJurisdictionId(j.id);
                            setActiveTab('planner');
                          }}
                        >
                          Use in planner
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {activeTab === 'sources' && (
          <section
            id="panel-sources"
            role="tabpanel"
            aria-labelledby="tab-sources"
            className="cioe-panel"
          >
            <h2 className="cioe-section-title">Official Sources &amp; Verification Status</h2>
            <p className="cioe-lead">
              Every authoritative guidance entry displays its official URL, jurisdiction, owner,
              last-verified date, freshness status, and whether a verified timeline exists.
            </p>
            <div className="cioe-table-wrap">
              <table className="cioe-table">
                <thead>
                  <tr>
                    <th scope="col">Source &amp; URL</th>
                    <th scope="col">Jurisdiction</th>
                    <th scope="col">Last Verified</th>
                    <th scope="col">Status</th>
                    <th scope="col">Timeline Scope</th>
                    <th scope="col">Maintainer</th>
                  </tr>
                </thead>
                <tbody>
                  {initialSources.map((src) => {
                    const fresh = evaluateSourceFreshness(src, referenceDate);
                    const url = safeOfficialUrl(src.url);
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
                          <div className="cioe-meta">{url || 'No valid URL'}</div>
                        </td>
                        <td>{src.jurisdiction}</td>
                        <td>{src.lastVerified}</td>
                        <td>
                          <span
                            className={`cioe-badge ${
                              fresh.state === 'fresh'
                                ? 'cioe-badge--success'
                                : fresh.state === 'unavailable'
                                  ? 'cioe-badge--danger'
                                  : 'cioe-badge--warning'
                            }`}
                          >
                            {fresh.label}
                          </span>
                        </td>
                        <td>{src.timelinePolicy}</td>
                        <td>{src.owner}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {activeTab === 'glossary' && (
          <section
            id="panel-glossary"
            role="tabpanel"
            aria-labelledby="tab-glossary"
            className="cioe-panel"
          >
            <h2 className="cioe-section-title">Plain-Language Glossary &amp; Limitations</h2>
            <dl className="cioe-glossary-grid">
              {PLAIN_LANGUAGE_GLOSSARY.map((entry) => (
                <div key={entry.term} className="cioe-detail-box">
                  <dt>
                    <strong>{entry.term}</strong>
                  </dt>
                  <dd className="cioe-small">{entry.definition}</dd>
                </div>
              ))}
            </dl>
            <div className="cioe-callout cioe-callout--warning">
              <strong>Key limitations</strong>
              <ul className="cioe-source-list">
                <li>
                  No live municipal, utility, or DDMA outage feed is connected; status records marked{' '}
                  <code>illustrative_demo</code> are examples only.
                </li>
                <li>
                  No phone numbers, officer names, or local hour SLAs are invented. Verify exact
                  local numbers and SERC/ULB restoration windows on official portals.
                </li>
                <li>
                  Local outage logs stay in your browser (with automatic PII redaction and masked
                  references) and are never transmitted to Civic Help Setu servers or authorities.
                </li>
              </ul>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
