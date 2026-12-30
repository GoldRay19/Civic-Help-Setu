/**
 * @file StatePdsAllocationExceptionMonitor.jsx
 * @description Main accessible, multilingual, responsive workspace for State
 * Public Distribution Ration Stock Allocation and Fair Price Shop Exception Monitor (#5801).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import { SOURCE_DOCUMENTS } from './catalog.js';
import {
  buildUnifiedIndexRecords,
  createExceptionRecordFromDraft,
  transitionExceptionStatus,
} from './engine.js';
import { sanitizePublicError } from './privacy.js';
import { DEFAULT_REFERENCE_DATE } from './schema.js';
import {
  clearWorkspaceState,
  createEmptyDraft,
  hasRecoverableDraft,
  loadWorkspaceState,
  saveWorkspaceState,
} from './storage.js';
import { SUPPORTED_LANGUAGES, UI_COPY } from './translations.js';
import {
  DirectoryAndSummariesPanel,
  DocumentsAndVersionsPanel,
  OverviewAndAuthorityPanel,
} from './DirectoryAndDocsPanels.jsx';
import WorkflowPanels from './WorkflowPanels.jsx';
import AdminReviewPanel from './AdminReviewPanel.jsx';
import './workspace.css';

const TAB_KEYS = ['overview', 'directory', 'workflow', 'documents', 'review'];

export default function StatePdsAllocationExceptionMonitor({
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

  const [loadState, setLoadState] = useState(initialLoadState);
  const [retryCount, setRetryCount] = useState(0);
  const [loadErrorMessage, setLoadErrorMessage] = useState('');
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
  const [showRecoveryBanner, setShowRecoveryBanner] = useState(() =>
    hasRecoverableDraft(initialLoad.state.draft),
  );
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

  const allRecords = useMemo(
    () => buildUnifiedIndexRecords({ referenceDate }),
    [referenceDate],
  );

  const persistWorkspace = (nextState, announcement = '', nextSessionOnly = sessionOnly) => {
    const saved = saveWorkspaceState(nextState, { sessionOnly: nextSessionOnly });
    setWorkspace(saved.state);
    setStorageMode(saved.mode);
    if (announcement) setLiveAnnouncement(announcement);
  };

  const handleUpdateDraft = (patch) => {
    const nextDraft = {
      ...workspace.draft,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    persistWorkspace({ ...workspace, draft: nextDraft });
  };

  const handleToggleSessionOnly = (checked) => {
    setSessionOnly(checked);
    persistWorkspace(
      workspace,
      checked ? 'Switched to session-only memory mode.' : 'Local browser draft saving enabled.',
      checked,
    );
  };

  const handleSaveException = () => {
    const res = createExceptionRecordFromDraft(workspace.draft, {
      existingExceptions: workspace.savedExceptions,
      documents: SOURCE_DOCUMENTS,
      referenceDate,
    });
    if (!res.ok) return res;
    persistWorkspace(
      {
        ...workspace,
        draft: { ...workspace.draft, activeStep: 5, updatedAt: new Date().toISOString() },
        savedExceptions: [res.record, ...workspace.savedExceptions],
      },
      `Saved local exception record ${res.record.id}.`,
    );
    setShowRecoveryBanner(false);
    return res;
  };

  const handleTransitionStatus = (recordId, nextStatus) => {
    let updatedMessage = '';
    const nextList = workspace.savedExceptions.map((rec) => {
      if (rec.id !== recordId) return rec;
      const res = transitionExceptionStatus(rec, nextStatus);
      if (res.ok) {
        updatedMessage = `Updated local status to ${nextStatus}.`;
        return res.record;
      }
      updatedMessage = res.error;
      return rec;
    });
    persistWorkspace({ ...workspace, savedExceptions: nextList }, updatedMessage);
  };

  const handlePrefillWorkflow = (rec) => {
    const nextDraft = {
      ...workspace.draft,
      activeStep: 2,
      stateCode: rec.stateCode || '',
      district: rec.district || '',
      municipalityOrBlock: rec.municipalityOrBlock || '',
      authorityId: rec.authorityId || '',
      maskedFpsCode: rec.fpsCode || '',
      allocationMonth: rec.allocationMonth || '',
      commodity: rec.commodity || 'combined_foodgrain',
      exceptionCategory: rec.exceptionType || 'stock_out_vs_ledger',
      linkedDocumentIds: [...(rec.sourceDocumentIds || [])],
      updatedAt: new Date().toISOString(),
    };
    persistWorkspace({ ...workspace, draft: nextDraft }, 'Loaded selected record context into exception workflow.');
    setActiveTab('workflow');
    setShowRecoveryBanner(false);
  };

  const handleResetDraft = () => {
    persistWorkspace({ ...workspace, draft: createEmptyDraft() }, 'Cleared workflow form draft.');
    setShowRecoveryBanner(false);
  };

  const handlePurgeAll = () => {
    const cleared = clearWorkspaceState();
    setWorkspace(cleared);
    setStorageMode(sessionOnly ? 'session' : 'localStorage');
    setShowRecoveryBanner(false);
    setLiveAnnouncement('All locally stored PDS allocation monitor data deleted.');
  };

  const handleAddSubmission = (submission) => {
    persistWorkspace(
      {
        ...workspace,
        publicSubmissions: [submission, ...workspace.publicSubmissions],
      },
      `Queued public information proposal ${submission.submissionId} for review.`,
    );
  };

  const handleApplyReviewDecision = (updatedSubmission, auditEvent) => {
    const nextSubs = workspace.publicSubmissions.map((sub) =>
      sub.submissionId === updatedSubmission.submissionId ? updatedSubmission : sub,
    );
    persistWorkspace(
      {
        ...workspace,
        publicSubmissions: nextSubs,
        adminAuditEvents: [auditEvent, ...workspace.adminAuditEvents],
      },
      `Recorded admin decision ${auditEvent.decision} on ${updatedSubmission.submissionId}.`,
    );
  };

  const handleRetryLoad = () => {
    try {
      setRetryCount((c) => c + 1);
      setLoadErrorMessage('');
      setLoadState('ready');
      setLiveAnnouncement('Reloaded PDS allocation monitor catalog.');
    } catch (err) {
      setLoadErrorMessage(sanitizePublicError(err, copy.errorMsg));
      setLoadState('error');
    }
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      const nextKey = TAB_KEYS[nextIndex];
      setActiveTab(nextKey);
      tabRefs.current[nextKey]?.focus();
    }
  };

  return (
    <div
      className={`spds-workspace ${printPreview ? 'spds-workspace--print-preview' : ''} ${
        plainLanguage ? 'spds-workspace--plain' : ''
      }`}
    >
      <a className="spds-skip-link" href="#spds-main">
        {copy.skipLink}
      </a>
      <div className="spds-sr-only" aria-live="polite">
        {liveAnnouncement}
      </div>

      <div className="spds-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          badgeText={copy.badge}
          badgeType="warning"
          align="left"
          maxWidth="840px"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'State PDS Stock Allocation & Exception Monitor' },
          ]}
          title={copy.title}
          subtitle={copy.subtitle}
        >
          <div className="spds-toolbar spds-no-print" role="toolbar" aria-label="Workspace display controls">
            <div className="spds-inline-controls" role="group" aria-label="Language selection">
              {SUPPORTED_LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  className={`spds-btn ${language === lang.code ? 'spds-btn--primary' : 'spds-btn--ghost'} spds-btn--sm`}
                  aria-pressed={language === lang.code}
                  onClick={() => setLanguage(lang.code)}
                >
                  {lang.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              className={`spds-btn ${plainLanguage ? 'spds-btn--primary' : 'spds-btn--ghost'} spds-btn--sm`}
              aria-pressed={plainLanguage}
              onClick={() => setPlainLanguage((prev) => !prev)}
            >
              {plainLanguage ? copy.plainToggleOn : copy.plainToggleOff}
            </button>

            <button
              type="button"
              className="spds-btn spds-btn--ghost spds-btn--sm"
              aria-pressed={printPreview}
              onClick={() => setPrintPreview((prev) => !prev)}
            >
              {printPreview ? copy.printPreviewOn : copy.printPreviewOff}
            </button>

            {printPreview && (
              <button
                type="button"
                className="spds-btn spds-btn--primary spds-btn--sm"
                onClick={() => {
                  if (typeof window !== 'undefined' && typeof window.print === 'function') {
                    window.print();
                  }
                }}
              >
                {copy.printNow}
              </button>
            )}
          </div>
        </StandardPageHeader>

        <section className="spds-banner spds-banner--warn spds-disclaimer" role="note" aria-labelledby="spds-disclaimer-title">
          <h2 id="spds-disclaimer-title">{copy.disclaimerTitle}</h2>
          <p>{copy.disclaimerBody}</p>
          <p className="spds-meta-line">
            Reference catalog date: <strong>{referenceDate}</strong> · Local storage mode:{' '}
            <strong>{storageMode}</strong> · Saved local exception drafts:{' '}
            <strong>{workspace.savedExceptions.length}</strong>
          </p>
        </section>

        {isOffline && (
          <div className="spds-banner spds-banner--danger" role="alert">
            <strong>Offline / Poor Network:</strong> {copy.offlineBanner}
          </div>
        )}

        {workspace.lastRecoveredFromCorrupt && (
          <div className="spds-banner spds-banner--warn" role="status">
            Saved browser data was unreadable or outdated and has been reset safely. You can continue using the workspace normally.
          </div>
        )}

        {showRecoveryBanner && (
          <div className="spds-banner spds-banner--info spds-recovery-bar spds-no-print" role="status">
            <div>
              <strong>{copy.resumeTitle}:</strong> Step {workspace.draft.activeStep}
              {workspace.draft.stateCode ? ` · ${workspace.draft.stateCode}` : ''}
              {workspace.draft.maskedFpsCode ? ` · ${workspace.draft.maskedFpsCode}` : ''}
              {workspace.draft.updatedAt ? ` · Saved ${workspace.draft.updatedAt}` : ''}
            </div>
            <div className="spds-inline-controls">
              <button
                type="button"
                className="spds-btn spds-btn--primary spds-btn--sm"
                onClick={() => {
                  setActiveTab('workflow');
                  setShowRecoveryBanner(false);
                }}
              >
                {copy.resumeBtn}
              </button>
              <button type="button" className="spds-btn spds-btn--ghost spds-btn--sm" onClick={handleResetDraft}>
                {copy.discardBtn}
              </button>
            </div>
          </div>
        )}

        {effectiveLoadState === 'loading' ? (
          <LoadingState title={copy.loadingTitle} message={copy.loadingMsg} />
        ) : effectiveLoadState === 'error' ? (
          <ErrorState
            title={copy.errorTitle}
            message={loadErrorMessage || copy.errorMsg}
            onRetry={handleRetryLoad}
            retryCount={retryCount}
            maxRetries={3}
          />
        ) : (
          <main id="spds-main">
            <div className="spds-tablist spds-no-print" role="tablist" aria-label="PDS monitor sections">
              {TAB_KEYS.map((key, index) => {
                const selected = activeTab === key;
                return (
                  <button
                    key={key}
                    ref={(el) => {
                      tabRefs.current[key] = el;
                    }}
                    id={`spds-tab-${key}`}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-controls={`spds-panel-${key}`}
                    tabIndex={selected ? 0 : -1}
                    className={`spds-tab ${selected ? 'is-active' : ''}`}
                    onClick={() => setActiveTab(key)}
                    onKeyDown={(e) => handleTabKeyDown(e, index)}
                  >
                    {copy.tabs[key]}
                  </button>
                );
              })}
            </div>

            <div
              id={`spds-panel-${activeTab}`}
              role="tabpanel"
              aria-labelledby={`spds-tab-${activeTab}`}
              className="spds-tabpanel"
            >
              {activeTab === 'overview' && (
                <OverviewAndAuthorityPanel
                  language={language}
                  plainLanguage={plainLanguage}
                  copy={copy}
                  onStartWorkflow={() => setActiveTab('workflow')}
                />
              )}

              {activeTab === 'directory' && (
                <DirectoryAndSummariesPanel
                  records={allRecords}
                  copy={copy}
                  onPrefillWorkflow={handlePrefillWorkflow}
                  referenceDate={referenceDate}
                />
              )}

              {activeTab === 'workflow' && (
                <WorkflowPanels
                  language={language}
                  copy={copy}
                  draft={workspace.draft}
                  savedExceptions={workspace.savedExceptions}
                  allRecords={allRecords}
                  sessionOnly={sessionOnly}
                  onToggleSessionOnly={handleToggleSessionOnly}
                  onUpdateDraft={handleUpdateDraft}
                  onSaveException={handleSaveException}
                  onTransitionStatus={handleTransitionStatus}
                  onResetDraft={handleResetDraft}
                  onPurgeAll={handlePurgeAll}
                  onTogglePrintPreview={() => setPrintPreview((prev) => !prev)}
                  referenceDate={referenceDate}
                />
              )}

              {activeTab === 'documents' && (
                <DocumentsAndVersionsPanel referenceDate={referenceDate} />
              )}

              {activeTab === 'review' && (
                <AdminReviewPanel
                  submissions={workspace.publicSubmissions}
                  auditEvents={workspace.adminAuditEvents}
                  catalogRecords={allRecords}
                  onAddSubmission={handleAddSubmission}
                  onApplyReviewDecision={handleApplyReviewDecision}
                  referenceDate={referenceDate}
                />
              )}
            </div>
          </main>
        )}
      </div>
    </div>
  );
}
