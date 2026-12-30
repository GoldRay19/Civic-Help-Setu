/**
 * @file DisabilityUdidNavigator6891.jsx
 * @description Accessible, responsive, offline-capable civic workflow workspace for Issue #6891:
 * Disability Certificate and UDID Cross-Department Service Navigator.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CATALOG_AS_OF_DATE,
  CATALOG_VERSION,
  ISSUE_NUMBER,
  getTodayIsoDate,
  validateGuideInput,
} from './schema.js';
import { NON_GOVERNMENT_NOTICE, SYNTHETIC_SAMPLE_SCENARIO } from './sources.js';
import {
  clearStoredState,
  cloneDefaultState,
  loadStoredState,
  saveStoredState,
} from './storage.js';
import {
  ALLOWED_STATE_CODES,
  resolveJurisdictionWorkflow,
} from './workflowEngine.js';
import {
  CrossDepartmentPanel,
  DecisionGuidePanel,
  PreparationAndStatusPanel,
  PrivacyAndStoragePanel,
  SourcesAndCorrectionPanel,
} from './WorkflowPanels.jsx';
import './workspace.css';

const TABS = Object.freeze([
  Object.freeze({ id: 'guide', label: 'Decision Guide' }),
  Object.freeze({ id: 'cross', label: 'Cross-Department' }),
  Object.freeze({ id: 'prepare', label: 'Docs & Statuses' }),
  Object.freeze({ id: 'sources', label: 'Sources & Report' }),
  Object.freeze({ id: 'privacy', label: 'Privacy & Storage' }),
]);

function getInitialOnlineState() {
  if (typeof navigator === 'undefined' || typeof navigator.onLine !== 'boolean') {
    return true;
  }
  return navigator.onLine;
}

export default function DisabilityUdidNavigator6891({
  initialLoading = false,
  initialError = '',
  initialTab = 'guide',
  asOfDate,
  storageAdapter,
}) {
  const effectiveAsOfDate = asOfDate || getTodayIsoDate();
  const [loading, setLoading] = useState(Boolean(initialLoading));
  const [loadError, setLoadError] = useState(initialError || '');
  const [isOnline, setIsOnline] = useState(getInitialOnlineState);
  const [activeTab, setActiveTab] = useState(
    TABS.some((tab) => tab.id === initialTab) ? initialTab : 'guide'
  );
  const [preselectedSourceId, setPreselectedSourceId] = useState('');
  const [announcement, setAnnouncement] = useState('');
  const [validationErrors, setValidationErrors] = useState({});
  const tabRefs = useRef([]);

  const [initialLoad] = useState(() => loadStoredState(storageAdapter));
  const [sessionState, setSessionState] = useState(initialLoad.state);
  const [appliedForm, setAppliedForm] = useState(initialLoad.state.form);
  const [storageMessage, setStorageMessage] = useState(initialLoad.warning || '');

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => {
      setIsOnline(true);
      setAnnouncement('Back online. Official government links are reachable again.');
    };
    const handleOffline = () => {
      setIsOnline(false);
      setAnnouncement(
        'Offline mode active. Routing rules, checklists, status explainers, and redacted drafts remain available locally.'
      );
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const persistIfAllowed = (nextState) => {
    const result = saveStoredState(nextState, storageAdapter);
    if (result.warning) {
      setStorageMessage(result.warning);
    } else if (nextState.consentToStoreLocally && result.saved) {
      setStorageMessage('Preferences saved locally.');
    } else {
      setStorageMessage('');
    }
  };

  const routing = useMemo(
    () => resolveJurisdictionWorkflow(appliedForm, effectiveAsOfDate),
    [appliedForm, effectiveAsOfDate]
  );

  const handleFieldChange = (field, value) => {
    setSessionState((current) => {
      const nextForm = { ...current.form, [field]: value };
      const nextState = { ...current, form: nextForm };
      if (field !== 'rejectionDate' && field !== 'maskedReference' && field !== 'privateNotes') {
        const validation = validateGuideInput(nextForm, ALLOWED_STATE_CODES);
        if (validation.valid) {
          setAppliedForm(nextForm);
          setValidationErrors({});
        }
      }
      persistIfAllowed(nextState);
      return nextState;
    });
  };

  const handleApplyRouting = (event) => {
    event.preventDefault();
    const validation = validateGuideInput(sessionState.form, ALLOWED_STATE_CODES);
    if (!validation.valid) {
      setValidationErrors(validation.errors);
      setAnnouncement('Please correct highlighted fields before updating guidance.');
      return;
    }
    setValidationErrors({});
    setAppliedForm(sessionState.form);
    setAnnouncement('Jurisdiction guidance updated.');
  };

  const handleLoadSample = () => {
    const nextForm = { ...SYNTHETIC_SAMPLE_SCENARIO.form };
    const nextState = { ...sessionState, form: nextForm };
    setSessionState(nextState);
    setAppliedForm(nextForm);
    setValidationErrors({});
    persistIfAllowed(nextState);
    setAnnouncement('Synthetic cross-state example loaded. No real personal data used.');
  };

  const handleToggleCheck = (itemId) => {
    setSessionState((current) => {
      const nextChecked = {
        ...current.checkedItems,
        [itemId]: !current.checkedItems[itemId],
      };
      const nextState = { ...current, checkedItems: nextChecked };
      persistIfAllowed(nextState);
      return nextState;
    });
  };

  const handleToggleConsent = (consent) => {
    setSessionState((current) => {
      const nextState = { ...current, consentToStoreLocally: consent };
      if (!consent) {
        clearStoredState(storageAdapter);
        setStorageMessage('Local storage cleared. Switched back to memory-only mode.');
        setAnnouncement('Local storage disabled and cleared.');
      } else {
        const res = saveStoredState(nextState, storageAdapter);
        setStorageMessage(res.warning || 'Opt-in enabled. Non-sensitive selections saved locally.');
        setAnnouncement('Local storage opt-in enabled.');
      }
      return nextState;
    });
  };

  const handleClearAll = () => {
    clearStoredState(storageAdapter);
    const resetState = cloneDefaultState();
    setSessionState(resetState);
    setAppliedForm(resetState.form);
    setValidationErrors({});
    setStorageMessage('All session and local browser data cleared.');
    setAnnouncement('All local data cleared and form reset.');
  };

  const handleReportSource = (sourceId) => {
    setPreselectedSourceId(sourceId);
    setActiveTab('sources');
    setAnnouncement(`Opened correction report form for ${sourceId}.`);
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex;
    if (event.key === 'ArrowRight') {
      nextIndex = (index + 1) % TABS.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + TABS.length) % TABS.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = TABS.length - 1;
    } else {
      return;
    }
    event.preventDefault();
    setActiveTab(TABS[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  };

  const handleRetry = () => {
    setLoadError('');
    setLoading(false);
    setAnnouncement('Navigator loaded successfully.');
  };

  return (
    <div className="udid6891-shell">
      <a className="udid6891-skip-link" href="#udid6891-main-content">
        Skip to navigator workspace
      </a>

      <header className="udid6891-header">
        <div className="udid6891-eyebrow-row">
          <span className="udid6891-pill">Issue #{ISSUE_NUMBER}</span>
          <span className="udid6891-pill">Catalog {CATALOG_VERSION}</span>
          <span className="udid6891-pill">Baseline checked {CATALOG_AS_OF_DATE}</span>
          <span className={`udid6891-pill ${isOnline ? 'udid6891-pill--ok' : 'udid6891-pill--warn'}`}>
            {isOnline ? '[ONLINE]' : '[OFFLINE]'} {isOnline ? 'Links reachable' : 'Local guide only'}
          </span>
        </div>

        <h1>Disability Certificate &amp; UDID Cross-Department Service Navigator</h1>
        <p className="udid6891-subtitle">
          Jurisdiction-aware guidance mapping Central, State/UT, District, and Local-Body authorities across UDID certification, Railways concessions, pensions, scholarships, assistive devices, and appeals.
        </p>

        <div className="udid6891-callout udid6891-callout--disclaimer" role="region" aria-label="Non-government disclaimer">
          <strong>{NON_GOVERNMENT_NOTICE.headline}</strong>
          <p>{NON_GOVERNMENT_NOTICE.body}</p>
          <p className="udid6891-muted">{NON_GOVERNMENT_NOTICE.privacyBanner}</p>
        </div>

        {!isOnline && (
          <div className="udid6891-callout udid6891-callout--warn" role="status">
            <strong>You appear to be offline.</strong> All decision routing, checklists, status explainers, and redacted drafts continue to work locally; external government links require an internet connection.
          </div>
        )}
      </header>

      <div className="udid6891-sr-only" role="status" aria-live="polite">
        {announcement}
      </div>

      <main id="udid6891-main-content">
        {loading ? (
          <section className="udid6891-state-panel" role="status" aria-live="polite" aria-busy="true">
            <h2>Loading navigator data</h2>
            <p>Preparing jurisdiction profiles, checklists, and official-source metadata...</p>
          </section>
        ) : loadError ? (
          <section className="udid6891-state-panel udid6891-state-panel--error" role="alert">
            <h2>Unable to load navigator workspace</h2>
            <p>{loadError}</p>
            <button
              type="button"
              className="udid6891-btn udid6891-btn--primary"
              onClick={handleRetry}
            >
              Retry loading offline catalog
            </button>
          </section>
        ) : (
          <>
            <nav aria-label="Navigator sections">
              <div className="udid6891-tablist" role="tablist" aria-label="Service navigator sections">
                {TABS.map((tab, index) => {
                  const isSelected = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      id={`udid6891-tab-${tab.id}`}
                      ref={(el) => {
                        tabRefs.current[index] = el;
                      }}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      aria-controls={`udid6891-panel-${tab.id}`}
                      tabIndex={isSelected ? 0 : -1}
                      className={`udid6891-tab${isSelected ? ' udid6891-tab--active' : ''}`}
                      onClick={() => setActiveTab(tab.id)}
                      onKeyDown={(e) => handleTabKeyDown(e, index)}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </nav>

            <section
              id={`udid6891-panel-${activeTab}`}
              role="tabpanel"
              aria-labelledby={`udid6891-tab-${activeTab}`}
              tabIndex={0}
              className="udid6891-tabpanel"
            >
              {activeTab === 'guide' && (
                <DecisionGuidePanel
                  form={sessionState.form}
                  validationErrors={validationErrors}
                  routing={routing}
                  asOfDate={effectiveAsOfDate}
                  isOnline={isOnline}
                  onFieldChange={handleFieldChange}
                  onApplyRouting={handleApplyRouting}
                  onLoadSample={handleLoadSample}
                  onReportSource={handleReportSource}
                />
              )}

              {activeTab === 'cross' && (
                <CrossDepartmentPanel
                  asOfDate={effectiveAsOfDate}
                  isOnline={isOnline}
                  onReportSource={handleReportSource}
                />
              )}

              {activeTab === 'prepare' && (
                <PreparationAndStatusPanel
                  sessionState={sessionState}
                  routing={routing}
                  asOfDate={effectiveAsOfDate}
                  onToggleCheck={handleToggleCheck}
                  onFieldChange={handleFieldChange}
                  onAnnounce={setAnnouncement}
                />
              )}

              {activeTab === 'sources' && (
                <SourcesAndCorrectionPanel
                  asOfDate={effectiveAsOfDate}
                  isOnline={isOnline}
                  preselectedSourceId={preselectedSourceId}
                  onClearPreselectedSource={() => setPreselectedSourceId('')}
                  onAnnounce={setAnnouncement}
                />
              )}

              {activeTab === 'privacy' && (
                <PrivacyAndStoragePanel
                  sessionState={sessionState}
                  storageMessage={storageMessage}
                  routing={routing}
                  asOfDate={effectiveAsOfDate}
                  onToggleConsent={handleToggleConsent}
                  onClearAll={handleClearAll}
                />
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
