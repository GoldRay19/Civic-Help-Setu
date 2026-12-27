import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_REFERENCE_DATE,
  DEFAULT_STALE_THRESHOLD_DAYS,
  buildDefaultCatalog,
} from './catalog.js';
import {
  computeChecklistProgress,
  detectConflicts,
  evaluateLifecycleScenario,
  filterGuideRecords,
  loadNavigatorCatalog,
  safeOfficialUrl,
  validateAcknowledgementEntry,
} from './engine.js';
import {
  clearNavigatorState,
  createInitialNavigatorState,
  exportSanitizedLogJson,
  loadNavigatorState,
  saveNavigatorState,
} from './storage.js';
import { SUPPORTED_LANGUAGES, getTranslations } from './translations.js';
import './navigator.css';

const TAB_KEYS = ['overview', 'rules', 'milestones', 'employer', 'log'];

function StatusBadge({ freshness, t }) {
  const map = {
    current: { className: 'aen-badge--current', label: t.currentBadge },
    stale: { className: 'aen-badge--stale', label: t.staleBadge },
    superseded: { className: 'aen-badge--superseded', label: t.supersededBadge },
    conflicting: { className: 'aen-badge--conflicting', label: t.conflictingBadge },
    upcoming: { className: 'aen-badge--upcoming', label: 'Upcoming Rule' },
    editorial: { className: 'aen-badge--editorial', label: t.editorialExampleBadge },
    missing_date: { className: 'aen-badge--stale', label: 'Missing Date — Verify' },
    invalid_date: { className: 'aen-badge--stale', label: 'Invalid Date — Verify' },
  };
  const cfg = map[freshness?.status] || { className: 'aen-badge--stale', label: freshness?.status || 'Verify' };
  return <span className={`aen-badge ${cfg.className}`}>{cfg.label}</span>;
}

