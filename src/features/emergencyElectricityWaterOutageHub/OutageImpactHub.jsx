/**
 * @file OutageImpactHub.jsx
 * @description Main responsive, keyboard-accessible, low-bandwidth workspace
 * for the Emergency Electricity & Water Outage Impact Reporting Hub (#8041).
 *
 * Reuses repository-standard StandardPageHeader and AsyncStateContainer.
 * Zero network calls, zero file uploads, consent-gated localStorage only.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { AsyncStateContainer } from '../../components/common/AsyncStatePanel.jsx';
import {
  HUB_META,
  OFFICIAL_SOURCES,
  SAMPLE_DATA_FEEDS,
  SAMPLE_DISRUPTION_NOTICES,
} from './catalog.js';
import { analyzeNotices, buildOfflineSummary } from './engine.js';
import {
  NoticesPanel,
  OfflineSummaryPanel,
  ReportImpactPanel,
  SourcesAndChannelsPanel,
} from './HubPanels.jsx';
import { clearHubState, loadHubState, saveHubState } from './storage.js';
import './workspace.css';

const TABS = [
  { id: 'notices', label: 'Notices & Updates' },
  { id: 'report', label: 'Report Impact' },
  { id: 'offline', label: 'Offline Summary' },
  { id: 'sources', label: 'Sources & Channels' },
];

const DEFAULT_FILTERS = {
  search: '',
  jurisdiction: 'ALL',
  utility: 'ALL',
  recordClass: 'ALL',
};

export default function OutageImpactHub({
  notices = SAMPLE_DISRUPTION_NOTICES,
  feeds = SAMPLE_DATA_FEEDS,
  sources = OFFICIAL_SOURCES,
  referenceIso = HUB_META.referenceIso,
  initialStatus = 'ready',
  initialError = '',
  onRetry = null,
}) {
  const initialStored = useMemo(() => loadHubState(), []);
  const tabRefs = useRef([]);

  const [activeTab, setActiveTab] = useState('notices');
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [consentToSave, setConsentToSave] = useState(initialStored.consentToSave);
  const [savedReports, setSavedReports] = useState(initialStored.savedReports);
  const [storageNotice, setStorageNotice] = useState('');
  const [status, setStatus] = useState(initialStatus);
  const [errorMessage, setErrorMessage] = useState(initialError);
  const [retryCount, setRetryCount] = useState(0);
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean'
      ? !navigator.onLine
      : false
  );

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const goOnline = () => setIsOffline(false);
    const goOffline = () => setIsOffline(true);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  useEffect(() => {
    if (!consentToSave) return;
    const result = saveHubState({ consentToSave, savedReports });
    if (!result.saved && result.reason === 'storage_write_failed') {
      setStorageNotice('Browser storage is full or unavailable; drafts remain in memory only.');
    } else {
      setStorageNotice('');
    }
  }, [consentToSave, savedReports]);

  const combinedNotices = useMemo(() => {
    const localAsNotices = savedReports.map((report) => ({
      ...report,
      title: `Local impact report: ${report.impactCategory.replace(/_/g, ' ')}`,
      summary: report.notes || `Area scope: ${report.scope.replace(/_/g, ' ')}`,
      isSynthetic: false,
    }));
    return [...localAsNotices, ...notices];
  }, [notices, savedReports]);

  const jurisdictions = useMemo(() => {
    const set = new Set();
    for (const n of combinedNotices) {
      if (n?.jurisdiction) set.add(n.jurisdiction);
    }
    for (const s of sources) {
      if (s?.jurisdiction && s.jurisdiction !== 'All India') set.add(s.jurisdiction);
    }
    return Array.from(set).sort();
  }, [combinedNotices, sources]);

  const analysis = useMemo(
    () => analyzeNotices(combinedNotices, feeds, filters, { referenceIso }),
    [combinedNotices, feeds, filters, referenceIso]
  );

  const summaryText = useMemo(
    () => buildOfflineSummary({ analysis, sources, referenceIso, filters }),
    [analysis, sources, referenceIso, filters]
  );

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const handleResetFilters = () => {
    setFilters(DEFAULT_FILTERS);
  };

  const handleToggleConsent = (checked) => {
    setConsentToSave(checked);
    if (!checked) {
      clearHubState();
      setStorageNotice('Local storage persistence disabled and cleared.');
    } else {
      setStorageNotice('Local drafts will be saved on this device only.');
    }
  };

  const handleAddReport = (report) => {
    setSavedReports((prev) => [report, ...prev]);
  };

  const handleClearSaved = () => {
    setSavedReports([]);
    setConsentToSave(false);
    clearHubState();
    setStorageNotice('All saved local drafts removed.');
  };

  const handleRetry = () => {
    setRetryCount((prev) => prev + 1);
    if (typeof onRetry === 'function') {
      onRetry();
    } else {
      setErrorMessage('');
      setStatus('ready');
    }
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    setActiveTab(TABS[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  };

  return (
    <main className="ewo-root">
      <div className="ewo-container">
        <StandardPageHeader
          eyebrow={HUB_META.eyebrow}
          badgeText={HUB_META.badgeText}
          badgeType="warning"
          align="left"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Emergency Outage Hub' },
          ]}
          title={HUB_META.title}
          subtitle={HUB_META.subtitle}
        />

        <div className="ewo-callout ewo-callout--info" role="note">
          <strong>Disclaimer:</strong> {HUB_META.disclaimer}
        </div>

        {isOffline && (
          <div className="ewo-callout ewo-callout--warn" role="status">
            <strong>You appear to be offline.</strong> Showing local snapshot data and the offline
            plain-text summary only. Live utility feeds cannot refresh until connectivity returns.
          </div>
        )}

        <div className="ewo-stats" aria-label="Disruption summary metrics">
          <div className="ewo-stat">
            <span className="ewo-stat-value">{analysis.confirmedOfficial.length}</span>
            <span className="ewo-stat-label">Confirmed official notices</span>
          </div>
          <div className="ewo-stat">
            <span className="ewo-stat-value">{analysis.unverifiedObservations.length}</span>
            <span className="ewo-stat-label">Unverified observations</span>
          </div>
          <div className="ewo-stat">
            <span className="ewo-stat-value">{analysis.conflictGroups.length}</span>
            <span className="ewo-stat-label">Conflicting ETA groups</span>
          </div>
          <div className="ewo-stat">
            <span className="ewo-stat-value">{analysis.duplicateGroups.length}</span>
            <span className="ewo-stat-label">Duplicate incident groups</span>
          </div>
          <div className="ewo-stat">
            <span className="ewo-stat-value">{analysis.feedHealth.unavailableFeeds.length}</span>
            <span className="ewo-stat-label">Unavailable / missing feeds</span>
          </div>
        </div>

        <div className="ewo-tablist" role="tablist" aria-label="Outage hub sections">
          {TABS.map((tab, index) => (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              type="button"
              role="tab"
              id={`ewo-tab-${tab.id}`}
              aria-selected={activeTab === tab.id}
              aria-controls={`ewo-panel-${tab.id}`}
              tabIndex={activeTab === tab.id ? 0 : -1}
              className="ewo-tab"
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div
          id={`ewo-panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`ewo-tab-${activeTab}`}
        >
          <AsyncStateContainer
            status={status}
            loadingProps={{
              title: 'Loading outage notices',
              message: 'Checking electricity and water disruption snapshots...',
            }}
            emptyProps={{
              title: 'No outage notices available',
              message:
                'No disruption feed entries are loaded right now. Check the Sources & Channels tab for direct official utility portals and helplines.',
            }}
            errorProps={{
              title: 'Unable to load outage feed',
              message:
                errorMessage ||
                'Upstream outage feed could not be reached. Use the Offline Summary or Sources & Channels tab for verified helplines.',
              retryCount,
              onRetry: handleRetry,
              fallbackContent: (
                <p className="ewo-meta" style={{ marginTop: '0.6rem' }}>
                  Emergency helplines: Electricity 1912 / 112 • Water 1916 / 112.
                </p>
              ),
            }}
          >
            {activeTab === 'notices' && (
              <NoticesPanel
                analysis={analysis}
                filters={filters}
                jurisdictions={jurisdictions}
                onFilterChange={handleFilterChange}
                onResetFilters={handleResetFilters}
              />
            )}

            {activeTab === 'report' && (
              <ReportImpactPanel
                jurisdictions={jurisdictions}
                existingNotices={combinedNotices}
                savedReports={savedReports}
                consentToSave={consentToSave}
                storageNotice={storageNotice}
                onToggleConsent={handleToggleConsent}
                onAddReport={handleAddReport}
                onClearSaved={handleClearSaved}
              />
            )}

            {activeTab === 'offline' && <OfflineSummaryPanel summaryText={summaryText} />}

            {activeTab === 'sources' && (
              <SourcesAndChannelsPanel
                sources={sources}
                evaluatedFeeds={analysis.feedHealth.evaluatedFeeds}
                referenceIso={referenceIso}
              />
            )}
          </AsyncStateContainer>
        </div>
      </div>
    </main>
  );
}
