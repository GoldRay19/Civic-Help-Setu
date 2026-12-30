/**
 * @file SchemeConvergencePathwayPlanner6908.jsx
 * @description Standalone, responsive, accessible guided civic workflow for Issue #6908
 * (Integrated Government Scheme Convergence and Eligibility Pathway Planner).
 * Auto-discovered via `src/learn/routes/integrated-scheme-convergence-eligibility-pathway-planner-6908.js`.
 */

import { Component, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_PATHWAY_INPUT,
  DEFAULT_REFERENCE_DATE,
  FEATURE_TITLE,
  ISSUE_ID,
  SCOPE_BOUNDARY_NOTICE,
  validatePathwayInput,
} from './schema.js';
import { KNOWN_SCHEME_IDS, resolvePathwayWorkflow } from './pathwayEngine.js';
import {
  clearLocalPreferences,
  loadLocalPreferences,
  saveLocalPreferences,
} from './storage.js';
import {
  AuthorityRoutingPanel,
  ConvergencePathwayPanel,
  DocumentsPacketPanel,
  SetupDecisionPanel,
  SourcesCorrectionsPanel,
  StatusEscalationPanel,
} from './WorkflowPanels.jsx';
import './workspace.css';

const STEPS = Object.freeze([
  { id: 'setup', label: '1. Setup & Schemes' },
  { id: 'authorities', label: '2. Authorities' },
  { id: 'convergence', label: '3. Convergence & Stages' },
  { id: 'documents', label: '4. Documents & Packet' },
  { id: 'status', label: '5. Status & Escalation' },
  { id: 'sources', label: '6. Sources & Corrections' },
]);

export class WorkspaceErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <section className="scp6908-workspace" role="alert">
          <div className="scp6908-banner scp6908-banner--danger">
            <h1>{FEATURE_TITLE}</h1>
            <p>
              Something went wrong while displaying this workflow. Nothing was transmitted to any
              server.
            </p>
            <div className="scp6908-btn-row">
              <button
                type="button"
                className="scp6908-btn scp6908-btn--primary"
                onClick={() => {
                  this.setState({ hasError: false });
                  this.props.onReset?.();
                }}
              >
                Reset workspace
              </button>
            </div>
          </div>
        </section>
      );
    }
    return this.props.children;
  }
}

