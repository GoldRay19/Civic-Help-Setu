/**
 * @file PublicGrievanceEscalationTracker6909.jsx
 * @description Standalone, responsive, accessible guided workflow for Issue #6909
 * (Time-Bound Public Grievance Escalation and Appeal Tracker).
 * Auto-discovered via `src/learn/routes/time-bound-public-grievance-escalation-appeal-tracker-6909.js`.
 */

import { Component, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_GUIDE_INPUT,
  DEFAULT_REFERENCE_DATE,
  FEATURE_TITLE,
  ISSUE_ID,
  validateGuideInput,
} from './schema.js';
import {
  clearLocalPreferences,
  loadLocalPreferences,
  saveLocalPreferences,
} from './storage.js';
import {
  calculateTimelineWindows,
  resolveGrievanceWorkflow,
} from './workflowEngine.js';
import {
  AuthorityPathwayPanel,
  DocumentsPacketPanel,
  ProcessTimelinePanel,
  SourcesAndCorrectionsPanel,
  StatusDecoderPanel,
  TriageStepPanel,
} from './WorkflowPanels.jsx';
import './workspace.css';

const STEPS = Object.freeze([
  { id: 'triage', label: '1. Triage' },
  { id: 'authority', label: '2. Authorities' },
  { id: 'timeline', label: '3. Stages & SLA' },
  { id: 'documents', label: '4. Documents' },
  { id: 'status', label: '5. Status Decoder' },
  { id: 'sources', label: '6. Sources & Corrections' },
]);

class WorkspaceErrorBoundary extends Component {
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
        <section className="pgt-workspace pgt-error-fallback" role="alert">
          <h1>{FEATURE_TITLE}</h1>
          <p>
            Something went wrong while displaying the workflow. Your data was not sent to any server.
          </p>
          <button
            type="button"
            className="pgt-btn pgt-btn-primary"
            onClick={() => {
              this.setState({ hasError: false });
              this.props.onReset?.();
            }}
          >
            Reset workspace
          </button>
        </section>
      );
    }
    return this.props.children;
  }
}

