/**
 * @file UrbanFireEvacuationDirectory8091.jsx
 * @description Standalone, responsive, plain-language, keyboard-accessible public guide
 * for Issue #8091: Urban fire incident public evacuation information and authority directory.
 *
 * Reuses Civic Help Setu shared UI components & utilities:
 * - StandardPageHeader (src/components/common/StandardPageHeader.jsx)
 * - LoadingState / ErrorState / EmptyState (src/components/common/AsyncStatePanel.jsx)
 * - SUPPORTED_LANGUAGES (src/utils/languagePreference.js)
 * - dataMinimization.js & safeContent.js via ./privacy.js
 */

import { Component, useRef, useState, useSyncExternalStore } from 'react';
import { Flame, PhoneCall, WifiOff } from 'lucide-react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import { DEFAULT_VERIFIED_ADVISORIES, TRAPPED_GUIDANCE } from './catalog.js';
import { processAdvisories, resolveJurisdictionDirectory } from './engine.js';
import { DEFAULT_REFERENCE_DATE, TAB_IDS, getTodayIsoDate } from './schema.js';
import {
  clearPersistedCardState,
  createDefaultState,
  loadPersistedCardState,
  savePersistedCardState,
} from './storage.js';
import { SUPPORTED_LANGUAGES, getCopy, resolveCopyLanguage } from './translations.js';
import {
  AuthorityDirectoryPanel,
  EmergencyAndAdvisoriesPanel,
  GeneralPreparednessPanel,
  HospitalsAndReliefPanel,
  OfflineContactCardPanel,
  SourcesAndUncertaintyPanel,
} from './DirectoryPanels.jsx';
import './workspace.css';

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

class DirectoryErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message ? String(error.message) : 'Unexpected rendering error.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="ufe-page">
          <ErrorState
            title="Could not load fire evacuation directory"
            message={`A client-side error occurred (${this.state.errorMessage}). Emergency numbers 112, 101, and 108 remain available across India.`}
            retryLabel="Reset directory & retry"
            onRetry={() => {
              clearPersistedCardState();
              this.setState({ hasError: false, errorMessage: '' });
              if (this.props.onReset) this.props.onReset();
            }}
          />
        </main>
      );
    }
    return this.props.children;
  }
}

