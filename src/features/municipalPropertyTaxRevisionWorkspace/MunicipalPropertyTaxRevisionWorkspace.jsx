import { useEffect, useMemo, useRef, useState } from 'react';
import { Printer, RefreshCw, Shield, Trash2, WifiOff } from 'lucide-react';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { isFormDirty } from '../../utils/formDraft.js';
import { PETITION_PRINT_BODY_STYLE, fillTextPrintWindow } from '../../utils/printHtml.js';
import {
  ASSESSMENT_RECORDS,
  AUTHORITIES,
  INITIAL_ADMIN_SUBMISSIONS,
  OFFICES,
  SOURCE_DOCUMENTS,
  STATUS_HISTORY_EVENTS,
  WORKSPACE_META,
} from './catalog.js';
import {
  buildObjectionEvidencePacket,
  computeVisualSummaries,
  computeWorkflowProgress,
  exportPacketJson,
  exportPacketText,
  exportRecordsCsv,
  filterRecords,
  getCascadingJurisdictionOptions,
  indexById,
  paginateItems,
  transitionSubmissionReview,
  validateAndStageSubmission,
  validateWorkflowStep,
} from './engine.js';
import { ROLES } from './privacy.js';
import {
  clearWorkspaceStorage,
  createDefaultPersistedState,
  createEmptyWorkflowDraft,
  loadWorkspaceState,
  saveWorkspaceState,
} from './storage.js';
import { UI_COPY } from './translations.js';
import {
  AdminReviewPanel,
  ProvenanceAndTimelinePanel,
  SourcesAndGlossaryPanel,
} from './AdminReviewAndInsights.jsx';
import {
  ObjectionWorkflowPanel,
  OverviewPanel,
  RecordIndexPanel,
} from './WorkspacePanels.jsx';
import './workspace.css';

const TAB_IDS = ['overview', 'index', 'workflow', 'provenance', 'admin', 'sources'];
const DEFAULT_FILTERS = Object.freeze({
  stateCode: 'ALL',
  districtCode: 'ALL',
  authorityId: 'ALL',
  query: '',
  recordType: 'ALL',
  verificationState: 'ALL',
  documentState: 'ALL',
  freshnessState: 'ALL',
  journeyId: 'ALL',
  incompleteOnly: false,
  sortBy: 'lastVerifiedDesc',
});

function triggerDownload(filename, content, mimeType) {
  try {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    return true;
  } catch {
    return false;
  }
}

