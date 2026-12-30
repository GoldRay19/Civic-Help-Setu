/**
 * @file EmergencyInternetOutageDirectory.jsx
 * @description Main responsive, plain-language, keyboard-accessible,
 * low-bandwidth directory for Issue #8132: Emergency Public Internet Service
 * Outage and Citizen Communication Support Directory.
 *
 * Reuses Civic Help Setu components & helpers:
 * - StandardPageHeader
 * - AsyncStatePanel (LoadingState, ErrorState, EmptyState)
 * - safeContent / dataMinimization / printHtml
 */

import { Component, useRef, useState, useSyncExternalStore } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import { createDefaultDataset } from './catalog.js';
import { resolveDirectoryView } from './engine.js';
import { DEFAULT_REFERENCE_DATE, validateDirectoryDataset } from './schema.js';
import {
  clearPersistedState,
  createDefaultPersistedState,
  loadPersistedState,
  savePersistedState,
} from './storage.js';
import {
  AlternativeChannelsPanel,
  OfflineContactCardPanel,
  OutageNoticesPanel,
  PublicWifiPointsPanel,
  ScopeAndSafetyBanner,
  SourcesAndPrivacyPanel,
} from './DirectoryPanels.jsx';
import './workspace.css';

const TABS = [
  { id: 'outages', label: 'Outage Notices' },
  { id: 'alternatives', label: 'Alternative Channels' },
  { id: 'wifi', label: 'Public Wi-Fi & Info Points' },
  { id: 'offline-card', label: 'Offline Contact Card' },
  { id: 'sources', label: 'Sources & Privacy' },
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

class DirectoryErrorBoundary extends Component {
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
        <main className="eio-page">
          <ErrorState
            title="Unable to display the outage directory"
            message={this.state.errorMessage}
            onRetry={() => {
              this.setState({ hasError: false, errorMessage: '' });
              if (this.props.onReset) this.props.onReset();
            }}
            retryLabel="Reset directory"
          />
        </main>
      );
    }
    return this.props.children;
  }
}

