/**
 * @file DistrictTransportConcessionPolicyAnalyzer.jsx
 * @description Main accessible, bilingual, responsive workspace for the
 * District Public Transport Concession Policy Change & Passenger Transition
 * Analyzer (#5621).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { CONCESSION_RULES, MODULE_META, OFFICIAL_DOCUMENTS } from './catalog.js';
import { buildEnrichedDocuments, buildEnrichedRules } from './engine.js';
import { sanitizePublicError } from './privacy.js';
import { DEFAULT_REFERENCE_DATE } from './schema.js';
import {
  clearWorkspaceState,
  loadWorkspaceState,
  saveWorkspaceState,
} from './storage.js';
import { SUPPORTED_LANGUAGES, UI_COPY } from './translations.js';
import { OverviewPanel, RulesAndTimelinePanel } from './AnalyzerPanels.jsx';
import ComparisonAndBundlePanels from './ComparisonAndBundlePanels.jsx';
import IngestionAndEditorialPanels from './IngestionAndEditorialPanels.jsx';
import './workspace.css';

const TAB_KEYS = ['overview', 'timeline', 'compare', 'ingest'];

export default function DistrictTransportConcessionPolicyAnalyzer({
  initialTab = 'overview',
  initialLanguage = 'en',
  initialLoadState = 'ready',
  simulateOffline = false,
  simulateLoadError = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const [activeTab, setActiveTab] = useState(TAB_KEYS.includes(initialTab) ? initialTab : 'overview');
  const [language, setLanguage] = useState(initialLanguage === 'hi' ? 'hi' : 'en');
  const [plainLanguage, setPlainLanguage] = useState(true);
  const [printPreview, setPrintPreview] = useState(false);
  const [sessionOnly, setSessionOnly] = useState(false);
  const [confirmPurge, setConfirmPurge] = useState(false);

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

  const initialLoad = useMemo(() => loadWorkspaceState({ sessionOnly: false }), []);
  const [workspace, setWorkspace] = useState(() => initialLoad.state);
  const [storageMode, setStorageMode] = useState(() => initialLoad.mode);
  const [recoveredFromCorruption] = useState(() => Boolean(initialLoad.recoveredFromCorruption));

  const [oldDocId, setOldDocId] = useState('doc-mh-pune-std-v1');
  const [newDocId, setNewDocId] = useState('doc-mh-pune-std-v2');
  const [liveAnnouncement, setLiveAnnouncement] = useState('');
  const tabRefs = useRef({});

  const copy = UI_COPY[language] || UI_COPY.en;
  const isOffline = simulateOffline || browserOffline;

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

  const allDocuments = useMemo(
    () => [...OFFICIAL_DOCUMENTS, ...(workspace.ingestedCandidates || [])],
    [workspace.ingestedCandidates],
  );

  const enrichedDocuments = useMemo(
    () => buildEnrichedDocuments({ documents: allDocuments, referenceDate }),
    [allDocuments, referenceDate],
  );

  const enrichedRules = useMemo(
    () => buildEnrichedRules({ rules: CONCESSION_RULES, documents: allDocuments, referenceDate }),
    [allDocuments, referenceDate],
  );

  const persistWorkspace = (nextState, announcement = '', nextSessionOnly = sessionOnly) => {
    const saved = saveWorkspaceState(nextState, { sessionOnly: nextSessionOnly });
    setWorkspace(saved.state);
    setStorageMode(saved.mode);
    if (announcement) setLiveAnnouncement(announcement);
  };

  const handleToggleSessionOnly = () => {
    const nextMode = !sessionOnly;
    setSessionOnly(nextMode);
    setLiveAnnouncement(nextMode ? copy.sessionModeOn : copy.sessionModeOff);
  };

  const handleTabKeyDown = (e, currentIndex) => {
    let nextIndex = -1;
    if (e.key === 'ArrowRight') nextIndex = (currentIndex + 1) % TAB_KEYS.length;
    else if (e.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (e.key === 'Home') nextIndex = 0;
    else if (e.key === 'End') nextIndex = TAB_KEYS.length - 1;
    if (nextIndex >= 0) {
      e.preventDefault();
      const targetKey = TAB_KEYS[nextIndex];
      setActiveTab(targetKey);
      tabRefs.current[targetKey]?.focus();
    }
  };

  const handleSelectComparePair = (oldId, newId) => {
    setOldDocId(oldId);
    setNewDocId(newId);
    setActiveTab('compare');
    setLiveAnnouncement(`Opened comparison between ${oldId} and ${newId}.`);
  };

  const handleSaveIngestionReport = (report) => {
    const existingIds = new Set(allDocuments.map((d) => d.documentId));
    const newDraftCandidates = [
      ...report.accepted,
      ...report.updateCandidates,
    ].filter((doc) => !existingIds.has(doc.documentId));

    const nextState = {
      ...workspace,
      ingestedCandidates: [...(workspace.ingestedCandidates || []), ...newDraftCandidates],
      editorialQueue: [...report.reviewQueueAdditions, ...(workspace.editorialQueue || [])],
      lastIngestionReport: report,
    };
    persistWorkspace(
      nextState,
      `Ingestion completed: ${report.summary.acceptedCount} accepted, ${report.summary.duplicateCount} duplicates, ${report.summary.rejectedCount} rejected.`,
    );
  };

  const handleAddObservation = (obs) => {
    const nextState = {
      ...workspace,
      userObservations: [obs, ...(workspace.userObservations || [])],
    };
    persistWorkspace(nextState, `Added separate user observation ${obs.observationId}.`);
  };

  const handleAddEditorialFlag = (item) => {
    const nextState = {
      ...workspace,
      editorialQueue: [item, ...(workspace.editorialQueue || [])],
    };
    persistWorkspace(nextState, `Added editorial review flag ${item.reviewId}.`);
  };

  const handleApplyEditorialDecision = (updatedItem, auditEvent) => {
    const nextState = {
      ...workspace,
      editorialQueue: (workspace.editorialQueue || []).map((q) =>
        q.reviewId === updatedItem.reviewId ? updatedItem : q,
      ),
      auditLog: [auditEvent, ...(workspace.auditLog || [])],
    };
    persistWorkspace(nextState, `Updated editorial review item ${updatedItem.reviewId}.`);
  };

  const handleConfirmPurge = () => {
    const fresh = clearWorkspaceState();
    setWorkspace(fresh);
    setConfirmPurge(false);
    setLiveAnnouncement('Saved local analyzer data deleted and reset to default reference catalog.');
  };

  const handleRetry = () => {
    setRetryCount((c) => c + 1);
    setLoadState('ready');
    setLiveAnnouncement('Reloaded concession policy reference dataset.');
  };

  return (
    <div className={`dtcp-workspace${printPreview ? ' dtcp-workspace--print' : ''}`}>
      <a href="#dtcp-main-content" className="dtcp-skip-link">
        {copy.skipLink}
      </a>

      <div className="dtcp-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          badgeText={copy.badge}
          badgeType="warning"
          align="left"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: MODULE_META.title },
          ]}
          title={copy.title}
          subtitle={copy.subtitle}
        >
          <div className="dtcp-toolbar">
            <label className="dtcp-toolbar-select" htmlFor="dtcp-lang-select">
              <span>Language</span>
              <select
                id="dtcp-lang-select"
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
              className={`dtcp-btn ${plainLanguage ? 'dtcp-btn--active' : ''}`}
              aria-pressed={plainLanguage}
              onClick={() => setPlainLanguage((v) => !v)}
            >
              {copy.plainLanguageLabel}
            </button>
            <button
              type="button"
              className={`dtcp-btn ${sessionOnly ? 'dtcp-btn--active' : ''}`}
              aria-pressed={sessionOnly}
              onClick={handleToggleSessionOnly}
            >
              {sessionOnly ? 'Session-only: ON' : 'Session-only: OFF'}
            </button>
            <button
              type="button"
              className={`dtcp-btn ${printPreview ? 'dtcp-btn--active' : ''}`}
              aria-pressed={printPreview}
              onClick={() => setPrintPreview((v) => !v)}
            >
              {copy.printLabel}
            </button>
            <button
              type="button"
              className="dtcp-btn dtcp-btn--danger-outline"
              onClick={() => setConfirmPurge(true)}
            >
              {copy.deleteDataLabel}
            </button>
          </div>
          <p className="dtcp-note-sm">
            Storage mode: <strong>{storageMode}</strong> · Reference date:{' '}
            <strong>{referenceDate}</strong>
          </p>
        </StandardPageHeader>

        <div className="dtcp-sr-only" role="status" aria-live="polite">
          {liveAnnouncement}
        </div>

        {isOffline && (
          <div className="dtcp-alert dtcp-alert--warn" role="alert">
            {copy.offlineAlert}
          </div>
        )}
        {recoveredFromCorruption && (
          <div className="dtcp-alert dtcp-alert--warn" role="alert">
            {copy.corruptionAlert}
          </div>
        )}

        {confirmPurge && (
          <div
            className="dtcp-card dtcp-card--danger"
            role="dialog"
            aria-modal="false"
            aria-labelledby="dtcp-purge-title"
          >
            <h2 id="dtcp-purge-title" className="dtcp-section-title">
              Confirm Delete Saved Local Data
            </h2>
            <p className="dtcp-text">
              This removes locally stored ingestion drafts, user observations, editorial flags, and
              audit history from this browser. The read-only reference catalog is unaffected.
            </p>
            <div className="dtcp-toolbar">
              <button
                type="button"
                className="dtcp-btn dtcp-btn--danger"
                onClick={handleConfirmPurge}
              >
                Confirm Delete All Local Data
              </button>
              <button
                type="button"
                className="dtcp-btn dtcp-btn--ghost"
                onClick={() => setConfirmPurge(false)}
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        <main id="dtcp-main-content" role="main" className="dtcp-stack">
          {effectiveLoadState === 'loading' ? (
            <LoadingState
              title="Loading concession policy catalog"
              message="Preparing versioned circulars, jurisdiction indices, and status checks..."
            />
          ) : effectiveLoadState === 'error' ? (
            <ErrorState
              title="Unable to load policy records"
              message={sanitizePublicError('Failed to read concession policy snapshot.')}
              onRetry={handleRetry}
              retryCount={retryCount}
            />
          ) : (
            <>
              <div className="dtcp-tablist" role="tablist" aria-label="Analyzer sections">
                {TAB_KEYS.map((key, idx) => {
                  const selected = activeTab === key;
                  return (
                    <button
                      key={key}
                      ref={(el) => {
                        tabRefs.current[key] = el;
                      }}
                      id={`dtcp-tab-${key}`}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      aria-controls={`dtcp-panel-${key}`}
                      tabIndex={selected ? 0 : -1}
                      className={`dtcp-tab${selected ? ' dtcp-tab--active' : ''}`}
                      onClick={() => setActiveTab(key)}
                      onKeyDown={(e) => handleTabKeyDown(e, idx)}
                    >
                      {copy.tabs[key]}
                    </button>
                  );
                })}
              </div>

              <div
                id="dtcp-panel-overview"
                role="tabpanel"
                aria-labelledby="dtcp-tab-overview"
                hidden={activeTab !== 'overview'}
              >
                {activeTab === 'overview' && (
                  <OverviewPanel
                    copy={copy}
                    enrichedDocuments={enrichedDocuments}
                    enrichedRules={enrichedRules}
                    observations={workspace.userObservations || []}
                    editorialQueue={workspace.editorialQueue || []}
                  />
                )}
              </div>

              <div
                id="dtcp-panel-timeline"
                role="tabpanel"
                aria-labelledby="dtcp-tab-timeline"
                hidden={activeTab !== 'timeline'}
              >
                {activeTab === 'timeline' && (
                  <RulesAndTimelinePanel
                    copy={copy}
                    enrichedDocuments={enrichedDocuments}
                    enrichedRules={enrichedRules}
                    plainLanguage={plainLanguage}
                    onSelectComparePair={handleSelectComparePair}
                  />
                )}
              </div>

              <div
                id="dtcp-panel-compare"
                role="tabpanel"
                aria-labelledby="dtcp-tab-compare"
                hidden={activeTab !== 'compare'}
              >
                {activeTab === 'compare' && (
                  <ComparisonAndBundlePanels
                    copy={copy}
                    enrichedDocuments={enrichedDocuments}
                    enrichedRules={enrichedRules}
                    allDocuments={allDocuments}
                    observations={workspace.userObservations || []}
                    auditLog={workspace.auditLog || []}
                    oldDocId={oldDocId}
                    newDocId={newDocId}
                    onChangeOldDocId={setOldDocId}
                    onChangeNewDocId={setNewDocId}
                    referenceDate={referenceDate}
                    onAnnounce={setLiveAnnouncement}
                  />
                )}
              </div>

              <div
                id="dtcp-panel-ingest"
                role="tabpanel"
                aria-labelledby="dtcp-tab-ingest"
                hidden={activeTab !== 'ingest'}
              >
                {activeTab === 'ingest' && (
                  <IngestionAndEditorialPanels
                    allDocuments={allDocuments}
                    allRules={CONCESSION_RULES}
                    observations={workspace.userObservations || []}
                    editorialQueue={workspace.editorialQueue || []}
                    auditLog={workspace.auditLog || []}
                    lastIngestionReport={workspace.lastIngestionReport}
                    referenceDate={referenceDate}
                    onSaveIngestionReport={handleSaveIngestionReport}
                    onAddObservation={handleAddObservation}
                    onAddEditorialFlag={handleAddEditorialFlag}
                    onApplyEditorialDecision={handleApplyEditorialDecision}
                    onAnnounce={setLiveAnnouncement}
                  />
                )}
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
