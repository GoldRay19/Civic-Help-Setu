/**
 * @file GovtSchoolTransferContinuity.jsx
 * @description Accessible, responsive, jurisdiction-aware civic workflow for
 * Government School Transfer and Inter-State Student Record Continuity (#6898).
 */

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BOARD_TRANSITION_OPTIONS,
  CONTINUITY_FLAG_OPTIONS,
  GRADE_STAGE_OPTIONS,
  LOCAL_BODY_TYPE_OPTIONS,
  OFFICIAL_SOURCE_RECORDS,
  SCHOOL_MANAGEMENT_OPTIONS,
  STATE_UT_OPTIONS,
  TC_STATUS_OPTIONS,
  TRANSFER_SCOPE_OPTIONS,
  WORKSPACE_META,
} from './catalog.js';
import { DEFAULT_REFERENCE_DATE, summarizeSourceHealth } from './schemas.js';
import { PRIVACY_BOUNDARY_NOTICE } from './privacy.js';
import { evaluateTransferWorkflow } from './workflowEngine.js';
import {
  clearWorkspaceState,
  createEmptyWorkspaceState,
  loadWorkspaceState,
  saveWorkspaceState,
} from './storage.js';
import {
  AuthorityMatrixPanel,
  CorrectionAndPacketPanel,
  DocumentChecklistPanel,
  ProcessAndStatusPanel,
  SourceRegistryPanel,
  WorkspaceErrorBoundary,
} from './WorkflowPanels.jsx';
import './workspace.css';

const TABS = Object.freeze([
  { id: 'setup', label: '1. Guided Setup' },
  { id: 'authorities', label: '2. Authorities & Process' },
  { id: 'documents', label: '3. Document Checklist' },
  { id: 'sources', label: '4. Sources & Freshness' },
  { id: 'packet', label: '5. Packet & Corrections' },
]);

function detectOnlineStatus(initialOffline) {
  if (typeof initialOffline === 'boolean') return !initialOffline;
  if (typeof navigator === 'undefined' || typeof navigator.onLine !== 'boolean') return true;
  return navigator.onLine;
}