export function PublicGrievanceEscalationTracker6909Content({
  referenceDate = DEFAULT_REFERENCE_DATE,
  initialStep = 'triage',
  initialOnline,
  isLoading = false,
  storageAdapter,
}) {
  const loaded = useMemo(() => loadLocalPreferences(storageAdapter), [storageAdapter]);

  const [activeStep, setActiveStep] = useState(
    STEPS.some((s) => s.id === initialStep) ? initialStep : 'triage'
  );
  const [guideInput, setGuideInput] = useState(loaded.guideInput);
  const [validationErrors, setValidationErrors] = useState({});
  const [checkedDocIds, setCheckedDocIds] = useState(loaded.checkedDocIds);
  const [consentToStoreLocally, setConsentToStoreLocally] = useState(loaded.consentToStoreLocally);
  const [storageNotice, setStorageNotice] = useState(loaded.storageNotice);
  const [prefillSourceId, setPrefillSourceId] = useState('');
  const [focusCorrectionToken, setFocusCorrectionToken] = useState(0);
  const [liveStatus, setLiveStatus] = useState('');

  const [timelineInput, setTimelineInput] = useState({
    filingDate: '',
    closureDate: '',
    referenceDate,
    holidayBufferDays: 0,
  });
  const [timelineResult, setTimelineResult] = useState(null);

  const [onlineState, setOnlineState] = useState(() => {
    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
      return navigator.onLine;
    }
    return true;
  });
  const isOnline = typeof initialOnline === 'boolean' ? initialOnline : onlineState;

  const tabRefs = useRef([]);

  useEffect(() => {
    if (typeof initialOnline === 'boolean' || typeof window === 'undefined') return undefined;
    const handleOnline = () => setOnlineState(true);
    const handleOffline = () => setOnlineState(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [initialOnline]);

  const workflow = useMemo(
    () => resolveGrievanceWorkflow(guideInput, referenceDate),
    [guideInput, referenceDate]
  );

  const persistIfOptedIn = (nextConsent, nextInput, nextCheckedIds) => {
    const result = saveLocalPreferences(
      {
        consentToStoreLocally: nextConsent,
        guideInput: nextInput,
        checkedDocIds: nextCheckedIds,
      },
      storageAdapter
    );
    setStorageNotice(result.notice);
  };

  const handleFieldChange = (field, value) => {
    const next = { ...guideInput, [field]: value };
    setGuideInput(next);
    setValidationErrors((prev) => {
      if (!Object.hasOwn(prev, field)) return prev;
      const copy = { ...prev };
      Reflect.deleteProperty(copy, field);
      return copy;
    });
    if (consentToStoreLocally) {
      persistIfOptedIn(true, next, checkedDocIds);
    }
  };

  const handleTriageSubmit = () => {
    const check = validateGuideInput(guideInput);
    if (!check.valid) {
      setValidationErrors(check.errors);
      setLiveStatus('Please fix the highlighted triage selections before continuing.');
      return;
    }
    setValidationErrors({});
    setActiveStep('authority');
    setLiveStatus('Showing jurisdiction-aware authority pathway and official source indicators.');
  };

  const handleToggleDoc = (docId) => {
    const next = checkedDocIds.includes(docId)
      ? checkedDocIds.filter((id) => id !== docId)
      : [...checkedDocIds, docId];
    setCheckedDocIds(next);
    if (consentToStoreLocally) {
      persistIfOptedIn(true, guideInput, next);
    }
  };

  const handleToggleConsent = (enabled) => {
    setConsentToStoreLocally(enabled);
    persistIfOptedIn(enabled, guideInput, checkedDocIds);
    setLiveStatus(
      enabled
        ? 'Opted in to saving non-sensitive selections locally on this device.'
        : 'Local saving disabled and previously stored entries removed.'
    );
  };

  const handleClearAllData = () => {
    const res = clearLocalPreferences(storageAdapter);
    setConsentToStoreLocally(false);
    setGuideInput({ ...DEFAULT_GUIDE_INPUT });
    setCheckedDocIds([]);
    setValidationErrors({});
    setTimelineInput({
      filingDate: '',
      closureDate: '',
      referenceDate,
      holidayBufferDays: 0,
    });
    setTimelineResult(null);
    setPrefillSourceId('');
    setFocusCorrectionToken(0);
    setStorageNotice(res.notice);
    setLiveStatus('All session and local preferences cleared.');
  };

  const handleTimelineInputChange = (field, value) => {
    setTimelineInput((current) => ({ ...current, [field]: value }));
  };

  const handleCalculateTimeline = () => {
    const result = calculateTimelineWindows(timelineInput, workflow.primarySource);
    setTimelineResult(result);
    setLiveStatus(
      result.ok
        ? 'Illustrative SLA and appeal windows updated.'
        : 'Check the date or holiday buffer fields to calculate windows.'
    );
  };

  const handleReportCorrection = (sourceId) => {
    setPrefillSourceId(sourceId);
    setFocusCorrectionToken((prev) => prev + 1);
    setActiveStep('sources');
    setLiveStatus(`Prepared correction report form for source ${sourceId}.`);
  };

  const handleTabKeyDown = (event, index) => {
    let targetIndex = -1;
    if (event.key === 'ArrowRight') {
      targetIndex = (index + 1) % STEPS.length;
    } else if (event.key === 'ArrowLeft') {
      targetIndex = (index - 1 + STEPS.length) % STEPS.length;
    } else if (event.key === 'Home') {
      targetIndex = 0;
    } else if (event.key === 'End') {
      targetIndex = STEPS.length - 1;
    }
    if (targetIndex >= 0) {
      event.preventDefault();
      setActiveStep(STEPS[targetIndex].id);
      tabRefs.current.at(targetIndex)?.focus();
    }
  };

  return (
    <div className="pgt-workspace" data-issue-id={ISSUE_ID}>
      <header className="pgt-hero">
        <p className="pgt-kicker">Independent civic navigation aid · Issue #{ISSUE_ID}</p>
        <h1>{FEATURE_TITLE}</h1>
        <p className="pgt-lead">
          Understand the right public authority, official process stages, document checklist, status remarks, and safe escalation options across Central, State/UT, District, and Local-Body channels.
        </p>

        <div className="pgt-scope-banner" role="note">
          <strong>Important scope notice:</strong> {workflow.scopeNotice} It is{' '}
          <strong>not</strong> a government service, legal determination, emergency dispatch system, or guarantee of eligibility or outcome. For immediate emergencies in India, call <strong>112</strong> or contact local emergency services directly.
        </div>

        {!isOnline && (
          <div className="pgt-alert pgt-alert-warning" role="status" aria-live="polite">
            <strong>You appear to be offline.</strong> Guided routing, deadline estimation, document checklists, status explanations, and local redacted drafts continue working offline. External official portal links require an internet connection.
          </div>
        )}

        {storageNotice && (
          <p className="pgt-storage-status" role="status" aria-live="polite">
            {storageNotice}
          </p>
        )}
      </header>

      <nav aria-label="Guided workflow steps">
        <div className="pgt-tablist" role="tablist" aria-label="Grievance escalation workflow sections">
          {STEPS.map((step, index) => {
            const isSelected = activeStep === step.id;
            return (
              <button
                key={step.id}
                ref={(el) => {
                  tabRefs.current.splice(index, 1, el);
                }}
                id={`pgt-tab-${step.id}`}
                type="button"
                role="tab"
                className={`pgt-tab${isSelected ? ' pgt-tab-active' : ''}`}
                aria-selected={isSelected}
                aria-current={isSelected ? 'step' : undefined}
                aria-controls={`pgt-tabpanel-${step.id}`}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => setActiveStep(step.id)}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
              >
                {step.label}
              </button>
            );
          })}
        </div>
      </nav>

      <p className="pgt-sr-only" role="status" aria-live="polite">
        {liveStatus}
      </p>

      <main
        id={`pgt-tabpanel-${activeStep}`}
        role="tabpanel"
        aria-labelledby={`pgt-tab-${activeStep}`}
        aria-busy={isLoading ? 'true' : undefined}
        className="pgt-main"
      >
        {isLoading ? (
          <section className="pgt-panel pgt-loading-state" role="status" aria-live="polite">
            <h2>Loading grievance workflow guidance…</h2>
            <p className="pgt-muted">Preparing jurisdiction-aware sources, checklists, and freshness indicators locally.</p>
            <div className="pgt-skeleton-line" aria-hidden="true" />
            <div className="pgt-skeleton-line pgt-skeleton-short" aria-hidden="true" />
            <div className="pgt-skeleton-card" aria-hidden="true" />
          </section>
        ) : (
          <>
            {activeStep === 'triage' && (
              <TriageStepPanel
                guideInput={guideInput}
                validationErrors={validationErrors}
                onChange={handleFieldChange}
                onSubmitNext={handleTriageSubmit}
                alerts={workflow.alerts}
                decision={workflow.decision}
              />
            )}

            {activeStep === 'authority' && (
              <AuthorityPathwayPanel
                workflow={workflow}
                onReportCorrection={handleReportCorrection}
                onNext={() => setActiveStep('timeline')}
              />
            )}

            {activeStep === 'timeline' && (
              <ProcessTimelinePanel
                workflow={workflow}
                referenceDate={referenceDate}
                timelineInput={timelineInput}
                onTimelineInputChange={handleTimelineInputChange}
                timelineResult={timelineResult}
                onCalculate={handleCalculateTimeline}
                onNext={() => setActiveStep('documents')}
              />
            )}

            {activeStep === 'documents' && (
              <DocumentsPacketPanel
                workflow={workflow}
                checkedDocIds={checkedDocIds}
                onToggleDoc={handleToggleDoc}
                timelineResult={timelineResult}
                consentToStoreLocally={consentToStoreLocally}
                onToggleConsent={handleToggleConsent}
                onClearAllData={handleClearAllData}
                storageNotice={storageNotice}
              />
            )}

            {activeStep === 'status' && <StatusDecoderPanel />}

            {activeStep === 'sources' && (
              <SourcesAndCorrectionsPanel
                referenceDate={referenceDate}
                prefillSourceId={prefillSourceId}
                focusCorrectionToken={focusCorrectionToken}
                onSelectCorrectionSource={setPrefillSourceId}
              />
            )}
          </>
        )}
      </main>

      <footer className="pgt-footer">
        <p>
          <strong>Data privacy:</strong> Zero backend submission. By default all inputs stay in session memory only. Reference date for freshness checks: {referenceDate}.
        </p>
        <p>
          Always confirm current statutory rules, fees, and appeal deadlines directly on official <code>.gov.in</code> / <code>.nic.in</code> portals.
        </p>
      </footer>
    </div>
  );
}

export default function PublicGrievanceEscalationTracker6909(props) {
  return (
    <WorkspaceErrorBoundary>
      <PublicGrievanceEscalationTracker6909Content {...props} />
    </WorkspaceErrorBoundary>
  );
}
