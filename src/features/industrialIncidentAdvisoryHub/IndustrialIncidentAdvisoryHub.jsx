/**
 * @file IndustrialIncidentAdvisoryHub.jsx
 * @description Standalone, responsive, multilingual, keyboard-accessible civic
 * information hub for Issue #8033: Industrial Incident Public Advisory and Authority Contact Hub.
 *
 * Strictly excludes chemical-handling, neutralisation, or site-entry instructions.
 */

import { Component, useContext, useRef, useState, useSyncExternalStore } from 'react';
import { LanguageContext } from '../../context/LanguageContext.jsx';
import { resolveHubView } from './advisoryEngine.js';
import { getTodayIsoDate } from './schema.js';
import {
  clearPreferences,
  createDefaultPreferences,
  loadPreferences,
  savePreferences,
} from './storage.js';
import { getHubCopy, HUB_LANGUAGES } from './translations.js';
import {
  AdvisoriesPanel,
  AuthoritiesPanel,
  PrivacyAndStoragePanel,
  PublicInstructionsPanel,
  ScopeAndSafetyBanner,
  SourcesAndCorrectionPanel,
} from './HubPanels.jsx';
import './workspace.css';

const TAB_IDS = [
  'advisories',
  'authorities',
  'instructions',
  'sources',
  'privacy',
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

class HubErrorBoundary extends Component {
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
      const copy = getHubCopy(this.props.language || 'en');
      return (
        <section className="iiah-page" aria-labelledby="iiah-error-heading">
          <div className="iiah-card iiah-banner iiah-banner--emergency" role="alert">
            <h1 id="iiah-error-heading">{copy.errorTitle}</h1>
            <p>{copy.errorBody}</p>
            <p className="iiah-muted">{this.state.message}</p>
            <p>
              <a href="tel:112" className="iiah-emergency-link">
                112 — {copy.emergencyCallLabel}
              </a>
            </p>
            <button
              type="button"
              className="iiah-btn iiah-btn--primary"
              onClick={() => {
                clearPreferences();
                this.setState({ hasError: false, message: '' });
                if (this.props.onReset) this.props.onReset();
              }}
            >
              {copy.errorRetry}
            </button>
          </div>
        </section>
      );
    }
    return this.props.children;
  }
}

