/**
 * @file EmergencyPublicRecordsNavigator.jsx
 * @description Standalone, responsive, keyboard-accessible civic guide for Issue #8131:
 * Emergency public records preservation and disaster-damaged document replacement navigator.
 */

import { Component, useRef, useState, useSyncExternalStore } from 'react';
import {
  clearPersistedState,
  createDefaultPersistedState,
  loadPersistedState,
  savePersistedState,
} from './storage.js';
import { getTodayIsoDate, resolveNavigatorPlan } from './navigatorEngine.js';
import {
  AuthoritiesAndFeesPanel,
  ChecklistAndPrivacyPanel,
  GuidedNavigatorPanel,
  SafetyAndScopeBanners,
  ScamPreventionPanel,
  SourcesAndCorrectionsPanel,
  StateAndLegalAidPanel,
} from './NavigatorPanels.jsx';
import './workspace.css';

const TABS = [
  { id: 'navigator', label: 'Guided Navigator' },
  { id: 'authorities', label: 'Authorities & Fees' },
  { id: 'state-legal', label: 'State & Legal Aid' },
  { id: 'scam', label: 'Scam Prevention' },
  { id: 'sources', label: 'Sources & Dates' },
  { id: 'checklist', label: 'Checklist & Privacy' },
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

class NavigatorErrorBoundary extends Component {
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
        <section className="eprn-page" aria-labelledby="eprn-error-heading">
          <div className="eprn-card eprn-banner--warning" role="alert">
            <h1 id="eprn-error-heading">Unable to display Document Replacement Navigator</h1>
            <p>
              A client-side error interrupted this view ({this.state.errorMessage}). No documents or
              personal data were sent to any server.
            </p>
            <button
              type="button"
              className="eprn-btn eprn-btn--primary"
              onClick={() => {
                clearPersistedState();
                this.setState({ hasError: false, errorMessage: '' });
                if (this.props.onReset) this.props.onReset();
              }}
            >
              Reset navigator &amp; try again
            </button>
          </div>
        </section>
      );
    }
    return this.props.children;
  }
}