function DirectoryInner({
  initialDataset = null,
  initialLoading = false,
  initialError = '',
  sourceStatus = 'ready',
  initialIncludeExamples = undefined,
  initialTab = 'outages',
  referenceDate = DEFAULT_REFERENCE_DATE,
  customStorage = undefined,
  onRetryLoad = null,
}) {
  const [loaded] = useState(() => loadPersistedState(customStorage));
  const [dataset] = useState(() => initialDataset || createDefaultDataset());
  const [isLoading, setIsLoading] = useState(initialLoading);
  const [loadError, setLoadError] = useState(initialError);
  const [consentToStoreLocally, setConsentToStoreLocally] = useState(
    loaded.state.consentToStoreLocally
  );
  const [stateCode, setStateCode] = useState(loaded.state.preferences.stateCode);
  const [districtId, setDistrictId] = useState(loaded.state.preferences.districtId);
  const [includeExamples, setIncludeExamples] = useState(
    initialIncludeExamples !== undefined
      ? Boolean(initialIncludeExamples)
      : loaded.state.preferences.includeExamples
  );
  const [freshnessFilter, setFreshnessFilter] = useState('all');
  const [onlyConflicts, setOnlyConflicts] = useState(false);
  const [query, setQuery] = useState('');
  const [storageNotice, setStorageNotice] = useState(loaded.notice);
  const [activeTab, setActiveTab] = useState(initialTab);
  const tabRefs = useRef([]);

  const isOnline = useSyncExternalStore(
    subscribeOnlineStatus,
    getOnlineSnapshot,
    getServerOnlineSnapshot
  );

  const persistIfAllowed = (nextConsent, nextPrefs) => {
    const res = savePersistedState(
      { consentToStoreLocally: nextConsent, preferences: nextPrefs },
      customStorage
    );
    setStorageNotice(res.notice);
  };

  const handleStateChange = (nextState) => {
    setStateCode(nextState);
    setDistrictId('ALL');
    persistIfAllowed(consentToStoreLocally, {
      stateCode: nextState,
      districtId: 'ALL',
      includeExamples,
    });
  };

  const handleDistrictChange = (nextDistrict) => {
    setDistrictId(nextDistrict);
    persistIfAllowed(consentToStoreLocally, {
      stateCode,
      districtId: nextDistrict,
      includeExamples,
    });
  };

  const handleToggleExamples = (nextVal) => {
    setIncludeExamples(nextVal);
    if (!nextVal) setDistrictId('ALL');
    persistIfAllowed(consentToStoreLocally, {
      stateCode,
      districtId: nextVal ? districtId : 'ALL',
      includeExamples: nextVal,
    });
  };

  const handleClearFilters = () => {
    setStateCode('ALL');
    setDistrictId('ALL');
    setFreshnessFilter('all');
    setOnlyConflicts(false);
    setQuery('');
    persistIfAllowed(consentToStoreLocally, {
      stateCode: 'ALL',
      districtId: 'ALL',
      includeExamples,
    });
  };

  const handleToggleConsent = (nextConsent) => {
    setConsentToStoreLocally(nextConsent);
    if (!nextConsent) {
      const cleared = clearPersistedState(customStorage);
      setStorageNotice(
        cleared.notice || 'Local storage revoked. Saved browser preferences were removed.'
      );
    } else {
      const res = savePersistedState(
        {
          consentToStoreLocally: true,
          preferences: { stateCode, districtId, includeExamples },
        },
        customStorage
      );
      setStorageNotice(
        res.notice || 'Saved non-sensitive filter preferences locally in this browser.'
      );
    }
  };

  const handleClearAllData = () => {
    const fresh = createDefaultPersistedState();
    clearPersistedState(customStorage);
    setConsentToStoreLocally(false);
    setStateCode(fresh.preferences.stateCode);
    setDistrictId(fresh.preferences.districtId);
    setIncludeExamples(false);
    setFreshnessFilter('all');
    setOnlyConflicts(false);
    setQuery('');
    setStorageNotice('All saved preferences and current session filters were cleared.');
  };

  const handleRetry = () => {
    setLoadError('');
    setIsLoading(false);
    if (typeof onRetryLoad === 'function') onRetryLoad();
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
      const node = tabRefs.current[nextIndex];
      if (node && typeof node.focus === 'function') node.focus();
    }
  };

  const datasetCheck = validateDirectoryDataset(dataset);

  if (isLoading) {
    return (
      <main className="eio-page">
        <StandardPageHeader
          eyebrow="Emergency Communication Support"
          title="Emergency Internet & Telecom Outage Directory"
          subtitle="Text-first guidance for reported outages, fallback communication channels, and offline contact cards."
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Emergency Internet Outage Directory' },
          ]}
          align="left"
        />
        <LoadingState
          title="Loading outage directory"
          message="Checking official communication references and freshness timestamps…"
        />
      </main>
    );
  }

  if (loadError || !datasetCheck.valid) {
    return (
      <main className="eio-page">
        <StandardPageHeader
          eyebrow="Emergency Communication Support"
          title="Emergency Internet & Telecom Outage Directory"
          subtitle="Text-first guidance for reported outages, fallback communication channels, and offline contact cards."
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Emergency Internet Outage Directory' },
          ]}
          align="left"
        />
        <ErrorState
          title="Directory data could not be loaded"
          message={loadError || datasetCheck.reason}
          onRetry={handleRetry}
          retryLabel="Try loading directory again"
          fallbackContent={
            <p className="eio-muted">
              For urgent life-safety emergencies where cellular voice works, dial 112. For disaster
              control rooms, check 1070 (State) or 1077 (District, with STD code if needed).
            </p>
          }
        />
      </main>
    );
  }

  const resolved = resolveDirectoryView(
    dataset,
    {
      stateCode,
      districtId,
      freshnessFilter,
      onlyConflicts,
      includeExamples,
      query,
    },
    referenceDate
  );

  const activeStateProfile =
    stateCode !== 'ALL' ? dataset.states.find((s) => s.code === stateCode) || null : null;
  const activeDistrictObj =
    districtId !== 'ALL'
      ? resolved.availableDistricts.find((d) => d.id === districtId) || null
      : null;
  const districtLabel = activeDistrictObj
    ? activeDistrictObj.name
    : 'All districts (confirm locally with DEOC 1077)';
  const sourceUnavailable = sourceStatus === 'unavailable';

  return (
    <main className="eio-page">
      <a href="#eio-main-panel" className="eio-skip-link eio-no-print">
        Skip to directory content
      </a>

      <StandardPageHeader
        eyebrow="Emergency Communication Support"
        badgeText="Low-bandwidth · Text-first"
        badgeType="warning"
        title="Emergency Internet & Telecom Outage Directory"
        subtitle="District-scoped public guidance for officially reported internet or telecom outages, verified government fallback channels, authority-published public Wi-Fi references, and offline contact cards."
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Emergency Internet Outage Directory' },
        ]}
        align="left"
      />

      <ScopeAndSafetyBanner
        isOffline={!isOnline}
        referenceDate={referenceDate}
        includeExamples={includeExamples}
      />

      <section className="eio-controls eio-no-print" aria-label="Directory filters">
        <div className="eio-controls__grid">
          <label className="eio-field">
            <span>State / Union Territory</span>
            <select value={stateCode} onChange={(e) => handleStateChange(e.target.value)}>
              <option value="ALL">All India</option>
              {dataset.states.map((st) => (
                <option key={st.code} value={st.code}>
                  {st.name}
                </option>
              ))}
            </select>
          </label>

          <label className="eio-field">
            <span>District</span>
            <select
              value={districtId}
              disabled={!includeExamples || resolved.availableDistricts.length === 0}
              onChange={(e) => handleDistrictChange(e.target.value)}
            >
              <option value="ALL">
                {includeExamples
                  ? 'All sample districts'
                  : 'No live district outage feed connected'}
              </option>
              {resolved.availableDistricts.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>

          <label className="eio-field">
            <span>Notice freshness</span>
            <select
              value={freshnessFilter}
              onChange={(e) => setFreshnessFilter(e.target.value)}
            >
              <option value="all">All statuses</option>
              <option value="current">Recently verified</option>
              <option value="aging">Aging</option>
              <option value="stale">Stale</option>
              <option value="missing_timestamp">Missing timestamp</option>
              <option value="unavailable">Source unavailable</option>
              <option value="superseded">Superseded</option>
            </select>
          </label>

          <label className="eio-field">
            <span>Search</span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Operator, radio, Wi-Fi, authority"
            />
          </label>
        </div>

        <div className="eio-toggle-row">
          <label className="eio-checkbox">
            <input
              type="checkbox"
              checked={includeExamples}
              onChange={(e) => handleToggleExamples(e.target.checked)}
            />
            <span>Show illustrative sample scenarios (NOT live outages)</span>
          </label>
          <label className="eio-checkbox">
            <input
              type="checkbox"
              checked={onlyConflicts}
              onChange={(e) => setOnlyConflicts(e.target.checked)}
            />
            <span>Only conflicting operator updates</span>
          </label>
          <button type="button" className="eio-btn eio-btn--secondary" onClick={handleClearFilters}>
            Reset filters
          </button>
        </div>
      </section>

      <div className="eio-metrics eio-no-print" aria-label="Directory summary counts">
        <div className="eio-metric">
          <span className="eio-metric__label">Outage notices shown</span>
          <span className="eio-metric__value">{resolved.metrics.noticeCount}</span>
        </div>
        <div className="eio-metric">
          <span className="eio-metric__label">Conflicting districts</span>
          <span className="eio-metric__value">{resolved.metrics.conflictGroupCount}</span>
        </div>
        <div className="eio-metric">
          <span className="eio-metric__label">Stale notices</span>
          <span className="eio-metric__value">{resolved.metrics.staleNoticeCount}</span>
        </div>
        <div className="eio-metric">
          <span className="eio-metric__label">Confirmed-working alternatives</span>
          <span className="eio-metric__value">{resolved.metrics.confirmedChannelCount}</span>
        </div>
      </div>

      <nav className="eio-no-print" aria-label="Directory sections">
        <div role="tablist" aria-label="Emergency internet outage directory tabs" className="eio-tablist">
          {TABS.map((tab, index) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                id={`eio-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`eio-panel-${tab.id}`}
                tabIndex={selected ? 0 : -1}
                className={`eio-tab${selected ? ' is-active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </nav>

      <div id="eio-main-panel" tabIndex={-1}>
        {activeTab === 'outages' && (
          <div role="tabpanel" id="eio-panel-outages" aria-labelledby="eio-tab-outages" tabIndex={0}>
            <OutageNoticesPanel
              resolved={resolved}
              stateProfile={activeStateProfile}
              includeExamples={includeExamples}
              sourceUnavailable={sourceUnavailable}
              onEnableExamples={() => handleToggleExamples(true)}
              onClearFilters={handleClearFilters}
            />
          </div>
        )}

        {activeTab === 'alternatives' && (
          <div
            role="tabpanel"
            id="eio-panel-alternatives"
            aria-labelledby="eio-tab-alternatives"
            tabIndex={0}
          >
            <AlternativeChannelsPanel
              alternativeChannels={resolved.alternativeChannels}
              onClearFilters={handleClearFilters}
            />
          </div>
        )}

        {activeTab === 'wifi' && (
          <div role="tabpanel" id="eio-panel-wifi" aria-labelledby="eio-tab-wifi" tabIndex={0}>
            <PublicWifiPointsPanel
              wifiPoints={resolved.wifiPoints}
              onClearFilters={handleClearFilters}
            />
          </div>
        )}

        {activeTab === 'offline-card' && (
          <div
            role="tabpanel"
            id="eio-panel-offline-card"
            aria-labelledby="eio-tab-offline-card"
            tabIndex={0}
          >
            <OfflineContactCardPanel
              stateProfile={activeStateProfile}
              districtLabel={districtLabel}
              alternativeChannels={resolved.alternativeChannels}
              wifiPoints={resolved.wifiPoints}
              referenceDate={referenceDate}
              includeExamples={includeExamples}
            />
          </div>
        )}

        {activeTab === 'sources' && (
          <div role="tabpanel" id="eio-panel-sources" aria-labelledby="eio-tab-sources" tabIndex={0}>
            <SourcesAndPrivacyPanel
              officialSources={resolved.officialSources}
              stateProfiles={dataset.states}
              consentToStoreLocally={consentToStoreLocally}
              storageAvailable={loaded.storageAvailable}
              storageNotice={storageNotice}
              onToggleConsent={handleToggleConsent}
              onClearAllData={handleClearAllData}
            />
          </div>
        )}
      </div>
    </main>
  );
}

export default function EmergencyInternetOutageDirectory(props) {
  const [resetKey, setResetKey] = useState(0);
  return (
    <DirectoryErrorBoundary onReset={() => setResetKey((n) => n + 1)}>
      <DirectoryInner key={resetKey} {...props} />
    </DirectoryErrorBoundary>
  );
}
