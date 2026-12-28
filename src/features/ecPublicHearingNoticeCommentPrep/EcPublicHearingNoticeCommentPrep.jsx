import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import { buildPrintableSummary, resolveAuthorityRoute } from './engine.js';
import {
  AuthorityFlowPanel,
  CommentPrepPanel,
  CorrectionReportsPanel,
  NoticeChecklistPanel,
  SourcesQualityPanel,
  StagesEscalationPanel,
} from './GuidedPanels.jsx';
import {
  clearLocalState,
  loadLocalState,
  saveLocalState,
} from './storage.js';
import { getUiCopy } from './translations.js';
import './workspace.css';

const TAB_KEYS = ['authority', 'documents', 'stages', 'comments', 'sources', 'corrections'];

function getInitialOnlineStatus() {
  if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
    return navigator.onLine;
  }
  return true;
}

export default function EcPublicHearingNoticeCommentPrep() {
  const [lang, setLang] = useState('en');
  const [activeTab, setActiveTab] = useState('authority');
  const [viewState, setViewState] = useState('ready'); // ready | loading | empty | error
  const [retryCount, setRetryCount] = useState(0);
  const [isOnline, setIsOnline] = useState(getInitialOnlineStatus);
  const [announcement, setAnnouncement] = useState('');
  const [workspace, setWorkspace] = useState(() => loadLocalState());
  const [storageWarning, setStorageWarning] = useState('');

  const tabRefs = useRef({});
  const copy = useMemo(() => getUiCopy(lang), [lang]);

  const route = useMemo(
    () => resolveAuthorityRoute(workspace.lastPreferences),
    [workspace.lastPreferences]
  );

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => {
      setIsOnline(true);
      setAnnouncement('Connection restored.');
    };
    const handleOffline = () => {
      setIsOnline(false);
      setAnnouncement('You are offline. Local drafts and reference guidance remain available.');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  function persist(next) {
    const result = saveLocalState(next);
    setWorkspace(result.state);
    if (!result.persisted) {
      setStorageWarning(
        'Browser storage is unavailable; changes are held in memory for this session only.'
      );
    } else {
      setStorageWarning('');
    }
  }

  function handleUpdatePrefs(patch) {
    persist({
      ...workspace,
      lastPreferences: {
        ...workspace.lastPreferences,
        ...patch,
      },
    });
  }

  function handleToggleDoc(docId) {
    const exists = workspace.checkedDocIds.includes(docId);
    const checkedDocIds = exists
      ? workspace.checkedDocIds.filter((id) => id !== docId)
      : [...workspace.checkedDocIds, docId];
    persist({ ...workspace, checkedDocIds });
    setAnnouncement(exists ? 'Checklist item marked pending.' : 'Checklist item marked completed.');
  }

  function handleSaveDraft(draft) {
    persist({
      ...workspace,
      commentDrafts: [draft, ...workspace.commentDrafts],
    });
  }

  function handleDeleteDraft(id) {
    persist({
      ...workspace,
      commentDrafts: workspace.commentDrafts.filter((d) => d.id !== id),
    });
    setAnnouncement('Local comment draft deleted.');
  }

  function handleSaveReport(report) {
    persist({
      ...workspace,
      correctionReports: [report, ...workspace.correctionReports],
    });
  }

  function handleDeleteReport(id) {
    persist({
      ...workspace,
      correctionReports: workspace.correctionReports.filter((r) => r.id !== id),
    });
    setAnnouncement('Local correction draft deleted.');
  }

  function handleClearAll() {
    clearLocalState();
    setWorkspace(loadLocalState());
    setStorageWarning('');
    setAnnouncement('All local drafts and checklists cleared from this device.');
  }

  function handleTabKeyDown(e, index) {
    let nextIndex = null;
    if (e.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    else if (e.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (e.key === 'Home') nextIndex = 0;
    else if (e.key === 'End') nextIndex = TAB_KEYS.length - 1;
    if (nextIndex !== null) {
      e.preventDefault();
      const nextKey = TAB_KEYS[nextIndex];
      setActiveTab(nextKey);
      tabRefs.current[nextKey]?.focus();
      setAnnouncement(`${copy.tabs[nextKey]} tab selected.`);
    }
  }

  function handleRetry() {
    setRetryCount((c) => c + 1);
    setViewState('ready');
    setAnnouncement('Workspace content restored.');
  }

  const printableSummary = useMemo(
    () =>
      buildPrintableSummary({
        route,
        checkedDocIds: workspace.checkedDocIds,
        commentDrafts: workspace.commentDrafts,
      }),
    [route, workspace.checkedDocIds, workspace.commentDrafts]
  );

  return (
    <main className="ecph-shell" id="ecph-main">
      <a href="#ecph-tablist" className="ecph-skip-link">
        {copy.skipLink}
      </a>

      <div className="ecph-sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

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
          { label: 'EC Public Hearing Guide' },
        ]}
      />

      <div className="ecph-banner ecph-banner--disclaimer" role="note">
        <h2>{copy.disclaimerTitle}</h2>
        <p>{copy.disclaimerBody}</p>
      </div>

      {!isOnline && (
        <div className="ecph-banner ecph-banner--offline" role="alert">
          <h3>Offline Mode</h3>
          <p>{copy.offlineBanner}</p>
        </div>
      )}

      {storageWarning && (
        <div className="ecph-banner ecph-banner--disclaimer" role="status">
          <p>{storageWarning}</p>
        </div>
      )}

      <div className="ecph-topbar ecph-no-print">
        <div className="ecph-topbar-group">
          <span className={`ecph-pill ${isOnline ? 'ecph-pill--success' : 'ecph-pill--danger'}`}>
            {isOnline ? copy.onlineStatus : 'Offline'}
          </span>
          <span className="ecph-pill ecph-pill--neutral">{copy.privacyBadge}</span>
        </div>

        <div className="ecph-topbar-group">
          <label htmlFor="ecph-lang-select" className="ecph-sr-only">
            {copy.languageLabel}
          </label>
          <select
            id="ecph-lang-select"
            className="ecph-select"
            style={{ width: 'auto' }}
            value={lang}
            onChange={(e) => setLang(e.target.value)}
            aria-label={copy.languageLabel}
          >
            <option value="en">English</option>
            <option value="hi">हिन्दी (Hindi)</option>
          </select>

          <label htmlFor="ecph-state-preview" className="ecph-sr-only">
            {copy.simulateControls}
          </label>
          <select
            id="ecph-state-preview"
            className="ecph-select"
            style={{ width: 'auto' }}
            value={viewState}
            onChange={(e) => setViewState(e.target.value)}
            aria-label={copy.simulateControls}
          >
            <option value="ready">View: Normal</option>
            <option value="loading">View: Loading state</option>
            <option value="empty">View: Empty state</option>
            <option value="error">View: Error state</option>
          </select>

          <button
            type="button"
            className="ecph-btn ecph-btn--secondary"
            onClick={() => {
              if (typeof window !== 'undefined' && typeof window.print === 'function') {
                window.print();
              }
            }}
          >
            {copy.printButton}
          </button>
        </div>
      </div>

      <div
        id="ecph-tablist"
        className="ecph-tablist ecph-no-print"
        role="tablist"
        aria-label="Environmental Clearance Public Hearing workflow sections"
      >
        {TAB_KEYS.map((key, index) => {
          const selected = activeTab === key;
          return (
            <button
              key={key}
              id={`ecph-tab-${key}`}
              ref={(el) => {
                tabRefs.current[key] = el;
              }}
              type="button"
              role="tab"
              className="ecph-tab"
              aria-selected={selected}
              aria-controls={`ecph-panel-${key}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => {
                setActiveTab(key);
                setAnnouncement(`${copy.tabs[key]} tab selected.`);
              }}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
            >
              {copy.tabs[key]}
            </button>
          );
        })}
      </div>

      {viewState === 'loading' && (
        <LoadingState
          title="Loading hearing preparation records"
          message="Preparing local checklist, authority routing profiles, and source freshness indicators."
        />
      )}

      {viewState === 'empty' && (
        <EmptyState
          title="No hearing notices loaded"
          message="Built-in reference guidance is available anytime. Switch back to Normal view to inspect official authority portals and start preparing comments."
          actionLabel="Return to workflow"
          onAction={() => setViewState('ready')}
          provenanceNote="Information aid only — zero government filings stored."
        />
      )}

      {viewState === 'error' && (
        <ErrorState
          title="Unable to reach live portal directory"
          errorCode="PREVIEW_NET_ERR"
          message="Official portals could not be refreshed right now. Locally saved drafts and offline reference guidance remain accessible."
          retryCount={retryCount}
          onRetry={handleRetry}
          retryLabel="Retry and return to workflow"
        />
      )}

      {viewState === 'ready' && (
        <div
          id={`ecph-panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`ecph-tab-${activeTab}`}
        >
          {activeTab === 'authority' && (
            <AuthorityFlowPanel
              prefs={workspace.lastPreferences}
              onUpdatePrefs={handleUpdatePrefs}
              route={route}
            />
          )}
          {activeTab === 'documents' && (
            <NoticeChecklistPanel
              prefs={workspace.lastPreferences}
              onUpdatePrefs={handleUpdatePrefs}
              checkedDocIds={workspace.checkedDocIds}
              onToggleDoc={handleToggleDoc}
              onAnnounce={setAnnouncement}
            />
          )}
          {activeTab === 'stages' && <StagesEscalationPanel route={route} />}
          {activeTab === 'comments' && (
            <CommentPrepPanel
              prefs={workspace.lastPreferences}
              commentDrafts={workspace.commentDrafts}
              onSaveDraft={handleSaveDraft}
              onDeleteDraft={handleDeleteDraft}
              onAnnounce={setAnnouncement}
            />
          )}
          {activeTab === 'sources' && <SourcesQualityPanel />}
          {activeTab === 'corrections' && (
            <CorrectionReportsPanel
              correctionReports={workspace.correctionReports}
              onSaveReport={handleSaveReport}
              onDeleteReport={handleDeleteReport}
              onAnnounce={setAnnouncement}
            />
          )}
        </div>
      )}

      <details className="ecph-panel" style={{ marginTop: '1rem' }}>
        <summary style={{ cursor: 'pointer', fontWeight: 600 }}>
          Printable Redacted Summary Preview
        </summary>
        <pre className="ecph-pre">{printableSummary}</pre>
      </details>

      <footer className="ecph-footer-meta ecph-no-print">
        <span>
          Scope: Information &amp; navigation aid only. Verify live rules on official authority links.
        </span>
        <button
          type="button"
          className="ecph-btn ecph-btn--danger"
          onClick={handleClearAll}
        >
          {copy.clearLocalData}
        </button>
      </footer>
    </main>
  );
}