function NavigatorInner({ referenceDate, forceError = false }) {
  if (forceError) {
    throw new Error('Simulated navigator error state');
  }

  const [initialLoaded] = useState(() => loadPersistedState());
  const [consentToStoreLocally, setConsentToStoreLocally] = useState(
    initialLoaded.state.consentToStoreLocally
  );
  const [guideInput, setGuideInput] = useState(initialLoaded.state.guideInput);
  const [checkedItemIds, setCheckedItemIds] = useState(initialLoaded.state.checkedItemIds);
  const [storageNotice, setStorageNotice] = useState(initialLoaded.notice);
  const [activeTab, setActiveTab] = useState('navigator');
  const [correctionSourceId, setCorrectionSourceId] = useState('uidai-myaadhaar');
  const [validationErrors, setValidationErrors] = useState({});
  const [liveStatus, setLiveStatus] = useState('');
  const tabRefs = useRef([]);

  const isOnline = useSyncExternalStore(
    subscribeOnlineStatus,
    getOnlineSnapshot,
    getServerOnlineSnapshot
  );

  const effectiveDate = referenceDate || getTodayIsoDate();
  const resolved = resolveNavigatorPlan(guideInput, effectiveDate);

  const persistIfAllowed = (nextConsent, nextInput, nextChecked) => {
    const result = savePersistedState({
      consentToStoreLocally: nextConsent,
      guideInput: nextInput,
      checkedItemIds: nextChecked,
    });
    if (result.notice) setStorageNotice(result.notice);
  };

  const handleUpdateField = (field, value) => {
    const nextInput = { ...guideInput, [field]: value };
    setGuideInput(nextInput);
    setValidationErrors((prev) => {
      if (!prev[field]) return prev;
      const copy = { ...prev };
      delete copy[field];
      return copy;
    });
    persistIfAllowed(consentToStoreLocally, nextInput, checkedItemIds);
  };

  const handleToggleDomain = (domainId) => {
    const current = Array.isArray(guideInput.selectedDomains) ? guideInput.selectedDomains : [];
    const exists = current.includes(domainId);
    const nextDomains = exists ? current.filter((id) => id !== domainId) : [...current, domainId];
    if (nextDomains.length === 0) {
      setValidationErrors((prev) => ({
        ...prev,
        selectedDomains: 'Keep at least one document category selected to view official authorities.',
      }));
      return;
    }
    setValidationErrors((prev) => {
      if (!prev.selectedDomains) return prev;
      const copy = { ...prev };
      delete copy.selectedDomains;
      return copy;
    });
    const nextInput = { ...guideInput, selectedDomains: nextDomains };
    setGuideInput(nextInput);
    persistIfAllowed(consentToStoreLocally, nextInput, checkedItemIds);
  };

  const handleToggleItem = (itemId) => {
    const nextChecked = checkedItemIds.includes(itemId)
      ? checkedItemIds.filter((id) => id !== itemId)
      : [...checkedItemIds, itemId];
    setCheckedItemIds(nextChecked);
    persistIfAllowed(consentToStoreLocally, guideInput, nextChecked);
  };

  const handleResetChecklist = () => {
    setCheckedItemIds([]);
    persistIfAllowed(consentToStoreLocally, guideInput, []);
    setLiveStatus('Checklist checks reset.');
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
        checkedItemIds,
      });
      setStorageNotice(
        result.notice || 'Local saving enabled for non-sensitive selections and checklist checks only.'
      );
    }
  };

  const handleClearAllData = () => {
    const fresh = createDefaultPersistedState();
    clearPersistedState();
    setConsentToStoreLocally(false);
    setGuideInput(fresh.guideInput);
    setCheckedItemIds([]);
    setValidationErrors({});
    setStorageNotice('All local navigator data cleared. Returned to memory-only default state.');
    setLiveStatus('All local data cleared.');
  };

  const handleSelectTab = (tabId) => {
    setActiveTab(tabId);
    const label = TABS.find((t) => t.id === tabId)?.label || tabId;
    setLiveStatus(`Showing ${label} tab.`);
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = -1;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex === -1) return;
    event.preventDefault();
    const targetTab = TABS[nextIndex];
    handleSelectTab(targetTab.id);
    if (tabRefs.current[nextIndex]) tabRefs.current[nextIndex].focus();
  };

  const handleReportSource = (sourceId) => {
    setCorrectionSourceId(sourceId);
    handleSelectTab('sources');
  };

  return (
    <div className="eprn-page">
      <a className="eprn-skip-link" href="#eprn-main">
        Skip to navigator content
      </a>

      <header className="eprn-hero">
        <p className="eprn-eyebrow">Disaster Recovery · Cross-Department Guide (#8131)</p>
        <h1>Emergency Public Records Preservation &amp; Document Replacement Navigator</h1>
        <p className="eprn-lead">
          Map lost or disaster-damaged land, education, identity, pension, and civil registration
          documents to the responsible official authority. Learn how to report loss, recover digital
          copies, request certified duplicates, spot scams, and access free legal aid when records
          are disputed.
        </p>
      </header>

      <SafetyAndScopeBanners isOnline={isOnline} />

      <div className="eprn-sr-only" aria-live="polite" aria-atomic="true">
        {liveStatus}
      </div>

      <div className="eprn-tablist" role="tablist" aria-label="Document replacement guide sections">
        {TABS.map((tab, index) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              id={`eprn-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={`eprn-panel-${tab.id}`}
              tabIndex={isSelected ? 0 : -1}
              className="eprn-tab"
              onClick={() => handleSelectTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <main id="eprn-main" tabIndex={-1}>
        <div
          id={`eprn-panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`eprn-tab-${activeTab}`}
        >
          {activeTab === 'navigator' && (
            <GuidedNavigatorPanel
              resolved={resolved}
              validationErrors={validationErrors}
              onUpdateField={handleUpdateField}
              onToggleDomain={handleToggleDomain}
              onJumpToTab={handleSelectTab}
            />
          )}

          {activeTab === 'authorities' && (
            <AuthoritiesAndFeesPanel
              resolved={resolved}
              onReportSource={handleReportSource}
            />
          )}

          {activeTab === 'state-legal' && (
            <StateAndLegalAidPanel
              resolved={resolved}
              onSelectState={(code) => {
                handleUpdateField('stateCode', code);
                setLiveStatus(`State updated to ${code}.`);
              }}
            />
          )}

          {activeTab === 'scam' && <ScamPreventionPanel resolved={resolved} />}

          {activeTab === 'sources' && (
            <SourcesAndCorrectionsPanel
              referenceDate={effectiveDate}
              correctionSourceId={correctionSourceId}
              onChangeCorrectionSourceId={setCorrectionSourceId}
            />
          )}

          {activeTab === 'checklist' && (
            <ChecklistAndPrivacyPanel
              resolved={resolved}
              checkedItemIds={checkedItemIds}
              consentToStoreLocally={consentToStoreLocally}
              storageNotice={storageNotice}
              onToggleItem={handleToggleItem}
              onResetChecklist={handleResetChecklist}
              onToggleConsent={handleToggleConsent}
              onClearAllData={handleClearAllData}
            />
          )}
        </div>
      </main>
    </div>
  );
}

export default function EmergencyPublicRecordsNavigator({
  referenceDate,
  forceError = false,
} = {}) {
  const [resetCounter, setResetCounter] = useState(0);

  return (
    <NavigatorErrorBoundary onReset={() => setResetCounter((c) => c + 1)}>
      <NavigatorInner
        key={resetCounter}
        referenceDate={referenceDate}
        forceError={forceError}
      />
    </NavigatorErrorBoundary>
  );
}
