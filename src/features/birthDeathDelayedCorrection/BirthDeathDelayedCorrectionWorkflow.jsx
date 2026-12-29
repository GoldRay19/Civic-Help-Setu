/**
 * @file BirthDeathDelayedCorrectionWorkflow.jsx
 * @description Main responsive, WCAG-accessible civic workflow workspace for
 * Issue #6928: Birth and Death Registration Delayed Entry and Certificate Correction.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import { CATALOG_METADATA, ILLUSTRATIVE_SAMPLE_ENTRIES } from './catalog.js';
import { buildJurisdictionPlan } from './engine.js';
import { DEFAULT_REFERENCE_DATE } from './schema.js';
import {
  clearWorkspaceState,
  loadWorkspaceState,
  saveWorkspaceState,
} from './storage.js';
import { SUPPORTED_LANGUAGES, UI_COPY } from './translations.js';
import {
  DocumentsStagesPanel,
  EscalationAndGlossaryPanel,
  JurisdictionPlannerPanel,
  SourcesDirectoryPanel,
  TrackerAndCorrectionPanel,
} from './WorkflowPanels.jsx';
import './workspace.css';

const TAB_KEYS = ['planner', 'documents', 'sources', 'tracker', 'escalation'];

export default function BirthDeathDelayedCorrectionWorkflow({
  initialTab = 'planner',
  initialLanguage = 'en',
  initialLoadState = 'ready',
  simulateOffline = false,
  simulateLoadError = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const safeInitialTab = TAB_KEYS.includes(initialTab) ? initialTab : 'planner';
  const [activeTab, setActiveTab] = useState(safeInitialTab);
  const [language, setLanguage] = useState(initialLanguage === 'hi' ? 'hi' : 'en');
  const [compactMode, setCompactMode] = useState(false);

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

  const [eventType, setEventType] = useState('birth');
  const [servicePathway, setServicePathway] = useState('delayed_entry');
  const [delayWindow, setDelayWindow] = useState('over_1_to_2_years');
  const [correctionType, setCorrectionType] = useState('clerical_formal');
  const [occurrenceSetting, setOccurrenceSetting] = useState('institutional');
  const [stateCode, setStateCode] = useState('DL');
  const [localBodyType, setLocalBodyType] = useState('municipal_corporation');
  const [urgentOrDisputed, setUrgentOrDisputed] = useState(false);

  const [persisted, setPersisted] = useState(() => loadWorkspaceState().state);
  const [storageMode, setStorageMode] = useState(() => loadWorkspaceState().mode);
  const [liveMessage, setLiveMessage] = useState('');

  const tabRefs = useRef({});
  const isOffline = simulateOffline || browserOffline;
  const copy = UI_COPY[language] || UI_COPY.en;

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onOnline = () => setBrowserOffline(false);
    const onOffline = () => setBrowserOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const plan = useMemo(
    () =>
      buildJurisdictionPlan({
        eventType,
        servicePathway,
        delayWindow,
        correctionType,
        occurrenceSetting,
        stateCode,
        localBodyType,
        urgentOrDisputed,
        referenceDate,
      }),
    [
      eventType,
      servicePathway,
      delayWindow,
      correctionType,
      occurrenceSetting,
      stateCode,
      localBodyType,
      urgentOrDisputed,
      referenceDate,
    ],
  );

  const persistNext = (nextState, announcement = '') => {
    const result = saveWorkspaceState(nextState);
    setPersisted(result.state);
    setStorageMode(result.mode);
    if (announcement) setLiveMessage(announcement);
  };

  const handleToggleDoc = (docId) => {
    const next = new Set(persisted.checkedDocs);
    if (next.has(docId)) next.delete(docId);
    else next.add(docId);
    persistNext(
      { ...persisted, checkedDocs: Array.from(next) },
      'Document checklist updated locally.',
    );
  };

  const handleAddTrackerEntry = (entry) => {
    persistNext(
      {
        ...persisted,
        trackerEntries: [entry, ...persisted.trackerEntries].slice(0, 30),
      },
      'Tracker entry saved locally.',
    );
  };

  const handleRemoveTrackerEntry = (id) => {
    persistNext(
      {
        ...persisted,
        trackerEntries: persisted.trackerEntries.filter((e) => e.id !== id),
      },
      'Tracker entry removed.',
    );
  };

  const handleLoadSamples = () => {
    const existingIds = new Set(persisted.trackerEntries.map((e) => e.id));
    const additions = ILLUSTRATIVE_SAMPLE_ENTRIES.filter((s) => !existingIds.has(s.id));
    if (additions.length === 0) {
      setLiveMessage('Illustrative samples are already loaded.');
      return;
    }
    persistNext(
      {
        ...persisted,
        trackerEntries: [...additions, ...persisted.trackerEntries].slice(0, 30),
      },
      'Illustrative sample notes loaded locally.',
    );
  };

  const handleClearLocalData = () => {
    const cleared = clearWorkspaceState();
    setPersisted(cleared.state);
    setStorageMode(cleared.mode);
    setLiveMessage(copy.clearDataDone);
  };

  const handleTabKeyDown = (event, currentIndex) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') {
      nextIndex = (currentIndex + 1) % TAB_KEYS.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (currentIndex - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = TAB_KEYS.length - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      const nextKey = TAB_KEYS[nextIndex];
      setActiveTab(nextKey);
      const nextBtn = tabRefs.current[nextKey];
      if (nextBtn && typeof nextBtn.focus === 'function') {
        nextBtn.focus();
      }
    }
  };

  const handleRetry = () => {
    setRetryCount((c) => c + 1);
    setLoadState('ready');
    setLiveMessage('Guidance reloaded.');
  };

  return (
    <div
      className={`bddc-workspace${compactMode ? ' bddc-workspace--compact' : ''}`}
      lang={language}
    >
      <a href="#bddc-main-panel" className="bddc-skip-link">
        Skip to workflow content
      </a>

      <div className="bddc-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          title={copy.title}
          subtitle={copy.subtitle}
          badgeText={copy.badge}
          badgeType="accent"
          align="left"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Birth & Death Registration Guide' },
          ]}
        >
          <div className="bddc-toolbar">
            <div className="bddc-lang-switch" role="group" aria-label="Language switcher">
              {SUPPORTED_LANGUAGES.map((lang) => (
                <button
                  key={lang.id}
                  type="button"
                  className={`bddc-chip${language === lang.id ? ' bddc-chip--active' : ''}`}
                  aria-pressed={language === lang.id}
                  onClick={() => {
                    setLanguage(lang.id);
                    setLiveMessage(`Language set to ${lang.label}.`);
                  }}
                >
                  {lang.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              className={`bddc-btn${compactMode ? ' bddc-chip--active' : ''}`}
              aria-pressed={compactMode}
              onClick={() => setCompactMode((prev) => !prev)}
            >
              {compactMode ? copy.compactOff : copy.compactOn}
            </button>
            <button
              type="button"
              className="bddc-btn bddc-btn--danger"
              onClick={handleClearLocalData}
            >
              {copy.clearData}
            </button>
          </div>
        </StandardPageHeader>

        <div className="bddc-banner bddc-banner--scope" role="note">
          <strong>{copy.disclaimerTitle}</strong> {copy.disclaimerBody}
        </div>

        {isOffline && (
          <div className="bddc-banner bddc-banner--offline" role="status" aria-live="polite">
            {copy.offlineBanner}
          </div>
        )}

        <div className="bddc-meta-strip">
          <span>
            Rule version: <strong>{CATALOG_METADATA.ruleVersion}</strong> · Snapshot:{' '}
            <strong>{plan.referenceDate}</strong>
          </span>
          <span>
            {storageMode === 'localStorage' ? copy.storageLocal : copy.storageMemory}
          </span>
        </div>

        <p className="bddc-visually-hidden" role="status" aria-live="polite">
          {liveMessage}
        </p>

        {effectiveLoadState === 'loading' ? (
          <LoadingState
            title="Loading Birth & Death Registration Guide"
            message="Preparing jurisdiction rules and official source freshness metadata..."
          />
        ) : effectiveLoadState === 'error' ? (
          <ErrorState
            title="Unable to load registration guidance"
            message="Local rule snapshot could not be displayed. Retry below."
            onRetry={handleRetry}
            retryCount={retryCount}
          />
        ) : (
          <>
            <div className="bddc-tablist" role="tablist" aria-label="Workflow sections">
              {TAB_KEYS.map((key, index) => {
                const isSelected = activeTab === key;
                return (
                  <button
                    key={key}
                    ref={(el) => {
                      tabRefs.current[key] = el;
                    }}
                    id={`bddc-tab-${key}`}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    aria-controls="bddc-main-panel"
                    tabIndex={isSelected ? 0 : -1}
                    className={`bddc-tab${isSelected ? ' bddc-tab--active' : ''}`}
                    onClick={() => setActiveTab(key)}
                    onKeyDown={(e) => handleTabKeyDown(e, index)}
                  >
                    {copy.tabs[key]}
                  </button>
                );
              })}
            </div>

            <main
              id="bddc-main-panel"
              role="tabpanel"
              aria-labelledby={`bddc-tab-${activeTab}`}
              tabIndex={0}
            >
              {activeTab === 'planner' && (
                <JurisdictionPlannerPanel
                  copy={copy}
                  plan={plan}
                  eventType={eventType}
                  setEventType={setEventType}
                  servicePathway={servicePathway}
                  setServicePathway={setServicePathway}
                  delayWindow={delayWindow}
                  setDelayWindow={setDelayWindow}
                  correctionType={correctionType}
                  setCorrectionType={setCorrectionType}
                  occurrenceSetting={occurrenceSetting}
                  setOccurrenceSetting={setOccurrenceSetting}
                  stateCode={stateCode}
                  setStateCode={setStateCode}
                  localBodyType={localBodyType}
                  setLocalBodyType={setLocalBodyType}
                  urgentOrDisputed={urgentOrDisputed}
                  setUrgentOrDisputed={setUrgentOrDisputed}
                  isOffline={isOffline}
                />
              )}

              {activeTab === 'documents' && (
                <DocumentsStagesPanel
                  copy={copy}
                  plan={plan}
                  checkedDocs={persisted.checkedDocs}
                  onToggleDoc={handleToggleDoc}
                />
              )}

              {activeTab === 'sources' && (
                <SourcesDirectoryPanel
                  copy={copy}
                  referenceDate={plan.referenceDate}
                  isOffline={isOffline}
                />
              )}

              {activeTab === 'tracker' && (
                <TrackerAndCorrectionPanel
                  copy={copy}
                  plan={plan}
                  checkedDocs={persisted.checkedDocs}
                  trackerEntries={persisted.trackerEntries}
                  onAddTrackerEntry={handleAddTrackerEntry}
                  onRemoveTrackerEntry={handleRemoveTrackerEntry}
                  onLoadSamples={handleLoadSamples}
                  stateCode={stateCode}
                  referenceDate={plan.referenceDate}
                />
              )}

              {activeTab === 'escalation' && (
                <EscalationAndGlossaryPanel copy={copy} />
              )}
            </main>
          </>
        )}
      </div>
    </div>
  );
}
