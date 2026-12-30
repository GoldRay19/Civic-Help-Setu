import { useEffect, useMemo, useRef, useState } from 'react';
import {
  buildDocumentChecklist,
  resolveJurisdictionRoute,
  validateAuditDraft,
} from './engine.js';
import { sanitizeAuditDraftForStorage } from './privacy.js';
import {
  MAX_LOCAL_DRAFTS,
  REFERENCE_DATE_ISO,
  RELATED_ISSUES,
  SCOPE_DISCLAIMER,
  createDefaultPortalState,
} from './schema.js';
import { clearPortalState, loadPortalState, savePortalState } from './storage.js';
import {
  AuthorityMatrixPanel,
  GuidedWorkflowPanel,
  LocalDraftsPanel,
  SourcesAndReliabilityPanel,
} from './WorkspacePanels.jsx';
import './workspace.css';

const TABS = Object.freeze([
  { id: 'workflow', label: 'Guided Workflow' },
  { id: 'authorities', label: 'Authorities & Escalation' },
  { id: 'drafts', label: 'Local Audit Drafts' },
  { id: 'sources', label: 'Sources & Corrections' },
]);

function readInitialOnlineStatus() {
  if (typeof navigator === 'undefined' || typeof navigator.onLine !== 'boolean') {
    return true;
  }
  return navigator.onLine;
}