export default function ApprenticeshipEstablishmentNavigator({
  catalogLoader = null,
  referenceDate = DEFAULT_REFERENCE_DATE,
  staleThresholdDays = DEFAULT_STALE_THRESHOLD_DAYS,
}) {
  // SSR-safe initial state: uses synchronous default catalog when no custom loader is passed.
  const [loadState, setLoadState] = useState(() => {
    if (catalogLoader) {
      return {
        state: 'loading',
        catalog: null,
        error: null,
        recovery: {
          title: 'Loading apprenticeship guidance records…',
          guidance: 'Retrieving authoritative source metadata and checking freshness dates.',
        },
        staleCount: 0,
        conflictCount: 0,
      };
    }
    const defaultCatalog = buildDefaultCatalog();
    return {
      state: 'ready',
      catalog: defaultCatalog,
      error: null,
      recovery: null,
      staleCount: defaultCatalog.authoritativeRecords.filter((r) => r.status === 'stale').length,
      conflictCount: detectConflicts(defaultCatalog.authoritativeRecords).filter(
        (c) => c.severity === 'high',
      ).length,
    };
  });

  const [prefs, setPrefs] = useState(createInitialNavigatorState);
  const [storageMode, setStorageMode] = useState('localStorage');
  const [activeTab, setActiveTab] = useState('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [stageFilter, setStageFilter] = useState('all');
  const [kindFilter, setKindFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedScenario, setSelectedScenario] = useState('contract_amendment');
  const [entryForm, setEntryForm] = useState({
    label: '',
    stage: 'contract',
    eventDate: referenceDate,
    maskedRef: '',
    notes: '',
  });
  const [formErrors, setFormErrors] = useState([]);
  const [statusAnnouncement, setStatusAnnouncement] = useState('');
  const [exportPreview, setExportPreview] = useState('');

  const tabRefs = useRef({});
  const t = getTranslations(prefs.language);

  const runCatalogLoad = useCallback(async () => {
    if (!catalogLoader) {
      const result = await loadNavigatorCatalog({ referenceDate, staleThresholdDays });
      setLoadState(result);
      return;
    }
    setLoadState((prev) => ({ ...prev, state: 'loading', error: null }));
    const result = await loadNavigatorCatalog({
      fetcher: catalogLoader,
      referenceDate,
      staleThresholdDays,
    });
    setLoadState(result);
  }, [catalogLoader, referenceDate, staleThresholdDays]);

  useEffect(() => {
    const loaded = loadNavigatorState();
    setPrefs(loaded.state);
    setStorageMode(loaded.storageMode);
  }, []);

  useEffect(() => {
    if (catalogLoader) {
      runCatalogLoad();
    }
  }, [catalogLoader, runCatalogLoad]);

  const persistPrefs = useCallback((updater, announcement = '') => {
    setPrefs((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      const result = saveNavigatorState(next);
      setStorageMode(result.storageMode);
      if (announcement) setStatusAnnouncement(announcement);
      return result.ok ? result.state : prev;
    });
  }, []);

  const catalog = loadState.catalog;

  const activeJurisdiction = useMemo(() => {
    if (!catalog) return null;
    return (
      catalog.jurisdictions.find((j) => j.code === prefs.jurisdiction) || catalog.jurisdictions[0]
    );
  }, [catalog, prefs.jurisdiction]);

  const visiblePathways = useMemo(() => {
    if (!catalog) return [];
    if (prefs.pathway === 'all') return catalog.pathways;
    return catalog.pathways.filter((p) => p.id === prefs.pathway);
  }, [catalog, prefs.pathway]);

  const combinedRecords = useMemo(() => {
    if (!catalog) return [];
    return [...(catalog.authoritativeRecords || []), ...(catalog.editorialGuides || [])];
  }, [catalog]);

  const filteredRecords = useMemo(
    () =>
      filterGuideRecords(combinedRecords, {
        jurisdiction: prefs.jurisdiction,
        pathway: prefs.pathway,
        stage: stageFilter,
        recordKind: kindFilter,
        status: statusFilter,
        query: searchQuery,
        referenceDate,
        staleThresholdDays,
      }),
    [
      combinedRecords,
      prefs.jurisdiction,
      prefs.pathway,
      stageFilter,
      kindFilter,
      statusFilter,
      searchQuery,
      referenceDate,
      staleThresholdDays,
    ],
  );

  const conflictAlerts = useMemo(() => {
    if (!catalog) return [];
    return detectConflicts(catalog.authoritativeRecords || []).filter(
      (c) => c.severity === 'high' || c.severity === 'medium',
    );
  }, [catalog]);

  const filteredMilestones = useMemo(() => {
    if (!catalog) return [];
    return (catalog.apprenticeMilestones || []).filter(
      (m) => prefs.pathway === 'all' || m.pathways.includes(prefs.pathway),
    );
  }, [catalog, prefs.pathway]);

  const filteredRetainRecords = useMemo(() => {
    if (!catalog) return [];
    return (catalog.recordsToRetain || []).filter(
      (r) => prefs.pathway === 'all' || r.pathways.includes(prefs.pathway),
    );
  }, [catalog, prefs.pathway]);

  const filteredEmployerItems = useMemo(() => {
    if (!catalog) return [];
    return (catalog.employerCompliance || []).filter(
      (item) => prefs.pathway === 'all' || item.pathways.includes(prefs.pathway),
    );
  }, [catalog, prefs.pathway]);

  const milestoneProgress = useMemo(
    () => computeChecklistProgress(filteredMilestones, prefs.checkedMilestones),
    [filteredMilestones, prefs.checkedMilestones],
  );

  const employerProgress = useMemo(
    () => computeChecklistProgress(filteredEmployerItems, prefs.checkedEmployerItems),
    [filteredEmployerItems, prefs.checkedEmployerItems],
  );

  const scenarioDetail = useMemo(
    () =>
      catalog
        ? evaluateLifecycleScenario(catalog, selectedScenario, prefs.pathway === 'all' ? 'trade' : prefs.pathway, prefs.jurisdiction)
        : null,
    [catalog, selectedScenario, prefs.pathway, prefs.jurisdiction],
  );

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      const key = TAB_KEYS[nextIndex];
      setActiveTab(key);
      tabRefs.current[key]?.focus();
    }
  };

  const toggleMilestone = (id) => {
    persistPrefs((prev) => {
      const exists = prev.checkedMilestones.includes(id);
      return {
        ...prev,
        checkedMilestones: exists
          ? prev.checkedMilestones.filter((item) => item !== id)
          : [...prev.checkedMilestones, id],
      };
    }, 'Updated apprentice milestone checklist.');
  };

  const toggleEmployerItem = (id) => {
    persistPrefs((prev) => {
      const exists = prev.checkedEmployerItems.includes(id);
      return {
        ...prev,
        checkedEmployerItems: exists
          ? prev.checkedEmployerItems.filter((item) => item !== id)
          : [...prev.checkedEmployerItems, id],
      };
    }, 'Updated employer compliance checklist.');
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setStageFilter('all');
    setKindFilter('all');
    setStatusFilter('all');
    setStatusAnnouncement('All rule filters reset.');
  };

  const handleSaveEntry = (event) => {
    event.preventDefault();
    const result = validateAcknowledgementEntry(entryForm);
    if (!result.valid) {
      setFormErrors(result.errors);
      setStatusAnnouncement('Unable to save entry. Review validation warnings.');
      return;
    }
    setFormErrors([]);
    persistPrefs(
      (prev) => ({
        ...prev,
        acknowledgements: [result.entry, ...prev.acknowledgements],
      }),
      'Saved local acknowledgement entry.',
    );
    setEntryForm({
      label: '',
      stage: entryForm.stage,
      eventDate: referenceDate,
      maskedRef: '',
      notes: '',
    });
  };

  const handleRemoveEntry = (id) => {
    persistPrefs(
      (prev) => ({
        ...prev,
        acknowledgements: prev.acknowledgements.filter((e) => e.id !== id),
      }),
      'Removed local acknowledgement entry.',
    );
  };

  const handleClearAll = () => {
    const fresh = clearNavigatorState();
    setPrefs(fresh);
    setExportPreview('');
    setFormErrors([]);
    setStatusAnnouncement('Cleared all locally saved navigator records.');
  };

  const handleExportJson = () => {
    const json = exportSanitizedLogJson(prefs);
    setExportPreview(json);
    setStatusAnnouncement('Prepared sanitized JSON export preview.');
  };

  const findSourceById = (sourceId) =>
    catalog?.authoritativeRecords?.find((r) => r.id === sourceId) || null;

  return (
    <main className="aen-shell" aria-labelledby="aen-main-heading">
      <header className="aen-hero">
        <h1 id="aen-main-heading">{t.title}</h1>
        <p className="aen-subtitle">{t.subtitle}</p>
        <div className="aen-banner aen-banner--info" role="note">
          <strong>Important: </strong>
          {t.nonGovBanner}
        </div>
        <div className="aen-banner aen-banner--privacy" role="note">
          <strong>{t.privacyBanner}</strong>
        </div>
        {prefs.language !== 'en' && (
          <p className="aen-subtitle" style={{ marginTop: '0.5rem', marginBottom: 0, fontSize: '0.88rem' }}>
            {t.sourceLanguageNote}
          </p>
        )}
      </header>

      <div aria-live="polite" className="sr-only" data-testid="aen-live-status">
        {statusAnnouncement}
      </div>

      {/* Global selectors */}
      <section className="aen-controls" aria-label="Navigator filters and language settings">
        <div className="aen-field">
          <label htmlFor="aen-jurisdiction">{t.jurisdictionLabel}</label>
          <select
            id="aen-jurisdiction"
            value={prefs.jurisdiction}
            onChange={(e) =>
              persistPrefs(
                (prev) => ({ ...prev, jurisdiction: e.target.value }),
                `Jurisdiction changed to ${e.target.value}.`,
              )
            }
          >
            {(catalog?.jurisdictions || [{ code: 'IN', label: 'India (Central Baseline)' }]).map(
              (j) => (
                <option key={j.code} value={j.code}>
                  {j.label}
                </option>
              ),
            )}
          </select>
        </div>

        <div className="aen-field">
          <label htmlFor="aen-pathway">{t.pathwayLabel}</label>
          <select
            id="aen-pathway"
            value={prefs.pathway}
            onChange={(e) =>
              persistPrefs(
                (prev) => ({ ...prev, pathway: e.target.value }),
                `Pathway changed to ${e.target.value}.`,
              )
            }
          >
            <option value="all">{t.allPathways}</option>
            <option value="trade">Trade (NAPS)</option>
            <option value="graduate">Graduate (NATS 2.0)</option>
            <option value="technician">Technician / Diploma (NATS 2.0)</option>
          </select>
        </div>

        <div className="aen-field">
          <label htmlFor="aen-language">{t.languageLabel}</label>
          <select
            id="aen-language"
            value={prefs.language}
            onChange={(e) =>
              persistPrefs(
                (prev) => ({ ...prev, language: e.target.value }),
                `Language set to ${e.target.value}.`,
              )
            }
          >
            {SUPPORTED_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.label}
              </option>
            ))}
          </select>
        </div>

        <label className="aen-toggle" htmlFor="aen-plain-toggle">
          <input
            id="aen-plain-toggle"
            type="checkbox"
            checked={prefs.plainLanguage}
            onChange={(e) =>
              persistPrefs((prev) => ({ ...prev, plainLanguage: e.target.checked }))
            }
          />
          {t.plainLanguageLabel}
        </label>
      </section>

      {/* Loading / Error / Unavailable states */}
      {loadState.state === 'loading' && (
        <section className="aen-state-box" role="status" aria-busy="true" data-testid="aen-loading-state">
          <h2>{loadState.recovery?.title}</h2>
          <p>{loadState.recovery?.guidance}</p>
        </section>
      )}

      {(loadState.state === 'error' || loadState.state === 'unavailable') && (
        <section className="aen-banner aen-banner--error" role="alert" data-testid="aen-error-state">
          <h2>{loadState.recovery?.title}</h2>
          <p>{loadState.error}</p>
          <p>{loadState.recovery?.guidance}</p>
          <div className="aen-btn-row">
            <button type="button" className="aen-btn" onClick={runCatalogLoad}>
              {t.retryButton}
            </button>
            <a
              className="aen-link"
              href="https://www.apprenticeshipindia.gov.in/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Apprenticeship India (NAPS)
            </a>
            <a
              className="aen-link"
              href="https://nats.education.gov.in/"
              target="_blank"
              rel="noopener noreferrer"
            >
              NATS 2.0 Portal
            </a>
          </div>
        </section>
      )}

      {loadState.state === 'empty' && (
        <section className="aen-state-box" role="status" data-testid="aen-empty-catalog">
          <h2>{loadState.recovery?.title}</h2>
          <p>{loadState.recovery?.guidance}</p>
          <button type="button" className="aen-btn" onClick={runCatalogLoad}>
            {t.retryButton}
          </button>
        </section>
      )}

      {catalog && loadState.state !== 'loading' && loadState.state !== 'error' && loadState.state !== 'unavailable' && (
        <>
          {loadState.staleCount > 0 && (
            <div className="aen-banner aen-banner--warning" role="alert" data-testid="aen-stale-banner">
              <strong>Stale-data notice: </strong>
              {loadState.staleCount} authoritative reference(s) exceed the {staleThresholdDays}-day
              freshness review threshold relative to {referenceDate}. Verify live notices on the
              official portal before relying on them.
            </div>
          )}

          {conflictAlerts.length > 0 && (
            <div className="aen-banner aen-banner--warning" role="alert" data-testid="aen-conflict-banner">
              <strong>Conflicting / revised source alert: </strong>
              {conflictAlerts[0].summary}
            </div>
          )}

          {/* Accessible Tabs */}
          <div className="aen-tablist" role="tablist" aria-label="Apprenticeship navigator sections">
            {TAB_KEYS.map((key, index) => (
              <button
                key={key}
                ref={(el) => {
                  tabRefs.current[key] = el;
                }}
                id={`aen-tab-${key}`}
                type="button"
                role="tab"
                className="aen-tab"
                aria-selected={activeTab === key}
                aria-controls={`aen-panel-${key}`}
                tabIndex={activeTab === key ? 0 : -1}
                onClick={() => setActiveTab(key)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
              >
                {t.tabs[key]}
              </button>
            ))}
          </div>

          {/* TAB 1: Overview & Pathways */}
          <section
            id="aen-panel-overview"
            role="tabpanel"
            aria-labelledby="aen-tab-overview"
            hidden={activeTab !== 'overview'}
            className="aen-panel"
          >
            <div className="aen-section">
              <h2>Jurisdiction Authority & Official Grievance Route</h2>
              {activeJurisdiction && (
                <article className="aen-card">
                  <h3>{activeJurisdiction.label}</h3>
                  <p>
                    <strong>Statutory Oversight:</strong> {activeJurisdiction.statutoryAuthority}
                  </p>
                  <p>{activeJurisdiction.notes}</p>
                  <div className="aen-btn-row">
                    {safeOfficialUrl(activeJurisdiction.regionalDeskUrl) && (
                      <a
                        className="aen-link"
                        href={safeOfficialUrl(activeJurisdiction.regionalDeskUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {activeJurisdiction.regionalDeskLabel}
                      </a>
                    )}
                    {safeOfficialUrl(activeJurisdiction.grievancePortal) && (
                      <a
                        className="aen-link"
                        href={safeOfficialUrl(activeJurisdiction.grievancePortal)}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {t.grievanceLink}
                      </a>
                    )}
                  </div>
                </article>
              )}
            </div>

            <div className="aen-section">
              <h2>Trade, Graduate & Technician Pathways</h2>
              <div className="aen-grid">
                {visiblePathways.map((pw) => {
                  const portalHref = safeOfficialUrl(pw.portalUrl);
                  return (
                    <article key={pw.id} className="aen-card">
                      <h3>{pw.label}</h3>
                      <p>
                        <strong>Official Portal:</strong> {pw.portalName}
                      </p>
                      <p>
                        <strong>Administered By:</strong> {pw.adminBody}
                      </p>
                      <p>
                        <strong>Certificate:</strong> {pw.certificateIssued}
                      </p>
                      <p>{pw.eligibilitySummary}</p>
                      {prefs.plainLanguage && (
                        <p>
                          <strong>Key distinction:</strong> {pw.keyDistinction}
                        </p>
                      )}
                      <h4>Establishment Registration & Contract Flow</h4>
                      <ol style={{ margin: '0.2rem 0', paddingLeft: '1.25rem' }}>
                        {pw.contractFlow.map((step) => (
                          <li key={step}>{step}</li>
                        ))}
                      </ol>
                      <p>
                        <strong>Assessment:</strong> {pw.assessmentBody}
                      </p>
                      {portalHref && (
                        <a
                          className="aen-link"
                          href={portalHref}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {t.officialPortalLink}: {pw.portalName}
                        </a>
                      )}
                    </article>
                  );
                })}
              </div>
            </div>

            <div className="aen-section">
              <h2>How to Read Verified Rules vs Editorial Examples</h2>
              <div className="aen-grid">
                <article className="aen-card aen-card--current">
                  <span className="aen-badge aen-badge--rule">{t.verifiedRuleBadge}</span>
                  <p>
                    Traces directly to a published government Act, rule framework, or official
                    `.gov.in` / `.nic.in` portal with explicit publication, effective, and
                    last-verified dates.
                  </p>
                </article>
                <article className="aen-card aen-card--editorial">
                  <span className="aen-badge aen-badge--editorial">{t.editorialExampleBadge}</span>
                  <p>
                    Plain-language walkthroughs written by Civic Help Setu to help first-time
                    applicants understand records and calculations. Never legal advice or statutory
                    text.
                  </p>
                </article>
              </div>
            </div>
          </section>

          {/* TAB 2: Rules & Circulars */}
          <section
            id="aen-panel-rules"
            role="tabpanel"
            aria-labelledby="aen-tab-rules"
            hidden={activeTab !== 'rules'}
            className="aen-panel"
          >
            <div className="aen-section">
              <h2>Published Rules, Scheme Circulars & Editorial Examples</h2>
              <div className="aen-filter-bar" aria-label="Filter rules and circulars">
                <div className="aen-field">
                  <label htmlFor="aen-search">Search</label>
                  <input
                    id="aen-search"
                    type="search"
                    value={searchQuery}
                    placeholder={t.searchPlaceholder}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
                <div className="aen-field">
                  <label htmlFor="aen-stage-filter">Stage</label>
                  <select
                    id="aen-stage-filter"
                    value={stageFilter}
                    onChange={(e) => setStageFilter(e.target.value)}
                  >
                    <option value="all">All stages</option>
                    {(catalog.milestoneStages || []).map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="aen-field">
                  <label htmlFor="aen-kind-filter">Source type</label>
                  <select
                    id="aen-kind-filter"
                    value={kindFilter}
                    onChange={(e) => setKindFilter(e.target.value)}
                  >
                    <option value="all">All (Rules + Editorial)</option>
                    <option value="authoritative_rule">Verified Rule References Only</option>
                    <option value="editorial_example">Editorial Examples Only</option>
                  </select>
                </div>
                <div className="aen-field">
                  <label htmlFor="aen-status-filter">Status</label>
                  <select
                    id="aen-status-filter"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                  >
                    <option value="all">All statuses</option>
                    <option value="current">Current</option>
                    <option value="stale">Stale (Re-verify)</option>
                    <option value="conflicting">Conflicting</option>
                    <option value="superseded">Superseded</option>
                    <option value="editorial">Editorial Example</option>
                  </select>
                </div>
              </div>

              {filteredRecords.length === 0 ? (
                <div className="aen-state-box" role="status" data-testid="aen-empty-results">
                  <h3>No matching rules or circulars found</h3>
                  <p>
                    Clear your search text or reset the filters to view all published references and
                    editorial examples.
                  </p>
                  <button type="button" className="aen-btn" onClick={handleResetFilters}>
                    {t.resetFiltersButton}
                  </button>
                </div>
              ) : (
                <div className="aen-grid">
                  {filteredRecords.map((rec) => {
                    const isEditorial = rec.recordKind === 'editorial_example';
                    const safeHref = safeOfficialUrl(rec.sourceUrl);
                    const cardModifier = isEditorial
                      ? 'aen-card--editorial'
                      : `aen-card--${rec.freshness?.status === 'stale' ? 'stale' : rec.freshness?.status === 'conflicting' ? 'conflicting' : rec.freshness?.status === 'superseded' ? 'superseded' : 'current'}`;
                    return (
                      <article key={rec.id} className={`aen-card ${cardModifier}`}>
                        <div className="aen-badges">
                          <span
                            className={`aen-badge ${isEditorial ? 'aen-badge--editorial' : 'aen-badge--rule'}`}
                          >
                            {isEditorial ? t.editorialExampleBadge : t.verifiedRuleBadge}
                          </span>
                          <StatusBadge freshness={rec.freshness} t={t} />
                        </div>
                        <h3>{rec.title}</h3>
                        <p>{rec.summary}</p>
                        <p>
                          <strong>{isEditorial ? 'Editorial illustration:' : 'Rule summary:'}</strong>{' '}
                          {isEditorial ? rec.editorialBody : rec.verifiedRuleText}
                        </p>
                        <dl className="aen-meta">
                          <div>
                            <dt>Jurisdiction</dt>
                            <dd>{rec.jurisdiction}</dd>
                          </div>
                          <div>
                            <dt>Authority</dt>
                            <dd>{rec.authority}</dd>
                          </div>
                          <div>
                            <dt>Published</dt>
                            <dd>{rec.publicationDate}</dd>
                          </div>
                          <div>
                            <dt>Effective</dt>
                            <dd>{rec.effectiveDate}</dd>
                          </div>
                          <div>
                            <dt>Last verified</dt>
                            <dd>{rec.lastVerifiedDate}</dd>
                          </div>
                          <div>
                            <dt>Pathways</dt>
                            <dd>{(rec.pathways || []).join(', ')}</dd>
                          </div>
                        </dl>
                        {rec.changeNote && (
                          <p style={{ fontSize: '0.88rem', margin: 0 }}>
                            <strong>Circular / Change note:</strong> {rec.changeNote}
                          </p>
                        )}
                        {rec.supersededBy && (
                          <p style={{ fontSize: '0.88rem', margin: 0 }}>
                            <strong>Replaced by:</strong> {rec.supersededBy}
                          </p>
                        )}
                        {safeHref && (
                          <a
                            className="aen-link"
                            href={safeHref}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Source URL: {safeHref}
                          </a>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="aen-section">
              <h2>Lifecycle Scenario Guide: Amendments, Transfers & Delayed Certification</h2>
              <div className="aen-scenario-pills" role="group" aria-label="Choose lifecycle scenario">
                {(catalog.lifecycleScenarios || []).map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    className="aen-pill"
                    aria-pressed={selectedScenario === sc.id}
                    onClick={() => setSelectedScenario(sc.id)}
                  >
                    {sc.label}
                  </button>
                ))}
              </div>
              {scenarioDetail && (
                <article className="aen-card" data-testid="aen-scenario-card">
                  <h3>{scenarioDetail.label}</h3>
                  <p>{scenarioDetail.summary}</p>
                  <p>
                    <strong>Applies to ({scenarioDetail.pathwayLabel} / {scenarioDetail.jurisdictionLabel}):</strong>{' '}
                    {scenarioDetail.pathwayNote}
                  </p>
                  <h4>Steps to Verify & Document</h4>
                  <ol style={{ margin: '0.2rem 0', paddingLeft: '1.25rem' }}>
                    {scenarioDetail.requiredChecks.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>
                  <h4>Documentation Safeguards</h4>
                  <ul style={{ margin: '0.2rem 0', paddingLeft: '1.25rem' }}>
                    {scenarioDetail.documentationTips.map((tip) => (
                      <li key={tip}>{tip}</li>
                    ))}
                  </ul>
                  <div className="aen-btn-row">
                    {scenarioDetail.portalUrl && (
                      <a
                        className="aen-link"
                        href={scenarioDetail.portalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {t.officialPortalLink}: {scenarioDetail.portalName}
                      </a>
                    )}
                    {scenarioDetail.grievancePortal && (
                      <a
                        className="aen-link"
                        href={scenarioDetail.grievancePortal}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {t.grievanceLink}
                      </a>
                    )}
                  </div>
                </article>
              )}
            </div>
          </section>

          {/* TAB 3: Apprentice Milestones & Records to Retain */}
          <section
            id="aen-panel-milestones"
            role="tabpanel"
            aria-labelledby="aen-tab-milestones"
            hidden={activeTab !== 'milestones'}
            className="aen-panel"
          >
            <div className="aen-section">
              <h2>
                Apprentice Milestone Checklist ({milestoneProgress.completed}/{milestoneProgress.total}{' '}
                — {milestoneProgress.percent}%)
              </h2>
              <div
                className="aen-progress"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={milestoneProgress.percent}
                aria-label="Apprentice milestone completion progress"
              >
                <div
                  className="aen-progress-bar"
                  style={{ width: `${milestoneProgress.percent}%` }}
                />
              </div>
              {(catalog.milestoneStages || []).map((stageObj) => {
                const items = filteredMilestones.filter((m) => m.stage === stageObj.id);
                if (items.length === 0) return null;
                return (
                  <div key={stageObj.id} className="aen-section">
                    <h3>{stageObj.label}</h3>
                    <ul className="aen-checklist">
                      {items.map((item) => {
                        const checked = prefs.checkedMilestones.includes(item.id);
                        const source = findSourceById(item.sourceId);
                        const safeHref = safeOfficialUrl(source?.sourceUrl || '');
                        return (
                          <li key={item.id} className="aen-checklist-item">
                            <label className="aen-checkbox" htmlFor={`aen-ms-${item.id}`}>
                              <input
                                id={`aen-ms-${item.id}`}
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleMilestone(item.id)}
                              />
                              <span>
                                <strong>{item.title}</strong>
                                <br />
                                <span>{item.detail}</span>
                                {safeHref && (
                                  <>
                                    <br />
                                    <a
                                      className="aen-link"
                                      href={safeHref}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                    >
                                      Source: {source.authority}
                                    </a>
                                  </>
                                )}
                              </span>
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}
            </div>

            <div className="aen-section">
              <h2>Records an Apprentice Should Retain During Training</h2>
              <div className="aen-grid">
                {filteredRetainRecords.map((rec) => (
                  <article key={rec.id} className="aen-card">
                    <span className="aen-badge aen-badge--current">{rec.stage}</span>
                    <h3>{rec.title}</h3>
                    <p>{rec.whyKeep}</p>
                    {prefs.plainLanguage && (
                      <p style={{ fontSize: '0.88rem', margin: 0 }}>
                        <strong>Safe retention tip:</strong> {rec.safeRetentionTip}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            </div>
          </section>

          {/* TAB 4: Employer Compliance Checklist */}
          <section
            id="aen-panel-employer"
            role="tabpanel"
            aria-labelledby="aen-tab-employer"
            hidden={activeTab !== 'employer'}
            className="aen-panel"
          >
            <div className="aen-section">
              <h2>
                Establishment Compliance Checklist ({employerProgress.completed}/
                {employerProgress.total} — {employerProgress.percent}%)
              </h2>
              <p>
                Based strictly on published Apprentices Act and portal requirements. Completing this
                self-check does <strong>not</strong> constitute regulatory certification.
              </p>
              <div
                className="aen-progress"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={employerProgress.percent}
                aria-label="Employer compliance checklist progress"
              >
                <div
                  className="aen-progress-bar"
                  style={{ width: `${employerProgress.percent}%` }}
                />
              </div>
              <ul className="aen-checklist">
                {filteredEmployerItems.map((item) => {
                  const checked = prefs.checkedEmployerItems.includes(item.id);
                  const source = findSourceById(item.sourceId);
                  const safeHref = safeOfficialUrl(source?.sourceUrl || '');
                  return (
                    <li key={item.id} className="aen-checklist-item">
                      <label className="aen-checkbox" htmlFor={`aen-emp-${item.id}`}>
                        <input
                          id={`aen-emp-${item.id}`}
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleEmployerItem(item.id)}
                        />
                        <span>
                          <span className="aen-badge aen-badge--rule">{item.category}</span>{' '}
                          <strong>{item.title}</strong>
                          <br />
                          <span>{item.detail}</span>
                          {safeHref && (
                            <>
                              <br />
                              <a
                                className="aen-link"
                                href={safeHref}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                Published reference: {source.title}
                              </a>
                            </>
                          )}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>
          </section>

          {/* TAB 5: Local-Only Acknowledgement & Date Log */}
          <section
            id="aen-panel-log"
            role="tabpanel"
            aria-labelledby="aen-tab-log"
            hidden={activeTab !== 'log'}
            className="aen-panel"
          >
            <div className="aen-section">
              <h2>Local Acknowledgement & Milestone Date Log</h2>
              <p>
                {storageMode === 'localStorage' ? t.storageModeLocal : t.storageModeMemory} No bank
                credentials, Aadhaar, PAN, OTPs, passwords, or identity document scans are accepted.
              </p>

              <form className="aen-log-form" onSubmit={handleSaveEntry} noValidate>
                <div className="aen-field">
                  <label htmlFor="aen-entry-label">Event / Milestone Description</label>
                  <input
                    id="aen-entry-label"
                    type="text"
                    required
                    value={entryForm.label}
                    placeholder="e.g. Contract signed on portal"
                    onChange={(e) => setEntryForm((f) => ({ ...f, label: e.target.value }))}
                  />
                </div>
                <div className="aen-field">
                  <label htmlFor="aen-entry-stage">Lifecycle Stage</label>
                  <select
                    id="aen-entry-stage"
                    value={entryForm.stage}
                    onChange={(e) => setEntryForm((f) => ({ ...f, stage: e.target.value }))}
                  >
                    <option value="contract">Contract</option>
                    <option value="training">Training</option>
                    <option value="amendment">Contract Amendment</option>
                    <option value="transfer">Training Transfer</option>
                    <option value="examination">Examination & Assessment</option>
                    <option value="completion">Completion & Certification</option>
                  </select>
                </div>
                <div className="aen-field">
                  <label htmlFor="aen-entry-date">Date (YYYY-MM-DD)</label>
                  <input
                    id="aen-entry-date"
                    type="date"
                    required
                    value={entryForm.eventDate}
                    onChange={(e) => setEntryForm((f) => ({ ...f, eventDate: e.target.value }))}
                  />
                </div>
                <div className="aen-field">
                  <label htmlFor="aen-entry-ref">Masked Acknowledgement Ref (optional)</label>
                  <input
                    id="aen-entry-ref"
                    type="text"
                    value={entryForm.maskedRef}
                    placeholder="e.g. ACK-****-42"
                    onChange={(e) => setEntryForm((f) => ({ ...f, maskedRef: e.target.value }))}
                  />
                </div>
                <div className="aen-field aen-field--wide">
                  <label htmlFor="aen-entry-notes">Non-Sensitive Notes (optional)</label>
                  <textarea
                    id="aen-entry-notes"
                    rows={2}
                    value={entryForm.notes}
                    placeholder="Neutral date/status notes only — never paste bank/ID numbers."
                    onChange={(e) => setEntryForm((f) => ({ ...f, notes: e.target.value }))}
                  />
                </div>
                <div className="aen-field--wide">
                  {formErrors.length > 0 && (
                    <div className="aen-banner aen-banner--error" role="alert" data-testid="aen-form-errors">
                      <ul style={{ margin: 0, paddingLeft: '1.2rem' }}>
                        {formErrors.map((err) => (
                          <li key={err}>{err}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <div className="aen-btn-row">
                    <button type="submit" className="aen-btn">
                      {t.saveEntryButton}
                    </button>
                    <button
                      type="button"
                      className="aen-btn aen-btn--secondary"
                      onClick={handleExportJson}
                    >
                      {t.exportJsonButton}
                    </button>
                    <button
                      type="button"
                      className="aen-btn aen-btn--danger"
                      onClick={handleClearAll}
                    >
                      {t.clearLogButton}
                    </button>
                  </div>
                </div>
              </form>

              {prefs.acknowledgements.length === 0 ? (
                <p data-testid="aen-empty-log">{t.noEntriesYet}</p>
              ) : (
                <ul className="aen-checklist" aria-label="Saved acknowledgement entries">
                  {prefs.acknowledgements.map((entry) => (
                    <li key={entry.id} className="aen-checklist-item">
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
                        <div>
                          <span className="aen-badge aen-badge--current">{entry.stage}</span>{' '}
                          <strong>{entry.label}</strong>
                          <p style={{ margin: '0.25rem 0 0', fontSize: '0.9rem' }}>
                            Date: <strong>{entry.eventDate}</strong>
                            {entry.maskedRef ? ` · Ref: ${entry.maskedRef}` : ''}
                          </p>
                          {entry.notes && (
                            <p style={{ margin: '0.2rem 0 0', fontSize: '0.88rem' }}>{entry.notes}</p>
                          )}
                        </div>
                        <button
                          type="button"
                          className="aen-btn aen-btn--secondary"
                          aria-label={`Remove ${entry.label}`}
                          onClick={() => handleRemoveEntry(entry.id)}
                        >
                          Remove
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              {exportPreview && (
                <div className="aen-section" style={{ marginTop: '1rem' }}>
                  <h3>Sanitized JSON Export Preview</h3>
                  <textarea
                    aria-label="Sanitized JSON export"
                    readOnly
                    rows={8}
                    value={exportPreview}
                    style={{ width: '100%', fontFamily: 'monospace', fontSize: '0.82rem' }}
                  />
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </main>
  );
}