export default function GovtSchoolTransferContinuity({
  initialSources = OFFICIAL_SOURCE_RECORDS,
  referenceDate = DEFAULT_REFERENCE_DATE,
  loadSources = null,
  initialOffline = undefined,
}) {
  const [sourceRecords, setSourceRecords] = useState(
    () => (typeof loadSources === 'function' ? [] : initialSources),
  );
  const [loading, setLoading] = useState(() => typeof loadSources === 'function');
  const [loadError, setLoadError] = useState(null);
  const [loadAttempt, setLoadAttempt] = useState(0);

  const [isOnline, setIsOnline] = useState(() => detectOnlineStatus(initialOffline));
  const [activeTab, setActiveTab] = useState('setup');
  const [selectedReportSourceId, setSelectedReportSourceId] = useState('general-workflow');
  const [focusCorrectionSignal, setFocusCorrectionSignal] = useState(0);
  const [resetSignal, setResetSignal] = useState(0);
  const [validationAttempted, setValidationAttempted] = useState(false);

  const initialStorage = useMemo(() => loadWorkspaceState(), []);
  const [workspace, setWorkspace] = useState(initialStorage.state);
  const [storageWarning, setStorageWarning] = useState(initialStorage.warning);
  const [sessionNotice, setSessionNotice] = useState(null);

  const tabRefs = useRef({});
  const alertRef = useRef(null);
  const baseId = useId();

  useEffect(() => {
    if (typeof loadSources !== 'function') return undefined;
    let cancelled = false;

    Promise.resolve()
      .then(() => loadSources())
      .then((records) => {
        if (cancelled) return;
        if (!Array.isArray(records) || records.length === 0) {
          setSourceRecords([]);
        } else {
          setSourceRecords(records);
        }
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(err instanceof Error ? err.message : 'Unable to load reference records.');
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [loadSources, loadAttempt]);

  const handleRetryLoad = () => {
    setLoading(true);
    setLoadError(null);
    setLoadAttempt((count) => count + 1);
  };

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const persistWorkspace = (nextState) => {
    setWorkspace(nextState);
    const outcome = saveWorkspaceState(nextState);
    setStorageWarning(outcome.warning);
  };

  const updateInput = (patch) => {
    setSessionNotice(null);
    const nextInput = { ...workspace.workflowInput, ...patch };
    if (patch.transferScope && patch.transferScope !== 'inter_state') {
      nextInput.destinationState = nextInput.originState;
    }
    if (patch.originState && nextInput.transferScope !== 'inter_state') {
      nextInput.destinationState = patch.originState;
    }
    persistWorkspace({ ...workspace, workflowInput: nextInput });
  };

  const toggleFlag = (flagId) => {
    const existing = new Set(workspace.workflowInput.continuityFlags || []);
    if (existing.has(flagId)) existing.delete(flagId);
    else existing.add(flagId);
    updateInput({ continuityFlags: [...existing] });
  };

  const toggleDoc = (docId) => {
    const nextChecks = {
      ...workspace.checkedDocIds,
      [docId]: !workspace.checkedDocIds[docId],
    };
    persistWorkspace({ ...workspace, checkedDocIds: nextChecks });
  };

  const handleTogglePersist = () => {
    const nextPersist = !workspace.persistOnDevice;
    persistWorkspace({ ...workspace, persistOnDevice: nextPersist });
    setSessionNotice(
      nextPersist
        ? 'Opt-in enabled: non-sensitive draft settings will stay in this browser on this device.'
        : 'Session-only mode restored: saved draft removed from browser storage.',
    );
  };

  const handleClearSession = () => {
    const cleared = clearWorkspaceState();
    setWorkspace(createEmptyWorkspaceState());
    setValidationAttempted(false);
    setSelectedReportSourceId('general-workflow');
    setResetSignal((count) => count + 1);
    setStorageWarning(cleared.warning);
    setSessionNotice('All session selections, checklists, notes, and local drafts have been cleared.');
  };

  const handleSaveCorrectionDraft = (draft) => {
    persistWorkspace({
      ...workspace,
      correctionDrafts: [draft, ...workspace.correctionDrafts],
    });
  };

  const handleRemoveCorrectionDraft = (indexToRemove) => {
    persistWorkspace({
      ...workspace,
      correctionDrafts: workspace.correctionDrafts.filter((_, idx) => idx !== indexToRemove),
    });
  };

  const handleReportSource = (source) => {
    if (source && source.id) setSelectedReportSourceId(source.id);
    setActiveTab('packet');
    setFocusCorrectionSignal((count) => count + 1);
  };

  const result = useMemo(
    () =>
      evaluateTransferWorkflow(workspace.workflowInput, {
        sourceRecords,
        referenceDate,
      }),
    [workspace.workflowInput, sourceRecords, referenceDate],
  );

  const health = useMemo(
    () => summarizeSourceHealth(sourceRecords, referenceDate),
    [sourceRecords, referenceDate],
  );

  const handleTabKeyDown = (event, currentIndex) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      const targetTab = TABS[nextIndex];
      setActiveTab(targetTab.id);
      tabRefs.current[targetTab.id]?.focus();
    }
  };

  const handleContinueFromSetup = () => {
    setValidationAttempted(true);
    if (!result.validation.valid) {
      alertRef.current?.focus();
      return;
    }
    setActiveTab('authorities');
  };

  const fieldErrors = validationAttempted ? result.validation.fieldErrors : {};
  const errorEntries = Object.entries(fieldErrors);

  return (
    <WorkspaceErrorBoundary onReset={handleClearSession}>
      <main className="gstc-root">
        <Link to="/learn" className="gstc-back">
          ← Back to civic learning tools
        </Link>

        <header className="gstc-header">
          <p className="gstc-kicker">Education &amp; Record Continuity · Issue #{WORKSPACE_META.issue}</p>
          <h1>{WORKSPACE_META.title}</h1>
          <p className="gstc-lead">{WORKSPACE_META.subtitle}</p>

          <div className="gstc-banner gstc-banner--warn" role="note" aria-label="Scope disclaimer">
            <p className="gstc-banner-title">Independent Civic Navigation Aid Only</p>
            <p>{WORKSPACE_META.scopeBanner}</p>
          </div>

          <div className="gstc-banner gstc-banner--info" role="note" aria-label="Privacy notice">
            <p className="gstc-banner-title">Minimal Data &amp; Session-Only Default</p>
            <p>{PRIVACY_BOUNDARY_NOTICE}</p>
          </div>

          {!isOnline && (
            <div className="gstc-banner gstc-banner--warn" role="status" aria-live="polite">
              <p className="gstc-banner-title">You appear to be offline</p>
              <p>
                Cached workflow steps and document checklists remain usable in this browser.
                External official portal links require an internet connection to re-verify live
                circulars.
              </p>
            </div>
          )}

          {storageWarning && (
            <div className="gstc-banner gstc-banner--warn" role="alert">
              <p className="gstc-banner-title">Storage Recovery Notice</p>
              <p>{storageWarning}</p>
            </div>
          )}

          {sessionNotice && (
            <div className="gstc-banner gstc-banner--ok" role="status" aria-live="polite">
              <p>{sessionNotice}</p>
            </div>
          )}
        </header>

        {loading ? (
          <section aria-busy="true" aria-live="polite" aria-label="Loading official reference data">
            <p>Loading jurisdiction rules and official-source metadata…</p>
            <div className="gstc-skeleton" />
            <div className="gstc-skeleton" />
          </section>
        ) : loadError ? (
          <section className="gstc-banner gstc-banner--danger" role="alert">
            <p className="gstc-banner-title">Could not load school transfer reference catalog</p>
            <p>{loadError}</p>
            <div className="gstc-btn-row">
              <button
                type="button"
                className="gstc-btn gstc-btn--primary"
                onClick={handleRetryLoad}
              >
                Retry loading
              </button>
            </div>
          </section>
        ) : sourceRecords.length === 0 ? (
          <section className="gstc-empty" role="status">
            <h2>No official source records loaded</h2>
            <p>
              The source catalog returned empty. Restore the bundled verified reference records to
              continue using the workflow.
            </p>
            <button
              type="button"
              className="gstc-btn gstc-btn--primary"
              onClick={() => setSourceRecords(initialSources.length ? initialSources : OFFICIAL_SOURCE_RECORDS)}
            >
              Restore bundled sources
            </button>
          </section>
        ) : (
          <>
            <section className="gstc-health-strip" aria-label="Source freshness summary">
              <div className="gstc-stat">
                <span className="gstc-stat-value">{health.verified}</span>
                <span className="gstc-stat-label">Verified (&le;180d)</span>
              </div>
              <div className="gstc-stat">
                <span className="gstc-stat-value">{health.stale}</span>
                <span className="gstc-stat-label">Outdated / Stale</span>
              </div>
              <div className="gstc-stat">
                <span className="gstc-stat-value">{health.conflicting}</span>
                <span className="gstc-stat-label">Conflicting Notices</span>
              </div>
              <div className="gstc-stat">
                <span className="gstc-stat-value">{health.incomplete}</span>
                <span className="gstc-stat-label">Incomplete Metadata</span>
              </div>
              <div className="gstc-stat">
                <span className="gstc-stat-value">{health.unavailable}</span>
                <span className="gstc-stat-label">Source Unavailable</span>
              </div>
              <div className="gstc-stat">
                <span className="gstc-stat-value">{health.superseded}</span>
                <span className="gstc-stat-label">Superseded</span>
              </div>
            </section>

            <div className="gstc-tablist" role="tablist" aria-label="Transfer workflow steps">
              {TABS.map((tab, idx) => {
                const selected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    ref={(el) => {
                      tabRefs.current[tab.id] = el;
                    }}
                    id={`${baseId}-tab-${tab.id}`}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-controls={`${baseId}-panel-${tab.id}`}
                    tabIndex={selected ? 0 : -1}
                    className="gstc-tab"
                    onClick={() => setActiveTab(tab.id)}
                    onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {activeTab === 'setup' && (
              <section
                id={`${baseId}-panel-setup`}
                role="tabpanel"
                aria-labelledby={`${baseId}-tab-setup`}
              >
                <h2 className="gstc-section-heading">Guided Transfer Scenario Setup</h2>
                <p className="gstc-section-intro">
                  Answer these non-sensitive decision points to separate Central, State/UT, District,
                  and Local-Body rules accurately. Do not enter student names or ID numbers.
                </p>

                {errorEntries.length > 0 && (
                  <div
                    ref={alertRef}
                    tabIndex={-1}
                    className="gstc-banner gstc-banner--danger"
                    role="alert"
                  >
                    <p className="gstc-banner-title">
                      Please fix {errorEntries.length} required detail
                      {errorEntries.length === 1 ? '' : 's'} before continuing
                    </p>
                    <ul>
                      {errorEntries.map(([field, message]) => (
                        <li key={field}>{message}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {result.validation.warnings.length > 0 && (
                  <div className="gstc-banner gstc-banner--warn" role="status" aria-live="polite">
                    <p className="gstc-banner-title">Important Scenario Notices</p>
                    <ul>
                      {result.validation.warnings.map((warning) => (
                        <li key={warning}>{warning}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <fieldset
                  className="gstc-fieldset"
                  aria-describedby={fieldErrors.transferScope ? `${baseId}-scope-err` : undefined}
                >
                  <legend>Transfer scope</legend>
                  <div className="gstc-choice-list">
                    {TRANSFER_SCOPE_OPTIONS.map((opt) => (
                      <label key={opt.id} className="gstc-choice">
                        <input
                          type="radio"
                          className="gstc-radio"
                          name={`${baseId}-scope`}
                          checked={workspace.workflowInput.transferScope === opt.id}
                          onChange={() => updateInput({ transferScope: opt.id })}
                        />
                        <span>
                          <span className="gstc-choice-title">{opt.label}</span>
                          <span className="gstc-hint">{opt.hint}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                  {fieldErrors.transferScope && (
                    <span id={`${baseId}-scope-err`} className="gstc-error-text" role="alert">
                      {fieldErrors.transferScope}
                    </span>
                  )}
                </fieldset>

                <div className="gstc-grid">
                  <div className="gstc-field">
                    <label htmlFor={`${baseId}-origin`} className="gstc-label">
                      Current (Origin) State / UT
                    </label>
                    <select
                      id={`${baseId}-origin`}
                      className="gstc-select"
                      value={workspace.workflowInput.originState}
                      onChange={(e) => updateInput({ originState: e.target.value })}
                      aria-invalid={Boolean(fieldErrors.originState)}
                      aria-describedby={fieldErrors.originState ? `${baseId}-origin-err` : undefined}
                    >
                      <option value="">Select origin State / UT</option>
                      {STATE_UT_OPTIONS.map((state) => (
                        <option key={state} value={state}>
                          {state}
                        </option>
                      ))}
                    </select>
                    {fieldErrors.originState && (
                      <span id={`${baseId}-origin-err`} className="gstc-error-text" role="alert">
                        {fieldErrors.originState}
                      </span>
                    )}
                  </div>

                  {workspace.workflowInput.transferScope === 'inter_state' && (
                    <div className="gstc-field">
                      <label htmlFor={`${baseId}-dest`} className="gstc-label">
                        Destination State / UT
                      </label>
                      <select
                        id={`${baseId}-dest`}
                        className="gstc-select"
                        value={workspace.workflowInput.destinationState}
                        onChange={(e) => updateInput({ destinationState: e.target.value })}
                        aria-invalid={Boolean(fieldErrors.destinationState)}
                        aria-describedby={fieldErrors.destinationState ? `${baseId}-dest-err` : undefined}
                      >
                        <option value="">Select destination State / UT</option>
                        {STATE_UT_OPTIONS.map((state) => (
                          <option key={state} value={state}>
                            {state}
                          </option>
                        ))}
                      </select>
                      {fieldErrors.destinationState && (
                        <span id={`${baseId}-dest-err`} className="gstc-error-text" role="alert">
                          {fieldErrors.destinationState}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="gstc-grid">
                  <div className="gstc-field">
                    <label htmlFor={`${baseId}-mgmt`} className="gstc-label">
                      School management type
                    </label>
                    <select
                      id={`${baseId}-mgmt`}
                      className="gstc-select"
                      value={workspace.workflowInput.schoolManagement}
                      onChange={(e) => updateInput({ schoolManagement: e.target.value })}
                      aria-invalid={Boolean(fieldErrors.schoolManagement)}
                    >
                      {SCHOOL_MANAGEMENT_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {workspace.workflowInput.schoolManagement === 'local_body' && (
                    <div className="gstc-field">
                      <label htmlFor={`${baseId}-local`} className="gstc-label">
                        Local-body authority type
                      </label>
                      <select
                        id={`${baseId}-local`}
                        className="gstc-select"
                        value={workspace.workflowInput.localBodyType}
                        onChange={(e) => updateInput({ localBodyType: e.target.value })}
                        aria-invalid={Boolean(fieldErrors.localBodyType)}
                        aria-describedby={fieldErrors.localBodyType ? `${baseId}-local-err` : undefined}
                      >
                        {LOCAL_BODY_TYPE_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      {fieldErrors.localBodyType && (
                        <span id={`${baseId}-local-err`} className="gstc-error-text" role="alert">
                          {fieldErrors.localBodyType}
                        </span>
                      )}
                    </div>
                  )}

                  <div className="gstc-field">
                    <label htmlFor={`${baseId}-stage`} className="gstc-label">
                      Grade stage
                    </label>
                    <select
                      id={`${baseId}-stage`}
                      className="gstc-select"
                      value={workspace.workflowInput.gradeStage}
                      onChange={(e) => updateInput({ gradeStage: e.target.value })}
                    >
                      {GRADE_STAGE_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="gstc-field">
                    <label htmlFor={`${baseId}-tc`} className="gstc-label">
                      Current Transfer Certificate (TC) status
                    </label>
                    <select
                      id={`${baseId}-tc`}
                      className="gstc-select"
                      value={workspace.workflowInput.tcStatus}
                      onChange={(e) => updateInput({ tcStatus: e.target.value })}
                    >
                      {TC_STATUS_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="gstc-field">
                    <label htmlFor={`${baseId}-board`} className="gstc-label">
                      Board / curriculum transition
                    </label>
                    <select
                      id={`${baseId}-board`}
                      className="gstc-select"
                      value={workspace.workflowInput.boardTransition}
                      onChange={(e) => updateInput({ boardTransition: e.target.value })}
                    >
                      {BOARD_TRANSITION_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <fieldset className="gstc-fieldset">
                  <legend>Additional continuity considerations (optional)</legend>
                  <div className="gstc-choice-list">
                    {CONTINUITY_FLAG_OPTIONS.map((opt) => (
                      <label key={opt.id} className="gstc-choice">
                        <input
                          type="checkbox"
                          className="gstc-checkbox"
                          checked={(workspace.workflowInput.continuityFlags || []).includes(opt.id)}
                          onChange={() => toggleFlag(opt.id)}
                        />
                        <span>
                          <span className="gstc-choice-title">{opt.label}</span>
                          <span className="gstc-hint">{opt.hint}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>

                <div className="gstc-btn-row">
                  <button
                    type="button"
                    className="gstc-btn gstc-btn--primary"
                    onClick={handleContinueFromSetup}
                  >
                    Review authorities &amp; process stages
                  </button>
                  <button
                    type="button"
                    className="gstc-btn"
                    onClick={() => setActiveTab('documents')}
                  >
                    Jump to document checklist
                  </button>
                </div>
              </section>
            )}

            {activeTab === 'authorities' && (
              <section
                id={`${baseId}-panel-authorities`}
                role="tabpanel"
                aria-labelledby={`${baseId}-tab-authorities`}
              >
                <AuthorityMatrixPanel
                  result={result}
                  isOffline={!isOnline}
                  onReportSource={handleReportSource}
                />
                <ProcessAndStatusPanel
                  result={result}
                  isOffline={!isOnline}
                  onReportSource={handleReportSource}
                />
              </section>
            )}

            {activeTab === 'documents' && (
              <section
                id={`${baseId}-panel-documents`}
                role="tabpanel"
                aria-labelledby={`${baseId}-tab-documents`}
              >
                <DocumentChecklistPanel
                  result={result}
                  checkedDocIds={workspace.checkedDocIds}
                  onToggleDoc={toggleDoc}
                  isOffline={!isOnline}
                  onReportSource={handleReportSource}
                />
              </section>
            )}

            {activeTab === 'sources' && (
              <section
                id={`${baseId}-panel-sources`}
                role="tabpanel"
                aria-labelledby={`${baseId}-tab-sources`}
              >
                <SourceRegistryPanel
                  sourceRecords={sourceRecords}
                  referenceDate={referenceDate}
                  isOffline={!isOnline}
                  onReportSource={handleReportSource}
                />
              </section>
            )}

            {activeTab === 'packet' && (
              <section
                id={`${baseId}-panel-packet`}
                role="tabpanel"
                aria-labelledby={`${baseId}-tab-packet`}
              >
                <CorrectionAndPacketPanel
                  input={workspace.workflowInput}
                  result={result}
                  checkedDocIds={workspace.checkedDocIds}
                  generalNote={workspace.generalNote}
                  onChangeGeneralNote={(note) => persistWorkspace({ ...workspace, generalNote: note })}
                  sourceRecords={sourceRecords}
                  selectedReportSourceId={selectedReportSourceId}
                  onSelectReportSourceId={setSelectedReportSourceId}
                  correctionDrafts={workspace.correctionDrafts}
                  onSaveCorrectionDraft={handleSaveCorrectionDraft}
                  onRemoveCorrectionDraft={handleRemoveCorrectionDraft}
                  referenceDate={referenceDate}
                  focusCorrectionSignal={focusCorrectionSignal}
                  resetSignal={resetSignal}
                />
              </section>
            )}
          </>
        )}

        <footer className="gstc-session-footer">
          <label className="gstc-doc-check">
            <input
              type="checkbox"
              className="gstc-checkbox"
              checked={workspace.persistOnDevice}
              onChange={handleTogglePersist}
            />
            <span>
              <strong>Remember non-sensitive draft on this device</strong> (opt-in localStorage;
              off by default)
            </span>
          </label>
          <button
            type="button"
            className="gstc-btn gstc-btn--danger"
            onClick={handleClearSession}
          >
            Clear session &amp; local data
          </button>
        </footer>
      </main>
    </WorkspaceErrorBoundary>
  );
}
