/**
 * @file LandRecordMutationWorkflowNavigator.jsx
 * @description Main responsive, keyboard- and assistive-technology-accessible workspace
 * for Land Record Mutation, Inheritance and Appeal Workflow Navigator (#6873).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  buildGuidedWorkflow,
  buildPlainTextSummary,
  buildSourcesCsv,
  buildSourcesJson,
} from './engine.js';
import { sanitizePrivateDraft } from './privacy.js';
import {
  DEFAULT_PRIVATE_DRAFT,
  DEFAULT_REFERENCE_DATE,
  DEFAULT_WORKFLOW_INPUT,
  NON_GOVERNMENT_NOTICE,
  validateWorkflowInput,
} from './schema.js';
import {
  clearLocalWorkspaceState,
  loadLocalWorkspaceState,
  saveLocalWorkspaceState,
} from './storage.js';
import { SUPPORTED_LANGUAGES, UI_COPY } from './translations.js';
import {
  DocumentsAndStatusPanel,
  EscalationPanel,
  PrivacyPanel,
  SourcesPanel,
  WorkflowPanel,
} from './WorkspacePanels.jsx';
import './workspace.css';

const TAB_ORDER = ['workflow', 'sources', 'documents', 'escalation', 'privacy'];

function downloadTextFile(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const href = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(href), 1000);
}

export default function LandRecordMutationWorkflowNavigator({
  referenceDate = DEFAULT_REFERENCE_DATE,
  initialLoading = false,
  initialOffline = false,
  loadError = null,
  onRetry,
  storageOverride,
}) {
  const [language, setLanguage] = useState('en');
  const [activeTab, setActiveTab] = useState('workflow');
  const [dismissedError, setDismissedError] = useState(false);
  const [retryClicked, setRetryClicked] = useState(false);
  const [browserOffline, setBrowserOffline] = useState(() => {
    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
      return !navigator.onLine;
    }
    return false;
  });

  const isLoading = Boolean(initialLoading && !retryClicked);
  const activeError = dismissedError ? null : loadError;
  const isOffline = Boolean(initialOffline || browserOffline);

  const initialLoad = useMemo(
    () => loadLocalWorkspaceState(storageOverride),
    [storageOverride]
  );

  const [consentToStoreLocally, setConsentToStoreLocally] = useState(
    initialLoad.state.consentToStoreLocally
  );
  const [workflowInput, setWorkflowInput] = useState(initialLoad.state.workflowInput);
  const [checkedDocIds, setCheckedDocIds] = useState(initialLoad.state.checkedDocIds);
  const [privateDraft, setPrivateDraft] = useState(initialLoad.state.privateDraft);
  const [correctionDrafts, setCorrectionDrafts] = useState(
    initialLoad.state.correctionDrafts
  );
  const [validationErrors, setValidationErrors] = useState({});
  const [storageMessage, setStorageMessage] = useState(initialLoad.error || '');
  const [statusMessage, setStatusMessage] = useState('');
  const [summaryText, setSummaryText] = useState('');
  const [reportSourceId, setReportSourceId] = useState('central-dolr');

  const tabRefs = useRef({});
  const copy = UI_COPY[language] || UI_COPY.en;

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const goOffline = () => setBrowserOffline(true);
    const goOnline = () => setBrowserOffline(false);
    window.addEventListener('offline', goOffline);
    window.addEventListener('online', goOnline);
    return () => {
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('online', goOnline);
    };
  }, []);

  // Persist changes ONLY after explicit user opt-in.
  useEffect(() => {
    if (!consentToStoreLocally) return;
    const result = saveLocalWorkspaceState(
      {
        consentToStoreLocally: true,
        workflowInput,
        checkedDocIds,
        privateDraft,
        correctionDrafts,
      },
      storageOverride
    );
    if (!result.saved && result.error) {
      announce(result.error);
    }
  }, [
    consentToStoreLocally,
    workflowInput,
    checkedDocIds,
    privateDraft,
    correctionDrafts,
    storageOverride,
  ]);

  const workflow = useMemo(
    () => buildGuidedWorkflow(workflowInput, { referenceDate }),
    [workflowInput, referenceDate]
  );

  function announce(msg) {
    setStatusMessage(msg);
  }

  function handleTabKeyDown(event, currentIndex) {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % TAB_ORDER.length;
    else if (event.key === 'ArrowLeft')
      nextIndex = (currentIndex - 1 + TAB_ORDER.length) % TAB_ORDER.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_ORDER.length - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      const nextId = TAB_ORDER[nextIndex];
      setActiveTab(nextId);
      tabRefs.current[nextId]?.focus?.();
    }
  }

  function handleInputChange(field, value) {
    setWorkflowInput((prev) => ({ ...prev, [field]: value }));
    setValidationErrors((prev) => ({ ...prev, [field]: undefined }));
    setSummaryText('');
  }

  function handleValidate() {
    const result = validateWorkflowInput(workflowInput);
    setValidationErrors(result.errors);
    if (!result.valid) {
      announce('Please fix the highlighted workflow selection errors.');
      return;
    }
    announce(
      `Workflow updated for ${workflow.profile.name} (${workflow.processStages.length} stages, ${workflow.documents.length} checklist items).`
    );
  }

  function handleToggleDoc(docId) {
    setCheckedDocIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]
    );
  }

  function handleResetDocs() {
    setCheckedDocIds([]);
    announce('Document checklist cleared.');
  }

  function handleToggleConsent(checked) {
    setConsentToStoreLocally(checked);
    if (!checked) {
      const cleared = clearLocalWorkspaceState(storageOverride);
      setStorageMessage(
        cleared.cleared
          ? 'Local browser storage disabled and saved data removed immediately. Notes now stay in page memory only.'
          : cleared.error
      );
      announce('Local storage disabled and cleared.');
      return;
    }
    const saved = saveLocalWorkspaceState(
      {
        consentToStoreLocally: true,
        workflowInput,
        checkedDocIds,
        privateDraft,
        correctionDrafts,
      },
      storageOverride
    );
    setStorageMessage(
      saved.saved
        ? saved.wasRedacted
          ? `Saved locally with automatic redaction (${saved.redactedLabels.join(', ')}).`
          : 'Opt-in enabled. Changes now save privately inside this browser only.'
        : saved.error
    );
    announce(saved.saved ? 'Local browser storage enabled.' : 'Unable to enable local storage.');
  }

  function handleDraftChange(field, value) {
    setPrivateDraft((prev) => ({
      ...prev,
      [field]: value,
      lastUpdatedAt: new Date().toISOString(),
      isPublicView: false,
      officiallyConfirmed: false,
      submittedToGovernment: false,
    }));
    setSummaryText('');
  }

  function handleGenerateSummary() {
    const sanitized = sanitizePrivateDraft(privateDraft);
    setPrivateDraft(sanitized.draft);
    const text = buildPlainTextSummary(workflow, checkedDocIds, sanitized.draft);
    setSummaryText(text);
    announce(
      sanitized.wasRedacted
        ? `Summary generated. Sensitive values redacted: ${sanitized.redactedLabels.join(', ')}.`
        : 'Redacted preparation summary generated.'
    );
  }

  async function handleCopySummary() {
    if (!summaryText) return;
    try {
      await navigator.clipboard.writeText(summaryText);
      announce('Preparation summary copied to clipboard.');
    } catch {
      announce('Clipboard unavailable. Select and copy the summary manually.');
    }
  }

  function handlePrint() {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  }

  function handleClearAll() {
    clearLocalWorkspaceState(storageOverride);
    setConsentToStoreLocally(false);
    setWorkflowInput({ ...DEFAULT_WORKFLOW_INPUT });
    setCheckedDocIds([]);
    setPrivateDraft({ ...DEFAULT_PRIVATE_DRAFT });
    setCorrectionDrafts([]);
    setValidationErrors({});
    setSummaryText('');
    setStorageMessage('All local workspace data and saved browser drafts were cleared.');
    announce('Workspace reset to clean defaults.');
  }

  function handleSaveCorrectionDraft(report) {
    setCorrectionDrafts((prev) => [report, ...prev].slice(0, 10));
  }

  function handleFlagSource(sourceId) {
    setReportSourceId(sourceId);
    setActiveTab('sources');
    announce(`Opened Sources tab to draft a correction note for ${sourceId}.`);
  }

  function handleExportCsv() {
    const csv = buildSourcesCsv(OFFICIAL_SOURCES, referenceDate);
    downloadTextFile(
      'land-mutation-official-sources.csv',
      csv,
      'text/csv;charset=utf-8'
    );
    announce('Public official source catalog exported as CSV (private drafts excluded).');
  }

  function handleExportJson() {
    const json = buildSourcesJson(OFFICIAL_SOURCES, referenceDate);
    downloadTextFile(
      'land-mutation-official-sources.json',
      json,
      'application/json;charset=utf-8'
    );
    announce('Public official source catalog exported as JSON (private drafts excluded).');
  }

  function handleRetry() {
    setDismissedError(true);
    setRetryClicked(true);
    onRetry?.();
    announce('Reloaded workflow navigator.');
  }

  return (
    <div className="lmwn-shell">
      <a href="#lmwn-main" className="lmwn-skip-link">
        {copy.skipLink}
      </a>

      <header className="lmwn-hero">
        <div className="lmwn-hero__bar">
          <p className="lmwn-eyebrow">{copy.eyebrow}</p>
          <label className="lmwn-lang-picker">
            <span>{copy.languageLabel}</span>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              aria-label={copy.languageLabel}
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.nativeLabel}
                </option>
              ))}
            </select>
          </label>
        </div>
        <h1>{copy.title}</h1>
        <p className="lmwn-hero__subtitle">{copy.subtitle}</p>
        <div className="lmwn-disclaimer" role="note">
          <strong>Important boundary: </strong>
          {NON_GOVERNMENT_NOTICE}
        </div>
      </header>

      {isOffline && (
        <div className="lmwn-alert lmwn-alert--offline" role="status" aria-live="polite">
          {copy.offlineBanner}
        </div>
      )}

      <main id="lmwn-main" tabIndex={-1} className="lmwn-main">
        {activeError ? (
          <section className="lmwn-card lmwn-error-state" role="alert">
            <h2>{copy.errorTitle}</h2>
            <p>{activeError}</p>
            <button type="button" className="lmwn-btn lmwn-btn--primary" onClick={handleRetry}>
              {copy.retryButton}
            </button>
          </section>
        ) : isLoading ? (
          <section
            className="lmwn-card lmwn-loading-state"
            role="status"
            aria-live="polite"
            aria-busy="true"
          >
            <div className="lmwn-spinner" aria-hidden="true" />
            <p>{copy.loadingTitle}</p>
          </section>
        ) : (
          <>
            <nav aria-label="Workflow sections" className="lmwn-tablist-wrap">
              <div role="tablist" aria-label="Land mutation workflow views" className="lmwn-tablist">
                {TAB_ORDER.map((tabId, index) => {
                  const selected = activeTab === tabId;
                  return (
                    <button
                      key={tabId}
                      ref={(el) => {
                        tabRefs.current[tabId] = el;
                      }}
                      id={`lmwn-tab-${tabId}`}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      aria-controls={`lmwn-panel-${tabId}`}
                      tabIndex={selected ? 0 : -1}
                      className={`lmwn-tab ${selected ? 'lmwn-tab--active' : ''}`}
                      onClick={() => setActiveTab(tabId)}
                      onKeyDown={(e) => handleTabKeyDown(e, index)}
                    >
                      {copy.tabs[tabId]}
                    </button>
                  );
                })}
              </div>
            </nav>

            <div className="lmwn-live-region" role="status" aria-live="polite">
              {statusMessage}
            </div>

            <div
              id={`lmwn-panel-${activeTab}`}
              role="tabpanel"
              aria-labelledby={`lmwn-tab-${activeTab}`}
              tabIndex={0}
            >
              {activeTab === 'workflow' && (
                <WorkflowPanel
                  workflowInput={workflowInput}
                  onInputChange={handleInputChange}
                  onValidate={handleValidate}
                  validationErrors={validationErrors}
                  workflow={workflow}
                  onJumpToTab={(id) => setActiveTab(id)}
                  onFlagSource={handleFlagSource}
                />
              )}

              {activeTab === 'sources' && (
                <SourcesPanel
                  selectedStateCode={workflow.profile.code}
                  referenceDate={referenceDate}
                  reportSourceId={reportSourceId}
                  onReportSourceChange={setReportSourceId}
                  onExportCsv={handleExportCsv}
                  onExportJson={handleExportJson}
                  onSaveCorrectionDraft={handleSaveCorrectionDraft}
                  correctionDrafts={correctionDrafts}
                  onAnnounce={announce}
                />
              )}

              {activeTab === 'documents' && (
                <DocumentsAndStatusPanel
                  workflow={workflow}
                  pathwayId={workflowInput.pathway}
                  checkedDocIds={checkedDocIds}
                  onToggleDoc={handleToggleDoc}
                  onResetDocs={handleResetDocs}
                  onSelectStatus={(statusId) => {
                    handleInputChange('currentStatusId', statusId);
                    announce('Current status updated in workflow.');
                  }}
                />
              )}

              {activeTab === 'escalation' && (
                <EscalationPanel workflow={workflow} onFlagSource={handleFlagSource} />
              )}

              {activeTab === 'privacy' && (
                <PrivacyPanel
                  consentToStoreLocally={consentToStoreLocally}
                  onToggleConsent={handleToggleConsent}
                  privateDraft={privateDraft}
                  onDraftChange={handleDraftChange}
                  storageMessage={storageMessage}
                  summaryText={summaryText}
                  onGenerateSummary={handleGenerateSummary}
                  onCopySummary={handleCopySummary}
                  onPrint={handlePrint}
                  onClearAll={handleClearAll}
                />
              )}
            </div>
          </>
        )}
      </main>

      <footer className="lmwn-footer">
        <p>
          Civic Help Setu provides informational guidance only — not legal advice, official adjudication, emergency dispatch, or a guarantee of eligibility or outcome. Always confirm current procedures, fees, and appeal deadlines directly on official <code>.gov.in</code> / <code>.nic.in</code> portals.
        </p>
      </footer>
    </div>
  );
}