export default function PublicTransportAccessibilityBarrierPortal({
  initialLoading = false,
  referenceDate = REFERENCE_DATE_ISO,
}) {
  const [hydrated] = useState(() => loadPortalState());
  const [portalState, setPortalState] = useState(() => hydrated.state);
  const [storageBackend, setStorageBackend] = useState(() => hydrated.backend);
  const [errorMessage, setErrorMessage] = useState(() => hydrated.error);
  const [statusMessage, setStatusMessage] = useState('');
  const [isOnline, setIsOnline] = useState(() => readInitialOnlineStatus());
  const [isRefreshingSources, setIsRefreshingSources] = useState(Boolean(initialLoading));
  const [currentReferenceDate, setCurrentReferenceDate] = useState(referenceDate);

  const tabRefs = useRef([]);
  const refreshTimerRef = useRef(null);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setStatusMessage('Connection restored. External official links can now be opened.');
    };
    const handleOffline = () => {
      setIsOnline(false);
      setStatusMessage(
        'Offline mode active. Guided workflow, checklists, and local drafts continue working in this browser.',
      );
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (refreshTimerRef.current) {
        clearTimeout(refreshTimerRef.current);
      }
    };
  }, []);

  const persistState = (nextState) => {
    setPortalState(nextState);
    const result = savePortalState(nextState);
    setStorageBackend(result.backend);
    if (result.error) {
      setErrorMessage(result.error);
    }
    return result;
  };

  const resolution = useMemo(
    () => resolveJurisdictionRoute(portalState.answers, currentReferenceDate),
    [portalState.answers, currentReferenceDate],
  );

  const checklist = useMemo(
    () => buildDocumentChecklist(portalState.answers),
    [portalState.answers],
  );

  const handleAnswerChange = (field, value) => {
    const next = {
      ...portalState,
      answers: {
        ...portalState.answers,
        [field]: value,
      },
    };
    persistState(next);
    setStatusMessage('Jurisdiction routing updated.');
  };

  const handleToggleDocument = (docId) => {
    const exists = portalState.checkedDocumentIds.includes(docId);
    const nextChecked = exists
      ? portalState.checkedDocumentIds.filter((id) => id !== docId)
      : [...portalState.checkedDocumentIds, docId];
    persistState({
      ...portalState,
      checkedDocumentIds: nextChecked,
    });
    setStatusMessage(exists ? 'Checklist item unchecked.' : 'Checklist item marked ready.');
  };

  const handleSelectStage = (stageId) => {
    persistState({
      ...portalState,
      activeStageId: stageId,
    });
  };

  const handleTabChange = (tabId, focusTab = false) => {
    persistState({
      ...portalState,
      activeTab: tabId,
    });
    if (focusTab) {
      const idx = TABS.findIndex((t) => t.id === tabId);
      if (idx >= 0 && tabRefs.current[idx]) {
        tabRefs.current[idx].focus();
      }
    }
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = -1;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;

    if (nextIndex >= 0) {
      event.preventDefault();
      handleTabChange(TABS[nextIndex].id, true);
    }
  };

  const handleSaveDraft = (candidate) => {
    if (portalState.drafts.length >= MAX_LOCAL_DRAFTS) {
      setErrorMessage(
        `Local draft limit (${MAX_LOCAL_DRAFTS}) reached. Delete an older draft before adding another.`,
      );
      return null;
    }

    const validation = validateAuditDraft(candidate, currentReferenceDate);
    if (!validation.isValid) {
      setErrorMessage('Draft validation failed. Fix highlighted fields before saving.');
      return null;
    }

    const sanitized = sanitizeAuditDraftForStorage({
      ...candidate,
      id: `ptabp-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      updatedAt: new Date().toISOString(),
    });

    const nextDrafts = [sanitized, ...portalState.drafts];
    persistState({
      ...portalState,
      drafts: nextDrafts,
    });
    setErrorMessage(null);
    setStatusMessage('Local barrier audit draft saved in this browser only.');
    return sanitized;
  };

  const handleDeleteDraft = (draftId) => {
    const nextDrafts = portalState.drafts.filter((d) => d.id !== draftId);
    persistState({
      ...portalState,
      drafts: nextDrafts,
    });
    setStatusMessage('Local draft deleted.');
  };

  const handleClearAllDrafts = () => {
    persistState({
      ...portalState,
      drafts: [],
    });
    setStatusMessage('All local drafts cleared.');
  };

  const handleResetSession = () => {
    if (refreshTimerRef.current) {
      clearTimeout(refreshTimerRef.current);
      refreshTimerRef.current = null;
    }
    const cleared = clearPortalState();
    const defaults = createDefaultPortalState();
    setPortalState(defaults);
    setStorageBackend(cleared.backend || 'memory');
    setIsRefreshingSources(false);
    setCurrentReferenceDate(referenceDate);
    setErrorMessage(cleared.error || null);
    setStatusMessage('Local portal session reset to safe defaults.');
  };

  const handleRefreshSources = () => {
    setIsRefreshingSources(true);
    setStatusMessage('Re-checking local official source metadata and freshness thresholds.');
    if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    refreshTimerRef.current = setTimeout(() => {
      setCurrentReferenceDate(referenceDate);
      setIsRefreshingSources(false);
      setStatusMessage('Local source freshness check complete.');
    }, 250);
  };

  return (
    <main className="ptabp-shell" aria-labelledby="ptabp-page-title">
      <div className="ptabp-container">
        <header className="ptabp-hero">
          <div className="ptabp-hero__eyebrow">
            <span>Civic Help Setu</span>
            <span aria-hidden="true">·</span>
            <span>Issues {RELATED_ISSUES.map((n) => `#${n}`).join(', ')}</span>
            <span aria-hidden="true">·</span>
            <span>Independent navigation aid</span>
          </div>
          <h1 id="ptabp-page-title">
            Public Transport Accessibility Audit and Barrier Resolution Portal
          </h1>
          <p className="ptabp-hero__lead">
            Navigate central, state, district, and local-body accessibility authorities, verify
            rule versions and source freshness at point of use, prepare privacy-safe evidence
            packets, and plan safe escalations without exposing sensitive personal data.
          </p>

          <div className="ptabp-disclaimer" role="note" aria-label="Scope and non-government notice">
            <strong>{SCOPE_DISCLAIMER.heading}</strong>
            <p>{SCOPE_DISCLAIMER.body}</p>
            <p className="ptabp-disclaimer__emergency">{SCOPE_DISCLAIMER.emergencyNote}</p>
          </div>
        </header>

        {!isOnline && (
          <div className="ptabp-callout ptabp-callout--outdated" role="alert">
            <strong>You are currently offline</strong>
            <p>
              The guided workflow, authority matrix, checklist, and local audit drafts remain
              available offline using cached data. External official government links require an
              active internet connection.
            </p>
          </div>
        )}

        {errorMessage && (
          <div className="ptabp-callout ptabp-callout--error" role="alert">
            <div className="ptabp-card__header--row">
              <div>
                <strong>Notice / recoverable error</strong>
                <p>{errorMessage}</p>
              </div>
              <div className="ptabp-actions-row">
                <button type="button" className="ptabp-btn ptabp-btn--small" onClick={handleResetSession}>
                  Reset to defaults
                </button>
                <button
                  type="button"
                  className="ptabp-btn ptabp-btn--small"
                  onClick={() => setErrorMessage(null)}
                >
                  Dismiss
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="ptabp-status-strip">
          <span>
            Storage: <strong>{storageBackend === 'localStorage' ? 'Browser local only' : 'In-memory fallback'}</strong>
          </span>
          <span>
            Connectivity: <strong>{isOnline ? 'Online' : 'Offline'}</strong>
          </span>
          <span>
            State profile: <strong>{resolution.state.name}</strong>
          </span>
          <span>
            Saved drafts: <strong>{portalState.drafts.length}</strong>
          </span>
        </div>

        <nav
          className="ptabp-tablist"
          role="tablist"
          aria-label="Portal sections"
        >
          {TABS.map((tab, index) => {
            const active = portalState.activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                id={`ptabp-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls={`ptabp-panel-${tab.id}`}
                tabIndex={active ? 0 : -1}
                className={`ptabp-tab ${active ? 'is-active' : ''}`}
                onClick={() => handleTabChange(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        <div className="ptabp-sr-only" role="status" aria-live="polite" aria-atomic="true">
          {statusMessage}
        </div>

        {isRefreshingSources && portalState.activeTab !== 'sources' ? (
          <div className="ptabp-card ptabp-loading" role="status" aria-busy="true">
            Loading jurisdiction workflow and verifying source metadata…
          </div>
        ) : (
          <section
            id={`ptabp-panel-${portalState.activeTab}`}
            role="tabpanel"
            aria-labelledby={`ptabp-tab-${portalState.activeTab}`}
            tabIndex={0}
            className="ptabp-panel"
          >
            {portalState.activeTab === 'workflow' && (
              <GuidedWorkflowPanel
                answers={portalState.answers}
                onAnswerChange={handleAnswerChange}
                resolution={resolution}
                checkedDocumentIds={portalState.checkedDocumentIds}
                onToggleDocument={handleToggleDocument}
                checklist={checklist}
                activeStageId={portalState.activeStageId}
                onSelectStage={handleSelectStage}
                onJumpToDrafts={() => handleTabChange('drafts', true)}
              />
            )}

            {portalState.activeTab === 'authorities' && (
              <AuthorityMatrixPanel resolution={resolution} />
            )}

            {portalState.activeTab === 'drafts' && (
              <LocalDraftsPanel
                drafts={portalState.drafts}
                resolution={resolution}
                checkedDocumentIds={portalState.checkedDocumentIds}
                onSaveDraft={handleSaveDraft}
                onDeleteDraft={handleDeleteDraft}
                onClearAllDrafts={handleClearAllDrafts}
                onAnnounce={setStatusMessage}
                onReportError={setErrorMessage}
                referenceDate={currentReferenceDate}
                validateDraftFn={validateAuditDraft}
              />
            )}

            {portalState.activeTab === 'sources' && (
              <SourcesAndReliabilityPanel
                onAnnounce={setStatusMessage}
                onReportError={setErrorMessage}
                onRefreshSources={handleRefreshSources}
                isRefreshing={isRefreshingSources}
                referenceDate={currentReferenceDate}
              />
            )}
          </section>
        )}

        <footer className="ptabp-footer">
          <p>
            All drafts stay inside your browser unless exported manually. Sources are checked on a
            180-day review cycle (reference date: {currentReferenceDate}). Found a stale, missing,
            or conflicting official link? Use the <strong>Sources &amp; Corrections</strong> tab to
            prepare a privacy-scrubbed report.
          </p>
          <button type="button" className="ptabp-btn ptabp-btn--small" onClick={handleResetSession}>
            Clear local session data
          </button>
        </footer>
      </div>
    </main>
  );
}