function HubInner({ referenceDate, forceState = null, initialTab = 'advisories', advisories, sources }) {
  const langCtx = useContext(LanguageContext);
  const [loaded] = useState(() => loadPreferences());
  const [language, setLanguage] = useState(() => {
    if (loaded.state.consentToStoreLocally) return loaded.state.language;
    if (langCtx && HUB_LANGUAGES.some((l) => l.code === langCtx.language)) {
      return langCtx.language;
    }
    return 'en';
  });
  const [consentToStoreLocally, setConsentToStoreLocally] = useState(
    loaded.state.consentToStoreLocally
  );
  const [selectedState, setSelectedState] = useState(loaded.state.selectedState);
  const [stateFilter, setStateFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [includeWithdrawn, setIncludeWithdrawn] = useState(loaded.state.includeWithdrawn);
  const [includeDemoRecords, setIncludeDemoRecords] = useState(loaded.state.includeDemoRecords);
  const [plainLanguageSummary, setPlainLanguageSummary] = useState(
    loaded.state.plainLanguageSummary
  );
  const [lowBandwidthMode, setLowBandwidthMode] = useState(loaded.state.lowBandwidthMode);
  const [storageNotice, setStorageNotice] = useState(loaded.notice);
  const [activeTab, setActiveTab] = useState(
    TAB_IDS.includes(initialTab) ? initialTab : 'advisories'
  );
  const [correctionSourceId, setCorrectionSourceId] = useState('ndma-sachet');
  const tabRefs = useRef([]);

  const isOnline = useSyncExternalStore(
    subscribeOnlineStatus,
    getOnlineSnapshot,
    getServerOnlineSnapshot
  );

  const copy = getHubCopy(language);
  const effectiveDate = referenceDate || getTodayIsoDate();

  if (forceState === 'error') {
    throw new Error('Simulated hub error state');
  }

  const persistIfOptedIn = (overrides = {}) => {
    const nextPrefs = {
      consentToStoreLocally,
      language,
      selectedState,
      includeWithdrawn,
      includeDemoRecords,
      plainLanguageSummary,
      lowBandwidthMode,
      ...overrides,
    };
    const result = savePreferences(nextPrefs);
    if (result.notice) setStorageNotice(result.notice);
  };

  const viewModel = resolveHubView({
    filters: {
      stateCode: stateFilter,
      statusFilter,
      includeWithdrawn,
      includeDemoRecords,
      searchQuery,
    },
    referenceDate: effectiveDate,
    advisories,
    sources,
    forceState,
  });

  if (viewModel.viewState === 'loading') {
    return (
      <div className={`iiah-page ${lowBandwidthMode ? 'is-compact' : ''}`} lang={language}>
        <div className="iiah-card" role="status" aria-live="polite" aria-busy="true">
          <h1>{copy.loadingTitle}</h1>
          <p>{copy.loadingBody}</p>
        </div>
      </div>
    );
  }

  const handleUpdateFilters = (patch) => {
    if ('stateCode' in patch) setStateFilter(patch.stateCode);
    if ('statusFilter' in patch) setStatusFilter(patch.statusFilter);
    if ('searchQuery' in patch) setSearchQuery(patch.searchQuery);
    if ('includeWithdrawn' in patch) {
      setIncludeWithdrawn(patch.includeWithdrawn);
      persistIfOptedIn({ includeWithdrawn: patch.includeWithdrawn });
    }
    if ('includeDemoRecords' in patch) {
      setIncludeDemoRecords(patch.includeDemoRecords);
      persistIfOptedIn({ includeDemoRecords: patch.includeDemoRecords });
    }
  };

  const handleResetFilters = () => {
    setStateFilter('ALL');
    setStatusFilter('ALL');
    setSearchQuery('');
    setIncludeWithdrawn(true);
    setIncludeDemoRecords(true);
    persistIfOptedIn({ includeWithdrawn: true, includeDemoRecords: true });
  };

  const handleChangeLanguage = (nextLang) => {
    setLanguage(nextLang);
    persistIfOptedIn({ language: nextLang });
  };

  const handleSelectState = (nextState) => {
    setSelectedState(nextState);
    persistIfOptedIn({ selectedState: nextState });
  };

  const handleTogglePlainSummary = (checked) => {
    setPlainLanguageSummary(checked);
    persistIfOptedIn({ plainLanguageSummary: checked });
  };

  const handleToggleLowBandwidth = () => {
    const next = !lowBandwidthMode;
    setLowBandwidthMode(next);
    persistIfOptedIn({ lowBandwidthMode: next });
  };

  const handleToggleConsent = (nextConsent) => {
    setConsentToStoreLocally(nextConsent);
    if (!nextConsent) {
      clearPreferences();
      setStorageNotice('Local storage disabled and cleared.');
    } else {
      const result = savePreferences({
        consentToStoreLocally: true,
        language,
        selectedState,
        includeWithdrawn,
        includeDemoRecords,
        plainLanguageSummary,
        lowBandwidthMode,
      });
      setStorageNotice(result.notice || 'Non-sensitive display preferences saved locally.');
    }
  };

  const handleClearAllData = () => {
    const defaults = createDefaultPreferences();
    clearPreferences();
    setConsentToStoreLocally(false);
    setLanguage(defaults.language);
    setSelectedState(defaults.selectedState);
    setStateFilter('ALL');
    setStatusFilter('ALL');
    setSearchQuery('');
    setIncludeWithdrawn(defaults.includeWithdrawn);
    setIncludeDemoRecords(defaults.includeDemoRecords);
    setPlainLanguageSummary(defaults.plainLanguageSummary);
    setLowBandwidthMode(defaults.lowBandwidthMode);
    setStorageNotice(copy.privacy.clearedNotice);
  };

  const handleReportSource = (sourceId) => {
    setCorrectionSourceId(sourceId);
    setActiveTab('sources');
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_IDS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_IDS.length) % TAB_IDS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_IDS.length - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      setActiveTab(TAB_IDS[nextIndex]);
      const target = tabRefs.current[nextIndex];
      if (target && typeof target.focus === 'function') target.focus();
    }
  };

  return (
    <div className={`iiah-page ${lowBandwidthMode ? 'is-compact' : ''}`} lang={language}>
      <a className="iiah-skip-link" href="#iiah-main-content">
        {copy.skipToContent}
      </a>

      <header className="iiah-hero">
        <div className="iiah-toolbar">
          <p className="iiah-eyebrow">{copy.eyebrow}</p>
          <div className="iiah-toolbar-controls">
            <label htmlFor="iiah-language-select" className="iiah-inline-label">
              {copy.languageLabel}
            </label>
            <select
              id="iiah-language-select"
              value={language}
              onChange={(e) => handleChangeLanguage(e.target.value)}
            >
              {HUB_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.native} ({lang.label})
                </option>
              ))}
            </select>
            <button
              type="button"
              className="iiah-btn iiah-btn--secondary"
              aria-pressed={lowBandwidthMode}
              title={copy.lowBandwidthHint}
              onClick={handleToggleLowBandwidth}
            >
              {lowBandwidthMode ? copy.lowBandwidthActive : copy.lowBandwidthEnable}
            </button>
          </div>
        </div>

        <h1>{copy.title}</h1>
        <p className="iiah-lead">{copy.lead}</p>

        <ScopeAndSafetyBanner
          copy={copy}
          isOffline={!isOnline}
          lowBandwidthMode={lowBandwidthMode}
        />
      </header>

      <nav aria-label="Advisory hub sections" className="iiah-tablist-wrap">
        <div role="tablist" aria-label="Industrial incident hub tabs" className="iiah-tablist">
          {TAB_IDS.map((tabId, index) => {
            const selected = activeTab === tabId;
            return (
              <button
                key={tabId}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                id={`iiah-tab-${tabId}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`iiah-panel-${tabId}`}
                tabIndex={selected ? 0 : -1}
                className={`iiah-tab ${selected ? 'is-active' : ''}`}
                onClick={() => setActiveTab(tabId)}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
              >
                {copy.tabs[tabId]}
              </button>
            );
          })}
        </div>
      </nav>

      <main id="iiah-main-content" tabIndex={-1} className="iiah-main">
        {activeTab === 'advisories' && (
          <div
            role="tabpanel"
            id="iiah-panel-advisories"
            aria-labelledby="iiah-tab-advisories"
            tabIndex={0}
          >
            <AdvisoriesPanel
              copy={copy}
              viewModel={viewModel}
              filters={{
                stateCode: stateFilter,
                statusFilter,
                includeWithdrawn,
                includeDemoRecords,
                searchQuery,
              }}
              plainLanguageSummary={plainLanguageSummary}
              lowBandwidthMode={lowBandwidthMode}
              onUpdateFilters={handleUpdateFilters}
              onTogglePlainSummary={handleTogglePlainSummary}
              onResetFilters={handleResetFilters}
              onReportSource={handleReportSource}
            />
          </div>
        )}

        {activeTab === 'authorities' && (
          <div
            role="tabpanel"
            id="iiah-panel-authorities"
            aria-labelledby="iiah-tab-authorities"
            tabIndex={0}
          >
            <AuthoritiesPanel
              copy={copy}
              selectedState={selectedState}
              referenceDate={effectiveDate}
              lowBandwidthMode={lowBandwidthMode}
              onSelectState={handleSelectState}
              onReportSource={handleReportSource}
            />
          </div>
        )}

        {activeTab === 'instructions' && (
          <div
            role="tabpanel"
            id="iiah-panel-instructions"
            aria-labelledby="iiah-tab-instructions"
            tabIndex={0}
          >
            <PublicInstructionsPanel
              copy={copy}
              selectedState={selectedState}
              referenceDate={effectiveDate}
              onReportSource={handleReportSource}
            />
          </div>
        )}

        {activeTab === 'sources' && (
          <div
            role="tabpanel"
            id="iiah-panel-sources"
            aria-labelledby="iiah-tab-sources"
            tabIndex={0}
          >
            <SourcesAndCorrectionPanel
              copy={copy}
              evaluatedSources={viewModel.evaluatedSources}
              referenceDate={effectiveDate}
              correctionSourceId={correctionSourceId}
              onChangeCorrectionSourceId={setCorrectionSourceId}
              lowBandwidthMode={lowBandwidthMode}
            />
          </div>
        )}

        {activeTab === 'privacy' && (
          <div
            role="tabpanel"
            id="iiah-panel-privacy"
            aria-labelledby="iiah-tab-privacy"
            tabIndex={0}
          >
            <PrivacyAndStoragePanel
              copy={copy}
              consentToStoreLocally={consentToStoreLocally}
              storageAvailable={loaded.storageAvailable}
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

export default function IndustrialIncidentAdvisoryHub(props) {
  const [resetSeed, setResetSeed] = useState(0);
  return (
    <HubErrorBoundary onReset={() => setResetSeed((seed) => seed + 1)}>
      <HubInner key={resetSeed} {...props} />
    </HubErrorBoundary>
  );
}
