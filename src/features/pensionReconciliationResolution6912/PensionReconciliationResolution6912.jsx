/**
 * @file PensionReconciliationResolution6912.jsx
 * @description Accessible, responsive, offline-capable guided workflow shell for Issue #6912:
 * Pension Disbursement Reconciliation and Missing-Payment Resolution.
 */

import { useEffect, useRef, useState } from 'react';
import {
  CATALOG_AS_OF_DATE,
  clearStoredState,
  DEFAULT_SESSION_STATE,
  detectSensitiveData,
  getTodayIsoDate,
  ISSUE_NUMBER,
  loadStoredState,
  NON_GOVERNMENT_NOTICE,
  PRIVACY_NOTICE,
  RULE_VERSION,
  sanitizeStateForSave,
  saveStoredState,
  STORAGE_KEY,
  SYNTHETIC_SAMPLE_CYCLES,
} from './adapter.js';
import {
  DocsAndStatusStep,
  PrivacyAndStorageStep,
  ReconcileCyclesStep,
  RouteDecisionStep,
  SourcesAndReportStep,
} from './WorkflowSteps.jsx';
import './workspace.css';

const STEPS = Object.freeze([
  Object.freeze({ id: 'route', num: 1, label: 'Decision Guide' }),
  Object.freeze({ id: 'reconcile', num: 2, label: 'Reconciliation' }),
  Object.freeze({ id: 'docs', num: 3, label: 'Docs & Statuses' }),
  Object.freeze({ id: 'sources', num: 4, label: 'Sources & Report' }),
  Object.freeze({ id: 'privacy', num: 5, label: 'Privacy & Storage' }),
]);

function getInitialOnlineState() {
  if (typeof navigator === 'undefined' || typeof navigator.onLine !== 'boolean') {
    return true;
  }
  return navigator.onLine;
}

