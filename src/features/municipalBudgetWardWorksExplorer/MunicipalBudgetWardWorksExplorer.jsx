import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import { BUDGET_HEADS, CATALOG_METADATA, ILLUSTRATIVE_SAMPLE_ENTRIES } from './catalog.js';
import { buildRoutingPlan } from './engine.js';
import { DEFAULT_REFERENCE_DATE } from './schema.js';
import { clearExplorerState, loadExplorerState, saveExplorerState } from './storage.js';
import { SUPPORTED_LANGUAGES, UI_COPY } from './translations.js';
import {
  DocumentsAndStagesPanel,
  EscalationAndGlossaryPanel,
  PathwayPanel,
  SourcesDirectoryPanel,
  TrackingRegisterPanel,
} from './ExplorerPanels.jsx';
import './workspace.css';

const TAB_KEYS = ['pathway', 'documents', 'sources', 'tracker', 'escalation'];

export default function MunicipalBudgetWardWorksExplorer({
  initialTab = 'pathway',
  initialLanguage = 'en',
  initialLoadState = 'ready',
  simulateOffline = false,
  simulateLoadError = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const safeInitialTab = TAB_KEYS.includes(initialTab) ? initialTab : 'pathway';
  const [activeTab, setActiveTab] = useState(safeInitialTab);
  const [language, setLanguage] = useState(initialLanguage === 'hi' ? 'hi' : 'en');
  const [compactPrint, setCompactPrint] = useState(false);

  const [loadState, setLoadState] = useState(initialLoadState);
  const [retryCount, setRetryCount] = useState(0);
  const effectiveLoadState = simulateLoadError && retryCount === 0 ? 'error' : loadState;

  const [browserOffline, setBrowserOffline] = useState(() => {
    if (simulateOffline) return true;
    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
      return !navigator.onLine;
    }
    return false;
  });

  const [stateCode, setStateCode] = useState('MH');
  const [localBodyType, setLocalBodyType] = useState('municipal_corporation');
  const [budgetHeadId, setBudgetHeadId] = useState('capex_capital');
  const [categoryId, setCategoryId] = useState('roads_footpaths');

  const [persisted, setPersisted] = useState(() => loadExplorerState());
  const [storageMode, setStorageMode] = useState(() => {
    try {
      return typeof window !== 'undefined' && window.localStorage ? 'localStorage' : 'memory';
    } catch {
      return 'memory';
    }
  });

  const tabRefs = useRef({});
  const copy = UI_COPY[language] || UI_COPY.en;

  useEffect(() => {
    if (simulateOffline || typeof window === 'undefined') return undefined;
    const handleOnline = () => setBrowserOffline(false);
    const handleOffline = () => setBrowserOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [simulateOffline]);

  const routingPlan = useMemo(
    () => buildRoutingPlan({ stateCode, localBodyType, budgetHeadId, categoryId, referenceDate }),
    [stateCode, localBodyType, budgetHeadId, categoryId, referenceDate],
  );

  const activeBudgetHead = useMemo(
    () => BUDGET_HEADS.find((h) => h.id === budgetHeadId) || BUDGET_HEADS[0],
    [budgetHeadId],
  );

  const persistUpdate = (updater) => {
    setPersisted((prev) => {
      const next = updater(prev);
      const saved = saveExplorerState(next);
      setStorageMode(saved.mode);
      return next;
    });
  };

  const handleTabKeyDown = (event, currentIndex) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      const targetKey = TAB_KEYS[nextIndex];
      setActiveTab(targetKey);
      const el = tabRefs.current[targetKey];
      if (el && typeof el.focus === 'function') {
        el.focus();
      }
    }
  };

  const handleRetry = () => {
    setRetryCount((count) => count + 1);
    setLoadState('ready');
  };

  const handleToggleDoc = (docId) => {
    persistUpdate((prev) => ({
      ...prev,
      checkedDocs: {
        ...prev.checkedDocs,
        [docId]: !prev.checkedDocs[docId],
      },
    }));
  };

  const handleAddEntry = (entry) => {
    persistUpdate((prev) => ({
      ...prev,
      entries: [entry, ...prev.entries],
    }));
  };

  const handleRemoveEntry = (entryId) => {
    persistUpdate((prev) => ({
      ...prev,
      entries: prev.entries.filter((item) => item.id !== entryId),
    }));
  };

  const handleToggleSamples = (checked) => {
    persistUpdate((prev) => ({
      ...prev,
      showSamples: checked,
    }));
  };

  const handleClearAll = () => {
    const clean = clearExplorerState();
    setPersisted(clean);
  };

  return (
    <main className={`mbw-workspace${compactPrint ? ' mbw-workspace--compact' : ''}`}>
      <StandardPageHeader
        eyebrow={copy.eyebrow}
        badgeText={copy.badge}
        badgeType="accent"
        align="left"
        maxWidth="900px"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: copy.title },
        ]}
        title={copy.title}
        subtitle={copy.subtitle}
      >
        <div className="mbw-header-controls">
          <div className="mbw-inline-select">
            <label htmlFor="mbw-lang-select">Language</label>
            <select
              id="mbw-lang-select"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>{lang.label}</option>
              ))}
            </select>
          </div>
          <button
            type="button"
            className="mbw-btn mbw-btn--secondary"
            onClick={() => setCompactPrint((prev) => !prev)}
            aria-pressed={compactPrint}
          >
            {compactPrint ? copy.compactOff : copy.compactOn}
          </button>
        </div>
      </StandardPageHeader>

      <section className="mbw-banner mbw-banner--scope" role="note" aria-label="Scope disclaimer">
        <strong>{CATALOG_METADATA.disclaimerTitle}</strong>
        <p>{CATALOG_METADATA.disclaimerBody}</p>
        <p className="mbw-meta-line">
          Rule version: <code>{CATALOG_METADATA.ruleVersion}</code> · Reference date:{' '}
          <code>{referenceDate}</code> · Maintenance cadence: every {CATALOG_METADATA.reviewCadenceDays} days
        </p>
      </section>

      <section className="mbw-banner mbw-banner--safety" role="note" aria-label="Public safety warning">
        <strong>{CATALOG_METADATA.safetyWarningTitle}</strong>
        <p>{CATALOG_METADATA.safetyWarningBody}</p>
      </section>

      {browserOffline && (
        <section className="mbw-banner mbw-banner--offline" role="status" aria-live="polite">
          <strong>Offline Mode:</strong> {copy.offlineNotice}
        </section>
      )}

      {effectiveLoadState === 'loading' && (
        <LoadingState
          title="Loading Municipal Budget & Ward Works Explorer"
          message="Preparing jurisdiction profiles and freshness checks..."
        />
      )}

      {effectiveLoadState === 'error' && (
        <ErrorState
          title="Unable to initialize explorer"
          message="A temporary local error prevented loading the workspace state."
          errorCode="MBW_INIT_ERR"
          onRetry={handleRetry}
          retryLabel={copy.retryLabel}
          retryCount={retryCount}
        />
      )}

      {effectiveLoadState === 'ready' && (
        <>
          <div role="tablist" aria-label="Explorer sections" className="mbw-tablist">
            {copy.tabs.map((tab, idx) => {
              const selected = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  ref={(el) => { tabRefs.current[tab.key] = el; }}
                  id={`mbw-tab-${tab.key}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={`mbw-panel-${tab.key}`}
                  tabIndex={selected ? 0 : -1}
                  className={`mbw-tab${selected ? ' mbw-tab--active' : ''}`}
                  onClick={() => setActiveTab(tab.key)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div
            id={`mbw-panel-${activeTab}`}
            role="tabpanel"
            aria-labelledby={`mbw-tab-${activeTab}`}
            className="mbw-tabpanel"
          >
            {activeTab === 'pathway' && (
              <PathwayPanel
                stateCode={stateCode}
                localBodyType={localBodyType}
                budgetHeadId={budgetHeadId}
                categoryId={categoryId}
                onChangeState={setStateCode}
                onChangeBodyType={setLocalBodyType}
                onChangeBudgetHead={setBudgetHeadId}
                onChangeCategory={setCategoryId}
                routingPlan={routingPlan}
              />
            )}

            {activeTab === 'documents' && (
              <DocumentsAndStagesPanel
                categoryId={categoryId}
                budgetHead={activeBudgetHead}
                checkedDocs={persisted.checkedDocs}
                onToggleDoc={handleToggleDoc}
              />
            )}

            {activeTab === 'sources' && (
              <SourcesDirectoryPanel referenceDate={referenceDate} />
            )}

            {activeTab === 'tracker' && (
              <TrackingRegisterPanel
                entries={persisted.entries}
                sampleEntries={ILLUSTRATIVE_SAMPLE_ENTRIES}
                showSamples={persisted.showSamples}
                onToggleSamples={handleToggleSamples}
                onAddEntry={handleAddEntry}
                onRemoveEntry={handleRemoveEntry}
                onClearAll={handleClearAll}
                storageMode={storageMode}
                referenceDate={referenceDate}
                copy={copy}
              />
            )}

            {activeTab === 'escalation' && <EscalationAndGlossaryPanel />}
          </div>
        </>
      )}
    </main>
  );
}
