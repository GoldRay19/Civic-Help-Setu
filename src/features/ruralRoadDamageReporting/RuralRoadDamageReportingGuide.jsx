/**
 * @file RuralRoadDamageReportingGuide.jsx
 * @description Main accessible, mobile-responsive workspace for Issue #7863:
 * Rural Road Damage Reporting and Maintenance Follow-Up Guide.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import {
  CATALOG_METADATA,
  RELATED_INTERNAL_GUIDES,
  SYNTHETIC_SAMPLE_REPORTS,
} from './catalog.js';
import { DEFAULT_REFERENCE_DATE } from './schema.js';
import { resolveEngineeringAuthority } from './engine.js';
import {
  clearWorkspaceState,
  loadWorkspaceState,
  saveWorkspaceState,
} from './storage.js';
import {
  AuthorityAndStepsPanel,
  EvidenceGuidancePanel,
  OfficialSourcesPanel,
  PrepareAndFollowUpPanel,
} from './WorkflowPanels.jsx';
import './workspace.css';

const TABS = [
  { key: 'authority', label: 'Authority & Steps' },
  { key: 'evidence', label: 'Location & Photo Evidence' },
  { key: 'tracker', label: 'Draft, Duplicates & Follow-Up' },
  { key: 'sources', label: 'Official Sources' },
];

export default function RuralRoadDamageReportingGuide({
  initialTab = 'authority',
  initialLoadState = 'ready',
  simulateOffline = false,
  simulateLoadError = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const safeInitialTab = TABS.some((tab) => tab.key === initialTab) ? initialTab : 'authority';
  const [activeTab, setActiveTab] = useState(safeInitialTab);
  const [loadState, setLoadState] = useState(initialLoadState);
  const [retryCount, setRetryCount] = useState(0);
  const effectiveLoadState = simulateLoadError && retryCount === 0 ? 'error' : loadState;

  const [browserOffline, setBrowserOffline] = useState(() => {
    if (simulateOffline) return true;
    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
      return !navigator.onLine;
    }
    return false;
  });

  const [selections, setSelections] = useState({
    stateCode: 'MH',
    roadCategoryId: 'pmgsy_road',
    localBodyTierId: 'block_panchayat',
    damageTypeId: 'potholes_surface_loss',
    maintenanceStatusId: 'unknown_dlp',
    urgencyId: 'routine',
  });

  const [storageBundle, setStorageBundle] = useState(() => loadWorkspaceState());
  const [liveMessage, setLiveMessage] = useState('');
  const tabRefs = useRef({});
  const isOffline = simulateOffline || browserOffline;

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => setBrowserOffline(false);
    const handleOffline = () => setBrowserOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const plan = useMemo(
    () => resolveEngineeringAuthority(selections, referenceDate),
    [selections, referenceDate],
  );

  const persist = (nextState, announcement = '') => {
    const saved = saveWorkspaceState(nextState);
    setStorageBundle({ ...saved, recovered: false });
    if (announcement) setLiveMessage(announcement);
  };

  const handleFieldChange = (field, value) => {
    setSelections((prev) => ({ ...prev, [field]: value }));
    setLiveMessage('Authority routing updated.');
  };

  const handleToggleCheck = (itemId) => {
    const current = new Set(storageBundle.state.checkedIds);
    if (current.has(itemId)) current.delete(itemId);
    else current.add(itemId);
    persist(
      { ...storageBundle.state, checkedIds: Array.from(current) },
      'Evidence checklist updated.',
    );
  };

  const handleClearChecks = () => {
    persist({ ...storageBundle.state, checkedIds: [] }, 'Checklist ticks cleared.');
  };

  const handleSaveReport = (record) => {
    persist(
      { ...storageBundle.state, reports: [record, ...storageBundle.state.reports] },
      'Local complaint draft saved.',
    );
  };

  const handleAttachFollowUp = (reportId, updateEntry) => {
    const nextReports = storageBundle.state.reports.map((report) => {
      if (report.id !== reportId) return report;
      return {
        ...report,
        statusId: updateEntry.statusId,
        updates: [updateEntry, ...report.updates],
      };
    });
    persist({ ...storageBundle.state, reports: nextReports }, 'Follow-up update attached.');
  };

  const handleUpdateStatus = (reportId, updateEntry) => {
    const nextReports = storageBundle.state.reports.map((report) => {
      if (report.id !== reportId) return report;
      return {
        ...report,
        statusId: updateEntry.statusId,
        updates: [updateEntry, ...report.updates],
      };
    });
    persist({ ...storageBundle.state, reports: nextReports }, 'Self-recorded status updated.');
  };

  const handleDeleteReport = (reportId) => {
    persist(
      {
        ...storageBundle.state,
        reports: storageBundle.state.reports.filter((report) => report.id !== reportId),
      },
      'Local report removed.',
    );
  };

  const handleLoadSample = () => {
    persist(
      { ...storageBundle.state, reports: [...SYNTHETIC_SAMPLE_REPORTS] },
      'Synthetic example loaded locally.',
    );
  };

  const handleClearAll = () => {
    const cleared = clearWorkspaceState();
    setStorageBundle({ ...cleared, recovered: false });
    setLiveMessage('All local data cleared from this browser.');
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      const nextKey = TABS[nextIndex].key;
      setActiveTab(nextKey);
      tabRefs.current[nextKey]?.focus();
    }
  };

  const handleRetry = () => {
    setRetryCount((count) => count + 1);
    setLoadState('ready');
    setLiveMessage('Guide reloaded.');
  };

  return (
    <div className="rrdr-workspace">
      <a href="#rrdr-main-content" className="rrdr-skip-link">
        Skip to main content
      </a>

      <div className="rrdr-sr-only" aria-live="polite" aria-atomic="true">
        {liveMessage}
      </div>

      <StandardPageHeader
        eyebrow="Rural Infrastructure Reporting Guide"
        badgeText="Local preparation only"
        badgeType="warning"
        align="left"
        title="Rural Road Damage Reporting & Maintenance Follow-Up"
        subtitle="Prepare a clear rural road damage report, identify the right local engineering authority, check for duplicate entries, and track follow-up reminders with official sources and clear status limits."
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Rural Road Damage Reporting' },
        ]}
      />

      <div className="rrdr-toolbar rrdr-no-print">
        <span className="rrdr-small rrdr-muted">
          Storage:{' '}
          {storageBundle.mode === 'localStorage'
            ? 'Saved on this device only (localStorage)'
            : 'Session memory only (browser storage unavailable)'}
        </span>
        <div className="rrdr-toolbar-actions">
          <button
            type="button"
            className="rrdr-btn rrdr-btn-sm"
            onClick={() => window.print()}
          >
            Print guide
          </button>
          <button
            type="button"
            className="rrdr-btn rrdr-btn-sm rrdr-btn-danger"
            onClick={handleClearAll}
          >
            Clear all local data
          </button>
        </div>
      </div>

      <div className="rrdr-callout rrdr-callout-warning" role="note">
        <strong>Not a government portal or filing service:</strong>
        <p>{CATALOG_METADATA.scopeNotice}</p>
      </div>

      {storageBundle.recovered && (
        <div className="rrdr-callout rrdr-callout-warning" role="status">
          <strong>Saved data could not be read:</strong>
          <p>
            Previous browser data appeared corrupted or blocked, so this guide started cleanly in
            memory without losing your ability to prepare a new draft.
          </p>
        </div>
      )}

      {isOffline && (
        <div className="rrdr-callout rrdr-callout-warning" role="status">
          <strong>Offline mode detected:</strong>
          <p>
            You can still prepare checklists and local drafts offline. External government links
            cannot be opened or re-verified until you reconnect.
          </p>
        </div>
      )}

      <main id="rrdr-main-content">
        {effectiveLoadState === 'loading' && (
          <LoadingState
            title="Loading rural road reporting guide"
            message="Preparing local authority routing and official source metadata…"
          />
        )}

        {effectiveLoadState === 'error' && (
          <ErrorState
            title="Could not load guide state"
            message="Temporary issue loading workspace preferences. Retry to continue with local preparation tools."
            errorCode="RRDR-LOAD"
            onRetry={handleRetry}
            retryLabel="Retry loading guide"
            retryCount={retryCount}
          />
        )}

        {effectiveLoadState === 'ready' && (
          <>
            <div
              className="rrdr-tablist rrdr-no-print"
              role="tablist"
              aria-label="Rural road damage reporting sections"
            >
              {TABS.map((tab, index) => (
                <button
                  key={tab.key}
                  ref={(el) => {
                    tabRefs.current[tab.key] = el;
                  }}
                  id={`rrdr-tab-${tab.key}`}
                  type="button"
                  role="tab"
                  className="rrdr-tab"
                  aria-selected={activeTab === tab.key}
                  aria-controls={`rrdr-panel-${tab.key}`}
                  tabIndex={activeTab === tab.key ? 0 : -1}
                  onClick={() => setActiveTab(tab.key)}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div
              id={`rrdr-panel-${activeTab}`}
              role="tabpanel"
              aria-labelledby={`rrdr-tab-${activeTab}`}
            >
              {activeTab === 'authority' && (
                <AuthorityAndStepsPanel
                  selections={selections}
                  onChangeField={handleFieldChange}
                  plan={plan}
                  isOffline={isOffline}
                />
              )}

              {activeTab === 'evidence' && (
                <EvidenceGuidancePanel
                  checkedIds={storageBundle.state.checkedIds}
                  onToggleCheck={handleToggleCheck}
                  onClearChecks={handleClearChecks}
                />
              )}

              {activeTab === 'tracker' && (
                <PrepareAndFollowUpPanel
                  selections={selections}
                  plan={plan}
                  reports={storageBundle.state.reports}
                  referenceDate={referenceDate}
                  onSaveReport={handleSaveReport}
                  onAttachFollowUp={handleAttachFollowUp}
                  onUpdateStatus={handleUpdateStatus}
                  onDeleteReport={handleDeleteReport}
                  onLoadSample={handleLoadSample}
                  onAnnounce={setLiveMessage}
                />
              )}

              {activeTab === 'sources' && (
                <OfficialSourcesPanel referenceDate={referenceDate} isOffline={isOffline} />
              )}
            </div>
          </>
        )}
      </main>

      <aside className="rrdr-card rrdr-no-print" aria-labelledby="rrdr-related-heading">
        <h2 id="rrdr-related-heading">Related Civic Help Setu guides</h2>
        <ul className="rrdr-related-list">
          {RELATED_INTERNAL_GUIDES.map((guide) => (
            <li key={guide.path}>
              <Link to={guide.path}>{guide.title}</Link>
              <span className="rrdr-muted"> — {guide.note}</span>
            </li>
          ))}
        </ul>
      </aside>

      <footer className="rrdr-footer">
        <p>
          Rule version: {CATALOG_METADATA.ruleVersion} · Schema v{CATALOG_METADATA.schemaVersion} ·
          Last verified snapshot: {referenceDate} · Geography: All India (central guidance; state
          portals unbundled)
        </p>
        <p>{CATALOG_METADATA.privacyNotice}</p>
      </footer>
    </div>
  );
}
