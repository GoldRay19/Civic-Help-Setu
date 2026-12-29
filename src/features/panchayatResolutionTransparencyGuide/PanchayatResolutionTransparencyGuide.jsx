/**
 * @file PanchayatResolutionTransparencyGuide.jsx
 * @description Accessible, responsive guided workspace for Issue #7495:
 * Panchayat Resolution and Local Development Work Transparency Portal Guide.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import {
  CATALOG_METADATA,
  ILLUSTRATIVE_COMMUNITY_REPORTS,
  ILLUSTRATIVE_OFFICIAL_RECORDS,
} from './catalog.js';
import { DEFAULT_REFERENCE_DATE } from './schema.js';
import { resolveAuthorityAndWorkflow } from './engine.js';
import {
  clearTransparencyState,
  loadTransparencyState,
  saveTransparencyState,
} from './storage.js';
import { SUPPORTED_LANGUAGES, UI_COPY } from './translations.js';
import {
  AuthorityWorkflowPanel,
  EscalationAndGlossaryPanel,
  RecordsChecklistPanel,
  SourcesDirectoryPanel,
  TrackedWorksAndReportsPanel,
} from './TransparencyPanels.jsx';
import './workspace.css';

const TAB_KEYS = ['workflow', 'checklist', 'sources', 'tracker', 'escalation'];

export default function PanchayatResolutionTransparencyGuide({
  initialTab = 'workflow',
  initialLanguage = 'en',
  initialLoadState = 'ready',
  simulateOffline = false,
  simulateLoadError = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const safeInitialTab = TAB_KEYS.includes(initialTab) ? initialTab : 'workflow';
  const [activeTab, setActiveTab] = useState(safeInitialTab);
  const [language, setLanguage] = useState(initialLanguage === 'hi' ? 'hi' : 'en');
  const [compactPrint, setCompactPrint] = useState(false);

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

  const [stateCode, setStateCode] = useState('MH');
  const [localTier, setLocalTier] = useState('gram_panchayat');
  const [workCategoryId, setWorkCategoryId] = useState('roads_drainage');
  const [scheduleArea, setScheduleArea] = useState('general_part_ix');
  const [resolutionType, setResolutionType] = useState('gpdp_priority');

  const [persisted, setPersisted] = useState(() => loadTransparencyState());
  const [storageMode, setStorageMode] = useState(() =>
    typeof window !== 'undefined' && window.localStorage ? 'localStorage' : 'memory',
  );
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  const tabRefs = useRef({});
  const isOffline = simulateOffline || browserOffline;
  const copy = UI_COPY[language] || UI_COPY.en;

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

  const workflowPlan = useMemo(
    () =>
      resolveAuthorityAndWorkflow({
        stateCode,
        localTier,
        workCategoryId,
        scheduleArea,
        resolutionType,
        referenceDate,
      }),
    [stateCode, localTier, workCategoryId, scheduleArea, resolutionType, referenceDate],
  );

  const persistNext = (nextState, announcement = '') => {
    const result = saveTransparencyState(nextState);
    setPersisted(result.state);
    setStorageMode(result.mode);
    if (announcement) setLiveAnnouncement(announcement);
  };

  const handleToggleDoc = (docId) => {
    const next = new Set(persisted.checkedDocs);
    if (next.has(docId)) next.delete(docId);
    else next.add(docId);
    persistNext(
      { ...persisted, checkedDocs: Array.from(next) },
      'Document inspection checklist updated locally.',
    );
  };

  const handleClearCheckedDocs = () => {
    persistNext({ ...persisted, checkedDocs: [] }, 'Checklist cleared.');
  };

  const handleWorkflowConfigChange = (nextConfig) => {
    persistNext(
      { ...persisted, workflowConfig: nextConfig },
      'Workflow display preferences updated.',
    );
  };

  const handleAddOfficialEntry = (entry) => {
    persistNext(
      { ...persisted, officialRefEntries: [entry, ...persisted.officialRefEntries] },
      `Logged official reference ${entry.maskedWorkRef} locally (unconfirmed).`,
    );
  };

  const handleUpdateOfficialStatus = (entryId, nextStatusId) => {
    const nextEntries = persisted.officialRefEntries.map((item) =>
      item.id === entryId ? { ...item, statusId: nextStatusId } : item,
    );
    persistNext(
      { ...persisted, officialRefEntries: nextEntries },
      'Updated local status for official reference.',
    );
  };

  const handleDeleteOfficialEntry = (entryId) => {
    persistNext(
      {
        ...persisted,
        officialRefEntries: persisted.officialRefEntries.filter((item) => item.id !== entryId),
      },
      'Removed official reference log.',
    );
  };

  const handleAddCommunityReport = (report) => {
    persistNext(
      { ...persisted, communityReports: [report, ...persisted.communityReports] },
      `Saved unverified community observation ${report.reportRef} separately.`,
    );
  };

  const handleDeleteCommunityReport = (reportId) => {
    persistNext(
      {
        ...persisted,
        communityReports: persisted.communityReports.filter((item) => item.id !== reportId),
      },
      'Removed unverified community observation.',
    );
  };

  const handleLoadSamples = () => {
    const existingOffIds = new Set(persisted.officialRefEntries.map((e) => e.id));
    const existingComIds = new Set(persisted.communityReports.map((r) => r.id));
    persistNext(
      {
        ...persisted,
        officialRefEntries: [
          ...ILLUSTRATIVE_OFFICIAL_RECORDS.filter((s) => !existingOffIds.has(s.id)),
          ...persisted.officialRefEntries,
        ],
        communityReports: [
          ...ILLUSTRATIVE_COMMUNITY_REPORTS.filter((s) => !existingComIds.has(s.id)),
          ...persisted.communityReports,
        ],
      },
      'Loaded clearly labeled illustrative samples into separated streams.',
    );
  };

  const handleClearAll = () => {
    const cleared = clearTransparencyState();
    setPersisted(cleared);
    setLiveAnnouncement('Cleared all locally stored transparency data.');
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      const nextKey = TAB_KEYS[nextIndex];
      setActiveTab(nextKey);
      tabRefs.current[nextKey]?.focus();
    }
  };

  const handleRetry = () => {
    setRetryCount((prev) => prev + 1);
    setLoadState('ready');
    setLiveAnnouncement('Retried loading Panchayat transparency guide.');
  };

  return (
    <div className={`pr-workspace ${compactPrint ? 'pr-workspace--compact' : ''}`}>
      <a href="#pr-main-content" className="pr-skip-link">
        Skip to workspace content
      </a>

      <div className="pr-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          badgeText={copy.badge}
          badgeType="warning"
          align="left"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Panchayat Transparency Guide' },
          ]}
          title={copy.title}
          subtitle={copy.subtitle}
        >
          <div className="pr-toolbar">
            <div className="pr-lang-switch" role="group" aria-label="Language switch">
              {SUPPORTED_LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  className={`pr-chip ${language === lang.code ? 'pr-chip--active' : ''}`}
                  aria-pressed={language === lang.code}
                  onClick={() => setLanguage(lang.code)}
                >
                  {lang.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              className={`pr-chip ${compactPrint ? 'pr-chip--active' : ''}`}
              aria-pressed={compactPrint}
              onClick={() => setCompactPrint((prev) => !prev)}
            >
              {copy.compactLabel}
            </button>

            <span className="pr-meta-pill">
              Rule version: <code>{CATALOG_METADATA.ruleVersion}</code>
            </span>
          </div>
        </StandardPageHeader>

        <div className="pr-visually-hidden" role="status" aria-live="polite">
          {liveAnnouncement}
        </div>

        <div className="pr-notice-grid">
          <div className="pr-alert pr-alert--info" role="note">
            <strong>{copy.disclaimerTitle}</strong>
            <p>{copy.disclaimerBody}</p>
          </div>
          <div className="pr-alert pr-alert--danger" role="note">
            <strong>{copy.safetyTitle}</strong>
            <p>{copy.safetyBody}</p>
          </div>
        </div>

        {isOffline && (
          <div className="pr-alert pr-alert--warning" role="status">
            <strong>{copy.offlineTitle}</strong>
            <p>{copy.offlineBody}</p>
          </div>
        )}

        <main id="pr-main-content">
          {effectiveLoadState === 'loading' ? (
            <LoadingState title={copy.loadingTitle} message={copy.loadingMessage} />
          ) : effectiveLoadState === 'error' ? (
            <ErrorState
              title={copy.errorTitle}
              message={copy.errorMessage}
              errorCode="PR-CAT-LOAD"
              retryCount={retryCount}
              onRetry={handleRetry}
            />
          ) : (
            <>
              <div className="pr-tablist" role="tablist" aria-label="Panchayat transparency sections">
                {TAB_KEYS.map((key, index) => {
                  const selected = activeTab === key;
                  return (
                    <button
                      key={key}
                      ref={(el) => {
                        tabRefs.current[key] = el;
                      }}
                      id={`pr-tab-${key}`}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      aria-controls={`pr-panel-${key}`}
                      tabIndex={selected ? 0 : -1}
                      className={`pr-tab ${selected ? 'pr-tab--active' : ''}`}
                      onClick={() => setActiveTab(key)}
                      onKeyDown={(e) => handleTabKeyDown(e, index)}
                    >
                      {copy.tabs[key]}
                    </button>
                  );
                })}
              </div>

              <div
                id={`pr-panel-${activeTab}`}
                role="tabpanel"
                aria-labelledby={`pr-tab-${activeTab}`}
                className="pr-tabpanel"
              >
                {activeTab === 'workflow' && (
                  <AuthorityWorkflowPanel
                    stateCode={stateCode}
                    onStateChange={setStateCode}
                    localTier={localTier}
                    onLocalTierChange={setLocalTier}
                    workCategoryId={workCategoryId}
                    onWorkCategoryChange={setWorkCategoryId}
                    scheduleArea={scheduleArea}
                    onScheduleAreaChange={setScheduleArea}
                    resolutionType={resolutionType}
                    onResolutionTypeChange={setResolutionType}
                    workflowConfig={persisted.workflowConfig}
                    onWorkflowConfigChange={handleWorkflowConfigChange}
                    workflowPlan={workflowPlan}
                  />
                )}

                {activeTab === 'checklist' && (
                  <RecordsChecklistPanel
                    workflowPlan={workflowPlan}
                    checkedDocs={persisted.checkedDocs}
                    onToggleDoc={handleToggleDoc}
                    onClearCheckedDocs={handleClearCheckedDocs}
                    officialRefEntries={persisted.officialRefEntries}
                    communityReports={persisted.communityReports}
                  />
                )}

                {activeTab === 'sources' && (
                  <SourcesDirectoryPanel
                    referenceDate={referenceDate}
                    workflowConfig={persisted.workflowConfig}
                  />
                )}

                {activeTab === 'tracker' && (
                  <TrackedWorksAndReportsPanel
                    copy={copy}
                    defaultStateCode={stateCode}
                    defaultLocalTier={localTier}
                    defaultWorkCategoryId={workCategoryId}
                    defaultResolutionType={resolutionType}
                    workflowPlan={workflowPlan}
                    officialRefEntries={persisted.officialRefEntries}
                    communityReports={persisted.communityReports}
                    checkedDocs={persisted.checkedDocs}
                    referenceDate={referenceDate}
                    storageMode={storageMode}
                    onAddOfficialEntry={handleAddOfficialEntry}
                    onUpdateOfficialStatus={handleUpdateOfficialStatus}
                    onDeleteOfficialEntry={handleDeleteOfficialEntry}
                    onAddCommunityReport={handleAddCommunityReport}
                    onDeleteCommunityReport={handleDeleteCommunityReport}
                    onLoadSamples={handleLoadSamples}
                    onClearAll={handleClearAll}
                  />
                )}

                {activeTab === 'escalation' && (
                  <EscalationAndGlossaryPanel workflowPlan={workflowPlan} />
                )}
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
