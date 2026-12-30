/**
 * @file EmergencyCropLossReliefWorkflow.jsx
 * @description Standalone, responsive, WCAG-accessible workspace for Issue #8097:
 * Emergency crop loss assessment and farmer relief claim preparation workflow.
 *
 * Reuses StandardPageHeader and AsyncStatePanel (LoadingState, ErrorState).
 */

import { Component, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import {
  DEFAULT_REFERENCE_DATE,
  INDEPENDENCE_NOTICE,
  ISSUE_REF,
  NON_PROMISE_NOTICE,
} from './schema.js';
import {
  clearPersistedState,
  createDefaultPersistedState,
  loadPersistedState,
  savePersistedState,
} from './storage.js';
import { getTodayIsoDate, resolveEmergencyCropLossWorkflow } from './workflowEngine.js';
import {
  AuthoritiesAndAppealsPanel,
  GuideAndDeadlinesPanel,
  PrivacyAndExportPanel,
  SafeEvidenceChecklistPanel,
  SchemeComparisonPanel,
  SourcesAndVariationsPanel,
} from './WorkflowPanels.jsx';
import './workspace.css';

const COPY = {
  en: {
    eyebrow: 'Emergency Farmer Preparation Guide',
    badge: 'Not a Government Service',
    title: 'Emergency Crop Loss Assessment & Farmer Relief Claim Workflow',
    subtitle:
      'State-aware guide separating crop insurance, government disaster relief, and other schemes — with official forms, deadlines, safety-first evidence checklists, appeal ladders, and dated sources. Does not promise eligibility or compensation outcomes.',
    safetyBanner:
      'Safety First: Do NOT enter flooded fields, unstable land, lightning zones, damaged structures, or wildlife-active areas to collect evidence. Call 112 for life-threatening emergencies.',
    offlineBanner:
      'You appear to be offline. Official portals cannot be opened right now, but this preparation guide and checklist remain usable locally.',
    compactOn: 'Print-compact view',
    compactOff: 'Standard view',
    tabs: [
      { id: 'guide', label: 'Guide & Deadlines' },
      { id: 'schemes', label: 'Insurance vs Relief vs Other' },
      { id: 'evidence', label: 'Safe Evidence Checklist' },
      { id: 'appeals', label: 'Authorities & Appeals' },
      { id: 'sources', label: 'State Variations & Sources' },
      { id: 'privacy', label: 'Privacy & Export' },
    ],
  },
  hi: {
    eyebrow: 'आपातकालीन किसान तैयारी मार्गदर्शिका',
    badge: 'सरकारी सेवा नहीं',
    title: 'आपातकालीन फसल क्षति आकलन एवं किसान राहत दावा कार्यप्रवाह',
    subtitle:
      'राज्य-आधारित मार्गदर्शिका जो फसल बीमा, सरकारी आपदा राहत और अन्य योजनाओं को स्पष्ट रूप से अलग रखती है। यह पात्रता या मुआवजे का कोई वादा नहीं करती।',
    safetyBanner:
      'सुरक्षा सर्वोपरि: केवल फ़ोटो लेने के लिए बाढ़ग्रस्त खेत, अस्थिर ज़मीन, बिजली गिरने के खतरे या वन्यजीव प्रभावित क्षेत्र में प्रवेश न करें। आपातकाल में 112 पर कॉल करें।',
    offlineBanner:
      'आप ऑफ़लाइन प्रतीत होते हैं। आधिकारिक पोर्टल अभी नहीं खुल सकते, लेकिन यह मार्गदर्शिका और चेकलिस्ट स्थानीय रूप से काम करती रहेगी।',
    compactOn: 'प्रिंट-संक्षिप्त दृश्य',
    compactOff: 'सामान्य दृश्य',
    tabs: [
      { id: 'guide', label: 'मार्गदर्शिका व समय-सीमा' },
      { id: 'schemes', label: 'बीमा बनाम राहत बनाम अन्य' },
      { id: 'evidence', label: 'सुरक्षित साक्ष्य चेकलिस्ट' },
      { id: 'appeals', label: 'अधिकारी व अपील मार्ग' },
      { id: 'sources', label: 'राज्य भिन्नता व स्रोत' },
      { id: 'privacy', label: 'गोपनीयता व निर्यात' },
    ],
  },
};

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
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error && error.message ? String(error.message) : 'Unexpected rendering error.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="eclrw-page">
          <div className="eclrw-card" role="alert">
            <h1>Unable to display Crop Loss Relief Workflow</h1>
            <p>
              A client-side error occurred ({this.state.message}). No information left your browser.
            </p>
            <button
              type="button"
              className="eclrw-btn"
              onClick={() => {
                clearPersistedState();
                this.setState({ hasError: false, message: '' });
                if (this.props.onReset) this.props.onReset();
              }}
            >
              Reset workflow &amp; retry
            </button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}

