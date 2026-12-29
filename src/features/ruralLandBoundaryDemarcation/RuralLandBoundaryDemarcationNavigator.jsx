/**
 * @file RuralLandBoundaryDemarcationNavigator.jsx
 * @description Main responsive, WCAG-accessible workspace for Issue #7276:
 * Rural Land Boundary Demarcation and Survey Objection Navigator.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import { CATALOG_METADATA } from './catalog.js';
import { resolveDemarcationWorkflow } from './engine.js';
import {
  EvidenceAndHearingPanel,
  LocalLogAndExportPanel,
  OfficeRoutingPanel,
  RecordsAndSourcesPanel,
  TimelinesAndObjectionsPanel,
} from './NavigatorPanels.jsx';
import { DEFAULT_REFERENCE_DATE } from './schema.js';
import {
  clearWorkspaceState,
  loadWorkspaceState,
  saveWorkspaceState,
} from './storage.js';
import { SUPPORTED_LANGUAGES, UI_COPY } from './translations.js';
import './workspace.css';

const TAB_KEYS = ['routing', 'records', 'evidence', 'objections', 'log'];

export default function RuralLandBoundaryDemarcationNavigator({
  initialTab = 'routing',
  initialLanguage = 'en',
  initialStateCode = 'UP',
  initialLoadState = 'ready',
  simulateOffline = false,
  simulateLoadError = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const safeInitialTab = TAB_KEYS.includes(initialTab) ? initialTab : 'routing';
  const [activeTab, setActiveTab] = useState(safeInitialTab);
  const [language, setLanguage] = useState(initialLanguage === 'hi' ? 'hi' : 'en');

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

  const [stateCode, setStateCode] = useState(initialStateCode);
  const [scenarioId, setScenarioId] = useState('request_demarcation');
  const [recordCondition, setRecordCondition] = useState('complete_and_consistent');
  const [noticeStatus, setNoticeStatus] = useState('no_notice_yet');

  const [initialStorage] = useState(() => loadWorkspaceState());
  const [persisted, setPersisted] = useState(initialStorage.state);
  const [storageMode, setStorageMode] = useState(initialStorage.mode);
  const [liveAnnouncement, setLiveAnnouncement] = useState(
    initialStorage.recovered
      ? 'Recovered from invalid saved workspace data using defaults.'
      : '',
  );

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
      resolveDemarcationWorkflow({
        stateCode,
        scenarioId,
        recordCondition,
        noticeStatus,
        referenceDate,
      }),
    [stateCode, scenarioId, recordCondition, noticeStatus, referenceDate],
  );

  const persistNext = (nextState, announcement = '') => {
    const result = saveWorkspaceState(nextState);
    setPersisted(result.state);
    setStorageMode(result.mode);
    if (announcement) setLiveAnnouncement(announcement);
  };

  const handleToggleEvidence = (itemId) => {
    const exists = persisted.checkedEvidenceIds.includes(itemId);
    const nextIds = exists
      ? persisted.checkedEvidenceIds.filter((id) => id !== itemId)
      : [...persisted.checkedEvidenceIds, itemId];
    persistNext(
      { ...persisted, checkedEvidenceIds: nextIds },
      exists ? 'Checklist item marked incomplete.' : 'Checklist item marked ready.',
    );
  };

  const handleAddEntry = (entry) => {
    persistNext(
      { ...persisted, entries: [entry, ...persisted.entries] },
      `Saved local note ${entry.parcelAlias}.`,
    );
  };

  const handleDeleteEntry = (entryId) => {
    persistNext(
      { ...persisted, entries: persisted.entries.filter((e) => e.id !== entryId) },
      'Removed local note.',
    );
  };

  const handleResetWorkspace = () => {
    const cleared = clearWorkspaceState({ includeSamples: false });
    setPersisted(cleared.state);
    setStorageMode(cleared.mode);
    setLiveAnnouncement('Cleared all local case notes and checklist ticks.');
  };

  const handleTabKeyDown = (event, currentIndex) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft')
      nextIndex = (currentIndex - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      const nextKey = TAB_KEYS[nextIndex];
      setActiveTab(nextKey);
      tabRefs.current[nextKey]?.focus();
    }
  };

  const handleRetryLoad = () => {
    setRetryCount((c) => c + 1);
    setLoadState('ready');
    setLiveAnnouncement('Navigator reloaded.');
  };

  return (
    <div className="rlbd-page section">
      <div className="container rlbd-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          badgeText={copy.badge}
          badgeType="warning"
          align="left"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Rural Land Boundary Demarcation Navigator' },
          ]}
          title={copy.title}
          subtitle={copy.subtitle}
        >
          <div className="rlbd-header-controls">
            <label htmlFor="rlbd-lang-select" className="rlbd-sr-only">
              Select language
            </label>
            <select
              id="rlbd-lang-select"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.label}
                </option>
              ))}
            </select>
            <span className="rlbd-meta-pill">
              Last verified: {CATALOG_METADATA.lastVerifiedDate}
            </span>
          </div>
        </StandardPageHeader>

        <div className="rlbd-callout rlbd-callout--safeguard" role="region" aria-label="Scope and safeguard notice">
          <strong>{copy.bannerHeading}</strong>
          <p>{copy.bannerBody}</p>
        </div>

        {isOffline && (
          <div className="rlbd-callout rlbd-callout--warning" role="status" aria-live="polite">
            {copy.offlineNotice}
          </div>
        )}

        <div className="rlbd-sr-only" role="status" aria-live="polite">
          {liveAnnouncement}
        </div>

        {effectiveLoadState === 'loading' && (
          <LoadingState
            title="Loading boundary demarcation guide"
            message="Preparing source-linked state routing profiles and checklists..."
          />
        )}

        {effectiveLoadState === 'error' && (
          <ErrorState
            title="Could not initialize navigator"
            message="A temporary display error interrupted the workflow. Retry to continue with local guidance."
            errorCode="RLBD_LOAD"
            retryCount={retryCount}
            onRetry={handleRetryLoad}
          />
        )}

        {effectiveLoadState === 'ready' && (
          <>
            <div className="rlbd-tabs" role="tablist" aria-label="Demarcation navigator steps">
              {TAB_KEYS.map((key, idx) => {
                const selected = activeTab === key;
                return (
                  <button
                    key={key}
                    ref={(el) => {
                      tabRefs.current[key] = el;
                    }}
                    id={`rlbd-tab-${key}`}
                    role="tab"
                    type="button"
                    aria-selected={selected}
                    aria-controls={`rlbd-tabpanel-${key}`}
                    tabIndex={selected ? 0 : -1}
                    className={`rlbd-tab${selected ? ' rlbd-tab--active' : ''}`}
                    onClick={() => setActiveTab(key)}
                    onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  >
                    {copy.tabs[key]}
                  </button>
                );
              })}
            </div>

            <div
              id={`rlbd-tabpanel-${activeTab}`}
              role="tabpanel"
              aria-labelledby={`rlbd-tab-${activeTab}`}
              className="rlbd-tabpanel"
            >
              {activeTab === 'routing' && (
                <OfficeRoutingPanel
                  routingPlan={routingPlan}
                  stateCode={stateCode}
                  onStateChange={setStateCode}
                  scenarioId={scenarioId}
                  onScenarioChange={setScenarioId}
                  recordCondition={recordCondition}
                  onRecordConditionChange={setRecordCondition}
                  noticeStatus={noticeStatus}
                  onNoticeStatusChange={setNoticeStatus}
                  copy={copy}
                />
              )}

              {activeTab === 'records' && (
                <RecordsAndSourcesPanel
                  routingPlan={routingPlan}
                  referenceDate={referenceDate}
                />
              )}

              {activeTab === 'evidence' && (
                <EvidenceAndHearingPanel
                  routingPlan={routingPlan}
                  checkedIds={persisted.checkedEvidenceIds}
                  onToggleCheck={handleToggleEvidence}
                />
              )}

              {activeTab === 'objections' && (
                <TimelinesAndObjectionsPanel routingPlan={routingPlan} />
              )}

              {activeTab === 'log' && (
                <LocalLogAndExportPanel
                  routingPlan={routingPlan}
                  entries={persisted.entries}
                  checkedIds={persisted.checkedEvidenceIds}
                  storageMode={storageMode}
                  onAddEntry={handleAddEntry}
                  onDeleteEntry={handleDeleteEntry}
                  onResetWorkspace={handleResetWorkspace}
                />
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
