/**
 * @file ConsumerProductRecallSafetyNoticeAggregation.jsx
 * @description Accessible, responsive, offline-capable workspace for Consumer
 * Product Recall and Public Safety Notice Aggregation (#7488).
 *
 * Independent informational platform: never makes official legal
 * determinations, issues government safety clearances, or submits complaints.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  AGGREGATED_OFFICIAL_NOTICES,
  FEATURE_META,
} from './catalog.js';
import {
  computeProcessStageStatus,
  filterAndAggregateNotices,
} from './engine.js';
import {
  AuthorityRoutingPanel,
  BatchMatcherPanel,
  ChecklistAndExportPanel,
  ConflictReviewPanel,
  GlossaryPanel,
  NoticesAggregatorPanel,
  SourcesDirectoryPanel,
  UserReportsPanel,
} from './AggregationPanels.jsx';
import { DEFAULT_REFERENCE_DATE, isValidIsoDate } from './schema.js';
import {
  clearWorkspaceState,
  loadWorkspaceState,
  saveWorkspaceState,
} from './storage.js';
import { getCopy, SUPPORTED_LANGUAGES } from './translations.js';
import './workspace.css';

const TAB_KEYS = [
  'notices',
  'matcher',
  'conflicts',
  'routing',
  'reports',
  'checklist',
  'sources',
  'glossary',
];

export default function ConsumerProductRecallSafetyNoticeAggregation({
  initialViewState = 'ready',
  initialTab = 'notices',
}) {
  const initialSaved = useMemo(() => loadWorkspaceState(), []);

  const [lang, setLang] = useState('en');
  const [activeTab, setActiveTab] = useState(
    TAB_KEYS.includes(initialTab) ? initialTab : 'notices'
  );
  const [viewState, setViewState] = useState(initialViewState);
  const [retryCount, setRetryCount] = useState(0);
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine === false : false
  );

  const [stateId, setStateId] = useState(initialSaved.stateId);
  const [categoryId, setCategoryId] = useState(initialSaved.categoryId);
  const [statusFilter, setStatusFilter] = useState('all');
  const [originFilter, setOriginFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [includeSuperseded, setIncludeSuperseded] = useState(initialSaved.includeSuperseded);
  const [includeUnknownJurisdiction, setIncludeUnknownJurisdiction] = useState(
    initialSaved.includeUnknownJurisdiction
  );
  const [isAcuteHazard, setIsAcuteHazard] = useState(initialSaved.isAcuteHazard);
  const [isSellerRefusingRemedy, setIsSellerRefusingRemedy] = useState(
    initialSaved.isSellerRefusingRemedy
  );
  const [compactMode, setCompactMode] = useState(initialSaved.compactMode);
  const [referenceDate, setReferenceDate] = useState(initialSaved.referenceDate);
  const [checkedChecklistIds, setCheckedChecklistIds] = useState(initialSaved.checkedChecklistIds);
  const [userReports, setUserReports] = useState(initialSaved.userReports);
  const [conflictDecisions, setConflictDecisions] = useState(initialSaved.conflictDecisions);
  const [hasRunBatchCheck, setHasRunBatchCheck] = useState(false);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  const tabRefs = useRef([]);
  const copy = getCopy(lang);
  const effectiveRefDate = isValidIsoDate(referenceDate)
    ? referenceDate
    : DEFAULT_REFERENCE_DATE;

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
    saveWorkspaceState({
      stateId,
      categoryId,
      includeSuperseded,
      includeUnknownJurisdiction,
      isAcuteHazard,
      isSellerRefusingRemedy,
      compactMode,
      referenceDate: effectiveRefDate,
      checkedChecklistIds,
      userReports,
      conflictDecisions,
    });
  }, [
    stateId,
    categoryId,
    includeSuperseded,
    includeUnknownJurisdiction,
    isAcuteHazard,
    isSellerRefusingRemedy,
    compactMode,
    effectiveRefDate,
    checkedChecklistIds,
    userReports,
    conflictDecisions,
  ]);

  const aggregated = useMemo(
    () =>
      filterAndAggregateNotices({
        notices: AGGREGATED_OFFICIAL_NOTICES,
        stateId,
        categoryId,
        statusFilter,
        originFilter,
        searchQuery,
        includeSuperseded,
        includeUnknownJurisdiction,
        referenceDate: effectiveRefDate,
      }),
    [
      stateId,
      categoryId,
      statusFilter,
      originFilter,
      searchQuery,
      includeSuperseded,
      includeUnknownJurisdiction,
      effectiveRefDate,
    ]
  );

  const stages = useMemo(
    () =>
      computeProcessStageStatus({
        notices: AGGREGATED_OFFICIAL_NOTICES,
        conflictDecisions,
        userReports,
        checkedChecklistIds,
        hasRunBatchCheck,
        referenceDate: effectiveRefDate,
      }),
    [conflictDecisions, userReports, checkedChecklistIds, hasRunBatchCheck, effectiveRefDate]
  );

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      setActiveTab(TAB_KEYS[nextIndex]);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const handleToggleChecklist = (id) => {
    setCheckedChecklistIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleResetWorkspace = () => {
    const fresh = clearWorkspaceState();
    setStateId(fresh.stateId);
    setCategoryId(fresh.categoryId);
    setStatusFilter('all');
    setOriginFilter('all');
    setSearchQuery('');
    setIncludeSuperseded(fresh.includeSuperseded);
    setIncludeUnknownJurisdiction(fresh.includeUnknownJurisdiction);
    setIsAcuteHazard(fresh.isAcuteHazard);
    setIsSellerRefusingRemedy(fresh.isSellerRefusingRemedy);
    setCompactMode(fresh.compactMode);
    setReferenceDate(fresh.referenceDate);
    setCheckedChecklistIds(fresh.checkedChecklistIds);
    setUserReports(fresh.userReports);
    setConflictDecisions(fresh.conflictDecisions);
    setHasRunBatchCheck(false);
    setLiveAnnouncement('Local workspace reset to default practice records.');
  };

  return (
    <div className={`cpr-shell${compactMode ? ' cpr-compact' : ''}`}>
      <a href="#cpr-main-workspace" className="cpr-skip-link">
        {copy.skipLink}
      </a>

      <div className="cpr-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          badgeText={`Schema ${FEATURE_META.schemaVersion}`}
          badgeType="accent"
          title={copy.title}
          subtitle={copy.subtitle}
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Product Recall Aggregation' },
          ]}
        >
          <div className="cpr-controls-bar">
            <label className="cpr-inline-control">
              <span>{copy.langLabel}</span>
              <select value={lang} onChange={(e) => setLang(e.target.value)}>
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="cpr-inline-control">
              <span>{copy.refDateLabel}</span>
              <input
                type="date"
                value={effectiveRefDate}
                onChange={(e) => setReferenceDate(e.target.value)}
              />
            </label>

            <label className="cpr-checkbox-control">
              <input
                type="checkbox"
                checked={compactMode}
                onChange={(e) => setCompactMode(e.target.checked)}
              />
              <span>{copy.compactModeLabel}</span>
            </label>
          </div>
        </StandardPageHeader>

        <div className="cpr-banner cpr-banner--safeguard" role="note">
          <strong>{copy.disclaimerTitle}</strong>
          <p style={{ margin: '0.3rem 0 0' }}>{copy.disclaimerBody}</p>
        </div>

        {copy.fallbackNote && (
          <div className="cpr-banner cpr-banner--warning" role="note">
            {copy.fallbackNote}
          </div>
        )}

        {isOffline && (
          <div className="cpr-banner cpr-banner--warning" role="status" aria-live="polite">
            {copy.offlineNotice}
          </div>
        )}

        <p className="cpr-sr-only" aria-live="polite">
          {liveAnnouncement}
        </p>

        {viewState === 'loading' ? (
          <LoadingState
            title={copy.states.loadingTitle}
            message={copy.states.loadingMessage}
          />
        ) : viewState === 'error' ? (
          <ErrorState
            title={copy.states.errorTitle}
            message={copy.states.errorMessage}
            errorCode="CPR-LOCAL-STATE"
            retryCount={retryCount}
            onRetry={() => {
              setRetryCount((c) => c + 1);
              setViewState('ready');
            }}
          />
        ) : (
          <main id="cpr-main-workspace">
            <ol className="cpr-stage-strip" aria-label="Multi-stage aggregation workflow">
              {stages.map((stage) => (
                <li
                  key={stage.id}
                  className={`cpr-stage-card cpr-stage-card--${stage.status}`}
                >
                  <strong>{stage.plainTitle}</strong>
                  <span className="cpr-muted">{stage.detail}</span>
                </li>
              ))}
            </ol>

            <div className="cpr-tablist" role="tablist" aria-label="Recall aggregation sections">
              {TAB_KEYS.map((key, index) => (
                <button
                  key={key}
                  ref={(el) => {
                    tabRefs.current[index] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`cpr-tab-${key}`}
                  aria-selected={activeTab === key}
                  aria-controls={`cpr-panel-${key}`}
                  tabIndex={activeTab === key ? 0 : -1}
                  className="cpr-tab"
                  onClick={() => setActiveTab(key)}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                >
                  {copy.tabs[key]}
                </button>
              ))}
            </div>

            <div
              role="tabpanel"
              id={`cpr-panel-${activeTab}`}
              aria-labelledby={`cpr-tab-${activeTab}`}
            >
              {activeTab === 'notices' && (
                <NoticesAggregatorPanel
                  aggregated={aggregated}
                  stateId={stateId}
                  onStateChange={setStateId}
                  categoryId={categoryId}
                  onCategoryChange={setCategoryId}
                  statusFilter={statusFilter}
                  onStatusFilterChange={setStatusFilter}
                  originFilter={originFilter}
                  onOriginFilterChange={setOriginFilter}
                  searchQuery={searchQuery}
                  onSearchQueryChange={setSearchQuery}
                  includeSuperseded={includeSuperseded}
                  onToggleSuperseded={setIncludeSuperseded}
                  includeUnknownJurisdiction={includeUnknownJurisdiction}
                  onToggleUnknownJurisdiction={setIncludeUnknownJurisdiction}
                  referenceDate={effectiveRefDate}
                  copy={copy}
                  onJumpToTab={setActiveTab}
                />
              )}

              {activeTab === 'matcher' && (
                <BatchMatcherPanel
                  notices={AGGREGATED_OFFICIAL_NOTICES}
                  stateId={stateId}
                  referenceDate={effectiveRefDate}
                  onBatchCheckRun={(outcome) => {
                    setHasRunBatchCheck(true);
                    setLiveAnnouncement(`Batch readiness check completed: ${outcome}.`);
                  }}
                />
              )}

              {activeTab === 'conflicts' && (
                <ConflictReviewPanel
                  notices={AGGREGATED_OFFICIAL_NOTICES}
                  conflictDecisions={conflictDecisions}
                  referenceDate={effectiveRefDate}
                  onUpdateConflictDecision={(clusterId, updated) => {
                    setConflictDecisions((prev) => ({ ...prev, [clusterId]: updated }));
                    setLiveAnnouncement(
                      `Updated conflict review ${clusterId} to ${updated.reviewDecision}.`
                    );
                  }}
                />
              )}

              {activeTab === 'routing' && (
                <AuthorityRoutingPanel
                  stateId={stateId}
                  onStateChange={setStateId}
                  categoryId={categoryId}
                  onCategoryChange={setCategoryId}
                  isAcuteHazard={isAcuteHazard}
                  onToggleAcuteHazard={setIsAcuteHazard}
                  isSellerRefusingRemedy={isSellerRefusingRemedy}
                  onToggleSellerRefusal={setIsSellerRefusingRemedy}
                />
              )}

              {activeTab === 'reports' && (
                <UserReportsPanel
                  userReports={userReports}
                  stateId={stateId}
                  referenceDate={effectiveRefDate}
                  onAddUserReport={(report) => {
                    setUserReports((prev) => [report, ...prev]);
                    setLiveAnnouncement(`Saved unverified citizen report ${report.id} locally.`);
                  }}
                  onUpdateUserReport={(updated) => {
                    setUserReports((prev) =>
                      prev.map((item) => (item.id === updated.id ? updated : item))
                    );
                    setLiveAnnouncement(`Updated user report ${updated.id}.`);
                  }}
                />
              )}

              {activeTab === 'checklist' && (
                <ChecklistAndExportPanel
                  aggregated={aggregated}
                  checkedChecklistIds={checkedChecklistIds}
                  onToggleChecklist={handleToggleChecklist}
                  referenceDate={effectiveRefDate}
                  onResetWorkspace={handleResetWorkspace}
                />
              )}

              {activeTab === 'sources' && <SourcesDirectoryPanel />}
              {activeTab === 'glossary' && <GlossaryPanel />}
            </div>
          </main>
        )}
      </div>
    </div>
  );
}
