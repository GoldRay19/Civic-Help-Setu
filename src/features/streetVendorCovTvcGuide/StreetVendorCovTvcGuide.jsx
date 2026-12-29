/**
 * @file StreetVendorCovTvcGuide.jsx
 * @description Main responsive, WCAG-accessible workspace for Issue #7297:
 * Street Vendor Certificate of Vending (CoV) and Town Vending Committee (TVC) Guide.
 *
 * Reuses StandardPageHeader and AsyncStatePanel (LoadingState, ErrorState, EmptyState).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import AdminMaintenancePanel from './AdminMaintenancePanel.jsx';
import {
  EvidenceAndTrackerPanel,
  GrievanceDraftPanel,
  SourcesAndGlossaryPanel,
  UlbContactsPanel,
  WorkflowRouterPanel,
  ZonesAndSchemePanel,
} from './CitizenPanels.jsx';
import { BASELINE_SOURCES } from './catalog.js';
import {
  getUlbsForState,
  mergeSourcesWithAdminOverrides,
  resolveVendorWorkflow,
} from './engine.js';
import { DEFAULT_REFERENCE_DATE } from './schema.js';
import { loadGuideState, saveGuideState } from './storage.js';
import { SUPPORTED_LANGUAGES, UI_COPY } from './translations.js';
import './workspace.css';

const TAB_KEYS = ['workflow', 'zones', 'contacts', 'checklist', 'grievance', 'sources'];

export default function StreetVendorCovTvcGuide({
  initialTab = 'workflow',
  initialMode = 'citizen',
  initialLanguage = 'en',
  initialLoadState = 'ready',
  simulateOffline = false,
  simulateLoadError = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const [mode, setMode] = useState(initialMode === 'admin' ? 'admin' : 'citizen');
  const [activeTab, setActiveTab] = useState(TAB_KEYS.includes(initialTab) ? initialTab : 'workflow');
  const [language, setLanguage] = useState(initialLanguage === 'hi' ? 'hi' : 'en');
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

  const [stateCode, setStateCode] = useState('DL');
  const [ulbId, setUlbId] = useState('dl-mcd');
  const [workflowStage, setWorkflowStage] = useState('survey_status');
  const [vendorCategory, setVendorCategory] = useState('unsure');
  const [surveyState, setSurveyState] = useState('unknown');
  const [noticeIssue, setNoticeIssue] = useState('none');

  const [persisted, setPersisted] = useState(() => loadGuideState());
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

  const mergedSources = useMemo(
    () => mergeSourcesWithAdminOverrides(BASELINE_SOURCES, persisted.adminOverrides),
    [persisted.adminOverrides],
  );

  const ulbOptions = useMemo(() => getUlbsForState(stateCode), [stateCode]);

  const routing = useMemo(
    () =>
      resolveVendorWorkflow({
        stateCode,
        ulbId,
        workflowStage,
        vendorCategory,
        surveyState,
        noticeIssue,
        referenceDate,
        sources: mergedSources,
      }),
    [
      stateCode,
      ulbId,
      workflowStage,
      vendorCategory,
      surveyState,
      noticeIssue,
      referenceDate,
      mergedSources,
    ],
  );

  const updatePersisted = (nextState, announcement = '') => {
    const saved = saveGuideState(nextState);
    setPersisted(saved.state);
    if (announcement) setLiveAnnouncement(announcement);
  };

  const handleStateChange = (nextStateCode) => {
    setStateCode(nextStateCode);
    const nextUlbs = getUlbsForState(nextStateCode);
    setUlbId(nextUlbs[0]?.id || 'generic-ulb');
    setLiveAnnouncement(`Selected state ${nextStateCode}.`);
  };

  const handleToggleEvidence = (evidenceId) => {
    const exists = persisted.checkedEvidence.includes(evidenceId);
    const nextChecked = exists
      ? persisted.checkedEvidence.filter((id) => id !== evidenceId)
      : [...persisted.checkedEvidence, evidenceId];
    updatePersisted(
      { ...persisted, checkedEvidence: nextChecked },
      exists ? 'Checklist item unchecked.' : 'Checklist item checked.',
    );
  };

  const handleAddFollowUp = (entry) => {
    updatePersisted(
      { ...persisted, followUps: [entry, ...persisted.followUps] },
      'Follow-up entry saved locally.',
    );
  };

  const handleDeleteFollowUp = (entryId) => {
    updatePersisted(
      { ...persisted, followUps: persisted.followUps.filter((item) => item.id !== entryId) },
      'Follow-up entry removed.',
    );
  };

  const handleSaveAdminOverrides = (nextOverrides) => {
    updatePersisted(
      { ...persisted, adminOverrides: nextOverrides },
      'Local admin staging overrides saved.',
    );
  };

  const handleResetAdminOverrides = () => {
    updatePersisted(
      { ...persisted, adminOverrides: [] },
      'Reset source catalog to repository baseline.',
    );
  };

  const handleTabKeyDown = (event, currentIndex) => {
    let nextIndex = -1;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;

    if (nextIndex >= 0) {
      event.preventDefault();
      const nextKey = TAB_KEYS[nextIndex];
      setActiveTab(nextKey);
      tabRefs.current[nextKey]?.focus();
    }
  };

  return (
    <div className="sv-guide">
      <a className="sv-skip-link" href="#sv-main-content">Skip to main guide content</a>
      <div className="sv-sr-only" aria-live="polite">{liveAnnouncement}</div>

      <StandardPageHeader
        eyebrow={copy.eyebrow}
        title={copy.title}
        subtitle={copy.subtitle}
        badgeText="No Live Government Sync"
        badgeType="warning"
        align="left"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Street Vendor CoV & TVC Guide' },
        ]}
      />

      <div className="sv-banner sv-banner--safeguard" role="note" aria-label="Independent platform disclaimer">
        <h2>{copy.safeguardBannerTitle}</h2>
        <p>{copy.safeguardBannerBody}</p>
      </div>

      {isOffline && (
        <div className="sv-banner sv-banner--offline" role="status">
          <p>{copy.offlineBanner}</p>
        </div>
      )}

      <div className="sv-toolbar sv-no-print">
        <div className="sv-toolbar-group" role="group" aria-label="Workspace mode">
          <button
            type="button"
            className={`sv-btn${mode === 'citizen' ? ' sv-btn--active' : ''}`}
            aria-pressed={mode === 'citizen'}
            onClick={() => {
              setMode('citizen');
              setLiveAnnouncement('Switched to Citizen Guide mode.');
            }}
          >
            {copy.modeCitizen}
          </button>
          <button
            type="button"
            className={`sv-btn${mode === 'admin' ? ' sv-btn--active' : ''}`}
            aria-pressed={mode === 'admin'}
            onClick={() => {
              setMode('admin');
              setLiveAnnouncement('Switched to Admin Maintenance local preview mode.');
            }}
          >
            {copy.modeAdmin}
          </button>
        </div>

        <div className="sv-toolbar-group">
          <label className="sv-sr-only" htmlFor="sv-lang-select">Language</label>
          <select
            id="sv-lang-select"
            className="sv-select"
            style={{ width: 'auto' }}
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
          >
            {SUPPORTED_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code}>{lang.label}</option>
            ))}
          </select>
          <button
            type="button"
            className="sv-btn"
            onClick={() => {
              if (typeof window !== 'undefined' && typeof window.print === 'function') {
                window.print();
              }
            }}
          >
            {copy.printBtn}
          </button>
        </div>
      </div>

      <main id="sv-main-content">
        {effectiveLoadState === 'loading' ? (
          <LoadingState title={copy.loadingTitle} message={copy.loadingMessage} />
        ) : effectiveLoadState === 'error' ? (
          <ErrorState
            title={copy.errorTitle}
            message="Reference catalog failed to initialize in this preview. Retry to restore offline guidance."
            retryCount={retryCount}
            maxRetries={3}
            onRetry={() => {
              setRetryCount((n) => n + 1);
              setLoadState('ready');
              setLiveAnnouncement('Guide data reloaded.');
            }}
          />
        ) : mode === 'admin' ? (
          <AdminMaintenancePanel
            sources={mergedSources}
            adminOverrides={persisted.adminOverrides}
            referenceDate={referenceDate}
            bannerTitle={copy.adminBannerTitle}
            bannerBody={copy.adminBannerBody}
            onSaveOverrides={handleSaveAdminOverrides}
            onResetOverrides={handleResetAdminOverrides}
          />
        ) : (
          <>
            <div className="sv-tablist" role="tablist" aria-label="Street vendor guide sections">
              {TAB_KEYS.map((key, index) => {
                const selected = activeTab === key;
                return (
                  <button
                    key={key}
                    ref={(el) => {
                      tabRefs.current[key] = el;
                    }}
                    id={`sv-tab-${key}`}
                    type="button"
                    role="tab"
                    className="sv-tab"
                    aria-selected={selected}
                    aria-controls={`sv-panel-${key}`}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => setActiveTab(key)}
                    onKeyDown={(e) => handleTabKeyDown(e, index)}
                  >
                    {copy.tabs[key]}
                  </button>
                );
              })}
            </div>

            <div
              id={`sv-panel-${activeTab}`}
              role="tabpanel"
              aria-labelledby={`sv-tab-${activeTab}`}
            >
              {activeTab === 'workflow' && (
                <WorkflowRouterPanel
                  stateCode={stateCode}
                  ulbId={ulbId}
                  ulbOptions={ulbOptions}
                  workflowStage={workflowStage}
                  vendorCategory={vendorCategory}
                  surveyState={surveyState}
                  noticeIssue={noticeIssue}
                  routing={routing}
                  onStateChange={handleStateChange}
                  onUlbChange={setUlbId}
                  onStageChange={setWorkflowStage}
                  onCategoryChange={setVendorCategory}
                  onSurveyStateChange={setSurveyState}
                  onNoticeIssueChange={setNoticeIssue}
                  noLiveStatusNote={copy.noLiveStatusNote}
                  isOffline={isOffline}
                />
              )}

              {activeTab === 'zones' && <ZonesAndSchemePanel />}

              {activeTab === 'contacts' && (
                <UlbContactsPanel
                  referenceDate={referenceDate}
                  sources={mergedSources}
                  emptySearchTitle={copy.emptySearchTitle}
                  emptySearchMessage={copy.emptySearchMessage}
                  isOffline={isOffline}
                />
              )}

              {activeTab === 'checklist' && (
                <EvidenceAndTrackerPanel
                  routing={routing}
                  checkedEvidence={persisted.checkedEvidence}
                  followUps={persisted.followUps}
                  onToggleEvidence={handleToggleEvidence}
                  onAddFollowUp={handleAddFollowUp}
                  onDeleteFollowUp={handleDeleteFollowUp}
                  emptyTrackerTitle={copy.emptyTrackerTitle}
                  emptyTrackerMessage={copy.emptyTrackerMessage}
                  stateCode={stateCode}
                  workflowStage={workflowStage}
                />
              )}

              {activeTab === 'grievance' && (
                <GrievanceDraftPanel
                  stateCode={stateCode}
                  ulbId={ulbId}
                  surveyState={surveyState}
                  referenceDate={referenceDate}
                  sources={mergedSources}
                />
              )}

              {activeTab === 'sources' && (
                <SourcesAndGlossaryPanel
                  sources={mergedSources}
                  referenceDate={referenceDate}
                  isOffline={isOffline}
                />
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
