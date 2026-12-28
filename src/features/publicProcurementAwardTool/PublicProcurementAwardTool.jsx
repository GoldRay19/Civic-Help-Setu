import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  AuthorityPathwayPanel,
  EscalationGlossaryPanel,
  LocalNotebookPanel,
  SourcesDirectoryPanel,
  StagesChecklistPanel,
} from './AwardToolPanels.jsx';
import { ILLUSTRATIVE_SAMPLES } from './catalog.js';
import { buildJurisdictionPlan } from './engine.js';
import { clearLocalState, loadLocalState, saveLocalState } from './storage.js';
import { COPY } from './translations.js';
import './workspace.css';

const TAB_IDS = ['pathway', 'stages', 'sources', 'notebook', 'escalation'];

function readInitialOnline() {
  if (typeof navigator === 'undefined') return true;
  return navigator.onLine !== false;
}

export default function PublicProcurementAwardTool({
  initialTab = 'pathway',
  initialStatus = 'ready',
  referenceDate,
}) {
  const [language, setLanguage] = useState('en');
  const [activeTab, setActiveTab] = useState(
    TAB_IDS.includes(initialTab) ? initialTab : 'pathway',
  );
  const [compactMode, setCompactMode] = useState(false);
  const [simulateOffline, setSimulateOffline] = useState(false);
  const [browserOnline, setBrowserOnline] = useState(readInitialOnline);
  const [viewStatus, setViewStatus] = useState(initialStatus);
  const [retryCount, setRetryCount] = useState(0);

  const [inputs, setInputs] = useState({
    tier: 'local_body',
    stateCode: 'mh',
    localBodyType: 'municipal_corp',
    category: 'works',
    valueBand: 'small_5l_to_50l',
    queryGoal: 'verify_award_details',
    dataCondition: 'available_consistent',
  });

  const [localState, setLocalState] = useState(() => {
    const loaded = loadLocalState();
    return {
      entries: loaded.state.entries,
      correctionDrafts: loaded.state.correctionDrafts,
      checklistState: loaded.state.checklistState,
      recoveredFromCorruption: loaded.recoveredFromCorruption,
      usingMemoryFallback: loaded.usingMemoryFallback,
    };
  });

  const tabRefs = useRef([]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => setBrowserOnline(true);
    const handleOffline = () => setBrowserOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const isOffline = simulateOffline || !browserOnline;
  const copy = COPY[language] || COPY.en;

  const plan = useMemo(
    () => buildJurisdictionPlan(inputs, referenceDate),
    [inputs, referenceDate],
  );

  function persist(nextEntries, nextDrafts, nextChecklist) {
    const saved = saveLocalState({
      entries: nextEntries,
      correctionDrafts: nextDrafts,
      checklistState: nextChecklist,
    });
    setLocalState((prev) => ({
      ...prev,
      entries: saved.state.entries,
      correctionDrafts: saved.state.correctionDrafts,
      checklistState: saved.state.checklistState,
      usingMemoryFallback: saved.usingMemoryFallback,
    }));
  }

  function handleUpdateInputs(patch) {
    setInputs((prev) => ({ ...prev, ...patch }));
  }

  function handleToggleChecklist(id) {
    const nextChecklist = {
      ...localState.checklistState,
      [id]: !localState.checklistState[id],
    };
    persist(localState.entries, localState.correctionDrafts, nextChecklist);
  }

  function handleAddEntry(entry) {
    persist([entry, ...localState.entries], localState.correctionDrafts, localState.checklistState);
  }

  function handleDeleteEntry(entryId) {
    persist(
      localState.entries.filter((e) => e.id !== entryId),
      localState.correctionDrafts,
      localState.checklistState,
    );
  }

  function handleLoadSamples() {
    const existingIds = new Set(localState.entries.map((e) => e.id));
    const missingSamples = ILLUSTRATIVE_SAMPLES.filter((s) => !existingIds.has(s.id));
    if (missingSamples.length === 0) return;
    persist(
      [...missingSamples, ...localState.entries],
      localState.correctionDrafts,
      localState.checklistState,
    );
  }

  function handleAddCorrectionDraft(draft) {
    persist(localState.entries, [draft, ...localState.correctionDrafts], localState.checklistState);
  }

  function handleClearAll() {
    clearLocalState();
    setLocalState({
      entries: [],
      correctionDrafts: [],
      checklistState: {},
      recoveredFromCorruption: false,
      usingMemoryFallback: false,
    });
  }

  function handleRetry() {
    setRetryCount((prev) => prev + 1);
    setViewStatus('ready');
  }

  function handleTabKeyDown(event, index) {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_IDS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_IDS.length) % TAB_IDS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_IDS.length - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      setActiveTab(TAB_IDS[nextIndex]);
      tabRefs.current[nextIndex]?.focus();
    }
  }

  function handlePrint() {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  }

  return (
    <div className={`ppat-workspace${compactMode ? ' ppat-compact' : ''}`}>
      <a href="#ppat-main-panel" className="ppat-skip-link">
        {copy.skipLink}
      </a>

      <StandardPageHeader
        eyebrow={copy.eyebrow}
        badgeText={copy.badge}
        badgeType="accent"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Contract Award Transparency Tool' },
        ]}
        title={copy.title}
        subtitle={copy.subtitle}
      >
        <div className="ppat-header-controls ppat-no-print">
          <label className="ppat-inline-control" htmlFor="ppat-lang-select">
            {copy.languageLabel}
            <select
              id="ppat-lang-select"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
            >
              <option value="en">English</option>
              <option value="hi">हिन्दी (Hindi)</option>
            </select>
          </label>
          <label className="ppat-inline-control" htmlFor="ppat-compact-toggle">
            <input
              id="ppat-compact-toggle"
              type="checkbox"
              checked={compactMode}
              onChange={(e) => setCompactMode(e.target.checked)}
            />
            {copy.compactLabel}
          </label>
          <label className="ppat-inline-control" htmlFor="ppat-offline-toggle">
            <input
              id="ppat-offline-toggle"
              type="checkbox"
              checked={simulateOffline}
              onChange={(e) => setSimulateOffline(e.target.checked)}
            />
            {copy.offlineSimLabel}
          </label>
        </div>
      </StandardPageHeader>

      <aside className="ppat-banner ppat-banner--scope" role="note" aria-label={copy.scopeHeading}>
        <strong>{copy.scopeHeading}</strong>
        <p>{copy.scopeBody}</p>
      </aside>

      {isOffline && (
        <div className="ppat-banner ppat-banner--offline" role="status" aria-live="polite">
          <strong>Offline mode active</strong>
          <p>{copy.offlineNotice}</p>
        </div>
      )}

      {localState.recoveredFromCorruption && (
        <div className="ppat-banner ppat-banner--offline" role="status" aria-live="polite">
          <strong>Local storage reset safely</strong>
          <p>
            A previously stored browser payload could not be parsed cleanly and was replaced with an empty local notebook. Official source references remain unaffected.
          </p>
        </div>
      )}

      {localState.usingMemoryFallback && (
        <div className="ppat-banner ppat-banner--scope" role="status" aria-live="polite">
          <strong>Temporary in-memory session</strong>
          <p>
            Browser localStorage is unavailable in this environment. Entries remain available only until you reload or close this tab.
          </p>
        </div>
      )}

      <nav
        className="ppat-tablist ppat-no-print"
        role="tablist"
        aria-label="Contract award transparency workflow sections"
      >
        {TAB_IDS.map((tabId, index) => {
          const isSelected = activeTab === tabId;
          return (
            <button
              key={tabId}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              id={`ppat-tab-${tabId}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={`ppat-panel-${tabId}`}
              tabIndex={isSelected ? 0 : -1}
              className="ppat-tab"
              onClick={() => setActiveTab(tabId)}
              onKeyDown={(event) => handleTabKeyDown(event, index)}
            >
              {copy.tabs[tabId]}
            </button>
          );
        })}
      </nav>

      <main id="ppat-main-panel" tabIndex={-1}>
        <section
          id={`ppat-panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`ppat-tab-${activeTab}`}
        >
        {viewStatus === 'loading' && (
          <LoadingState
            title="Loading procurement guidance"
            message="Preparing jurisdiction rules, source freshness indicators, and offline checklists..."
          />
        )}

        {viewStatus === 'error' && (
          <ErrorState
            title="Unable to display procurement workspace"
            message="The workspace encountered a temporary state error. Retry to restore cached guidance and local drafts."
            errorCode="PPAT_VIEW_ERROR"
            onRetry={handleRetry}
            retryCount={retryCount}
            fallbackContent={
              <p className="ppat-muted" style={{ marginTop: '0.5rem' }}>
                Offline fallback: visit the procuring office Tender Notice Board, CPPP (eprocure.gov.in), or submit a written RTI Section 6(1) query to the concerned PIO.
              </p>
            }
          />
        )}

        {viewStatus === 'ready' && (
          <>
            {activeTab === 'pathway' && (
              <AuthorityPathwayPanel
                inputs={inputs}
                onChange={handleUpdateInputs}
                plan={plan}
                isOffline={isOffline}
              />
            )}

            {activeTab === 'stages' && (
              <StagesChecklistPanel
                plan={plan}
                checklistState={localState.checklistState}
                onToggleChecklist={handleToggleChecklist}
                onPrint={handlePrint}
              />
            )}

            {activeTab === 'sources' && (
              <SourcesDirectoryPanel
                isOffline={isOffline}
                referenceDate={referenceDate}
              />
            )}

            {activeTab === 'notebook' && (
              <LocalNotebookPanel
                inputs={inputs}
                plan={plan}
                entries={localState.entries}
                correctionDrafts={localState.correctionDrafts}
                onAddEntry={handleAddEntry}
                onDeleteEntry={handleDeleteEntry}
                onLoadSamples={handleLoadSamples}
                onAddCorrectionDraft={handleAddCorrectionDraft}
                onClearAll={handleClearAll}
                buttons={copy.buttons}
              />
            )}

            {activeTab === 'escalation' && (
              <EscalationGlossaryPanel plan={plan} />
            )}
          </>
        )}
        </section>
      </main>
    </div>
  );
}
