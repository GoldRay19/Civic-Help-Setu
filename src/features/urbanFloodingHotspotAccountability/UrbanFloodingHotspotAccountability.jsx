/**
 * @file UrbanFloodingHotspotAccountability.jsx
 * @description Main responsive, WCAG-accessible workspace for Issue #6875:
 * Urban Flooding Hotspot Reporting and Drainage Accountability Dashboard.
 *
 * Reuses StandardPageHeader and AsyncStatePanel (LoadingState, ErrorState).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import { DEFAULT_REFERENCE_DATE } from './schema.js';
import { CATALOG_METADATA } from './catalog.js';
import {
  getEnrichedSources,
  getPublicDashboardRecords,
  resolveFloodingWorkflow,
} from './engine.js';
import {
  clearWorkflowState,
  loadWorkflowState,
  saveWorkflowState,
} from './storage.js';
import { SUPPORTED_LANGUAGES, UI_COPY } from './translations.js';
import {
  AccountabilityDashboardPanel,
  GuidedRoutingPanel,
  PrivateDraftPanel,
  SourcesAndErrorReportPanel,
} from './WorkspacePanels.jsx';
import './workspace.css';

const TAB_KEYS = ['routing', 'dashboard', 'draft', 'sources'];

export default function UrbanFloodingHotspotAccountability({
  initialTab = 'routing',
  initialLanguage = 'en',
  initialStateCode = 'MH',
  initialLoadState = 'ready',
  simulateOffline = false,
  simulateLoadError = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const safeInitialTab = TAB_KEYS.includes(initialTab) ? initialTab : 'routing';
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

  const [stateCode, setStateCode] = useState(initialStateCode);
  const [localBodyId, setLocalBodyId] = useState('');
  const [category, setCategory] = useState('surface_waterlogging');
  const [drainOwnership, setDrainOwnership] = useState('mixed_or_unknown');
  const [recurrence, setRecurrence] = useState('repeated_monsoon');
  const [severity, setSeverity] = useState('major_road_blockage');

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

  const routingPlan = useMemo(
    () =>
      resolveFloodingWorkflow({
        stateCode,
        localBodyId,
        category,
        drainOwnership,
        recurrence,
        severity,
        referenceDate,
      }),
    [stateCode, localBodyId, category, drainOwnership, recurrence, severity, referenceDate],
  );

  const enrichedSources = useMemo(() => getEnrichedSources(referenceDate), [referenceDate]);
  const publicRecords = useMemo(() => getPublicDashboardRecords(referenceDate), [referenceDate]);

  const persistNext = (nextState, message = '') => {
    const result = saveWorkflowState(nextState);
    setPersisted(result.state);
    setStorageMode(result.mode);
    setRecoveredNotice(false);
    if (message) setLiveAnnouncement(message);
  };

  const handleStateChange = (nextCode) => {
    setStateCode(nextCode);
    setLocalBodyId('');
    setLiveAnnouncement(`Updated jurisdiction to ${nextCode}.`);
  };

  const handleTogglePrep = (prepId) => {
    const exists = persisted.checkedPrepIds.includes(prepId);
    const checkedPrepIds = exists
      ? persisted.checkedPrepIds.filter((id) => id !== prepId)
      : [...persisted.checkedPrepIds, prepId];
    persistNext(
      { ...persisted, checkedPrepIds },
      exists ? 'Checklist item unchecked.' : 'Checklist item marked complete locally.',
    );
  };

  const handleSaveDraft = (draft) => {
    const localDrafts = [draft, ...persisted.localDrafts];
    persistNext({ ...persisted, localDrafts });
  };

  const handleDeleteDraft = (draftId) => {
    const localDrafts = persisted.localDrafts.filter((d) => d.id !== draftId);
    persistNext({ ...persisted, localDrafts }, `Deleted local draft ${draftId}.`);
  };

  const handleSaveCorrectionDraft = (correctionDraft) => {
    const correctionDrafts = [correctionDraft, ...persisted.correctionDrafts];
    persistNext({ ...persisted, correctionDrafts });
  };

  const handleClearAll = () => {
    const cleared = clearWorkflowState();
    setPersisted(cleared.state);
    setStorageMode(cleared.mode);
    setRecoveredNotice(false);
    setLiveAnnouncement('Cleared all locally saved drafts and checklist items.');
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    const nextTab = TAB_KEYS[nextIndex];
    setActiveTab(nextTab);
    tabRefs.current[nextTab]?.focus();
    setLiveAnnouncement(`Switched to ${copy.tabs[nextTab]}.`);
  };

  const handleRetry = () => {
    setRetryCount((c) => c + 1);
    setLoadState('ready');
    setLiveAnnouncement('Reloaded catalog guidance.');
  };

  return (
    <div className={`ufha-workspace${compactPrint ? ' ufha-workspace--compact' : ''}`}>
      <a className="ufha-skip-link" href="#ufha-main-content">
        {copy.skipLink}
      </a>

      <div className="ufha-sr-only" aria-live="polite" role="status">
        {liveAnnouncement}
      </div>

      <div className="ufha-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          badgeText={copy.badge}
          badgeType="warning"
          align="left"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: copy.title },
          ]}
          title={copy.title}
          subtitle={copy.subtitle}
        />

        <div className="ufha-toolbar" aria-label="Workspace display controls">
          <div className="ufha-chip-group" role="group" aria-label="Language">
            {SUPPORTED_LANGUAGES.map((lang) => (
              <button
                key={lang.code}
                type="button"
                className={`ufha-chip${language === lang.code ? ' ufha-chip--active' : ''}`}
                aria-pressed={language === lang.code}
                onClick={() => setLanguage(lang.code)}
              >
                {lang.label}
              </button>
            ))}
          </div>

          <div className="ufha-inline-actions" style={{ marginTop: 0 }}>
            <button
              type="button"
              className="ufha-chip"
              aria-pressed={compactPrint}
              onClick={() => setCompactPrint((v) => !v)}
            >
              {compactPrint ? copy.compactPrintOn : copy.compactPrintOff}
            </button>
            <button type="button" className="ufha-btn ufha-btn--danger" onClick={handleClearAll}>
              {copy.clearAllBtn}
            </button>
          </div>
        </div>

        <div className="ufha-banner ufha-banner--warning" role="note">
          <strong>{copy.disclaimerTitle}</strong>
          {copy.disclaimerBody}
          {copy.languageNotice && <p style={{ margin: '0.35rem 0 0' }}>{copy.languageNotice}</p>}
        </div>

        {isOffline && (
          <div className="ufha-banner ufha-banner--danger" role="status" aria-live="polite">
            <strong>Offline mode</strong>
            {copy.offlineBanner}
          </div>
        )}

        {recoveredNotice && (
          <div className="ufha-banner ufha-banner--info" role="status" aria-live="polite">
            {copy.recoveredNotice}
          </div>
        )}

        <main id="ufha-main-content">
          {effectiveLoadState === 'loading' ? (
            <LoadingState
              title="Loading drainage guidance"
              message="Preparing jurisdiction-aware sources and freshness indicators..."
            />
          ) : effectiveLoadState === 'error' ? (
            <ErrorState
              title="Unable to load flooding accountability catalog"
              message="The local catalog could not be initialized. Retry to reload bundled guidance."
              errorCode="UFHA_LOAD_ERROR"
              onRetry={handleRetry}
              retryLabel={copy.retryBtn}
              retryCount={retryCount}
            />
          ) : (
            <>
              <div className="ufha-tablist" role="tablist" aria-label="Workflow sections">
                {TAB_KEYS.map((key, index) => {
                  const selected = activeTab === key;
                  return (
                    <button
                      key={key}
                      id={`ufha-tab-${key}`}
                      ref={(el) => {
                        tabRefs.current[key] = el;
                      }}
                      type="button"
                      role="tab"
                      className="ufha-tab"
                      aria-selected={selected}
                      aria-controls={`ufha-panel-${key}`}
                      tabIndex={selected ? 0 : -1}
                      onClick={() => setActiveTab(key)}
                      onKeyDown={(e) => handleTabKeyDown(e, index)}
                    >
                      {copy.tabs[key]}
                    </button>
                  );
                })}
              </div>

              <div
                id={`ufha-panel-${activeTab}`}
                role="tabpanel"
                aria-labelledby={`ufha-tab-${activeTab}`}
              >
                {activeTab === 'routing' && (
                  <GuidedRoutingPanel
                    routingPlan={routingPlan}
                    stateCode={stateCode}
                    localBodyId={localBodyId}
                    category={category}
                    drainOwnership={drainOwnership}
                    recurrence={recurrence}
                    severity={severity}
                    onChangeState={handleStateChange}
                    onChangeLocalBody={setLocalBodyId}
                    onChangeCategory={setCategory}
                    onChangeOwnership={setDrainOwnership}
                    onChangeRecurrence={setRecurrence}
                    onChangeSeverity={setSeverity}
                    checkedPrepIds={persisted.checkedPrepIds}
                    onTogglePrep={handleTogglePrep}
                    freshnessLabels={copy.freshnessLabels}
                    isOffline={isOffline}
                  />
                )}

                {activeTab === 'dashboard' && (
                  <AccountabilityDashboardPanel
                    publicRecords={publicRecords}
                    localDraftCount={persisted.localDrafts.length}
                    freshnessLabels={copy.freshnessLabels}
                    isOffline={isOffline}
                  />
                )}

                {activeTab === 'draft' && (
                  <PrivateDraftPanel
                    routingPlan={routingPlan}
                    localDrafts={persisted.localDrafts}
                    onSaveDraft={handleSaveDraft}
                    onDeleteDraft={handleDeleteDraft}
                    referenceDate={referenceDate}
                  />
                )}

                {activeTab === 'sources' && (
                  <SourcesAndErrorReportPanel
                    enrichedSources={enrichedSources}
                    correctionDrafts={persisted.correctionDrafts}
                    onSaveCorrectionDraft={handleSaveCorrectionDraft}
                    freshnessLabels={copy.freshnessLabels}
                    referenceDate={referenceDate}
                    isOffline={isOffline}
                  />
                )}
              </div>
            </>
          )}
        </main>

        <footer className="ufha-storage-footer">
          <div className="ufha-badge-row">
            <span className="ufha-badge">{copy.storageLabel}</span>
            <span className="ufha-badge">
              {storageMode === 'localStorage' ? copy.storageLocalBadge : copy.storageMemoryBadge}
            </span>
            <span className="ufha-badge">Catalog v{CATALOG_METADATA.version}</span>
            <span className="ufha-badge">Reviewed {CATALOG_METADATA.lastReviewedDate}</span>
          </div>
          <p style={{ margin: '0.25rem 0 0' }}>{copy.storageExplain}</p>
        </footer>
      </div>
    </div>
  );
}
