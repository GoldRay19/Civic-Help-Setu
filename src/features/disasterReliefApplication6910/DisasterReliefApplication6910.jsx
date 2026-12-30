/**
 * @file DisasterReliefApplication6910.jsx
 * @description Standalone, responsive, keyboard-accessible civic workflow for
 * Issue #6910: Disaster Relief Application and Multi-Agency Benefit Coordination.
 */

import { Component, useRef, useState, useSyncExternalStore } from 'react';
import {
  clearPersistedState,
  createDefaultPersistedState,
  loadPersistedState,
  savePersistedState,
} from './storage.js';
import { getTodayIsoDate, resolveReliefWorkflow } from './workflowEngine.js';
import {
  BenefitCoordinationPanel,
  DocumentsChecklistPanel,
  EmergencyAndScopeBanner,
  GuidedNavigatorPanel,
  PrivacyAndStoragePanel,
  SourcesAndCorrectionPanel,
  StagesAndStatusPanel,
} from './WorkflowPanels.jsx';
import './workspace.css';

const TABS = [
  { id: 'navigator', label: 'Guided Navigator' },
  { id: 'coordination', label: 'Multi-Agency Matrix' },
  { id: 'stages', label: 'Stages & Statuses' },
  { id: 'documents', label: 'Documents & Export' },
  { id: 'sources', label: 'Sources & Corrections' },
  { id: 'privacy', label: 'Privacy & Storage' },
];

function subscribeOnlineStatus(callback) {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('online', callback);
  window.addEventListener('offline', callback);
  return () => {
    window.removeEventListener('online', callback);
    window.removeEventListener('offline', callback);
  };
}

function getOnlineSnapshot() {
  if (typeof navigator === 'undefined' || typeof navigator.onLine !== 'boolean') return true;
  return navigator.onLine;
}

function getServerOnlineSnapshot() {
  return true;
}

class WorkflowErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error && error.message ? String(error.message) : 'Unexpected rendering error.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <section className="drap-page" aria-labelledby="drap-error-heading">
          <div className="drap-card drap-alert drap-alert--conflicting" role="alert">
            <h1 id="drap-error-heading">Unable to display Disaster Relief workflow</h1>
            <p>
              A client-side error interrupted this view ({this.state.errorMessage}). No data was
              sent to any server.
            </p>
            <button
              type="button"
              className="drap-btn drap-btn--primary"
              onClick={() => {
                clearPersistedState();
                this.setState({ hasError: false, errorMessage: '' });
                if (this.props.onReset) this.props.onReset();
              }}
            >
              Reset workflow &amp; try again
            </button>
          </div>
        </section>
      );
    }
    return this.props.children;
  }
}

