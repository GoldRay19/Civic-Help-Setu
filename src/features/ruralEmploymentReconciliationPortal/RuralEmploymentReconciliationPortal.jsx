/**
 * @file RuralEmploymentReconciliationPortal.jsx
 * @description Main accessible, responsive, offline-resilient workspace for the
 * State Rural Employment Work Demand, Muster Roll and Wage Delay Reconciliation
 * Portal (Issue #5796).
 *
 * Reuses repository-shared utilities and `publicEmploymentGuaranteeGuide`
 * catalog/privacy/freshness modules without duplicating existing services.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  NON_OFFICIAL_DISCLAIMER,
  NOTICE_DOCUMENTS,
  PRIVACY_NOTICE,
  RECONCILIATION_RECORDS,
  STATUTORY_TRANSITION_NOTE,
} from './catalog.js';
import { applyLocalOverrides, transitionSubmissionStatus } from './engine.js';
import {
  AdminReviewPanel,
  DirectoryPanel,
  DocumentsPanel,
  SummaryPanel,
  WorkflowPanel,
} from './PortalPanels.jsx';
import { DEFAULT_REFERENCE_DATE } from './schemas.js';
import {
  clearPortalState,
  DEFAULT_WORKFLOW_VALUES,
  loadPortalState,
  savePortalState,
} from './storage.js';
import { getPortalCopy, LANGUAGE_META } from './translations.js';
import './portal.css';

const TAB_KEYS = ['directory', 'documents', 'workflow', 'summary', 'admin'];
const NETWORK_MODES = ['normal', 'loading', 'offline', 'error'];

export default function RuralEmploymentReconciliationPortal({
  initialTab = 'directory',
  initialNetworkMode = 'normal',
  storageAdapter = undefined,
  referenceDate = DEFAULT_REFERENCE_DATE,
  initialRecords = RECONCILIATION_RECORDS,
  initialDocuments = NOTICE_DOCUMENTS,
}) {
  const [boot] = useState(() => loadPortalState(storageAdapter));
  const [state, setState] = useState(boot.state);
  const [recoveredBannerVisible, setRecoveredBannerVisible] = useState(boot.recoveredSession);
  const [storageWarning, setStorageWarning] = useState(boot.warning);
  const [activeTab, setActiveTab] = useState(
    TAB_KEYS.includes(initialTab) ? initialTab : 'directory'
  );
  const [networkMode, setNetworkMode] = useState(
    NETWORK_MODES.includes(initialNetworkMode) ? initialNetworkMode : 'normal'
  );
  const [browserOffline, setBrowserOffline] = useState(() =>
    typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean'
      ? !navigator.onLine
      : false
  );
  const [announcement, setAnnouncement] = useState('');
  const tabRefs = useRef([]);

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

  const persist = useCallback(
    (updater) => {
      setState((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        const result = savePortalState(next, storageAdapter);
        if (result.warning) setStorageWarning(result.warning);
        return result.state;
      });
    },
    [storageAdapter]
  );

  const copy = useMemo(() => getPortalCopy(state.language), [state.language]);
  const langMeta = new Map(Object.entries(LANGUAGE_META)).get(state.language) || LANGUAGE_META.en;
  const isOffline = browserOffline || networkMode === 'offline';

  const mergedRecords = useMemo(
    () => applyLocalOverrides(initialRecords, state.localRecordOverrides),
    [initialRecords, state.localRecordOverrides]
  );

  const handleTabKeyDown = (event, idx) => {
    let nextIdx = null;
    if (event.key === 'ArrowRight') nextIdx = (idx + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIdx = 0;
    else if (event.key === 'End') nextIdx = TAB_KEYS.length - 1;
    if (nextIdx !== null) {
      event.preventDefault();
      setActiveTab(TAB_KEYS[nextIdx]);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  const handleUpdateDraft = (partialDraft) => {
    const nowIso = new Date().toISOString();
    persist((prev) => ({
      ...prev,
      draft: {
        ...prev.draft,
        draftId: prev.draft.draftId || `draft-${Date.now().toString(36)}`,
        currentStep: partialDraft.currentStep,
        completedSteps: partialDraft.completedSteps,
        lastSavedAt: nowIso,
        inProgress: true,
        values: partialDraft.values,
      },
    }));
  };

  const handleStartFreshDraft = () => {
    setRecoveredBannerVisible(false);
    persist((prev) => ({
      ...prev,
      draft: {
        draftId: null,
        currentStep: 1,
        completedSteps: [],
        lastSavedAt: null,
        inProgress: false,
        values: { ...DEFAULT_WORKFLOW_VALUES },
      },
    }));
    setAnnouncement('Started a fresh local reconciliation draft.');
  };

  const handleAddSubmission = (entry) => {
    const nowIso = new Date().toISOString();
    const newSub = {
      id: `sub-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      title: entry.title,
      authorityId: entry.authorityId,
      stateId: entry.stateId,
      district: entry.district,
      recordType: entry.recordType,
      referenceCode: entry.referenceCode,
      sourceUrl: entry.sourceUrl,
      publicationDate: entry.publicationDate,
      summary: entry.summary,
      status: entry.status,
      submittedByRole: state.activeRole,
      submittedAt: nowIso,
      events: [
        {
          eventId: `ev-${Date.now().toString(36)}`,
          timestamp: nowIso,
          sourceType: 'citizen_entered_draft',
          sourceRef: entry.referenceCode || 'Local portal submission',
          actorRole: state.activeRole,
          statusLabel:
            entry.status === 'duplicate_suspected'
              ? 'Flagged Duplicate on Submission'
              : 'Submitted for Local Review',
          summary:
            entry.duplicatesFound > 0
              ? `Flagged automatically with ${entry.duplicatesFound} potential duplicate match(es).`
              : 'Added to local-only review queue for verification.',
          isLiveGovStatus: false,
        },
      ],
    };
    persist((prev) => ({
      ...prev,
      submissions: [newSub, ...prev.submissions],
    }));
  };

  const handleTransitionSubmission = (submissionId, nextStatus, note) => {
    const target = state.submissions.find((s) => s.id === submissionId);
    const result = transitionSubmissionStatus({
      submission: target,
      roleId: state.activeRole,
      nextStatus,
      note,
    });
    if (!result.ok) return result;
    persist((prev) => ({
      ...prev,
      submissions: prev.submissions.map((s) => (s.id === submissionId ? result.submission : s)),
    }));
    setAnnouncement(`Submission status updated locally to ${nextStatus.replace(/_/g, ' ')}.`);
    return result;
  };

  const handleClearLocal = () => {
    const reset = clearPortalState(storageAdapter);
    setState(reset);
    setRecoveredBannerVisible(false);
    setStorageWarning(null);
    setAnnouncement('All local drafts, role selections, and staged submissions were cleared.');
  };

  const getTabLabel = (key) => new Map(Object.entries(copy.tabs)).get(key) || key;

  return (
    <div className="rerp-root">
      <a href="#rerp-main" className="rerp-skip-link">
        {copy.skipLink}
      </a>

      <div className="rerp-sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      <header className="rerp-header">
        <div className="rerp-header__top">
          <div className="rerp-badges">
            <span className="rerp-chip rerp-chip--issue">Issue #5796</span>
            <span className="rerp-chip">{copy.chips.independent}</span>
            <span className="rerp-chip">{copy.chips.noLive}</span>
            <span className="rerp-chip">{copy.chips.localOnly}</span>
            {isOffline && <span className="rerp-chip rerp-chip--offline">Offline mode</span>}
          </div>

          <div className="rerp-header__controls">
            <div className="rerp-inline-field">
              <label htmlFor="rerp-lang-select">{copy.languageLabel}</label>
              <select
                id="rerp-lang-select"
                value={state.language}
                onChange={(e) => persist((prev) => ({ ...prev, language: e.target.value }))}
              >
                {Object.values(LANGUAGE_META).map((meta) => (
                  <option key={meta.code} value={meta.code}>
                    {meta.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="rerp-inline-field">
              <label htmlFor="rerp-network-select">{copy.networkModeLabel}</label>
              <select
                id="rerp-network-select"
                value={networkMode}
                onChange={(e) => setNetworkMode(e.target.value)}
              >
                <option value="normal">Normal</option>
                <option value="loading">Simulate loading</option>
                <option value="offline">Simulate offline</option>
                <option value="error">Simulate error</option>
              </select>
            </div>

            <button
              type="button"
              className="rerp-btn rerp-btn--small"
              onClick={() => typeof window !== 'undefined' && window.print?.()}
            >
              {copy.printView}
            </button>
            <button
              type="button"
              className="rerp-btn rerp-btn--small rerp-btn--danger"
              onClick={handleClearLocal}
            >
              {copy.clearLocal}
            </button>
          </div>
        </div>

        <h1>{copy.title}</h1>
        <p className="rerp-subtitle">{copy.subtitle}</p>
        <p className="rerp-related-nav">
          Related tools:{' '}
          <Link to="/learn/public-employment-guarantee-job-card-wage-delay-guide">
            Job Card & Wage Delay Guide (#7299)
          </Link>{' '}
          · <Link to="/mgnrega-evidence">MGNREGA Evidence Builder</Link> ·{' '}
          <Link to="/learn/social-audit-finding-follow-up-corrective-action-register">
            Social Audit Follow-Up Register (#6952)
          </Link>
        </p>

        {isOffline && (
          <div className="rerp-callout rerp-callout--warning" role="status">
            {copy.offlineBanner}
          </div>
        )}
        {langMeta.notice && (
          <div className="rerp-callout rerp-callout--info" role="note">
            {langMeta.notice}
          </div>
        )}
        {storageWarning && (
          <div className="rerp-callout rerp-callout--warning" role="status">
            {storageWarning}
          </div>
        )}

        <div className="rerp-disclaimer" role="note">
          <p>
            <strong>Independent Platform Notice:</strong> {NON_OFFICIAL_DISCLAIMER}
          </p>
          <p>
            <strong>Statutory Transition Note ({STATUTORY_TRANSITION_NOTE.effectiveDate}):</strong>{' '}
            {STATUTORY_TRANSITION_NOTE.summary}
          </p>
          <p>
            <strong>Privacy by Design:</strong> {PRIVACY_NOTICE}
          </p>
        </div>
      </header>

      <main id="rerp-main">
        {networkMode === 'loading' ? (
          <section className="rerp-card rerp-state-card" role="status" aria-busy="true">
            <h2>{copy.loadingTitle}</h2>
            <p>{copy.loadingBody}</p>
            <div className="rerp-skeleton" aria-hidden="true" />
            <div className="rerp-skeleton rerp-skeleton--short" aria-hidden="true" />
          </section>
        ) : networkMode === 'error' ? (
          <section className="rerp-card rerp-state-card rerp-callout--danger" role="alert">
            <h2>{copy.errorTitle}</h2>
            <p>{copy.errorBody}</p>
            <button
              type="button"
              className="rerp-btn rerp-btn--primary"
              onClick={() => {
                setNetworkMode('normal');
                setAnnouncement('Reloaded transparency records successfully.');
              }}
            >
              {copy.retryLabel}
            </button>
          </section>
        ) : (
          <>
            <div
              className="rerp-tablist"
              role="tablist"
              aria-label="Portal sections"
            >
              {TAB_KEYS.map((key, idx) => {
                const selected = activeTab === key;
                return (
                  <button
                    key={key}
                    ref={(el) => {
                      tabRefs.current[idx] = el;
                    }}
                    id={`rerp-tab-${key}`}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-controls={`rerp-panel-${key}`}
                    tabIndex={selected ? 0 : -1}
                    className={`rerp-tab ${selected ? 'is-active' : ''}`}
                    onClick={() => setActiveTab(key)}
                    onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  >
                    {getTabLabel(key)}
                  </button>
                );
              })}
            </div>

            <div
              id={`rerp-panel-${activeTab}`}
              role="tabpanel"
              aria-labelledby={`rerp-tab-${activeTab}`}
              className="rerp-tabpanel"
            >
              {activeTab === 'directory' && (
                <DirectoryPanel
                  records={mergedRecords}
                  referenceDate={referenceDate}
                  copy={copy}
                  onAnnounce={setAnnouncement}
                />
              )}
              {activeTab === 'documents' && (
                <DocumentsPanel documents={initialDocuments} />
              )}
              {activeTab === 'workflow' && (
                <WorkflowPanel
                  draft={state.draft}
                  recoveredBannerVisible={recoveredBannerVisible}
                  onDismissRecovery={() => setRecoveredBannerVisible(false)}
                  onStartFreshDraft={handleStartFreshDraft}
                  onUpdateDraft={handleUpdateDraft}
                  referenceDate={referenceDate}
                  onAnnounce={setAnnouncement}
                />
              )}
              {activeTab === 'summary' && (
                <SummaryPanel records={mergedRecords} referenceDate={referenceDate} />
              )}
              {activeTab === 'admin' && (
                <AdminReviewPanel
                  activeRole={state.activeRole}
                  onChangeRole={(roleId) => persist((prev) => ({ ...prev, activeRole: roleId }))}
                  records={mergedRecords}
                  submissions={state.submissions}
                  onAddSubmission={handleAddSubmission}
                  onTransitionSubmission={handleTransitionSubmission}
                  onAnnounce={setAnnouncement}
                />
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
