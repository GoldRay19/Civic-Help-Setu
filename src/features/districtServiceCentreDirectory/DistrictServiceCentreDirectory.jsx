import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import { CATALOG_METADATA } from './catalog.js';
import { DEFAULT_REFERENCE_DATE } from './schema.js';
import { buildRoutingWorkflow } from './engine.js';
import {
  clearDirectoryState,
  loadDirectoryState,
  saveDirectoryState,
} from './storage.js';
import { SUPPORTED_LANGUAGES, UI_COPY } from './translations.js';
import {
  CorrectionAndGrievancePanel,
  DirectoryExplorerPanel,
  FeedbackRegisterPanel,
  ServiceWorkflowPanel,
  SourcesAndProvenancePanel,
} from './DirectoryPanels.jsx';
import './workspace.css';

const TAB_KEYS = ['directory', 'workflow', 'sources', 'feedback', 'correction'];

export default function DistrictServiceCentreDirectory({
  initialTab = 'directory',
  initialLanguage = 'en',
  initialLoadState = 'ready',
  simulateOffline = false,
  simulateLoadError = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const safeInitialTab = TAB_KEYS.includes(initialTab) ? initialTab : 'directory';
  const [activeTab, setActiveTab] = useState(safeInitialTab);
  const [language, setLanguage] = useState(initialLanguage === 'hi' ? 'hi' : 'en');
  const [compactPrint, setCompactPrint] = useState(false);

  const [loadState, setLoadState] = useState(initialLoadState);
  const [retryCount, setRetryCount] = useState(0);
  const effectiveLoadState =
    simulateLoadError && retryCount === 0 ? 'error' : loadState;

  const [browserOffline, setBrowserOffline] = useState(() => {
    if (simulateOffline) return true;
    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
      return !navigator.onLine;
    }
    return false;
  });

  const [stateCode, setStateCode] = useState('ALL');
  const [serviceId, setServiceId] = useState('ALL');
  const [selectedCentreId, setSelectedCentreId] = useState('');

  const [persisted, setPersisted] = useState(() => loadDirectoryState());
  const [storageMode, setStorageMode] = useState(() =>
    typeof window !== 'undefined' && window.localStorage ? 'localStorage' : 'memory',
  );
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  const tabRefs = useRef({});
  const isOffline = simulateOffline || browserOffline;
  const copy = UI_COPY[language] || UI_COPY.en;

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => setBrowserOffline(false);
    const handleOffline = () => setBrowserOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const routingPlan = useMemo(
    () =>
      buildRoutingWorkflow({
        stateCode: stateCode === 'ALL' ? 'KA' : stateCode,
        serviceId: serviceId === 'ALL' ? 'revenue_certificates' : serviceId,
        centreId: selectedCentreId,
        referenceDate,
      }),
    [stateCode, serviceId, selectedCentreId, referenceDate],
  );

  const persistNext = (nextState, announcement = '') => {
    const result = saveDirectoryState(nextState);
    setPersisted(result.state);
    setStorageMode(result.mode);
    if (announcement) setLiveAnnouncement(announcement);
  };

  const handleToggleDoc = (docId) => {
    const nextDocs = new Set(persisted.checkedDocs);
    if (nextDocs.has(docId)) nextDocs.delete(docId);
    else nextDocs.add(docId);
    persistNext(
      { ...persisted, checkedDocs: Array.from(nextDocs) },
      'Document checklist updated locally.',
    );
  };

  const handleClearCheckedDocs = () => {
    persistNext({ ...persisted, checkedDocs: [] }, 'Document checklist cleared.');
  };

  const handleAddEntry = (entry) => {
    persistNext(
      { ...persisted, entries: [entry, ...persisted.entries] },
      `Saved ${entry.maskedReference} in local feedback log.`,
    );
  };

  const handleDeleteEntry = (entryId) => {
    persistNext(
      {
        ...persisted,
        entries: persisted.entries.filter((item) => item.id !== entryId),
      },
      'Removed entry from local feedback log.',
    );
  };

  const handleClearEntries = () => {
    const cleared = clearDirectoryState();
    setPersisted(cleared);
    setLiveAnnouncement('Cleared all local entries and checklist progress.');
  };

  const handleLoadSamples = (samples) => {
    const existingIds = new Set(persisted.entries.map((item) => item.id));
    const toAdd = samples.filter((s) => !existingIds.has(s.id));
    if (toAdd.length === 0) {
      setLiveAnnouncement('Illustrative examples are already loaded.');
      return;
    }
    persistNext(
      { ...persisted, entries: [...toAdd, ...persisted.entries] },
      `Loaded ${toAdd.length} clearly labeled illustrative example entries.`,
    );
  };

  const handleOpenRouting = (centre) => {
    setStateCode(centre.stateCode);
    setSelectedCentreId(centre.id);
    if (centre.supportedServiceIds?.length > 0 && serviceId === 'ALL') {
      setServiceId(centre.supportedServiceIds[0]);
    }
    setActiveTab('workflow');
    setLiveAnnouncement(`Opened service routing guide for ${centre.name}.`);
  };

  const handleRetry = () => {
    setRetryCount((prev) => prev + 1);
    setLoadState('ready');
    setLiveAnnouncement('Retried loading service centre directory.');
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    const nextKey = TAB_KEYS[nextIndex];
    setActiveTab(nextKey);
    tabRefs.current[nextKey]?.focus();
  };

  return (
    <div className={`dsc-workspace${compactPrint ? ' dsc-compact' : ''}`}>
      <a href="#dsc-main-workspace" className="dsc-skip-link">
        {copy.skipLink}
      </a>

      <div className="dsc-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          badgeText={copy.badge}
          badgeType="neutral"
          title={copy.title}
          subtitle={copy.subtitle}
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'District Service Centre Directory' },
          ]}
        >
          <div className="dsc-toolbar">
            <div className="dsc-lang-switch" role="group" aria-label="Language selector">
              {SUPPORTED_LANGUAGES.map((lang) => (
                <button
                  key={lang.id}
                  type="button"
                  className={`dsc-chip${language === lang.id ? ' dsc-chip--active' : ''}`}
                  aria-pressed={language === lang.id}
                  onClick={() => {
                    setLanguage(lang.id);
                    setLiveAnnouncement(`Language switched to ${lang.label}.`);
                  }}
                >
                  {lang.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              className={`dsc-chip${compactPrint ? ' dsc-chip--active' : ''}`}
              aria-pressed={compactPrint}
              onClick={() => setCompactPrint((prev) => !prev)}
            >
              {compactPrint ? copy.printStandard : copy.printCompact}
            </button>

            <span className="dsc-pill dsc-pill--neutral">
              Catalog {CATALOG_METADATA.ruleVersion}
            </span>
            <span className="dsc-pill dsc-pill--neutral">{copy.localOnlyBadge}</span>
          </div>
        </StandardPageHeader>

        <section className="dsc-banner dsc-banner--safeguard" role="note" aria-label="Independent platform disclaimer">
          <strong>{copy.disclaimerTitle}</strong>
          <span>{copy.disclaimerBody}</span>
        </section>

        {isOffline && (
          <section className="dsc-banner dsc-banner--offline" role="status" aria-live="polite">
            <strong>Offline mode</strong>
            <span>{copy.offlineNotice}</span>
          </section>
        )}

        <div className="dsc-visually-hidden" role="status" aria-live="polite">
          {liveAnnouncement}
        </div>

        <main id="dsc-main-workspace">
          {effectiveLoadState === 'loading' ? (
            <LoadingState title={copy.loadingTitle} message={copy.loadingMessage} />
          ) : effectiveLoadState === 'error' ? (
            <ErrorState
              title={copy.errorTitle}
              message={copy.errorMessage}
              onRetry={handleRetry}
              retryLabel={copy.retryLabel}
              retryCount={retryCount}
            />
          ) : (
            <>
              <div className="dsc-tablist" role="tablist" aria-label="Directory workspace sections">
                {TAB_KEYS.map((key, idx) => {
                  const isActive = activeTab === key;
                  return (
                    <button
                      key={key}
                      id={`dsc-tab-${key}`}
                      ref={(el) => {
                        tabRefs.current[key] = el;
                      }}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-controls={`dsc-panel-${key}`}
                      tabIndex={isActive ? 0 : -1}
                      className={`dsc-tab${isActive ? ' dsc-tab--active' : ''}`}
                      onClick={() => setActiveTab(key)}
                      onKeyDown={(e) => handleTabKeyDown(e, idx)}
                    >
                      {copy.tabs[key]}
                    </button>
                  );
                })}
              </div>

              <div
                id={`dsc-panel-${activeTab}`}
                role="tabpanel"
                aria-labelledby={`dsc-tab-${activeTab}`}
              >
                {activeTab === 'directory' && (
                  <DirectoryExplorerPanel
                    stateCode={stateCode}
                    onStateCodeChange={setStateCode}
                    serviceId={serviceId}
                    onServiceIdChange={setServiceId}
                    onOpenRouting={handleOpenRouting}
                    referenceDate={referenceDate}
                    copy={copy}
                  />
                )}
                {activeTab === 'workflow' && (
                  <ServiceWorkflowPanel
                    routingPlan={routingPlan}
                    stateCode={stateCode}
                    onStateCodeChange={setStateCode}
                    serviceId={serviceId}
                    onServiceIdChange={setServiceId}
                    checkedDocs={persisted.checkedDocs}
                    onToggleDoc={handleToggleDoc}
                    onClearCheckedDocs={handleClearCheckedDocs}
                  />
                )}
                {activeTab === 'sources' && (
                  <SourcesAndProvenancePanel referenceDate={referenceDate} />
                )}
                {activeTab === 'feedback' && (
                  <FeedbackRegisterPanel
                    entries={persisted.entries}
                    storageMode={storageMode}
                    onAddEntry={handleAddEntry}
                    onDeleteEntry={handleDeleteEntry}
                    onClearEntries={handleClearEntries}
                    onLoadSamples={handleLoadSamples}
                    referenceDate={referenceDate}
                  />
                )}
                {activeTab === 'correction' && <CorrectionAndGrievancePanel />}
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
