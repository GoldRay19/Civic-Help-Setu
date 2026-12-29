/**
 * @file WetlandWaterbodyEncroachmentReporting.jsx
 * @description Main responsive, WCAG-accessible workspace for Issue #7318:
 * Wetland and Waterbody Encroachment Reporting Workflow.
 *
 * Reuses StandardPageHeader and AsyncStatePanel (LoadingState, ErrorState, EmptyState).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import { CATALOG_METADATA } from './catalog.js';
import { DEFAULT_REFERENCE_DATE } from './schema.js';
import { resolveAuthorityWorkflow } from './engine.js';
import {
  clearWorkflowState,
  loadWorkflowState,
  saveWorkflowState,
} from './storage.js';
import { SUPPORTED_LANGUAGES, UI_COPY } from './translations.js';
import {
  AuthoritativeMapsAndSourcesPanel,
  AuthorityRoutingPanel,
  EvidenceDocumentationPanel,
  FollowUpLogPanel,
  ProcedureAndGlossaryPanel,
} from './WorkflowPanels.jsx';
import './workspace.css';

const TAB_KEYS = ['routing', 'maps', 'evidence', 'log', 'guide'];

export default function WetlandWaterbodyEncroachmentReporting({
  initialTab = 'routing',
  initialLanguage = 'en',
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

  const [stateCode, setStateCode] = useState('KL');
  const [districtId, setDistrictId] = useState('kl-kollam');
  const [waterbodyTypeId, setWaterbodyTypeId] = useState('notified_wetland');
  const [encroachmentTypeId, setEncroachmentTypeId] = useState('land_filling_debris');
  const [notificationStatus, setNotificationStatus] = useState('unknown_uncertain');
  const [mapCertainty, setMapCertainty] = useState('partial_or_buffer_uncertain');
  const [urgencyLevel, setUrgencyLevel] = useState('ongoing_alteration');

  const [persisted, setPersisted] = useState(() => loadWorkflowState());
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
      resolveAuthorityWorkflow({
        stateCode,
        districtId,
        waterbodyTypeId,
        encroachmentTypeId,
        notificationStatus,
        mapCertainty,
        urgencyLevel,
        referenceDate,
      }),
    [
      stateCode,
      districtId,
      waterbodyTypeId,
      encroachmentTypeId,
      notificationStatus,
      mapCertainty,
      urgencyLevel,
      referenceDate,
    ],
  );

  const persistNext = (nextState, announcement = '') => {
    const result = saveWorkflowState(nextState);
    setPersisted(result.state);
    setStorageMode(result.mode);
    if (announcement) setLiveAnnouncement(announcement);
  };

  const handleStateChange = (nextStateCode) => {
    setStateCode(nextStateCode);
    setDistrictId('');
    setLiveAnnouncement(`Updated jurisdiction to ${nextStateCode}.`);
  };

  const handleToggleEvidence = (evidenceId) => {
    const set = new Set(persisted.checkedEvidence);
    if (set.has(evidenceId)) set.delete(evidenceId);
    else set.add(evidenceId);
    persistNext(
      { ...persisted, checkedEvidence: [...set] },
      `Updated evidence checklist (${set.size} selected).`,
    );
  };

  const handleAddEntry = (entry) => {
    persistNext(
      { ...persisted, entries: [entry, ...persisted.entries] },
      `Saved local follow-up note ${entry.maskedRef}.`,
    );
  };

  const handleUpdateStage = (entryId, nextStageId) => {
    const nextEntries = persisted.entries.map((entry) =>
      entry.id === entryId ? { ...entry, stageId: nextStageId } : entry,
    );
    persistNext(
      { ...persisted, entries: nextEntries },
      `Updated workflow stage to ${nextStageId}.`,
    );
  };

  const handleDeleteEntry = (entryId) => {
    const nextEntries = persisted.entries.filter((entry) => entry.id !== entryId);
    persistNext(
      { ...persisted, entries: nextEntries },
      'Removed local follow-up note.',
    );
  };

  const handleLoadSamples = (samples) => {
    const existingIds = new Set(persisted.entries.map((e) => e.id));
    const fresh = samples.filter((s) => !existingIds.has(s.id));
    persistNext(
      { ...persisted, entries: [...fresh, ...persisted.entries] },
      fresh.length > 0
        ? `Loaded ${fresh.length} illustrative demo entries (synthetic data).`
        : 'Illustrative demo entries are already loaded.',
    );
  };

  const handleClearAll = () => {
    const cleared = clearWorkflowState();
    setPersisted(cleared);
    setLiveAnnouncement('Cleared all local notes and checklist progress.');
  };

  const handleTabKeyDown = (event, currentIndex) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft')
      nextIndex = (currentIndex - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    const nextKey = TAB_KEYS[nextIndex];
    setActiveTab(nextKey);
    tabRefs.current[nextKey]?.focus();
  };

  const handleRetry = () => {
    setRetryCount((c) => c + 1);
    setLoadState('ready');
    setLiveAnnouncement('Reloaded workflow reference data.');
  };

  return (
    <div className={`wwer-workspace${compactPrint ? ' wwer-workspace--compact' : ''}`}>
      <a href="#wwer-main-content" className="wwer-skip-link">
        {copy.skipLink}
      </a>

      <div className="wwer-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          title={copy.title}
          subtitle={copy.subtitle}
          badgeText={copy.badgeText}
          badgeType="warning"
          align="left"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Wetland & Waterbody Reporting' },
          ]}
        >
          <div className="wwer-toolbar">
            <div className="wwer-lang-switch" role="group" aria-label="Language toggle">
              {SUPPORTED_LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  className={`wwer-chip${language === lang.code ? ' wwer-chip--active' : ''}`}
                  aria-pressed={language === lang.code}
                  onClick={() => setLanguage(lang.code)}
                >
                  {lang.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              className={`wwer-chip${compactPrint ? ' wwer-chip--active' : ''}`}
              aria-pressed={compactPrint}
              onClick={() => setCompactPrint((prev) => !prev)}
            >
              {compactPrint ? copy.printToggleOff : copy.printToggleOn}
            </button>
            <span className="wwer-pill">
              Catalog review: {CATALOG_METADATA.lastCatalogReviewDate}
            </span>
          </div>
        </StandardPageHeader>

        <div className="wwer-alert wwer-alert--neutral" role="note">
          <strong>Independent information platform:</strong> {copy.nonAffiliation}
        </div>

        {isOffline && (
          <div className="wwer-alert wwer-alert--warning" role="status">
            <strong>Offline mode:</strong> {copy.offlineBanner}
          </div>
        )}

        <div
          className="wwer-visually-hidden"
          role="status"
          aria-live="polite"
          aria-atomic="true"
        >
          {liveAnnouncement}
        </div>

        <main id="wwer-main-content">
          {effectiveLoadState === 'loading' ? (
            <LoadingState title={copy.loadingTitle} message={copy.loadingMessage} />
          ) : effectiveLoadState === 'error' ? (
            <ErrorState
              title={copy.errorTitle}
              message={copy.errorMessage}
              errorCode="WWER_LOAD_ERR"
              onRetry={handleRetry}
              retryCount={retryCount}
              maxRetries={3}
            />
          ) : (
            <>
              <div className="wwer-tablist" role="tablist" aria-label="Workflow sections">
                {TAB_KEYS.map((key, idx) => {
                  const selected = activeTab === key;
                  return (
                    <button
                      key={key}
                      ref={(el) => {
                        tabRefs.current[key] = el;
                      }}
                      id={`wwer-tab-${key}`}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      aria-controls={`wwer-tabpanel-${key}`}
                      tabIndex={selected ? 0 : -1}
                      className={`wwer-tab${selected ? ' wwer-tab--active' : ''}`}
                      onClick={() => setActiveTab(key)}
                      onKeyDown={(e) => handleTabKeyDown(e, idx)}
                    >
                      {copy.tabs[key]}
                    </button>
                  );
                })}
              </div>

              <div
                id={`wwer-tabpanel-${activeTab}`}
                role="tabpanel"
                aria-labelledby={`wwer-tab-${activeTab}`}
                className="wwer-tabpanel"
              >
                {activeTab === 'routing' && (
                  <AuthorityRoutingPanel
                    routingPlan={routingPlan}
                    stateCode={stateCode}
                    onStateChange={handleStateChange}
                    districtId={routingPlan.district.id}
                    onDistrictChange={setDistrictId}
                    waterbodyTypeId={waterbodyTypeId}
                    onWaterbodyChange={setWaterbodyTypeId}
                    encroachmentTypeId={encroachmentTypeId}
                    onEncroachmentChange={setEncroachmentTypeId}
                    notificationStatus={notificationStatus}
                    onNotificationChange={setNotificationStatus}
                    mapCertainty={mapCertainty}
                    onMapCertaintyChange={setMapCertainty}
                    urgencyLevel={urgencyLevel}
                    onUrgencyChange={setUrgencyLevel}
                    isOffline={isOffline}
                    referenceDate={referenceDate}
                    onJumpToTab={setActiveTab}
                  />
                )}

                {activeTab === 'maps' && (
                  <AuthoritativeMapsAndSourcesPanel
                    referenceDate={referenceDate}
                    isOffline={isOffline}
                  />
                )}

                {activeTab === 'evidence' && (
                  <EvidenceDocumentationPanel
                    routingPlan={routingPlan}
                    checkedEvidence={persisted.checkedEvidence}
                    onToggleEvidence={handleToggleEvidence}
                  />
                )}

                {activeTab === 'log' && (
                  <FollowUpLogPanel
                    entries={persisted.entries}
                    defaultStateCode={stateCode}
                    defaultWaterbodyTypeId={waterbodyTypeId}
                    defaultEncroachmentTypeId={encroachmentTypeId}
                    defaultNotificationStatus={notificationStatus}
                    defaultMapCertainty={mapCertainty}
                    referenceDate={referenceDate}
                    storageMode={storageMode}
                    onAddEntry={handleAddEntry}
                    onUpdateStage={handleUpdateStage}
                    onDeleteEntry={handleDeleteEntry}
                    onLoadSamples={handleLoadSamples}
                    onClearAll={handleClearAll}
                  />
                )}

                {activeTab === 'guide' && <ProcedureAndGlossaryPanel />}
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
