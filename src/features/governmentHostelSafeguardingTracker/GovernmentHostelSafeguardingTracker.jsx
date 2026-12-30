/**
 * @file GovernmentHostelSafeguardingTracker.jsx
 * @description Main accessible, multilingual, responsive workspace for the
 * Government Hostel Resident Safeguarding, Inspection Findings and Corrective
 * Action Tracker (#5795).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import { MODULE_META, SOURCE_DOCUMENTS } from './catalog.js';
import {
  buildEnrichedRecords,
  createLocalFollowUpNote,
  transitionLocalNoteStatus,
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
  DocumentsAndVersionsPanel,
  DirectoryAndSummariesPanel,
  OverviewAndAuthorityPanel,
} from './DirectoryAndDocsPanels.jsx';
import WorkflowPanels from './WorkflowPanels.jsx';
import AdminReviewPanel from './AdminReviewPanel.jsx';
import './workspace.css';

const TAB_KEYS = ['overview', 'directory', 'workflow', 'documents', 'review'];

export default function GovernmentHostelSafeguardingTracker({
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
  const [recoveredFromCorruption] = useState(() => Boolean(initialLoad.recoveredFromCorruption));
  const [showRecoveryBanner, setShowRecoveryBanner] = useState(() =>
    hasRecoverableDraft(initialLoad.state.draft),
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

  const allRecords = useMemo(
    () => buildEnrichedRecords({ referenceDate }),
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
      checked ? 'Switched to session-only memory mode.' : 'Browser local draft saving enabled.',
      checked,
    );
  };

  const handleSaveNote = () => {
    const res = createLocalFollowUpNote(workspace.draft, {
      existingNotes: workspace.savedNotes,
      documents: SOURCE_DOCUMENTS,
    });
    if (!res.ok) return res;
    persistWorkspace(
      {
        ...workspace,
        draft: { ...workspace.draft, activeStep: 5, updatedAt: new Date().toISOString() },
        savedNotes: [res.record, ...workspace.savedNotes],
      },
      `Saved local follow-up note ${res.record.id}.`,
    );
    setShowRecoveryBanner(false);
    return res;
  };

  const handleTransitionNote = (recordId, nextStatus, noteText) => {
    let message = '';
    const nextList = workspace.savedNotes.map((rec) => {
      if (rec.id !== recordId) return rec;
      const res = transitionLocalNoteStatus(rec, nextStatus, { note: noteText });
      if (res.ok) {
        message = `Updated local note ${recordId} status to ${nextStatus}.`;
        return res.record;
      }
      message = res.error;
      return rec;
    });
    persistWorkspace({ ...workspace, savedNotes: nextList }, message);
  };

  const handlePrefillWorkflow = (rec) => {
    const nextDraft = {
      ...workspace.draft,
      activeStep: 2,
      stateCode: rec.stateCode || '',
      district: rec.district || '',
      municipalityOrBlock: rec.municipalityOrBlock || '',
      authorityId: rec.authorityId || '',
      hostelCategory: rec.hostelCategory || 'sc_st_welfare_hostel',
      maskedFacilityCode: rec.maskedFacilityCode || '',
      linkedDocumentIds: [...(rec.sourceDocumentIds || [])],
      updatedAt: new Date().toISOString(),
    };
    persistWorkspace(
      { ...workspace, draft: nextDraft },
      `Loaded ${rec.maskedFacilityCode} context into safeguarding workflow.`,
    );
    setActiveTab('workflow');
    setShowRecoveryBanner(false);
  };

  const handleResetDraft = () => {
    persistWorkspace({ ...workspace, draft: createEmptyDraft() }, 'Started a fresh empty draft.');
    setShowRecoveryBanner(false);
  };

  const handlePurgeAll = () => {
    const cleared = clearWorkspaceState();
    setWorkspace(cleared);
    setStorageMode(sessionOnly ? 'session' : 'localStorage');
    setShowRecoveryBanner(false);
    setLiveAnnouncement('All locally stored hostel tracker data deleted.');
  };

  const handleAddSubmission = (submission) => {
    persistWorkspace(
      {
        ...workspace,
        publicSubmissions: [submission, ...workspace.publicSubmissions],
      },
      `Queued public-info proposal ${submission.submissionId} for admin review.`,
    );
  };

  const handleApplyDecision = (updatedSubmission, auditEvent) => {
    const nextSubs = workspace.publicSubmissions.map((sub) =>
      sub.submissionId === updatedSubmission.submissionId ? updatedSubmission : sub,
    );
    persistWorkspace(
      {
        ...workspace,
        publicSubmissions: nextSubs,
        reviewAuditLog: [auditEvent, ...workspace.reviewAuditLog],
      },
      `Recorded review decision ${auditEvent.decision} for ${updatedSubmission.submissionId}.`,
    );
  };

  const handleRetryLoad = () => {
    setRetryCount((c) => c + 1);
    setLoadErrorMessage('');
    setLoadState('ready');
    setLiveAnnouncement('Tracker records reloaded.');
  };

  const handlePrintToggle = () => {
    setPrintPreview((prev) => !prev);
    if (typeof window !== 'undefined' && typeof window.print === 'function' && !printPreview) {
      try {
        window.print();
      } catch {
        // Ignore print dialog failures in headless/restricted environments
      }
    }
  };

  const handleTabKeyDown = (e, currentKey) => {
    const idx = TAB_KEYS.indexOf(currentKey);
    let nextIdx;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % TAB_KEYS.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = TAB_KEYS.length - 1;
    else return;
    e.preventDefault();
    const targetKey = TAB_KEYS[nextIdx];
    setActiveTab(targetKey);
    const el = tabRefs.current[targetKey];
    if (el && typeof el.focus === 'function') el.focus();
  };

  return (
    <div className={`ghst-workspace${printPreview ? ' ghst-workspace--print-preview' : ''}`}>
      <a href="#ghst-main-content" className="ghst-skip-link">{copy.skipLink}</a>

      <div className="ghst-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          badgeText={copy.badge}
          badgeType="warning"
          align="left"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Hostel Safeguarding Tracker' },
          ]}
          title={copy.title}
          subtitle={copy.subtitle}
        >
          <div className="ghst-toolbar" aria-label="Display controls">
            <label className="ghst-toolbar-select" htmlFor="ghst-lang-select">
              <span>{copy.languageLabel}</span>
              <select
                id="ghst-lang-select"
                className="ghst-select ghst-select--compact"
                value={language}
                onChange={(e) => {
                  setLanguage(e.target.value);
                  setLiveAnnouncement(
                    e.target.value === 'hi' ? 'भाषा हिन्दी में बदली गई।' : 'Language switched to English.',
                  );
                }}
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.nativeLabel}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              className="ghst-btn ghst-btn--secondary"
              aria-pressed={plainLanguage}
              onClick={() => setPlainLanguage((p) => !p)}
            >
              {plainLanguage ? copy.detailedToggleLabel : copy.plainToggleLabel}
            </button>

            <button
              type="button"
              className="ghst-btn ghst-btn--secondary"
              onClick={handlePrintToggle}
            >
              {printPreview ? copy.exitPrintButton : copy.printButton}
            </button>
          </div>
        </StandardPageHeader>

        <div className="ghst-sr-only" aria-live="polite" aria-atomic="true">
          {liveAnnouncement}
        </div>

        {isOffline && (
          <div className="ghst-alert ghst-alert--warn" role="alert">
            <strong className="ghst-alert__title">{copy.offlineTitle}</strong>
            <p>{copy.offlineBody}</p>
          </div>
        )}

        <main id="ghst-main-content" className="ghst-stack">
          {effectiveLoadState === 'loading' && (
            <LoadingState title={copy.loadingTitle} message={copy.loadingMessage} />
          )}

          {effectiveLoadState === 'error' && (
            <ErrorState
              title={copy.errorTitle}
              message={sanitizePublicError(
                loadErrorMessage || 'Could not retrieve reference catalog state. Please retry.',
              )}
              onRetry={handleRetryLoad}
              retryLabel={copy.retryLabel}
              retryCount={retryCount}
              maxRetries={3}
            />
          )}

          {effectiveLoadState === 'ready' && (
            <>
              <div className="ghst-tablist" role="tablist" aria-label="Hostel safeguarding tracker sections">
                {TAB_KEYS.map((key) => {
                  const selected = activeTab === key;
                  return (
                    <button
                      key={key}
                      id={`ghst-tab-${key}`}
                      ref={(el) => {
                        tabRefs.current[key] = el;
                      }}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      aria-controls={`ghst-panel-${key}`}
                      tabIndex={selected ? 0 : -1}
                      className={`ghst-tab${selected ? ' ghst-tab--active' : ''}`}
                      onClick={() => setActiveTab(key)}
                      onKeyDown={(e) => handleTabKeyDown(e, key)}
                    >
                      {copy.tabs[key]}
                    </button>
                  );
                })}
              </div>

              <div
                id={`ghst-panel-${activeTab}`}
                role="tabpanel"
                aria-labelledby={`ghst-tab-${activeTab}`}
              >
                {activeTab === 'overview' && (
                  <OverviewAndAuthorityPanel
                    copy={copy}
                    language={language}
                    plainLanguage={plainLanguage}
                    onSelectTab={setActiveTab}
                  />
                )}
                {activeTab === 'directory' && (
                  <DirectoryAndSummariesPanel
                    allRecords={allRecords}
                    copy={copy}
                    language={language}
                    onPrefillWorkflow={handlePrefillWorkflow}
                    onAnnounce={setLiveAnnouncement}
                  />
                )}
                {activeTab === 'workflow' && (
                  <WorkflowPanels
                    copy={copy}
                    language={language}
                    draft={workspace.draft}
                    savedNotes={workspace.savedNotes}
                    storageMode={storageMode}
                    sessionOnly={sessionOnly}
                    showRecoveryBanner={showRecoveryBanner}
                    recoveredFromCorruption={recoveredFromCorruption}
                    onUpdateDraft={handleUpdateDraft}
                    onToggleSessionOnly={handleToggleSessionOnly}
                    onDismissRecovery={() => setShowRecoveryBanner(false)}
                    onResetDraft={handleResetDraft}
                    onSaveNote={handleSaveNote}
                    onTransitionNote={handleTransitionNote}
                    onPurgeAll={handlePurgeAll}
                    onPrintView={handlePrintToggle}
                  />
                )}
                {activeTab === 'documents' && (
                  <DocumentsAndVersionsPanel copy={copy} />
                )}
                {activeTab === 'review' && (
                  <AdminReviewPanel
                    copy={copy}
                    submissions={workspace.publicSubmissions}
                    auditLog={workspace.reviewAuditLog}
                    onAddSubmission={handleAddSubmission}
                    onApplyDecision={handleApplyDecision}
                  />
                )}
              </div>
            </>
          )}
        </main>

        <footer className="ghst-footer">
          <p className="ghst-small ghst-muted">
            {copy.footerOwnership} · Reference Snapshot: {referenceDate} · Schema v{MODULE_META.catalogVersion}
          </p>
        </footer>
      </div>
    </div>
  );
}
