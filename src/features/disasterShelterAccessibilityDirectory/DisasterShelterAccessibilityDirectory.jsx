import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import {
  ACCESSIBILITY_FEATURE_LABELS,
  ACCESSIBILITY_PRIORITIES,
  BODY_TYPES,
  ESSENTIAL_SERVICE_LABELS,
  HAZARD_CONTEXTS,
  OFFICIAL_SOURCES,
  SHELTER_DIRECTORY_DEMO,
  STATES_UT,
} from './catalog.js';
import {
  buildDocumentChecklist,
  buildExportSummary,
  computeDirectoryHealth,
  filterShelters,
  getEscalationLadder,
  getStagesWithProvenance,
  resolveAuthorityPathway,
} from './engine.js';
import { clearDraft, loadDraft, saveDraft } from './storage.js';
import { t } from './translations.js';
import {
  CorrectionReportPanel,
  DocumentPrepPanel,
  EscalationPanel,
  GlossaryPanel,
  ProvenanceMeta,
  SafeExternalLink,
  ShelterCard,
  SourcesPanel,
  StagesAndStatusPanel,
} from './DirectoryPanels.jsx';
import './workspace.css';

const TAB_ORDER = [
  'directory',
  'checklist',
  'stages',
  'escalation',
  'sources',
  'correction',
  'glossary',
];

