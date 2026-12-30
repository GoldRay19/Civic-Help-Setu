/**
 * @file MunicipalStormwaterDesiltingPrioritization.jsx
 * @description Main accessible, multilingual, responsive workspace for Municipal
 * Stormwater Asset Inventory and Catchment-Level Desilting Prioritization Model (#5794).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { AdminReviewPanel, DocumentsAndVersionsPanel } from './DocumentsAndReviewPanels.jsx';
import {
  buildAssetAndCatchmentIndex,
  createPrioritizationPacketFromDraft,
  transitionPacketStatus,
} from './engine.js';
import { DirectoryAndPriorityPanel, OverviewPanel } from './OverviewAndDirectoryPanels.jsx';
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
import WorkflowPanels from './WorkflowPanels.jsx';
import './workspace.css';

const TAB_KEYS = ['overview', 'directory', 'workflow', 'documents', 'review'];

export default function MunicipalStormwaterDesiltingPrioritization({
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
    () => buildAssetAndCatchmentIndex({ referenceDate }),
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

  const handleSavePacket = () => {
    const res = createPrioritizationPacketFromDraft(workspace.draft, {
      existingPackets: workspace.savedPackets,
      referenceDate,
    });
    if (!res.ok) return res;
    persistWorkspace(
      {
        ...workspace,
        draft: { ...createEmptyDraft(), activeStep: 5 },
        savedPackets: [res.packet, ...(workspace.savedPackets || [])],
      },
      `Saved local stormwater enquiry packet ${res.packet.id}.`,
    );
    setShowRecoveryBanner(false);
    return res;
  };

  const handleTransitionPacket = (packetId, nextStatus, note) => {
    const target = (workspace.savedPackets || []).find((p) => p.id === packetId);
    if (!target) return;
    const res = transitionPacketStatus(target, nextStatus, { note });
    if (!res.ok) {
      setLiveAnnouncement(res.error);
      return;
    }
    const nextPackets = (workspace.savedPackets || []).map((p) =>
      p.id === packetId ? res.packet : p,
    );
    persistWorkspace(
      { ...workspace, savedPackets: nextPackets },
      `Updated packet ${packetId} local status to ${nextStatus}.`,
    );
  };

  const handleAddSubmission = (submission) => {
    persistWorkspace(
      {
        ...workspace,
        publicSubmissions: [submission, ...(workspace.publicSubmissions || [])],
      },
      `Queued local public information proposal ${submission.submissionId}.`,
    );
  };

  const handleApplyReviewDecision = (updatedSubmission, auditEvent) => {
    const nextSubs = (workspace.publicSubmissions || []).map((sub) =>
      sub.submissionId === updatedSubmission.submissionId ? updatedSubmission : sub,
    );
    persistWorkspace(
      {
        ...workspace,
        publicSubmissions: nextSubs,
        adminAuditEvents: [auditEvent, ...(workspace.adminAuditEvents || [])],
      },
      `Recorded admin decision for ${updatedSubmission.submissionId}.`,
    );
  };

  const handlePurgeConfirm = () => {
    const fresh = clearWorkspaceState();
    setWorkspace(fresh);
    setShowRecoveryBanner(false);
    setConfirmPurge(false);
    setLiveAnnouncement('Deleted all saved local drafts, enquiry packets, and local review history.');
  };

  const handleRetry = () => {
    try {
      setRetryCount((c) => c + 1);
      setLoadErrorMessage('');
      setLoadState('ready');
      setLiveAnnouncement('Stormwater inventory reloaded safely.');
    } catch (err) {
      setLoadErrorMessage(sanitizePublicError(err));
      setLoadState('error');
    }
  };

  const handleTabKeyDown = (event, currentKey) => {
    const index = TAB_KEYS.indexOf(currentKey);
    if (index === -1) return;
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    const nextKey = TAB_KEYS[nextIndex];
    setActiveTab(nextKey);
    tabRefs.current[nextKey]?.focus();
  };

  return (
    <div className={`msw-workspace ${printPreview ? 'msw-print-preview' : ''}`}>
      <a href="#msw-main-content" className="msw-skip-link">
        Skip to stormwater workspace content
      </a>

      <div className="msw-sr-only" aria-live="polite" role="status">
        {liveAnnouncement}
      </div>

      <StandardPageHeader
        align="left"
        eyebrow={copy.eyebrow}
        badgeText={copy.badge}
        badgeType="accent"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Stormwater Asset Inventory & Desilting Prioritization' },
        ]}
        title={copy.pageTitle}
        subtitle={plainLanguage ? copy.pageSubtitlePlain : copy.pageSubtitleStandard}
      />

      <div className="msw-alert msw-alert--boundary" role="note">
        <strong>{copy.disclaimerTitle}</strong>
        <p className="msw-small">{copy.disclaimerBody}</p>
      </div>

      {printPreview && (
        <div className="msw-alert msw-alert--info msw-print-controls" role="region" aria-label="Print preview actions">
          <strong>Print-Friendly Citizen View Active</strong>
          <div className="msw-btn-row msw-mt">
            <button
              type="button"
              className="msw-btn msw-btn--primary"
              onClick={() => typeof window !== 'undefined' && window.print?.()}
            >
              {copy.printNowLabel}
            </button>
            <button
              type="button"
              className="msw-btn msw-btn--secondary"
              onClick={() => setPrintPreview(false)}
            >
              {copy.exitPrintLabel}
            </button>
          </div>
        </div>
      )}

      <div className="msw-toolbar msw-no-print" aria-label="Display and privacy controls">
        <div className="msw-toolbar__group">
          <label htmlFor="msw-lang-select" className="msw-small">
            {copy.languageLabel}
          </label>
          <select
            id="msw-lang-select"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
          >
            {SUPPORTED_LANGUAGES.map((lang) => (
              <option key={lang.id} value={lang.id}>
                {lang.label}
              </option>
            ))}
          </select>
        </div>

        <label className="msw-toggle msw-small">
          <input
            type="checkbox"
            checked={plainLanguage}
            onChange={(e) => setPlainLanguage(e.target.checked)}
          />
          <span>{copy.plainLanguageLabel}</span>
        </label>

        <label className="msw-toggle msw-small">
          <input
            type="checkbox"
            checked={sessionOnly}
            onChange={(e) => handleToggleSessionOnly(e.target.checked)}
          />
          <span>{copy.sessionOnlyLabel}</span>
        </label>

        <button
          type="button"
          className="msw-btn msw-btn--secondary"
          onClick={() => setPrintPreview(true)}
        >
          {copy.printPreviewLabel}
        </button>

        <button
          type="button"
          className="msw-btn msw-btn--danger"
          onClick={() => setConfirmPurge(true)}
        >
          {copy.purgeDataLabel}
        </button>
      </div>

      <p className="msw-small msw-muted msw-no-print">{copy.translationNote}</p>

      {confirmPurge && (
        <div
          className="msw-alert msw-alert--danger msw-no-print"
          role="dialog"
          aria-modal="false"
          aria-labelledby="msw-purge-heading"
        >
          <h2 id="msw-purge-heading" className="msw-h4">
            {copy.purgeConfirmHeading}
          </h2>
          <p className="msw-small">{copy.purgeConfirmBody}</p>
          <div className="msw-btn-row">
            <button type="button" className="msw-btn msw-btn--danger" onClick={handlePurgeConfirm}>
              {copy.purgeConfirmBtn}
            </button>
            <button
              type="button"
              className="msw-btn msw-btn--secondary"
              onClick={() => setConfirmPurge(false)}
            >
              {copy.purgeCancelBtn}
            </button>
          </div>
        </div>
      )}

      {workspace.lastRecoveredFromCorrupt && (
        <div className="msw-alert msw-alert--warn" role="status">
          {copy.corruptRecovered}
        </div>
      )}

      {isOffline && (
        <div className="msw-alert msw-alert--warn" role="alert">
          <strong>{copy.offlineTitle}</strong>
          <p className="msw-small">{copy.offlineBody}</p>
        </div>
      )}

      {showRecoveryBanner && (
        <div className="msw-alert msw-alert--info msw-no-print" role="status">
          <strong>{copy.recoveryTitle}</strong>
          <p className="msw-small">{copy.recoveryBody}</p>
          <div className="msw-btn-row">
            <button
              type="button"
              className="msw-btn msw-btn--primary"
              onClick={() => {
                setActiveTab('workflow');
                setShowRecoveryBanner(false);
              }}
            >
              {copy.recoveryResume}
            </button>
            <button
              type="button"
              className="msw-btn msw-btn--secondary"
              onClick={() => {
                persistWorkspace({ ...workspace, draft: createEmptyDraft() }, 'Started a fresh draft.');
                setShowRecoveryBanner(false);
              }}
            >
              {copy.recoveryDiscard}
            </button>
          </div>
        </div>
      )}

      {effectiveLoadState === 'loading' && (
        <LoadingState title={copy.loadingTitle} message={copy.loadingMessage} />
      )}

      {effectiveLoadState === 'error' && (
        <ErrorState
          title={copy.errorTitle}
          message={loadErrorMessage || 'Unexpected problem reading stormwater catalog records.'}
          onRetry={handleRetry}
          retryCount={retryCount}
          maxRetries={3}
        />
      )}

      {effectiveLoadState === 'ready' && (
        <>
          <div role="tablist" aria-label="Stormwater workspace sections" className="msw-tablist msw-no-print">
            {TAB_KEYS.map((key) => {
              const selected = activeTab === key;
              return (
                <button
                  key={key}
                  ref={(el) => {
                    tabRefs.current[key] = el;
                  }}
                  id={`msw-tab-${key}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={`msw-panel-${key}`}
                  tabIndex={selected ? 0 : -1}
                  className={`msw-tab ${selected ? 'is-active' : ''}`}
                  onClick={() => setActiveTab(key)}
                  onKeyDown={(e) => handleTabKeyDown(e, key)}
                >
                  {copy.tabs[key]}
                </button>
              );
            })}
          </div>

          <main id="msw-main-content" className="msw-main">
            {activeTab === 'overview' && (
              <div id="msw-panel-overview" role="tabpanel" aria-labelledby="msw-tab-overview">
                <OverviewPanel
                  language={language}
                  plainLanguage={plainLanguage}
                  onSelectTab={setActiveTab}
                />
              </div>
            )}

            {activeTab === 'directory' && (
              <div id="msw-panel-directory" role="tabpanel" aria-labelledby="msw-tab-directory">
                <DirectoryAndPriorityPanel
                  records={allRecords}
                  copy={copy}
                  referenceDate={referenceDate}
                  onAnnounce={setLiveAnnouncement}
                />
              </div>
            )}

            {activeTab === 'workflow' && (
              <div id="msw-panel-workflow" role="tabpanel" aria-labelledby="msw-tab-workflow">
                <WorkflowPanels
                  language={language}
                  draft={workspace.draft}
                  savedPackets={workspace.savedPackets}
                  referenceDate={referenceDate}
                  onUpdateDraft={handleUpdateDraft}
                  onSavePacket={handleSavePacket}
                  onTransitionPacket={handleTransitionPacket}
                  onTogglePrintPreview={() => setPrintPreview((p) => !p)}
                  storageMode={storageMode}
                />
              </div>
            )}

            {activeTab === 'documents' && (
              <div id="msw-panel-documents" role="tabpanel" aria-labelledby="msw-tab-documents">
                <DocumentsAndVersionsPanel copy={copy} referenceDate={referenceDate} />
              </div>
            )}

            {activeTab === 'review' && (
              <div id="msw-panel-review" role="tabpanel" aria-labelledby="msw-tab-review">
                <AdminReviewPanel
                  submissions={workspace.publicSubmissions}
                  auditEvents={workspace.adminAuditEvents}
                  catalogRecords={allRecords}
                  onAddSubmission={handleAddSubmission}
                  onApplyReviewDecision={handleApplyReviewDecision}
                />
              </div>
            )}
          </main>
        </>
      )}
    </div>
  );
}