function DirectoryInner({
  referenceDate,
  initialLanguage,
  initialStateCode,
  initialDistrictId,
  initialTab = 'emergency',
  initialViewState = 'ready',
  initialAdvisories = DEFAULT_VERIFIED_ADVISORIES,
  forceError = false,
}) {
  if (forceError) {
    throw new Error('Simulated fire directory error state');
  }

  const [boot] = useState(() => loadPersistedCardState());
  const [language, setLanguage] = useState(() =>
    resolveCopyLanguage(initialLanguage || boot.state.language)
  );
  const [stateCode, setStateCode] = useState(() => initialStateCode || boot.state.stateCode || 'ALL');
  const [districtId, setDistrictId] = useState(() => initialDistrictId ?? boot.state.districtId ?? '');
  const [consentToStoreLocally, setConsentToStoreLocally] = useState(
    boot.state.consentToStoreLocally
  );
  const [storageNotice, setStorageNotice] = useState(boot.notice);
  const [activeTab, setActiveTab] = useState(() =>
    TAB_IDS.includes(initialTab) ? initialTab : 'emergency'
  );
  const [viewState, setViewState] = useState(initialViewState);
  const [announcement, setAnnouncement] = useState('');
  const tabRefs = useRef([]);

  const isOnline = useSyncExternalStore(
    subscribeOnlineStatus,
    getOnlineSnapshot,
    getServerOnlineSnapshot
  );

  const copy = getCopy(language);
  const effectiveDate = referenceDate || getTodayIsoDate() || DEFAULT_REFERENCE_DATE;

  const resolved = resolveJurisdictionDirectory({
    stateCode,
    districtId,
    referenceDate: effectiveDate,
  });

  const advisoryState = processAdvisories(initialAdvisories, {
    stateCode: resolved.selection.stateCode,
    districtId: resolved.selection.districtId,
    referenceDate: effectiveDate,
  });

  const persistIfOptedIn = (nextConsent, nextStateCode, nextDistrictId, nextLanguage) => {
    const result = savePersistedCardState({
      consentToStoreLocally: nextConsent,
      stateCode: nextStateCode,
      districtId: nextDistrictId,
      language: nextLanguage,
    });
    if (result.notice) setStorageNotice(result.notice);
  };

  const handleLanguageChange = (nextLang) => {
    const valid = resolveCopyLanguage(nextLang);
    setLanguage(valid);
    setAnnouncement(`Language changed to ${SUPPORTED_LANGUAGES.find((l) => l.code === valid)?.label || valid}.`);
    persistIfOptedIn(consentToStoreLocally, stateCode, districtId, valid);
  };

  const handleStateChange = (nextCode) => {
    setStateCode(nextCode);
    setDistrictId('');
    persistIfOptedIn(consentToStoreLocally, nextCode, '', language);
  };

  const handleDistrictChange = (nextDistrictId) => {
    setDistrictId(nextDistrictId);
    persistIfOptedIn(consentToStoreLocally, stateCode, nextDistrictId, language);
  };

  const handleToggleConsent = (checked) => {
    setConsentToStoreLocally(checked);
    const result = savePersistedCardState({
      consentToStoreLocally: checked,
      stateCode,
      districtId,
      language,
    });
    setStorageNotice(
      checked ? result.notice : 'Saved card removed. Running in memory-only mode.'
    );
  };

  const handleClearLocalData = () => {
    clearPersistedCardState();
    const defaults = createDefaultState();
    setConsentToStoreLocally(defaults.consentToStoreLocally);
    setStateCode(defaults.stateCode);
    setDistrictId(defaults.districtId);
    setLanguage(defaults.language);
    setStorageNotice('Local preferences cleared. Running in memory-only mode.');
    setAnnouncement('Saved offline card preferences cleared.');
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_IDS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_IDS.length) % TAB_IDS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_IDS.length - 1;
    else return;

    event.preventDefault();
    const nextTab = TAB_IDS[nextIndex];
    setActiveTab(nextTab);
    tabRefs.current[nextIndex]?.focus();
  };

  return (
    <main className="ufe-page" lang={language}>
      <a href="#ufe-main-content" className="ufe-skip-link">
        {copy.skipLink}
      </a>

      <div className="ufe-sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      <StandardPageHeader
        eyebrow={copy.eyebrow}
        eyebrowIcon={<Flame size={15} />}
        title={copy.title}
        subtitle={copy.subtitle}
        badgeText="Verified Public Guide"
        badgeType="warning"
        align="left"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Urban Fire Evacuation Directory' },
        ]}
        style={{ marginBottom: '1.25rem' }}
      />

      <div className="ufe-toolbar ufe-no-print">
        <div className="ufe-lang-group" role="group" aria-label={copy.languageLabel}>
          <span className="ufe-lang-label">{copy.languageLabel}:</span>
          {SUPPORTED_LANGUAGES.map((lang) => (
            <button
              key={lang.code}
              type="button"
              className="ufe-lang-btn"
              lang={lang.code}
              aria-pressed={language === lang.code}
              onClick={() => handleLanguageChange(lang.code)}
            >
              {lang.native}
            </button>
          ))}
        </div>
        <span className="ufe-feed-pill">{copy.liveFeedNotice}</span>
      </div>

      <div className="ufe-banners">
        <section className="ufe-banner ufe-banner--emergency" role="region" aria-label={copy.emergencyBadge}>
          <strong>{copy.emergencyBannerTitle}</strong>
          <p>{copy.emergencyBannerBody}</p>
          <div className="ufe-call-strip">
            <a className="ufe-call-btn" href="tel:112">
              <PhoneCall size={16} aria-hidden="true" /> Call 112 (All Emergencies)
            </a>
            <a className="ufe-call-btn" href="tel:101">
              <PhoneCall size={16} aria-hidden="true" /> Call 101 (Fire Brigade)
            </a>
            <a className="ufe-call-btn" href="tel:108">
              <PhoneCall size={16} aria-hidden="true" /> Call 108 (Ambulance)
            </a>
          </div>
        </section>

        {!isOnline && (
          <div className="ufe-banner ufe-banner--info" role="status">
            <strong>
              <WifiOff size={16} aria-hidden="true" style={{ verticalAlign: 'text-bottom' }} />{' '}
              Offline mode
            </strong>
            <p>{copy.offlineBanner}</p>
          </div>
        )}

        {(resolved.hasStaleSources || advisoryState.hasStaleAlerts) && (
          <div className="ufe-banner ufe-banner--warning" role="alert">
            <strong>{copy.staleBannerTitle}</strong>
            <p>{copy.staleBannerBody}</p>
          </div>
        )}

        {viewState === 'unavailable' && (
          <div className="ufe-banner ufe-banner--warning" role="alert">
            <strong>{copy.unavailableSourceTitle}</strong>
            <p>{copy.unavailableSourceBody}</p>
          </div>
        )}
      </div>

      {viewState === 'loading' ? (
        <LoadingState title={copy.loadingTitle} message={copy.loadingMessage} />
      ) : viewState === 'error' ? (
        <ErrorState
          title={copy.errorTitle}
          message={copy.errorMessage}
          retryLabel="Reload directory"
          onRetry={() => setViewState('ready')}
        />
      ) : (
        <div id="ufe-main-content" tabIndex={-1}>
          <div className="ufe-tablist ufe-no-print" role="tablist" aria-label="Fire evacuation sections">
            {TAB_IDS.map((tabId, index) => (
              <button
                key={tabId}
                id={`ufe-tab-${tabId}`}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                type="button"
                role="tab"
                className="ufe-tab"
                aria-selected={activeTab === tabId}
                aria-controls={`ufe-panel-${tabId}`}
                tabIndex={activeTab === tabId ? 0 : -1}
                onClick={() => setActiveTab(tabId)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
              >
                {copy.tabs[tabId]}
              </button>
            ))}
          </div>

          <section
            id={`ufe-panel-${activeTab}`}
            role="tabpanel"
            aria-labelledby={`ufe-tab-${activeTab}`}
          >
            {activeTab === 'emergency' && (
              <EmergencyAndAdvisoriesPanel
                language={language}
                copy={copy}
                resolved={resolved}
                advisoryState={advisoryState}
                trappedItems={TRAPPED_GUIDANCE}
              />
            )}
            {activeTab === 'directory' && (
              <AuthorityDirectoryPanel
                language={language}
                copy={copy}
                resolved={resolved}
                stateCode={stateCode}
                districtId={districtId}
                onStateChange={handleStateChange}
                onDistrictChange={handleDistrictChange}
              />
            )}
            {activeTab === 'hospitals_relief' && (
              <HospitalsAndReliefPanel language={language} resolved={resolved} />
            )}
            {activeTab === 'preparedness' && (
              <GeneralPreparednessPanel language={language} resolved={resolved} />
            )}
            {activeTab === 'offline_card' && (
              <OfflineContactCardPanel
                language={language}
                copy={copy}
                resolved={resolved}
                consentToStoreLocally={consentToStoreLocally}
                storageNotice={storageNotice}
                onToggleConsent={handleToggleConsent}
                onClearLocalData={handleClearLocalData}
              />
            )}
            {activeTab === 'sources' && (
              <SourcesAndUncertaintyPanel language={language} resolved={resolved} />
            )}
          </section>
        </div>
      )}
    </main>
  );
}

export default function UrbanFireEvacuationDirectory8091(props) {
  const [resetKey, setResetKey] = useState(0);
  return (
    <DirectoryErrorBoundary onReset={() => setResetKey((k) => k + 1)}>
      <DirectoryInner key={resetKey} {...props} />
    </DirectoryErrorBoundary>
  );
}
