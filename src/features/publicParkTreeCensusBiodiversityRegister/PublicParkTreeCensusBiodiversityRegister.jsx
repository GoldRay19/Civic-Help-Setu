/**
 * @file PublicParkTreeCensusBiodiversityRegister.jsx
 * @description Main responsive, accessible civic workflow for the Public Park
 * Tree Census and Urban Biodiversity Maintenance Register (#6958).
 *
 * Reuses StandardPageHeader and AsyncStatePanel (LoadingState, EmptyState, ErrorState).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import {
  DATA_QUALITY_STATUSES,
  DEFAULT_AS_OF_DATE,
  DEMO_PARK_REGISTER_RECORDS,
  JURISDICTION_RULES,
  JURISDICTION_TIERS,
  MAINTENANCE_STATUSES,
  OFFICIAL_SOURCES,
  STALE_AFTER_DAYS,
  STATE_PROFILES,
} from './catalog.js';
import {
  evaluateSourceFreshness,
  filterRegisterRecords,
  groupRulesByTier,
  resolveJurisdictionWorkflow,
  summarizeRegisterHealth,
} from './engine.js';
import {
  GuidedWorkflowSection,
  ProvenanceList,
  QualityBadge,
  StatusAndEscalationSection,
} from './GuidedWorkflowPanels.jsx';
import { getCopy, SUPPORTED_LOCALES } from './translations.js';
import './workspace.css';

const TAB_KEYS = ['workflow', 'register', 'jurisdictions', 'sources', 'status'];

const INITIAL_FILTERS = {
  query: '',
  state: 'all',
  tier: 'all',
  maintenanceStatus: 'all',
  dataQualityStatus: 'all',
};

const INITIAL_SELECTION = {
  stateId: 'Maharashtra',
  localBodyType: 'municipal_corporation',
  scenarioId: 'census_lookup',
};

function maintenanceLabel(statusId) {
  const match = MAINTENANCE_STATUSES.find((entry) => entry.id === statusId);
  return match ? match.label : statusId;
}

export default function PublicParkTreeCensusBiodiversityRegister({
  initialLoadState = 'ready',
  asOfDate = DEFAULT_AS_OF_DATE,
  initialSelection = null,
  initialDraft = null,
  initialTab = 'workflow',
}) {
  const [locale, setLocale] = useState('en');
  const [activeTab, setActiveTab] = useState(
    TAB_KEYS.includes(initialTab) ? initialTab : 'workflow',
  );
  const [loadState, setLoadState] = useState(initialLoadState);
  const [retryCount, setRetryCount] = useState(0);
  const [simulateOffline, setSimulateOffline] = useState(false);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );
  const [selection, setSelection] = useState(() => ({
    ...INITIAL_SELECTION,
    ...(initialSelection || {}),
  }));
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [ruleStateFilter, setRuleStateFilter] = useState('all');
  const tabRefs = useRef([]);

  const copy = getCopy(locale);
  const offline = simulateOffline || !isOnline;

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const resolution = useMemo(
    () => resolveJurisdictionWorkflow(selection, asOfDate),
    [selection, asOfDate],
  );

  const filteredRecords = useMemo(
    () => filterRegisterRecords(DEMO_PARK_REGISTER_RECORDS, filters, asOfDate),
    [filters, asOfDate],
  );

  const healthSummary = useMemo(
    () => summarizeRegisterHealth(DEMO_PARK_REGISTER_RECORDS, asOfDate),
    [asOfDate],
  );

  const groupedRules = useMemo(
    () => groupRulesByTier(JURISDICTION_RULES, ruleStateFilter, asOfDate),
    [ruleStateFilter, asOfDate],
  );

  const enrichedSources = useMemo(
    () =>
      OFFICIAL_SOURCES.map((source) => ({
        ...source,
        freshness: evaluateSourceFreshness(source, asOfDate),
      })),
    [asOfDate],
  );

  const registerStates = useMemo(
    () => Array.from(new Set(DEMO_PARK_REGISTER_RECORDS.map((r) => r.state))).sort(),
    [],
  );

  const handleSelectionChange = (patch) => {
    setSelection((prev) => ({ ...prev, ...patch }));
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      setActiveTab(TAB_KEYS[nextIndex]);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const handleRetry = () => {
    setRetryCount((count) => count + 1);
    setLoadState('ready');
  };

  return (
    <main className="ptc-page">
      <div className="ptc-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          badgeText={copy.badgeText}
          badgeType="warning"
          align="left"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Park Tree Census & Biodiversity Register' },
          ]}
          title={copy.title}
          subtitle={copy.subtitle}
        >
          <div className="ptc-toolbar">
            <label className="ptc-inline-control" htmlFor="ptc-lang-select">
              <span>{copy.controls.languageLabel}</span>
              <select
                id="ptc-lang-select"
                value={locale}
                onChange={(e) => setLocale(e.target.value)}
              >
                {SUPPORTED_LOCALES.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="ptc-inline-control" htmlFor="ptc-state-preview">
              <span>{copy.controls.previewStateLabel}</span>
              <select
                id="ptc-state-preview"
                value={loadState}
                onChange={(e) => setLoadState(e.target.value)}
              >
                <option value="ready">{copy.controls.ready}</option>
                <option value="loading">{copy.controls.loading}</option>
                <option value="error">{copy.controls.error}</option>
              </select>
            </label>

            <label className="ptc-inline-control" htmlFor="ptc-offline-toggle">
              <input
                id="ptc-offline-toggle"
                type="checkbox"
                checked={simulateOffline}
                onChange={(e) => setSimulateOffline(e.target.checked)}
              />
              <span>{copy.controls.offlineToggle}</span>
            </label>
          </div>
        </StandardPageHeader>

        <aside className="ptc-callout ptc-callout--warning" aria-label="Scope and disclaimer">
          <strong>{copy.disclaimerTitle}</strong>
          <p>{copy.disclaimerBody}</p>
        </aside>

        {offline && (
          <div className="ptc-callout ptc-callout--info" role="status" aria-live="polite">
            <strong>Offline mode</strong>
            <p>{copy.offlineNotice}</p>
          </div>
        )}

        {loadState === 'loading' && (
          <LoadingState title={copy.states.loadingTitle} message={copy.states.loadingMessage} />
        )}

        {loadState === 'error' && (
          <ErrorState
            title={copy.states.errorTitle}
            message={copy.states.errorMessage}
            errorCode="PREVIEW_LOAD_ERROR"
            onRetry={handleRetry}
            retryLabel={copy.controls.retry}
            retryCount={retryCount}
          />
        )}

        {loadState === 'ready' && (
          <>
            <div className="ptc-tablist" role="tablist" aria-label="Park tree census workspace sections">
              {TAB_KEYS.map((tabKey, index) => {
                const selected = activeTab === tabKey;
                return (
                  <button
                    key={tabKey}
                    ref={(node) => {
                      tabRefs.current[index] = node;
                    }}
                    id={`ptc-tab-${tabKey}`}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-controls={`ptc-panel-${tabKey}`}
                    tabIndex={selected ? 0 : -1}
                    className={`ptc-tab${selected ? ' ptc-tab--active' : ''}`}
                    onClick={() => setActiveTab(tabKey)}
                    onKeyDown={(e) => handleTabKeyDown(e, index)}
                  >
                    {copy.tabs[tabKey]}
                  </button>
                );
              })}
            </div>

            {activeTab === 'workflow' && (
              <div
                id="ptc-panel-workflow"
                role="tabpanel"
                aria-labelledby="ptc-tab-workflow"
                tabIndex={0}
              >
                <GuidedWorkflowSection
                  selection={selection}
                  onSelectionChange={handleSelectionChange}
                  resolution={resolution}
                  labels={copy.provenanceLabels}
                  offline={offline}
                  initialDraft={initialDraft}
                />
              </div>
            )}

            {activeTab === 'register' && (
              <div
                id="ptc-panel-register"
                role="tabpanel"
                aria-labelledby="ptc-tab-register"
                tabIndex={0}
                className="ptc-stack"
              >
                <section className="ptc-card" aria-labelledby="ptc-health-heading">
                  <h2 id="ptc-health-heading" className="ptc-card__title">
                    Illustrative Sample Register Health ({healthSummary.total} demo records)
                  </h2>
                  <p className="ptc-muted">
                    Entries below are fictional demonstration records showing how incomplete,
                    conflicting, stale (&gt;{STALE_AFTER_DAYS} days), unavailable, and superseded
                    statuses are surfaced transparently. Reference date: {asOfDate}.
                  </p>
                  <div className="ptc-metrics" role="list" aria-label="Data quality summary counts">
                    <div className="ptc-metric" role="listitem">
                      <strong>{healthSummary.verified}</strong>
                      <span>Verified</span>
                    </div>
                    <div className="ptc-metric" role="listitem">
                      <strong>{healthSummary.stale}</strong>
                      <span>Stale</span>
                    </div>
                    <div className="ptc-metric" role="listitem">
                      <strong>{healthSummary.conflicting}</strong>
                      <span>Conflicting</span>
                    </div>
                    <div className="ptc-metric" role="listitem">
                      <strong>{healthSummary.incomplete}</strong>
                      <span>Incomplete</span>
                    </div>
                    <div className="ptc-metric" role="listitem">
                      <strong>{healthSummary.unavailable}</strong>
                      <span>Unavailable</span>
                    </div>
                    <div className="ptc-metric" role="listitem">
                      <strong>{healthSummary.superseded}</strong>
                      <span>Superseded</span>
                    </div>
                  </div>
                </section>

                <section className="ptc-card" aria-labelledby="ptc-filter-heading">
                  <h2 id="ptc-filter-heading" className="ptc-card__title">
                    Filter Sample Register
                  </h2>
                  <div className="ptc-grid ptc-grid--3">
                    <label className="ptc-field" htmlFor="ptc-reg-query">
                      <span>Search park, authority, or notes</span>
                      <input
                        id="ptc-reg-query"
                        type="search"
                        value={filters.query}
                        onChange={(e) => setFilters((prev) => ({ ...prev, query: e.target.value }))}
                        placeholder="e.g. Pune, nesting, lake..."
                      />
                    </label>

                    <label className="ptc-field" htmlFor="ptc-reg-state">
                      <span>State</span>
                      <select
                        id="ptc-reg-state"
                        value={filters.state}
                        onChange={(e) => setFilters((prev) => ({ ...prev, state: e.target.value }))}
                      >
                        <option value="all">All states</option>
                        {registerStates.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="ptc-field" htmlFor="ptc-reg-tier">
                      <span>Authority tier</span>
                      <select
                        id="ptc-reg-tier"
                        value={filters.tier}
                        onChange={(e) => setFilters((prev) => ({ ...prev, tier: e.target.value }))}
                      >
                        <option value="all">All tiers</option>
                        {JURISDICTION_TIERS.map((tier) => (
                          <option key={tier.id} value={tier.id}>
                            {tier.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="ptc-field" htmlFor="ptc-reg-maint">
                      <span>Maintenance status</span>
                      <select
                        id="ptc-reg-maint"
                        value={filters.maintenanceStatus}
                        onChange={(e) =>
                          setFilters((prev) => ({ ...prev, maintenanceStatus: e.target.value }))
                        }
                      >
                        <option value="all">All statuses</option>
                        {MAINTENANCE_STATUSES.map((st) => (
                          <option key={st.id} value={st.id}>
                            {st.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="ptc-field" htmlFor="ptc-reg-quality">
                      <span>Data-quality status</span>
                      <select
                        id="ptc-reg-quality"
                        value={filters.dataQualityStatus}
                        onChange={(e) =>
                          setFilters((prev) => ({ ...prev, dataQualityStatus: e.target.value }))
                        }
                      >
                        <option value="all">All quality states</option>
                        {DATA_QUALITY_STATUSES.map((st) => (
                          <option key={st.id} value={st.id}>
                            {st.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <div className="ptc-field ptc-field--action">
                      <button
                        type="button"
                        className="ptc-btn"
                        onClick={() => setFilters(INITIAL_FILTERS)}
                      >
                        {copy.controls.clearFilters}
                      </button>
                    </div>
                  </div>
                </section>

                {filteredRecords.length === 0 ? (
                  <EmptyState
                    title={copy.states.emptyTitle}
                    message={copy.states.emptyMessage}
                    actionLabel={copy.controls.clearFilters}
                    onAction={() => setFilters(INITIAL_FILTERS)}
                    provenanceNote="Demo register contains illustrative records only; no live government feed is connected."
                  />
                ) : (
                  <div className="ptc-grid ptc-grid--2">
                    {filteredRecords.map((record) => (
                      <article key={record.id} className="ptc-card">
                        <div className="ptc-subcard__head">
                          <h3 className="ptc-subcard__title">{record.parkLabel}</h3>
                          <QualityBadge status={record.freshness.effectiveStatus} />
                        </div>
                        <div className="ptc-chip-row">
                          <span className="ptc-chip">Illustrative Sample</span>
                          <span className="ptc-chip">
                            {maintenanceLabel(record.maintenanceStatus)}
                          </span>
                          <span className="ptc-chip">{record.treeCountRange}</span>
                        </div>
                        <p>{record.biodiversityNotes}</p>
                        <p className="ptc-muted">
                          <strong>Transparency note:</strong> {record.caveat} ({record.freshness.reason})
                        </p>
                        <ProvenanceList item={record} labels={copy.provenanceLabels} />
                      </article>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'jurisdictions' && (
              <div
                id="ptc-panel-jurisdictions"
                role="tabpanel"
                aria-labelledby="ptc-tab-jurisdictions"
                tabIndex={0}
                className="ptc-stack"
              >
                <section className="ptc-card" aria-labelledby="ptc-rules-filter-heading">
                  <div className="ptc-subcard__head">
                    <div>
                      <h2 id="ptc-rules-filter-heading" className="ptc-card__title">
                        Central, State, District &amp; Local-Body Differences
                      </h2>
                      <p className="ptc-muted">
                        Each governance tier is displayed separately so national frameworks are not
                        confused with municipal garden rules.
                      </p>
                    </div>
                    <label className="ptc-inline-control" htmlFor="ptc-rules-state-select">
                      <span>Filter state</span>
                      <select
                        id="ptc-rules-state-select"
                        value={ruleStateFilter}
                        onChange={(e) => setRuleStateFilter(e.target.value)}
                      >
                        <option value="all">All states</option>
                        {STATE_PROFILES.filter((p) => p.id !== 'Other').map((profile) => (
                          <option key={profile.id} value={profile.id}>
                            {profile.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </section>

                {JURISDICTION_TIERS.map((tier) => {
                  const rules = groupedRules[tier.id] || [];
                  return (
                    <section
                      key={tier.id}
                      className="ptc-card"
                      aria-labelledby={`ptc-tier-${tier.id}`}
                    >
                      <h3 id={`ptc-tier-${tier.id}`} className="ptc-card__title">
                        {tier.label}
                      </h3>
                      <p className="ptc-muted">{tier.description}</p>
                      {rules.length === 0 ? (
                        <p className="ptc-muted">
                          No state-specific entry bundled for this tier and filter — check the
                          Official Sources tab.
                        </p>
                      ) : (
                        <div className="ptc-grid ptc-grid--2">
                          {rules.map((rule) => (
                            <article key={rule.id} className="ptc-subcard">
                              <div className="ptc-subcard__head">
                                <h4 className="ptc-subcard__title">{rule.title}</h4>
                                <QualityBadge status={rule.freshness.effectiveStatus} />
                              </div>
                              <p>{rule.summary}</p>
                              <ProvenanceList
                                item={{ ...rule, geography: rule.state }}
                                labels={copy.provenanceLabels}
                              />
                            </article>
                          ))}
                        </div>
                      )}
                    </section>
                  );
                })}
              </div>
            )}

            {activeTab === 'sources' && (
              <div
                id="ptc-panel-sources"
                role="tabpanel"
                aria-labelledby="ptc-tab-sources"
                tabIndex={0}
                className="ptc-stack"
              >
                <section className="ptc-card" aria-labelledby="ptc-sources-heading">
                  <h2 id="ptc-sources-heading" className="ptc-card__title">
                    Verified Official Sources &amp; Freshness Ledger
                  </h2>
                  <p className="ptc-muted">
                    Every link below uses a government/statutory domain recorded in this repository.
                    Sources older than {STALE_AFTER_DAYS} days are flagged automatically as stale.
                    Use the Status &amp; Escalation tab to draft a correction note if a portal URL
                    changes.
                  </p>
                  <div className="ptc-grid ptc-grid--2">
                    {enrichedSources.map((src) => (
                      <article key={src.id} className="ptc-subcard">
                        <div className="ptc-subcard__head">
                          <h3 className="ptc-subcard__title">{src.title}</h3>
                          <QualityBadge status={src.freshness.effectiveStatus} />
                        </div>
                        <p>{src.notes}</p>
                        <p className="ptc-muted">{src.freshness.reason}</p>
                        <ProvenanceList item={src} labels={copy.provenanceLabels} />
                      </article>
                    ))}
                  </div>
                </section>
              </div>
            )}

            {activeTab === 'status' && (
              <div
                id="ptc-panel-status"
                role="tabpanel"
                aria-labelledby="ptc-tab-status"
                tabIndex={0}
              >
                <StatusAndEscalationSection resolution={resolution} />
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
