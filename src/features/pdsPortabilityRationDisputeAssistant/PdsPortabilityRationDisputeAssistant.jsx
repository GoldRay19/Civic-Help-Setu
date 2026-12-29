/**
 * @file PdsPortabilityRationDisputeAssistant.jsx
 * @description Main responsive, keyboard- and screen-reader-accessible
 * workspace for Issue #6874: Public Distribution System Portability and Ration
 * Entitlement Dispute Assistant.
 *
 * Reuses StandardPageHeader and AsyncStatePanel (LoadingState, ErrorState).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import {
  CATALOG_VERSION,
  DEFAULT_REFERENCE_DATE,
  MAX_RETRY_ATTEMPTS,
} from './schema.js';
import { resolvePdsWorkflow } from './engine.js';
import {
  clearWorkflowState,
  loadWorkflowState,
  saveWorkflowState,
} from './storage.js';
import { SUPPORTED_LANGUAGES, UI_COPY } from './translations.js';
import {
  GuidedWorkflowPanel,
  PrivateDraftPanel,
  SourceFreshnessPanel,
} from './WorkspacePanels.jsx';
import './workspace.css';

const TAB_KEYS = ['workflow', 'sources', 'draft'];

export default function PdsPortabilityRationDisputeAssistant({
  initialTab = 'workflow',
  initialLanguage = 'en',
  initialHomeStateCode = 'MH',
  initialDestinationStateCode = 'KA',
  initialScenarioType = 'interstate_onorc_failure',
  initialLoadState = 'ready',
  simulateOffline = false,
  simulateLoadError = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const safeInitialTab = TAB_KEYS.includes(initialTab) ? initialTab : 'workflow';
  const [activeTab, setActiveTab] = useState(safeInitialTab);
  const [language, setLanguage] = useState(initialLanguage === 'hi' ? 'hi' : 'en');
  const [printMode, setPrintMode] = useState(false);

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

  const [inputs, setInputs] = useState({
    homeStateCode: initialHomeStateCode,
    destinationStateCode: initialDestinationStateCode,
    localAreaType: 'urban_municipality',
    scenarioType: initialScenarioType,
    cardCategory: 'phh',
    biometricFallbackTried: 'not_offered',
    priorEscalationStage: 'at_fps_not_escalated',
  });

  const initialStorage = useMemo(() => loadWorkflowState(), []);
  const [persisted, setPersisted] = useState(initialStorage.state);
  const [storageMode, setStorageMode] = useState(initialStorage.mode);
  const [recoveredNotice, setRecoveredNotice] = useState(initialStorage.recoveredFromCorruption);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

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
    () => resolvePdsWorkflow({ ...inputs, referenceDate }),
    [inputs, referenceDate],
  );

  const persistNext = (nextState, message = '') => {
    const res = saveWorkflowState(nextState);
    setPersisted(res.state);
    setStorageMode(res.mode);
    setRecoveredNotice(false);
    if (message) setLiveAnnouncement(message);
  };

  const handleInputChange = (field, value) => {
    setInputs((prev) => ({ ...prev, [field]: value }));
    setLiveAnnouncement(`Updated ${field} to ${value}.`);
  };

  const handleTabKeyDown = (event, currentIndex) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % TAB_KEYS.length;
    if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      const nextKey = TAB_KEYS[nextIndex];
      setActiveTab(nextKey);
      tabRefs.current[nextKey]?.focus();
    }
  };

  const handleTogglePrep = (prepId) => {
    const exists = persisted.checkedPrepIds.includes(prepId);
    const checkedPrepIds = exists
      ? persisted.checkedPrepIds.filter((id) => id !== prepId)
      : [...persisted.checkedPrepIds, prepId];
    persistNext({ ...persisted, checkedPrepIds }, exists ? 'Unchecked checklist item.' : 'Checked checklist item.');
  };

  const handleToggleConsent = (consentToStoreLocally) => {
    persistNext(
      { ...persisted, consentToStoreLocally },
      consentToStoreLocally
        ? 'Local browser storage opt-in enabled for redacted notes.'
        : 'Local browser storage disabled; saved local copy cleared and switched to memory mode.',
    );
  };

  const handleSaveDraft = (draft) => {
    persistNext(
      { ...persisted, localDrafts: [draft, ...persisted.localDrafts] },
      'Private draft saved locally.',
    );
  };

  const handleDeleteDraft = (draftId) => {
    persistNext(
      { ...persisted, localDrafts: persisted.localDrafts.filter((d) => d.id !== draftId) },
      'Deleted local draft.',
    );
  };

  const handleSaveCorrection = (report) => {
    persistNext(
      { ...persisted, correctionDrafts: [report, ...persisted.correctionDrafts] },
      'Saved local correction report draft.',
    );
  };

  const handleDeleteCorrection = (reportId) => {
    persistNext(
      {
        ...persisted,
        correctionDrafts: persisted.correctionDrafts.filter((c) => c.id !== reportId),
      },
      'Deleted correction report draft.',
    );
  };

  const handleClearAll = () => {
    const res = clearWorkflowState();
    setPersisted(res.state);
    setStorageMode(res.mode);
    setRecoveredNotice(false);
    setLiveAnnouncement('Cleared all local drafts, checklist progress, and consent.');
  };

  const handleRetryLoad = () => {
    setRetryCount((prev) => prev + 1);
    setLoadState('ready');
    setLiveAnnouncement('Retried loading PDS guidance catalog.');
  };

  return (
    <main className={`pds-assistant ${printMode ? 'pds-assistant--print' : ''}`}>
      <a className="pds-skip-link" href="#pds-main-content">
        Skip to PDS workflow content
      </a>

      <div className="pds-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          badgeText={copy.badge}
          badgeType="warning"
          title={copy.title}
          subtitle={copy.subtitle}
          align="left"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'PDS Portability & Ration Dispute Assistant' },
          ]}
        >
          <div className="pds-toolbar">
            <label htmlFor="pds-language-select" className="pds-toolbar-label">
              Language
              <select
                id="pds-language-select"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.label}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="pds-btn pds-btn--secondary"
              onClick={() => setPrintMode((prev) => !prev)}
            >
              {printMode ? copy.printStandard : copy.printCompact}
            </button>
            <span className="pds-pill">Catalog v{CATALOG_VERSION}</span>
          </div>
        </StandardPageHeader>

        <section className="pds-scope-banner" role="note" aria-label={copy.scopeBannerTitle}>
          <strong>{copy.scopeBannerTitle}:</strong> {copy.scopeBannerBody}
        </section>

        {isOffline && (
          <div className="pds-offline-banner" role="status" aria-live="polite">
            {copy.offlineBanner}
          </div>
        )}

        {recoveredNotice && (
          <div className="pds-gap-note" role="status" aria-live="polite">
            {copy.corruptRecovered}
          </div>
        )}

        {storageMode === 'memory' && !persisted.consentToStoreLocally && (
          <p className="pds-memory-note">{copy.memoryFallbackNote}</p>
        )}

        <div className="pds-sr-only" aria-live="polite" role="status">
          {liveAnnouncement}
        </div>

        <div
          id="pds-main-content"
          className="pds-tablist"
          role="tablist"
          aria-label="PDS assistant sections"
        >
          {TAB_KEYS.map((key, idx) => {
            const selected = activeTab === key;
            return (
              <button
                key={key}
                ref={(el) => {
                  tabRefs.current[key] = el;
                }}
                id={`pds-tab-${key}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`pds-panel-${key}`}
                tabIndex={selected ? 0 : -1}
                className={`pds-tab ${selected ? 'pds-tab--active' : ''}`}
                onClick={() => setActiveTab(key)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
              >
                {copy.tabs[key]}
              </button>
            );
          })}
        </div>

        {effectiveLoadState === 'loading' && (
          <LoadingState title={copy.loadingTitle} message={copy.loadingMessage} />
        )}

        {effectiveLoadState === 'error' && (
          <ErrorState
            title={copy.errorTitle}
            message={copy.errorMessage}
            errorCode="PDS_CATALOG_LOAD"
            onRetry={handleRetryLoad}
            retryCount={retryCount}
            maxRetries={MAX_RETRY_ATTEMPTS}
          />
        )}

        {effectiveLoadState === 'ready' && (
          <>
            {activeTab === 'workflow' && (
              <div
                id="pds-panel-workflow"
                role="tabpanel"
                aria-labelledby="pds-tab-workflow"
                className="pds-tabpanel"
              >
                <GuidedWorkflowPanel
                  plan={plan}
                  inputs={inputs}
                  onInputChange={handleInputChange}
                  checkedPrepIds={persisted.checkedPrepIds}
                  onTogglePrep={handleTogglePrep}
                  onJumpToDraft={() => setActiveTab('draft')}
                />
              </div>
            )}

            {activeTab === 'sources' && (
              <div
                id="pds-panel-sources"
                role="tabpanel"
                aria-labelledby="pds-tab-sources"
                className="pds-tabpanel"
              >
                <SourceFreshnessPanel
                  referenceDate={referenceDate}
                  copy={copy}
                  correctionDrafts={persisted.correctionDrafts}
                  onSaveCorrection={handleSaveCorrection}
                  onDeleteCorrection={handleDeleteCorrection}
                />
              </div>
            )}

            {activeTab === 'draft' && (
              <div
                id="pds-panel-draft"
                role="tabpanel"
                aria-labelledby="pds-tab-draft"
                className="pds-tabpanel"
              >
                <PrivateDraftPanel
                  copy={copy}
                  inputs={inputs}
                  consentToStoreLocally={persisted.consentToStoreLocally}
                  storageMode={storageMode}
                  drafts={persisted.localDrafts}
                  onToggleConsent={handleToggleConsent}
                  onSaveDraft={handleSaveDraft}
                  onDeleteDraft={handleDeleteDraft}
                  onClearAll={handleClearAll}
                />
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