export default function MunicipalPropertyTaxRevisionWorkspace({
  initialDataset = null,
  initialOffline = false,
  dataLoader = null,
}) {
  const initialLoad = useMemo(() => loadWorkspaceState(), []);
  const baselineDraft = useMemo(() => createEmptyWorkflowDraft(), []);

  const [dataset, setDataset] = useState(() => initialDataset || {
    authorities: AUTHORITIES,
    offices: OFFICES,
    documents: SOURCE_DOCUMENTS,
    records: ASSESSMENT_RECORDS,
    events: STATUS_HISTORY_EVENTS,
    submissions: INITIAL_ADMIN_SUBMISSIONS,
  });
  const [loadState, setLoadState] = useState('ready'); // 'ready' | 'loading' | 'error'
  const [loadError, setLoadError] = useState('');
  const [retryCount, setRetryCount] = useState(0);
  const [isOffline, setIsOffline] = useState(() => (
    initialOffline || (typeof navigator !== 'undefined' && navigator.onLine === false)
  ));

  const [persisted, setPersisted] = useState(initialLoad.state);
  const [showRecoveryBanner, setShowRecoveryBanner] = useState(initialLoad.hasRecoverableDraft);
  const [storageWarning, setStorageWarning] = useState(
    initialLoad.recoveredFromError ? (initialLoad.errorReason || 'Saved local draft was safely reset.') : '',
  );

  const [activeTab, setActiveTab] = useState('overview');
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [page, setPage] = useState(1);
  const [stepErrors, setStepErrors] = useState([]);
  const [liveMessage, setLiveMessage] = useState('');

  const [selectedOlderDocId, setSelectedOlderDocId] = useState('doc-mcd-rev-v1');
  const [selectedNewerDocId, setSelectedNewerDocId] = useState('doc-mcd-rev-v2');
  const [timelineAuthorityId, setTimelineAuthorityId] = useState('ALL');
  const [role, setRole] = useState(ROLES.CITIZEN);
  const tabRefs = useRef([]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onOffline = () => setIsOffline(true);
    const onOnline = () => setIsOffline(false);
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  const persistedRef = useRef(persisted);
  useEffect(() => {
    persistedRef.current = persisted;
  }, [persisted]);

  const commitPersisted = (updater) => {
    const prev = persistedRef.current;
    const next = typeof updater === 'function' ? updater(prev) : updater;
    persistedRef.current = next;
    setPersisted(next);
    const result = saveWorkspaceState(next);
    if (next.saveLocallyOptIn && !result.saved && result.reason === 'storage_write_failed') {
      setStorageWarning('Browser local storage is full or unavailable. Export your packet instead.');
    } else if (result.saved || !next.saveLocallyOptIn) {
      setStorageWarning('');
    }
  };

  const runRetryLoad = async () => {
    if (typeof dataLoader !== 'function') {
      setLoadState('ready');
      setLoadError('');
      setIsOffline(typeof navigator !== 'undefined' ? navigator.onLine !== false ? false : true : false);
      setLiveMessage('Workspace data refreshed locally.');
      return;
    }
    setLoadState('loading');
    setLoadError('');
    try {
      const next = await dataLoader();
      if (next && typeof next === 'object') {
        setDataset((prev) => ({ ...prev, ...next }));
      }
      setLoadState('ready');
      setLiveMessage('Reference records loaded successfully.');
    } catch (err) {
      setRetryCount((c) => c + 1);
      setLoadError(err?.message || 'Unable to refresh public reference data right now.');
      setLoadState('error');
    }
  };

  const copy = UI_COPY[persisted.language] || UI_COPY.en;
  const authoritiesById = useMemo(() => indexById(dataset.authorities), [dataset.authorities]);
  const officesById = useMemo(() => indexById(dataset.offices), [dataset.offices]);
  const docsById = useMemo(() => indexById(dataset.documents), [dataset.documents]);

  const cascadeOptions = useMemo(
    () => getCascadingJurisdictionOptions(dataset.authorities, filters.stateCode, filters.districtCode),
    [dataset.authorities, filters.stateCode, filters.districtCode],
  );

  const allDiagnostics = useMemo(
    () => filterRecords({
      records: dataset.records,
      authorities: dataset.authorities,
      offices: dataset.offices,
      documents: dataset.documents,
      filters: DEFAULT_FILTERS,
    }),
    [dataset],
  );

  const filteredResult = useMemo(
    () => filterRecords({
      records: dataset.records,
      authorities: dataset.authorities,
      offices: dataset.offices,
      documents: dataset.documents,
      filters,
    }),
    [dataset, filters],
  );

  const pageResult = useMemo(
    () => paginateItems(filteredResult.items, page, 4),
    [filteredResult.items, page],
  );

  const summaries = useMemo(
    () => computeVisualSummaries({
      records: dataset.records,
      diagnosticsById: allDiagnostics.diagnosticsById,
      documents: dataset.documents,
      authorities: dataset.authorities,
    }),
    [dataset, allDiagnostics.diagnosticsById],
  );

  const workflowDraft = persisted.draft;
  const draftDirty = isFormDirty(
    {
      authorityId: workflowDraft.authorityId,
      objectionGrounds: workflowDraft.objectionGrounds,
      requestedCorrection: workflowDraft.requestedCorrection,
    },
    {
      authorityId: baselineDraft.authorityId,
      objectionGrounds: baselineDraft.objectionGrounds,
      requestedCorrection: baselineDraft.requestedCorrection,
    },
  );
  const workflowProgress = useMemo(() => computeWorkflowProgress(workflowDraft), [workflowDraft]);

  const selectedRecord = useMemo(
    () => dataset.records.find((r) => r.id === workflowDraft.selectedRecordId) || null,
    [dataset.records, workflowDraft.selectedRecordId],
  );
  const selectedAuthority = useMemo(
    () => authoritiesById.get(workflowDraft.authorityId) || null,
    [authoritiesById, workflowDraft.authorityId],
  );
  const selectedOffice = useMemo(
    () => (selectedRecord ? officesById.get(selectedRecord.officeId) : dataset.offices.find((o) => o.authorityId === workflowDraft.authorityId)) || null,
    [selectedRecord, officesById, dataset.offices, workflowDraft.authorityId],
  );
  const selectedDocs = useMemo(
    () => (selectedRecord ? (selectedRecord.documentIds || []).map((id) => docsById.get(id)).filter(Boolean) : []),
    [selectedRecord, docsById],
  );

  const packet = useMemo(
    () => buildObjectionEvidencePacket({
      draft: workflowDraft,
      record: selectedRecord,
      authority: selectedAuthority,
      office: selectedOffice,
      docs: selectedDocs,
    }),
    [workflowDraft, selectedRecord, selectedAuthority, selectedOffice, selectedDocs],
  );

  const updateDraft = (patch) => {
    const now = new Date().toISOString();
    commitPersisted((prev) => ({
      ...prev,
      savedAt: prev.saveLocallyOptIn ? now : prev.savedAt,
      draft: {
        ...prev.draft,
        ...patch,
        lastSavedAt: prev.saveLocallyOptIn ? now : prev.draft.lastSavedAt,
        draftRevision: (prev.draft.draftRevision || 0) + 1,
      },
    }));
  };

  const handleToggleOptIn = (enabled) => {
    const now = new Date().toISOString();
    commitPersisted((prev) => ({
      ...prev,
      saveLocallyOptIn: enabled,
      savedAt: enabled ? now : null,
      draft: {
        ...prev.draft,
        lastSavedAt: enabled ? now : null,
      },
    }));
    setLiveMessage(enabled ? 'Opt-in local draft saving enabled.' : 'Local draft removed; keeping draft in memory only.');
  };

  const handleQuickClear = () => {
    clearWorkspaceStorage();
    const fresh = createDefaultPersistedState();
    persistedRef.current = fresh;
    setPersisted(fresh);
    setFilters(DEFAULT_FILTERS);
    setPage(1);
    setStepErrors([]);
    setShowRecoveryBanner(false);
    setStorageWarning('');
    setLiveMessage('All local workspace drafts and filters cleared.');
  };

  const handleFilterChange = (patch) => {
    setFilters((prev) => ({ ...prev, ...patch }));
    setPage(1);
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = -1;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_IDS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_IDS.length) % TAB_IDS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_IDS.length - 1;
    if (nextIndex >= 0) {
      event.preventDefault();
      setActiveTab(TAB_IDS[nextIndex]);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const handleNextStep = () => {
    const current = workflowDraft.activeStep || 0;
    const validation = validateWorkflowStep(current, workflowDraft);
    if (!validation.valid) {
      setStepErrors(validation.errors);
      setLiveMessage(`Validation found ${validation.errors.length} issue(s) on step ${current + 1}.`);
      return;
    }
    setStepErrors([]);
    updateDraft({
      activeStep: Math.min(4, current + 1),
      lastCompletedStep: Math.max(workflowDraft.lastCompletedStep ?? -1, current),
    });
    setLiveMessage(`Moved to step ${Math.min(5, current + 2)} of 5.`);
  };

  const handlePrintPacket = () => {
    const text = exportPacketText(packet);
    if (typeof window === 'undefined') return;
    const popup = window.open('', '_blank', 'noopener,noreferrer');
    if (popup) {
      fillTextPrintWindow(popup, 'Citizen Objection Evidence Packet (Redacted)', text, PETITION_PRINT_BODY_STYLE);
      popup.focus?.();
      popup.print?.();
    } else {
      window.print?.();
    }
    setLiveMessage('Opened print-friendly redacted evidence brief.');
  };

  const handleStageSubmission = (rawSubmission) => {
    const res = validateAndStageSubmission(rawSubmission, {
      authorities: dataset.authorities,
      existingRecords: dataset.records,
      existingSubmissions: dataset.submissions,
      role,
    });
    if (res.valid) {
      setDataset((prev) => ({
        ...prev,
        submissions: [res.submission, ...prev.submissions],
        events: [res.event, ...prev.events],
      }));
      setLiveMessage(`Queued submission "${res.submission.title}" for review.`);
    }
    return res;
  };

  const handleTransitionSubmission = (submissionId, nextStatus, reviewerNote) => {
    const target = dataset.submissions.find((s) => s.id === submissionId);
    const res = transitionSubmissionReview({
      submission: target,
      nextStatus,
      role,
      reviewerNote,
    });
    if (!res.ok) {
      setStorageWarning(res.error);
      setLiveMessage(res.error);
      return;
    }
    setDataset((prev) => ({
      ...prev,
      submissions: prev.submissions.map((s) => (s.id === submissionId ? res.submission : s)),
      events: [res.event, ...prev.events],
    }));
    setLiveMessage(`Updated submission status to ${nextStatus}.`);
  };

  return (
    <main className="mptx-shell" id="main-content">
      <div className="mptx-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          eyebrowIcon={<Shield size={16} aria-hidden="true" />}
          badgeText={copy.disclaimerBadge}
          badgeType="warning"
          align="left"
          title={copy.title}
          subtitle={copy.subtitle}
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Property Tax Revision Workspace' },
          ]}
        >
          <div className="mptx-header-actions">
            <label className="mptx-lang-select" htmlFor="mptx-language-switch">
              <span>{copy.languageLabel}</span>
              <select
                id="mptx-language-switch"
                value={persisted.language}
                onChange={(event) => commitPersisted((p) => ({ ...p, language: event.target.value === 'hi' ? 'hi' : 'en' }))}
              >
                <option value="en">English</option>
                <option value="hi">हिन्दी</option>
              </select>
            </label>
            <button type="button" className="mptx-btn mptx-btn--secondary" onClick={() => window.print?.()}>
              <Printer size={15} aria-hidden="true" />
              {copy.printView}
            </button>
            <button type="button" className="mptx-btn mptx-btn--danger-outline" onClick={handleQuickClear}>
              <Trash2 size={15} aria-hidden="true" />
              {copy.quickClear}
            </button>
          </div>
        </StandardPageHeader>

        <aside className="mptx-banner mptx-banner--boundary" role="note" aria-label="Responsibility boundary notice">
          <strong>{copy.disclaimerTitle}</strong>
          <p>{copy.disclaimerBody}</p>
          <p className="mptx-banner__privacy">{copy.privacyReminder}</p>
          <p className="mptx-muted">
            Dataset v{WORKSPACE_META.dataVersion} · Reference date: {WORKSPACE_META.referenceDate} · {WORKSPACE_META.updateCadence}
          </p>
        </aside>

        {isOffline && (
          <div className="mptx-banner mptx-banner--offline" role="alert" aria-live="assertive">
            <WifiOff size={18} aria-hidden="true" />
            <div>
              <strong>{copy.offlineTitle}</strong>
              <p>{copy.offlineBody}</p>
            </div>
            <button type="button" className="mptx-btn mptx-btn--secondary" onClick={runRetryLoad}>
              <RefreshCw size={14} aria-hidden="true" /> Retry Connection
            </button>
          </div>
        )}

        {showRecoveryBanner && (
          <div className="mptx-banner mptx-banner--recovery" role="status">
            <div>
              <strong>{copy.recoveryTitle}</strong>
              <p>{copy.recoveryBody}</p>
            </div>
            <div className="mptx-action-row">
              <button
                type="button"
                className="mptx-btn mptx-btn--primary"
                onClick={() => {
                  setActiveTab('workflow');
                  setShowRecoveryBanner(false);
                }}
              >
                {copy.resumeBtn}
              </button>
              <button type="button" className="mptx-btn mptx-btn--secondary" onClick={handleQuickClear}>
                {copy.discardBtn}
              </button>
            </div>
          </div>
        )}

        {storageWarning && (
          <div className="mptx-callout mptx-callout--warning" role="alert">
            <span>{storageWarning}</span>
          </div>
        )}

        <div className="mptx-sr-only" role="status" aria-live="polite">
          {liveMessage}
        </div>

        <div className="mptx-tablist" role="tablist" aria-label="Property tax revision workspace sections">
          {copy.tabs.map((tab, index) => (
            <button
              key={tab.id}
              ref={(el) => { tabRefs.current[index] = el; }}
              id={`mptx-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              aria-controls={`mptx-panel-${tab.id}`}
              tabIndex={activeTab === tab.id ? 0 : -1}
              className={`mptx-tab${activeTab === tab.id ? ' is-active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(event) => handleTabKeyDown(event, index)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {draftDirty && !persisted.saveLocallyOptIn && (
          <p className="mptx-unsaved-note" role="status">
            Unsaved draft in memory only — enable opt-in local saving in the Objection Workspace tab or download your packet before closing this tab.
          </p>
        )}

        {loadState === 'loading' && (
          <LoadingState title="Refreshing public records" message="Loading municipal assessment guidance..." />
        )}

        {loadState === 'error' && (
          <ErrorState
            title="Unable to refresh public records"
            message={loadError}
            onRetry={runRetryLoad}
            retryCount={retryCount}
            maxRetries={3}
          />
        )}

        {loadState === 'ready' && (
          <div
            id={`mptx-panel-${activeTab}`}
            role="tabpanel"
            aria-labelledby={`mptx-tab-${activeTab}`}
            className="mptx-panel"
          >
            {activeTab === 'overview' && (
              <OverviewPanel
                language={persisted.language}
                copy={copy}
                authorities={dataset.authorities}
                summaries={summaries}
                onStartJourney={(journeyId) => {
                  updateDraft({ journeyId, activeStep: 0 });
                  setActiveTab('workflow');
                  setLiveMessage('Opened Objection Workspace for selected citizen journey.');
                }}
                onFilterAuthority={(authorityId) => {
                  const auth = authoritiesById.get(authorityId);
                  setFilters({
                    ...DEFAULT_FILTERS,
                    stateCode: auth?.stateCode || 'ALL',
                    districtCode: auth?.districtCode || 'ALL',
                    authorityId,
                  });
                  setPage(1);
                  setActiveTab('index');
                }}
              />
            )}

            {activeTab === 'index' && (
              <RecordIndexPanel
                copy={copy}
                filters={filters}
                cascadeOptions={cascadeOptions}
                filteredResult={filteredResult}
                pageResult={pageResult}
                authoritiesById={authoritiesById}
                officesById={officesById}
                docsById={docsById}
                onFilterChange={handleFilterChange}
                onClearFilters={() => { setFilters(DEFAULT_FILTERS); setPage(1); }}
                onPageChange={setPage}
                onUseRecord={(record) => {
                  updateDraft({
                    stateCode: record.stateCode,
                    districtCode: record.districtCode,
                    authorityId: record.authorityId,
                    selectedRecordId: record.id,
                    noticeUnavailable: false,
                    activeStep: 0,
                  });
                  setActiveTab('workflow');
                  setLiveMessage(`Loaded ${record.noticeCode} into the Objection Workspace.`);
                }}
                onExportCsv={() => {
                  const csv = exportRecordsCsv(filteredResult.items, filteredResult.diagnosticsById, authoritiesById);
                  triggerDownload('property-tax-revision-records.csv', csv, 'text/csv;charset=utf-8');
                  setLiveMessage('Exported filtered public records CSV.');
                }}
              />
            )}

            {activeTab === 'workflow' && (
              <ObjectionWorkflowPanel
                copy={copy}
                draft={workflowDraft}
                saveLocallyOptIn={persisted.saveLocallyOptIn}
                lastSavedAt={persisted.savedAt}
                authorities={dataset.authorities}
                records={dataset.records}
                progress={workflowProgress}
                stepErrors={stepErrors}
                packet={packet}
                onUpdateDraft={updateDraft}
                onToggleOptIn={handleToggleOptIn}
                onStepChange={(idx) => { setStepErrors([]); updateDraft({ activeStep: idx }); }}
                onNextStep={handleNextStep}
                onPrevStep={() => { setStepErrors([]); updateDraft({ activeStep: Math.max(0, (workflowDraft.activeStep || 0) - 1) }); }}
                onDownloadTxt={() => {
                  triggerDownload('objection-evidence-packet.txt', exportPacketText(packet), 'text/plain;charset=utf-8');
                  setLiveMessage('Downloaded redacted text packet.');
                }}
                onDownloadJson={() => {
                  triggerDownload('objection-evidence-packet.json', exportPacketJson(packet), 'application/json;charset=utf-8');
                  setLiveMessage('Downloaded redacted JSON packet.');
                }}
                onPrintPacket={handlePrintPacket}
              />
            )}

            {activeTab === 'provenance' && (
              <ProvenanceAndTimelinePanel
                copy={copy}
                documents={dataset.documents}
                authorities={dataset.authorities}
                events={dataset.events}
                selectedOlderDocId={selectedOlderDocId}
                selectedNewerDocId={selectedNewerDocId}
                onSelectOlderDoc={setSelectedOlderDocId}
                onSelectNewerDoc={setSelectedNewerDocId}
                timelineAuthorityId={timelineAuthorityId}
                onTimelineAuthorityChange={setTimelineAuthorityId}
              />
            )}

            {activeTab === 'admin' && (
              <AdminReviewPanel
                role={role}
                onRoleChange={setRole}
                authorities={dataset.authorities}
                records={dataset.records}
                submissions={dataset.submissions}
                onStageSubmission={handleStageSubmission}
                onTransitionSubmission={handleTransitionSubmission}
              />
            )}

            {activeTab === 'sources' && (
              <SourcesAndGlossaryPanel
                language={persisted.language}
                copy={copy}
                documents={dataset.documents}
                authorities={dataset.authorities}
              />
            )}
          </div>
        )}
      </div>
    </main>
  );
}
