/**
 * @file EmergencyPublicLightingTracker.jsx
 * @description Main responsive, keyboard-accessible, low-bandwidth workspace for
 * Issue #8122: Emergency Public Lighting Failure & Evacuation Access Complaint Tracker.
 *
 * Reuses Civic Help Setu shared UI patterns:
 *  - StandardPageHeader (src/components/common/StandardPageHeader.jsx)
 *  - LoadingState, EmptyState, ErrorState (src/components/common/AsyncStatePanel.jsx)
 *
 * Supports explicit loading, empty, stale-data, error, and unavailable-source states.
 */

import { Component, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { AlertTriangle, WifiOff } from 'lucide-react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import { DEMO_REPORTS, OFFICIAL_SOURCES, TRACKER_META } from './sources.js';
import {
  evaluateSourceFreshness,
  evaluateWorkStatusFreshness,
  findCandidateDuplicates,
  getTodayIsoDate,
  groupDuplicateReports,
  resolveRouting,
} from './engine.js';
import { validateReportDraft } from './schema.js';
import {
  clearPersistedState,
  loadPersistedState,
  savePersistedState,
} from './storage.js';
import {
  DuplicatesAndClustersPanel,
  OfficialLink,
  PrivacyAndGuidePanel,
  ReportAndRoutePanel,
  SourcesAndCorrectionsPanel,
  StatusFollowUpPanel,
} from './TrackerPanels.jsx';
import './workspace.css';

const TABS = [
  { id: 'report', label: 'Report & Route' },
  { id: 'duplicates', label: 'Duplicates & Clusters' },
  { id: 'status', label: 'Status Follow-Up' },
  { id: 'sources', label: 'Sources & Corrections' },
  { id: 'privacy', label: 'Privacy & Guide' },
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

function createEmptyDraft(referenceDate) {
  return {
    jurisdictionId: 'national_baseline',
    facilityCategoryId: 'evacuation_corridor',
    faultTypeId: 'multi_pole_dark_stretch',
    ownershipId: 'municipal_ulb',
    coarseZone: '',
    landmark: '',
    assetRef: '',
    observedDate: referenceDate,
    officialStatusId: 'local_draft_only',
    lastStatusUpdateDate: referenceDate,
    referenceHint: '',
    statusNote: '',
  };
}

class TrackerErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message ? String(error.message) : 'Unexpected client-side error.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <section className="epl-page" aria-labelledby="epl-err-boundary-title">
          <h1 id="epl-err-boundary-title" className="epl-sr-only">
            Emergency Public Lighting Tracker error
          </h1>
          <ErrorState
            title="Unable to display the lighting complaint tracker"
            errorCode="TRACKER_RENDER_ERROR"
            message={`A rendering error interrupted this view (${this.state.message}). No report data was transmitted to any server.`}
            retryLabel="Reset tracker and retry"
            onRetry={() => {
              clearPersistedState();
              this.setState({ hasError: false, message: '' });
              if (this.props.onReset) this.props.onReset();
            }}
          />
        </section>
      );
    }
    return this.props.children;
  }
}

