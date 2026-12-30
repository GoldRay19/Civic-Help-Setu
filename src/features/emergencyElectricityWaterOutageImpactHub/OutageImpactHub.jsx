/**
 * @file OutageImpactHub.jsx
 * @description Main accessible, low-bandwidth container for the Emergency
 * Electricity & Water Outage Impact Reporting Hub (#8041).
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  DATA_FEEDS,
  HUB_META,
  JURISDICTIONS,
  OFFICIAL_SOURCES,
  SAMPLE_NOTICES,
  UTILITY_FILTERS,
} from './catalog.js';
import { buildHubView } from './engine.js';
import {
  ChannelsAndSupplyPanel,
  ImpactReportPanel,
  OfflineSummaryPanel,
  OutageUpdatesPanel,
  SourcesAndGlossaryPanel,
} from './HubPanels.jsx';
import { clearHubState, loadHubState, saveHubState } from './storage.js';
import './workspace.css';

const TABS = [
  { id: 'notices', label: 'Outage Updates' },
  { id: 'channels', label: 'Channels & Supply' },
  { id: 'report', label: 'Report Impact' },
  { id: 'offline', label: 'Offline Summary' },
  { id: 'sources', label: 'Sources & Glossary' },
];

const DEFAULT_FILTERS = {
  jurisdictionId: 'ALL',
  locality: 'ALL',
  utility: 'ALL',
  noticeType: 'ALL',
  search: '',
};

export default function OutageImpactHub({
  notices = SAMPLE_NOTICES,
  feeds = DATA_FEEDS,
  sources = OFFICIAL_SOURCES,
  initialStatus = 'ready',
  initialError = '',
  initialTab = 'notices',
  onRetryFeed = null,
}) {
  const initialPersisted = useMemo(() => loadHubState(), []);
  const tabRefs = useRef([]);

  const [activeTab, setActiveTab] = useState(initialTab);
  const [consentToSave, setConsentToSave] = useState(initialPersisted.consentToSave);
  const [lowBandwidthMode, setLowBandwidthMode] = useState(initialPersisted.lowBandwidthMode);
  const [showDuplicates, setShowDuplicates] = useState(true);
  const [localReports, setLocalReports] = useState(initialPersisted.localReports);
  const [filters, setFilters] = useState(() => ({
    ...DEFAULT_FILTERS,
    jurisdictionId: initialPersisted.consentToSave ? initialPersisted.jurisdictionId : 'ALL',
    utility: initialPersisted.consentToSave ? initialPersisted.utility : 'ALL',
  }));
  const [storageNotice, setStorageNotice] = useState('');

  const [asyncStatus, setAsyncStatus] = useState(initialStatus);
  const [asyncError, setAsyncError] = useState(initialError);
  const [retryCount, setRetryCount] = useState(0);

  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean'
      ? !navigator.onLine
      : false
  );

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    if (!consentToSave) return;
    const result = saveHubState({
      consentToSave,
      jurisdictionId: filters.jurisdictionId,
      utility: filters.utility,
      lowBandwidthMode,
      localReports,
    });
    if (!result.saved && result.reason === 'storage_write_failed') {
      setStorageNotice('Browser storage is unavailable or full; drafts remain in memory only.');
    }
  }, [consentToSave, filters.jurisdictionId, filters.utility, lowBandwidthMode, localReports]);

  const localityOptions = useMemo(() => {
    const scope =
      filters.jurisdictionId === 'ALL'
        ? JURISDICTIONS
        : JURISDICTIONS.filter((item) => item.id === filters.jurisdictionId);
    return Array.from(new Set(scope.flatMap((item) => item.localities)));
  }, [filters.jurisdictionId]);

  const hubView = useMemo(
    () => buildHubView(notices, feeds, sources, filters),
    [notices, feeds, sources, filters]
  );

  const handleFilterChange = useCallback((key, value) => {
    setFilters((prev) => {
      if (key === 'jurisdictionId') {
        return { ...prev, jurisdictionId: value, locality: 'ALL' };
      }
      return { ...prev, [key]: value };
    });
  }, []);

  const handleResetFilters = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
  }, []);

  const handleRetry = useCallback(() => {
    setRetryCount((prev) => prev + 1);
    if (typeof onRetryFeed === 'function') {
      onRetryFeed();
    } else {
      setAsyncError('');
      setAsyncStatus('ready');
    }
  }, [onRetryFeed]);

  const handleToggleConsent = () => {
    if (consentToSave) {
      setConsentToSave(false);
      clearHubState();
      setStorageNotice('Local saving turned off and stored browser data cleared.');
    } else {
      setConsentToSave(true);
      setStorageNotice('Opt-in local saving enabled for filter preferences and redacted drafts.');
    }
  };

  const handleClearSaved = () => {
    clearHubState();
    setConsentToSave(false);
    setLocalReports([]);
    setStorageNotice('All locally stored outage hub data has been cleared.');
  };

  const handleAddReport = useCallback((report) => {
    setLocalReports((prev) => [report, ...prev].slice(0, 20));
  }, []);

  const handleDeleteReport = useCallback((reportId) => {
    setLocalReports((prev) => prev.filter((item) => item.id !== reportId));
  }, []);

  const handleTabKeyDown = (event, currentIndex) => {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    else return;
    event.preventDefault();
    setActiveTab(TABS[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  };

  const jurisdictionLabel =
    filters.jurisdictionId === 'ALL'
      ? 'All indexed jurisdictions'
      : JURISDICTIONS.find((j) => j.id === filters.jurisdictionId)?.label || filters.jurisdictionId;
  const utilityLabel =
    UTILITY_FILTERS.find((u) => u.id === filters.utility)?.label || 'Electricity & Water';
  const localityLabel = filters.locality === 'ALL' ? 'All localities' : filters.locality;

  return (
    <div className={`ewoh-root${lowBandwidthMode ? ' ewoh-root--compact' : ''}`}>
      <a href="#ewoh-main" className="ewoh-skip-link">
        Skip to outage hub content
      </a>
      <div className="ewoh-container">
        <StandardPageHeader
          eyebrow={HUB_META.eyebrow}
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Outage Impact Hub' },
          ]}
          title={HUB_META.title}
          subtitle={HUB_META.subtitle}
          badgeText="Illustrative Sample Feed"
          badgeType="warning"
          align="left"
          maxWidth="820px"
          style={{ marginBottom: '1.25rem' }}
        />

        <div className="ewoh-callout ewoh-callout--danger" role="region" aria-label="Emergency notice">
          <strong>Life-safety emergency?</strong> Call <strong>112</strong> immediately (power
          hazards: <strong>1912</strong>; municipal water: <strong>1916</strong>). Stay away from
          fallen lines, flooded meters, and road cave-ins. This tool is{' '}
          <strong>not</strong> a live government dispatch portal.
        </div>

        {isOffline && (
          <div className="ewoh-callout ewoh-callout--warning" role="status" aria-live="polite">
            <strong>You appear to be offline.</strong> Displaying cached hub guidance and local
            controls only. Open the Offline Summary tab to view or print a plain-text brief.
          </div>
        )}

        <div className="ewoh-controls-bar" role="region" aria-label="Display and privacy settings">
          <label className="ewoh-check-label">
            <input
              type="checkbox"
              checked={lowBandwidthMode}
              onChange={(event) => setLowBandwidthMode(event.target.checked)}
            />
            Low-bandwidth compact view
          </label>
          <label className="ewoh-check-label">
            <input
              type="checkbox"
              checked={consentToSave}
              onChange={handleToggleConsent}
            />
            Save non-sensitive preferences &amp; redacted drafts locally (off by default)
          </label>
          <button type="button" className="ewoh-btn ewoh-btn--ghost" onClick={handleClearSaved}>
            Erase local data
          </button>
        </div>

        {storageNotice && (
          <p className="ewoh-feedback" role="status" aria-live="polite">
            {storageNotice}
          </p>
        )}

        <div className="ewoh-summary-strip" aria-label="Current view summary">
          <div className="ewoh-stat-card">
            <span className="ewoh-stat-value">
              {hubView.confirmedNotices.filter((item) => !item.isDuplicate).length}
            </span>
            <span className="ewoh-stat-label">Confirmed notices</span>
          </div>
          <div className="ewoh-stat-card">
            <span className="ewoh-stat-value">
              {hubView.unverifiedObservations.filter((item) => !item.isDuplicate).length}
            </span>
            <span className="ewoh-stat-label">Unverified observations</span>
          </div>
          <div className="ewoh-stat-card">
            <span className="ewoh-stat-value">{hubView.etaConflicts.length}</span>
            <span className="ewoh-stat-label">Conflicting ETAs</span>
          </div>
          <div className="ewoh-stat-card">
            <span className="ewoh-stat-value">{hubView.feedHealth.unavailableFeedCount}</span>
            <span className="ewoh-stat-label">Unavailable / missing feeds</span>
          </div>
        </div>

        <div className="ewoh-tablist" role="tablist" aria-label="Outage hub sections">
          {TABS.map((tab, index) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                id={`ewoh-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-controls={`ewoh-panel-${tab.id}`}
                tabIndex={isSelected ? 0 : -1}
                className={`ewoh-tab${isSelected ? ' is-active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <main id="ewoh-main">
          {activeTab === 'notices' && (
            <OutageUpdatesPanel
              asyncStatus={asyncStatus}
              asyncError={asyncError}
              retryCount={retryCount}
              onRetry={handleRetry}
              filters={filters}
              onFilterChange={handleFilterChange}
              onResetFilters={handleResetFilters}
              localityOptions={localityOptions}
              hubView={hubView}
              lowBandwidthMode={lowBandwidthMode}
              showDuplicates={showDuplicates}
              onToggleDuplicates={setShowDuplicates}
            />
          )}

          {activeTab === 'channels' && <ChannelsAndSupplyPanel hubView={hubView} />}

          {activeTab === 'report' && (
            <ImpactReportPanel
              localReports={localReports}
              onAddReport={handleAddReport}
              onDeleteReport={handleDeleteReport}
            />
          )}

          {activeTab === 'offline' && (
            <OfflineSummaryPanel
              jurisdictionLabel={jurisdictionLabel}
              utilityLabel={utilityLabel}
              localityLabel={localityLabel}
              hubView={hubView}
              localReports={localReports}
            />
          )}

          {activeTab === 'sources' && <SourcesAndGlossaryPanel hubView={hubView} />}
        </main>
      </div>
    </div>
  );
}
