import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import { CATALOG_METADATA, ILLUSTRATIVE_SAMPLE_ENTRIES } from './catalog.js';
import { DEFAULT_REFERENCE_DATE } from './schema.js';
import { buildRoutingPlan } from './engine.js';
import {
  clearRegisterState,
  loadRegisterState,
  saveRegisterState,
} from './storage.js';
import { SUPPORTED_LANGUAGES, UI_COPY } from './translations.js';
import {
  ActionRegisterPanel,
  DocumentsAndStagesPanel,
  EscalationAndGlossaryPanel,
  PathwayPanel,
  SourcesDirectoryPanel,
} from './RegisterPanels.jsx';
import './workspace.css';

const TAB_KEYS = ['pathway', 'documents', 'sources', 'register', 'escalation'];

export default function SocialAuditFollowUpRegister({
  initialTab = 'pathway',
  initialLanguage = 'en',
  initialLoadState = 'ready',
  simulateOffline = false,
  simulateLoadError = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const safeInitialTab = TAB_KEYS.includes(initialTab) ? initialTab : 'pathway';
  const [activeTab, setActiveTab] = useState(safeInitialTab);
  const [language, setLanguage] = useState(
    initialLanguage === 'hi' ? 'hi' : 'en',
  );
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

  const [stateCode, setStateCode] = useState('TN');
  const [localBodyType, setLocalBodyType] = useState('gram_panchayat');
  const [schemeId, setSchemeId] = useState('mgnrega_works');
  const [categoryId, setCategoryId] = useState('quality_or_incomplete_work');

  const [persisted, setPersisted] = useState(() => loadRegisterState());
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
      buildRoutingPlan({
        stateCode,
        localBodyType,
        schemeId,
        categoryId,
        referenceDate,
      }),
    [stateCode, localBodyType, schemeId, categoryId, referenceDate],
  );

  const persistNext = (nextState, announcement = '') => {
    const result = saveRegisterState(nextState);
    setPersisted(result.state);
    setStorageMode(result.mode);
    if (announcement) setLiveAnnouncement(announcement);
  };

  const handleToggleDoc = (docId) => {
    const current = new Set(persisted.checkedDocs);
    if (current.has(docId)) current.delete(docId);
    else current.add(docId);
    persistNext(
      { ...persisted, checkedDocs: Array.from(current) },
      'Document checklist updated locally.',
    );
  };

  const handleClearCheckedDocs = () => {
    persistNext(
      { ...persisted, checkedDocs: [] },
      'Document checklist cleared.',
    );
  };

  const handleAddEntry = (entry) => {
    persistNext(
      { ...persisted, entries: [entry, ...persisted.entries] },
      `Saved ${entry.maskedFindingRef} in local register.`,
    );
  };

  const handleUpdateEntry = (entryId, patch) => {
    const nextEntries = persisted.entries.map((item) =>
      item.id === entryId ? { ...item, ...patch, officiallyConfirmed: false } : item,
    );
    persistNext(
      { ...persisted, entries: nextEntries },
      'Updated register entry status locally.',
    );
  };

  const handleDeleteEntry = (entryId) => {
    const nextEntries = persisted.entries.filter((item) => item.id !== entryId);
    persistNext(
      { ...persisted, entries: nextEntries },
      'Removed entry from local register.',
    );
  };

  const handleLoadSamples = () => {
    const existingIds = new Set(persisted.entries.map((e) => e.id));
    const additions = ILLUSTRATIVE_SAMPLE_ENTRIES.filter((s) => !existingIds.has(s.id));
    if (additions.length === 0) {
      setLiveAnnouncement('Illustrative samples are already loaded.');
      return;
    }
    persistNext(
      { ...persisted, entries: [...persisted.entries, ...additions] },
      `Loaded ${additions.length} illustrative sample entries.`,
    );
  };

  const handleClearAll = () => {
    const emptyState = clearRegisterState();
    setPersisted(emptyState);
    setLiveAnnouncement('Cleared all local social audit register data.');
  };

  const handleResetFilters = () => {
    setStateCode('TN');
    setLocalBodyType('gram_panchayat');
    setSchemeId('mgnrega_works');
    setCategoryId('quality_or_incomplete_work');
    setLiveAnnouncement('Reset jurisdiction and scheme filters to defaults.');
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft')
      nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      const targetKey = TAB_KEYS[nextIndex];
      setActiveTab(targetKey);
      const node = tabRefs.current[targetKey];
      if (node && typeof node.focus === 'function') node.focus();
    }
  };

  const handleRetry = () => {
    setRetryCount((prev) => prev + 1);
    setLoadState('ready');
    setLiveAnnouncement('Catalog reloaded.');
  };

  return (
    <main
      className={`sa-workspace${compactPrint ? ' sa-workspace--compact' : ''}`}
      id="main-content"
    >
      <div className="sa-container">
        <a href="#sa-tab-content" className="sa-skip-link">
          Skip to social audit workflow content
        </a>

        <StandardPageHeader
          eyebrow={copy.eyebrow}
          badgeText={copy.badge}
          badgeType="warning"
          align="left"
          maxWidth="820px"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Social Audit Follow-Up Register' },
          ]}
          title={copy.title}
          subtitle={copy.subtitle}
        >
          <div className="sa-toolbar" role="group" aria-label="Display controls">
            <div className="sa-lang-switch" role="group" aria-label="Language">
              {SUPPORTED_LANGUAGES.map((lang) => (
                <button
                  key={lang.id}
                  type="button"
                  className={`sa-chip${language === lang.id ? ' sa-chip--active' : ''}`}
                  aria-pressed={language === lang.id}
                  onClick={() => setLanguage(lang.id)}
                >
                  {lang.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="sa-chip"
              aria-pressed={compactPrint}
              onClick={() => setCompactPrint((prev) => !prev)}
            >
              {compactPrint ? copy.exitCompactPrint : copy.compactPrint}
            </button>
            <span className="sa-meta-pill">
              Rule version: <code>{CATALOG_METADATA.ruleVersion}</code> ·{' '}
              {CATALOG_METADATA.totalStates} states · {CATALOG_METADATA.totalSources} sources
            </span>
          </div>
        </StandardPageHeader>

        <section className="sa-notice-grid" aria-label="Scope and safety disclaimers">
          <div className="sa-alert sa-alert--info" role="note">
            <strong>{copy.scopeHeading}</strong>
            <p>{copy.scopeBody}</p>
          </div>
          <div className="sa-alert sa-alert--danger" role="note">
            <strong>{copy.safetyHeading}</strong>
            <p>{copy.safetyBody}</p>
          </div>
        </section>

        {isOffline && (
          <div className="sa-alert sa-alert--warning" role="status" aria-live="polite">
            <strong>Offline mode:</strong> {copy.offlineBanner}
          </div>
        )}

        <div className="sa-visually-hidden" role="status" aria-live="polite">
          {liveAnnouncement}
        </div>

        <nav className="sa-tablist-wrap" aria-label="Workflow sections">
          <div role="tablist" className="sa-tablist" aria-label="Social audit workflow tabs">
            {TAB_KEYS.map((key, idx) => {
              const selected = activeTab === key;
              return (
                <button
                  key={key}
                  ref={(el) => {
                    tabRefs.current[key] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`sa-tab-${key}`}
                  aria-selected={selected}
                  aria-controls={`sa-panel-${key}`}
                  tabIndex={selected ? 0 : -1}
                  className={`sa-tab${selected ? ' sa-tab--active' : ''}`}
                  onClick={() => setActiveTab(key)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                >
                  {copy.tabs[key]}
                </button>
              );
            })}
          </div>
        </nav>

        <div id="sa-tab-content">
          {effectiveLoadState === 'loading' ? (
            <LoadingState
              title={copy.loadingTitle}
              message={copy.loadingMessage}
            />
          ) : effectiveLoadState === 'error' ? (
            <ErrorState
              title={copy.errorTitle}
              message={copy.errorMessage}
              errorCode="SA-CATALOG-LOAD"
              onRetry={handleRetry}
              retryCount={retryCount}
              maxRetries={3}
              fallbackContent={
                <p className="sa-muted-text" style={{ marginTop: '0.75rem' }}>
                  Offline fallback: Request physical social audit report and Gram Sabha minutes from your Gram Panchayat / Block Development Office or ULB Ward Office.
                </p>
              }
            />
          ) : (
            <section
              role="tabpanel"
              id={`sa-panel-${activeTab}`}
              aria-labelledby={`sa-tab-${activeTab}`}
              className="sa-tabpanel"
            >
              {activeTab === 'pathway' && (
                <PathwayPanel
                  routingPlan={routingPlan}
                  stateCode={stateCode}
                  onStateChange={setStateCode}
                  localBodyType={localBodyType}
                  onLocalBodyChange={setLocalBodyType}
                  schemeId={schemeId}
                  onSchemeChange={setSchemeId}
                  categoryId={categoryId}
                  onCategoryChange={setCategoryId}
                  onResetFilters={handleResetFilters}
                  onOpenChecklist={() => setActiveTab('documents')}
                  onOpenRegister={() => setActiveTab('register')}
                  isOffline={isOffline}
                />
              )}

              {activeTab === 'documents' && (
                <DocumentsAndStagesPanel
                  routingPlan={routingPlan}
                  checkedDocs={persisted.checkedDocs}
                  onToggleDoc={handleToggleDoc}
                  onClearCheckedDocs={handleClearCheckedDocs}
                />
              )}

              {activeTab === 'sources' && (
                <SourcesDirectoryPanel
                  isOffline={isOffline}
                  referenceDate={referenceDate}
                />
              )}

              {activeTab === 'register' && (
                <ActionRegisterPanel
                  entries={persisted.entries}
                  storageMode={storageMode}
                  defaultStateCode={stateCode}
                  defaultLocalBodyType={localBodyType}
                  defaultSchemeId={schemeId}
                  defaultCategoryId={categoryId}
                  onAddEntry={handleAddEntry}
                  onUpdateEntry={handleUpdateEntry}
                  onDeleteEntry={handleDeleteEntry}
                  onLoadSamples={handleLoadSamples}
                  onClearAll={handleClearAll}
                  referenceDate={referenceDate}
                />
              )}

              {activeTab === 'escalation' && (
                <EscalationAndGlossaryPanel
                  isOffline={isOffline}
                  referenceDate={referenceDate}
                />
              )}
            </section>
          )}
        </div>
      </div>
    </main>
  );
}