function TrackerWorkspace({
  referenceDate,
  initialViewState = 'ready',
  initialShowDemo = true,
  forceError = false,
}) {
  if (forceError) {
    throw new Error('Simulated tracker failure state');
  }

  const effectiveDate = referenceDate || getTodayIsoDate();
  const [loaded] = useState(() => loadPersistedState());
  const [viewState, setViewState] = useState(initialViewState);
  const [activeTab, setActiveTab] = useState('report');
  const [consentToStoreLocally, setConsentToStoreLocally] = useState(
    loaded.state.consentToStoreLocally
  );
  const [storageMode, setStorageMode] = useState(loaded.storageMode);
  const [storageNotice, setStorageNotice] = useState(loaded.notice);
  const [userReports, setUserReports] = useState(loaded.state.userReports);
  const [demoOverrides, setDemoOverrides] = useState({});
  const [showDemoData, setShowDemoData] = useState(initialShowDemo);
  const [draft, setDraft] = useState(() => createEmptyDraft(effectiveDate));
  const [formErrors, setFormErrors] = useState({});
  const [submitMessage, setSubmitMessage] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterJurisdiction, setFilterJurisdiction] = useState('all');
  const [onlyStale, setOnlyStale] = useState(false);
  const [correctionSourceId, setCorrectionSourceId] = useState('src-erss-112');
  const tabRefs = useRef([]);

  const isOnline = useSyncExternalStore(
    subscribeOnlineStatus,
    getOnlineSnapshot,
    getServerOnlineSnapshot
  );

  const combinedReports = useMemo(() => {
    const demos = showDemoData
      ? DEMO_REPORTS.map((d) => ({ ...d, ...(demoOverrides[d.id] || {}) }))
      : [];
    return [...userReports, ...demos];
  }, [userReports, showDemoData, demoOverrides]);

  const routing = useMemo(
    () => resolveRouting(draft, effectiveDate),
    [draft, effectiveDate]
  );

  const candidateDuplicates = useMemo(
    () =>
      draft.coarseZone.trim() || draft.assetRef.trim()
        ? findCandidateDuplicates(draft, combinedReports)
        : [],
    [draft, combinedReports]
  );

  const allGroups = useMemo(
    () => groupDuplicateReports(combinedReports, effectiveDate),
    [combinedReports, effectiveDate]
  );

  const filteredGroups = useMemo(() => {
    const term = searchQuery.trim().toLowerCase();
    return allGroups.filter((g) => {
      if (filterJurisdiction !== 'all' && g.jurisdictionId !== filterJurisdiction) return false;
      if (onlyStale && !g.hasStaleStatus) return false;
      if (!term) return true;
      return (
        (g.assetRef || '').toLowerCase().includes(term) ||
        (g.coarseZone || '').toLowerCase().includes(term) ||
        (g.landmarkPreview || '').toLowerCase().includes(term)
      );
    });
  }, [allGroups, filterJurisdiction, onlyStale, searchQuery]);

  const staleSummary = useMemo(() => {
    const staleReportsCount = combinedReports.filter(
      (r) => evaluateWorkStatusFreshness(r, effectiveDate).state === 'stale'
    ).length;
    const staleSourcesCount = OFFICIAL_SOURCES.filter(
      (s) => evaluateSourceFreshness(s, effectiveDate).status === 'stale'
    ).length;
    const unavailableSourcesCount = OFFICIAL_SOURCES.filter(
      (s) => evaluateSourceFreshness(s, effectiveDate).status === 'unavailable'
    ).length;
    return { staleReportsCount, staleSourcesCount, unavailableSourcesCount };
  }, [combinedReports, effectiveDate]);

  const persist = (nextConsent, nextReports) => {
    const res = savePersistedState({
      consentToStoreLocally: nextConsent,
      userReports: nextReports,
    });
    setStorageMode(res.storageMode);
    if (res.notice) setStorageNotice(res.notice);
  };

  const handleFieldChange = (field, value) => {
    setDraft((prev) => {
      const next = { ...prev, [field]: value };
      if (field === 'observedDate' && (!prev.lastStatusUpdateDate || prev.lastStatusUpdateDate < value)) {
        next.lastStatusUpdateDate = value;
      }
      return next;
    });
    setFormErrors((prev) => {
      if (!prev[field]) return prev;
      const copy = { ...prev };
      delete copy[field];
      return copy;
    });
    if (submitMessage) setSubmitMessage('');
  };

  const handleSubmitDraft = () => {
    const result = validateReportDraft(draft, effectiveDate);
    if (!result.valid) {
      setFormErrors(result.errors);
      setSubmitMessage('');
      return;
    }

    const newReport = {
      id: `local-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      dataKind: 'user_local_draft',
      ...result.sanitized,
      officialUpdateUrl: '',
    };
    const nextReports = [newReport, ...userReports];
    setUserReports(nextReports);
    setFormErrors({});
    persist(consentToStoreLocally, nextReports);

    const matches = findCandidateDuplicates(newReport, combinedReports);
    setSubmitMessage(
      matches.length > 0
        ? `Local draft added and grouped with ${matches.length} matching approximate-location record${matches.length === 1 ? '' : 's'}. Not submitted to any government portal.`
        : 'Local draft added to your tracker. Not submitted to any government portal.'
    );
    setDraft((prev) => ({
      ...createEmptyDraft(effectiveDate),
      jurisdictionId: prev.jurisdictionId,
      facilityCategoryId: prev.facilityCategoryId,
    }));
  };

  const handleUpdateReportStatus = (reportId, update) => {
    if (reportId.startsWith('demo-')) {
      setDemoOverrides((prev) => ({
        ...prev,
        [reportId]: { ...(prev[reportId] || {}), ...update },
      }));
      return;
    }
    const nextReports = userReports.map((r) =>
      r.id === reportId ? { ...r, ...update } : r
    );
    setUserReports(nextReports);
    persist(consentToStoreLocally, nextReports);
  };

  const handleDeleteReport = (reportId) => {
    const nextReports = userReports.filter((r) => r.id !== reportId);
    setUserReports(nextReports);
    persist(consentToStoreLocally, nextReports);
  };

  const handleToggleConsent = (checked) => {
    setConsentToStoreLocally(checked);
    persist(checked, userReports);
    if (!checked) {
      setStorageNotice('Opt-out applied — saved browser copy removed. Current session remains memory-only.');
    } else {
      setStorageNotice('');
    }
  };

  const handleClearAllLocalData = () => {
    clearPersistedState();
    setConsentToStoreLocally(false);
    setStorageMode('none');
    setUserReports([]);
    setDemoOverrides({});
    setDraft(createEmptyDraft(effectiveDate));
    setFormErrors({});
    setSubmitMessage('');
    setStorageNotice('All local tracker data cleared.');
  };

  const handleDraftFollowUp = (existingReport) => {
    setDraft({
      jurisdictionId: existingReport.jurisdictionId,
      facilityCategoryId: existingReport.facilityCategoryId,
      faultTypeId: existingReport.faultTypeId,
      ownershipId: existingReport.ownershipId,
      coarseZone: existingReport.coarseZone,
      landmark: existingReport.landmark,
      assetRef: existingReport.assetRef || '',
      observedDate: effectiveDate,
      officialStatusId: 'reopened_repeat_outage',
      lastStatusUpdateDate: effectiveDate,
      referenceHint: '',
      statusNote: 'Follow-up observation for previously reported dark corridor.',
    });
    setActiveTab('report');
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      setActiveTab(TABS[nextIndex].id);
      if (tabRefs.current[nextIndex]) {
        tabRefs.current[nextIndex].focus();
      }
    }
  };

  if (viewState === 'loading') {
    return (
      <div className="epl-page">
        <StandardPageHeader
          align="left"
          eyebrow="Public Safety & Access"
          badgeText="Independent Guide"
          badgeType="accent"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Emergency Public Lighting Tracker' },
          ]}
          title="Emergency Public Lighting Failure & Evacuation Access Tracker"
          subtitle="Loading verified jurisdiction rules and official source metadata."
        />
        <LoadingState
          title="Loading lighting complaint tracker"
          message="Preparing official source metadata and local routing rules (zero external tracking requests)."
        />
        <div className="epl-btn-row epl-mt">
          <button type="button" className="epl-btn epl-btn--secondary" onClick={() => setViewState('ready')}>
            Show workspace now
          </button>
        </div>
      </div>
    );
  }

  if (viewState === 'error') {
    return (
      <div className="epl-page">
        <StandardPageHeader
          align="left"
          eyebrow="Public Safety & Access"
          badgeText="Independent Guide"
          badgeType="warning"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Emergency Public Lighting Tracker' },
          ]}
          title="Emergency Public Lighting Failure & Evacuation Access Tracker"
          subtitle="A simulated or runtime error occurred while initializing this workspace."
        />
        <ErrorState
          title="Unable to load lighting source data"
          errorCode="SOURCE_LOAD_FAILED"
          message="Could not initialize the local lighting tracker snapshot. You can retry offline or visit official emergency portals directly."
          retryLabel="Retry loading tracker"
          onRetry={() => setViewState('ready')}
          fallbackContent={
            <div className="epl-mt">
              <OfficialLink url="https://112.gov.in/" label="ERSS 112 Official Emergency Portal" />
            </div>
          }
        />
      </div>
    );
  }

  return (
    <div className="epl-page">
      <a href="#epl-main-panel" className="epl-skip-link">
        Skip to tracker workspace
      </a>

      <StandardPageHeader
        align="left"
        eyebrow="Public Safety & Evacuation Access"
        badgeText="Not a Government Service"
        badgeType="accent"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Emergency Public Lighting Tracker' },
        ]}
        title="Emergency Public Lighting Failure & Evacuation Access Tracker"
        subtitle="Prepare approximate-location outage reports for dark evacuation routes, transit stops, relief shelters, and emergency facilities. Route to verified local authorities or utilities, group repeated reports locally, and flag stale work statuses without inventing repair deadlines."
      />

      <section className="epl-banners" aria-label="Safety, freshness, and source status notices">
        <div className="epl-banner epl-banner--emergency" role="region" aria-label="Life-safety notice">
          <strong>Life-safety &amp; scope notice:</strong> Keep clear of hanging wires, open feeder
          boxes, leaning poles, or standing water. For immediate danger call <strong>112</strong>{' '}
          (ERSS) or your local DISCOM fault helpline (commonly <strong>1912</strong> — confirm in
          your state). This tool does <strong>not</strong> dispatch crews or submit tickets to
          government servers.
          <div className="epl-banner-links">
            <OfficialLink url="https://112.gov.in/" label="112.gov.in" />
            <OfficialLink url="https://sachet.ndma.gov.in/" label="Sachet CAP Alerts" />
            <OfficialLink url="https://ndma.gov.in/" label="NDMA Guidelines" />
          </div>
        </div>

        {!isOnline && (
          <div className="epl-banner epl-banner--offline" role="status" aria-live="polite">
            <WifiOff size={18} aria-hidden="true" />
            <span>
              <strong>Offline mode:</strong> Core routing, approximate-location checks, and local
              duplicate grouping continue to work without internet. Official external links require
              connectivity.
            </span>
          </div>
        )}

        {(staleSummary.staleReportsCount > 0 || staleSummary.staleSourcesCount > 0) && (
          <div className="epl-banner epl-banner--stale" role="status" aria-live="polite">
            <AlertTriangle size={18} aria-hidden="true" />
            <span>
              <strong>Stale-data review notice:</strong>{' '}
              {staleSummary.staleReportsCount} tracked report
              {staleSummary.staleReportsCount === 1 ? '' : 's'} and{' '}
              {staleSummary.staleSourcesCount} catalog source
              {staleSummary.staleSourcesCount === 1 ? '' : 's'} need follow-up or re-verification
              (as of {effectiveDate}). Stale flags are review reminders only — <strong>not</strong>{' '}
              published government repair deadlines.
            </span>
          </div>
        )}

        {staleSummary.unavailableSourcesCount > 0 && (
          <div className="epl-banner epl-banner--unavailable" role="status" aria-live="polite">
            <strong>Unavailable live sources:</strong> Live municipal pole registries, shelter
            backup-lighting telemetry, and technician ETAs are <strong>not connected</strong> here
            ({staleSummary.unavailableSourcesCount} source record marked unavailable). Verify live
            status directly on the official authority portal or{' '}
            <OfficialLink
              url="https://www.india.gov.in/official-website-states-and-union-territories"
              label="india.gov.in directory"
            />
            .
          </div>
        )}
      </section>

      <nav aria-label="Tracker sections" className="epl-tabs-wrap">
        <div role="tablist" aria-label="Emergency lighting tracker views" className="epl-tablist">
          {TABS.map((tab, idx) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                type="button"
                role="tab"
                id={`epl-tab-${tab.id}`}
                aria-selected={isSelected}
                aria-controls={`epl-panel-${tab.id}`}
                tabIndex={isSelected ? 0 : -1}
                className={`epl-tab${isSelected ? ' epl-tab--active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </nav>

      <main
        id="epl-main-panel"
        role="tabpanel"
        aria-labelledby={`epl-tab-${activeTab}`}
        className="epl-panel"
      >
        {activeTab === 'report' && (
          <ReportAndRoutePanel
            draft={draft}
            errors={formErrors}
            routing={routing}
            candidateDuplicates={candidateDuplicates}
            submitMessage={submitMessage}
            referenceDate={effectiveDate}
            onFieldChange={handleFieldChange}
            onSubmitDraft={handleSubmitDraft}
            onResetDraft={() => {
              setDraft(createEmptyDraft(effectiveDate));
              setFormErrors({});
              setSubmitMessage('');
            }}
            onOpenDuplicates={() => setActiveTab('duplicates')}
            onReportSourceIssue={(srcId) => {
              setCorrectionSourceId(srcId);
              setActiveTab('sources');
            }}
          />
        )}

        {activeTab === 'duplicates' && (
          <DuplicatesAndClustersPanel
            groups={filteredGroups}
            showDemoData={showDemoData}
            onToggleDemoData={setShowDemoData}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            filterJurisdiction={filterJurisdiction}
            onFilterJurisdiction={setFilterJurisdiction}
            onlyStale={onlyStale}
            onToggleOnlyStale={setOnlyStale}
            referenceDate={effectiveDate}
            onDraftFollowUp={handleDraftFollowUp}
            onClearFilters={() => {
              setSearchQuery('');
              setFilterJurisdiction('all');
              setOnlyStale(false);
            }}
            onGoToReport={() => setActiveTab('report')}
          />
        )}

        {activeTab === 'status' && (
          <StatusFollowUpPanel
            reports={combinedReports}
            referenceDate={effectiveDate}
            onUpdateReportStatus={handleUpdateReportStatus}
            onDeleteReport={handleDeleteReport}
          />
        )}

        {activeTab === 'sources' && (
          <SourcesAndCorrectionsPanel
            referenceDate={effectiveDate}
            correctionSourceId={correctionSourceId}
            onSelectCorrectionSource={setCorrectionSourceId}
          />
        )}

        {activeTab === 'privacy' && (
          <PrivacyAndGuidePanel
            consentToStoreLocally={consentToStoreLocally}
            storageMode={storageMode}
            storageNotice={storageNotice}
            userReportCount={userReports.length}
            onToggleConsent={handleToggleConsent}
            onClearAllLocalData={handleClearAllLocalData}
          />
        )}
      </main>

      <footer className="epl-footer">
        <p>
          Catalog v{TRACKER_META.catalogVersion} &middot; Reference date: {effectiveDate} &middot;
          Low-bandwidth, local-only workspace (no map tiles, media uploads, or third-party trackers).
        </p>
      </footer>
    </div>
  );
}

export default function EmergencyPublicLightingTracker(props) {
  const [resetKey, setResetKey] = useState(0);
  return (
    <TrackerErrorBoundary onReset={() => setResetKey((k) => k + 1)}>
      <TrackerWorkspace key={resetKey} {...props} />
    </TrackerErrorBoundary>
  );
}