function WorkflowInner({ referenceDate, initialLoading = false, forceError = false }) {
  if (forceError) {
    throw new Error('Simulated workflow error state');
  }

  const [initialLoaded] = useState(() => loadPersistedState());
  const [consentToStoreLocally, setConsentToStoreLocally] = useState(
    initialLoaded.state.consentToStoreLocally
  );
  const [guideInput, setGuideInput] = useState(initialLoaded.state.guideInput);
  const [checkedDocIds, setCheckedDocIds] = useState(initialLoaded.state.checkedDocIds);
  const [storageNotice, setStorageNotice] = useState(initialLoaded.notice);
  const [activeTab, setActiveTab] = useState('navigator');
  const [correctionSourceId, setCorrectionSourceId] = useState('mha-dm-sdrf-norms');
  const [localValidationErrors, setLocalValidationErrors] = useState({});
  const tabRefs = useRef([]);

  const isOnline = useSyncExternalStore(
    subscribeOnlineStatus,
    getOnlineSnapshot,
    getServerOnlineSnapshot
  );

  const effectiveDate = referenceDate || getTodayIsoDate();
  const resolved = resolveReliefWorkflow(guideInput, effectiveDate);

  const persistIfAllowed = (nextConsent, nextInput, nextChecked) => {
    const result = savePersistedState({
      consentToStoreLocally: nextConsent,
      guideInput: nextInput,
      checkedDocIds: nextChecked,
    });
    if (result.notice) setStorageNotice(result.notice);
  };

  const handleUpdateField = (field, value) => {
    const nextInput = { ...guideInput, [field]: value };
    setGuideInput(nextInput);
    setLocalValidationErrors((prev) => {
      if (!prev[field]) return prev;
      const copy = { ...prev };
      delete copy[field];
      return copy;
    });
    persistIfAllowed(consentToStoreLocally, nextInput, checkedDocIds);
  };

  const handleToggleArrayValue = (field, id) => {
    const current = Array.isArray(guideInput[field]) ? guideInput[field] : [];
    const exists = current.includes(id);
    const nextValues = exists ? current.filter((item) => item !== id) : [...current, id];

    if (field === 'lossCategories' && nextValues.length === 0) {
      setLocalValidationErrors((prev) => ({
        ...prev,
        lossCategories:
          'Select at least one impact or benefit category to view coordination guidance.',
      }));
      return;
    }

    setLocalValidationErrors((prev) => {
      if (!prev[field]) return prev;
      const copy = { ...prev };
      delete copy[field];
      return copy;
    });

    const nextInput = { ...guideInput, [field]: nextValues };
    setGuideInput(nextInput);
    persistIfAllowed(consentToStoreLocally, nextInput, checkedDocIds);
  };

  const handleToggleDoc = (docId) => {
    const nextChecked = checkedDocIds.includes(docId)
      ? checkedDocIds.filter((id) => id !== docId)
      : [...checkedDocIds, docId];
    setCheckedDocIds(nextChecked);
    persistIfAllowed(consentToStoreLocally, guideInput, nextChecked);
  };

  const handleResetChecklist = () => {
    setCheckedDocIds([]);
    persistIfAllowed(consentToStoreLocally, guideInput, []);
  };

  const handleToggleConsent = (nextConsent) => {
    setConsentToStoreLocally(nextConsent);
    if (!nextConsent) {
      clearPersistedState();
      setStorageNotice('Local storage consent revoked. Saved browser data was deleted immediately.');
    } else {
      const result = savePersistedState({
        consentToStoreLocally: true,
        guideInput,
        checkedDocIds,
      });
      setStorageNotice(
        result.notice ||
          'Local persistence enabled for non-sensitive selections and checklist checks only.'
      );
    }
  };

  const handleClearAllData = () => {
    const fresh = createDefaultPersistedState();
    clearPersistedState();
    setConsentToStoreLocally(false);
    setGuideInput(fresh.guideInput);
    setCheckedDocIds([]);
    setLocalValidationErrors({});
    setStorageNotice('All local saved data and session selections were cleared.');
  };

  const handleReportSource = (sourceId) => {
    setCorrectionSourceId(sourceId);
    setActiveTab('sources');
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      setActiveTab(TABS[nextIndex].id);
      const target = tabRefs.current[nextIndex];
      if (target && target.focus) target.focus();
    }
  };

  const combinedErrors = { ...resolved.validation.errors, ...localValidationErrors };

  if (initialLoading) {
    return (
      <div className="drap-page">
        <div className="drap-card drap-loading" role="status" aria-live="polite" aria-busy="true">
          <h1>Disaster Relief Application &amp; Multi-Agency Benefit Coordination</h1>
          <p>Loading jurisdiction rules, source freshness metadata, and checklist templates…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="drap-page">
      <a className="drap-skip-link" href="#drap-main-content">
        Skip to main workflow content
      </a>

      <header className="drap-hero">
        <p className="drap-eyebrow">Civic Information &amp; Navigation Aid • Issue #6910</p>
        <h1>Disaster Relief Application &amp; Multi-Agency Benefit Coordination</h1>
        <p className="drap-lead">
          Jurisdiction-aware guidance across Central, State/UT, District, and Local-Body
          authorities — helping residents verify active notices, navigate decision points, avoid
          multi-agency overlaps, prepare documents safely, and escalate delays through official
          public channels.
        </p>
        <EmergencyAndScopeBanner isOffline={!isOnline} referenceDate={effectiveDate} />
      </header>

      <nav aria-label="Workflow sections" className="drap-tablist-wrap">
        <div role="tablist" aria-label="Disaster relief workflow tabs" className="drap-tablist">
          {TABS.map((tab, index) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                id={`drap-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`drap-panel-${tab.id}`}
                tabIndex={selected ? 0 : -1}
                className={`drap-tab ${selected ? 'is-active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </nav>

      <main id="drap-main-content" tabIndex={-1} className="drap-main">
        {activeTab === 'navigator' && (
          <div
            role="tabpanel"
            id="drap-panel-navigator"
            aria-labelledby="drap-tab-navigator"
            tabIndex={0}
          >
            <GuidedNavigatorPanel
              guideInput={guideInput}
              validationErrors={combinedErrors}
              resolved={resolved}
              onUpdateField={handleUpdateField}
              onToggleArrayValue={handleToggleArrayValue}
              onReportSource={handleReportSource}
            />
          </div>
        )}

        {activeTab === 'coordination' && (
          <div
            role="tabpanel"
            id="drap-panel-coordination"
            aria-labelledby="drap-tab-coordination"
            tabIndex={0}
          >
            <BenefitCoordinationPanel resolved={resolved} onReportSource={handleReportSource} />
          </div>
        )}

        {activeTab === 'stages' && (
          <div
            role="tabpanel"
            id="drap-panel-stages"
            aria-labelledby="drap-tab-stages"
            tabIndex={0}
          >
            <StagesAndStatusPanel resolved={resolved} onReportSource={handleReportSource} />
          </div>
        )}

        {activeTab === 'documents' && (
          <div
            role="tabpanel"
            id="drap-panel-documents"
            aria-labelledby="drap-tab-documents"
            tabIndex={0}
          >
            <DocumentsChecklistPanel
              resolved={resolved}
              checkedDocIds={checkedDocIds}
              onToggleDoc={handleToggleDoc}
              onResetChecklist={handleResetChecklist}
            />
          </div>
        )}

        {activeTab === 'sources' && (
          <div
            role="tabpanel"
            id="drap-panel-sources"
            aria-labelledby="drap-tab-sources"
            tabIndex={0}
          >
            <SourcesAndCorrectionPanel
              resolved={resolved}
              correctionSourceId={correctionSourceId}
              onChangeCorrectionSourceId={setCorrectionSourceId}
            />
          </div>
        )}

        {activeTab === 'privacy' && (
          <div
            role="tabpanel"
            id="drap-panel-privacy"
            aria-labelledby="drap-tab-privacy"
            tabIndex={0}
          >
            <PrivacyAndStoragePanel
              consentToStoreLocally={consentToStoreLocally}
              storageAvailable={initialLoaded.storageAvailable}
              storageNotice={storageNotice}
              onToggleConsent={handleToggleConsent}
              onClearAllData={handleClearAllData}
            />
          </div>
        )}
      </main>
    </div>
  );
}

export default function DisasterReliefApplication6910(props) {
  const [resetSeed, setResetSeed] = useState(0);
  return (
    <WorkflowErrorBoundary onReset={() => setResetSeed((s) => s + 1)}>
      <WorkflowInner key={resetSeed} {...props} />
    </WorkflowErrorBoundary>
  );
}