export default function PensionReconciliationResolution6912({
  initialLoading = false,
  initialError = '',
  initialTab = 'route',
  asOfDate,
  storageAdapter,
}) {
  const effectiveAsOfDate = asOfDate || getTodayIsoDate();
  const [loading, setLoading] = useState(initialLoading);
  const [loadError, setLoadError] = useState(initialError);
  const [isOnline, setIsOnline] = useState(getInitialOnlineState);
  const [activeStep, setActiveStep] = useState(
    STEPS.some((step) => step.id === initialTab) ? initialTab : 'route',
  );
  const [reportSourceId, setReportSourceId] = useState('');
  const [noteRedactionNotice, setNoteRedactionNotice] = useState('');
  const [announcement, setAnnouncement] = useState('');
  const stepRefs = useRef([]);

  const [initialLoad] = useState(() => loadStoredState(storageAdapter));
  const [sessionState, setSessionState] = useState(initialLoad.state);
  const [noteDraft, setNoteDraft] = useState(() => initialLoad.state.privateNotes || '');
  const [storageMessage, setStorageMessage] = useState(initialLoad.warning || '');

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onOnline = () => {
      setIsOnline(true);
      setAnnouncement('Back online. Official external links are active again.');
    };
    const onOffline = () => {
      setIsOnline(false);
      setAnnouncement('You are offline. All local routing, checklists, status explainers, and calculations continue to work.');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const persistIfAllowed = (nextState, message) => {
    const clean = sanitizeStateForSave(nextState);
    setSessionState(clean);
    const result = saveStoredState(clean, storageAdapter);
    if (result.error) {
      setStorageMessage(result.error);
    } else if (message) {
      setStorageMessage(message);
    } else if (!clean.consentToStoreLocally) {
      setStorageMessage('Memory-only mode active (nothing written to browser storage).');
    } else if (result.saved) {
      setStorageMessage('Saved redacted copy locally in this browser only.');
    }
  };

  const activeIndex = Math.max(
    0,
    STEPS.findIndex((step) => step.id === activeStep),
  );

  const selectStepByIndex = (idx, focusBtn = false) => {
    const safeIdx = (idx + STEPS.length) % STEPS.length;
    const target = STEPS[safeIdx];
    setActiveStep(target.id);
    setAnnouncement(`Step ${target.num} of ${STEPS.length}: ${target.label}.`);
    if (focusBtn) {
      stepRefs.current[safeIdx]?.focus();
    }
  };

  const handleStepKeyDown = (event, idx) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      selectStepByIndex(idx + 1, true);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      selectStepByIndex(idx - 1, true);
    } else if (event.key === 'Home') {
      event.preventDefault();
      selectStepByIndex(0, true);
    } else if (event.key === 'End') {
      event.preventDefault();
      selectStepByIndex(STEPS.length - 1, true);
    }
  };

  const handleToggleConsent = (enabled) => {
    if (!enabled) {
      clearStoredState(storageAdapter);
      const next = sanitizeStateForSave({ ...sessionState, consentToStoreLocally: false });
      setSessionState(next);
      setStorageMessage('Local storage disabled and saved copy deleted.');
      setAnnouncement('Local storage disabled.');
      return;
    }
    persistIfAllowed(
      { ...sessionState, consentToStoreLocally: true },
      'Opted in: redacted state is saved inside this browser only.',
    );
    setAnnouncement('Local browser storage enabled.');
  };

  const handleClearAll = () => {
    clearStoredState(storageAdapter);
    setSessionState(sanitizeStateForSave(DEFAULT_SESSION_STATE));
    setNoteDraft('');
    setNoteRedactionNotice('');
    setStorageMessage('Cleared all local data and reset to memory-only mode.');
    setAnnouncement('All local data cleared.');
  };

  const handleJumpToReport = (sourceId) => {
    setReportSourceId(sourceId);
    selectStepByIndex(3, false);
  };

  const handleToggleDoc = (docId) => {
    const set = new Set(sessionState.checkedDocIds);
    if (set.has(docId)) set.delete(docId);
    else set.add(docId);
    persistIfAllowed({ ...sessionState, checkedDocIds: [...set] });
  };

  return (
    <div className="prr6912-root">
      <a className="prr6912-skip-link" href="#prr6912-main-panel">
        Skip to active workflow step
      </a>

      <div className="prr6912-sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      <header className="prr6912-header">
        <p className="prr6912-eyebrow">Civic Help Setu · Guided Workflow #{ISSUE_NUMBER}</p>
        <h1>Pension Disbursement Reconciliation &amp; Missing-Payment Resolution</h1>
        <p className="prr6912-muted">
          Identify the responsible Central, State/UT, District, or Local-Body authority, verify
          source freshness, reconcile missed payment cycles privately, prepare documents, and find
          safe escalation paths.
        </p>
        <div className="prr6912-meta-row">
          <span className="prr6912-pill">Rule version: {RULE_VERSION}</span>
          <span className="prr6912-pill">Catalog reviewed: {CATALOG_AS_OF_DATE}</span>
          <span className="prr6912-pill">
            Storage: {sessionState.consentToStoreLocally ? 'Local opt-in' : 'Memory-only'}
          </span>
          <span className="prr6912-pill">{isOnline ? 'Online' : 'Offline mode'}</span>
        </div>
      </header>

      <div className="prr6912-banner prr6912-banner-info" role="note" aria-label="Scope disclaimer">
        <strong>Independent guide:</strong> {NON_GOVERNMENT_NOTICE}
      </div>

      <div className="prr6912-banner prr6912-banner-warn" role="note" aria-label="Privacy reminder">
        <strong>Privacy first:</strong> {PRIVACY_NOTICE}
      </div>

      {!isOnline ? (
        <div className="prr6912-banner prr6912-banner-warn" role="status">
          <strong>You are offline:</strong> External official links require connectivity, but your
          routing rules, freshness metadata, cycle reconciliation, checklists, status explainers,
          and redacted drafts work completely offline.
        </div>
      ) : null}

      {storageMessage ? (
        <div className="prr6912-banner prr6912-banner-info" role="status">
          {storageMessage}
        </div>
      ) : null}

      {loading ? (
        <section className="prr6912-panel" role="status" aria-busy="true" aria-label="Loading workflow">
          <h2>Loading pension reconciliation guidance…</h2>
          <p className="prr6912-muted">Preparing local catalog and jurisdiction routing rules.</p>
          <div className="prr6912-actions">
            <button
              type="button"
              className="prr6912-btn"
              onClick={() => {
                setLoading(false);
                setAnnouncement('Workflow ready.');
              }}
            >
              Show workflow now
            </button>
          </div>
        </section>
      ) : loadError ? (
        <section className="prr6912-panel" role="alert" aria-label="Workflow load error">
          <h2>Could not load workflow state</h2>
          <p className="prr6912-banner prr6912-banner-err">{loadError}</p>
          <div className="prr6912-actions">
            <button
              type="button"
              className="prr6912-btn prr6912-btn-primary"
              onClick={() => {
                setLoadError('');
                setAnnouncement('Recovered into memory-only mode.');
              }}
            >
              Retry in memory-only mode
            </button>
          </div>
        </section>
      ) : (
        <>
          <nav aria-label="Pension reconciliation workflow steps">
            <div className="prr6912-stepper" role="tablist" aria-label="Guided workflow steps">
              {STEPS.map((step, idx) => {
                const isActive = step.id === activeStep;
                return (
                  <button
                    key={step.id}
                    ref={(el) => {
                      stepRefs.current[idx] = el;
                    }}
                    id={`prr6912-tab-${step.id}`}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-current={isActive ? 'step' : undefined}
                    aria-controls="prr6912-main-panel"
                    tabIndex={isActive ? 0 : -1}
                    className="prr6912-step-btn"
                    onClick={() => selectStepByIndex(idx, false)}
                    onKeyDown={(event) => handleStepKeyDown(event, idx)}
                  >
                    <span className="prr6912-step-num" aria-hidden="true">
                      {step.num}
                    </span>
                    <span>{step.label}</span>
                  </button>
                );
              })}
            </div>
          </nav>

          <main
            id="prr6912-main-panel"
            className="prr6912-panel"
            role="tabpanel"
            aria-labelledby={`prr6912-tab-${activeStep}`}
            tabIndex={-1}
          >
            {activeStep === 'route' ? (
              <RouteDecisionStep
                selection={sessionState.selection}
                onChangeSelection={(selection) => {
                  persistIfAllowed({ ...sessionState, selection });
                  setAnnouncement('Updated jurisdiction and authority routing.');
                }}
                asOfDate={effectiveAsOfDate}
                isOnline={isOnline}
                onReportSource={handleJumpToReport}
              />
            ) : null}

            {activeStep === 'reconcile' ? (
              <ReconcileCyclesStep
                entries={sessionState.entries}
                privateNotes={noteDraft}
                noteRedactionNotice={noteRedactionNotice}
                sampleCycles={SYNTHETIC_SAMPLE_CYCLES}
                onAddEntry={(entry) => {
                  persistIfAllowed({ ...sessionState, entries: [...sessionState.entries, entry] });
                  setAnnouncement(`Added payment cycle ${entry.month}.`);
                }}
                onRemoveEntry={(id) => {
                  persistIfAllowed({
                    ...sessionState,
                    entries: sessionState.entries.filter((item) => item.id !== id),
                  });
                  setAnnouncement('Removed payment cycle.');
                }}
                onLoadDemo={(samples) => {
                  persistIfAllowed({ ...sessionState, entries: [...samples] });
                  setAnnouncement('Loaded synthetic demo cycles.');
                }}
                onClearEntries={() => {
                  persistIfAllowed({ ...sessionState, entries: [] });
                  setAnnouncement('Cleared all logged payment cycles.');
                }}
                onChangeNotes={(notes) => {
                  setNoteDraft(notes);
                  const findings = detectSensitiveData(notes);
                  if (findings.length > 0) {
                    const labels = findings.map((f) => f.label).join(', ');
                    setNoteRedactionNotice(
                      `Sensitive pattern detected (${labels}) — automatically redacted before saving or exporting.`,
                    );
                    setAnnouncement(`Sensitive data detected: ${labels}.`);
                  } else {
                    setNoteRedactionNotice('');
                  }
                  persistIfAllowed({ ...sessionState, privateNotes: notes });
                }}
              />
            ) : null}

            {activeStep === 'docs' ? (
              <DocsAndStatusStep
                selection={sessionState.selection}
                checkedDocIds={sessionState.checkedDocIds}
                onToggleDoc={handleToggleDoc}
                asOfDate={effectiveAsOfDate}
                isOnline={isOnline}
                onReportSource={handleJumpToReport}
              />
            ) : null}

            {activeStep === 'sources' ? (
              <SourcesAndReportStep
                sessionState={sessionState}
                asOfDate={effectiveAsOfDate}
                isOnline={isOnline}
                preselectedSourceId={reportSourceId}
              />
            ) : null}

            {activeStep === 'privacy' ? (
              <PrivacyAndStorageStep
                consentToStoreLocally={sessionState.consentToStoreLocally}
                onToggleConsent={handleToggleConsent}
                onClearAll={handleClearAll}
                storageMessage={storageMessage}
                storageKey={STORAGE_KEY}
              />
            ) : null}

            <div className="prr6912-step-footer">
              <button
                type="button"
                className="prr6912-btn"
                disabled={activeIndex === 0}
                onClick={() => selectStepByIndex(activeIndex - 1, true)}
              >
                Previous step
              </button>
              <span className="prr6912-muted">
                Step {activeIndex + 1} of {STEPS.length}
              </span>
              <button
                type="button"
                className="prr6912-btn prr6912-btn-primary"
                disabled={activeIndex === STEPS.length - 1}
                onClick={() => selectStepByIndex(activeIndex + 1, true)}
              >
                Next step
              </button>
            </div>
          </main>
        </>
      )}
    </div>
  );
}