function triggerDownload(content, filename, mimeType) {
  if (typeof document === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') {
    return;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function DisasterShelterAccessibilityDirectory({
  initialState = 'ready',
} = {}) {
  const [lang, setLang] = useState('en');
  const [activeTab, setActiveTab] = useState('directory');
  const [viewState, setViewState] = useState(initialState);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false,
  );

  // Saved draft state (loaded only if prior explicit opt-in consent exists)
  const initialDraft = useMemo(() => loadDraft(), []);
  const [stateId, setStateId] = useState(initialDraft?.stateId || 'all_india');
  const [bodyType, setBodyType] = useState(initialDraft?.bodyType || 'municipal_corp');
  const [hazardId, setHazardId] = useState(initialDraft?.hazardId || 'flood_cyclone');
  const [priorityId, setPriorityId] = useState(initialDraft?.priorityId || 'mobility_wheelchair');
  const [checkedIds, setCheckedIds] = useState(
    Array.isArray(initialDraft?.checkedIds) ? initialDraft.checkedIds : [],
  );
  const [enquiryNote, setEnquiryNote] = useState(initialDraft?.enquiryNote || '');
  const [consent, setConsent] = useState(Boolean(initialDraft?.consent));
  const [storageMessage, setStorageMessage] = useState('');

  // Directory filters
  const [filterAccessibility, setFilterAccessibility] = useState('all');
  const [filterService, setFilterService] = useState('all');
  const [filterFreshness, setFilterFreshness] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const tabRefs = useRef({});
  const labels = t(lang);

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

  useEffect(() => {
    if (!consent) return;
    const result = saveDraft(
      { stateId, bodyType, hazardId, priorityId, checkedIds, enquiryNote },
      { consent: true },
    );
    if (result.saved) {
      setStorageMessage(
        result.storage === 'localStorage'
          ? 'Draft saved locally in this browser with sensitive-data redaction.'
          : 'Browser storage unavailable; draft kept temporarily in memory only.',
      );
    }
  }, [consent, stateId, bodyType, hazardId, priorityId, checkedIds, enquiryNote]);

  const pathway = useMemo(
    () => resolveAuthorityPathway({ stateId, bodyType, hazardId, priorityId }),
    [stateId, bodyType, hazardId, priorityId],
  );

  const checklist = useMemo(() => buildDocumentChecklist(priorityId), [priorityId]);
  const stages = useMemo(() => getStagesWithProvenance(), []);
  const ladder = useMemo(() => getEscalationLadder(), []);
  const sourceHealth = useMemo(() => computeDirectoryHealth(OFFICIAL_SOURCES), []);
  const filteredShelters = useMemo(
    () =>
      filterShelters(SHELTER_DIRECTORY_DEMO, {
        stateId,
        bodyType: 'all',
        hazardId,
        accessibilityFeature: filterAccessibility,
        essentialService: filterService,
        freshnessState: filterFreshness,
        query: searchQuery,
      }),
    [stateId, hazardId, filterAccessibility, filterService, filterFreshness, searchQuery],
  );

  const handleToggleChecklist = (id) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleConsentChange = (nextConsent) => {
    setConsent(nextConsent);
    if (!nextConsent) {
      clearDraft();
      setStorageMessage('Consent withdrawn. Local saved draft cleared.');
    }
  };

  const handleClearDraft = () => {
    setConsent(false);
    setCheckedIds([]);
    setEnquiryNote('');
    clearDraft();
    setStorageMessage('Consent withdrawn and saved draft purged from this browser.');
  };

  const handleExportTxt = () => {
    const out = buildExportSummary({ pathway, checkedIds, enquiryNote });
    triggerDownload(out.text, 'disaster-shelter-prep-summary.txt', 'text/plain;charset=utf-8');
    setStorageMessage('Downloaded redacted plain-text summary locally (no data sent).');
  };

  const handleExportJson = () => {
    const out = buildExportSummary({ pathway, checkedIds, enquiryNote });
    triggerDownload(out.json, 'disaster-shelter-prep-summary.json', 'application/json;charset=utf-8');
    setStorageMessage('Downloaded redacted JSON summary locally (no data sent).');
  };

  const handleResetFilters = () => {
    setStateId('all_india');
    setFilterAccessibility('all');
    setFilterService('all');
    setFilterFreshness('all');
    setSearchQuery('');
  };

  const handleTabKeyDown = (event, idx) => {
    let nextIdx = null;
    if (event.key === 'ArrowRight') nextIdx = (idx + 1) % TAB_ORDER.length;
    if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + TAB_ORDER.length) % TAB_ORDER.length;
    if (event.key === 'Home') nextIdx = 0;
    if (event.key === 'End') nextIdx = TAB_ORDER.length - 1;
    if (nextIdx === null) return;
    event.preventDefault();
    const nextTab = TAB_ORDER[nextIdx];
    setActiveTab(nextTab);
    tabRefs.current[nextTab]?.focus();
  };

  return (
    <main className="dsad-page" id="main-content">
      <div className="dsad-container">
        <StandardPageHeader
          eyebrow={labels.eyebrow}
          badgeText={labels.badge}
          badgeType="warning"
          align="left"
          maxWidth="880px"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Disaster Shelter Directory' },
          ]}
          title={labels.title}
          subtitle={labels.subtitle}
        />

        <section className="dsad-callout dsad-callout--scope" aria-label="Scope and emergency disclaimer">
          <strong>{labels.scopeBannerTitle}:</strong> {labels.scopeBannerBody}
        </section>

        <div className="dsad-toolbar" role="region" aria-label="Display controls">
          <div className={`dsad-connectivity${isOnline ? '' : ' dsad-connectivity--offline'}`} role="status" aria-live="polite">
            {isOnline ? labels.onlineNotice : labels.offlineBanner}
          </div>
          <div className="dsad-toolbar__controls">
            <label htmlFor="dsad-lang" className="dsad-inline-label">
              {labels.langLabel}
              <select
                id="dsad-lang"
                className="dsad-select dsad-select--compact"
                value={lang}
                onChange={(e) => setLang(e.target.value)}
              >
                <option value="en">English</option>
                <option value="hi">हिन्दी</option>
              </select>
            </label>
            <label htmlFor="dsad-preview-state" className="dsad-inline-label">
              {labels.previewLabel}
              <select
                id="dsad-preview-state"
                className="dsad-select dsad-select--compact"
                value={viewState}
                onChange={(e) => setViewState(e.target.value)}
              >
                <option value="ready">Ready</option>
                <option value="loading">Loading</option>
                <option value="empty">Empty</option>
                <option value="error">Error</option>
              </select>
            </label>
          </div>
        </div>

        <nav
          className="dsad-tabs"
          role="tablist"
          aria-label="Disaster shelter workflow sections"
        >
          {TAB_ORDER.map((tabId, idx) => {
            const selected = activeTab === tabId;
            return (
              <button
                key={tabId}
                ref={(el) => {
                  tabRefs.current[tabId] = el;
                }}
                id={`dsad-tab-${tabId}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`dsad-panel-${tabId}`}
                tabIndex={selected ? 0 : -1}
                className={`dsad-tab${selected ? ' dsad-tab--active' : ''}`}
                onClick={() => setActiveTab(tabId)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
              >
                {labels.tabs[tabId]}
              </button>
            );
          })}
        </nav>

        {viewState === 'loading' && (
          <LoadingState
            title="Loading shelter directory guidance"
            message="Preparing jurisdiction rules, accessibility fields, and source freshness flags..."
          />
        )}

        {viewState === 'empty' && (
          <EmptyState
            title="No shelter records match your view"
            message="Broaden your state, hazard, accessibility, or data-status filters to inspect bundled illustrative records."
            provenanceNote="Directory records are bundled locally for offline navigation; no live shelter feed is queried."
            actionLabel="Return to ready view"
            onAction={() => {
              handleResetFilters();
              setViewState('ready');
            }}
          />
        )}

        {viewState === 'error' && (
          <ErrorState
            title="Unable to load live external updates"
            message="External shelter status feeds are unreachable or unavailable. Bundled reference guidance and checklists remain usable offline."
            errorCode="OFFLINE_OR_SOURCE_UNAVAILABLE"
            retryLabel="Restore bundled view"
            onRetry={() => setViewState('ready')}
          />
        )}

        {viewState === 'ready' && (
          <div
            id={`dsad-panel-${activeTab}`}
            role="tabpanel"
            aria-labelledby={`dsad-tab-${activeTab}`}
            className="dsad-tabpanel"
          >
            {activeTab === 'directory' && (
              <div className="dsad-stack">
                <section className="dsad-card" aria-labelledby="decision-heading">
                  <h2 id="decision-heading">{labels.decisionHeading}</h2>
                  <div className="dsad-filter-grid">
                    <div>
                      <label htmlFor="dsad-state" className="dsad-field-label">{labels.stateLabel}</label>
                      <select id="dsad-state" className="dsad-select" value={stateId} onChange={(e) => setStateId(e.target.value)}>
                        {STATES_UT.map((s) => (
                          <option key={s.id} value={s.id}>{s.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="dsad-body" className="dsad-field-label">{labels.bodyTypeLabel}</label>
                      <select id="dsad-body" className="dsad-select" value={bodyType} onChange={(e) => setBodyType(e.target.value)}>
                        {BODY_TYPES.map((b) => (
                          <option key={b.id} value={b.id}>{b.label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="dsad-hazard" className="dsad-field-label">{labels.hazardLabel}</label>
                      <select id="dsad-hazard" className="dsad-select" value={hazardId} onChange={(e) => setHazardId(e.target.value)}>
                        {HAZARD_CONTEXTS.map((h) => (
                          <option key={h.id} value={h.id}>{h.label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="dsad-priority" className="dsad-field-label">{labels.needLabel}</label>
                      <select id="dsad-priority" className="dsad-select" value={priorityId} onChange={(e) => setPriorityId(e.target.value)}>
                        {ACCESSIBILITY_PRIORITIES.map((p) => (
                          <option key={p.id} value={p.id}>{p.label}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <p className="dsad-note">
                    <strong>Priority guidance:</strong> {pathway.priority.guidance}
                  </p>
                  <p className="dsad-note">
                    <strong>Hazard check:</strong> {pathway.hazard.note}
                  </p>
                </section>

                <section className="dsad-card" aria-labelledby="authority-heading">
                  <h2 id="authority-heading">{labels.authorityHeading}</h2>
                  <p>
                    Primary starting tier:{' '}
                    <strong>
                      {pathway.primaryTierMeta.shortCode} {pathway.primaryTierMeta.label}
                    </strong>
                    {' — '}
                    {pathway.state.variationNote}
                  </p>
                  <div className="dsad-tier-grid">
                    {pathway.tiers.map((tier) => (
                      <article
                        key={tier.id}
                        className={`dsad-tier-card${tier.id === pathway.primaryTier ? ' dsad-tier-card--primary' : ''}`}
                      >
                        <div className="dsad-pill-row">
                          <span className="dsad-pill">{tier.shortCode}</span>
                          {tier.id === pathway.primaryTier && (
                            <span className="dsad-badge dsad-badge--ok">Primary</span>
                          )}
                        </div>
                        <h3>{tier.label}</h3>
                        <p><strong>Authority:</strong> {tier.authority}</p>
                        <p>{tier.responsibility}</p>
                        <p className="dsad-muted"><strong>Limit:</strong> {tier.limitation}</p>
                        <SafeExternalLink
                          href={tier.url}
                          label={labels.openOfficial}
                          isOnline={isOnline}
                        />
                      </article>
                    ))}
                  </div>

                  {pathway.uncertaintyFlags.length > 0 && (
                    <div className="dsad-callout dsad-callout--warn" role="note">
                      <strong>Verification &amp; Overlap Flags:</strong>
                      <ul>
                        {pathway.uncertaintyFlags.map((flag) => (
                          <li key={flag}>{flag}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <ProvenanceMeta record={pathway.provenance} isOnline={isOnline} />
                </section>

                <div className="dsad-callout dsad-callout--demo" role="note">
                  <strong>Demo Notice:</strong> {labels.demoWarning}
                </div>

                <section className="dsad-card" aria-labelledby="filter-heading">
                  <div className="dsad-section-head">
                    <h2 id="filter-heading">{labels.filterHeading}</h2>
                    <button type="button" className="dsad-btn" onClick={handleResetFilters}>
                      {labels.clearFilters}
                    </button>
                  </div>
                  <div className="dsad-filter-grid">
                    <div>
                      <label htmlFor="dsad-f-access" className="dsad-field-label">{labels.filterAccessibility}</label>
                      <select
                        id="dsad-f-access"
                        className="dsad-select"
                        value={filterAccessibility}
                        onChange={(e) => setFilterAccessibility(e.target.value)}
                      >
                        <option value="all">Any accessibility feature</option>
                        {Object.entries(ACCESSIBILITY_FEATURE_LABELS).map(([k, v]) => (
                          <option key={k} value={k}>{v}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="dsad-f-service" className="dsad-field-label">{labels.filterService}</label>
                      <select
                        id="dsad-f-service"
                        className="dsad-select"
                        value={filterService}
                        onChange={(e) => setFilterService(e.target.value)}
                      >
                        <option value="all">Any essential service</option>
                        {Object.entries(ESSENTIAL_SERVICE_LABELS).map(([k, v]) => (
                          <option key={k} value={k}>{v}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="dsad-f-freshness" className="dsad-field-label">{labels.filterFreshness}</label>
                      <select
                        id="dsad-f-freshness"
                        className="dsad-select"
                        value={filterFreshness}
                        onChange={(e) => setFilterFreshness(e.target.value)}
                      >
                        <option value="all">All data statuses</option>
                        <option value="verified">Verified</option>
                        <option value="outdated">Outdated (&gt;180 days)</option>
                        <option value="conflicting">Conflicting</option>
                        <option value="unavailable">Unavailable</option>
                        <option value="incomplete">Incomplete</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="dsad-f-search" className="dsad-field-label">{labels.searchLabel}</label>
                      <input
                        id="dsad-f-search"
                        type="search"
                        className="dsad-input"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="e.g., cyclone, ramp, Ernakulam"
                      />
                    </div>
                  </div>
                </section>

                <p className="dsad-muted" role="status" aria-live="polite">
                  Showing {filteredShelters.length} of {SHELTER_DIRECTORY_DEMO.length} illustrative demo shelter records.
                </p>

                {filteredShelters.length === 0 ? (
                  <EmptyState
                    title="No matching illustrative shelter records"
                    message="Try resetting the state, hazard, accessibility, or status filters."
                    actionLabel="Reset filters"
                    onAction={handleResetFilters}
                    compact
                  />
                ) : (
                  <div className="dsad-stack">
                    {filteredShelters.map((shelter) => (
                      <ShelterCard key={shelter.id} shelter={shelter} isOnline={isOnline} />
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'checklist' && (
              <DocumentPrepPanel
                checklist={checklist}
                checkedIds={checkedIds}
                onToggleItem={handleToggleChecklist}
                enquiryNote={enquiryNote}
                onNoteChange={setEnquiryNote}
                consent={consent}
                onConsentChange={handleConsentChange}
                storageMessage={storageMessage}
                onClearDraft={handleClearDraft}
                onExportTxt={handleExportTxt}
                onExportJson={handleExportJson}
                onPrint={() => typeof window !== 'undefined' && window.print?.()}
                labels={labels}
              />
            )}

            {activeTab === 'stages' && (
              <StagesAndStatusPanel stages={stages} isOnline={isOnline} />
            )}

            {activeTab === 'escalation' && (
              <EscalationPanel ladder={ladder} isOnline={isOnline} />
            )}

            {activeTab === 'sources' && (
              <SourcesPanel
                sources={OFFICIAL_SOURCES}
                health={sourceHealth}
                isOnline={isOnline}
              />
            )}

            {activeTab === 'correction' && <CorrectionReportPanel />}

            {activeTab === 'glossary' && <GlossaryPanel />}
          </div>
        )}
      </div>
    </main>
  );
}