function WorkflowInner({
  initialTab = 'guide',
  initialLanguage = 'en',
  initialLoadState = 'ready',
  simulateOffline = false,
  simulateLoadError = false,
  referenceDate,
}) {
  const [loaded] = useState(() => loadPersistedState());
  const [consentToStoreLocally, setConsentToStoreLocally] = useState(
    loaded.state.consentToStoreLocally,
  );
  const [guideInput, setGuideInput] = useState(loaded.state.guideInput);
  const [checkedEvidenceIds, setCheckedEvidenceIds] = useState(loaded.state.checkedEvidenceIds);
  const [storageNotice, setStorageNotice] = useState(loaded.notice);
  const [language, setLanguage] = useState(initialLanguage === 'hi' ? 'hi' : 'en');
  const [compactPrint, setCompactPrint] = useState(false);
  const [loadState, setLoadState] = useState(initialLoadState);
  const [retryCount, setRetryCount] = useState(0);
  const [correctionSourceId, setCorrectionSourceId] = useState('pmfby-guidelines');
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  const copy = COPY[language] || COPY.en;
  const tabIds = copy.tabs.map((t) => t.id);
  const [activeTab, setActiveTab] = useState(tabIds.includes(initialTab) ? initialTab : 'guide');
  const tabRefs = useRef({});

  const online = useSyncExternalStore(
    subscribeOnlineStatus,
    getOnlineSnapshot,
    getServerOnlineSnapshot,
  );
  const isOffline = simulateOffline || !online;
  const effectiveLoadState = simulateLoadError && retryCount === 0 ? 'error' : loadState;
  const effectiveRefDate = referenceDate || getTodayIsoDate() || DEFAULT_REFERENCE_DATE;

  const resolved = useMemo(
    () => resolveEmergencyCropLossWorkflow(guideInput, effectiveRefDate),
    [guideInput, effectiveRefDate],
  );

  const persistIfConsented = (nextConsent, nextInput, nextChecked) => {
    const result = savePersistedState({
      consentToStoreLocally: nextConsent,
      guideInput: nextInput,
      checkedEvidenceIds: nextChecked,
    });
    setStorageNotice(result.notice);
  };

  const handleInputChange = (patch) => {
    const nextInput = { ...guideInput, ...patch };
    setGuideInput(nextInput);
    if (consentToStoreLocally) {
      persistIfConsented(true, nextInput, checkedEvidenceIds);
    }
  };

  const handleToggleEvidence = (itemId) => {
    const exists = checkedEvidenceIds.includes(itemId);
    const nextChecked = exists
      ? checkedEvidenceIds.filter((id) => id !== itemId)
      : [...checkedEvidenceIds, itemId];
    setCheckedEvidenceIds(nextChecked);
    if (consentToStoreLocally) {
      persistIfConsented(true, guideInput, nextChecked);
    }
    setLiveAnnouncement(exists ? 'Checklist item unchecked.' : 'Checklist item checked.');
  };

  const handleToggleConsent = (enabled) => {
    setConsentToStoreLocally(enabled);
    if (enabled) {
      persistIfConsented(true, guideInput, checkedEvidenceIds);
      setLiveAnnouncement('Local device-only saving enabled for non-sensitive selections.');
    } else {
      const result = clearPersistedState();
      setStorageNotice(result.notice);
      setLiveAnnouncement('Local storage disabled and saved data cleared.');
    }
  };

  const handleClearAll = () => {
    const defaults = createDefaultPersistedState();
    setConsentToStoreLocally(false);
    setGuideInput(defaults.guideInput);
    setCheckedEvidenceIds([]);
    const result = clearPersistedState();
    setStorageNotice(result.notice || 'All local data cleared; running in memory-only mode.');
    setLiveAnnouncement('All local data cleared.');
  };

  const handleFlagIncorrect = (sourceId) => {
    setCorrectionSourceId(sourceId);
    setActiveTab('sources');
    setLiveAnnouncement('Opened source correction draft form.');
  };

  const handleTabKeyDown = (event, idx) => {
    let nextIdx = null;
    if (event.key === 'ArrowRight') nextIdx = (idx + 1) % tabIds.length;
    if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + tabIds.length) % tabIds.length;
    if (event.key === 'Home') nextIdx = 0;
    if (event.key === 'End') nextIdx = tabIds.length - 1;
    if (nextIdx === null) return;
    event.preventDefault();
    const nextId = tabIds[nextIdx];
    setActiveTab(nextId);
    tabRefs.current[nextId]?.focus();
  };

  const handleRetry = () => {
    setRetryCount((c) => c + 1);
    setLoadState('ready');
    setLiveAnnouncement('Workflow reloaded.');
  };

  return (
    <main className={`eclrw-page${compactPrint ? ' eclrw--compact' : ''}`}>
      <div className="eclrw-sr-only" role="status" aria-live="polite">
        {liveAnnouncement}
      </div>

      <StandardPageHeader
        eyebrow={copy.eyebrow}
        badgeText={copy.badge}
        badgeType="warning"
        title={copy.title}
        subtitle={copy.subtitle}
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Emergency Crop Loss Relief Workflow' },
        ]}
      >
        <div className="eclrw-toolbar eclrw-no-print">
          <button
            type="button"
            className={`eclrw-btn${language === 'en' ? '' : ' eclrw-btn--secondary'}`}
            aria-pressed={language === 'en'}
            onClick={() => setLanguage('en')}
          >
            English
          </button>
          <button
            type="button"
            className={`eclrw-btn${language === 'hi' ? '' : ' eclrw-btn--secondary'}`}
            aria-pressed={language === 'hi'}
            onClick={() => setLanguage('hi')}
          >
            हिन्दी
          </button>
          <button
            type="button"
            className="eclrw-btn eclrw-btn--secondary"
            aria-pressed={compactPrint}
            onClick={() => setCompactPrint((v) => !v)}
          >
            {compactPrint ? copy.compactOff : copy.compactOn}
          </button>
        </div>
      </StandardPageHeader>

      <div className="eclrw-banner eclrw-banner--safety" role="note">
        {copy.safetyBanner}
      </div>

      <div className="eclrw-banner eclrw-banner--guardrail" role="note">
        <strong>{ISSUE_REF}:</strong> {INDEPENDENCE_NOTICE} {NON_PROMISE_NOTICE}
      </div>

      {isOffline && (
        <div className="eclrw-banner eclrw-banner--offline" role="status">
          {copy.offlineBanner}
        </div>
      )}

      {effectiveLoadState === 'loading' ? (
        <LoadingState
          title="Loading crop-loss relief workflow"
          message="Preparing state profiles, dated official sources, and safety-first checklist…"
        />
      ) : effectiveLoadState === 'error' ? (
        <ErrorState
          title="Unable to initialize workflow"
          message="A temporary issue prevented loading the preparation guide."
          errorCode="ECLRW_INIT"
          onRetry={handleRetry}
          retryCount={retryCount}
        />
      ) : (
        <>
          <div
            className="eclrw-tablist eclrw-no-print"
            role="tablist"
            aria-label="Emergency crop loss and relief workflow sections"
          >
            {copy.tabs.map((tab, idx) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabRefs.current[tab.id] = el;
                  }}
                  id={`eclrw-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  className="eclrw-tab"
                  aria-selected={selected}
                  aria-controls={`eclrw-panel-${tab.id}`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div
            id={`eclrw-panel-${activeTab}`}
            role="tabpanel"
            aria-labelledby={`eclrw-tab-${activeTab}`}
          >
            {activeTab === 'guide' && (
              <GuideAndDeadlinesPanel
                resolved={resolved}
                onInputChange={handleInputChange}
                onFlagIncorrect={handleFlagIncorrect}
              />
            )}
            {activeTab === 'schemes' && <SchemeComparisonPanel resolved={resolved} />}
            {activeTab === 'evidence' && (
              <SafeEvidenceChecklistPanel
                resolved={resolved}
                checkedEvidenceIds={checkedEvidenceIds}
                onToggleEvidence={handleToggleEvidence}
              />
            )}
            {activeTab === 'appeals' && (
              <AuthoritiesAndAppealsPanel
                resolved={resolved}
                onFlagIncorrect={handleFlagIncorrect}
              />
            )}
            {activeTab === 'sources' && (
              <SourcesAndVariationsPanel
                resolved={resolved}
                correctionSourceId={correctionSourceId}
                onCorrectionSourceChange={setCorrectionSourceId}
              />
            )}
            {activeTab === 'privacy' && (
              <PrivacyAndExportPanel
                resolved={resolved}
                consentToStoreLocally={consentToStoreLocally}
                storageNotice={storageNotice}
                checkedEvidenceIds={checkedEvidenceIds}
                onToggleConsent={handleToggleConsent}
                onClearAll={handleClearAll}
              />
            )}
          </div>
        </>
      )}
    </main>
  );
}

export default function EmergencyCropLossReliefWorkflow(props) {
  const [resetSeed, setResetSeed] = useState(0);
  return (
    <WorkflowErrorBoundary onReset={() => setResetSeed((s) => s + 1)}>
      <WorkflowInner key={resetSeed} {...props} />
    </WorkflowErrorBoundary>
  );
}