export function SchemeConvergencePathwayPlanner6908Content({
  referenceDate = DEFAULT_REFERENCE_DATE,
  initialStep = 'setup',
  initialOnline,
  isLoading = false,
  storageAdapter,
}) {
  const initialPrefs = useMemo(() => loadLocalPreferences(storageAdapter), [storageAdapter]);

  const [activeStep, setActiveStep] = useState(
    STEPS.some((s) => s.id === initialStep) ? initialStep : 'setup'
  );
  const [pathwayInput, setPathwayInput] = useState(initialPrefs.pathwayInput);
  const [checkedDocIds, setCheckedDocIds] = useState(initialPrefs.checkedDocIds);
  const [consentToStoreLocally, setConsentToStoreLocally] = useState(
    initialPrefs.consentToStoreLocally
  );
  const [storageNotice, setStorageNotice] = useState(initialPrefs.storageNotice);
  const [announcement, setAnnouncement] = useState('');
  const [prefillSource, setPrefillSource] = useState(null);
  const [isOnline, setIsOnline] = useState(() => {
    if (typeof initialOnline === 'boolean') return initialOnline;
    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
      return navigator.onLine;
    }
    return true;
  });

  const tabRefs = useRef([]);
  const panelRef = useRef(null);

  useEffect(() => {
    if (typeof initialOnline === 'boolean' || typeof window === 'undefined') return undefined;
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [initialOnline]);

  const persistIfConsented = useCallback(
    (nextInput, nextDocs, consented = consentToStoreLocally) => {
      if (!consented) return;
      const res = saveLocalPreferences(
        { consentToStoreLocally: true, pathwayInput: nextInput, checkedDocIds: nextDocs },
        storageAdapter
      );
      setStorageNotice(res.notice);
    },
    [consentToStoreLocally, storageAdapter]
  );

  const validation = useMemo(
    () => validatePathwayInput(pathwayInput, KNOWN_SCHEME_IDS),
    [pathwayInput]
  );

  const pathway = useMemo(
    () => resolvePathwayWorkflow(pathwayInput, referenceDate),
    [pathwayInput, referenceDate]
  );

  const handleChangeInput = useCallback(
    (patch) => {
      const next = { ...pathwayInput, ...patch };
      setPathwayInput(next);
      persistIfConsented(next, checkedDocIds);
    },
    [pathwayInput, checkedDocIds, persistIfConsented]
  );

  const handleToggleScheme = useCallback(
    (schemeId) => {
      const exists = pathwayInput.selectedSchemeIds.includes(schemeId);
      const nextSchemes = exists
        ? pathwayInput.selectedSchemeIds.filter((id) => id !== schemeId)
        : [...pathwayInput.selectedSchemeIds, schemeId];
      const next = { ...pathwayInput, selectedSchemeIds: nextSchemes };
      setPathwayInput(next);
      persistIfConsented(next, checkedDocIds);
    },
    [pathwayInput, checkedDocIds, persistIfConsented]
  );

  const handleSelectRecommended = useCallback(
    (ids) => {
      const uniqueIds = Array.from(new Set(ids));
      const next = { ...pathwayInput, selectedSchemeIds: uniqueIds };
      setPathwayInput(next);
      persistIfConsented(next, checkedDocIds);
      setAnnouncement(`Updated selection to ${uniqueIds.length} context-matching schemes.`);
    },
    [pathwayInput, checkedDocIds, persistIfConsented]
  );

  const handleClearSchemes = useCallback(() => {
    const next = { ...pathwayInput, selectedSchemeIds: [] };
    setPathwayInput(next);
    persistIfConsented(next, checkedDocIds);
    setAnnouncement('Cleared scheme selection.');
  }, [pathwayInput, checkedDocIds, persistIfConsented]);

  const handleToggleDoc = useCallback(
    (docId) => {
      const next = checkedDocIds.includes(docId)
        ? checkedDocIds.filter((id) => id !== docId)
        : [...checkedDocIds, docId];
      setCheckedDocIds(next);
      persistIfConsented(pathwayInput, next);
    },
    [checkedDocIds, pathwayInput, persistIfConsented]
  );

  const handleClearDocs = useCallback(() => {
    setCheckedDocIds([]);
    persistIfConsented(pathwayInput, []);
    setAnnouncement('All document checklist boxes unchecked.');
  }, [pathwayInput, persistIfConsented]);

  const handleToggleConsent = (checked) => {
    setConsentToStoreLocally(checked);
    if (!checked) {
      const res = clearLocalPreferences(storageAdapter);
      setStorageNotice(res.notice);
      setAnnouncement('Local storage disabled and saved preferences removed.');
    } else {
      const res = saveLocalPreferences(
        { consentToStoreLocally: true, pathwayInput, checkedDocIds },
        storageAdapter
      );
      setStorageNotice(res.notice);
      setAnnouncement('Non-sensitive selections will be stored in this browser only.');
    }
  };

  const handleClearAll = () => {
    const res = clearLocalPreferences(storageAdapter);
    setConsentToStoreLocally(false);
    setPathwayInput({
      ...DEFAULT_PATHWAY_INPUT,
      selectedSchemeIds: [...DEFAULT_PATHWAY_INPUT.selectedSchemeIds],
    });
    setCheckedDocIds([]);
    setPrefillSource(null);
    setStorageNotice(res.notice);
    setAnnouncement('Workspace reset and all local data cleared.');
  };

  const handleReportSource = useCallback((source) => {
    setPrefillSource(source);
    setActiveStep('sources');
    setAnnouncement(`Opened correction draft pre-filled for ${source.title}.`);
    panelRef.current?.focus?.();
  }, []);

  const selectStep = (stepId, focusTab = false) => {
    setActiveStep(stepId);
    const idx = STEPS.findIndex((s) => s.id === stepId);
    if (focusTab && idx >= 0) {
      tabRefs.current[idx]?.focus?.();
    }
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % STEPS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + STEPS.length) % STEPS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = STEPS.length - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      selectStep(STEPS[nextIndex].id, true);
    }
  };

  const currentIdx = STEPS.findIndex((s) => s.id === activeStep);
  const prevStep = currentIdx > 0 ? STEPS[currentIdx - 1] : null;
  const nextStep = currentIdx < STEPS.length - 1 ? STEPS[currentIdx + 1] : null;

  return (
    <main className="scp6908-workspace" id="scp6908-top">
      <a className="scp6908-skip-link" href="#scp6908-main-panel">
        Skip to workflow panel
      </a>

      <header className="scp6908-hero">
        <p className="scp6908-kicker">Civic Help Setu • Guided Workflow #{ISSUE_ID}</p>
        <h1>{FEATURE_TITLE}</h1>
        <p className="scp6908-lead">
          Map overlapping Central, State/UT, District, and Local-Body welfare schemes, check
          published convergence and non-duplication rules, sequence your applications, prepare a
          de-duplicated document checklist, and follow safe official escalation routes.
        </p>
      </header>

      <section className="scp6908-banner" aria-label="Scope and non-government disclaimer">
        <strong>{SCOPE_BOUNDARY_NOTICE.heading}</strong>
        <p>{SCOPE_BOUNDARY_NOTICE.body}</p>
        <p className="scp6908-muted">{SCOPE_BOUNDARY_NOTICE.emergencyNote}</p>
      </section>

      {!isOnline && (
        <section
          className="scp6908-banner scp6908-banner--warning"
          role="status"
          data-testid="offline-banner"
        >
          <strong>You appear to be offline.</strong>
          <p>
            This planner continues to run locally in your browser. External official links cannot be
            opened until connectivity returns — use CSC, Gram Panchayat/Block, Ward/ULB, or District
            Collectorate helpdesks for offline filing near deadlines.
          </p>
        </section>
      )}

      <section className="scp6908-privacy-bar" aria-label="Privacy and local storage controls">
        <div>
          <strong>Privacy mode:</strong>{' '}
          {consentToStoreLocally
            ? 'Opt-in browser storage (non-sensitive selections only; no notes or IDs)'
            : 'Memory-only session (nothing saved after closing tab)'}
          {storageNotice && (
            <span className="scp6908-muted" style={{ display: 'block', fontSize: '0.82rem' }}>
              {storageNotice}
            </span>
          )}
        </div>
        <div className="scp6908-privacy-controls">
          <label className="scp6908-checkbox-inline">
            <input
              type="checkbox"
              checked={consentToStoreLocally}
              onChange={(e) => handleToggleConsent(e.target.checked)}
            />
            <span>Save non-sensitive choices on this device</span>
          </label>
          <button
            type="button"
            className="scp6908-btn scp6908-btn--subtle scp6908-btn--danger"
            onClick={handleClearAll}
          >
            Clear all local data
          </button>
        </div>
      </section>

      <div className="scp6908-sr-only" role="status" aria-live="polite">
        {announcement}
      </div>

      {isLoading ? (
        <section
          className="scp6908-panel"
          role="status"
          aria-busy="true"
          aria-label="Loading workflow"
          data-testid="loading-skeleton"
        >
          <h2>Loading scheme convergence planner…</h2>
          <div className="scp6908-skeleton">
            <div className="scp6908-skeleton-bar" />
            <div className="scp6908-skeleton-bar scp6908-skeleton-bar--tall" />
            <div className="scp6908-skeleton-bar scp6908-skeleton-bar--tall" />
          </div>
        </section>
      ) : (
        <>
          <div className="scp6908-tablist" role="tablist" aria-label="Workflow steps">
            {STEPS.map((step, index) => {
              const selected = step.id === activeStep;
              return (
                <button
                  key={step.id}
                  id={`scp6908-tab-${step.id}`}
                  ref={(el) => {
                    tabRefs.current[index] = el;
                  }}
                  type="button"
                  role="tab"
                  className="scp6908-tab"
                  aria-selected={selected}
                  aria-controls={`scp6908-panel-${step.id}`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => selectStep(step.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                >
                  {step.label}
                </button>
              );
            })}
          </div>

          <div id="scp6908-main-panel" tabIndex={-1}>
            <section
              id={`scp6908-panel-${activeStep}`}
              ref={panelRef}
              className="scp6908-panel"
              role="tabpanel"
              aria-labelledby={`scp6908-tab-${activeStep}`}
              tabIndex={-1}
            >
              {activeStep === 'setup' && (
                <SetupDecisionPanel
                  input={pathwayInput}
                  validation={validation}
                  pathway={pathway}
                  onChangeInput={handleChangeInput}
                  onToggleScheme={handleToggleScheme}
                  onSelectRecommended={handleSelectRecommended}
                  onClearSchemes={handleClearSchemes}
                  onReportSource={handleReportSource}
                />
              )}

              {activeStep === 'authorities' && (
                <AuthorityRoutingPanel
                  pathway={pathway}
                  onReportSource={handleReportSource}
                />
              )}

              {activeStep === 'convergence' && (
                <ConvergencePathwayPanel
                  pathway={pathway}
                  onGoToStep={(id) => selectStep(id, true)}
                  onReportSource={handleReportSource}
                />
              )}

              {activeStep === 'documents' && (
                <DocumentsPacketPanel
                  pathway={pathway}
                  checkedDocIds={checkedDocIds}
                  onToggleDoc={handleToggleDoc}
                  onClearDocs={handleClearDocs}
                  onReportSource={handleReportSource}
                  onAnnounce={setAnnouncement}
                />
              )}

              {activeStep === 'status' && (
                <StatusEscalationPanel
                  pathway={pathway}
                  onReportSource={handleReportSource}
                />
              )}

              {activeStep === 'sources' && (
                <SourcesCorrectionsPanel
                  pathway={pathway}
                  prefillSource={prefillSource}
                  onClearPrefill={() => setPrefillSource(null)}
                  onAnnounce={setAnnouncement}
                />
              )}

              <footer className="scp6908-step-footer">
                <div>
                  {prevStep && (
                    <button
                      type="button"
                      className="scp6908-btn"
                      onClick={() => selectStep(prevStep.id, true)}
                    >
                      ← {prevStep.label}
                    </button>
                  )}
                </div>
                <div>
                  {nextStep && (
                    <button
                      type="button"
                      className="scp6908-btn scp6908-btn--primary"
                      onClick={() => selectStep(nextStep.id, true)}
                    >
                      {nextStep.label} →
                    </button>
                  )}
                </div>
              </footer>
            </section>
          </div>
        </>
      )}
    </main>
  );
}

export default function SchemeConvergencePathwayPlanner6908(props) {
  const [resetKey, setResetKey] = useState(0);
  return (
    <WorkspaceErrorBoundary onReset={() => setResetKey((k) => k + 1)}>
      <SchemeConvergencePathwayPlanner6908Content key={resetKey} {...props} />
    </WorkspaceErrorBoundary>
  );
}
